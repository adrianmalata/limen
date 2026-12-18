// src/runtime/resuming.ts: the seat sweep's step after the subscription limit on hand-written records: which failed
// jobs it resumes, when, on which route and as which attempt, the line of a group member, of a resume another path won
// and of one the job limit held back, a failure to start that stops no other job, the task it builds, the release of
// owed wakes, and the reset a fresh usage reading gives a job and a wake whose text named none.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { type ContinueRequest, startContinue } from "../../src/job/continuation.ts";
import { type JobRecord, readRecord } from "../../src/job/record.ts";
import { referenceWord } from "../../src/job/reference.ts";
import { stateChanged } from "../../src/operation.ts";
import { type CommandText, environmentError, refused, type Success } from "../../src/outcome.ts";
import { resumeAfterQuota } from "../../src/runtime/resuming.ts";
import { withEnvironment } from "../environment.ts";
import { repository, writeRecord } from "../test-project.ts";

const MINUTE = 60_000;
/** The provider's text of the 5-hour limit: a synthetic copy of the format of audit.md, gate 2 §1, Q1. */
const LIMIT_TEXT = "error: You've hit your session limit · resets 3pm (UTC)";
const ROUTE = { engine: "pi", model: "claude-opus-5-5", provider: "pi-claude", thinking: "high" } as const;

/** An ISO time `minutes` from now: in the past when negative. */
const fromNow = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();

/**
 * A project in a new folder of the OS temporary folder, removed after the test, its jobs folder, and the seat folder
 * that the test makes this process's (`LIMEN_HOME`), where the step reads the usage reading, so no test reads the
 * machine's own.
 */
async function project(
	t: TestContext,
): Promise<{ readonly root: string; readonly jobs: string; readonly seat: string }> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-resuming-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_HOME: join(root, "home") });
	return { root, jobs: join(root, ".limen", "jobs"), seat: join(root, "home", ".limen") };
}

/** A window of the usage reading: its utilization in percent and its reset, an ISO time or null. */
type Window = { readonly utilization: number; readonly resetsAt: string | null };

/**
 * Writes `text`, or the usage reading taken at `readAt` with the 5-hour window `fiveHour` and the 7-day window
 * `sevenDay`, as `usage.json` of the seat folder `seat`, in the format of src/project/provider-usage.ts.
 */
async function writeUsageReading(
	seat: string,
	reading: { readonly readAt: string; readonly fiveHour: Window; readonly sevenDay?: Window } | string,
): Promise<void> {
	await mkdir(seat, { recursive: true });
	const text =
		typeof reading === "string"
			? reading
			: JSON.stringify({
					version: 1,
					attemptedAt: reading.readAt,
					failure: null,
					readAt: reading.readAt,
					windows: { fiveHour: reading.fiveHour, sevenDay: reading.sevenDay ?? { utilization: 10, resetsAt: null } },
				});
	await writeFile(join(seat, "usage.json"), text);
}

/** A job that failed on the subscription limit with the reset `resetAt`, on a worktree of its own, with `fields`. */
async function quotaJob(jobs: string, id: string, resetAt: string | null, fields: Partial<JobRecord> = {}) {
	await writeRecord(join(jobs, id), {
		state: "failed",
		label: "fix login · F012",
		role: "worker",
		branch: `limen/${id}`,
		worktree: join(jobs, "..", "worktrees", id),
		startedAt: fromNow(-120),
		finishedAt: fromNow(-60),
		route: ROUTE,
		stopReason: LIMIT_TEXT,
		failure: { kind: "quota", detail: LIMIT_TEXT, resetAt },
		...fields,
	});
}

/** What a step wrote to its stdout and its stderr. */
function output(): CommandText & { readonly lines: string[]; readonly diagnostics: string[] } {
	const lines: string[] = [];
	const diagnostics: string[] = [];
	return { lines, diagnostics, line: (text) => lines.push(text), diagnostic: (text) => diagnostics.push(text) };
}

/**
 * A start in place of `startContinue`: it keeps each request and creates the continuation's record on the parent's
 * worktree, newer than the parent, as a created continuation stands; `fail` throws instead for the parent it names.
 */
function starter(jobs: string, fail: Readonly<Record<string, unknown>> = {}) {
	const requests: ContinueRequest[] = [];
	const start = async (request: ContinueRequest): Promise<Success> => {
		const parentId = referenceWord(request.query);
		if (parentId in fail) {
			throw fail[parentId];
		}
		requests.push(request);
		const parent = await readRecord(join(jobs, parentId));
		const id = `2026-11-24-resume-${String(requests.length).padStart(8, "0")}`;
		await writeRecord(join(jobs, id), {
			state: "starting",
			parent: parentId,
			worktree: parent?.worktree ?? null,
			startedAt: new Date().toISOString(),
			...(request.quotaAttempt === undefined ? {} : { quotaAttempt: request.quotaAttempt }),
		});
		return { next: null, ids: { job: id } };
	};
	return { requests, start };
}

