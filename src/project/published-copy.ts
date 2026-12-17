// The published copy (A-011 (a), D-181 (2), R-055): the one module of the owner channel's files beside each project's
// copy of its published `main`, which the owner channel writes and the prompt readers (R-133), R-134, R-135 and the
// alerts read. The copies live in one folder, a code constant with the test knob LIMEN_COPY_ROOT (T-03, R-055 Decision
// 13), which only the owner channel's account writes (folders 0755, files 0644), so the agents' account reads it and
// writes none of it. Each project has an id, the function of its root that its coordinator's unit takes (R-050), and
// these names there: `<id>`, a symbolic link to the tree `.<id>-<sha>` of the published commit, swapped in by one
// rename; `<id>.state`, the state of its publication, a JSON file that the alerts read without a grant (Decision 4);
// `<id>.repository`, the GitHub repository root's entry names, which the owner channel's run writes and the seat sweep's
// checks step reads the check runs of (R-122 Decision 4); once the owner holds a blocked commit, `<id>.hold`, the hold
// record that the owner channel's forced command writes and the seat sweep's hold step reads (R-134); and, once the
// owner lands an owner change, the folder `<id>.owner/` of its land-owner records, one file `<sha>` per commit, which
// the forced command's `land-owner` writes, the seat sweep's owner step reads and the coverage rule covers by (R-135);
// and, once the owner resolves an escalation, the folder `<id>.escalation/` of its escalation records, one file
// `<Q-NNN>` per question, which the forced command's `round` and `abandon` write and the seat sweep's escalation step
// reads (R-178).
// The readers of the state files take only `<id>.state`, so an older Limen ignores the other files. A prompt reader
// finds the copy of its project root through `promptRoot`, which refuses with exit code 4 while there is none or its
// link names no folder, since no reader falls back to the checkout that every job can write (D-181 (3)); a spawn and a
// continuation read their ticket's criteria with the commit beside them through `copiedTree` (R-063).
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, type Stats, statSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, isAbsolute, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import {
	at,
	type BadData,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	parseJson,
	refusedValue,
	string,
	type Validator,
} from "../boundary.ts";
import { testKnob } from "../config.ts";
import { PROJECT_NAME, SHA1_ID } from "../git-names.ts";
import { folderThere, jobFolderFileStart, QUESTION_ID, RESOLUTIONS, type Resolution } from "../job/record.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { coordinatorId } from "../runtime/coordinator-session.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { COVERAGE_REASONS, type CoverageReason } from "./coverage-rule.ts";
import { workspaceByEntries } from "./git.ts";

/** The folder of the copies on the seat (D-181 (2)), which the owner channel's service may write (seat/units.ts). */
export const COPY_FOLDER = "/var/lib/limen/published";
/**
 * Root's command that makes each project's copy: the owner channel's install, step 5.1 of the deployment, which runs
 * the service once before it ends (R-055).
 */
export const COPY_INSTALL = "node /opt/limen/seat/owner-channel.ts install --account <account>";
/** The version of the state file's schema; a field added later is optional for a file of this version. */
const STATE_VERSION = 1;
const STATE_SUFFIX = ".state";
/** A project's id, as `coordinatorId` makes it. */
const ID = /^[0-9a-f]{12}$/;

/**
 * The name of the project at `root` as the owner channel's state file holds it, and as the owner gives it to an action
 * of the forced command: its folder's base name.
 */
export function projectName(root: string): string {
	return basename(root);
}
/** The largest state file a read takes; a larger one is damaged data. */
const STATE_BYTES = 64 * 1024;

/** The folder of the copies: the seat's, or in test mode the folder the knob LIMEN_COPY_ROOT names. */
export function copyFolder(): string {
	return testKnob("LIMEN_COPY_ROOT") ?? COPY_FOLDER;
}

/**
 * Where the files of one project's copy are: the folder of the copies, the project's id, the stable path of the copy,
 * the symbolic link `<folder>/<id>`, and its state file `<folder>/<id>.state`.
 */
export type CopyLayout = {
	readonly folder: string;
	readonly id: string;
	readonly link: string;
	readonly state: string;
};

/** The layout of the copy of the project at the real path `root` in the folder `folder`. */
export function copyLayout(root: string, folder = copyFolder()): CopyLayout {
	return idLayout(coordinatorId(root), folder);
}

/** The layout of the copy of the project whose id is `id` in the folder `folder`. */
function idLayout(id: string, folder: string): CopyLayout {
	return { folder, id, link: join(folder, id), state: join(folder, `${id}${STATE_SUFFIX}`) };
}

/**
 * The stable path of the copy of the project whose id is `id`, through the one check of the link that `promptRoot`
 * makes; undefined while the project has none. It is for a reader that cannot reach the project's root, which
 * `promptRoot` resolves: the research account's scan (seat/research-account.ts, R-201), whose unit hides every home
 * and which takes the id from a request it has checked against that root. Damaged data throws BAD_DATA, as in
 * `promptRoot`.
 */
