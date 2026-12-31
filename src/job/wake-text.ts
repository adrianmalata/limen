// The text of a job's wake: a header Limen computes from the job's record and its own counts (A-008, A-078), never
// text the job wrote, since a wake reaches the coordinator's model as a message it reads as its owner's (E-1, z. 15).
// A part the record does not hold is left out, and so is a part no record holds at this commit (D-121). A review's
// verdict is Limen's parse of the reply (src/job/verdict.ts), never the reply, and the outcome of Limen's criteria run
// at the job's tip is said by IDs and counts, never an output or a reason (R-162); `limen show` prints both lines too.
// A review's filing is said by its file and commit, or that there is none, never its reason (R-070). A job's review
// round and its ticket's limit come from the records (src/job/rounds.ts, R-069). A done job's wake states the condition
// of its branch's land as code computes it, met or the code that blocks it, never a refusal's text, which may quote a
// run's output, and never tells the coordinator to land (A-012, A-008); `limen show` prints the whole reading. A job
// the coordinator declared done names it with the reason the coordinator gave, from the record (A-032, R-186).
// The coordinator reads the job's result with `limen show <id> --result` (src/job/result.ts).
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { TEMPORARY_NAME } from "../atomic-write.ts";
import { oneLine } from "../owner/questions.ts";
import { resultFailed } from "./criteria-output.ts";
import { formatDuration, producedNothing } from "./job.ts";
import { branchLandSync } from "./land-conditions.ts";
import { QUOTA_RESUMES, quotaResume } from "./quota.ts";
import {
	advisorySource,
	type CriteriaRun,
	type Filing,
	type JobRecord,
	jobFoldersSync,
	newestRun,
	type Progress,
	readProgressSync,
	readRecordSync,
	recordPath,
	timeWaited,
} from "./record.ts";
import { resultLine } from "./result.ts";
import { roundLimit, ticketNumberOf, ticketRoundsSync } from "./rounds.ts";
import type { Review } from "./verdict.ts";
import { claimSlots, deliveredSlots, receiptFamily, slotsIn } from "./wake-delivery.ts";

/**
 * How a wake reads the record and the progress of a job folder: the hook passes its damage guard, under which a
 * damaged file reads as none there (T-01).
 */
export type WakeReads = {
	readonly record: (job: string) => JobRecord | undefined;
	readonly progress: (job: string) => Progress | undefined;
};
const DIRECT: WakeReads = { record: readRecordSync, progress: readProgressSync };

/**
 * What a done job's wake, its toast and its Herdr notification state of the land of its branch (A-012): the writing job
 * whose land it is, which a review's wake reads for its candidate, and the code of what blocks it, null when its
 * conditions hold. Information only: a land reads the records again and decides (T-38).
 */
export type WakeLand = { readonly writer: string; readonly code: string | null };

/**
 * The land the wake of the finished job in `job`, whose record is `record`, states (`branchLandSync`): null for a job
 * that is not done, and for a branch with no done writing job to land.
 */
export function wakeLand(job: string, record: JobRecord): WakeLand | null {
	const land = branchLandSync(projectRoot(job), record);
	return land === undefined ? null : { writer: land.writer, code: land.blocked?.code ?? null };
}

/**
 * The words of a done job's toast and Herdr notification, with the land it states (`wakeLand`): `done; conditions met`,
 * `done; blocked (<CODE>)`, or `done` alone when it states none.
 */
export function doneWords(land: WakeLand | null): string {
	if (land === null) {
		return "done";
	}
	return land.code === null ? "done; conditions met" : `done; blocked (${land.code})`;
}

/**
 * The wake of the finished job in the folder `job`, from its record as `reads` reads it, "" when that record reads as
 * none: its label, id, state and branch, a start notice its coordinator never got, then its header. `landOf` reads the
 * land it states (`wakeLand`), which the hook keeps for its toast too. The job's own files are read first, so one that
 * fails the text costs no read of another job's record (A-128).
 */
