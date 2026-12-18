// src/job/rounds.ts: the review rounds of a ticket, counted from its live and archived records by its number (A-015),
// and its round limit, of the published limits file and raised by the owner's one more round (R-178), on projects in
// the OS temporary folder.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { CriteriaRun, JobRecord } from "../../src/job/record.ts";
import { requireRoundLeft, roundLimit, ticketRounds } from "../../src/job/rounds.ts";
import type { Review } from "../../src/job/verdict.ts";
import { LimenError } from "../../src/outcome.ts";
import { PROJECT_LIMITS } from "../../src/project/limits.ts";
import {
	damagedLiveJob,
	damageMessage,
	repository,
	republish,
	testCopyRoot,
	workAt,
	writeRecord,
} from "../test-project.ts";

/** A project folder in the OS temporary folder, with no record yet. */
async function project(t: TestContext): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-rounds-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

/** The record of the job `id` of `root` with `fields`, live in `.limen/jobs/`, or in the archive's month `month`. */
function job(root: string, id: string, fields: Partial<JobRecord>, month?: string): Promise<void> {
	const folder = month === undefined ? join(root, ".limen", "jobs") : join(root, ".limen", "archive", month);
	return writeRecord(join(folder, id), { state: "done", ...fields });
}

/** The ticket F012 in each lane a record's path can name, since a ticket moves between lanes (R-063 Decision 7). */
const PLANNED = "spec/features/planned/F012-login/ticket.md";
const ACTIVE = "spec/features/active/F012-login/ticket.md";
const DONE = "spec/features/done/2026-12/F012-login/ticket.md";
/** Another ticket, whose records count for it alone. */
const OTHER = "spec/features/active/F013-export/ticket.md";

/** A reviewer's review: a verdict with its sha, or none with the reason Limen recorded. */
const verdict = (word: "PASS" | "FAIL"): Review => ({
	verdict: word,
	sha: "0123456",
	reason: null,
	answers: [],
	findings: [],
});
const NO_VERDICT: Review = { verdict: null, sha: null, reason: "no line 1", answers: [], findings: [] };