export function copyRootOf(id: string): string | undefined {
	const layout = idLayout(id, copyFolder());
	return missingOf(layout) === undefined ? layout.link : undefined;
}

/** The name of the tree of the copy at the commit `sha`, beside the link: `.<id>-<sha>`. */
export function treeName(layout: CopyLayout, sha: string): string {
	return `.${layout.id}-${sha}`;
}

/** The copy as a reader finds it: its stable path, through the link, and the commit its tree holds. */
export type Copy = { readonly path: string; readonly sha: string };

/**
 * The copy of `layout`: the link's path and the commit of the tree it names; undefined when there is no link. An entry
 * that is no link, or a link that names anything but a tree of this project, is damaged data (BAD_DATA), and a failed
 * read is the file system's. It reads the link through the one check that the prompt readers share (`linkTarget`,
 * `linkedCommit`; R-133 Decisions 6 and 11).
 */
export async function readCopy(layout: CopyLayout): Promise<Copy | undefined> {
	const target = linkTarget(layout);
	return target === undefined ? undefined : { path: layout.link, sha: linkedCommit(layout, target) };
}

/**
 * The commit of the tree that `target`, what the link of `layout` names, is; BAD_DATA naming the link when it names
 * anything but a tree of this project. With `linkTarget`, the one check of the link, which the owner channel's reader
 * and the prompt readers share (R-133 Decision 6).
 */
function linkedCommit(layout: CopyLayout, target: string): string {
	const sha = commitOfLink(layout, target);
	if (sha instanceof LimenError) {
		throw sha;
	}
	return sha;
}

/** `linkedCommit`'s answer with its BAD_DATA as a value, for `limen status`'s line of the copy (`copyGap`). */
function commitOfLink(layout: CopyLayout, target: string): string | BadData {
	const sha = target.slice(`.${layout.id}-`.length);
	return target !== treeName(layout, sha) || !SHA1_ID.test(sha)
		? refusedValue(layout.link, { field: "", expected: `a link to .${layout.id}-<commit>`, got: target })
		: sha;
}

/**
 * The folder the prompt readers take the files of the project at `projectRoot` from (A-011 (a), A-096): the stable path
 * of its published copy, found by the real path of the root as the owner channel and the coordinator's start name it
 * (R-050), so a root reached through a symbolic link finds the same copy. Synchronous, as every reader it serves is
 * (R-133 Decision 6). Its `.limen/` stays in the checkout, which this does not move. With no link, or a link that
 * names no folder because its tree is gone, it throws NO_PUBLISHED_COPY (exit code 4), naming the link and the
 * deployment step that makes it, also for a workspace without Git, which has no published `main` and so no copy
 * (D-181 (3)): no reader falls back to the checkout, and none reads a copy with no files, which would leave every part
 * out silently (Decision 10 (a), AC-6). An entry at the link's path that is no link, or a link that names no tree of
 * the project, is damaged data (BAD_DATA, Decision 11), and any other failed read is the file system's.
 */
export function promptRoot(projectRoot: string): string {
	const real = realpathSync(projectRoot);
	const layout = copyLayout(real);
	const missing = missingOf(layout);
	if (missing !== undefined) {
		throw noPublishedCopy(real, missing);
	}
	return layout.link;
}

/**
 * A copy the prompt readers find missing: its link's path, and the tree the link names when the link is there but
 * names no folder, since its tree is gone (`target`); undefined `target` for no link.
 */
export type MissingCopy = { readonly link: string; readonly target: string | undefined };

/**
 * The published copy of the project at `projectRoot` while it is missing, as `promptRoot` finds it; undefined while
 * the link names a folder. Damaged data throws BAD_DATA, as in `promptRoot`.
 */
export function missingCopy(projectRoot: string): MissingCopy | undefined {
	return missingOf(copyLayout(realpathSync(projectRoot)));
}

/**
 * `missingCopy` for the line of `limen status`, with damaged data at the link (BAD_DATA) given as a value, so the rest
 * of the summary still prints (R-133 Decision 11); any other failed read throws, as in `promptRoot`.
 */
export function missingCopyOrDamage(projectRoot: string): MissingCopy | BadData | undefined {
	return copyGap(copyLayout(realpathSync(projectRoot)));
}

/**
 * The copy of `layout` while it is missing, through the one check of the link (`linkTarget`, `linkedCommit`): no link,
 * or a link to a tree of the project that is no folder; undefined while the link names a folder. The prompt readers
 * refuse such a copy, and the owner channel writes it again, so its run repairs what the refusal names (R-133 Decision
 * 12 F5).
 */
export function missingOf(layout: CopyLayout): MissingCopy | undefined {
	const gap = copyGap(layout);
	if (gap instanceof LimenError) {
		throw gap;
	}
	return gap;
}