export function completionWake(
	job: string,
	reads: WakeReads = DIRECT,
	landOf: (record: JobRecord) => WakeLand | null = (record) => wakeLand(job, record),
): string {
	const record = reads.record(job);
	if (!record) {
		return "";
	}
	const id = basename(job);
	const lead = `Limen job ${JSON.stringify(record.label || id)} (${id}) is ${record.state}${place(record)}.`;
	const commits = record.commits ? record.commits.join("\n") : undefined;
	const empty = producedNothing(reads.progress(job)?.toolCalls ?? undefined, commits);
	const notice = missedStartNotice(job, record);
	const own = ownFiles(job);
	const lines = header(job, record, reads, empty, own, roundLine(job, record, reads), landOf(record));
	return [lead, notice, ...lines].filter(Boolean).join("\n");
}
/** What a header takes from the job's folder beside its record: the count of its steers left unread, and its result's line. */
type OwnFiles = { readonly unseen: number; readonly result: string | undefined };
/** The `OwnFiles` of the job folder `job`, read before a header reads any other job's record (A-128). */
function ownFiles(job: string): OwnFiles {
	return { unseen: undeliveredSteers(job), result: resultLine(job) };
}
/** The project of the job folder `job`, `<root>/.limen/jobs/<id>`. */
function projectRoot(job: string): string {
	return dirname(dirname(dirname(job)));
}
/** A finished job a summary wake lists: its folder, its id and its terminal state. */
export type SummaryEntry = { readonly job: string; readonly id: string; readonly state: string };
/**
 * The one wake of the finished jobs `entries`, oldest first, whose wakes no coordinator heard, when a coordinator starts
 * with more of them than one start's context should hold as separate wakes (A-033, R-132 Decision 1): each job's id,
 * state and record, whose fields hold the job's ending. It opens with "Limen job", as every wake does.
 */
export function summaryWake(entries: readonly SummaryEntry[]): string {
	return [
		`Limen jobs: ${entries.length} finished jobs have wakes no coordinator heard, oldest first. Each record holds the job's ending.`,
		...entries.map(({ job, id, state }) => `- ${id} · ${state} · ${recordPath(job)}`),
		"limen show <id> prints a job's record, and limen show <id> --result the result it wrote.",
	].join("\n");
}
/**
 * The wake of a running job's advisory, from `record`, the record the caller read, so the wake reads no record of its
 * own: the hook reads records through its damage guard (T-01). It names the note's source and time and the command
 * that prints it, never its text (R-051 Decision 8, F6): the start queue's diagnosis quotes the names of systemd units,
 * which a job can choose, so only the coordinator's own command carries it (A-008). It names no review round, whose
 * count reads the ticket's records, the job's own among them (R-069): the completion wake names it.
 */
export function advisoryWake(job: string, record: JobRecord): string {
	const id = basename(job);
	const lead = `Limen job ${JSON.stringify(record.label || id)} (${id}) is still running${place(record)}, with a note.`;
	const { advisory } = record;
	const note = advisory ? `Note: ${advisorySource(advisory)}, at ${advisory.at}; limen show ${id} prints it.` : "";
	return [lead, note, ...header(job, record, DIRECT, false, ownFiles(job), undefined, null)].filter(Boolean).join("\n");
}
/** Where the job of `record` works: its branch and its workspace repository, each when the record names it. */
function place(record: JobRecord): string {
	const branch = record.branch ? ` on branch ${record.branch}` : "";
	return `${branch}${record.repo ? ` in repository ${record.repo}` : ""}`;
}
/**
 * The line of a review's verdict, in the wake's header and in `limen show` (R-064 Decision 8): PASS or FAIL with the
 * first 12 characters of the sha line 1 named, a FAIL with its number of blocking findings, or none with the reason.
 */
