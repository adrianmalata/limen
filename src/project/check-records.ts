// The files of a project's `.limen/checks/` (R-122 Change 2, D-154): the record `<sha>` of each published commit whose
// GitHub Actions check runs failed, which the seat sweep's checks step (src/runtime/checks-step.ts) writes once, the
// coordinator's hook reads for the header of the project's wake `check` (src/project/project-wake.ts) and the alerts
// read for `check:failed` (seat/alerts.ts); and the step's state `last-read`, whose failed reads in a row the alerts ring
// as `check:unread`. Each holds only a commit id, times, counts and run ids, validated integers from which the header
// builds the commands that read a failed run's jobs and logs (R-196), never a run's name, URL or log text (Decision 5).
// The folder is 0755 and its files 0644 whatever the umask, so the alerts' account reads them through the passage its
// install already grants to `.limen` (Decision 6). A job can write `.limen/`, so the folder is taken only as a folder
// and each file only as a regular file with one name, never through a link, by the read rules of src/job/record.ts
// (R-052 Decision 8).
import { constants, readdirSync } from "node:fs";
import { mkdir, open } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite, type WriteOptions } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	boolean,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	optional,
	parseJson,
	refusedValue,
	type Validator,
} from "../boundary.ts";
import { SHA1_ID } from "../git-names.ts";
import { folderThere, jobFolderFileStart } from "../job/record.ts";
import { LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";

/** The folder of the checks below a project's `.limen/`, and the step's state in it. */
const FOLDER = "checks";
const STATE = "last-read";
/** The version of both schemas; a field added later is optional for a file of this version. */
const VERSION = 1;
/** The largest file of the folder a read takes; a larger one is damaged data. */
const FILE_BYTES = 4 * 1024;
/**
 * The most run ids a record holds: the runs of the one page of GitHub's answer that the checks step reads, 100 at most
 * (src/runtime/checks-step.ts); 100 ids of 16 digits keep a record well below `FILE_BYTES`.
 */
const RUN_IDS = 100;
/** The modes of the folder and its files, whatever the umask, so every account reads them and none other writes them. */
const FOLDER_MODE = 0o755;
const FILE_MODE = 0o644;
/**
 * The new file's mode set on its descriptor before the rename, with its owner and group left as they are (-1), so it
 * has that mode whatever the umask (src/atomic-write.ts); a change of the process's umask would reach the writes of the
 * other projects that the sweep runs at the same time.
 */
const FILE_OPTIONS: WriteOptions = { mode: FILE_MODE, owner: { uid: -1, gid: -1 } };
/** An open of the folder that follows no link, for its mode. */
const FOLDER_FLAGS = constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW;

/**
 * The record of a published commit whose check runs failed: the commit, when the step settled it, how many failed, and
 * the ids of the failed runs, ascending and each once, which a record of a0.7.0 does not hold (R-196).
 */
export type CheckRecord = {
	readonly version: typeof VERSION;
	readonly sha: string;
	readonly at: string;
	readonly failed: number;
	readonly runs?: readonly number[];
};

/** A run of failed reads in a row: how many, and when the first of them was. */
export type FailedReads = { readonly reads: number; readonly since: string };
/**
 * The checks step's state of a project: the commit it read last and when, whether that commit is settled (its runs all
 * completed), and the failed reads in a row, null after a read that succeeded.
 */
export type ChecksState = {
	readonly version: typeof VERSION;
	readonly sha: string;
	readonly at: string;
	readonly settled: boolean;
	readonly failures: FailedReads | null;
};

/**
 * The validator of a record (T-27 (2)): each field of this version, and none other; `runs`, which R-196 added, may be
 * absent, and each of its ids is a positive safe integer. `readCheckRecord` checks the list as a whole.
 */
const checkRecordOf: Validator<CheckRecord> = (value, field) => {
	const fields = object(["version", "sha", "at", "failed", "runs"])(value, field);
	const runs = optional(arrayOf(numberIn({ integer: true, min: 1 })))(fields.get("runs"), at(field, "runs"));
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		sha: matching(SHA1_ID, "a commit id")(fields.get("sha"), at(field, "sha")),
		at: isoTime(fields.get("at"), at(field, "at")),
		failed: numberIn({ integer: true, min: 1 })(fields.get("failed"), at(field, "failed")),
		...(runs === undefined ? {} : { runs }),
	};
};

/** Whether `ids` are 1 to `RUN_IDS` ids, each larger than the one before it, so ascending and each once. */
function runIdsInOrder(ids: readonly number[]): boolean {
	return (
		ids.length >= 1 && ids.length <= RUN_IDS && ids.every((id, index) => index === 0 || id > (ids[index - 1] ?? id))
	);
}

function failedReadsOf(value: unknown, field: string): FailedReads {
	const fields = object(["reads", "since"])(value, field);
	return {
		reads: numberIn({ integer: true, min: 1 })(fields.get("reads"), at(field, "reads")),
		since: isoTime(fields.get("since"), at(field, "since")),
	};
}

/** The validator of the state (T-27 (2)): each field of this version, and none other. */
const checksStateOf: Validator<ChecksState> = (value, field) => {
	const fields = object(["version", "sha", "at", "settled", "failures"])(value, field);
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		sha: matching(SHA1_ID, "a commit id")(fields.get("sha"), at(field, "sha")),
		at: isoTime(fields.get("at"), at(field, "at")),
		settled: boolean(fields.get("settled"), at(field, "settled")),
		failures: nullOr(failedReadsOf)(fields.get("failures"), at(field, "failures")),
	};
};