/** `missingOf`'s answer with the link's BAD_DATA as a value (`linkedCopy`). */
function copyGap(layout: CopyLayout): MissingCopy | BadData | undefined {
	const copy = linkedCopy(layout);
	return typeof copy === "string" ? undefined : copy;
}

/**
 * The commit of the published copy of the project at `projectRoot` from one reading of its link, for the Done label of
 * the owner parts: undefined while the copy is missing, as `missingCopy` finds it, and the link's BAD_DATA as a value,
 * which `limen status` names on its copy line (R-133 Decision 11), so a link replaced after the read cannot fail it;
 * any other failed read throws, as in `promptRoot`.
 */
export function copiedCommitOrDamage(projectRoot: string): string | BadData | undefined {
	const copy = linkedCopy(copyLayout(realpathSync(projectRoot)));
	return typeof copy === "string" || copy instanceof LimenError ? copy : undefined;
}

/**
 * What one reading of the link of `layout` finds (`linkState`, `commitOfLink`): the commit of the tree it names
 * while that tree is a folder, the copy while it is missing, or the link's BAD_DATA as a value.
 */
function linkedCopy(layout: CopyLayout): string | MissingCopy | BadData {
	const target = linkState(layout);
	if (target === undefined) {
		return { link: layout.link, target: undefined };
	}
	if (target instanceof LimenError) {
		return target;
	}
	const commit = commitOfLink(layout, target);
	if (commit instanceof LimenError) {
		return commit;
	}
	return isFolder(layout.link) ? commit : { link: layout.link, target };
}

/** Whether `path`, its links followed, is a folder; false when it leads nowhere, and any other failed read throws. */
function isFolder(path: string): boolean {
	try {
		return statSync(path).isDirectory();
	} catch (error) {
		if (missingPath(error)) {
			return false;
		}
		throw error;
	}
}

/**
 * What the link of `layout` names, the one reader of the link: undefined when there is no link; BAD_DATA naming its
 * path for an entry there that is no link (a plain file or a folder), as a link to anything but a tree of the project
 * is (`linkedCommit`, R-133 Decision 11); any other failed read is the file system's.
 */
function linkTarget(layout: CopyLayout): string | undefined {
	const target = linkState(layout);
	if (target instanceof LimenError) {
		throw target;
	}
	return target;
}

/**
 * `linkTarget`'s answer with its BAD_DATA as a value: the entry at the link's path is looked at first (`lstat`), so an
 * absent one and one that is no link are each a value; a read of the link that fails after that look is the file
 * system's.
 */
function linkState(layout: CopyLayout): string | undefined | BadData {
	const entry = lstatSync(layout.link, { throwIfNoEntry: false });
	if (entry === undefined) {
		return undefined;
	}
	if (!entry.isSymbolicLink()) {
		const expected = `a link to .${layout.id}-<commit>`;
		return refusedValue(layout.link, { field: "", expected, got: "another kind of file" });
	}
	return readlinkSync(layout.link);
}

/**
 * NO_PUBLISHED_COPY for the project at the real path `root`: the copy's link and what is wrong with it (`missing`), why
 * the prompts and the settings need it (R-137), and the step that makes it; for a workspace without Git, the line that
 * it has none to publish. The workspace is told by the root's entries, running no git (`workspaceByEntries`), since the
 * poller's and the alerts' accounts meet this refusal in the worker's checkout too (R-137 Decision 10 F1). Its `next`
 * is null, since only root makes the copy, and that is no Limen command (T-37).
 */
function noPublishedCopy(root: string, missing: MissingCopy): LimenError {
	const what = missing.target === undefined ? "is missing" : `names ${missing.target}, which is no folder`;
	const workspace = workspaceByEntries(root)
		? ` ${root} is a workspace without Git, which has no published main, so it has no copy.`
		: "";
	return environmentError(
		"NO_PUBLISHED_COPY",
		`no published copy of the project ${root}: ${missing.link} ${what}. Limen reads a prompt's project files and the settings of .agents/limen/limits.json only from that copy, which the owner channel writes after each publication of main; step 5.1 of the deployment makes it (as root: ${COPY_INSTALL}).${workspace}`,
	);
}

/** The commits of the trees of `layout` in its folder, the one the link names among them, each once. */
export async function copyTrees(layout: CopyLayout): Promise<readonly string[]> {
	const prefix = `.${layout.id}-`;
	const names = await readdir(layout.folder);
	return names
		.filter((name) => name.startsWith(prefix) && SHA1_ID.test(name.slice(prefix.length)))
		.map((name) => name.slice(prefix.length))
		.sort();
}

/**
 * The commit a project's publication stops before, why, since when the same commit holds it for the same reason, and
 * how many runs found it so; the alerts ring only from a later run, so a land one run met between its merge and its
 * marker write raises no alarm (R-055, Decision 14, F3). For `diverged` the commit is the published one, which the
 * agents' `main` left and its repair returns to, so the block keeps its first time while that `main` moves (R-156).
 */