export function verdictLine(review: Review): string {
	if (review.verdict === null) {
		return `Verdict: none (${review.reason})`;
	}
	const sha = review.sha.slice(0, 12);
	if (review.verdict === "PASS") {
		return `Verdict: PASS ${sha}`;
	}
	const blocking = review.findings.filter(({ weight }) => weight === "blocking").length;
	return `Verdict: FAIL ${sha} (${blocking} blocking)`;
}
/**
 * The header's line of the filing `filing` of the review of the job `id` (A-035, R-070 Decision 3): the file Limen
 * filed on `main` with the first 12 characters of its commit, or that it filed none, with the command that prints why,
 * never the reason, which can quote a hook's output (A-008); none while it is pending, since the wake waits for it.
 */
export function filedLine(filing: Filing, id: string): string | undefined {
	if (filing.outcome === "filed") {
		return `Filed: ${filing.path} in ${filing.commit.slice(0, 12)}`;
	}
	return filing.outcome === "not filed" ? `Filed: no; limen show ${id} prints why` : undefined;
}
/**
 * The line of Limen's criteria run `run`, in the wake's header and per tip in `limen show` (R-162 Decision 5): its tip's
 * first 12 characters and its outcome, with the count of its IDs that passed or the IDs that failed; never an ID's
 * tail, which is the output of the project's code, nor the run's reason, which can hold thrown text such as git's
 * stderr with a path the job committed (A-008, R-162 Decision 8 (2)).
 */
export function criteriaLine(run: CriteriaRun): string {
	const head = `Criteria at ${run.tip.slice(0, 12)}: ${run.outcome}`;
	const ran = run.results.length;
	if (run.outcome === "passed") {
		return `${head} (${ran} of ${ran})`;
	}
	if (run.outcome === "failed") {
		const failed = run.results.filter(resultFailed).map(({ id }) => id);
		return `${head} (${ran - failed.length} of ${ran} passed; failed ${failed.join(", ")})`;
	}
	return head;
}
/**
 * `criteriaLine` of `run` with the reason Limen recorded for an ID with no result, on one line, as `limen show` and a
 * review's refusal print it: their text reaches the coordinator as the output of its own command, and a wake names
 * `limen show` instead (R-159 Decision 10, R-162 Decision 8 (2)).
 */
export function criteriaLineWithReason(run: CriteriaRun): string {
	return run.reason === null ? criteriaLine(run) : `${criteriaLine(run)}: ${oneLine(run.reason)}`;
}
/**
 * The header's line of the review round of the job in `job` with the record `record` (A-015, R-069): its round of its
 * ticket's round limit in its project, `<root>/.limen/jobs/<id>`, which the owner's one more round raises (R-178),
 * and, once the ticket's count has reached that limit, that Limen starts no further review, repair or continue of the
 * ticket, which is how the wake of the job that spent the last round tells the coordinator (L3, Decision (3)); its
 * project's records are read through `reads`. Undefined for a record with no ticket or no round, as one written before
 * R-069.
 */
function roundLine(job: string, record: JobRecord, reads: WakeReads): string | undefined {
	const ticket = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	if (ticket === undefined || record.round === undefined) {
		return undefined;
	}
	const root = projectRoot(job);
	const limit = roundLimit(root, ticket);
	const line = `Round: ${record.round} of ${limit}`;
	return ticketRoundsSync(root, ticket, reads.record) < limit
		? line
		: `${line}, the last: Limen starts no further review, repair or continue of ${ticket}`;
}
/**
 * The header's line of the land `land` of a done job's branch (`wakeLand`, A-012): met, or the code that blocks it with
 * the command that prints why, the writing job's `limen show`, never the refusal's text (A-008).
 */
function landLine(land: WakeLand): string {
	const of = `Land of job ${land.writer}`;
	return land.code === null
		? `${of}: conditions met`
		: `${of}: blocked (${land.code}); limen show ${land.writer} prints why.`;
}
/**
 * The header's line of a done job that the coordinator declared done with `limen stop --done` (A-032, R-186 Decision
 * (3)): who did, from the record's `doneBy`, and the reason it gave, its own text and never the job's, on one line;
 * undefined for any other job, an engine's `done` and a declared done that the read-only check ended `failed` among
 * them.
 */
