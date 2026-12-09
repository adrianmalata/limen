// The seat sweep's checks step (R-122 Change 2, D-154, D-184 (7)): a project's GitHub Actions run its checks, the
// Windows check among them, on the published `main`, and this step reads the conclusion of those runs on the agents'
// account, through the account's `gh` login with its read-only token (`Actions: read`), so no candidate is pushed
// before land. For a project with a published copy and the repository file beside it, which the owner channel writes
// from root's entry alone (src/project/published-copy.ts, Decision 4), it lists the workflow runs of the copy's commit
// at most once every 5 minutes (Decision 3), and not again once that commit is settled: a commit with no run yet, or with
// a run not completed, waits; one whose runs all completed is settled, and when any of them failed, timed out or failed
// to start, the step writes its record in `.limen/checks/` once (src/project/check-records.ts), with the ids of the
// failed runs, and leaves the coordinator the project's wake `check` (src/project/project-wake.ts), whose header the
// hook computes from that record, so the coordinator reads the failed runs' logs by the `gh api` commands it names and
// opens a fix ticket (R-196). Only the copy's current commit is read (Decision 8). A read that fails is a line of the sweep's
// output, counted in the step's state and tried again at the next interval; the alerts ring 15 in a row (Decision 7).
// GitHub's answer is data: only each run's status, conclusion and id are read from it, the id as a positive safe
// integer, so no name, URL or text of it reaches a file or a wake (z. 15, Decision 5, T-27 (2)). The step moves
// nothing, so the sweep runs it last before the daily steps (Decision 9).
import { type ExecFileException, execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import { arrayOf, at, matching, nullOr, numberIn, object, parseJson, type Validator } from "../boundary.ts";
import { limitValue } from "../limit-registry.ts";
import { type CommandText, LimenError } from "../outcome.ts";
import {
	type ChecksState,
	checkRecord,
	checksState,
	readChecksState,
	writeCheckRecord,
	writeChecksState,
} from "../project/check-records.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import { copyLayout, readCopy, readRepositoryFile, repositoryFilePath } from "../project/published-copy.ts";

/** How long after a read the next one of the same project waits; a constant, as no setting chooses it (Decision 3). */
const INTERVAL_MS = 5 * 60_000;
/** The bound of one call of `gh`, past which it is ended and the read fails. */
const CALL_TIMEOUT_MS = 30_000;
/** The largest answer a call may give; a larger one ends it, and the read fails. */
const ANSWER_BYTES = 8 * 1024 * 1024;
/**
 * The runs one call lists, GitHub's largest page; a commit with more fails the read rather than pass unread, and so
 * does an answer that lists more, since a record holds the ids of at most one page (src/project/check-records.ts).
 */
const PAGE = 100;
/** The conclusions of a completed run that fail the commit (Change 2); every other conclusion passes it. */
const FAILING: ReadonlySet<string> = new Set(["failure", "timed_out", "startup_failure"]);
/** The longest part of `gh`'s own message that a failed read's line keeps. */
const REASON_CHARACTERS = limitValue("gh-reason-characters");
/** The digits of a commit the step's lines show. */
const SHORT = 12;
/** The command that runs the step again, the `next` of its failures. */
const AGAIN = "limen seat sweep";

/**
 * A workflow run as the step reads it: its id, which the header's commands of its jobs name (R-196), its status, and
 * its conclusion, which is null until it completed.
 */
type Run = { readonly id: number; readonly status: string; readonly conclusion: string | null };
/** GitHub's answer as the step reads it: how many runs the commit has, and those listed. */
type Listing = { readonly total: number; readonly runs: readonly Run[] };

/** A status or a conclusion as GitHub writes one: a lower-case word with underscores. */
const RUN_WORD = /^[a-z_]{1,40}$/;

/**
 * The validator of one run (T-27 (2)): only its id, a positive safe integer, its status and its conclusion are read,
 * every other field left as data.
 */
const runOf: Validator<Run> = (value, field) => {
	const fields = object()(value, field);
	return {
		id: numberIn({ integer: true, min: 1 })(fields.get("id"), at(field, "id")),
		status: matching(RUN_WORD, "a run's status")(fields.get("status"), at(field, "status")),
		conclusion: nullOr(matching(RUN_WORD, "a run's conclusion"))(fields.get("conclusion"), at(field, "conclusion")),
	};
};

/** The validator of the answer of the runs of a commit: its count and its runs. */
const listingOf: Validator<Listing> = (value, field) => {
	const fields = object()(value, field);
	return {
		total: numberIn({ integer: true, min: 0 })(fields.get("total_count"), at(field, "total_count")),
		runs: arrayOf(runOf)(fields.get("workflow_runs"), at(field, "workflow_runs")),
	};
};

/**
 * The checks step of the project at `root`: nothing without a published copy or a repository file, for a commit it
 * settled, or within 5 minutes of its last read; else one read of the copy's commit and what follows from it, with a
 * line in `out`. A failed read is no failure of the step. A file of `.limen/checks/` that does not read, a repository
 * file or a copy's link that does not, and a write that fails throw, for the sweep to name with the project's other
 * failures; the next sweep tries again.
 */
export async function checksStep(root: string, out: CommandText): Promise<void> {
	const real = realpathSync(root);
	const layout = copyLayout(real);
	const file = readRepositoryFile(repositoryFilePath(layout.state));
	const copy = file === undefined ? undefined : await readCopy(layout);
	if (file === undefined || copy === undefined) {
		return;
	}
	const before = lastRead(real);
	const now = new Date();
	if ((before?.sha === copy.sha && before.settled) || (before !== undefined && !due(before.at, now))) {
		return;
	}
	const read = await listRuns(file.repository, copy.sha);
	const readAt = now.toISOString();
	const where = `the published commit ${short(copy.sha)} of ${real}`;
	if (typeof read === "string") {
		const failures = { reads: (before?.failures?.reads ?? 0) + 1, since: before?.failures?.since ?? readAt };
		await writeChecksState(real, checksState(copy.sha, readAt, false, failures));
		const count = failures.reads === 1 ? "1 failed read" : `${failures.reads} failed reads`;
		out.line(`could not read the check runs of ${where}: ${read}; ${count} in a row since ${failures.since}`);
		return;
	}
	const open = read.filter(({ status }) => status !== "completed").length;
	if (read.length === 0 || open > 0) {
		await writeChecksState(real, checksState(copy.sha, readAt, false, null));
		const waits = read.length === 0 ? "has no check run yet" : `has ${open} of ${read.length} check runs not completed`;
		out.line(`${where} ${waits}; the sweep reads them again in 5 minutes`);
		return;
	}
	const failed = read.filter(({ conclusion }) => FAILING.has(conclusion ?? ""));
	if (failed.length > 0) {
		// The record first, since the wake's header is computed from it; a step that stops between the two leaves the
		// commit unsettled, and the next read leaves the wake once (R-134's `leaveProjectWake`). The record's reader
		// takes the ids only ascending and each once.
		const runs = [...new Set(failed.map(({ id }) => id))].sort((left, right) => left - right);
		await writeCheckRecord(real, checkRecord(copy.sha, readAt, failed.length, runs));
		await leaveProjectWake(real, "check", copy.sha);
		out.line(`${failed.length} of ${read.length} check runs failed on ${where}; its coordinator gets the wake check`);
	} else {
		out.line(`${read.length === 1 ? "the check run" : `the ${read.length} check runs`} of ${where} passed`);
	}
	await writeChecksState(real, checksState(copy.sha, readAt, true, null));
}

/**
 * The step's state of the project at the real path `root`; a state that does not read throws BAD_DATA naming it and
 * the remedy, removing it, after which the next sweep reads the runs of the published commit again.
 */
function lastRead(root: string): ChecksState | undefined {
	try {
		return readChecksState(root);
	} catch (error) {
		if (error instanceof LimenError && error.code === "BAD_DATA") {
			const message = `${error.message}; remove it, and the next sweep reads the check runs of the published commit again`;
			throw new LimenError({ class: "environment", code: error.code, message, next: AGAIN, cause: error });
		}
		throw error;
	}
}

/**
 * Whether a read is due after the last one at `last`: at least `INTERVAL_MS` before `now`, or after it, as a clock set
 * back leaves it, which would hold the reads off for as long, or a time that does not read.
 */
function due(last: string, now: Date): boolean {
	const age = now.getTime() - Date.parse(last);
	return !(age >= 0 && age < INTERVAL_MS);
}

/**
 * The workflow runs of the commit `sha` of the GitHub repository `repository`, `<owner>/<name>`, through `gh api` from
 * PATH, the account's own login, bounded in time and size; or why the read failed: a call that did not run, end or
 * succeed, an answer that does not read, a commit with more runs than one page lists, or an answer that lists more runs
 * than its page holds.
 */
function listRuns(repository: string, sha: string): Promise<readonly Run[] | string> {
	const endpoint = `/repos/${repository}/actions/runs?head_sha=${sha}&per_page=${PAGE}`;
	// No prompt and no update notice: the sweep runs with no terminal.
	const env = { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" };
	const options = { encoding: "utf8", timeout: CALL_TIMEOUT_MS, maxBuffer: ANSWER_BYTES, env } as const;
	return new Promise((resolve) => {
		execFile("gh", ["api", endpoint], options, (error, stdout, stderr) => {
			resolve(error === null ? listed(stdout, endpoint) : callFailure(error, stderr));
		});
	});
}

/**
 * The runs of GitHub's answer `text` to `endpoint`, or why it does not serve: damaged data, more runs than listed, or
 * more listed than one page holds.
 */
function listed(text: string, endpoint: string): readonly Run[] | string {
	const listing = parseJson(`the answer of gh api ${endpoint}`, text, listingOf);
	if (listing instanceof LimenError) {
		return listing.message;
	}
	if (listing.runs.length > PAGE) {
		return `gh api listed ${listing.runs.length} runs, more than its page of ${PAGE}`;
	}
	if (listing.total > listing.runs.length) {
		return `gh api listed ${listing.runs.length} of the commit's ${listing.total} runs`;
	}
	return listing.runs;
}

/** Why a call of `gh` failed, with the last line of its own message, its control characters replaced and cut. */
function callFailure(error: ExecFileException, stderr: string): string {
	if (error.code === "ENOENT") {
		return "no gh on PATH";
	}
	if (error.killed) {
		return `gh did not answer within ${CALL_TIMEOUT_MS / 1000} s`;
	}
	if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
		return `gh answered more than ${ANSWER_BYTES} bytes`;
	}
	const said = stderr.trim().split("\n").at(-1) ?? "";
	const shown = [...said.replace(/[\p{Cc}\p{Cf}]/gu, "?")].slice(0, REASON_CHARACTERS).join("");
	return `gh api exited with ${String(error.code ?? error.signal)}${shown === "" ? "" : `: ${shown}`}`;
}

const short = (sha: string) => sha.slice(0, SHORT);