export type CopyBlock = {
	readonly sha: string;
	readonly reason: CoverageReason;
	readonly since: string;
	readonly runs: number;
};
/** A run of failed runs in a row: how many, since when, and what the last one said. */
export type CopyFailures = { readonly runs: number; readonly since: string; readonly last: string };
/**
 * The state of a project's publication (R-055, Change 4): the project's name, the commit published on GitHub's `main`
 * (null before a run read it), the commit that holds the next one, and the failed runs in a row. The alerts ring
 * `uncovered-commit`, or `publish:diverged` for a diverged block, once per block that `held-commit-runs` runs found,
 * and `publish:failed` once per run of `failed-runs` failures, two limits of the registry (seat/alerts.ts).
 */
export type CopyState = {
	readonly version: typeof STATE_VERSION;
	readonly project: string;
	readonly sha: string | null;
	readonly blocked: CopyBlock | null;
	readonly failures: CopyFailures | null;
};

function blockOf(value: unknown, field: string): CopyBlock {
	const fields = object(["sha", "reason", "since", "runs"])(value, field);
	return {
		sha: matching(SHA1_ID, "a commit id")(fields.get("sha"), at(field, "sha")),
		reason: oneOf(COVERAGE_REASONS)(fields.get("reason"), at(field, "reason")),
		since: isoTime(fields.get("since"), at(field, "since")),
		runs: numberIn({ integer: true, min: 1 })(fields.get("runs"), at(field, "runs")),
	};
}

function failuresOf(value: unknown, field: string): CopyFailures {
	const fields = object(["runs", "since", "last"])(value, field);
	return {
		runs: numberIn({ integer: true, min: 1 })(fields.get("runs"), at(field, "runs")),
		since: isoTime(fields.get("since"), at(field, "since")),
		last: string(fields.get("last"), at(field, "last")),
	};
}

/** The validator of the state file (T-27 (2)): each field of this version, and none other. */
const copyStateOf: Validator<CopyState> = (value, field) => {
	const fields = object(["version", "project", "sha", "blocked", "failures"])(value, field);
	return {
		version: oneOf([STATE_VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT_NAME, "a project's name")(fields.get("project"), at(field, "project")),
		sha: nullOr(matching(SHA1_ID, "a commit id"))(fields.get("sha"), at(field, "sha")),
		blocked: nullOr(blockOf)(fields.get("blocked"), at(field, "blocked")),
		failures: nullOr(failuresOf)(fields.get("failures"), at(field, "failures")),
	};
};

/**
 * The state file at `path`, parsed at the boundary: undefined when there is none; BAD_DATA, naming the file and the
 * field, for one that is too large or damaged; any other failed read is the file system's.
 */
export async function readCopyState(path: string): Promise<CopyState | undefined> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	if (text.length > STATE_BYTES) {
		throw refusedValue(path, { field: "", expected: `a file of at most ${STATE_BYTES} bytes`, got: text });
	}
	const state = parseJson(path, text, copyStateOf);
	if (state instanceof LimenError) {
		throw state;
	}
	return state;
}

/** Writes `state` as the state file at `path`, atomically, readable by every account and written by its owner alone. */
export async function writeCopyState(path: string, state: CopyState): Promise<void> {
	await atomicWrite(path, `${JSON.stringify(state, null, "\t")}\n`, { mode: 0o644 });
}

/** The state files in the folder of the copies, each by its path; none when the folder does not exist. */
export async function copyStateFiles(folder: string): Promise<readonly string[]> {
	let names: string[];
	try {
		names = await readdir(folder);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	}
	return names
		.filter((name) => name.endsWith(STATE_SUFFIX) && ID.test(name.slice(0, -STATE_SUFFIX.length)))
		.sort()
		.map((name) => join(folder, name));
}

/** The state of a project's publication before its first run. */
export function firstCopyState(project: string): CopyState {
	return { version: STATE_VERSION, project, sha: null, blocked: null, failures: null };
}

/**
 * The commit of the published copy of the project at `projectRoot`, found by the real path of the root as `promptRoot`
 * finds it, read from the link alone, since the commit needs no tree: the published tip that `limen replay` and the
 * sweep's hold step judge and move `main` against (R-134). NO_PUBLISHED_COPY (exit code 4) while there is no link, and
 * BAD_DATA for a link that names no tree of the project, as in `promptRoot`.
 */
export function copiedCommit(projectRoot: string): string {
	const real = realpathSync(projectRoot);
	const layout = copyLayout(real);
	const target = linkTarget(layout);
	if (target === undefined) {
		throw noPublishedCopy(real, { link: layout.link, target: undefined });
	}
	return linkedCommit(layout, target);
}

/** A tree of a published copy, `.<id>-<sha>`: its folder, and the commit it holds. */
export type CopiedTree = { readonly commit: string; readonly folder: string };

