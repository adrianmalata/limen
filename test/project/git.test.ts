// src/project/git.ts: the git runner, the primitives of the closing commit (R-037) and of land, and a tree's reads.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	branchTip,
	changedInCheckout,
	commitHasFile,
	commitList,
	followCommit,
	gitText,
	headCommit,
	indexFollows,
	isGitRepository,
	mergeTree,
	moveHead,
	runHook,
	workspaceRepository,
	worktreeState,
} from "../../src/project/git.ts";
import { git, repository } from "../test-project.ts";

/** The module under test, for a test that runs it in a process of its own because the module keeps its git. */
const GIT_MODULE = new URL("../../src/project/git.ts", import.meta.url).href;

// The primitives run git in this process: neither the user's nor the system's configuration may name hooks.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";

/** A repository with one commit in a folder of its own, removed after the test. */
async function project(t: TestContext): Promise<string> {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	await repository(folder);
	return folder;
}

/** A commit on top of HEAD that changes `README.md` to `text`, made without moving HEAD or touching the checkout. */
function nextCommit(root: string, text: string): string {
	const blob = execGit(root, ["hash-object", "-w", "--stdin"], text);
	const tree = execGit(root, ["mktree"], `100644 blob ${blob}\tREADME.md\n`);
	return git(root, "commit-tree", tree, "-p", "HEAD", "-m", "next");
}

/** The stdout of `git <args>` in `root` with `input` on stdin, trimmed. */
function execGit(root: string, args: readonly string[], input: string): string {
	return execFileSync("git", args, {
		cwd: root,
		input,
		encoding: "utf8",
		env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
	}).trim();
}

/** A commit on top of `parent` whose tree holds `files` alone, made without moving HEAD or touching the checkout. */
function commitOf(root: string, parent: string, files: Readonly<Record<string, string>>): string {
	const entries = Object.entries(files).map(
		([path, text]) => `100644 blob ${execGit(root, ["hash-object", "-w", "--stdin"], text)}\t${path}\n`,
	);
	return git(root, "commit-tree", execGit(root, ["mktree"], entries.join("")), "-p", parent, "-m", "commit");
}

/** What a merge must leave as it was: HEAD, the index's entries and the checkout's status. */
function checkoutState(root: string): readonly string[] {
	return [headCommit(root), git(root, "ls-files", "--stage"), git(root, "status", "--porcelain")];
}

/** The lines of a file the two sides of a merge change, at its top and at its bottom. */
const LINES = ["one", "two", "three", "four", "five", "six", "seven"];

// R-187 Decision (1): land's merge is git merge's own; a read-tree in a temporary index merges no file's content, so it
// leaves a file that both sides changed unmerged, though their hunks lie apart.
test("the merge of two commits that change one file in hunks apart is a tree that holds both changes, and HEAD, the index and the checkout stay as they were", async (t) => {
	const root = await project(t);
	const base = commitOf(root, headCommit(root), { "notes.txt": `${LINES.join("\n")}\n` });
	const ours = commitOf(root, base, { "notes.txt": `${["ONE", ...LINES.slice(1)].join("\n")}\n` });
	const theirs = commitOf(root, base, { "notes.txt": `${[...LINES.slice(0, -1), "SEVEN"].join("\n")}\n` });
	const before = checkoutState(root);
	const merge = mergeTree(root, ours, theirs);
	assert.deepEqual(
		[
			merge.kind,
			merge.kind === "merged" ? git(root, "cat-file", "-p", `${merge.tree}:notes.txt`) : merge,
			checkoutState(root),
		],
		["merged", ["ONE", ...LINES.slice(1, -1), "SEVEN"].join("\n"), before],
	);
});

test("the merge of two commits that change the same lines of two files names both conflicted paths, sorted, and HEAD, the index and the checkout stay as they were", async (t) => {
	const root = await project(t);
	const base = commitOf(root, headCommit(root), { "b.txt": "b\n", "a.txt": "a\n", "c.txt": "c\n" });
	const ours = commitOf(root, base, { "b.txt": "ours\n", "a.txt": "ours\n", "c.txt": "c\n" });
	const theirs = commitOf(root, base, { "b.txt": "theirs\n", "a.txt": "theirs\n", "c.txt": "C\n" });
	const before = checkoutState(root);
	assert.deepEqual(
		[mergeTree(root, ours, theirs), checkoutState(root)],
		[{ kind: "conflicted", paths: ["a.txt", "b.txt"] }, before],
	);
});

