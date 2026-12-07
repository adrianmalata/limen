// src/job/rounds.ts: the review rounds of a ticket, counted from its live and archived records by its number (A-015),
// and the round limit of the published limits file, on projects in the OS temporary folder.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { CriteriaRun, JobRecord } from "../../src/job/record.ts";
import { requireRoundLeft, roundLimit, ticketRounds } from "../../src/job/rounds.ts";
import type { Review } from "../../src/job/verdict.ts";
import { PLANT_LIMITS } from "../../src/project/limits.ts";
import { republish, testCopyRoot, writeRecord } from "../plant.ts";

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
		await writeFile(join(root, PLANT_LIMITS), `${JSON.stringify(fields)}\n`);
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
	assert.deepEqual([roundLimit(set), roundLimit(unset), roundLimit(none)], [5, 3, 3]);
});

// Decision (2): a job's round is the ticket's count at its start plus one, so a first worker is round 1.
test("requireRoundLeft gives a ticket below its limit the round after its count, 1 for a ticket with none", async (t) => {
	const root = await published(t, { maxJobs: 1, maxReviewRounds: 2 });
	const first = await requireRoundLeft(root, "F012");
	await job(root, "2026-12-03-review-1a2b3c4d", { role: "reviewer", ticket: ACTIVE, review: verdict("FAIL") });
	assert.deepEqual([first, await requireRoundLeft(root, "F012")], [1, 2]);
});