/**
 * The tree the link of the published copy of the project at `projectRoot` names, with its commit: one reading of the
 * link gives both, so a publication after it cannot pair a text read from the tree with another commit, as the
 * criteria of a job and their commit must not be (R-063 Decision 6). NO_PUBLISHED_COPY (exit code 4) and BAD_DATA as in
 * `promptRoot`.
 */
export function copiedTree(projectRoot: string): CopiedTree {
	const real = realpathSync(projectRoot);
	const layout = copyLayout(real);
	const target = linkTarget(layout);
	if (target === undefined) {
		throw noPublishedCopy(real, { link: layout.link, target: undefined });
	}
	const commit = linkedCommit(layout, target);
	const folder = join(layout.folder, target);
	if (!isFolder(folder)) {
		throw noPublishedCopy(real, { link: layout.link, target });
	}
	return { commit, folder };
}

/**
 * The text of the file at `path`, from the root of the copy's tree `tree` (`copiedTree`); undefined when the tree holds
 * no such file, and any other failed read is the file system's. The copy keeps a link that a job's branch landed as a
 * link, and a text read through it is no text a review saw (D-230 (2)), so BAD_DATA refuses a link at any part of the
 * path (`unlinkedEntry`) and a last part that is no regular file; it also refuses an absolute path and a `..` part,
 * since a continuation's path comes from a record, which no caller's check of its argument guards (R-169 Decisions).
 */
