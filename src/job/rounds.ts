// The one module of a ticket's review rounds (A-015, T-25 (1)): what counts as a round, a ticket's count, its limit,
// and the refusal at that limit, which spawn and continue make before a job of the ticket exists (L3), with the read
// of a ticket's records the count makes, which a review's carry-over makes too (src/job/carry-over.ts). A round is a
// review with a verdict, PASS or FAIL, or a failed run of Limen's checks at a writing job's tip (A-031 (7)), counted
// per ticket across its jobs, its continuations and the job archive (L2): a failure without a result, such as an end on
// the subscription limit, a timeout, a stall or an engine error, uses none, and so does a question to the owner (T-05
// (5)), and a run that a continuation copied from its parent at the same tip is the parent's round, never a second one
// (R-159). The count reads only records, never a model's text, so no prompt keeps the loop's exit (z. 1, z. 14). A
// ticket is its number, since its path changes lane when it moves (R-063 Decision 7). Its limit is `maxReviewRounds`
// plus one for each of its escalations the owner resolved with one more round through the owner channel, read from the
// question files, so no counter of its own exists and no command of the coordinator or of a job raises it (R-178
// Decision (3)). At the limit the refusal names `limen escalate` (R-069 Decision (3)).
import { join } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { LimenError, refused } from "../outcome.ts";
import { coordinatorQuestions, type QuestionEntry } from "../owner/questions.ts";
import { limitCount, limitsFile } from "../project/limits.ts";
import { jobRole } from "../runtime/roles.ts";
import { TICKET_FOLDER_NAME } from "../spec/ticket-number.ts";
import {
	archivedJobs,
	archivedJobsSync,
	type JobRecord,
	jobFolders,
	jobFoldersSync,
	readRecord,
	unmigratedFolder,
} from "./record.ts";
import type { JobReader } from "./unlanded.ts";

/** The registry's round limit of a ticket, which `maxReviewRounds` of the project's limits file replaces (A-015 L1). */
const REVIEW_ROUNDS = limitValue("review-rounds");
/** How a count reads the records when its caller gives no view: the job folders and the records as they are now. */
const RECORDS: JobReader = { jobs: jobFolders, record: readRecord };

/** The number of the ticket whose path under `spec/` is `path`, from its folder's name; undefined when it has none. */
export function ticketNumberOf(path: string): string | undefined {
	return TICKET_FOLDER_NAME.exec(path.split("/").at(-2) ?? "")?.[1];
}

/**
 * The number of the ticket the question `entry` is about: a job's question its job's ticket, which its record names, a
 * coordinator's the ticket `limen ask --ticket` named (R-145 Decision (4)); undefined for none. `limen decide
 * --answers` scopes an answer by it (R-180) and `limen stats` counts a question for its ticket by it (R-076).
 */
export function questionTicket(entry: QuestionEntry): string | undefined {
	if (entry.job === undefined) {
		return entry.question.ticket;
	}
	const { ticket } = entry.job.record;
	return ticket === undefined ? undefined : ticketNumberOf(ticket);
}

/**
 * The rounds that `record` counts for its ticket: one for a reviewer's review with a verdict, and one for each failed
 * run of a writing job that it did not copy from its parent; none for anything else, a question included.
 */
export function recordRounds(record: JobRecord): number {
	if (record.role === "reviewer") {
		return (record.review?.verdict ?? null) === null ? 0 : 1;
	}
	if (jobRole(record.role ?? "worker")?.readOnly !== false) {
		return 0;
	}
	const runs = record.criteriaRuns ?? [];
	return runs.filter((run) => run.outcome === "failed" && run.copiedFrom === undefined).length;
}

/** Whether `record` is a record of the ticket numbered `ticket`, its path in any lane. */
function ofTicket(record: JobRecord, ticket: string): boolean {
	return record.ticket !== undefined && ticketNumberOf(record.ticket) === ticket;
}

/** The folders of `jobs`, the entries of a job archive, but those that hold a record of an older Limen. */
function archived(jobs: readonly { readonly jobDir: string }[]): string[] {
	return jobs.map(({ jobDir }) => jobDir).filter((jobDir) => !unmigratedFolder(jobDir));
}

/**
 * The count of the rounds of the ticket `ticket`, a number such as F012, in the project at `root`: the rounds of each
 * of its records (`ticketJobRecords`).
 */
export async function ticketRounds(root: string, ticket: string, reader: JobReader = RECORDS): Promise<number> {
	const records = await ticketJobRecords(root, ticket, reader);
	return records.reduce((count, record) => count + recordRounds(record), 0);
}

/**
 * Every record of `.limen/jobs/` and of the job archive of the project at `root` whose ticket's path names the number
 * `ticket`, in any lane, each read through `reader`: the records a ticket's rounds are counted from, and its previous
 * review is found in (src/job/carry-over.ts, R-177). A folder an older Limen left in the archive holds none; a record
 * that does not read fails the read (T-01), with the step that sets its folder aside (`countedRecord`).
 */
export async function ticketJobRecords(
	root: string,
	ticket: string,
	reader: JobReader = RECORDS,
): Promise<JobRecord[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const folders = [
		...(await reader.jobs(jobsRoot)).map((id) => join(jobsRoot, id)),
		...archived(await archivedJobs(root)),
	];
	const records: JobRecord[] = [];
	for (const jobDir of folders) {
		const record = await countedRecord(reader, jobDir);
		if (record !== undefined && ofTicket(record, ticket)) {
			records.push(record);
		}
	}
	return records;
}

