// A project's wake (R-134 Change 4, D-184 (4)): a wake that belongs to a project, not to a job, such as the seat
// sweep's hold step leaves once it moved a held commit and every commit after it off `main`. Each wake is one folder,
// `.limen/project-wakes/<kind>-<sha12>/`, made whole by one rename, holding the regular file `wake` with its kind and
// the commit's full id, and the `notify/claims|delivered` layout of a job folder, so the claims and receipts of
// src/job/wake-delivery.ts serve it under R-132's rules with no lock and no record field (R-134 Decision 9). A job can
// write `.limen/`, so the writer and the reader take the folders only as folders, by the one folder rule of
// src/job/record.ts (`folderThere`), and the file only as a regular file with one name, never through a link (R-052
// Decision 8), as src/job/wake-delivery.ts appends the folder's log; the file holds no text a model reads: the
// coordinator's hook computes the header at delivery from git alone, by the table of kinds, so a forged file names at
// most a hold whose branch exists. R-122 adds the kind `check`; no step removes a delivered wake's folder.
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { atomicRename, atomicWrite, TEMPORARY_NAME, temporaryPath } from "../atomic-write.ts";
import { COMMIT, folderThere } from "../job/record.ts";
import { hasCode } from "../system-error.ts";
import { branchTip, commitsNotIn, holdsCommit, isAncestor } from "./git.ts";
import { heldBranch } from "./replaying.ts";

/** The folder of a project's wakes below its `.limen/`, and the file of each wake. */
const FOLDER = "project-wakes";
const FILE = "wake";
/** The digits of the commit a wake's folder name keeps. */
const KEY_DIGITS = 12;
/** The largest wake file a read takes: a kind and a commit id on one line. */
const WAKE_BYTES = 256;
/** A read that follows no link and does not wait on a pipe, as the job record's guarded read opens a file. */
const READ_FLAGS = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;

/**
 * The kinds of a project's wake, each with its header, which the hook computes from git when it delivers the wake, or
 * undefined when git no longer holds what the wake names, and then the wake is not delivered.
 */
const KINDS = {
	hold: holdHeader,
} as const satisfies Readonly<Record<string, (root: string, sha: string) => string | undefined>>;

/** A kind of a project's wake. */
export type ProjectWakeKind = keyof typeof KINDS;
/** A project's wake as its folder holds it: the folder, its kind and the full id of its commit. */
export type ProjectWake = { readonly folder: string; readonly kind: ProjectWakeKind; readonly sha: string };

/** The folder of the wakes of the project at `root`. */
export function projectWakesFolder(root: string): string {
	return join(root, ".limen", FOLDER);
}

/** The name of the folder of the wake of `kind` for the commit `sha`: `<kind>-<sha12>`. */
function wakeName(kind: ProjectWakeKind, sha: string): string {
	return `${kind}-${sha.slice(0, KEY_DIGITS)}`;
}

/**
 * Leaves the wake of `kind` for the commit `sha` (40 hex) in the project at `root`, unless one is there already, as a
 * folder delivered or not: the folder is made beside its place with its file, then renamed into place in one rename,
 * so a reader finds it whole or not at all. True when it left one. A link or another kind of file at the folder of the
 * wakes or at the wake's place is BAD_DATA, and nothing is written.
 */