test("the compare-and-swap of HEAD leaves a branch that moved where it is and moves one still at the expected commit", async (t) => {
	const root = await project(t);
	const head = headCommit(root);
	const next = nextCommit(root, "next\n");
	const moved = nextCommit(root, "another session\n");
	git(root, "update-ref", "HEAD", moved);
	const refused = moveHead(root, head, next, "commit: next", "ticket commit");
	const kept = headCommit(root);
	git(root, "update-ref", "HEAD", head);
	const moves = moveHead(root, head, next, "commit: next", "ticket commit");
	assert.deepEqual(
		[refused, kept, moves, headCommit(root), git(root, "symbolic-ref", "HEAD")],
		[false, moved, true, next, "refs/heads/main"],
	);
});

// R-065 Decisions (9) 6: the zero id that removes an index entry has the length of the entry's own id, which is 64 hex
// digits in a SHA-256 repository, not SHA-1's 40.
for (const format of ["sha1", "sha256"]) {
	test(`the index follows a commit that removes a path in a ${format} repository, and the checkout is clean`, async (t) => {
		const root = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
		t.after(() => rm(root, { recursive: true, force: true }));
		git(root, "init", "-q", "-b", "main", `--object-format=${format}`);
		git(root, "config", "user.email", "limen@example.test");
		git(root, "config", "user.name", "Limen Test");
		await writeFile(join(root, "README.md"), "project\n");
		await writeFile(join(root, "notes.txt"), "a file the next commit removes\n");
		git(root, "add", ".");
		git(root, "commit", "-q", "-m", "initial");
		const next = nextCommit(root, "project\n");
		git(root, "update-ref", "HEAD", next);
		await rm(join(root, "notes.txt"));
		indexFollows(root, next, ["notes.txt"]);
		assert.deepEqual([git(root, "ls-files"), git(root, "status", "--porcelain")], ["README.md", ""]);
	});
}

test("the two-way read-tree of a new commit keeps an unrelated uncommitted file and brings the commit's paths", async (t) => {
	const root = await project(t);
	const head = headCommit(root);
	const next = nextCommit(root, "next\n");
	await writeFile(join(root, "notes.txt"), "another session's file\n");
	git(root, "update-ref", "HEAD", next, head);
	followCommit(root, head, next);
	assert.deepEqual(
		[
			await readFile(join(root, "README.md"), "utf8"),
			await readFile(join(root, "notes.txt"), "utf8"),
			git(root, "status", "--porcelain"),
		],
		["next\n", "another session's file\n", "?? notes.txt"],
	);
});

test("GIT_FAILED: the two-way read-tree refuses to overwrite a file of the new commit that changed, and changes nothing", async (t) => {
	const root = await project(t);
	const head = headCommit(root);
	const next = nextCommit(root, "next\n");
	await writeFile(join(root, "README.md"), "another session's edit\n");
	git(root, "update-ref", "HEAD", next, head);
	assert.throws(
		() => followCommit(root, head, next),
		(error: unknown) => error instanceof LimenError && error.class === "environment" && error.code === "GIT_FAILED",
	);
	assert.deepEqual(
		[await readFile(join(root, "README.md"), "utf8"), git(root, "diff", "--cached", "--name-only", head)],
		["another session's edit\n", ""],
	);
});

// R-134 Decision 15 (F2): git diff and ls-files with no path name every file, so a move that changed no path refused
// on unrelated work in the checkout.
test("the checkout's changed files among no path are none, though a tracked file is changed and another is untracked", async (t) => {
	const root = await project(t);
	await writeFile(join(root, "README.md"), "another session's edit\n");
	await writeFile(join(root, "notes.txt"), "another session's file\n");
	assert.deepEqual(
		[changedInCheckout(root, []), changedInCheckout(root, ["README.md", "notes.txt"])],
		[[], ["README.md", "notes.txt"]],
	);
});

test("the hook run gives a hook's exit status and its output, and a hook that is missing passes", async (t) => {
	const root = await project(t);
	await mkdir(join(root, ".git/hooks"), { recursive: true });
	await writeFile(
		join(root, ".git/hooks/pre-commit"),
		'#!/bin/sh\necho "on stdout $1"\necho "on stderr" >&2\nexit 3\n',
	);
	await chmod(join(root, ".git/hooks/pre-commit"), 0o755);
	assert.deepEqual(
		[runHook(root, "pre-commit", ["one"], process.env), runHook(root, "commit-msg", ["file"], process.env)],
		[
			{ status: 3, output: "on stdout one\non stderr\n" },
			{ status: 0, output: "" },
		],
	);
});