/**
 * The record of the job folder `jobDir` as `reader` reads it, for a reading that needs every record of the project: a
 * ticket's count of rounds, land's conditions (src/job/land-conditions.ts, R-071), and the candidate of a spawn by a
 * ticket's number (src/job/spawning.ts, R-181). A record that does not read
 * (BAD_DATA) may be of the ticket or the branch or not, and no one can tell, so the reading cannot go on without it: its
 * error keeps its class, environment (T-02), and adds the step that sets the folder aside, which is no Limen command, so
 * `next` stays null (T-37). Spawn, continue and land read in their validate, so the error leaves nothing written
 * (R-069).
 */
export async function countedRecord(reader: JobReader, jobDir: string): Promise<JobRecord | undefined> {
	try {
		return await reader.record(jobDir);
	} catch (error) {
		if (!(error instanceof LimenError) || error.code !== "BAD_DATA") {
			throw error;
		}
		throw new LimenError({
			class: error.class,
			code: error.code,
			message: `${error.message}; move the job folder ${jobDir} out of .limen/, then run the command again`,
			next: null,
			cause: error,
		});
	}
}

/** `ticketRounds` for a caller that cannot wait, such as the wake's header, which reads each record through `read`. */
export function ticketRoundsSync(
	root: string,
	ticket: string,
	read: (jobDir: string) => JobRecord | undefined,
): number {
	const { live, archive } = ticketRecordsSync(root, ticket, read);
	return [...live, ...archive].reduce((count, record) => count + recordRounds(record), 0);
}

/**
 * The records of the ticket `ticket` of the project at `root` that `ticketRoundsSync` counts, each read through `read`:
 * the live ones of `.limen/jobs/`, and the job archive's, which a project's wake of an escalation names its jobs from
 * (src/project/project-wake.ts, R-178).
 */
export function ticketRecordsSync(
	root: string,
	ticket: string,
	read: (jobDir: string) => JobRecord | undefined,
): { readonly live: readonly JobRecord[]; readonly archive: readonly JobRecord[] } {
	const jobsRoot = join(root, ".limen", "jobs");
	const records = (folders: readonly string[]) =>
		folders.flatMap((jobDir) => {
			const record = read(jobDir);
			return record !== undefined && ofTicket(record, ticket) ? [record] : [];
		});
	return {
		live: records(jobFoldersSync(jobsRoot).map((id) => join(jobsRoot, id))),
		archive: records(archived(archivedJobsSync(root))),
	};
}

/**
 * The round limit of the ticket `ticket`, a number such as F012, in the project at `root`: `maxReviewRounds` of its
 * published limits file, else 3, plus one for each escalation of the ticket that the owner resolved with one more round
 * (T-05's Check, R-178 Decision (3)), among the coordinator's questions `asked`, read here unless the caller read them
 * already, as `limen stats --signals` does for every ticket from its one read (R-138). Synchronous, as the wake's
 * header reads it.
 */
export function roundLimit(
	root: string,
	ticket: string,
	asked: readonly QuestionEntry[] = coordinatorQuestions(root),
): number {
	const raised = asked.filter(
		({ question }) => question.kind === "escalation" && question.ticket === ticket && question.resolved?.by === "round",
	);
	return limitCount("maxReviewRounds", REVIEW_ROUNDS, root) + raised.length;
}

/** A ticket's count of rounds and its round limit, as `ticketRoundState` reads them. */
export type RoundState = { readonly count: number; readonly limit: number };

/** The count of the rounds of the ticket `ticket` of the project at `root`, read through `reader`, and its limit. */
export async function ticketRoundState(root: string, ticket: string, reader: JobReader = RECORDS): Promise<RoundState> {
	return { count: await ticketRounds(root, ticket, reader), limit: roundLimit(root, ticket) };
}

/**
 * The command that escalates the ticket `ticket` once it used its rounds, its four texts the coordinator's to write
 * (R-178 Decision (9)): a refusal names it in its text, never in `next`, which takes no placeholder (T-37).
 */
export function escalateUsage(ticket: string): string {
	return `limen escalate ${ticket} --problem <text> --tried <text> --why <text> --alternatives <text>`;
}

/**
 * The round a new review, repair or continue of the ticket `ticket` in the project at `root` takes, its count read
 * through `reader` plus one (R-069 Decision (2)), while a round is left: once the count reaches the limit it refuses
 * with ROUNDS_SPENT (A-015 L3), naming the ticket, its count, the limit and the escalation the coordinator writes next
 * (`escalateUsage`), with `next` null (R-178 Decision (9)). Spawn and continue call it in their validate and hold its
 * answer, so a round that another job counts before their write ends them in STATE_CHANGED (T-38). The seat sweep's
 * resume after the subscription limit never calls it: it keeps its parent's round (src/job/continuation.ts).
 */
export async function requireRoundLeft(root: string, ticket: string, reader: JobReader = RECORDS): Promise<number> {
	const { count, limit } = await ticketRoundState(root, ticket, reader);
	if (count < limit) {
		return count + 1;
	}
	throw refused(
		"ROUNDS_SPENT",
		`ticket ${ticket} has used ${count} of its ${limit} review rounds, maxReviewRounds of ${limitsFile(root)} and each one more round the owner gave: each review with a verdict and each failed run of its checks is one, so Limen starts no further review, repair or continue of it; write what remains and what it cost as the owner's escalation: ${escalateUsage(ticket)}`,
	);
}