export async function leaveProjectWake(root: string, kind: ProjectWakeKind, sha: string): Promise<boolean> {
	const folder = projectWakesFolder(root);
	if (!folderThere(folder)) {
		await mkdir(folder, { recursive: true });
		folderThere(folder);
	}
	const place = join(folder, wakeName(kind, sha));
	if (folderThere(place)) {
		return false;
	}
	const made = temporaryPath(place);
	try {
		await mkdir(made);
		await atomicWrite(join(made, FILE), `${kind} ${sha}\n`, { exclusive: true });
		await atomicRename(made, place);
	} catch (error) {
		await rm(made, { recursive: true, force: true });
		// Another sweep left the same wake first; its folder is the one that counts.
		if (hasCode(error, "ENOTEMPTY") || hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	return true;
}

/**
 * The wakes of the project at `root`, oldest name first, and each entry of their folder that is no wake, by its path
 * and why: an entry that is no folder, a wake file that is a link, of another kind or with another kind and commit than
 * its folder's name says. None when the folder of the wakes is not there; a link there is BAD_DATA.
 */
export function projectWakes(root: string): {
	readonly wakes: readonly ProjectWake[];
	readonly damaged: readonly string[];
} {
	const folder = projectWakesFolder(root);
	if (!folderThere(folder)) {
		return { wakes: [], damaged: [] };
	}
	const wakes: ProjectWake[] = [];
	const damaged: string[] = [];
	for (const name of readdirSync(folder).sort()) {
		if (TEMPORARY_NAME.test(name)) {
			continue;
		}
		const path = join(folder, name);
		const wake = wakeAt(path, name);
		if (typeof wake === "string") {
			damaged.push(`${path}: ${wake}`);
		} else {
			wakes.push(wake);
		}
	}
	return { wakes, damaged };
}

/** The wake in the folder `path` named `name`, or why it is none. */
function wakeAt(path: string, name: string): ProjectWake | string {
	const info = lstatSync(path, { throwIfNoEntry: false });
	if (!info?.isDirectory()) {
		return info?.isSymbolicLink() ? "a symbolic link, not a folder" : "not a folder";
	}
	const text = wakeText(join(path, FILE));
	if (text === undefined) {
		return `its ${FILE} is no regular file with one name`;
	}
	const [kind = "", sha = "", ...rest] = text.trim().split(" ");
	if (!isKind(kind) || !COMMIT.test(sha) || rest.length > 0 || wakeName(kind, sha) !== name) {
		return `its ${FILE} names no kind and commit of the folder's name`;
	}
	return { folder: path, kind, sha };
}

/** Whether `kind` is a kind of the table. */
function isKind(kind: string): kind is ProjectWakeKind {
	return Object.hasOwn(KINDS, kind);
}

/** The text of the wake file `path`, at most `WAKE_BYTES`; undefined for a link, another kind of file or none. */
function wakeText(path: string): string | undefined {
	let descriptor: number;
	try {
		descriptor = openSync(path, READ_FLAGS);
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ELOOP")) {
			return undefined;
		}
		throw error;
	}
	try {
		const info = fstatSync(descriptor);
		if (!info.isFile() || info.nlink > 1) {
			return undefined;
		}
		const buffer = Buffer.alloc(WAKE_BYTES);
		return buffer.subarray(0, readSync(descriptor, buffer, 0, WAKE_BYTES, 0)).toString("utf8");
	} finally {
		closeSync(descriptor);
	}
}

/**
 * The header of `wake` in the project at `root`, computed from git alone by its kind's builder, or undefined when git
 * no longer holds what it names, as when a person deleted its branch.
 */
export function projectWakeHeader(root: string, wake: ProjectWake): string | undefined {
	return KINDS[wake.kind](root, wake.sha);
}

/**
 * The header of the hold of `sha` (T-22 (1)): the held commit, its held branch, the number of the branch's commits not
 * on `main`, and the command that puts the covered ones back; undefined while the branch is missing or does not hold
 * the commit. It holds no commit message, diff or file text (R-051's rule of a computed header).
 */
function holdHeader(root: string, sha: string): string | undefined {
	const branch = heldBranch(sha);
	const tip = branchTip(root, branch);
	if (tip === undefined || !holdsCommit(root, sha) || !isAncestor(root, sha, tip)) {
		return undefined;
	}
	const count = commitsNotIn(root, tip, "refs/heads/main").length;
	return [
		`Limen held commit ${sha.slice(0, KEY_DIGITS)}, which held the publication of main: main went back to the published commit, and ${branch} holds ${count === 1 ? "1 commit" : `${count} commits`} that main does not.`,
		`Run limen replay ${branch} to put its covered commits back on main; the uncovered change becomes a ticket or is dropped.`,
	].join("\n");
}
