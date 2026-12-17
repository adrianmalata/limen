// The resume after the subscription limit lives in code and in the minute run of `limen seat sweep`, because a prose
// rule and a seat extension in the coordinator's session left a job stopped until someone noticed (A-016, A-068), and
// a timer per reset would be one more timer that no one installs (T-42). A step needs no command of its own: a resume
// at once is `limen continue`, which this step calls through the same function, so one check under the jobs lock
// guards every path that continues a job (T-25). A resume that another path won is a line, since nothing is lost, and
// so is one that the project's job limit holds back, which stays due for a later run (A-014); any other failure is that
// job's, so it stops no other job, as in the sweep's other steps. A job or an owed wake whose
// provider's text named no reset takes the reset of the seat's usage reading at most 10 minutes old and taken after it
// stopped (A-016 (4), R-059), read once in a run that has such a job or wake; a missing, unreadable, older or earlier
// reading leaves today's rule, and an unreadable one is a line. A resume is a continuation like any other, so its label
// is built as a continuation's (T-24, R-067), and its attempt is the record's `quotaAttempt`, no part of the label.
import { basename, join } from "node:path";
import { type ContinueRequest, startContinue } from "../job/continuation.ts";
import { jobFeatures } from "../job/job.ts";
import { owedWakeDue, QUOTA_RESUMES, type QuotaResume, quotaResume } from "../job/quota.ts";
import { type JobRecord, type OwedWake, writeOwedWake } from "../job/record.ts";
import { type JobReader, newestOnWorktree } from "../job/unlanded.ts";
import { STATE_CHANGED } from "../operation.ts";
import { type CommandText, failureOf, LimenError, type Success } from "../outcome.ts";
import { readUsage, type UsageReading, usageReset } from "../project/provider-usage.ts";
import { eachRecord, type JobFailure, orSweepFailure } from "./reap.ts";

/** The command that checks a resume again, the `next` of its STATE_CHANGED. */
const AGAIN = "limen seat sweep";

/** The start of one resume: `startContinue` (src/job/continuation.ts); a test of this step gives its own. */
export type ResumeStart = (request: ContinueRequest, cwd: string, out: CommandText) => Promise<Success>;
const START: ResumeStart = (request, cwd, out) => startContinue(request, cwd, out, undefined, AGAIN);

/** A job of the project with its folder and its record. */
type Job = { readonly jobDir: string; readonly record: JobRecord };

/**
 * The step of the project at `root`: each due resume after the limit, in the order of the job ids, then the release of
 * each owed wake whose time came. A record that does not read is returned with its failure, as every failure of a job.
 */
export async function resumeAfterQuota(
	root: string,
	out: CommandText,
	start: ResumeStart = START,
): Promise<readonly JobFailure[]> {
	const failed: JobFailure[] = [];
	const jobs: Job[] = [];
	await eachRecord(join(root, ".limen", "jobs"), failed, async (_id, jobDir, record) => {
		if (record) {
			jobs.push({ jobDir, record });
		}
	});
	const reading = jobs.some(({ record }) => needsReading(record)) ? await usageReading(out) : undefined;
	const due = await dueResumes(root, jobs, reading);
	for (const { job, resume } of due) {
		await resumeJob(root, job, resume, out, start, failed);
	}
	for (const job of jobs) {
		await releaseOwedWake(job, reading, out, failed);
	}
	return failed;
}

/**
 * Whether the step needs the usage reading for `record` (R-059 Decision 8): a job it resumes whose record holds no
 * reset, or an owed wake whose turn's text named none. A run with neither reads no file, so a file that does not read
 * is a line only of a run it would have served (T-01), not of every minute's run in the journal.
 */
function needsReading(record: JobRecord): boolean {
	const { owedWake } = record;
	const wake = owedWake !== undefined && record.migrated === undefined && owedWake.resetAt === null;
	return wake || quotaResume(record)?.resetAt === null;
}

/**
 * The seat's usage reading, or undefined when there is none; a reading that does not read is a line of the run and
 * undefined, so the step goes on by today's rule (R-059 Change 4). The research step reads it so too, for a question
 * whose run's end holds no reset (src/runtime/research-step.ts, R-216).
 */
export async function usageReading(out: CommandText): Promise<UsageReading | undefined> {
	const reading = await readUsage();
	if (reading instanceof LimenError) {
		out.line(`the usage reading was not used: ${reading.message}`);
		return undefined;
	}
	return reading;
}

/**
 * The reset that `reading` gives now (`usageReset`) to a job or an owed wake that stopped at `stoppedAt`: a job's
 * `finishedAt`, a wake's `since` (R-059 Decision 7); null with no reading. The move to a terminal state writes
 * `finishedAt`, so every job the step resumes has one; a null one gives null: no reading follows an unknown stop.
 */
function readingReset(reading: UsageReading | undefined, stoppedAt: string | null): string | null {
	return reading === undefined || stoppedAt === null ? null : usageReset(reading, Date.now(), stoppedAt);
}

/**
 * The resumes due now (D-097 (5) (a), (c)): a job Limen resumes by its fields, with a known reset 5 minutes past, that
 * is the newest record on its worktree, read from the records the step read, so a record that does not read stops none.
 * `reading` is the seat's usage reading, which gives a reset to a job whose record holds none.
 */
