// The published copy (A-011 (a), D-181 (2), R-055): the one module of the owner channel's files beside each project's
// copy of its published `main`, which the owner channel writes and R-133, R-134, R-135 and the alerts read. The copies
// live in one folder, a code constant with the test knob LIMEN_COPY_ROOT (T-03, R-055 Decision 13), which only the
// owner channel's account writes (folders 0755, files 0644), so the agents' account reads it and writes none of it.
// Each project has an id, the function of its root that its coordinator's unit takes (R-050), and three names there:
// `<id>`, a symbolic link to the tree `.<id>-<sha>` of the published commit, swapped in by one rename; and
// `<id>.state`, the state of its publication, a JSON file that the alerts read without a grant (Decision 4).
import { readdir, readFile, readlink } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import {
	at,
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
import { COMMIT } from "../job/record.ts";
import { LimenError } from "../outcome.ts";
import { coordinatorId } from "../runtime/coordinator-session.ts";
import { hasCode } from "../system-error.ts";
import { COVERAGE_REASONS, type CoverageReason } from "./coverage-rule.ts";

/** The folder of the copies on the seat (D-181 (2)), which the owner channel's service may write (seat/units.ts). */
export const COPY_FOLDER = "/var/lib/limen/published";
/** The version of the state file's schema; a field added later is optional for a file of this version. */
const STATE_VERSION = 1;
const STATE_SUFFIX = ".state";
/** A project's id, as `coordinatorId` makes it. */
const ID = /^[0-9a-f]{12}$/;
/**
 * A project's name, its folder's base name, as root's entry names it: the name of its entry files, its clone and its
 * state, which the owner channel takes from here (T-25 (2); R-055, Decision 14, F6).
 */
export const PROJECT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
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
	const id = coordinatorId(root);
	return { folder, id, link: join(folder, id), state: join(folder, `${id}${STATE_SUFFIX}`) };
}

/** The name of the tree of the copy at the commit `sha`, beside the link: `.<id>-<sha>`. */
export function treeName(layout: CopyLayout, sha: string): string {
	return `.${layout.id}-${sha}`;
}

/** The copy as a reader finds it: its stable path, through the link, and the commit its tree holds. */
export type Copy = { readonly path: string; readonly sha: string };

/**
 * The copy of `layout`: the link's path and the commit of the tree it names; undefined when there is no link. A link
 * that names anything but a tree of this project is damaged data (BAD_DATA), and a failed read is the file system's.
 */
export async function readCopy(layout: CopyLayout): Promise<Copy | undefined> {
	let target: string;
	try {
		target = await readlink(layout.link);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	const sha = target.slice(`.${layout.id}-`.length);
	if (target !== treeName(layout, sha) || !COMMIT.test(sha)) {
		throw refusedValue(layout.link, { field: "", expected: `a link to .${layout.id}-<commit>`, got: target });
	}
	return { path: layout.link, sha };
}

/** The commits of the trees of `layout` in its folder, the one the link names among them, each once. */
export async function copyTrees(layout: CopyLayout): Promise<readonly string[]> {
	const prefix = `.${layout.id}-`;
	const names = await readdir(layout.folder);
	return names
		.filter((name) => name.startsWith(prefix) && COMMIT.test(name.slice(prefix.length)))
		.map((name) => name.slice(prefix.length))
		.sort();
}

/**
 * The commit a project's publication stops before, why, since when the same commit holds it for the same reason, and
 * how many runs found it so; the alerts ring only from a second run, so a land one run met between its merge and its
 * marker write raises no alarm (R-055, Decision 14, F3).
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
 * `uncovered-commit` once per block that a second run still found, and `publish:failed` once per run of 15 failures
 * (seat/alerts.ts).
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
		sha: matching(COMMIT, "a commit id")(fields.get("sha"), at(field, "sha")),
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
		sha: nullOr(matching(COMMIT, "a commit id"))(fields.get("sha"), at(field, "sha")),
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
