import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { type MainMover, mainMoveEnvironment, transport } from "../config.ts";
import { SHA1_ID } from "../git-names.ts";
import { readRunSync } from "../job/group-registry.ts";
import { environmentError, LimenError, refused, usageError } from "../outcome.ts";
import { gitStartFailure } from "../platform/requirements.ts";
import { hasCode } from "../system-error.ts";
export type GitWorktree = {
	readonly path: string;
	readonly branch?: string;
	readonly detached: boolean;
	readonly locked?: boolean;
};
type GitResult = { readonly stdout: string; readonly stderr: string; readonly status: number };
export function repoRoot(cwd: string): string {
	const root = gitToplevel(cwd);
	if (root === undefined) {
		throw refused(
			"NOT_A_PROJECT",
			`not inside a Limen project: ${cwd}; run this command from your project repository or Limen workspace.`,
		);
	}
	return root;
}
/** The top of the Git checkout around `cwd`; undefined outside every Git repository, and a git that fails throws. */
function gitToplevel(cwd: string): string | undefined {
	const result = git(cwd, ["rev-parse", "--show-toplevel"]);
	if (result.status === 0) {
		return result.stdout.trim();
	}
	if (result.stderr.includes("not a git repository")) {
		return undefined;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git rev-parse failed");
}
/**
 * The project root whose published copy's `.agents/limen/limits.json` a command or a hook at `cwd` reads for its module
 * switches (R-044, R-137), never the checkout's: a group member's project as `limenRoot` finds it; a job's project
 * (`LIMEN_CONTEXT_ROOT`), whose copy its limits come from too (src/project/limits.ts), not its worktree's; the
 * workspace at `cwd`; the Git checkout around it; or else `cwd` itself, where no project is yet, which has no published
 * copy, so a module's command ends with NO_PUBLISHED_COPY there and the help marks every module off, as in a folder
 * before `limen workspace init` (R-044 Decision 18 (1)).
 */
export function projectRootAt(cwd: string): string {
	if (transport("LIMEN_GROUP_ID")) {
		return limenRoot(cwd);
	}
	return transport("LIMEN_CONTEXT_ROOT") || checkoutRoot(cwd) || resolve(cwd);
}
/**
 * The root of the project around `cwd` by its folders alone: the workspace at `cwd`, else the Git checkout around it;
 * undefined outside both. It reads no job's or group's transport, so the coordinator's start tool finds the root of the
 * folder the owner names (D-179 (1)); a git that fails throws.
 */
export function checkoutRoot(cwd: string): string | undefined {
	return workspaceRoot(cwd) || gitToplevel(cwd);
}
export function workspaceRoot(cwd: string): string | undefined {
	const root = resolve(cwd);
	return existsSync(`${root}/.agents/limen`) && !isGitRepository(root) ? root : undefined;
}
/**
 * Whether the project root `root` is a workspace without Git by its entries alone, running no git: it has no entry
 * `.git`, taken with `lstat`, so a worktree's file `.git` counts as Git too, and it holds `.agents/limen`. Another
 * account than the worker's (the poller, the alerts) takes it in the worker's checkout, where git's ownership check
 * would fail and `workspaceRoot` would call a Git project a workspace (R-137 Decision 10 F1).
 */
export function workspaceByEntries(root: string): boolean {
	return lstatSync(`${root}/.git`, { throwIfNoEntry: false }) === undefined && existsSync(`${root}/.agents/limen`);
}
export function limenRoot(cwd: string): string {
	const id = transport("LIMEN_GROUP_ID");
	if (id) {
		const root = transport("LIMEN_CONTEXT_ROOT");
		if (!root || !/^[A-Za-z0-9-]+$/.test(id)) {
			throw refused("GROUP_CONTEXT", "group routing context is incomplete");
		}
		// A job can put any file at the run's path, so the run is read by the one read of a run file, which waits on no
		// pipe and gives a typed error for a run that does not read (T-25 (1), R-208 Change 6).
		const run = readRunSync(root, id);
		if (
			run.root !== root ||
			!run.members.some(
				(member) => member.id === transport("LIMEN_JOB_ID") && member.team === transport("LIMEN_TEAM_ID"),
			)
		) {
			throw refused("GROUP_CONTEXT", "group identity does not match the group registry");
		}
		return root;
	}
	return workspaceRoot(cwd) ?? repoRoot(cwd);
}
export function isGitRepository(cwd: string): boolean {
	return git(cwd, ["rev-parse", "--show-toplevel"]).status === 0;
}
/**
 * The absolute path of the hook `name` where git in the checkout at `cwd` reads it (`git rev-parse --git-path
 * hooks/<name>`): below `core.hooksPath` when the configuration sets it, else in the hooks folder of the Git folder
 * every worktree of the repository shares.
 */
export function gitHookPath(cwd: string, name: string): string {
	return requireGit(cwd, ["rev-parse", "--path-format=absolute", "--git-path", `hooks/${name}`]).stdout.trim();
}
/** The Git folder a primary checkout shares with its worktrees; undefined outside a Git repository. */
export function gitCommonDir(cwd: string): string | undefined {
	const result = git(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
	return result.status === 0 ? result.stdout.trim() : undefined;
}
/**
 * The child repository `name` of the workspace at `workspace`. A name that is no single folder name is a usage error,
 * BAD_REPO; a name whose folder is not there, or is not the top folder of a Git repository, is the environment's,
 * REPO_MISSING (T-02, exit 4), since a job's record can name a repository that is gone since its spawn, and a read of
 * that record had no `--repo` to correct (R-237 Open point 3).
 */
export function workspaceRepository(workspace: string, name: string): string {
	if (!name || basename(name) !== name || name === "." || name === "..") {
		throw usageError("BAD_REPO", "--repo must name one immediate child repository");
	}
	const repository = resolve(workspace, name);
	const folder = statSync(repository, { throwIfNoEntry: false })?.isDirectory() === true;
	if (!folder || gitToplevel(repository) !== repository) {
		const what = folder ? "is not the top folder of a Git repository" : "does not exist";
		throw environmentError(
			"REPO_MISSING",
			`${JSON.stringify(name)} names no Git repository directly below the workspace ${workspace}: ${repository} ${what}`,
		);
	}
	return repository;
}
/**
 * The names of the immediate child Git repositories of the workspace at `workspace`, sorted: the places `--repo`
 * accepts (`workspaceRepository`), each a folder with its own `.git` that is the top level of its repository.
 */
export function workspaceRepositories(workspace: string): readonly string[] {
	const root = resolve(workspace);
	return readdirSync(root, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && existsSync(`${root}/${entry.name}/.git`))
		.map((entry) => entry.name)
		.filter((name) => {
			const top = git(`${root}/${name}`, ["rev-parse", "--show-toplevel"]);
			return top.status === 0 && top.stdout.trim() === `${root}/${name}`;
		})
		.sort();
}
/** Whether `branch` is a name git takes for a branch as it is written (`git check-ref-format --branch`). */
export function isBranchName(cwd: string, branch: string): boolean {
	const result = git(cwd, ["check-ref-format", "--branch", branch]);
	return result.status === 0 && result.stdout.trim() === branch;
}
export function branchExists(cwd: string, branch: string): boolean {
	requireGit(cwd, ["check-ref-format", "--branch", branch]);
	return git(cwd, ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`]).status === 0;
}
/**
 * Branches with commits not in HEAD by ancestry or patch-id (`git cherry` semantics), in four Git
 * processes per repository however many branches. Missing branches are absent: nothing to land.
 * Upstream patches are read from HEAD since the oldest unlanded commit; a cherry-pick is committed later.
 */
export function unlandedBranches(cwd: string, branches: Iterable<string>): ReadonlySet<string> {
	const wanted = new Set(branches);
	const tips = new Map<string, string[]>();
	for (const line of requireGit(cwd, ["for-each-ref", "--format=%(objectname) %(refname)", "refs/heads"]).stdout.split(
		"\n",
	)) {
		const [oid, ref] = [line.slice(0, line.indexOf(" ")), line.slice(line.indexOf(" ") + " refs/heads/".length)];
		if (wanted.has(ref)) {
			tips.set(oid, [...(tips.get(oid) ?? []), ref]);
		}
	}
	if (!tips.size) {
		return new Set();
	}
	const input = `${[...tips.keys()].join("\n")}\n`;
	const graph: CommitGraph = new Map();
	let oldest = Number.POSITIVE_INFINITY;
	for (const line of requireGit(cwd, ["log", "--format=%H %ct %P", "--stdin"], `${input}^HEAD\n`).stdout.split("\n")) {
		const [oid, time, ...parents] = line.split(" ");
		if (!oid || !time) {
			continue;
		}
		graph.set(oid, { parents, merge: parents.length > 1 });
		oldest = Math.min(oldest, Number(time));
	}
	if (!graph.size) {
		return new Set();
	}
	const oneDay = 86_400; // seconds of slack before the oldest unlanded commit
	const patches = requireGit(
		cwd,
		[
			"log",
			"-p",
			"--no-merges",
			"--no-color",
			"--no-ext-diff",
			"--format=commit %H",
			`--since=${oldest - oneDay}`,
			"--stdin",
		],
		`${input}HEAD\n`,
	).stdout;
	const seen = new Set(patches.match(/^commit [0-9a-f]+$/gm)?.map((line) => line.slice("commit ".length)));
	const patchIds = new Map<string, string>();
	for (const line of requireGit(cwd, ["patch-id", "--stable"], patches).stdout.split("\n")) {
		const [patch, oid] = line.split(" ");
		if (patch && oid) {
			patchIds.set(oid, patch);
		}
	}
	const upstream = new Set([...patchIds].filter(([oid]) => !graph.has(oid)).map(([, patch]) => patch));
	const unlanded = new Set<string>();
	for (const [tip, refs] of tips) {
		if (!tipLanded(tip, graph, seen, patchIds, upstream)) {
			for (const ref of refs) {
				unlanded.add(ref);
			}
		}
	}
	return unlanded;
}
type CommitGraph = Map<string, { readonly parents: readonly string[]; readonly merge: boolean }>;
/** Walks the tip's unlanded commits; false at the first non-merge commit whose patch HEAD does not hold. */
function tipLanded(
	tip: string,
	graph: CommitGraph,
	seen: ReadonlySet<string>,
	patchIds: ReadonlyMap<string, string>,
	upstream: ReadonlySet<string>,
): boolean {
	const stack = [tip];
	const visited = new Set<string>();
	for (let oid = stack.pop(); oid !== undefined; oid = stack.pop()) {
		const commit = graph.get(oid);
		if (!commit || visited.has(oid)) {
			continue;
		}
		visited.add(oid);
		stack.push(...commit.parents);
		if (commit.merge) {
			continue;
		}
		// Unseen means the dated walk missed it: stay unlanded. Seen without a patch id is an empty commit.
		const patch = patchIds.get(oid);
		if (!seen.has(oid) || (patch !== undefined && !upstream.has(patch))) {
			return false;
		}
	}
	return true;
}
export function branchCommit(cwd: string, branch: string): string {
	return requireGit(cwd, ["rev-parse", `refs/heads/${branch}`]).stdout.trim();
}
export function commitHasFile(cwd: string, commit: string, path: string): boolean {
	return git(cwd, ["cat-file", "-t", `${commit}:${path}`]).stdout.trim() === "blob";
}
/**
 * Whether the commit `commit` of the repository at `cwd` holds `path`, relative to its root, as a file, a folder or a
 * submodule; an empty path names the commit's whole tree, so a caller that wants an entry refuses it first.
 */
export function commitHasPath(cwd: string, commit: string, path: string): boolean {
	return ["blob", "tree", "commit"].includes(git(cwd, ["cat-file", "-t", `${commit}:${path}`]).stdout.trim());
}
export function listWorktrees(cwd: string): readonly GitWorktree[] {
	const fields = requireGit(cwd, ["worktree", "list", "--porcelain", "-z"]).stdout.split("\0");
	const worktrees: GitWorktree[] = [];
	let path: string | undefined;
	let branch: string | undefined;
	let detached = false;
	let locked = false;
	const finish = () => {
		if (path) {
			worktrees.push({ path, detached, ...(branch ? { branch } : {}), ...(locked ? { locked } : {}) });
		}
		path = undefined;
		branch = undefined;
		detached = false;
		locked = false;
	};
	for (const field of fields) {
		if (field.startsWith("worktree ")) {
			finish();
			path = field.slice("worktree ".length);
		} else if (field.startsWith("branch refs/heads/")) {
			branch = field.slice("branch refs/heads/".length);
		} else if (field === "detached") {
			detached = true;
		} else if (field === "locked" || field.startsWith("locked ")) {
			locked = true;
		}
	}
	finish();
	return worktrees;
}
export function worktreeForBranch(cwd: string, branch: string): GitWorktree | undefined {
	return listWorktrees(cwd).find((worktree) => worktree.branch === branch);
}
/** A worktree at `path` on the new branch `branch`, made at `base`: the commit the job's record names as its base. */
export function addNewWorktree(cwd: string, path: string, branch: string, base: string): void {
	requireGit(cwd, ["worktree", "add", "-b", branch, path, base]);
}
/** The new local branch `branch` at `commit`, with no upstream; an existing branch of that name fails. */
export function createBranch(cwd: string, branch: string, commit: string): void {
	requireGit(cwd, ["branch", "--no-track", "--", branch, commit]);
}
export function addBranchWorktree(cwd: string, path: string, branch: string): void {
	requireGit(cwd, ["worktree", "add", path, branch]);
}
export function addDetachedWorktree(cwd: string, path: string, ref: string): void {
	requireGit(cwd, ["worktree", "add", "--detach", path, ref]);
}
export function pruneWorktrees(cwd: string): void {
	requireGit(cwd, ["worktree", "prune"]);
}
/** Deletes a local branch whatever its merge state; the caller has proven it landed. */
export function deleteBranch(cwd: string, branch: string): void {
	requireGit(cwd, ["branch", "-D", "--", branch]);
}
export function headCommit(cwd: string): string {
	return requireGit(cwd, ["rev-parse", "HEAD"]).stdout.trim();
}
/** A full commit SHA for `ref`: a full SHA as given, or a short SHA, branch, tag or other revision that Git resolves. */
export function resolveCommit(cwd: string, ref: string, option: string): string {
	if (SHA1_ID.test(ref)) {
		return ref;
	}
	const result = ref.startsWith("-") ? undefined : git(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
	if (result?.status !== 0) {
		throw usageError("BAD_COMMIT", `${option} ${JSON.stringify(ref)} names no commit in ${cwd}`);
	}
	return result.stdout.trim();
}
export const NO_COMMIT = "this repository has no commit yet; commit once, then spawn.";
export function hasCommit(cwd: string): boolean {
	return git(cwd, ["rev-parse", "--verify", "HEAD"]).status === 0;
}
export function spawnBaseCommit(cwd: string): string {
	const result = git(cwd, ["rev-parse", "--verify", "HEAD"]);
	if (result.status === 0) {
		return result.stdout.trim();
	}
	const branch = git(cwd, ["symbolic-ref", "--quiet", "HEAD"]);
	if (branch.status === 0 && git(cwd, ["show-ref", "--verify", "--quiet", branch.stdout.trim()]).status === 1) {
		throw refused("NO_COMMIT", NO_COMMIT);
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git rev-parse failed");
}
export function currentBranch(cwd: string): string {
	return requireGit(cwd, ["symbolic-ref", "--short", "HEAD"]).stdout.trim();
}
/**
 * The merge of the commit `commit`, the tip of `branch`, as the message of its merge commit: the one git writes for the
 * branch, `Merge branch '<branch>'` (`git fmt-merge-msg --no-log`, R-055 Decision 12 (1)), whole, ending in a newline.
 */
export function mergeMessage(cwd: string, commit: string, branch: string): string {
	requireGit(cwd, ["check-ref-format", "--branch", branch]);
	return requireGit(cwd, ["fmt-merge-msg", "--no-log"], `${commit}\t\tbranch '${branch}' of .\n`).stdout;
}
/** What `mergeTree` made: the merged tree, or the paths that conflict, sorted, each once. */
export type MergeTree =
	| { readonly kind: "merged"; readonly tree: string }
	| { readonly kind: "conflicted"; readonly paths: readonly string[] };
/**
 * The merge of the commits `ours` and `theirs` in the repository at `cwd`, the one `git merge` makes, file content
 * included, but with no index, no worktree and no hook (`git merge-tree --write-tree`, git 2.38; R-187 Decision (1)):
 * its tree, written to the object store alone, or the paths that conflict. Any other failure of git is the
 * environment's, with git's words.
 */
export function mergeTree(cwd: string, ours: string, theirs: string): MergeTree {
	const result = git(cwd, ["merge-tree", "--write-tree", "--no-messages", "-z", "--name-only", ours, theirs]);
	// Exit 0 is a clean merge and exit 1 one that conflicts; with -z the tree id comes first, then each conflicted path.
	if (result.status !== 0 && result.status !== 1) {
		throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git merge-tree failed");
	}
	const [tree = "", ...paths] = result.stdout.split("\0").filter(Boolean);
	return result.status === 0 ? { kind: "merged", tree } : { kind: "conflicted", paths: [...new Set(paths)].sort() };
}
/** The words of a `git status` that lists every uncommitted path, each untracked file on its own, refreshing no index. */
const STATUS = ["--no-optional-locks", "status", "--porcelain", "-z", "--untracked-files=all"] as const;
/** Uncommitted paths, untracked files included; `staged` lists the paths whose change is already in the index. */
export function dirtyPaths(cwd: string): { readonly paths: readonly string[]; readonly staged: readonly string[] } {
	return statusPaths(requireGit(cwd, STATUS).stdout);
}
/** One path `git status` lists: its two-letter code, the path, and for a rename or a copy the path it came from. */
export type StatusEntry = { readonly code: string; readonly path: string; readonly from?: string };
/**
 * Every entry of `git status` in the checkout at `cwd`, each untracked file on its own and ignored files left out,
 * read without refreshing its index; a failed status is the environment's (GIT_FAILED, exit 4), with git's words.
 */
export function statusEntries(cwd: string): readonly StatusEntry[] {
	return parsedStatus(requireGit(cwd, STATUS).stdout);
}
/** The entries of the output `stdout` of a `git status --porcelain -z`: the one parser of that format (T-25 (2)). */
function parsedStatus(stdout: string): readonly StatusEntry[] {
	const fields = stdout.split("\0");
	const entries: StatusEntry[] = [];
	for (let index = 0; index < fields.length; index++) {
		const field = fields[index] ?? "";
		if (field.length < 4) {
			continue;
		}
		const entry = { code: field.slice(0, 2), path: field.slice(3) };
		// A rename or copy names its source path in the next field.
		const renamed = field[0] === "R" || field[0] === "C";
		entries.push(renamed ? { ...entry, from: fields[++index] ?? "" } : entry);
	}
	return entries;
}
/**
 * The paths `git status` lists in the worktree at `cwd`, read without refreshing its index (T-04): changes, deletions
 * and untracked files, not ignored ones (A-001). Undefined when no checkout is there: no folder, no `.git`, or one Git
 * does not accept. Any other Git failure is the environment's (exit 4), so work Git cannot read never reads as none;
 * its message names the worktree and `job`, the job that holds it, before Git's own words.
 */
export function worktreeChanges(cwd: string, job: string | undefined): readonly string[] | undefined {
	const changes = worktreeChangesOrFailure(cwd, job);
	if (changes instanceof LimenError) {
		throw changes;
	}
	return changes;
}
/**
 * `worktreeChanges` with its GIT_FAILED given as a value, for the prune, which moves a folder Git does not register
 * whose status Git cannot read (D-139, R-236); any other failure throws.
 */
export function worktreeChangesOrFailure(
	cwd: string,
	job: string | undefined,
): readonly string[] | undefined | LimenError {
	if (!existsSync(`${cwd}/.git`)) {
		return undefined;
	}
	const result = git(cwd, STATUS);
	if (result.status === 0) {
		return statusPaths(result.stdout).paths;
	}
	if (result.stderr.includes("not a git repository")) {
		return undefined;
	}
	const words = result.stderr.trim() || result.stdout.trim() || "git status failed";
	return environmentError("GIT_FAILED", `the worktree ${cwd} of job ${job ?? "none"} cannot be read: ${words}`);
}
/**
 * Whether the object store of the repository at `cwd` holds the object `oid` (`git cat-file -e`). Any answer but
 * yes, a missing object or a check that failed, is false, so a caller that keeps what it cannot prove saved fails safe.
 */
export function hasObject(cwd: string, oid: string): boolean {
	return git(cwd, ["cat-file", "-e", oid]).status === 0;
}
/**
 * The first nested repository of the checkout at `cwd` whose commit the object store of `repository` lacks: at a path
 * where a gitlink (mode 160000) of its HEAD tree or its index has a nested `.git`, the commit the gitlink records or
 * the one that `.git` has checked out. That commit lives only in the nested `.git`, so whatever removes the worktree
 * loses it, however clean `git status` shows it and whether or not its job is resolved (A-001, R-030). A gitlink with
 * no nested `.git`, as a registered submodule that is not checked out, holds nothing of its commit in this checkout,
 * so it counts for nothing (D-088, R-101). Undefined when the store holds every such commit. A commit it cannot check,
 * or a nested `.git` whose HEAD it cannot read, counts as lacking (`hasObject`), so the rule fails safe; a checkout
 * whose own HEAD tree it cannot read, as one whose HEAD has no commit, fails with a message that names it.
 */
export function unsavedGitlink(cwd: string, repository: string): string | undefined {
	const links = [...headGitlinks(cwd), ...indexGitlinks(cwd)];
	for (const path of new Set(links.map(([path]) => path))) {
		const nested = resolve(cwd, path);
		if (!existsSync(`${nested}/.git`)) {
			continue;
		}
		const recorded = links.filter(([link]) => link === path).map(([, oid]) => oid);
		const head = git(nested, ["rev-parse", "--verify", "HEAD"]);
		const commits = head.status === 0 ? [...recorded, head.stdout.trim()] : undefined;
		if (commits === undefined || commits.some((oid) => !hasObject(repository, oid))) {
			return path;
		}
	}
	return undefined;
}
/** The gitlinks of the HEAD tree of the worktree at `cwd`; a HEAD Git cannot read fails, the worktree named. */
function headGitlinks(cwd: string): ReadonlyMap<string, string> {
	const listed = git(cwd, ["ls-tree", "-r", "-z", "HEAD"]);
	if (listed.status !== 0) {
		const words = listed.stderr.trim() || listed.stdout.trim() || "git ls-tree failed";
		throw environmentError("GIT_FAILED", `the HEAD of the worktree ${cwd} cannot be read: ${words}`);
	}
	return treeGitlinks(listed.stdout);
}
/** The gitlinks of the index of the checkout at `cwd` (`ls-files -s`), each path with the commit it records. */
function indexGitlinks(cwd: string): ReadonlyMap<string, string> {
	const links = new Map<string, string>();
	for (const [meta, path] of zEntries(requireGit(cwd, ["ls-files", "-s", "-z"]).stdout)) {
		const [mode, oid] = meta.split(" ");
		if (mode === "160000" && oid && path) {
			links.set(path, oid);
		}
	}
	return links;
}
/**
 * The files that the index of the checkout at `cwd` tracks below `paths`, each a path from its root (`ls-files -z`), in
 * git's order; a failed listing is the environment's (GIT_FAILED, exit 4).
 */
export function trackedFiles(cwd: string, paths: readonly string[]): readonly string[] {
	return requireGit(cwd, ["ls-files", "-z", "--", ...paths])
		.stdout.split("\0")
		.filter((path) => path !== "");
}
/**
 * The nested repositories that `treeish` records in the checkout at `cwd` (gitlinks, mode 160000), each path with the
 * commit it records: a registered submodule, or a folder with its own `.git` that `add -A` took as one.
 */
export function gitlinks(cwd: string, treeish: string): ReadonlyMap<string, string> {
	return treeGitlinks(requireGit(cwd, ["ls-tree", "-r", "-z", treeish]).stdout);
}
/** The gitlinks of the output of `ls-tree -r -z`, each path with the commit it records. */
function treeGitlinks(stdout: string): ReadonlyMap<string, string> {
	const links = new Map<string, string>();
	for (const [meta, path] of zEntries(stdout)) {
		const [mode, , oid] = meta.split(" ");
		if (mode === "160000" && oid && path) {
			links.set(path, oid);
		}
	}
	return links;
}
/**
 * The entries of a `-z` listing of `ls-tree` or `ls-files -s`, each as its fields and its path: the path is whole
 * after the first tab, since a path can hold a tab itself (D-088, R-101).
 */
function zEntries(stdout: string): ReadonlyArray<readonly [string, string]> {
	return stdout
		.split("\0")
		.filter(Boolean)
		.map((entry) => {
			const tab = entry.indexOf("\t");
			return tab < 0 ? [entry, ""] : [entry.slice(0, tab), entry.slice(tab + 1)];
		});
}
/** The paths of the output of `STATUS`, and those whose change is already in the index. */
function statusPaths(stdout: string): { readonly paths: readonly string[]; readonly staged: readonly string[] } {
	const entries = parsedStatus(stdout);
	return {
		paths: entries.flatMap((entry) => (entry.from ? [entry.path, entry.from] : [entry.path])),
		// A change already in the index has a first letter other than a space, and an untracked file has `?`.
		staged: entries.filter((entry) => entry.code[0] !== " " && entry.code[0] !== "?").map((entry) => entry.path),
	};
}
/** Paths that merging `tip`, a branch or a commit, into HEAD changes: every path it changed since their merge base. */
export function mergePaths(cwd: string, tip: string): ReadonlySet<string> {
	return new Set(
		requireGit(cwd, ["diff", "--name-only", "-z", "--no-renames", `HEAD...${tip}`])
			.stdout.split("\0")
			.filter(Boolean),
	);
}
export function commitList(cwd: string, base: string, branch: string): string | undefined {
	const result = git(cwd, ["log", "--oneline", `${base}..${branch}`]);
	return result.status === 0 ? result.stdout.trimEnd() : undefined;
}
/** How many commits the branch `branch` holds that HEAD of the checkout at `cwd` does not reach. */
export function commitsOutsideHead(cwd: string, branch: string): number {
	return Number(requireGit(cwd, ["rev-list", "--count", `refs/heads/${branch}`, "^HEAD"]).stdout.trim());
}
/** The branches below `prefix`, such as `limen/abandon/`, each by its name with its short commit, in one Git process. */
export function branchesBelow(cwd: string, prefix: string): ReadonlyMap<string, string> {
	const format = "--format=%(objectname:short) %(refname)";
	const refs = requireGit(cwd, ["for-each-ref", format, `refs/heads/${prefix}`])
		.stdout.split("\n")
		.filter(Boolean);
	return new Map(
		refs.map((line) => [line.slice(line.indexOf(" ") + " refs/heads/".length), line.slice(0, line.indexOf(" "))]),
	);
}
/**
 * Whether a branch, a tag, a stash entry or a reflog entry of the repository at `nested` names a commit that the
 * object store of `repository` lacks: such a commit lives only in that `.git`, so whatever removes the worktree around
 * it loses it (D-088). The commits are checked in one `git cat-file --batch-check` of `repository`, however many the
 * listing names (R-031, review round 1, F10). A listing Git cannot give counts as one, and so does a check that fails
 * or answers for another number of commits, so a caller that keeps the worktree for it fails safe.
 */
export function namesUnsavedCommit(nested: string, repository: string): boolean {
	const listed = git(nested, ["rev-list", "--no-walk", "--branches", "--tags", "--reflog"]);
	if (listed.status !== 0) {
		return true;
	}
	const oids = listed.stdout.split("\n").filter(Boolean);
	if (oids.length === 0) {
		return false;
	}
	const checked = git(repository, ["cat-file", "--batch-check"], `${oids.join("\n")}\n`);
	const answers = checked.stdout.split("\n").filter(Boolean);
	return checked.status !== 0 || answers.length !== oids.length || answers.some((line) => line.endsWith(" missing"));
}
/**
 * Whether the repository at `cwd` holds `sha` as a commit: no for one it lacks, as after a rewrite and a prune, and for
 * another kind of object (`rev-parse` exits 1). Any other failure of git throws, so a repository git cannot read never
 * reads as one that lacks the commit (T-01).
 */
export function holdsCommit(cwd: string, sha: string): boolean {
	const result = git(cwd, ["rev-parse", "--verify", "--quiet", `${sha}^{commit}`]);
	if (result.status === 0 || result.status === 1) {
		return result.status === 0;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git rev-parse failed");
}
/** Whether the commit `ancestor` is `commit` itself or one of its ancestors (`git merge-base --is-ancestor`). */
export function isAncestor(cwd: string, ancestor: string, commit: string): boolean {
	const result = git(cwd, ["merge-base", "--is-ancestor", ancestor, commit]);
	if (result.status === 0 || result.status === 1) {
		return result.status === 0;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git merge-base failed");
}
/**
 * The best common ancestor of the commits `left` and `right` (`git merge-base`), or undefined when git gives none: the
 * two share no history, one of them names no commit, as `refs/heads/main` in a repository with no `main`, or git fails.
 * A criteria run takes each alike and runs the gate, the side on which no change escapes it (R-157 Decision (6)).
 */
export function mergeBase(cwd: string, left: string, right: string): string | undefined {
	const result = git(cwd, ["merge-base", left, right]);
	return result.status === 0 ? result.stdout.trim() : undefined;
}
/**
 * The last commit of the history of `commit` that changed a path below the folder `folder`, or undefined when none
 * did: the ticket commit that main holds for the ticket's folder, which a spawn needs published (T-22 (2), R-065
 * Decision 8). With `except`, a glob of names, a commit that changed only files directly in the folder whose names it
 * matches counts as none, as the review files Limen files on main (R-070 Change 8); `*` stops at a `/` there.
 */
export function lastCommitOf(cwd: string, commit: string, folder: string, except?: string): string | undefined {
	const left = except === undefined ? [] : [`:(exclude,glob)${folder.replace(/[*?[\\]/g, "\\$&")}/${except}`];
	const words = ["log", "-1", "--no-show-signature", "--format=%H", commit, "--", `:(literal)${folder}`, ...left];
	return requireGit(cwd, words).stdout.trim() || undefined;
}
/**
 * The commit the branch `branch` points at, or undefined when there is no such branch (`rev-parse` exits 1). Any other
 * failure of git, as in a folder that is no repository, throws GIT_FAILED with git's words, so a read that failed never
 * reads as a branch that is gone (T-01, R-255).
 */
export function branchTip(cwd: string, branch: string): string | undefined {
	const tip = branchTipOrFailure(cwd, branch);
	if (tip instanceof LimenError) {
		throw tip;
	}
	return tip;
}
/**
 * `branchTip` with its GIT_FAILED given as a value, for the land statement of a wake and of `limen show`, which never
 * throws git's failure (src/job/land-conditions.ts); a git that cannot run at all still throws.
 */
export function branchTipOrFailure(cwd: string, branch: string): string | undefined | LimenError {
	const result = git(cwd, ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}^{commit}`]);
	if (result.status === 0 || result.status === 1) {
		return result.status === 0 ? result.stdout.trim() : undefined;
	}
	return environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git rev-parse failed");
}
/** The tree of the commit `commit`. */
export function treeOf(cwd: string, commit: string): string {
	return requireGit(cwd, ["rev-parse", "--verify", `${commit}^{tree}`]).stdout.trim();
}
/**
 * The tree of the worktree's whole state: its HEAD with every change, deletion and untracked file in it, ignored files
 * left out (`add -A`). Git writes it through the index file `index`, which the caller makes in a folder of its own, so
 * the worktree's own index stays as it is and no hook runs (A-001).
 */
export function worktreeTree(worktree: string, index: string): string {
	const env = indexEnvironment(index);
	requireGit(worktree, ["read-tree", "HEAD"], undefined, env);
	requireGit(worktree, ["add", "-A"], undefined, env);
	return requireGit(worktree, ["write-tree"], undefined, env).stdout.trim();
}
/** A new commit of `tree` on top of `parent`, with `message` and the repository's configured identity; no hook runs. */
export function commitTree(cwd: string, tree: string, parent: string, message: string): string {
	return requireGit(cwd, ["commit-tree", tree, "-p", parent, "-m", message]).stdout.trim();
}
/**
 * A new merge commit of `tree` with `parents`, the first parent first, and the whole message `message`, kept as it is
 * given, with the repository's configured identity; no hook runs (R-135 Decision 7).
 */
export function commitMergeTree(cwd: string, tree: string, parents: readonly string[], message: string): string {
	const each = parents.flatMap((parent) => ["-p", parent]);
	return requireGit(cwd, ["commit-tree", tree, ...each, "-F", "-"], message).stdout.trim();
}
/** Makes the branch `branch` at `commit` only while no such branch exists, so two writers cannot both make it. */
export function createBranchOnce(cwd: string, branch: string, commit: string): void {
	requireGit(cwd, ["update-ref", `refs/heads/${branch}`, commit, ""]);
}
/** The environment in which git works on the index file `index` instead of the checkout's own index. */
export function indexEnvironment(index: string): NodeJS.ProcessEnv {
	return { ...process.env, GIT_INDEX_FILE: index };
}
/** One entry of an index: its mode, its object and its path. Mode `0` removes the path (`update-index --index-info`). */
export type IndexEntry = { readonly mode: string; readonly oid: string; readonly path: string };
/**
 * Fills the index file `index`, which the caller makes in a folder of its own, from the tree of `commit`; the
 * checkout's own index and its working tree stay as they are (the closing commit, R-037).
 */
export function readTreeInto(cwd: string, index: string, commit: string): void {
	requireGit(cwd, ["read-tree", commit], undefined, indexEnvironment(index));
}
/**
 * Fills the index file `index`, which the caller makes in a folder of its own, with the three-way merge of the trees of
 * `ours` and `theirs` from their base `base`, as `git read-tree -m --aggressive` resolves it: a path one side changed
 * takes that side, a removal included, and a path both changed apart stays unmerged; returns those unmerged paths,
 * sorted, each once. The checkout's own index and its working tree stay as they are, and no hook runs (R-135 Change 3).
 */
export function mergeTreesInto(
	cwd: string,
	index: string,
	trees: { readonly base: string; readonly ours: string; readonly theirs: string },
): readonly string[] {
	const env = indexEnvironment(index);
	requireGit(cwd, ["read-tree", "-m", "--aggressive", trees.base, trees.ours, trees.theirs], undefined, env);
	const unmerged = zEntries(requireGit(cwd, ["ls-files", "-u", "-z"], undefined, env).stdout);
	return [...new Set(unmerged.map(([, path]) => path))].sort();
}
/** The entries of the index file `index` that `pathspec` names, such as a folder as `<folder>/`. */
export function indexEntries(cwd: string, index: string, pathspec: string): readonly IndexEntry[] {
	const listed = requireGit(cwd, ["ls-files", "-s", "-z", "--", pathspec], undefined, indexEnvironment(index));
	return listed.stdout
		.split("\0")
		.filter(Boolean)
		.map((line) => {
			const [meta = "", path = ""] = line.split("\t");
			const [mode = "", oid = ""] = meta.split(" ");
			return { mode, oid, path };
		});
}
/** Writes `entries` into the index file `index`, in one `update-index --index-info`. */
export function editIndex(cwd: string, index: string, entries: readonly IndexEntry[]): void {
	const input = entries.map(({ mode, oid, path }) => `${mode} ${oid}\t${path}\0`).join("");
	requireGit(cwd, ["update-index", "-z", "--index-info"], input, indexEnvironment(index));
}
/**
 * Adds to the index file `index` the checkout's whole state of the folders `folders`, each a literal path from the
 * root: every change, deletion and untracked file in them, ignored files left out (`add -A`), as `limen ticket commit`
 * commits a ticket's folder (T-22 (1)). The checkout's own index stays as it is.
 */
export function addFoldersToIndex(cwd: string, index: string, folders: readonly string[]): void {
	const specs = folders.map((folder) => `:(literal)${folder}`);
	requireGit(cwd, ["add", "-A", "--", ...specs], undefined, indexEnvironment(index));
}
/**
 * What the checkout at `cwd` holds uncommitted in the folders `folders`: each path `git status` lists there, ignored
 * files left out, with its two-letter code and the id its file would have, or none for a file the checkout lacks
 * (`hash-object`, which writes no object). Two equal answers mean the folders hold the same uncommitted content.
 */
export function folderChanges(
	cwd: string,
	folders: readonly string[],
): readonly { readonly code: string; readonly path: string; readonly oid: string }[] {
	if (folders.length === 0) {
		return [];
	}
	const specs = folders.map((folder) => `:(literal)${folder}`);
	const entries = parsedStatus(requireGit(cwd, [...STATUS, "--", ...specs]).stdout);
	const present = entries.filter((entry) => existsSync(join(resolve(cwd), entry.path)));
	const oids =
		present.length === 0
			? []
			: requireGit(cwd, ["hash-object", "--", ...present.map((entry) => entry.path)])
					.stdout.trim()
					.split("\n");
	return entries.map(({ code, path }) => ({ code, path, oid: oids[present.findIndex((p) => p.path === path)] ?? "" }));
}
/**
 * Brings the entries of `paths` in the checkout's own index to those of the commit `commit`, a path it lacks removed,
 * and refreshes the index: the catch-up of a commit made of the checkout's own files, whose working tree already holds
 * them, so no file of the working tree changes and every other index entry stays (`limen ticket commit`, T-22 (1)). A
 * removed entry's line has mode 0 and a zero id as long as the entry's own, 40 hex digits for SHA-1 and 64 for SHA-256
 * (R-065 Decisions (9) 6); a path the commit lacks and the index does not hold has nothing to remove.
 */
export function indexFollows(cwd: string, commit: string, paths: readonly string[]): void {
	if (paths.length === 0) {
		return;
	}
	const listed = requireGit(cwd, ["ls-tree", "-r", "-z", "--full-tree", commit, "--", ...paths]).stdout;
	const held = new Map(
		zEntries(listed).map(([meta, path]) => {
			const [mode = "", , oid = ""] = meta.split(" ");
			return [path, { mode, oid, path }] as const;
		}),
	);
	const lacking = paths.filter((path) => !held.has(path)).map((path) => `:(literal)${path}`);
	const staged = lacking.length === 0 ? "" : requireGit(cwd, ["ls-files", "-s", "-z", "--", ...lacking]).stdout;
	// A path of a merge in progress has an entry per stage, each with an id of the same length, so one line removes it.
	const removed = new Map(
		zEntries(staged).map(([meta, path]) => {
			const [, oid = ""] = meta.split(" ");
			return [path, { mode: "0", oid: "0".repeat(oid.length), path }] as const;
		}),
	);
	const input = [...paths.flatMap((path) => held.get(path) ?? []), ...removed.values()]
		.map(({ mode, oid, path }) => `${mode} ${oid}\t${path}\0`)
		.join("");
	requireGit(cwd, ["update-index", "-z", "--index-info"], input);
	requireGit(cwd, ["update-index", "-q", "--refresh"]);
}
/** The tree of the index file `index`, written to the object store. */
export function indexTree(cwd: string, index: string): string {
	return requireGit(cwd, ["write-tree"], undefined, indexEnvironment(index)).stdout.trim();
}
/** Stores `text` in the object store as a blob and returns the blob's id. */
export function storeBlob(cwd: string, text: string): string {
	return requireGit(cwd, ["hash-object", "-w", "--stdin"], text).stdout.trim();
}
/** The text of the blob `oid`. */
export function blobText(cwd: string, oid: string): string {
	return requireGit(cwd, ["cat-file", "blob", oid]).stdout;
}
/**
 * The texts of the blobs `oids`, in their order, read by one `git cat-file --batch`, which gives each object's header
 * line, `<oid> <type> <size>`, then its bytes: the board's reading of every ticket of a tree (src/spec/board.ts). A
 * blob git lacks is the environment's failure, as any failed git call.
 */
export function blobTexts(cwd: string, oids: readonly string[]): readonly string[] {
	if (oids.length === 0) {
		return [];
	}
	const run = spawnSync(gitBin || "git", ["cat-file", "--batch"], {
		cwd: resolve(cwd),
		input: `${oids.join("\n")}\n`,
		maxBuffer: Number.POSITIVE_INFINITY,
	});
	if (run.error || run.status !== 0) {
		const words = run.error?.message ?? run.stderr.toString("utf8").trim();
		throw environmentError("GIT_FAILED", words || "git cat-file --batch failed");
	}
	const out = run.stdout;
	const texts: string[] = [];
	let at = 0;
	for (const oid of oids) {
		const end = out.indexOf(10, at);
		const [, type, size] = out
			.subarray(at, end < 0 ? out.length : end)
			.toString("utf8")
			.split(" ");
		if (end < 0 || type !== "blob") {
			throw environmentError("GIT_FAILED", `git cat-file --batch holds no blob ${oid}`);
		}
		const start = end + 1;
		texts.push(out.subarray(start, start + Number(size)).toString("utf8"));
		at = start + Number(size) + 1;
	}
	return texts;
}
/** What a hook run gave: the hook's exit status, 0 when there is no such hook, and its output, stdout first. */
export type HookRun = { readonly status: number; readonly output: string };
/**
 * Runs the project's hook `name` with `args` as `git commit` runs it, found through `core.hooksPath` or else in
 * `.git/hooks` (`git hook run --ignore-missing`, git 2.36), from the top of the checkout with the environment `env`. A
 * git that lacks the subcommand is the environment's failure, GIT_FAILED, never a hook's (R-037, Decision 13).
 */
export function runHook(cwd: string, name: string, args: readonly string[], env: NodeJS.ProcessEnv): HookRun {
	const words = ["hook", "run", "--ignore-missing", name, ...(args.length ? ["--", ...args] : [])];
	const result = git(cwd, words, undefined, env);
	if (result.status !== 0 && result.stderr.includes("'hook' is not a git command")) {
		throw environmentError(
			"GIT_FAILED",
			`git hook run is missing, so the ${name} hook cannot run: ${result.stderr.trim()}`,
		);
	}
	return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
/** `text` as `git commit -m` keeps a message: spaces at line ends, and blank lines at its ends or in a row, go. */
export function cleanMessage(cwd: string, text: string): string {
	return requireGit(cwd, ["stripspace"], text).stdout;
}
/**
 * Moves HEAD, and the branch it names, from the commit `from` to `to` in one compare-and-swap, with `message` in the
 * reflogs as `git commit` writes it. False when HEAD no longer is `from`, and then nothing moved; any other failure is
 * the environment's. The move names `by`, the Limen command that makes it, to the hook on `main`
 * (`mainMoveEnvironment`, src/project/main-guard.ts).
 */
export function moveHead(cwd: string, from: string, to: string, message: string, by: MainMover): boolean {
	const result = git(cwd, ["update-ref", "-m", message, "HEAD", to, from], undefined, mainMoveEnvironment(by));
	if (result.status === 0) {
		return true;
	}
	if (headCommit(cwd) !== from) {
		return false;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git update-ref failed");
}
/**
 * Brings the checkout at `cwd`, whose HEAD moved from the commit `from` to `to`, to `to` as `git merge --ff-only` does:
 * the index refreshed, then a two-way `git read-tree -m -u`, which keeps every other uncommitted or staged file and,
 * changing nothing, refuses to overwrite a file of the change that differs from `from`.
 */
export function followCommit(cwd: string, from: string, to: string): void {
	requireGit(cwd, ["update-index", "-q", "--refresh"]);
	requireGit(cwd, ["read-tree", "-m", "-u", from, to]);
}
/**
 * Moves the branch `branch` from the commit `from` to `to` in one compare-and-swap, with `message` in its reflog. False
 * when the branch no longer is `from`, and then nothing moved; any other failure is the environment's.
 */
export function moveBranch(cwd: string, branch: string, from: string, to: string, message: string): boolean {
	const result = git(cwd, ["update-ref", "-m", message, `refs/heads/${branch}`, to, from]);
	if (result.status === 0) {
		return true;
	}
	if (branchTip(cwd, branch) !== from) {
		return false;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git update-ref failed");
}
/** The full name of the branch HEAD of the checkout at `cwd` names, such as `refs/heads/main`; undefined when detached. */
export function headRef(cwd: string): string | undefined {
	const result = git(cwd, ["symbolic-ref", "--quiet", "HEAD"]);
	if (result.status === 0 || result.status === 1) {
		return result.status === 0 ? result.stdout.trim() : undefined;
	}
	throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || "git symbolic-ref failed");
}
/** Whether a merge stopped half way in the checkout at `cwd`: git keeps `MERGE_HEAD` until its commit or its abort. */
export function mergeInProgress(cwd: string): boolean {
	return holdsCommit(cwd, "MERGE_HEAD");
}
/** The commits of the first-parent chain of `tip` that `not` does not reach, oldest first. */
export function firstParentCommits(cwd: string, tip: string, not: string): readonly string[] {
	return requireGit(cwd, ["rev-list", "--first-parent", "--reverse", tip, `^${not}`])
		.stdout.split("\n")
		.filter(Boolean);
}
/** The commits `tip` reaches and `not` does not, newest first. */
export function commitsNotIn(cwd: string, tip: string, not: string): readonly string[] {
	return requireGit(cwd, ["rev-list", tip, `^${not}`])
		.stdout.split("\n")
		.filter(Boolean);
}
/**
 * Git in the repository at `cwd` as the coverage rule reads a repository (src/project/coverage-rule.ts): the output of
 * `args`, with `input` on its standard input; a failure is the environment's, with git's own words.
 */
export function repositoryReader(cwd: string): (args: readonly string[], input?: string) => string {
	return (args, input) => requireGit(cwd, args, input).stdout;
}
/**
 * Applies `patch` to the index file `index`, which the caller makes in a folder of its own, as `git apply --cached`
 * does, with no change for white space whatever the configuration says; undefined when it applied, else git's words.
 */
export function applyToIndex(cwd: string, index: string, patch: string): string | undefined {
	const result = git(cwd, ["apply", "--cached", "--whitespace=nowarn"], patch, indexEnvironment(index));
	return result.status === 0 ? undefined : result.stderr.trim() || result.stdout.trim() || "git apply failed";
}
/** The author of `commit`: the name, the e-mail and the time, as git's environment of a new commit takes them. */
export type Author = { readonly name: string; readonly email: string; readonly date: string };
/** The author of the commit `commit`, its time raw: seconds since the epoch and the zone. */
export function authorOf(cwd: string, commit: string): Author {
	const [name = "", email = "", date = ""] = requireGit(cwd, [
		"log",
		"-1",
		"--no-show-signature",
		"--format=%an%x00%ae%x00%ad",
		"--date=raw",
		commit,
		"--",
	])
		.stdout.replace(/\n$/, "")
		.split("\0");
	return { name, email, date };
}
/** The whole message of the commit `commit`, as git keeps it. */
export function messageOf(cwd: string, commit: string): string {
	return requireGit(cwd, ["log", "-1", "--no-show-signature", "--format=%B", commit, "--"]).stdout;
}
/**
 * A new commit of `tree` on top of `parent` with `message` and `author`, the repository's configured identity as its
 * committer; no hook runs.
 */
export function commitTreeAs(cwd: string, tree: string, parent: string, message: string, author: Author): string {
	const env = {
		...process.env,
		GIT_AUTHOR_NAME: author.name,
		GIT_AUTHOR_EMAIL: author.email,
		GIT_AUTHOR_DATE: author.date,
	};
	return requireGit(cwd, ["commit-tree", tree, "-p", parent, "-F", "-"], message, env).stdout.trim();
}
/** The first parent of the commit `commit`, or undefined for a commit with none. */
export function firstParent(cwd: string, commit: string): string | undefined {
	const result = git(cwd, ["rev-parse", "--verify", "--quiet", `${commit}^1`]);
	return result.status === 0 ? result.stdout.trim() : undefined;
}
/** The parents of `commit`, the first parent first; none for a root commit. */
export function commitParents(cwd: string, commit: string): readonly string[] {
	const [, ...parents] = requireGit(cwd, ["rev-list", "--parents", "--max-count=1", commit]).stdout.trim().split(" ");
	return parents;
}
/**
 * The paths of `paths` whose entry in the index of the checkout at `cwd` differs from the commit `commit`, as a close
 * killed after its branch moved and before the checkout followed leaves them (R-037, Risk 3); none for no path.
 */
export function stagedAgainst(cwd: string, commit: string, paths: readonly string[]): readonly string[] {
	if (paths.length === 0) {
		return [];
	}
	return requireGit(cwd, ["diff", "--cached", "--name-only", "-z", "--no-renames", commit, "--", ...paths])
		.stdout.split("\0")
		.filter(Boolean);
}
/**
 * The files of `paths` in the checkout at `cwd` that differ from its index, or that its index lacks: what a two-way
 * read-tree refuses to overwrite. Undefined when git cannot list them, so the caller says so instead of naming none.
 * None for no path: git with no path after `--` lists every file, and a move that changes no path conflicts with none.
 */
export function changedInCheckout(cwd: string, paths: readonly string[]): readonly string[] | undefined {
	if (paths.length === 0) {
		return [];
	}
	const changed = git(cwd, ["diff", "--name-only", "-z", "--", ...paths]);
	const untracked = git(cwd, ["ls-files", "--others", "-z", "--", ...paths]);
	if (changed.status !== 0 || untracked.status !== 0) {
		return undefined;
	}
	return [...changed.stdout.split("\0"), ...untracked.stdout.split("\0")].filter(Boolean).sort();
}
/** The paths whose content differs between the commits `from` and `to`, a rename as its two paths. */
export function changedPaths(cwd: string, from: string, to: string): readonly string[] {
	return requireGit(cwd, ["diff", "--name-only", "-z", "--no-renames", from, to]).stdout.split("\0").filter(Boolean);
}
/**
 * Each path in which the worktree of the checkout at `cwd` differs from its HEAD, a staged change included, with git's
 * letter of the change (`diff --name-status`): `A` a path HEAD lacks, `D` a path the worktree lacks, `M` or `T` other
 * content or another kind of file; a rename is a deletion and an addition. A file git does not track is no change
 * here (`untrackedFiles`).
 */
export function headChanges(cwd: string): ReadonlyArray<{ readonly change: string; readonly path: string }> {
	const fields = requireGit(cwd, ["diff", "--name-status", "-z", "--no-renames", "HEAD", "--"]).stdout.split("\0");
	const changes: Array<{ readonly change: string; readonly path: string }> = [];
	for (let at = 0; at + 1 < fields.length; at += 2) {
		changes.push({ change: fields[at] ?? "", path: fields[at + 1] ?? "" });
	}
	return changes;
}
/** The files of the checkout at `cwd` that git neither tracks nor ignores (`ls-files --others --exclude-standard`). */
export function untrackedFiles(cwd: string): readonly string[] {
	return requireGit(cwd, ["ls-files", "-z", "--others", "--exclude-standard"]).stdout.split("\0").filter(Boolean);
}
/**
 * The files of the checkout at `cwd` that git does not ignore, each once: those it tracks, one the worktree lost
 * included, and the untracked ones (`ls-files --cached --others --exclude-standard`).
 */
export function checkoutFiles(cwd: string): readonly string[] {
	const listed = requireGit(cwd, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]).stdout;
	return [...new Set(listed.split("\0").filter(Boolean))];
}
/**
 * The files of the tree of `commit` below the folder `folder`, from the root, each with its mode and blob (`ls-tree
 * -r`); a nested repository's commit is no file of it.
 */
export function treeFiles(cwd: string, commit: string, folder: string): readonly IndexEntry[] {
	const listed = requireGit(cwd, ["ls-tree", "-r", "-z", "--full-tree", commit, folder]).stdout;
	return listed
		.split("\0")
		.filter(Boolean)
		.flatMap((line) => {
			const tab = line.indexOf("\t");
			const [mode = "", type = "", oid = ""] = line.slice(0, tab).split(" ");
			return type === "blob" ? [{ mode, oid, path: line.slice(tab + 1) }] : [];
		});
}
/**
 * The committer day, `YYYY-MM-DD` in the committer's own zone, of the oldest commit of the history of HEAD of the
 * checkout at `cwd` that changed the file at `path`, at that path and not before a move to it; undefined when none did.
 */
export function firstCommitDay(cwd: string, path: string): string | undefined {
	const words = ["log", "--no-show-signature", "--topo-order", "--format=%cd", "--date=short", "HEAD", "--", path];
	return requireGit(cwd, words).stdout.split("\n").filter(Boolean).at(-1);
}
/** The text of the file `path` in HEAD of the checkout at `cwd`; undefined when HEAD holds no file at `path`. */
export function fileAtHead(cwd: string, path: string): string | undefined {
	return fileAtCommit(cwd, "HEAD", path);
}
/**
 * The text of the file `path` in the commit `commit`, such as a branch's tip, of the repository at `cwd`; undefined when
 * it holds no file at `path`.
 */
export function fileAtCommit(cwd: string, commit: string, path: string): string | undefined {
	const result = git(cwd, ["cat-file", "blob", `${commit}:${path}`]);
	return result.status === 0 ? result.stdout : undefined;
}
/**
 * `message` with `trailer` added after its last trailer, as `git interpret-trailers` adds one, its place and its
 * handling given here so that no configuration of the repository changes them.
 */
export function withTrailer(cwd: string, message: string, trailer: string): string {
	const words = ["interpret-trailers", "--where", "end", "--if-exists", "add", "--if-missing", "add"];
	return requireGit(cwd, [...words, "--trailer", trailer], message).stdout;
}
/** The short form of the commit `commit`. */
export function shortCommit(cwd: string, commit: string): string {
	return requireGit(cwd, ["rev-parse", "--short", commit]).stdout.trim();
}
/** The committer time of the commit `commit`, in seconds since the epoch. */
export function committerTime(cwd: string, commit: string): number {
	return Number(requireGit(cwd, ["log", "-1", "--format=%ct", commit, "--"]).stdout.trim());
}
/**
 * Each commit of the history of HEAD of the checkout at `cwd`, newest first, with its committer time in seconds and
 * its subject; none for a repository with no commit yet.
 */
export function headHistory(
	cwd: string,
): ReadonlyArray<{ readonly sha: string; readonly time: number; readonly subject: string }> {
	if (!hasCommit(cwd)) {
		return [];
	}
	return requireGit(cwd, ["log", "--format=%H %ct %s", "HEAD"])
		.stdout.split("\n")
		.filter(Boolean)
		.map((line) => {
			const [sha = "", time = "", ...subject] = line.split(" ");
			return { sha, time: Number(time), subject: subject.join(" ") };
		});
}
/**
 * The newest commit of the history of `commit` in the repository at `cwd` that added a file below the folder `folder`,
 * with the first file it added there, as git names it on one line: under git's default `core.quotePath`, a name that
 * holds a control character, a byte outside ASCII, a double quote or a backslash comes in double quotes, each of them
 * escaped as in C, a byte outside ASCII in octal; undefined when none did. A file moved into the folder counts as added
 * (`--no-renames`), and a merge adds nothing of its own, so the commit is the one on its branch that added the file
 * (R-079 Decision 3). Newest is in the history's order, as `historyAfter` reads it (`--topo-order`), not by date, so
 * the commit is never an ancestor of another that added a file there, whatever their dates (R-079 Decision 14).
 */
export function newestAddition(
	cwd: string,
	commit: string,
	folder: string,
): { readonly sha: string; readonly path: string } | undefined {
	const words = ["log", "-1", "--topo-order", "--no-show-signature", "--no-renames", "--diff-filter=A", "--format=%H"];
	const range = ["--name-only", commit, "--", `:(literal)${folder}`];
	const [sha = "", ...names] = requireGit(cwd, [...words, ...range]).stdout.split("\n");
	const path = names.find((name) => name !== "");
	return sha === "" || path === undefined ? undefined : { sha, path };
}
/**
 * Each commit of the history of `commit` in the repository at `cwd` that `after` does not reach, every one with no
 * `after`, oldest first and each after its parents, with its full id and its subject.
 */
export function historyAfter(
	cwd: string,
	commit: string,
	after: string | undefined,
): ReadonlyArray<{ readonly sha: string; readonly subject: string }> {
	const range = after === undefined ? [commit] : [commit, `^${after}`];
	const words = ["log", "--no-show-signature", "--topo-order", "--reverse", "--format=%H %s", ...range, "--"];
	return requireGit(cwd, words)
		.stdout.split("\n")
		.filter(Boolean)
		.map((line) => {
			const space = line.indexOf(" ");
			return { sha: line.slice(0, space), subject: line.slice(space + 1) };
		});
}
/**
 * A worktree's Git state, read without refreshing its index. `none`: no folder, or a folder that is no Git checkout (no
 * `.git`, or one Git does not accept), so it holds no uncommitted Git work. Any other Git failure reads as dirty.
 */
export function worktreeState(cwd: string): "clean" | "dirty" | "none" {
	if (!existsSync(`${cwd}/.git`)) {
		return "none";
	}
	const result = git(cwd, ["--no-optional-locks", "status", "--porcelain"]);
	if (result.status === 0) {
		return result.stdout.trim() === "" ? "clean" : "dirty";
	}
	return result.stderr.includes("not a git repository") ? "none" : "dirty";
}
export function liveDiffstat(cwd: string, branch: string): string {
	const result = git(cwd, ["diff", "--stat", `HEAD...${branch}`]);
	return result.status === 0 ? result.stdout.trim() : `(unavailable: ${result.stderr.trim() || "git diff failed"})`;
}
/**
 * The diffstat of the change from the commit `from` to the commit `to` in the repository at `cwd`, trimmed, or
 * undefined when git gives none, as for a commit the repository no longer holds: the caller names the commit instead
 * of git's words (z. 12).
 */
export function commitDiffstat(cwd: string, from: string, to: string): string | undefined {
	const result = git(cwd, ["diff", "--stat", from, to, "--"]);
	return result.status === 0 ? result.stdout.trim() : undefined;
}
/**
 * The output of a git command in `cwd`, trimmed; a failed command is GIT_FAILED with git's words (`requireGit`). The
 * land's ticket check, its test-line cap and the renumber's history read the branch's diff, tree and log through it.
 */
export function gitText(cwd: string, args: readonly string[]): string {
	return requireGit(cwd, args).stdout.trim();
}
/** A git call that must succeed; its failure is the environment's (T-02, exit 4), with git's own words. */
function requireGit(cwd: string, args: readonly string[], input?: string, env?: NodeJS.ProcessEnv): GitResult {
	const result = git(cwd, args, input, env);
	if (result.status !== 0) {
		throw environmentError("GIT_FAILED", result.stderr.trim() || result.stdout.trim() || `git ${args[0]} failed`);
	}
	return result;
}
let gitBin = "";
function git(cwd: string, args: readonly string[], input?: string, env?: NodeJS.ProcessEnv): GitResult {
	const folder = resolve(cwd);
	// A spawn in a folder that is not there fails with ENOENT, as one of a git missing from PATH does; checked first, it
	// is named as it is and takes neither the retry nor the fallback below, so ENOENT after the spawn means git (A-102).
	if (!existsSync(folder)) {
		throw environmentError("GIT_FAILED", `git cannot run in ${folder}: the folder does not exist`);
	}
	const run = (bin: string) =>
		spawnSync(bin, args, {
			cwd: folder,
			encoding: "utf8",
			maxBuffer: Number.POSITIVE_INFINITY,
			...(input === undefined ? {} : { input }),
			...(env === undefined ? {} : { env }),
		});
	const miss = (error: Error | undefined) => hasCode(error, "ENOENT");
	let result = run(gitBin || "git");
	// ENOENT: try the same binary once more before the absolute-path fallback below.
	if (miss(result.error)) {
		result = run(gitBin || "git");
	}
	if (miss(result.error) && !gitBin) {
		const fallback = ["/usr/bin/git", "/usr/local/bin/git"].find((path) => existsSync(path));
		if (fallback) {
			gitBin = fallback;
			result = run(fallback);
		}
	} else if (!gitBin && !result.error) {
		gitBin = "git";
	}
	// A git that cannot start (not found, not executable) is the requirements check's environment failure (T-02: exit code
	// 4); any other spawn error goes up as it is.
	if (result.error) {
		const unstarted = hasCode(result.error, "ENOENT") || hasCode(result.error, "EACCES");
		throw unstarted ? gitStartFailure(result.error) : result.error;
	}
	return { stdout: result.stdout ?? "", stderr: result.stderr ?? "", status: result.status ?? 1 };
}