export function copiedText(tree: CopiedTree, path: string): string | undefined {
	if (isAbsolute(path) || path.split("/").includes("..")) {
		const got = isAbsolute(path) ? "an absolute path" : "a .. part";
		throw refusedValue(path, {
			field: "",
			expected: "a path of the published copy, relative and with no .. part",
			got,
		});
	}
	const file = join(tree.folder, path);
	try {
		const entry = unlinkedEntry(tree, path);
		if (!entry.isFile()) {
			const got = entry.isDirectory() ? "a folder" : "another kind of file";
			throw refusedValue(file, { field: "", expected: "a regular file", got });
		}
		return readFileSync(file, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The entry at `path` in the copy's tree `tree`, found with no link followed: `lstat` follows a link at every part of a
 * path but its last, so the parts are looked at in turn from the tree down, and the first link refuses with BAD_DATA,
 * naming the link in full, since a refusal cuts the value it got. The tree's folder is the one `copiedTree` resolved
 * from the copy's link, so only the parts of `path` are looked at. A missing part throws as `lstat` does.
 */
function unlinkedEntry(tree: CopiedTree, path: string): Stats {
	const parts = path.split("/");
	for (let end = 1; ; end += 1) {
		const part = parts.slice(0, end).join("/");
		const entry = lstatSync(join(tree.folder, part));
		if (entry.isSymbolicLink()) {
			throw refusedValue(join(tree.folder, part), {
				field: "",
				expected: "a path of the published copy that no symbolic link leads through",
				got: `a symbolic link at ${part}`,
			});
		}
		if (end >= parts.length) {
			return entry;
		}
	}
}

/** The version of the hold record's schema (R-134 Change 1). */
const HOLD_VERSION = 1;
const HOLD_SUFFIX = ".hold";
/**
 * The umask of the writer of the hold record, the land-owner records and the repository file: the owner channel's
 * service's, whatever umask the ssh session of the forced command gives.
 */
const WRITER_UMASK = 0o022;
/** The largest hold record a read takes; a larger one is damaged data. */
const HOLD_BYTES = 4 * 1024;

/**
 * The owner's hold of a commit that holds a project's publication (T-22 (1), R-134 Change 1): the project's name, the
 * held commit's full id and when the owner channel's forced command recorded it. Only the owner channel's account
 * writes it, `<id>.hold` beside the state file, and the seat sweep of the agents' account reads it.
 */
export type HoldRecord = {
	readonly version: typeof HOLD_VERSION;
	readonly project: string;
	readonly sha: string;
	readonly at: string;
};

/** The validator of the hold record (T-27 (2)): each field of this version, and none other. */
const holdRecordOf: Validator<HoldRecord> = (value, field) => {
	const fields = object(["version", "project", "sha", "at"])(value, field);
	return {
		version: oneOf([HOLD_VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT_NAME, "a project's name")(fields.get("project"), at(field, "project")),
		sha: matching(SHA1_ID, "a commit id")(fields.get("sha"), at(field, "sha")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
};

/** The path of the hold record beside the state file `state`: `<folder>/<id>.hold`. */
export function holdRecordPath(state: string): string {
	return `${state.slice(0, -STATE_SUFFIX.length)}${HOLD_SUFFIX}`;
}

/** The hold record of `project` for its commit `sha` (40 hex), recorded at `at`. */
export function holdRecord(project: string, sha: string, at: string): HoldRecord {
	return { version: HOLD_VERSION, project, sha, at };
}

/**
 * The hold record at `path`, parsed at the boundary: undefined when there is none; BAD_DATA, naming the file and the
 * field, for one that is too large or damaged; any other failed read is the file system's.
 */
export async function readHoldRecord(path: string): Promise<HoldRecord | undefined> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	if (text.length > HOLD_BYTES) {
		throw refusedValue(path, { field: "", expected: `a file of at most ${HOLD_BYTES} bytes`, got: text });
	}
	const record = parseJson(path, text, holdRecordOf);
	if (record instanceof LimenError) {
		throw record;
	}
	return record;
}

/**
 * Writes `record` as the hold record at `path`, atomically, with mode 0644 under the umask 0022 of the copy's writer,
 * whatever umask the forced command's ssh session started with, so every account reads it and no other writes it.
 */
export async function writeHoldRecord(path: string, record: HoldRecord): Promise<void> {
	await writeBesideCopy(path, record);
}

/**
 * Writes `value` as JSON at `path` beside the copies, atomically, with mode 0644 under the umask 0022 of the copy's
 * writer, so every account reads it and no other writes it.
 */
async function writeBesideCopy(path: string, value: HoldRecord | RepositoryFile): Promise<void> {
	await underWriterUmask(() => atomicWrite(path, `${JSON.stringify(value, null, "\t")}\n`, { mode: 0o644 }));
}

/**
 * `work` under the umask 0022 of the copy's writer, whatever umask the process started with. The owner channel's run
 * and its forced command each write one file or folder at a time, so the umask they set for it reaches no other write.
 */
async function underWriterUmask(work: () => Promise<void>): Promise<void> {
	const mask = process.umask(WRITER_UMASK);
	try {
		await work();
	} finally {
		process.umask(mask);
	}
}

/** The version of a land-owner record's schema (R-135 Change 1). */
const OWNER_VERSION = 1;
/** The folder of a project's land-owner records beside its state file: `<id>.owner/`. */
const OWNER_SUFFIX = ".owner";
/** The largest land-owner record a read takes; a larger one is damaged data. */
const OWNER_BYTES = 4 * 1024;

/**
 * The owner's decision that one commit changes a project's owner files (D-182 (3), R-135 Change 1): the project's name,
 * the commit's full id and when the owner channel's action `land-owner` recorded it. Only the owner channel's account
 * writes it, one file per commit, `<id>.owner/<sha>` beside the state file, so several wait and none replaces another
 * (R-135 Decision 6); the seat sweep's owner step brings its commit into the agents' `main`, and the coverage rule
 * covers that commit, or the merge that brings it, by the record (rule (3)).
 */
export type OwnerRecord = {
	readonly version: typeof OWNER_VERSION;
	readonly project: string;
	readonly sha: string;
	readonly at: string;
};

/** The validator of a land-owner record (T-27 (2)): each field of this version, and none other. */
const ownerRecordOf: Validator<OwnerRecord> = (value, field) => {
	const fields = object(["version", "project", "sha", "at"])(value, field);
	return {
		version: oneOf([OWNER_VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT_NAME, "a project's name")(fields.get("project"), at(field, "project")),
		sha: matching(SHA1_ID, "a commit id")(fields.get("sha"), at(field, "sha")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
};

/** The folder of the land-owner records beside the state file `state`: `<folder>/<id>.owner`. */
export function ownerRecordFolder(state: string): string {
	return `${state.slice(0, -STATE_SUFFIX.length)}${OWNER_SUFFIX}`;
}

/** The land-owner record of `project` for its commit `sha` (40 hex), recorded at `at`. */
export function ownerRecord(project: string, sha: string, at: string): OwnerRecord {
	return { version: OWNER_VERSION, project, sha, at };
}

/**
 * The land-owner records beside the state file `state`, oldest first, then by commit; none while there is no folder
 * of them. The folder is taken only as a folder and each record only as a regular file with one name, never through a
 * link (`folderThere`, `jobFolderFileStart`; R-052 Decision 8), and a name that is no full commit id, as a write's
 * temp, is no record. BAD_DATA names a record that is too large or damaged, or that names another commit than its
 * file's name; any other failed read is the file system's. Synchronous, as the coverage rule that takes them is.
 */
export function readOwnerRecords(state: string): readonly OwnerRecord[] {
	const folder = ownerRecordFolder(state);
	if (!folderThere(folder)) {
		return [];
	}
	const records: OwnerRecord[] = [];
	for (const name of readdirSync(folder).filter((each) => SHA1_ID.test(each))) {
		const path = join(folder, name);
		const read = jobFolderFileStart(path, OWNER_BYTES + 1);
		if (read === undefined) {
			continue;
		}
		if (read.size > OWNER_BYTES) {
			throw refusedValue(path, { field: "", expected: `a file of at most ${OWNER_BYTES} bytes`, got: read.size });
		}
		const record = parseJson(path, read.start.toString("utf8"), ownerRecordOf);
		if (record instanceof LimenError) {
			throw record;
		}
		if (record.sha !== name) {
			throw refusedValue(path, { field: "sha", expected: `${name}, the commit of the file's name`, got: record.sha });
		}
		records.push(record);
	}
	// ISO times of one length, then commit ids, sort as plain strings; no two records have one commit.
	const key = (record: OwnerRecord) => `${record.at} ${record.sha}`;
	return records.sort((a, b) => (key(a) < key(b) ? -1 : 1));
}

/**
 * Writes `record` as the land-owner record `<id>.owner/<sha>` beside the state file `state`: the folder made when there
 * is none, mode 0755, and the record atomically, mode 0644, both under the umask 0022 of the copy's writer, whatever
 * umask the forced command's ssh session started with, so every account reads them and no other writes them. A folder
 * there that is no folder, a link included, is BAD_DATA, and nothing is written.
 */
export async function writeOwnerRecord(state: string, record: OwnerRecord): Promise<void> {
	const folder = ownerRecordFolder(state);
	await underWriterUmask(async () => {
		if (!folderThere(folder)) {
			await makeDurableFolder(folder);
		}
		await atomicWrite(join(folder, record.sha), `${JSON.stringify(record, null, "\t")}\n`, { mode: 0o644 });
	});
}

/** The version of an escalation record's schema (R-178 Change 6). */
const ESCALATION_VERSION = 1;
/** The folder of a project's escalation records beside its state file: `<id>.escalation/`. */
const ESCALATION_SUFFIX = ".escalation";
/** The largest escalation record a read takes; a larger one is damaged data. */
const ESCALATION_BYTES = 4 * 1024;

/**
 * The owner's resolution of one escalation (A-015 L3, R-178 Change 6): the project's name, the question's number, the
 * action, `round` or `abandon`, and when the owner channel's forced command recorded it. Only the owner channel's
 * account writes it, one file per question, `<id>.escalation/<Q-NNN>` beside the state file, so one owner action
 * resolves one escalation; the seat sweep's escalation step applies it (src/runtime/escalation-step.ts), which checks
 * the question's kind and state, so a forged record resolves at most an open escalation (the ticket's Risk).
 */
export type EscalationRecord = {
	readonly version: typeof ESCALATION_VERSION;
	readonly project: string;
	readonly question: string;
	readonly action: Resolution;
	readonly at: string;
};

/** The validator of an escalation record (T-27 (2)): each field of this version, and none other. */
const escalationRecordOf: Validator<EscalationRecord> = (value, field) => {
	const fields = object(["version", "project", "question", "action", "at"])(value, field);
	return {
		version: oneOf([ESCALATION_VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT_NAME, "a project's name")(fields.get("project"), at(field, "project")),
		question: matching(QUESTION_ID, "a question number, Q- and three or more digits")(
			fields.get("question"),
			at(field, "question"),
		),
		action: oneOf(RESOLUTIONS)(fields.get("action"), at(field, "action")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
};

/** The folder of the escalation records beside the state file `state`: `<folder>/<id>.escalation`. */
export function escalationRecordFolder(state: string): string {
	return `${state.slice(0, -STATE_SUFFIX.length)}${ESCALATION_SUFFIX}`;
}

/** The escalation record of `project` for its question `question` and the owner's `action`, recorded at `at`. */
export function escalationRecord(project: string, question: string, action: Resolution, at: string): EscalationRecord {
	return { version: ESCALATION_VERSION, project, question, action, at };
}

/**
 * The escalation records beside the state file `state`, by question number; none while there is no folder of them.
 * The folder is taken only as a folder and each record only as a regular file with one name, never through a link, as
 * the land-owner records are (`readOwnerRecords`), and a name that is no question number, as a write's temp, is no
 * record. BAD_DATA names a record that is too large or damaged, or that names another question than its file's name;
 * any other failed read is the file system's.
 */
export function readEscalationRecords(state: string): readonly EscalationRecord[] {
	const folder = escalationRecordFolder(state);
	if (!folderThere(folder)) {
		return [];
	}
	const records: EscalationRecord[] = [];
	for (const name of readdirSync(folder).filter((each) => QUESTION_ID.test(each))) {
		const path = join(folder, name);
		const read = jobFolderFileStart(path, ESCALATION_BYTES + 1);
		if (read === undefined) {
			continue;
		}
		if (read.size > ESCALATION_BYTES) {
			throw refusedValue(path, { field: "", expected: `a file of at most ${ESCALATION_BYTES} bytes`, got: read.size });
		}
		const record = parseJson(path, read.start.toString("utf8"), escalationRecordOf);
		if (record instanceof LimenError) {
			throw record;
		}
		if (record.question !== name) {
			const expected = `${name}, the question of the file's name`;
			throw refusedValue(path, { field: "question", expected, got: record.question });
		}
		records.push(record);
	}
	return records.sort((a, b) => Number(a.question.slice(2)) - Number(b.question.slice(2)));
}

/**
 * Writes `record` as the escalation record `<id>.escalation/<Q-NNN>` beside the state file `state`, as a land-owner
 * record is written (`writeOwnerRecord`): the folder made when there is none, mode 0755, and the record atomically,
 * mode 0644, both under the umask 0022 of the copy's writer. The record is written only where none has its name, so of
 * two owner actions on one question only the first writes, and the other fails with EEXIST and changes nothing (R-178
 * review round 1 (3)). A folder there that is no folder is BAD_DATA, and nothing is written.
 */
export async function writeEscalationRecord(state: string, record: EscalationRecord): Promise<void> {
	const folder = escalationRecordFolder(state);
	const text = `${JSON.stringify(record, null, "\t")}\n`;
	await underWriterUmask(async () => {
		if (!folderThere(folder)) {
			await makeDurableFolder(folder);
		}
		await atomicWrite(join(folder, record.question), text, { mode: 0o644, exclusive: true });
	});
}

/** The version of the repository file's schema (R-122 Change 1). */
const REPOSITORY_VERSION = 1;
const REPOSITORY_SUFFIX = ".repository";
/** The largest repository file a read takes; a larger one is damaged data. */
const REPOSITORY_BYTES = 4 * 1024;
/** The address every remote of root's entries names (B1″): GitHub over HTTPS, which the write token opens. */
export const GITHUB_ADDRESS = "https://github.com/";
/**
 * A GitHub repository as `<owner>/<name>`: an owner of letters, digits and inner hyphens, at most 39 characters, and a
 * name of letters, digits, `.`, `_` and `-`, at most 100, neither `.` nor `..`, as GitHub names them; the checks step
 * puts it into an API path and Limen into a URL, so nothing else may stand there (z. 15).
 */
const REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.\.?$)[A-Za-z0-9._-]{1,100}$/;

/**
 * The GitHub repository of a project (R-122 Change 1, Decision 4): the project's name and the repository, `<owner>/
 * <name>`, that its remote in root's entry names. Only the owner channel's account writes it, `<id>.repository` beside
 * the state file, from root's entry, and the seat sweep's checks step and the coordinator's hook read it.
 */
export type RepositoryFile = {
	readonly version: typeof REPOSITORY_VERSION;
	readonly project: string;
	readonly repository: string;
};

/** The validator of the repository file (T-27 (2)): each field of this version, and none other. */
const repositoryFileOf: Validator<RepositoryFile> = (value, field) => {
	const fields = object(["version", "project", "repository"])(value, field);
	return {
		version: oneOf([REPOSITORY_VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT_NAME, "a project's name")(fields.get("project"), at(field, "project")),
		repository: matching(REPOSITORY, "a GitHub repository, <owner>/<name>")(
			fields.get("repository"),
			at(field, "repository"),
		),
	};
};

/** The path of the repository file beside the state file `state`: `<folder>/<id>.repository`. */
export function repositoryFilePath(state: string): string {
	return `${state.slice(0, -STATE_SUFFIX.length)}${REPOSITORY_SUFFIX}`;
}

/** The repository file of `project` naming the repository `repository`, `<owner>/<name>`. */
export function repositoryFile(project: string, repository: string): RepositoryFile {
	return { version: REPOSITORY_VERSION, project, repository };
}

/**
 * The repository, `<owner>/<name>`, of a GitHub address `https://github.com/<owner>/<name>`, with or without `.git` at
 * its end; undefined for any other address.
 */
export function githubRepository(address: string): string | undefined {
	if (!address.startsWith(GITHUB_ADDRESS)) {
		return undefined;
	}
	const path = address.slice(GITHUB_ADDRESS.length);
	const repository = path.endsWith(".git") ? path.slice(0, -".git".length) : path;
	return REPOSITORY.test(repository) ? repository : undefined;
}

/**
 * The repository file at `path`, parsed at the boundary: undefined when there is none; BAD_DATA, naming the file and
 * the field, for one that is too large or damaged; any other failed read is the file system's. Synchronous, as the
 * coordinator's hook computes a wake's header (src/project/project-wake.ts).
 */
export function readRepositoryFile(path: string): RepositoryFile | undefined {
	const file = repositoryFileOrDamage(path);
	if (file instanceof LimenError) {
		throw file;
	}
	return file;
}

/**
 * `readRepositoryFile` with its BAD_DATA given as a value, for the owner channel's run, which writes a damaged file
 * anew (seat/owner-channel.ts, R-249); any other failed read throws.
 */
export function repositoryFileOrDamage(path: string): RepositoryFile | BadData | undefined {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	if (text.length > REPOSITORY_BYTES) {
		return refusedValue(path, { field: "", expected: `a file of at most ${REPOSITORY_BYTES} bytes`, got: text });
	}
	return parseJson(path, text, repositoryFileOf);
}

/** Writes `file` as the repository file at `path`, as the hold record is written (`writeBesideCopy`). */
export async function writeRepositoryFile(path: string, file: RepositoryFile): Promise<void> {
	await writeBesideCopy(path, file);
}