/** What one run of the step started and said, with no failure. */
async function quietRun(root: string, jobs: string): Promise<readonly unknown[]> {
	const { requests, start } = starter(jobs);
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	return [requests, out.lines];
}

// D-097 (5) (c), D-057 (4): the record's own fields keep a job from a resume: history, a closed job, the cap reached.
test("a due quota job is not resumed when its record is migrated, landed, abandoned or already exhausted", async (t) => {
	const { root, jobs } = await project(t);
	const sha = "a".repeat(40);
	await quotaJob(jobs, "2026-11-24-migrated-00000001", fromNow(-30), { migrated: { at: fromNow(-10) } });
	await quotaJob(jobs, "2026-11-24-landed-00000002", fromNow(-30), { landed: { sha, at: fromNow(-10) } });
	await quotaJob(jobs, "2026-11-24-abandoned-00000003", fromNow(-30), {
		abandoned: { branch: "limen/abandon/2026-11-24-abandoned-00000003", commit: sha, at: fromNow(-10) },
	});
	await quotaJob(jobs, "2026-11-24-exhausted-00000004", fromNow(-30), {
		quotaAttempt: 3,
		failure: { kind: "quota-exhausted", detail: LIMIT_TEXT, resetAt: fromNow(-30) },
	});
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// D-097 (5) (a), (b): due once now ≥ resetAt + 5 min; with no reset time only the usage reading of
// src/project/provider-usage.ts can resume it, and here the seat has none.
test("a quota job is not resumed before its reset and 5 minutes, nor without a reset time", async (t) => {
	const { root, jobs } = await project(t);
	await quotaJob(jobs, "2026-11-24-future-00000001", fromNow(30));
	await quotaJob(jobs, "2026-11-24-margin-00000002", fromNow(-2));
	await quotaJob(jobs, "2026-11-24-unknown-00000003", null);
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// A-016 (4), D-165: a reading at most 10 minutes old gives the reset the provider's text did not.
test("a quota job with no reset time is resumed 5 minutes after the reset of a fresh usage reading, and not before", async (t) => {
	const { root, jobs, seat } = await project(t);
	const id = "2026-11-24-usage-00000001";
	await quotaJob(jobs, id, null);
	await writeUsageReading(seat, { readAt: fromNow(-1), fiveHour: { utilization: 100, resetsAt: fromNow(-2) } });
	const early = await quietRun(root, jobs);
	await writeUsageReading(seat, { readAt: fromNow(-1), fiveHour: { utilization: 100, resetsAt: fromNow(-6) } });
	const due = await quietRun(root, jobs);
	assert.deepEqual(
		[early, due[1]],
		[[[], []], [`resumed ${id} after the subscription limit as 2026-11-24-resume-00000001, resume 1 of 3`]],
	);
});

// D-165: "fresh" is at most 10 minutes, five periods of the timer (USAGE_FRESH_MS); an older reading is today's rule.
test("a quota job with no reset time is not resumed by a usage reading older than 10 minutes", async (t) => {
	const { root, jobs, seat } = await project(t);
	await quotaJob(jobs, "2026-11-24-stale-00000001", null);
	await writeUsageReading(seat, { readAt: fromNow(-11), fiveHour: { utilization: 100, resetsAt: fromNow(-30) } });
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// A-016 (1): the record's reset is the provider's text alone, and where it names one the reading is not used.
test("a quota job whose record holds a reset waits for it, whatever a fresh usage reading says", async (t) => {
	const { root, jobs, seat } = await project(t);
	await quotaJob(jobs, "2026-11-24-known-00000001", fromNow(30));
	await writeUsageReading(seat, { readAt: fromNow(-6), fiveHour: { utilization: 40, resetsAt: fromNow(60) } });
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// D-097 (5) (f), T-07: the task names the reset it used, and that the usage reading gave it.
test("the task of a resume by a usage reading names the reset it used and that the usage reading gave it", async (t) => {
	const { root, jobs, seat } = await project(t);
	const id = "2026-11-24-told-00000001";
	const resetsAt = fromNow(-30);
	await quotaJob(jobs, id, null);
	await writeUsageReading(seat, { readAt: fromNow(-1), fiveHour: { utilization: 100, resetsAt } });
	const { requests, start } = starter(jobs);
	await resumeAfterQuota(root, output(), start);
	assert.equal(
		requests[0]?.instruction.join(" ").split("\n")[1],
		`The limit reset by ${resetsAt}, as the usage reading showed. This job continues in the same session and worktree.`,
	);
});

// T-01: a file that does not read is today's rule, and the run names it.
test("an unreadable usage reading leaves a quota job with no reset time where it is, and a line names the file", async (t) => {
	const { root, jobs, seat } = await project(t);
	await quotaJob(jobs, "2026-11-24-damaged-00000001", null);
	await writeUsageReading(seat, "{ not json");
	const [requests, lines] = await quietRun(root, jobs);
	assert.deepEqual(
		[requests, lines],
		[[], [`the usage reading was not used: ${join(seat, "usage.json")}: expected JSON, got "{ not json"`]],
	);
});

// T-01: the step reads the usage reading only for a job or an owed wake that lacks a reset, so a file that does not
// read is a line of a run that needed it, not of every minute's run in the journal.
test("a run with no quota job or owed wake that lacks a reset reads no usage reading, so an unreadable one prints no line", async (t) => {
	const { root, jobs, seat } = await project(t);
	await quotaJob(jobs, "2026-11-24-known-00000001", fromNow(30));
	await writeRecord(join(jobs, "2026-11-24-owed-00000002"), {
		state: "done",
		finishedAt: fromNow(-20),
		owedWake: { since: fromNow(-20), resetAt: fromNow(30) },
	});
	await writeUsageReading(seat, "{ not json");
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// A-016 (4): a reading taken before the job stopped cannot say when the limit that stopped it ends; with no full window
// it would give its own time and resume the job at once.
test("a quota job with no reset time is not resumed by a fresh usage reading taken before the job stopped", async (t) => {
	const { root, jobs, seat } = await project(t);
	await quotaJob(jobs, "2026-11-24-before-00000001", null, { finishedAt: fromNow(-5) });
	await writeUsageReading(seat, { readAt: fromNow(-8), fiveHour: { utilization: 40, resetsAt: fromNow(200) } });
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// D-097 (5) (c): the newest record on a worktree holds its work; an older one's resume would run beside it.
test("a due quota job whose worktree a newer record holds is not resumed", async (t) => {
	const { root, jobs } = await project(t);
	await quotaJob(jobs, "2026-11-24-older-00000001", fromNow(-30));
	await writeRecord(join(jobs, "2026-11-24-newer-00000002"), {
		state: "done",
		worktree: join(root, ".limen", "worktrees", "2026-11-24-older-00000001"),
		startedAt: fromNow(-50),
	});
	assert.deepEqual(await quietRun(root, jobs), [[], []]);
});

// D-097 (5) (c): `continue` refuses a group member outside its team, so the sweep names it and goes on.
test("a due quota job of a group is skipped with one line that names it and its group", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-member-00000001";
	await quotaJob(jobs, id, fromNow(-30), { group: "f012-group", team: "team-1" });
	const { requests, start } = starter(jobs);
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(
		[requests, out.lines],
		[[], [`not resumed ${id}: a member of group f012-group, which only its team continues`]],
	);
});

// A-016 (3), D-097 (5) (d), (e), A-030: exactly one resume per reset. Its request names no route and no time limit, so
// the continuation runs on the parent's recorded route and time limit, or its role's in the routes file for a field
// the record lacks (src/job/continuation.ts), as every continuation does.
test("a due quota job is resumed once as attempt 1 with a request that names no route, and a second run resumes nothing", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-due-00000001";
	await quotaJob(jobs, id, fromNow(-30));
	const { requests, start } = starter(jobs);
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(
		{
			resumed: requests.map((request) => ({
				parent: referenceWord(request.query),
				fields: Object.keys(request).sort(),
				quotaAttempt: request.quotaAttempt,
			})),
			lines: out.lines,
		},
		{
			resumed: [
				// R-067: a resume gives no label; its continuation's is built from its record, as any continuation's.
				{ parent: id, fields: ["instruction", "onlyNewest", "query", "quotaAttempt"], quotaAttempt: 1 },
			],
			lines: [`resumed ${id} after the subscription limit as 2026-11-24-resume-00000001, resume 1 of 3`],
		},
	);
});

// D-097 (5) (g): the cap of 3 counts on the record of the job that stopped on the limit again.
test("a resumed job that stops on the limit again is resumed as the next attempt: 2 after 1, 3 after 2", async (t) => {
	const { root, jobs } = await project(t);
	await quotaJob(jobs, "2026-11-24-second-00000001", fromNow(-30), { quotaAttempt: 1 });
	await quotaJob(jobs, "2026-11-24-third-00000002", fromNow(-30), { quotaAttempt: 2 });
	const { requests, start } = starter(jobs);
	assert.deepEqual(await resumeAfterQuota(root, output(), start), []);
	assert.deepEqual(
		requests.map((request) => [referenceWord(request.query), request.quotaAttempt]),
		[
			["2026-11-24-second-00000001", 2],
			["2026-11-24-third-00000002", 3],
		],
	);
});

// D-097 (5) (f), T-07, T-13, A-068: code builds the task from record fields, with no provider text.
test("the resume's task names the job, the attempt, the reset and the ticket from the record, and no provider text", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-task-00000001";
	const resetAt = fromNow(-30);
	await quotaJob(jobs, id, resetAt);
	const { requests, start } = starter(jobs);
	await resumeAfterQuota(root, output(), start);
	const task = requests[0]?.instruction.join(" ") ?? "";
	assert.equal(
		task,
		[
			`Limen resumed job ${id} after the subscription limit stopped it: resume 1 of 3 (ticket F012).`,
			`The limit reset at ${resetAt}. This job continues in the same session and worktree.`,
			"Continue the task from the point where the last turn stopped; do not redo work that the worktree already holds.",
		].join("\n"),
	);
	assert.equal(task.includes("hit your session limit"), false);
});

// R-034 Decision 4: a refusal of a race is a line, since another path resumed the job; nothing is lost and nothing
// fails.
test("a resume that a live continuation of the job refused is a line of the run and no failure (LIVE_CONTINUATION)", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-live-00000001";
	await quotaJob(jobs, id, fromNow(-30));
	const { start } = starter(jobs, {
		[id]: refused("LIVE_CONTINUATION", "the worktree runs job 2026-11-24-other-00000002"),
	});
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(out.lines, [
		`not resumed ${id}: the worktree runs job 2026-11-24-other-00000002 (LIVE_CONTINUATION)`,
	]);
});

// R-034 Decision 4: another continuation created between the resume's checks and its write is the same race.
test("a resume whose checks another process overtook before its write is a line of the run and no failure (STATE_CHANGED)", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-changed-00000001";
	await quotaJob(jobs, id, fromNow(-30));
	const { start } = starter(jobs, { [id]: stateChanged("the jobs on the worktree") });
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(out.lines, [
		`not resumed ${id}: the jobs on the worktree changed since the command checked it, so it wrote nothing; run it again (STATE_CHANGED)`,
	]);
});

// A-014, R-062 Change 2: a resume is a start, which the job limit holds back as any other; nothing is lost and the job
// stays due, so the run names it and fails nothing, and a later run with a free slot resumes it.
test("a resume that the job limit refused is a line of the run and no failure, and a later run resumes it (MAX_JOBS)", async (t) => {
	const { root, jobs } = await project(t);
	const id = "2026-11-24-held-00000001";
	await quotaJob(jobs, id, fromNow(-30));
	const full = refused("MAX_JOBS", "maxJobs is 1 in limits.json, and 1 job holds a slot");
	const [held, later] = [output(), output()];
	assert.deepEqual(await resumeAfterQuota(root, held, starter(jobs, { [id]: full }).start), []);
	assert.deepEqual(await resumeAfterQuota(root, later, starter(jobs).start), []);
	assert.deepEqual(
		[held.lines, later.lines],
		[
			[`not resumed ${id}: maxJobs is 1 in limits.json, and 1 job holds a slot (MAX_JOBS)`],
			[`resumed ${id} after the subscription limit as 2026-11-24-resume-00000001, resume 1 of 3`],
		],
	);
});

// D-097 (5) (d): the step reads the newest record outside the jobs lock; the resume's checks require it again there,
// so a continuation that another path created and ended in between leaves no second resume.
test("a continuation of the job created and ended between the step's read and the resume's checks leaves no second resume, and the line names the job", async (t) => {
	const { root, jobs } = await project(t);
	await repository(root);
	const id = "2026-11-24-raced-00000001";
	const other = "2026-11-24-other-00000002";
	await quotaJob(jobs, id, fromNow(-30));
	const out = output();
	// The coordinator's own `limen continue` won: its job took the worktree and ended before the resume's checks.
	const start = async (request: ContinueRequest, cwd: string, said: CommandText): Promise<Success> => {
		const parent = await readRecord(join(jobs, id));
		const at = new Date().toISOString();
		await writeRecord(join(jobs, other), {
			state: "done",
			parent: id,
			worktree: parent?.worktree ?? null,
			startedAt: at,
		});
		return startContinue(request, cwd, said, undefined, "limen seat sweep");
	};
	assert.deepEqual(await resumeAfterQuota(root, out, start), []);
	assert.deepEqual(
		{ jobs: (await readdir(jobs)).sort(), lines: out.lines.map((line) => line.replace(/: .*\(/, ": … (")) },
		{ jobs: [other, id].sort(), lines: [`not resumed ${id}: … (LIVE_CONTINUATION)`] },
	);
});

// R-034 Decision 4, R-032's steps: a failure to start is that job's, and the other jobs go on.
test("a resume that fails to start is returned as that job's failure, and the next due job is still resumed", async (t) => {
	const { root, jobs } = await project(t);
	const [broken, next] = ["2026-11-24-broken-00000001", "2026-11-24-next-00000002"];
	await quotaJob(jobs, broken, fromNow(-30));
	await quotaJob(jobs, next, fromNow(-30));
	const missing = environmentError("ENGINE_MISSING", "pi is not on PATH");
	const { requests, start } = starter(jobs, { [broken]: missing });
	const failed = await resumeAfterQuota(root, output(), start);
	assert.deepEqual(
		[failed, requests.map((request) => referenceWord(request.query))],
		[[{ jobDir: join(jobs, broken), error: missing }], [next]],
	);
});

// A-016 (2), (4), D-097 (5) (h): the sweep releases an owed wake 5 minutes after its reset, or one hour after it was
// owed when no reset was read, and the hook then delivers it.
test("an owed wake is released 5 minutes after its reset, or an hour after it was owed with no reset, and not before", async (t) => {
	const { root, jobs } = await project(t);
	const owed = {
		"2026-11-24-reset-00000001": { since: fromNow(-40), resetAt: fromNow(-30) },
		"2026-11-24-early-00000002": { since: fromNow(-40), resetAt: fromNow(-2) },
		"2026-11-24-hour-00000003": { since: fromNow(-61), resetAt: null },
		"2026-11-24-wait-00000004": { since: fromNow(-50), resetAt: null },
	};
	for (const [id, owedWake] of Object.entries(owed)) {
		await writeRecord(join(jobs, id), { state: "done", finishedAt: owedWake.since, owedWake });
	}
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, starter(jobs).start), []);
	const left = await Promise.all(Object.keys(owed).map(async (id) => (await readRecord(join(jobs, id)))?.owedWake));
	assert.deepEqual(
		[left, out.lines],
		[
			[undefined, owed["2026-11-24-early-00000002"], undefined, owed["2026-11-24-wait-00000004"]],
			["released the owed wake of 2026-11-24-hour-00000003", "released the owed wake of 2026-11-24-reset-00000001"],
		],
	);
});

// A-016 (4), D-097 (5) (h): an owed wake whose turn's text named no reset is due 5 minutes after a fresh reading's.
test("an owed wake with no reset is released 5 minutes after the reset of a fresh usage reading, before its hour", async (t) => {
	const { root, jobs, seat } = await project(t);
	const id = "2026-11-24-owed-00000001";
	await writeRecord(join(jobs, id), {
		state: "done",
		finishedAt: fromNow(-20),
		owedWake: { since: fromNow(-20), resetAt: null },
	});
	await writeUsageReading(seat, {
		readAt: fromNow(-1),
		fiveHour: { utilization: 30, resetsAt: fromNow(200) },
		sevenDay: { utilization: 100, resetsAt: fromNow(-6) },
	});
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, starter(jobs).start), []);
	assert.deepEqual(
		[(await readRecord(join(jobs, id)))?.owedWake, out.lines],
		[undefined, [`released the owed wake of ${id}`]],
	);
});

// A-016 (4), D-097 (5) (h): an owed wake stopped at its `since`, not at its job's end, which here precedes the reading.
test("an owed wake with no reset is not released by a fresh usage reading taken before it was owed", async (t) => {
	const { root, jobs, seat } = await project(t);
	const id = "2026-11-24-owed-00000002";
	const owedWake = { since: fromNow(-5), resetAt: null };
	await writeRecord(join(jobs, id), { state: "done", finishedAt: fromNow(-20), owedWake });
	await writeUsageReading(seat, { readAt: fromNow(-8), fiveHour: { utilization: 40, resetsAt: fromNow(200) } });
	const out = output();
	assert.deepEqual(await resumeAfterQuota(root, out, starter(jobs).start), []);
	assert.deepEqual([(await readRecord(join(jobs, id)))?.owedWake, out.lines], [owedWake, []]);
});