test("MISSING_TOOL: a git on PATH that cannot start makes the central git runner throw an environment error naming git", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	// A file without the execute bit: starting it fails with EACCES, and no other git on this PATH stands in.
	await writeFile(join(folder, "git"), "#!/bin/sh\n", { mode: 0o644 });
	const path = process.env.PATH;
	process.env.PATH = folder;
	t.after(() => {
		process.env.PATH = path;
	});
	assert.throws(
		() => isGitRepository(folder),
		(error: unknown) =>
			error instanceof LimenError &&
			error.class === "environment" &&
			error.code === "MISSING_TOOL" &&
			/^git cannot start/.test(error.message),
	);
});

// One argument longer than the kernel takes (128 KiB) makes the spawn fail with E2BIG: git is there, but this call
// cannot run, which no missing tool explains.
test("a spawn error of the central git runner other than ENOENT or EACCES goes up as it is, not as a missing tool", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	assert.throws(
		() => commitHasFile(folder, "HEAD", "x".repeat(200_000)),
		(error: unknown) =>
			!(error instanceof LimenError) && error instanceof Error && "code" in error && error.code === "E2BIG",
	);
});

// T-02: a git failure is the environment's (exit 4); before R-092 a failed git call was a plain Error, which ended a
// command UNTYPED with exit 1.
test("GIT_FAILED: a git call that must succeed and fails throws an environment error with git's words", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	assert.throws(
		() => headCommit(folder),
		(error: unknown) =>
			error instanceof LimenError &&
			error.class === "environment" &&
			error.code === "GIT_FAILED" &&
			/not a git repository/.test(error.message),
	);
});

// R-251 review round 1, note 3: rev-parse exits 1 for a branch the repository lacks and 128 outside a repository or on
// another fatal error; branchTip read every exit but 0 as no branch, so a read that failed dropped the branch silently.
test("branchTip gives a branch's commit, undefined for a branch the repository lacks, and GIT_FAILED for a folder that is no repository", async (t) => {
	const root = await project(t);
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	assert.deepEqual([branchTip(root, "main"), branchTip(root, "gone")], [headCommit(root), undefined]);
	assert.throws(
		() => branchTip(folder, "main"),
		(error: unknown) =>
			error instanceof LimenError &&
			error.class === "environment" &&
			error.code === "GIT_FAILED" &&
			/not a git repository/.test(error.message),
	);
});

// A-102: Node reports a working folder that is not there as ENOENT, the error of a git missing from PATH, so the end of a
// job whose worktree was never made named git missing; the runner now checks the folder before it starts git.
test("GIT_FAILED: a git call in a working folder that does not exist names the folder as missing, not git", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const missing = join(folder, "missing");
	assert.throws(() => commitList(missing, "HEAD", "HEAD"), {
		class: "environment",
		code: "GIT_FAILED",
		message: `git cannot run in ${missing}: the folder does not exist`,
	});
});

// T-02, R-082 Change 1: the git reads of land's ticket check, its test-line cap and the renumber's history ran through
// execFileSync, whose plain Error for a non-zero exit a command ended with exit 1; they go through the runner now.
test("GIT_FAILED: gitText of a git call that fails throws an environment error with git's words", async (t) => {
	const root = await project(t);
	assert.throws(() => gitText(root, ["rev-parse", "--verify", "gone"]), {
		class: "environment",
		code: "GIT_FAILED",
		message: "fatal: Needed a single revision",
	});
});

// A-102: the runner read that ENOENT as git missing and took /usr/bin/git for every later call of its process, though
// the git on PATH was there; the module keeps that choice, so the calls run in a process of their own.
test("a git call in a working folder that does not exist takes no fallback git: a later call runs the git on PATH", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const calls = join(folder, "calls");
	await mkdir(join(folder, "bin"));
	// The first git on PATH writes its arguments and succeeds, so each call that runs it leaves a line.
	await writeFile(join(folder, "bin", "git"), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${calls}'\n`, { mode: 0o755 });
	const script = [
		`import { commitList, isGitRepository } from ${JSON.stringify(GIT_MODULE)};`,
		"const [missing, existing] = process.argv.slice(1);",
		// Its failure is the subject of the test above; this test reads only which git the later call runs.
		"try {",
		"\tcommitList(missing, 'HEAD', 'HEAD');",
		"} catch {}",
		"isGitRepository(existing);",
	].join("\n");
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", script, join(folder, "missing"), folder], {
		env: { ...process.env, PATH: `${join(folder, "bin")}:${process.env.PATH ?? ""}` },
		encoding: "utf8",
	});
	assert.deepEqual(
		{ status: run.status, stderr: run.stderr, calls: existsSync(calls) ? await readFile(calls, "utf8") : "" },
		{ status: 0, stderr: "", calls: "rev-parse --show-toplevel\n" },
	);
});