/** A criteria run of a writing job with `outcome`, at one tip, copied from `copiedFrom` when given. */
function run(outcome: CriteriaRun["outcome"], copiedFrom?: string): CriteriaRun {
	return {
		tip: "0123456789abcdef0123456789abcdef01234567",
		startedAt: "2026-12-06T10:00:01.000Z",
		endedAt: outcome === "pending" ? null : "2026-12-06T10:03:00.000Z",
		outcome,
		reason: null,
		results: [],
		runner: { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-12-06T10:00:00.000Z" },
		...(copiedFrom === undefined ? {} : { copiedFrom }),
	};
}

// A-015 L2: a round is a review with a verdict or a failed run of Limen's checks, counted per ticket across jobs,
// continuations and the archive, by the ticket's number, since its path changes lane when it moves.
test("a ticket counts one round per review with a verdict and per failed run of its own, live and archived, in any lane", async (t) => {
	const root = await project(t);
	await job(root, "2026-12-01-review-1a2b3c4d", { role: "reviewer", ticket: ACTIVE, review: verdict("PASS") });
	await job(root, "2026-11-30-review-5e6f7a8b", { role: "reviewer", ticket: DONE, review: verdict("FAIL") }, "2026-11");
	await job(root, "2026-12-01-worker-9a8b7c6d", { role: "worker", ticket: PLANNED, criteriaRuns: [run("failed")] });
	await job(
		root,
		"2026-11-29-worker-0f1e2d3c",
		{ role: "worker", ticket: ACTIVE, criteriaRuns: [run("failed")] },
		"2026-11",
	);
	assert.equal(await ticketRounds(root, "F012"), 4);
});

// A-015 L2, T-05 (5): a failure without a result, a question and a run that is not final for its tip are no round, and
// a run a continuation copied from its parent at the same tip is the parent's round, not a second one (R-159).
test("a ticket counts no round for a review with no verdict, a run passed, pending or not run, a copied failed run, an end on a limit, a timeout, a stall or an error, a question, or another ticket's record", async (t) => {
	const root = await project(t);
	const jobs: ReadonlyArray<readonly [string, Partial<JobRecord>]> = [
		["2026-12-02-review-1a2b3c4d", { role: "reviewer", ticket: ACTIVE, review: NO_VERDICT }],
		["2026-12-02-passed-1a2b3c4d", { role: "worker", ticket: ACTIVE, criteriaRuns: [run("passed")] }],
		["2026-12-02-pending-1a2b3c4d", { role: "worker", ticket: ACTIVE, criteriaRuns: [run("pending")] }],
		["2026-12-02-notrun-1a2b3c4d", { role: "worker", ticket: ACTIVE, criteriaRuns: [run("not run")] }],
		[
			"2026-12-02-copied-1a2b3c4d",
			{ role: "worker", ticket: ACTIVE, criteriaRuns: [run("failed", "2026-12-01-worker-9a8b7c6d")] },
		],
		...(["quota", "timeout", "stall", "engine-error"] as const).map(
			(kind) =>
				[
					`2026-12-02-${kind}-1a2b3c4d`,
					{ state: "failed", role: "worker", ticket: ACTIVE, failure: { kind, detail: kind, resetAt: null } },
				] as const,
		),
		[
			"2026-12-02-asked-1a2b3c4d",
			{
				state: "needs-decision",
				role: "worker",
				ticket: ACTIVE,
				question: { id: "Q-001", kind: "decision", asked: "2026-12-02T09:00:00.000Z", question: "UTC or local?" },
			},
		],
		["2026-12-02-other-1a2b3c4d", { role: "reviewer", ticket: OTHER, review: verdict("FAIL") }],
		["2026-12-02-otherrun-1a2b3c4d", { role: "worker", ticket: OTHER, criteriaRuns: [run("failed")] }],
	];
	for (const [id, fields] of jobs) {
		await job(root, id, fields);
	}
	assert.deepEqual([await ticketRounds(root, "F012"), await ticketRounds(root, "F013")], [0, 2]);
});

/** A project whose published copy holds a limits file with `fields`, or none when they are undefined. */
async function published(t: TestContext, fields?: Readonly<Record<string, unknown>>): Promise<string> {
	const root = await project(t);
	if (fields !== undefined) {
		await mkdir(join(root, ".agents", "limen"), { recursive: true });
		await writeFile(join(root, PROJECT_LIMITS), `${JSON.stringify(fields)}\n`);
	}
	await republish(root, await testCopyRoot(t));
	return root;
}

// A-015 L1: the limit is the owner's `maxReviewRounds` of the published limits file, 3 when it sets none (T-03, T-10).
test("the round limit is maxReviewRounds of the published limits file, and 3 when the file sets none or has none", async (t) => {
	const [set, unset, none] = await Promise.all([
		published(t, { maxJobs: 1, maxReviewRounds: 5 }),
		published(t, { maxJobs: 1 }),
		published(t),
	]);
	assert.deepEqual([roundLimit(set, "F012"), roundLimit(unset, "F012"), roundLimit(none, "F012")], [5, 3, 3]);
});

/**
 * The coordinator's escalation `id` of the ticket `ticket` in `root`, a file of its own as `limen escalate` writes it,
 * with the owner's resolution `by` when given, as the seat sweep's escalation step writes it (R-178).
 */
async function escalation(root: string, id: string, ticket: string, by?: "round" | "abandon"): Promise<void> {
	const folder = join(root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	const question = {
		id,
		kind: "escalation",
		asked: "2026-12-07T10:00:00.000Z",
		question: `${ticket} used its 3 review rounds: one more round, or abandon?`,
		ticket,
		problem: "the export fails on DST days",
		tried: "two repairs of the date code",
		why: "the fixture holds no DST day",
		alternatives: "split the ticket",
		...(by === undefined ? {} : { resolved: { by, at: "2026-12-07T11:00:00.000Z" } }),
	};
	await writeFile(join(folder, `${id}.json`), `${JSON.stringify(question)}\n`);
}

// T-05's Check, R-178 Decision (3): one more round from the owner channel raises the ticket's round limit by 1, and
// the limit is computed from the question files, with no counter of its own.
test("a ticket's round limit adds one for each of its escalations the owner resolved with round, and none for an open or abandoned one or another ticket's", async (t) => {
	const root = await published(t, { maxJobs: 1 });
	await escalation(root, "Q-001", "F012", "round");
	await escalation(root, "Q-002", "F012", "round");
	await escalation(root, "Q-003", "F012");
	await escalation(root, "Q-004", "F012", "abandon");
	await escalation(root, "Q-005", "F013", "round");
	assert.deepEqual([roundLimit(root, "F012"), roundLimit(root, "F013"), roundLimit(root, "F014")], [5, 4, 3]);
});

/** A project whose published limits set no `maxReviewRounds`, so 3, and whose ticket F012 used them by three FAILs. */
async function spent(t: TestContext): Promise<string> {
	const root = await published(t, { maxJobs: 1 });
	for (const index of [1, 2, 3]) {
		const review = verdict("FAIL");
		await job(root, `2026-12-0${index}-review-${index}a2b3c4d`, { role: "reviewer", ticket: ACTIVE, review });
	}
	return root;
}

// T-05's Check: a ticket at 3 of 3 with one more round from the owner takes round 4.
test("requireRoundLeft gives a ticket at 3 of 3 with one escalation the owner resolved with round its round 4", async (t) => {
	const root = await spent(t);
	await escalation(root, "Q-001", "F012", "round");
	assert.equal(await requireRoundLeft(root, "F012"), 4);
});

// R-178 Decision (9), T-37: the four texts are the coordinator's to write, so the refusal names limen escalate in its
// text, with the ticket's real number, and its next is null.
test("requireRoundLeft refuses a ticket at its limit with next null, naming its count, its limit and limen escalate with its number", async (t) => {
	const root = await spent(t);
	const escalate = "limen escalate F012 --problem <text> --tried <text> --why <text> --alternatives <text>";
	await assert.rejects(
		requireRoundLeft(root, "F012"),
		(error) =>
			error instanceof LimenError &&
			error.code === "ROUNDS_SPENT" &&
			error.next === null &&
			error.message.includes("ticket F012 has used 3 of its 3 review rounds") &&
			error.message.includes(escalate),
	);
});

// Decision (2): a job's round is the ticket's count at its start plus one, so a first worker is round 1.
test("requireRoundLeft gives a ticket below its limit the round after its count, 1 for a ticket with none", async (t) => {
	const root = await published(t, { maxJobs: 1, maxReviewRounds: 2 });
	const first = await requireRoundLeft(root, "F012");
	await job(root, "2026-12-03-review-1a2b3c4d", { role: "reviewer", ticket: ACTIVE, review: verdict("FAIL") });
	assert.deepEqual([first, await requireRoundLeft(root, "F012")], [1, 2]);
});

// N14 (R-237): the count added a step of its own to the record's BAD_DATA, a move of the job folder out of .limen/,
// which for a live job would leave its worktree to the daily prune as no job's (D-269 (4) (b)).
test("BAD_DATA: a ticket's round count over a damaged live record names the job's worktree and branch from git's worktree list and the repair from its log, and the folder stays", async (t) => {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-rounds-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await repository(root);
	const damaged = await damagedLiveJob(root, "2026-12-16-damaged-0a1b2c3d");
	const failed = await ticketRounds(root, "F012").then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.ok(failed instanceof LimenError, String(failed));
	assert.deepEqual(
		[failed.class, failed.code, failed.next, failed.message, existsSync(damaged.dir)],
		["environment", "BAD_DATA", null, damageMessage(damaged.dir, workAt(damaged.worktree, damaged.branch)), true],
	);
});