function doneByLine(record: JobRecord): string | undefined {
	if (record.state !== "done" || record.doneBy === undefined) {
		return undefined;
	}
	const reason = record.stopRequested === null ? "" : ` (${oneLine(record.stopRequested)})`;
	return `Done by: ${record.doneBy}${reason}`;
}
/**
 * The header's lines of the job in `job` with the record `record`, each left out when the record or the folder lacks
 * it: its role, its review round line `round` (`roundLine`, R-069), who declared it done when its engine did not
 * (`doneByLine`, R-186), a review's verdict and its filing (`filedLine`), the outcome of its newest criteria run, the
 * land of its branch `land` (`landLine`), the number and kind of the question it asked the owner (R-068), its failure's
 * kind, how the subscription limit stopped it, whether it produced nothing (`empty`) or how many commits it made, the
 * steers that never reached it, counted and not quoted, and where its result is, both from `own` (`ownFiles`).
 */
function header(
	job: string,
	record: JobRecord,
	reads: WakeReads,
	empty: boolean,
	{ unseen, result }: OwnFiles,
	round: string | undefined,
	land: WakeLand | null,
): string[] {
	const lines: string[] = [];
	if (record.role) {
		lines.push(`Role: ${record.role}`);
	}
	if (round) {
		lines.push(round);
	}
	const declared = doneByLine(record);
	if (declared) {
		lines.push(declared);
	}
	if (record.review) {
		lines.push(verdictLine(record.review));
	}
	const filed = record.filing === undefined ? undefined : filedLine(record.filing, basename(job));
	if (filed) {
		lines.push(filed);
	}
	const run = newestRun(record);
	if (run) {
		// Why a run is not run is its reason, which the wake leaves to `limen show`, as an advisory wake its note (A-008).
		const why = run.outcome === "not run" ? `; limen show ${basename(job)} prints why.` : "";
		lines.push(`${criteriaLine(run)}${why}`);
	}
	if (land !== null) {
		lines.push(landLine(land));
	}
	// The question's number and kind, never its text, which the job wrote; `limen show` prints it (T-05 (1), A-008).
	if (record.question) {
		lines.push(`Question: ${record.question.id} (${record.question.kind})`);
	}
	if (record.failure?.kind) {
		lines.push(`Failure: ${record.failure.kind}`);
	}
	const stop = limitStop(job, record, reads);
	if (stop) {
		lines.push(stop);
	}
	if (empty) {
		lines.push("It produced nothing (0 tool calls, no commits).");
	} else if (record.commits) {
		lines.push(`Commits: ${record.commits.filter(Boolean).length}`);
	}
	if (unseen > 0) {
		lines.push(`Steers never delivered: ${unseen}`);
	}
	if (result) {
		lines.push(result);
	}
	return lines;
}
/**
 * The steers left in the job's inbox, a temp of a steer write left out (src/atomic-write.ts); a missing inbox holds
 * none, and one that does not read is BAD_DATA (`slotsIn`), which the hook names as the job's damage (T-01).
 */
function undeliveredSteers(job: string): number {
	return slotsIn(join(job, "steer", "inbox")).filter((name) => !TEMPORARY_NAME.test(name)).length;
}
/**
 * How a job that the subscription limit stopped ended, from the records alone (D-097 (5) (i), A-068): the resume that
 * ran, when a record shows it, else when Limen resumes it and which resume of the cap that is, or that the cap was
 * reached; undefined for any other end. The provider's text stays in the record, which `limen show` prints.
 */