/** Far longer than a read that does not wait takes, so a read that waits on a FIFO fails the test instead of hanging it. */
const NO_WAIT_BOUND_MS = 30_000;
/** A group of the project and its member, by the variables of the member's environment. */
const GROUP = "3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f";
const MEMBER = "2026-12-11-f012-team-1-5a6b7c8d";

// R-206 review round 3 note 1, R-208 review round 1 note 3: a group member's project root is checked against its run,
// whose path a job can fill with any file, so the run reads through the one read of a run file (`readRunSync`), which
// waits on no pipe and refuses what it does not take with a typed error. A read that waited would block the process
// that runs it, so the call runs in a process of its own within a bound.
test("a group member's project root refuses a run file that is a FIFO with no writer with GROUP_RECORD, read with no wait", async (t) => {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-git-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const file = join(folder, ".limen", "groups", GROUP, "run.json");
	await mkdir(join(file, ".."), { recursive: true });
	execFileSync("mkfifo", [file]);
	const script = [
		`import { limenRoot } from ${JSON.stringify(GIT_MODULE)};`,
		"try {",
		"\tlimenRoot(process.argv[1]);",
		"} catch (error) {",
		"\tconsole.log(JSON.stringify({ class: error.class, code: error.code, message: error.message }));",
		"}",
	].join("\n");
	const member = { LIMEN_GROUP_ID: GROUP, LIMEN_CONTEXT_ROOT: folder, LIMEN_JOB_ID: MEMBER, LIMEN_TEAM_ID: "team-1" };
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", script, folder], {
		env: { ...process.env, ...member },
		encoding: "utf8",
		timeout: NO_WAIT_BOUND_MS,
	});
	const message = `the run file of group ${GROUP} does not read: ${file}: expected a regular file with one name, got "another kind of file"`;
	assert.deepEqual(
		{ failure: run.error?.message, status: run.status, refusal: run.stdout },
		{
			failure: undefined,
			status: 0,
			refusal: `${JSON.stringify({ class: "refused", code: "GROUP_RECORD", message })}\n`,
		},
	);
});

// The status read of a worker's tree must not refresh that tree's index: on stale stat data plain `git status` takes
// index.lock and races the worker's own commit.
// regression: 43c01cf
test("worktreeState reads a tree with stale stat data without rewriting its index", async (context) => {
	const root = await mkdtemp(join(tmpdir(), "limen-u10-"));
	context.after(() => rm(root, { recursive: true, force: true }));
	await repository(root);
	const index = join(root, ".git/index");
	const before = await readFile(index);
	await utimes(join(root, "README.md"), new Date(0), new Date(0));
	assert.deepEqual([worktreeState(root), await readFile(index)], ["clean", before]);
	await writeFile(join(root, "README.md"), "changed\n");
	assert.deepEqual([worktreeState(root), await readFile(index)], ["dirty", before]);
});

/** A workspace without Git in a folder of its own, removed after the test, with the child repository `api`. */
async function workspace(t: TestContext): Promise<string> {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-workspace-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	await repository(join(folder, "api"));
	await mkdir(join(folder, "plain"));
	return folder;
}

// R-237 Open point 3: a record's repository that is gone ended a read with BAD_REPO, a usage error of a command that
// had no --repo, or with git's own words; it is the environment's, with a code of its own.
test("REPO_MISSING: workspaceRepository of a child that is gone, or a folder that is no repository's top, is the environment's failure and names it", async (t) => {
	const root = await workspace(t);
	const missing = (name: string, what: string) => ({
		class: "environment",
		code: "REPO_MISSING",
		next: null,
		message: `"${name}" names no Git repository directly below the workspace ${root}: ${join(root, name)} ${what}`,
	});
	assert.equal(workspaceRepository(root, "api"), join(root, "api"));
	assert.throws(() => workspaceRepository(root, "gone"), missing("gone", "does not exist"));
	assert.throws(
		() => workspaceRepository(root, "plain"),
		missing("plain", "is not the top folder of a Git repository"),
	);
	assert.throws(() => workspaceRepository(root, "../api"), { class: "usage", code: "BAD_REPO" });
});