/** The folder of the checks of the project at `root`. */
export function checksFolder(root: string): string {
	return join(root, ".limen", FOLDER);
}

/** The path of the record of the commit `sha` in the project at `root`. */
export function checkRecordPath(root: string, sha: string): string {
	return join(checksFolder(root), sha);
}

/** The path of the checks step's state of the project at `root`. */
export function checksStatePath(root: string): string {
	return join(checksFolder(root), STATE);
}

/**
 * The record of the commit `sha` (40 hex), settled at `settledAt`, with `failed` failed runs and `runs`, the ids of
 * those runs, ascending and each once (R-196).
 */
export function checkRecord(sha: string, settledAt: string, failed: number, runs: readonly number[]): CheckRecord {
	return { version: VERSION, sha, at: settledAt, failed, runs };
}

/**
 * The text of the file `path` of the folder of the checks of `root`, at most `FILE_BYTES`: undefined when the folder or
 * the file is not there; BAD_DATA for a link, another kind of file, a file with a second name, or a larger one.
 */
function checksText(root: string, path: string): string | undefined {
	if (!folderThere(checksFolder(root))) {
		return undefined;
	}
	const read = jobFolderFileStart(path, FILE_BYTES);
	if (read === undefined) {
		return undefined;
	}
	if (read.size > FILE_BYTES) {
		throw refusedValue(path, {
			field: "",
			expected: `a file of at most ${FILE_BYTES} bytes`,
			got: `${read.size} bytes`,
		});
	}
	return read.start.toString("utf8");
}

/**
 * The record of the commit `sha` in the project at `root`, parsed at the boundary: undefined when there is none;
 * BAD_DATA, naming the file and the field, for one that does not read, that names another commit than its name, or
 * whose run ids are not 1 to 100, ascending and each once.
 */
export function readCheckRecord(root: string, sha: string): CheckRecord | undefined {
	const path = checkRecordPath(root, sha);
	const text = checksText(root, path);
	if (text === undefined) {
		return undefined;
	}
	const record = parseJson(path, text, checkRecordOf);
	if (record instanceof LimenError) {
		throw record;
	}
	if (record.sha !== sha) {
		throw refusedValue(path, { field: "sha", expected: `the commit of the file's name, ${sha}`, got: record.sha });
	}
	if (record.runs !== undefined && !runIdsInOrder(record.runs)) {
		const expected = `1 to ${RUN_IDS} run ids, ascending and each once`;
		throw refusedValue(path, { field: "runs", expected, got: record.runs });
	}
	return record;
}

/** The commits of the records of the project at `root`, sorted; none while it has no folder of checks. */
export function checkRecordShas(root: string): readonly string[] {
	const folder = checksFolder(root);
	if (!folderThere(folder)) {
		return [];
	}
	// A temporary file of a write has a longer name, which is no commit id.
	return readdirSync(folder)
		.filter((name) => SHA1_ID.test(name))
		.sort();
}

/**
 * The checks step's state of the project at `root`, parsed at the boundary: undefined when there is none; BAD_DATA,
 * naming the file and the field, for one that does not read.
 */
export function readChecksState(root: string): ChecksState | undefined {
	const path = checksStatePath(root);
	const text = checksText(root, path);
	if (text === undefined) {
		return undefined;
	}
	const state = parseJson(path, text, checksStateOf);
	if (state instanceof LimenError) {
		throw state;
	}
	return state;
}

/**
 * The folder of the checks of the project at `root`, made when it is not there and given its mode each time, through
 * an open that follows no link; a link or another kind of file there is BAD_DATA, and nothing is written.
 */
async function keepChecksFolder(root: string): Promise<string> {
	const folder = checksFolder(root);
	if (!folderThere(folder)) {
		await mkdir(folder, { recursive: true, mode: FOLDER_MODE });
		folderThere(folder);
	}
	const handle = await open(folder, FOLDER_FLAGS);
	try {
		await handle.chmod(FOLDER_MODE);
	} finally {
		await handle.close();
	}
	return folder;
}

/**
 * Writes `record` in the project at `root` unless a record of its commit is there already, a damaged one included,
 * since a record is written once: true when it wrote it. The write is whole or nothing, and another sweep's record
 * written first is the one that counts.
 */
export async function writeCheckRecord(root: string, record: CheckRecord): Promise<boolean> {
	await keepChecksFolder(root);
	try {
		await atomicWrite(checkRecordPath(root, record.sha), `${JSON.stringify(record)}\n`, {
			...FILE_OPTIONS,
			exclusive: true,
		});
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	return true;
}

/** Writes `state` as the checks step's state of the project at `root`, atomically. */
export async function writeChecksState(root: string, state: ChecksState): Promise<void> {
	await keepChecksFolder(root);
	await atomicWrite(checksStatePath(root), `${JSON.stringify(state)}\n`, FILE_OPTIONS);
}

/** The state of a read of the commit `sha` at `readAt`, settled or not, with `failures`. */
export function checksState(sha: string, readAt: string, settled: boolean, failures: FailedReads | null): ChecksState {
	return { version: VERSION, sha, at: readAt, settled, failures };
}