function limitStop(job: string, record: JobRecord, reads: WakeReads): string | undefined {
	const kind = record.state === "failed" ? record.failure?.kind : undefined;
	if (kind === "quota-exhausted") {
		return `Stop: the subscription limit, after ${QUOTA_RESUMES} resumes, the most Limen makes. Limen does not resume it again.`;
	}
	if (kind !== "quota") {
		return undefined;
	}
	const resetAt = record.failure?.resetAt ?? null;
	const limit = `Stop: the subscription limit, ${resetAt === null ? "with no reset time read" : `which resets at ${resetAt}`}.`;
	const resume = quotaResume(record);
	if (record.group !== null) {
		return `${limit} Limen does not resume a member of a group; its team continues it.`;
	}
	if (resume === undefined) {
		return limit;
	}
	const ran = resumeThatRan(job, record, reads);
	if (ran) {
		return `${limit} Limen resumed the job as ${ran.id}, resume ${ran.attempt} of ${QUOTA_RESUMES}.`;
	}
	const when = resume.at === null ? "once the reset time is known" : `at ${resume.at}`;
	return `${limit} Limen resumes the job ${when}, resume ${resume.attempt} of ${QUOTA_RESUMES}.`;
}
/**
 * The resume after the limit that ran for the job in `job` (R-034 Open point 7): the newest job of its project whose
 * record names it as the parent and holds a resume's number (`quotaAttempt`, src/runtime/resuming.ts), listed through
 * the resolver's listing; undefined while none ran. An owed wake is released after the sweep's resumes of the same
 * run, so its header names the resume that ran instead of a time already past.
 */
function resumeThatRan(
	job: string,
	record: JobRecord,
	reads: WakeReads,
): { readonly id: string; readonly attempt: number } | undefined {
	const jobs = dirname(job);
	for (const name of jobFoldersSync(jobs).toReversed()) {
		const child = name === record.id ? undefined : reads.record(join(jobs, name));
		if (child?.parent === record.id && child.quotaAttempt !== undefined) {
			return { id: name, attempt: child.quotaAttempt };
		}
	}
	return undefined;
}
/**
 * Whether a poll of the start queue held the job: the start queue then leaves `start-notice` in its folder
 * (src/runtime/start-queue.ts). Only the file's existence counts, never its text, which the job can write (R-051
 * Decision 7); a job that adds or removes the file only adds or drops a notice whose text Limen computes.
 */
export function heldInQueue(job: string): boolean {
	return existsSync(join(job, "start-notice"));
}
/** How long the job of `record` waited in the start queue, from its `queueWait`; undefined while that does not say. */
function queueWaited(record: JobRecord): string | undefined {
	const waited = record.queueWait && timeWaited(record.queueWait);
	return waited === undefined ? undefined : formatDuration(waited);
}
/**
 * The wake that tells the project's coordinator that the job of `record` in `job` left the start queue and started,
 * from the record's label, id and wait and Limen's constant text; "" while the record holds no wait that ended.
 */
export function startNotice(job: string, record: JobRecord): string {
	const id = basename(job);
	const waited = queueWaited(record);
	if (waited === undefined) {
		return "";
	}
	return [
		`Limen job ${JSON.stringify(record.label || id)} (${id}) started after ${waited} in the start queue.`,
		"No action is needed; its finish wakes you as usual.",
	].join("\n");
}
/**
 * The header's line of the job's wait in the start queue, when a poll held it and no session of the project's
 * coordinator got its start notice: the job ended before the Pi hook delivered it. A start notice is news only while
 * the job runs, so the completion wake carries this line instead; it says how long the job waited and nothing more, so
 * it holds whatever the job did after. A notice in flight (claimed) may have reached the session; it counts.
 */
function missedStartNotice(job: string, record: JobRecord): string {
	const started = (names: readonly string[]) => names.some((name) => receiptFamily(name) === "_start");
	if (!heldInQueue(job) || started(deliveredSlots(job)) || started(claimSlots(job))) {
		return "";
	}
	const waited = queueWaited(record);
	return waited === undefined ? "" : `Start queue: waited ${waited}`;
}