async function dueResumes(
	root: string,
	jobs: readonly Job[],
	reading: UsageReading | undefined,
): Promise<readonly { readonly job: Job; readonly resume: QuotaResume }[]> {
	const byId = new Map(jobs.map((job) => [job.record.id, job.record]));
	const reader: JobReader = {
		jobs: async () => [...byId.keys()],
		record: async (jobDir) => byId.get(basename(jobDir)),
	};
	const holder = await newestOnWorktree(root, reader);
	return jobs.flatMap((job) => {
		const resume = quotaResume(job.record, readingReset(reading, job.record.finishedAt));
		const { worktree, id } = job.record;
		const ready = resume !== undefined && resume.at !== null && Date.now() >= Date.parse(resume.at);
		return resume && ready && worktree && holder(worktree) === id ? [{ job, resume }] : [];
	});
}

/** Resumes one due job, or names why not; a failure to start goes into `failed`. */
async function resumeJob(
	root: string,
	{ jobDir, record }: Job,
	resume: QuotaResume,
	out: CommandText,
	start: ResumeStart,
	failed: JobFailure[],
): Promise<void> {
	if (record.group !== null) {
		out.line(`not resumed ${record.id}: a member of group ${record.group}, which only its team continues`);
		return;
	}
	const said: CommandText = { line: (text) => out.line(`resume of ${record.id}: ${text}`), diagnostic: out.diagnostic };
	const started = await orSweepFailure(() => start(resumeRequest(record, resume), root, said));
	if ("done" in started) {
		const id = started.done.ids?.job ?? "a new job";
		out.line(
			`resumed ${record.id} after the subscription limit as ${id}, resume ${resume.attempt} of ${QUOTA_RESUMES}`,
		);
		return;
	}
	if (!heldBack(started.failed)) {
		failed.push({ jobDir, error: started.failed });
		return;
	}
	const failure = failureOf(started.failed);
	out.line(`not resumed ${record.id}: ${failure.message} (${failure.code})`);
}

/** The refusals of a resume that leave its job as it was, so the run names them and fails nothing (`heldBack`). */
const HELD_BACK: readonly string[] = ["LIVE_CONTINUATION", STATE_CHANGED, "MAX_JOBS"];

/**
 * Whether a resume's refusal leaves the job due and loses nothing: another continuation of the job won (R-034
 * Decision 4), one that has not finished (LIVE_CONTINUATION) or one that another process created between the resume's
 * checks and its write (STATE_CHANGED); or the project's job limit holds it back while `maxJobs` jobs run (MAX_JOBS,
 * A-014), so a later run resumes it once a slot is free.
 */
function heldBack(error: unknown): boolean {
	return error instanceof LimenError && HELD_BACK.includes(error.code);
}

/**
 * The continuation of a resume (D-097 (5) (e)): no route and no time limit of its own, since every continuation runs on
 * its parent's recorded route and time limit, or its role's in the routes file for a part the record lacks (A-030,
 * src/job/continuation.ts); no label of its own, since a continuation's is built from its record (T-24, R-067); the
 * parent's start-queue priority, the attempt's number, and the task of `resumeTask`.
 */
function resumeRequest(record: JobRecord, resume: QuotaResume): ContinueRequest {
	return {
		query: record.id,
		instruction: [resumeTask(record, resume)],
		quotaAttempt: resume.attempt,
		// The step chose the parent as the newest on its worktree before the jobs lock (D-097 (5) (d)).
		onlyNewest: true,
	};
}

/**
 * The task of a resume, built by code from the record's id, the reset it waited for, the attempt and the tickets its
 * label and id name (D-097 (5) (f), T-07): plain English for the agent (T-13), with no word of the provider's text
 * (A-068). A reset of the usage reading is the latest time by which the limit was over, so the task says "by" and
 * names that reading (R-059 Change 4).
 */
function resumeTask(record: JobRecord, resume: QuotaResume): string {
	const tickets = [...jobFeatures(record.label ?? "", record.id, "", [])].sort();
	const named = tickets.length === 0 ? "" : ` (${tickets.length === 1 ? "ticket" : "tickets"} ${tickets.join(", ")})`;
	const reset = resume.fromUsage
		? `The limit reset by ${resume.resetAt}, as the usage reading showed.`
		: `The limit reset at ${resume.resetAt ?? "an unknown time"}.`;
	return [
		`Limen resumed job ${record.id} after the subscription limit stopped it: resume ${resume.attempt} of ${QUOTA_RESUMES}${named}.`,
		`${reset} This job continues in the same session and worktree.`,
		"Continue the task from the point where the last turn stopped; do not redo work that the worktree already holds.",
	].join("\n");
}

/**
 * Releases the owed wake of a job once it is due (D-097 (5) (h)), checked again under the job's lock, since the hook
 * may owe it anew, with a new `since` that the usage reading must follow too; the coordinator's hook then delivers the
 * wake as any other. A migrated record holds none. `reading` is the seat's usage reading, which gives a reset to a wake
 * whose turn's text named none; a wake owed anew with no reset in a run that read none waits for the next run's.
 */
async function releaseOwedWake(
	{ jobDir, record }: Job,
	reading: UsageReading | undefined,
	out: CommandText,
	failed: JobFailure[],
): Promise<void> {
	const { owedWake } = record;
	const due = (owed: OwedWake) => owedWakeDue(owed, readingReset(reading, owed.since));
	if (owedWake === undefined || record.migrated !== undefined || Date.now() < due(owedWake)) {
		return;
	}
	const written = await orSweepFailure(() =>
		writeOwedWake(jobDir, (owed) => (owed !== undefined && Date.now() >= due(owed) ? undefined : owed)),
	);
	if ("failed" in written) {
		failed.push({ jobDir, error: written.failed });
	} else if (written.done !== undefined && written.done.owedWake === undefined) {
		out.line(`released the owed wake of ${record.id}`);
	}
}
