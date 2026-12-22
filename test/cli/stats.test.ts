// `limen stats` on records, question files and sessions written by hand: the jobs by route and role, the lands with
// their tokens, cost and lead time, the questions to the owner, the criteria runs, the coordinator sessions of
// `--sessions`, the jobs the coordinator declared done by role (R-186), the failures by kind and what it did not read
// (D-073, D-098, R-129, R-076).
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import type { CriteriaRun, FailureKind, JobRecord, Question } from "../../src/job/record.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import { limen, type TestProject, testProject, writeRecord } from "../test-project.ts";

/** The rates the seat's price file of these tests holds for `claude-opus-5-5`, those of Pi 1.11.0's catalog. */
const OPUS_RATES = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };
/** The seat's price file of the project `p` (R-129), which a session start writes from Pi's catalog. */
const pricesOf = (p: TestProject) => join(p.parent, ".limen", "prices.json");

/**
 * A project with no job yet, whose seat's price file holds the rates of `claude-opus-5-5` alone, the model of every
 * transcript these tests write unless one names another; removed after the test.
 */
async function project(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	await mkdir(join(p.parent, ".limen"), { recursive: true });
	const prices = { version: 1, readAt: "2026-12-01T12:00:00.000Z", models: { "claude-opus-5-5": OPUS_RATES } };
	await writeFile(pricesOf(p), `${JSON.stringify(prices)}\n`);
	return p;
}

const jobs = (p: TestProject, id: string) => join(p.root, ".limen", "jobs", id);

const HIGH = { engine: "pi", provider: "anthropic", model: "claude-opus-5-5", thinking: "high" };
const XHIGH = { ...HIGH, thinking: "xhigh" };
/** The route of a migrated record: the older Limen kept only its engine and model (D-057 (4)). */
const OLD = { engine: "pi", provider: null, model: "openai-codex/gpt-6-astra:high", thinking: null };
const MIGRATED = { migrated: { at: "2026-11-20T12:00:00.000Z" } };

/** The fields of a record of this Limen that went from `starting` through `running` to `state` at the three times. */
function ran(state: "done" | "failed", [started, running, ended]: readonly string[]): Partial<JobRecord> {
	return {
		state,
		startedAt: started ?? null,
		finishedAt: ended ?? null,
		transitions: [
			{ from: null, to: "starting", at: started ?? "" },
			{ from: "starting", to: "running", at: running ?? "" },
			{ from: "running", to: state, at: ended ?? "" },
		],
	};
}

/** The fields of a migrated record, whose transitions come only from its start and finish times (D-057 (4)). */
function old(state: "done" | "failed" | "stopped", started: string | null, ended: string): Partial<JobRecord> {
	return {
		state,
		startedAt: started,
		finishedAt: ended,
		transitions: [
			...(started ? [{ from: null, to: "starting" as const, at: started }] : []),
			{ from: null, to: state, at: ended },
		],
		...MIGRATED,
	};
}

/** A Pi `Usage` with its four classes. */
function usage(input: number, output: number, cacheRead: number, cacheWrite: number) {
	const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 };
	return { input, output, cacheRead, cacheWrite, totalTokens: input + output + cacheRead + cacheWrite, cost };
}
/** An assistant message at `timestamp` that spent `tokens`, served by `model` on the provider `anthropic`. */
function assistant(timestamp: string, tokens: ReturnType<typeof usage>, model = "claude-opus-5-5"): string {
	const message = { role: "assistant", content: [], provider: "anthropic", model, usage: tokens };
	return JSON.stringify({ type: "message", id: timestamp, parentId: null, timestamp, message });
}
/** Writes `lines` as the transcript of the job folder `dir`, as Pi writes it below `--session-dir`. */
async function transcript(dir: string, lines: readonly string[]): Promise<void> {
	await mkdir(join(dir, "session"), { recursive: true });
	await writeFile(join(dir, "session", "2026-11-01T00-00-00-000Z_0b1c.jsonl"), `${lines.join("\n")}\n`);
}

/**
 * The history of a project: four records of this Limen on two routes (a worker done, one failed on the quota, one
 * failed with no known kind, and a reviewer whose transcript has a line cut in the middle), four migrated records on
 * the older route (a worker failed on a timeout, a scout, a job with no role, and a worker with no start time), a
 * record that does not parse, a folder with no record, and a folder the migration could not move.
 */
async function history(p: TestProject): Promise<void> {
	const done = jobs(p, "2026-11-02-worker-1a2b3c4d");
	await writeRecord(done, {
		role: "worker",
		route: HIGH,
		...ran("done", ["2026-11-02T10:00:00.000Z", "2026-11-02T10:00:05.000Z", "2026-11-02T11:30:00.000Z"]),
	});
	await transcript(done, [assistant("2026-11-02T10:10:00.000Z", usage(400_000, 700_000, 100_000_000, 3_000_000))]);
	const quota = jobs(p, "2026-11-03-worker-2b3c4d5e");
	await writeRecord(quota, {
		role: "worker",
		route: HIGH,
		...ran("failed", ["2026-11-03T09:00:00.000Z", "2026-11-03T09:00:10.000Z", "2026-11-03T09:40:00.000Z"]),
		failure: { kind: "quota", detail: "error: You've hit your session limit · resets 3pm (UTC)", resetAt: null },
	});
	await transcript(quota, [assistant("2026-11-03T09:10:00.000Z", usage(12_345, 999, 0, 60_000))]);
	await writeRecord(jobs(p, "2026-11-04-worker-3c4d5e6f"), {
		role: "worker",
		route: HIGH,
		...ran("failed", ["2026-11-04T14:00:00.000Z", "2026-11-04T14:00:03.000Z", "2026-11-04T14:20:00.000Z"]),
		failure: { kind: null, detail: "the engine said nothing", resetAt: null },
	});
	const review = jobs(p, "2026-11-05-reviewer-4d5e6f7a");
	await writeRecord(review, {
		role: "reviewer",
		route: XHIGH,
		...ran("done", ["2026-11-05T12:00:00.000Z", "2026-11-05T12:00:02.000Z", "2026-11-05T12:45:00.000Z"]),
	});
	const turn = assistant("2026-11-05T12:05:00.000Z", usage(5_000, 45_678, 1_234_567, 20_000));
	const compaction = JSON.stringify({
		type: "compaction",
		id: "c",
		parentId: "2026-11-05T12:05:00.000Z",
		timestamp: "2026-11-05T12:30:00.000Z",
		summary: "the review so far",
		firstKeptEntryId: "2026-11-05T12:05:00.000Z",
		tokensBefore: 900_000,
		usage: usage(2_000, 1_000, 3_000, 24_000),
	});
	await transcript(review, [turn, turn.slice(0, 50), compaction]);

	const timeout = jobs(p, "2026-10-02-worker-5e6f7a8b");
	await writeRecord(timeout, {
		role: "worker",
		route: OLD,
		...old("failed", "2026-10-02T08:00:00.000Z", "2026-10-02T09:30:00.000Z"),
		failure: { kind: "timeout", detail: "timeout after 5400000ms", resetAt: null },
	});
	await transcript(timeout, [assistant("2026-10-02T08:30:00.000Z", usage(950, 120, 0, 0))]);
	await writeRecord(jobs(p, "2026-10-03-scout-6f7a8b9c"), {
		role: "scout",
		route: OLD,
		...old("done", "2026-10-03T08:00:00.000Z", "2026-10-03T08:20:00.000Z"),
	});
	await writeRecord(jobs(p, "2026-10-04-job-7a8b9c0d"), {
		role: null,
		route: OLD,
		...old("stopped", "2026-10-04T08:00:00.000Z", "2026-10-04T08:10:00.000Z"),
	});
	await writeRecord(jobs(p, "2026-10-05-worker-8b9c0d1e"), {
		role: "worker",
		route: OLD,
		...old("done", null, "2026-10-05T10:00:00.000Z"),
	});

	await mkdir(jobs(p, "2026-11-06-broken-9c0d1e2f"));
	await writeFile(join(jobs(p, "2026-11-06-broken-9c0d1e2f"), "record.json"), '{"version":1,"id":"2026-11-06-broken');
	await mkdir(jobs(p, "2026-11-07-empty-0e1f2a3b"));
	await writeFile(join(jobs(p, "2026-11-07-empty-0e1f2a3b"), "task.md"), "a task with no record\n");
	const unmigrated = join(p.root, ".limen", "unmigrated", "2026-09-30-orphan-0d1e2f3a");
	await mkdir(unmigrated, { recursive: true });
	await writeFile(join(unmigrated, "label"), "never published\n");
}

const SUCCESS = '{"class":"ok","code":null,"next":null}';

test("limen stats: the jobs by route and role, the failures by kind and what was not read, over a project's history", async (t) => {
	const p = await project(t);
	await history(p);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(run.stdout.trimEnd().split("\n").at(-1), SUCCESS);
	// The cost at OPUS_RATES, each cache write at twice the input rate: the done worker 1.6 + 14 + 20 + 24, the quota
	// worker 0.04938 + 0.01998 + 0.48; the reviewer's turn 1.3404734 and its compaction, at its turn's model, 0.2206.
	assert.deepEqual(outputText(run).split("\n"), [
		"Jobs by route and role (8 records, 2026-10-02 to 2026-11-05)",
		"  route                                          role      jobs  done  failed  run time  input  cache write  cache read  output    cost",
		"  anthropic/claude-opus-5-5 high                 worker       3     1       2    2 h 30   0.4M         3.1M        100M    0.7M  $60.15",
		"  anthropic/claude-opus-5-5 xhigh                reviewer     1     1       0    0 h 45   7.0k          44k        1.2M     47k   $1.56",
		"  unknown/openai-codex/gpt-6-astra:high unknown  scout        1     1       0    0 h 20      0            0           0       0   $0.00",
		"  unknown/openai-codex/gpt-6-astra:high unknown  unknown      1     0       0    0 h 10      0            0           0       0   $0.00",
		"  unknown/openai-codex/gpt-6-astra:high unknown  worker       2     1       1    1 h 30    950            0           0     120   $0.01",
		"Lands: none",
		"Questions: none",
		"Criteria runs: none",
		"Done by coordinator, by role: none",
		"Failed by kind: quota 1 · timeout 1 · unknown 1",
		"Not read: 1 folder in .limen/unmigrated/ · 1 folder with no record (limen status --all) · 1 record that does not parse (limen status --all) · 1 transcript line of 2026-11-05-reviewer-4d5e6f7a · the run time of 1 finished job",
		"",
	]);
});

// T-33: the scout role is cut, and the records of the scouts that ran stay history, read like any other role.
test("T-33: limen stats reads a historical scout record as a row of its role", async (t) => {
	const p = await project(t);
	await writeRecord(jobs(p, "2026-10-03-scout-6f7a8b9c"), {
		role: "scout",
		route: OLD,
		...old("done", "2026-10-03T08:00:00.000Z", "2026-10-03T08:20:00.000Z"),
	});
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [
		"Jobs by route and role (1 record, 2026-10-03 to 2026-10-03)",
		"  route                                          role   jobs  done  failed  run time  input  cache write  cache read  output   cost",
		"  unknown/openai-codex/gpt-6-astra:high unknown  scout     1     1       0    0 h 20      0            0           0       0  $0.00",
		"Lands: none",
		"Questions: none",
		"Criteria runs: none",
		"Done by coordinator, by role: none",
		"Failed by kind: none",
		"",
	]);
});

// Gate 2 §2: the counts run over every record, the job archive included, so a retire takes no job out of them.
test("limen stats counts a job of the job archive as a record of its route and role, with its transcript", async (t) => {
	const p = await project(t);
	const times = ["2026-10-02T08:00:00.000Z", "2026-10-02T08:01:00.000Z", "2026-10-02T08:30:00.000Z"];
	const kept = jobs(p, "2026-10-02-kept-1a2b3c4d");
	const archived = join(p.root, ".limen", "archive", "2026-10", "2026-10-02-archived-5e6f7a8b");
	for (const dir of [kept, archived]) {
		await writeRecord(dir, { role: "worker", route: HIGH, ...ran("done", times) });
	}
	await transcript(archived, [assistant("2026-10-02T08:10:00.000Z", usage(1_000, 2_000, 0, 0))]);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [
		"Jobs by route and role (2 records, 2026-10-02 to 2026-10-02)",
		"  route                           role    jobs  done  failed  run time  input  cache write  cache read  output   cost",
		"  anthropic/claude-opus-5-5 high  worker     2     2       0    1 h 00   1.0k            0           0    2.0k  $0.04",
		"Lands: none",
		"Questions: none",
		"Criteria runs: none",
		"Done by coordinator, by role: none",
		"Failed by kind: none",
		"",
	]);
});

/** The role an older Limen wrote in the records of the spec role R-165 cut, which `limen stats` reads as any role's. */
const CUT_ROLE = "keeper";

// R-165 Change 3: the spec role is cut, and the records of its jobs that ran stay history in the job archive, under the
// role an older Limen wrote, read like any other role, as a scout's are (T-33).
test("limen stats reads an archived record of a job of the cut spec role as a row of its role", async (t) => {
	const p = await project(t);
	const times = ["2026-10-02T08:00:00.000Z", "2026-10-02T08:01:00.000Z", "2026-10-02T08:15:00.000Z"];
	const archived = join(p.root, ".limen", "archive", "2026-10", `2026-10-02-${CUT_ROLE}-5e6f7a8b`);
	await writeRecord(archived, { role: CUT_ROLE, route: HIGH, ...ran("done", times) });
	const run = limen(p, ["stats"]);
	const lines = outputText(run).split("\n");
	const row = new RegExp(`^ {2}anthropic/claude-opus-5-5 high {2}${CUT_ROLE} +1 +1 +0 `);
	assert.deepEqual(
		[run.status, lines[0], lines.filter((line) => row.test(line))],
		[0, "Jobs by route and role (1 record, 2026-10-02 to 2026-10-02)", [lines[2]]],
		run.stderr,
	);
});

// R-101 review round 2, G2: before R-101 the daily prune deleted a record that never started and a folder with no
// record, and now it moves them into the job archive; neither ran, so the counts skip them there (`everRan`), as the
// claim lookup does (F1), and a project's counts stay what they were before the crash left them.
test("limen stats counts after a daily prune archived a record that never started and a folder with no record as before they were left", async (t) => {
	const p = await project(t);
	const times = ["2026-10-02T08:00:00.000Z", "2026-10-02T08:01:00.000Z", "2026-10-02T08:30:00.000Z"];
	await writeRecord(jobs(p, "2026-10-02-worker-1a2b3c4d"), { role: "worker", route: HIGH, ...ran("done", times) });
	const before = limen(p, ["stats"]);
	const [stale, empty] = ["2026-10-01-stale-5e6f7a8b", "2026-11-24-norecord-9c0d1e2f"];
	const started = { startedAt: "2026-10-01T00:00:00.000Z", spawnerPid: null };
	await writeRecord(jobs(p, stale), { role: "worker", route: HIGH, state: "starting", ...started });
	await mkdir(jobs(p, empty));
	await writeFile(join(jobs(p, empty), "task.md"), "a task with no record\n");
	const swept = limen(p, ["seat", "sweep"]);
	const archive = join(p.root, ".limen", "archive");
	const archived = existsSync(archive)
		? readdirSync(archive).flatMap((month) => readdirSync(join(archive, month)))
		: [];
	assert.deepEqual([swept.status, archived.sort()], [0, [stale, empty].sort()], swept.stderr);
	const after = limen(p, ["stats"]);
	assert.deepEqual([before.status, after.status, outputText(after)], [0, 0, outputText(before)], after.stderr);
});

test("limen stats on a project with no records prints a heading of 0 records, no rows, no land, no question, no criteria run and no failure", async (t) => {
	const p = await project(t);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [
		"Jobs by route and role (0 records)",
		"Lands: none",
		"Questions: none",
		"Criteria runs: none",
		"Done by coordinator, by role: none",
		"Failed by kind: none",
		"",
	]);
});

// A-032, R-186 Decision (3): `limen stats` shows who declared `done`, so the coordinator's own ends are counted apart
// from the engine's; a declared done that its read-only check ended `failed` is no done (A-081).
test("limen stats counts the done jobs the coordinator declared done by role, the most first, and no other end", async (t) => {
	const p = await project(t);
	const times = ["2026-10-02T08:00:00.000Z", "2026-10-02T08:01:00.000Z", "2026-10-02T08:30:00.000Z"];
	const declared = { stopRequested: "the work is complete", doneBy: "coordinator" } as const;
	const records: ReadonlyArray<readonly [string, Partial<JobRecord>]> = [
		["2026-10-02-worker-1a2b3c4d", { role: "worker", ...ran("done", times), ...declared }],
		["2026-10-02-worker-2b3c4d5e", { role: "worker", ...ran("done", times), ...declared }],
		["2026-10-02-reviewer-3c4d5e6f", { role: "reviewer", ...ran("done", times), ...declared }],
		["2026-10-02-worker-4d5e6f7a", { role: "worker", ...ran("done", times) }],
		[
			"2026-10-02-reviewer-5e6f7a8b",
			{
				role: "reviewer",
				...ran("failed", times),
				...declared,
				failure: { kind: "read-only-violation", detail: "HEAD moved", resetAt: null },
			},
		],
	];
	for (const [id, fields] of records) {
		await writeRecord(jobs(p, id), { route: HIGH, ...fields });
	}
	const run = limen(p, ["stats"]);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[run.status, lines.filter((line) => line.startsWith("Done by coordinator"))],
		[0, ["Done by coordinator, by role: worker 2 · reviewer 1"]],
		run.stderr,
	);
});

// T-04: a read command writes nothing, so the state snapshot of the refusal tests (T-38 (4)) stays the same.
test("T-04: limen stats writes nothing: the project's state snapshot stays identical", async (t) => {
	const p = await project(t);
	await history(p);
	const before = snapshot(p.root);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(snapshot(p.root), before);
});

const SHA = "a".repeat(40);
/** The branch of the job `id`, as spawn names a new job's branch. */
const branchOf = (id: string) => ({ branch: `limen/${id}` });

/**
 * The history of a project with three lands and two jobs of no land. A land by `limen land`: a worker continued once
 * (its parent waited 10 minutes in the start queue) and a reviewer of its branch. A land by `limen ticket done`, whose
 * marker holds a day. A migrated land: a worker and a reviewer of its branch on the older route, with no queue wait.
 * Outside every land: a worker failed on the quota and a reviewer of that worker's branch.
 */
async function lands(p: TestProject): Promise<void> {
	const first = jobs(p, "2026-11-02-worker-1a2b3c4d");
	const branch = branchOf("2026-11-02-worker-1a2b3c4d");
	await writeRecord(first, {
		role: "worker",
		route: HIGH,
		...branch,
		...ran("done", ["2026-11-02T10:00:00.000Z", "2026-11-02T10:00:05.000Z", "2026-11-02T11:00:00.000Z"]),
		queueWait: {
			since: "2026-11-02T10:00:05.000Z",
			diagnosedAt: null,
			diagnosis: null,
			leftAt: "2026-11-02T10:10:05.000Z",
		},
	});
	await transcript(first, [assistant("2026-11-02T10:20:00.000Z", usage(100_000, 50_000, 10_000_000, 500_000))]);
	const landed = jobs(p, "2026-11-02-worker-2b3c4d5e");
	await writeRecord(landed, {
		role: "worker",
		route: HIGH,
		...branch,
		parent: "2026-11-02-worker-1a2b3c4d",
		...ran("done", ["2026-11-02T12:00:00.000Z", "2026-11-02T12:00:02.000Z", "2026-11-02T12:30:00.000Z"]),
		landed: { sha: SHA, at: "2026-11-02T14:00:00.000Z" },
	});
	await transcript(landed, [assistant("2026-11-02T12:10:00.000Z", usage(50_000, 30_000, 5_000_000, 200_000))]);
	const review = jobs(p, "2026-11-02-reviewer-3c4d5e6f");
	await writeRecord(review, {
		role: "reviewer",
		route: XHIGH,
		...branch,
		...ran("done", ["2026-11-02T12:35:00.000Z", "2026-11-02T12:35:01.000Z", "2026-11-02T13:20:00.000Z"]),
	});
	await transcript(review, [assistant("2026-11-02T12:40:00.000Z", usage(20_000, 10_000, 2_000_000, 100_000))]);

	const done = jobs(p, "2026-11-03-worker-4d5e6f7a");
	await writeRecord(done, {
		role: "worker",
		route: HIGH,
		...branchOf("2026-11-03-worker-4d5e6f7a"),
		...ran("done", ["2026-11-03T09:00:00.000Z", "2026-11-03T09:00:03.000Z", "2026-11-03T09:50:00.000Z"]),
		landed: { sha: SHA, at: "2026-11-04T00:00:00.000Z" },
	});
	await transcript(done, [assistant("2026-11-03T09:10:00.000Z", usage(10_000, 5_000, 1_000_000, 60_000))]);

	const migrated = jobs(p, "2026-10-09-worker-5e6f7a8b");
	await writeRecord(migrated, {
		role: "worker",
		route: OLD,
		...branchOf("2026-10-09-worker-5e6f7a8b"),
		...old("done", "2026-10-09T08:00:00.000Z", "2026-10-09T09:20:00.000Z"),
		landed: { sha: SHA, at: "2026-10-09T10:00:00.000Z" },
	});
	await transcript(migrated, [assistant("2026-10-09T08:30:00.000Z", usage(120_000, 5_000, 0, 0))]);
	await writeRecord(jobs(p, "2026-10-09-reviewer-6f7a8b9c"), {
		role: "reviewer",
		route: OLD,
		...branchOf("2026-10-09-worker-5e6f7a8b"),
		...old("done", "2026-10-09T09:30:00.000Z", "2026-10-09T09:55:00.000Z"),
	});

	const quota = jobs(p, "2026-11-05-worker-7a8b9c0d");
	await writeRecord(quota, {
		role: "worker",
		route: HIGH,
		...branchOf("2026-11-05-worker-7a8b9c0d"),
		...ran("failed", ["2026-11-05T09:00:00.000Z", "2026-11-05T09:00:10.000Z", "2026-11-05T09:40:00.000Z"]),
		failure: { kind: "quota", detail: "error: You've hit your session limit · resets 3pm (UTC)", resetAt: null },
	});
	await transcript(quota, [assistant("2026-11-05T09:10:00.000Z", usage(12_345, 999, 0, 60_000))]);
	const elsewhere = jobs(p, "2026-11-05-reviewer-8b9c0d1e");
	await writeRecord(elsewhere, {
		role: "reviewer",
		route: XHIGH,
		...branchOf("2026-11-05-worker-7a8b9c0d"),
		...ran("done", ["2026-11-05T10:00:00.000Z", "2026-11-05T10:00:02.000Z", "2026-11-05T10:30:00.000Z"]),
	});
	await transcript(elsewhere, [assistant("2026-11-05T10:05:00.000Z", usage(5_000, 45_678, 1_234_567, 20_000))]);
}

/** A Pi session entry as one line, as `assistant` writes a message. */
function entry(type: string, timestamp: string, fields: Record<string, unknown>): string {
	return JSON.stringify({ type, id: `e-${timestamp}`, parentId: null, timestamp, ...fields });
}
/** The owner's message, which starts a run of the coordinator. */
const owner = (timestamp: string) =>
	entry("message", timestamp, { message: { role: "user", content: "go on", timestamp: Date.parse(timestamp) } });
/** A Limen message (a wake), which starts a run of the coordinator as a Pi custom message (E-16). */
const wake = (timestamp: string) =>
	entry("custom_message", timestamp, { customType: "limen-wake", content: "a job ended", display: true });
/** An assistant message whose one bash tool call runs `command`. */
function calling(timestamp: string, command: string, tokens: ReturnType<typeof usage>): string {
	const call = { type: "toolCall", id: `call-${timestamp}`, name: "bash", arguments: { command } };
	const message = {
		role: "assistant",
		content: [call],
		provider: "anthropic",
		model: "claude-opus-5-5",
		usage: tokens,
	};
	return entry("message", timestamp, { message });
}
/** The bash result of the call that `calling` made at `timestamp`. */
const answered = (timestamp: string, at: string) =>
	entry("message", at, {
		message: { role: "toolResult", toolCallId: `call-${timestamp}`, toolName: "bash", content: [], isError: false },
	});
/** A session file's first line, which holds no usage. */
const header = (timestamp: string) =>
	JSON.stringify({ type: "session", version: 3, id: timestamp, timestamp, cwd: "/work/project" });

/** Writes each of `files`, a name and its lines, into the folder `dir` of coordinator sessions, as Pi writes them. */
async function sessions(dir: string, files: Readonly<Record<string, readonly string[]>>): Promise<void> {
	await mkdir(dir, { recursive: true });
	for (const [name, lines] of Object.entries(files)) {
		await writeFile(join(dir, name), `${lines.join("\n")}\n`);
	}
}

/**
 * Two coordinator sessions: in the first, a `limen land` call, the rest of its run, a wake that starts the next run, a
 * line cut in the middle and a compaction; in the second, a `limen ticket done` call and the owner's message that
 * starts the next run. They span 2026-11-02 to 2026-11-05, so the migrated land of `lands` lies outside them.
 */
async function coordinator(dir: string): Promise<void> {
	const turn = assistant("2026-11-02T09:00:10.000Z", usage(1_000, 500, 200_000, 20_000));
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [
			header("2026-11-02T09:00:00.000Z"),
			owner("2026-11-02T09:00:00.500Z"),
			turn,
			calling("2026-11-02T13:59:00.000Z", "limen land 2b3c4d5e", usage(1_000, 200, 300_000, 5_000)),
			answered("2026-11-02T13:59:00.000Z", "2026-11-02T13:59:30.000Z"),
			assistant("2026-11-02T13:59:40.000Z", usage(500, 100, 305_000, 1_000)),
			wake("2026-11-02T14:30:00.000Z"),
			assistant("2026-11-02T14:30:05.000Z", usage(2_000, 300, 10_000, 90_000)),
			turn.slice(0, 40),
			JSON.stringify({
				type: "compaction",
				id: "c",
				parentId: null,
				timestamp: "2026-11-02T15:00:00.000Z",
				summary: "the work so far",
				firstKeptEntryId: "e-2026-11-02T14:30:05.000Z",
				tokensBefore: 900_000,
				usage: usage(2_000, 1_000, 3_000, 24_000),
			}),
		],
		"2026-11-04T08-00-00-000Z_1c2d.jsonl": [
			header("2026-11-04T08:00:00.000Z"),
			owner("2026-11-04T08:00:00.000Z"),
			calling(
				"2026-11-04T08:00:20.000Z",
				"cd /work/project && limen ticket done F002",
				usage(1_000, 400, 280_000, 30_000),
			),
			answered("2026-11-04T08:00:20.000Z", "2026-11-04T08:00:40.000Z"),
			owner("2026-11-05T09:00:00.000Z"),
			assistant("2026-11-05T09:00:05.000Z", usage(3_000, 500, 2_000, 70_000)),
			assistant("2026-11-05T09:10:00.000Z", usage(500, 1_000, 100_000, 0)),
		],
	});
}

/**
 * The lines of `limen stats` on the history of `lands`, from the heading to the jobs table's last row. The cost at
 * OPUS_RATES: the high workers 7.4 + 3.4 + 0.82 + 0.54936, the xhigh reviewers 1.48 + 1.3404734, the migrated worker
 * 0.48 + 0.1.
 */
const LAND_TABLE = [
	"Jobs by route and role (8 records, 2026-10-09 to 2026-11-05)",
	"  route                                          role      jobs  done  failed  run time  input  cache write  cache read  output    cost",
	"  anthropic/claude-opus-5-5 high                 worker       4     3       1    3 h 00   0.2M         0.8M         16M     86k  $12.17",
	"  anthropic/claude-opus-5-5 xhigh                reviewer     2     2       0    1 h 15    25k         0.1M        3.2M     56k   $2.82",
	"  unknown/openai-codex/gpt-6-astra:high unknown  reviewer     1     1       0    0 h 25      0            0           0       0   $0.00",
	"  unknown/openai-codex/gpt-6-astra:high unknown  worker       1     1       0    1 h 20   0.1M            0           0    5.0k   $0.58",
];
/**
 * The lines about the lands of `lands` (D-098 (4), variant A), then the lines of no question and no criteria run. The
 * cost per land: the five jobs of the three lands, 3.4 + 7.4 + 1.48 + 0.82 + 0.58, divided by 3. The one land with a
 * whole lead time ran no criteria and asked no question, so its checks and owner wait are 0.
 */
const LAND_LINES = [
	"Lands (3, 2026-10-09 to 2026-11-04), per land: jobs 2.0 · input 0.1M · cache write 0.3M · cache read 6.0M · output 33k · cost $4.56",
	"Lead time per land (median): 3 h 00",
	"  queue 0 h 10 · job runs 1 h 20 · review 0 h 45 · checks 0 h 00 · owner wait 0 h 00",
	"Questions: none",
	"Criteria runs: none",
];
/**
 * What `Not read` names of the lands of `lands`: the `ticket done` land, and the migrated land's queue and run parts,
 * its checks and its owner wait, which a migrated record does not hold.
 */
const LANDS_NOT_READ =
	"the lead time of 1 land by limen ticket done · the queue of 1 land · the job runs of 1 land · the review of 1 land · the checks of 1 land · the owner wait of 1 land";

// The coordinator's cost at OPUS_RATES: its seven turns and its compaction, at the model of the turn before it, 2.284.
test("limen stats: the lands of the records and the coordinator's sessions, with their tokens, lead time, turns and turns after a land", async (t) => {
	const p = await project(t);
	await lands(p);
	const dir = join(p.parent, "sessions");
	await coordinator(dir);
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(run.stdout.trimEnd().split("\n").at(-1), SUCCESS);
	assert.deepEqual(outputText(run).split("\n"), [
		...LAND_TABLE,
		...LAND_LINES,
		"Coordinator (2 sessions, 7 turns, 2026-11-02 to 2026-11-05): input 11k · cache write 0.2M · cache read 1.2M · output 4.0k · cost $2.28",
		"Coordinator cache read: 0.2M per turn · 0.6M per land · first turn after a land: cache write 80k median, 90k max (2 lands)",
		"Done by coordinator, by role: none",
		"Failed by kind: quota 1",
		`Not read: ${LANDS_NOT_READ} · 1 land outside the coordinator sessions' span · 1 line of the coordinator sessions`,
		"",
	]);
});

// D-098 (3): without the flag, stats reads no file outside the project and prints no coordinator line.
test("limen stats without --sessions prints the lands of the records and no coordinator line", async (t) => {
	const p = await project(t);
	await lands(p);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [
		...LAND_TABLE,
		...LAND_LINES,
		"Done by coordinator, by role: none",
		"Failed by kind: quota 1",
		`Not read: ${LANDS_NOT_READ}`,
		"",
	]);
});

/** Writes the coordinator's question `fields` as its file in `.limen/questions/` of `p`, as `limen ask` writes it. */
async function askedFile(p: TestProject, fields: Question): Promise<void> {
	const folder = join(p.root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, `${fields.id}.json`), `${JSON.stringify(fields, null, 2)}\n`);
}

/**
 * A land of the ticket F001 with a question of each kind about the project: its worker asked a decision and ended
 * `needs-decision`, answered from the sources in 30 minutes; its continuation ran the criteria for 10 minutes and
 * landed, reviewed for 30; the coordinator's request about F001 the owner answered in 30 minutes; the coordinator's
 * escalation of F002, resolved with one more round in an hour; and the coordinator's decision about no ticket, open.
 */
async function asked(p: TestProject): Promise<void> {
	const ticket = "spec/features/active/F001-demo/ticket.md";
	const first = "2026-11-02-worker-1a2b3c4d";
	await writeRecord(jobs(p, first), {
		role: "worker",
		route: HIGH,
		ticket,
		...branchOf(first),
		state: "needs-decision",
		startedAt: "2026-11-02T10:00:00.000Z",
		finishedAt: "2026-11-02T11:00:00.000Z",
		transitions: [
			{ from: null, to: "starting", at: "2026-11-02T10:00:00.000Z" },
			{ from: "starting", to: "running", at: "2026-11-02T10:00:05.000Z" },
			{ from: "running", to: "needs-decision", at: "2026-11-02T11:00:00.000Z" },
		],
		question: {
			id: "Q-001",
			kind: "decision",
			asked: "2026-11-02T10:50:00.000Z",
			question: "Export dates in UTC or in local time?",
			answer: { source: "spec/vision.md:3", quote: "dates in UTC", commit: SHA, at: "2026-11-02T11:20:00.000Z" },
		},
	});
	await writeRecord(jobs(p, "2026-11-02-worker-2b3c4d5e"), {
		role: "worker",
		route: HIGH,
		ticket,
		...branchOf(first),
		parent: first,
		...ran("done", ["2026-11-02T11:30:00.000Z", "2026-11-02T11:30:05.000Z", "2026-11-02T12:30:00.000Z"]),
		criteriaRuns: [
			{
				tip: "b".repeat(40),
				startedAt: "2026-11-02T12:30:00.000Z",
				endedAt: "2026-11-02T12:40:00.000Z",
				outcome: "passed",
				reason: null,
				results: [],
				runner: { unit: "limen-run-2b3c4d5e.scope", starts: 1, at: "2026-11-02T12:30:00.000Z" },
			},
		],
		landed: { sha: SHA, at: "2026-11-02T14:00:00.000Z" },
	});
	await writeRecord(jobs(p, "2026-11-02-reviewer-3c4d5e6f"), {
		role: "reviewer",
		route: XHIGH,
		...branchOf(first),
		...ran("done", ["2026-11-02T12:45:00.000Z", "2026-11-02T12:45:02.000Z", "2026-11-02T13:15:00.000Z"]),
	});
	const owner = { decision: "D-001", quote: "write the dates in UTC", at: "2026-11-02T13:50:00.000Z" };
	await askedFile(p, {
		id: "Q-002",
		kind: "request",
		asked: "2026-11-02T13:20:00.000Z",
		question: "Which time zone do the exports use?",
		ticket: "F001",
		need: "the time zone",
		without: "the export waits",
		answer: owner,
	});
	await askedFile(p, {
		id: "Q-003",
		kind: "escalation",
		asked: "2026-11-03T09:00:00.000Z",
		question: "F002 used all its review rounds",
		ticket: "F002",
		resolved: { by: "round", at: "2026-11-03T10:00:00.000Z" },
	});
	await askedFile(p, {
		id: "Q-004",
		kind: "decision",
		asked: "2026-11-03T11:00:00.000Z",
		question: "Keep the old export format?",
		options: ["keep it", "drop it"],
	});
}

// T-05 (6), T-40, M-06, M-08: the questions, the lead time with its six parts and the criteria runs, from the records.
test("limen stats on a project with a question of each kind prints the questions section and the lead time with its six parts", async (t) => {
	const p = await project(t);
	await asked(p);
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(lines.slice(lines.findIndex((line) => line.startsWith("Lands ("))), [
		"Lands (1, 2026-11-02 to 2026-11-02), per land: jobs 3.0 · input 0 · cache write 0 · cache read 0 · output 0 · cost $0.00",
		"Lead time per land (median): 4 h 00",
		"  queue 0 h 00 · job runs 2 h 00 · review 0 h 30 · checks 0 h 10 · owner wait 1 h 00",
		"Questions (4, 2026-11-02 to 2026-11-03)",
		"  kind        asked  from sources  by the owner  resolved  abandoned  open  median time to an answer",
		"  decision        2             1             0         0          0     1                    0 h 30",
		"  request         1             0             1         0          0     0                    0 h 30",
		"  escalation      1             0             0         1          0     0                    1 h 00",
		"Questions by cause: coordinator 2 · round limit 1 · worker 1",
		"Questions per landed ticket (1 ticket): 2.0 · decision 1.0 · request 1.0 · escalation 0.0",
		"Questions of no ticket: 1",
		"Criteria runs (1): passed 1 · median time 0 h 10",
		"Done by coordinator, by role: none",
		"Failed by kind: none",
		"",
	]);
});

/** The lines of `limen stats` on the project `p`: the lead time line and the line of its parts after it, and `Not read`. */
function leadTimeLines(p: TestProject): string[] {
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	const at = lines.findIndex((line) => line.startsWith("Lead time per land"));
	return [...(at === -1 ? [] : lines.slice(at, at + 2)), ...lines.filter((line) => line.startsWith("Not read:"))];
}

// D-098 (5) (d): `limen ticket done` marks a migrated record with the ticket's day at midnight too (src/job/landing.ts),
// so a land at that time has no lead time, migrated or not.
test("limen stats gives no lead time to a migrated record that limen ticket done marked, and names it on Not read", async (t) => {
	const p = await project(t);
	await writeRecord(jobs(p, "2026-10-09-worker-5e6f7a8b"), {
		role: "worker",
		route: OLD,
		...branchOf("2026-10-09-worker-5e6f7a8b"),
		...old("done", "2026-10-09T08:00:00.000Z", "2026-10-09T09:20:00.000Z"),
		landed: { sha: SHA, at: "2026-10-10T00:00:00.000Z" },
	});
	assert.deepEqual(leadTimeLines(p), [
		"Lead time per land (median): —",
		"  queue — · job runs — · review — · checks — · owner wait —",
		"Not read: the lead time of 1 land by limen ticket done",
	]);
});

// AC-8: a lead time part that no land's records give is `—`, and `Not read` names the lands each part leaves out.
test("limen stats prints — for each lead time part no land has, and names on Not read the lands whose part is unknown", async (t) => {
	const p = await project(t);
	const branch = branchOf("2026-10-09-worker-5e6f7a8b");
	await writeRecord(jobs(p, "2026-10-09-worker-5e6f7a8b"), {
		role: "worker",
		route: OLD,
		...branch,
		...old("done", null, "2026-10-09T09:20:00.000Z"),
		landed: { sha: SHA, at: "2026-10-09T10:00:00.000Z" },
	});
	await writeRecord(jobs(p, "2026-10-09-reviewer-6f7a8b9c"), {
		role: "reviewer",
		route: OLD,
		...branch,
		...old("done", "2026-10-09T09:30:00.000Z", "2026-10-09T09:55:00.000Z"),
	});
	assert.deepEqual(leadTimeLines(p), [
		"Lead time per land (median): —",
		"  queue — · job runs — · review — · checks — · owner wait —",
		"Not read: the run time of 1 finished job · the lead time of 1 land · the queue of 1 land · the job runs of 1 land · the review of 1 land · the checks of 1 land · the owner wait of 1 land",
	]);
});

// D-098 (2): M-03 divides the sessions' cache read by the lands whose time lies within the sessions' span.
test("limen stats leaves a land outside the coordinator sessions' span out of the cache read per land", async (t) => {
	const p = await project(t);
	for (const [id, at] of [
		["2026-11-02-worker-1a2b3c4d", "2026-11-02T14:00:00.000Z"],
		["2026-10-01-worker-2b3c4d5e", "2026-10-01T14:00:00.000Z"],
	] as const) {
		const day = at.slice(0, 10);
		await writeRecord(jobs(p, id), {
			role: "worker",
			route: HIGH,
			...branchOf(id),
			...ran("done", [`${day}T10:00:00.000Z`, `${day}T10:00:01.000Z`, `${day}T11:00:00.000Z`]),
			landed: { sha: SHA, at },
		});
	}
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [
			assistant("2026-11-02T09:00:00.000Z", usage(0, 0, 40_000, 0)),
			assistant("2026-11-02T18:00:00.000Z", usage(0, 0, 20_000, 0)),
		],
	});
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		lines.filter((line) => line.startsWith("Coordinator cache read:")),
		["Coordinator cache read: 30k per turn · 60k per land · first turn after a land: none found"],
	);
});

// D-098 (2), (5) (d): a land by `limen ticket done` holds its day at midnight UTC, not the time of its call, so it lies
// in the sessions' span by its day, as `ticket done` takes it, the local one (src/spec/lanes.ts). The sessions run
// from 09:00 to 18:00 UTC of that day, so in every time zone, from UTC-12 to UTC+14, the day lies from the local day of
// their first entry to that of their last.
test("limen stats counts a land by limen ticket done on the first day of the coordinator sessions in the cache read per land", async (t) => {
	const p = await project(t);
	const id = "2026-11-01-worker-1a2b3c4d";
	await writeRecord(jobs(p, id), {
		role: "worker",
		route: HIGH,
		...branchOf(id),
		...ran("done", ["2026-11-01T10:00:00.000Z", "2026-11-01T10:00:01.000Z", "2026-11-01T11:00:00.000Z"]),
		landed: { sha: SHA, at: "2026-11-02T00:00:00.000Z" },
	});
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [
			assistant("2026-11-02T09:00:00.000Z", usage(0, 0, 40_000, 0)),
			assistant("2026-11-02T18:00:00.000Z", usage(0, 0, 20_000, 0)),
		],
	});
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		outputText(run)
			.split("\n")
			.filter((line) => line.startsWith("Coordinator cache read:")),
		["Coordinator cache read: 30k per turn · 60k per land · first turn after a land: none found"],
	);
});

/**
 * The cache read line of `limen stats` on one coordinator session: an assistant message whose bash call runs
 * `command`, then the owner's message and the turn of the run it starts, whose cache write is 50k.
 */
async function afterCallLines(t: TestContext, command: string): Promise<string[]> {
	const p = await project(t);
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [
			calling("2026-11-02T09:00:00.000Z", command, usage(10, 20, 1_000, 30)),
			owner("2026-11-02T09:10:00.000Z"),
			assistant("2026-11-02T09:10:05.000Z", usage(10, 20, 1_000, 50_000)),
		],
	});
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	return outputText(run)
		.split("\n")
		.filter((line) => line.startsWith("Coordinator cache read:"));
}
/** The cache read line of `afterCallLines` when its call is no land. */
const NO_LAND_FOUND = "Coordinator cache read: 1.0k per turn · — per land · first turn after a land: none found";

test("limen stats finds no land in a coordinator's call of limen land --help, which lands nothing", async (t) => {
	assert.deepEqual(await afterCallLines(t, "limen land --help"), [NO_LAND_FOUND]);
});

// The parser takes `-h` as `--help` (src/parser.ts, `asksHelp`), so `limen land <id> -h` prints help and lands nothing.
test("limen stats finds no land in a coordinator's call of limen land <id> -h, which the parser takes as help", async (t) => {
	assert.deepEqual(await afterCallLines(t, "limen land 2b3c4d5e -h"), [NO_LAND_FOUND]);
});

test("limen stats with sessions but no land prints Lands: none and no cache read per land", async (t) => {
	const p = await project(t);
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [assistant("2026-11-02T09:00:00.000Z", usage(10, 20, 1_000, 30))],
	});
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [
		"Jobs by route and role (0 records)",
		"Lands: none",
		"Questions: none",
		"Criteria runs: none",
		"Coordinator (1 session, 1 turn, 2026-11-02 to 2026-11-02): input 10 · cache write 30 · cache read 1.0k · output 20 · cost $0.00",
		"Coordinator cache read: 1.0k per turn · — per land · first turn after a land: none found",
		"Done by coordinator, by role: none",
		"Failed by kind: none",
		"",
	]);
});

/** A landed worker of `id` on the route `HIGH` whose transcript holds one turn of `model` that spent `tokens`. */
async function landedWorker(
	p: TestProject,
	id: string,
	model: string,
	tokens: ReturnType<typeof usage>,
): Promise<void> {
	const times = ["2026-11-02T10:00:00.000Z", "2026-11-02T10:00:01.000Z", "2026-11-02T11:00:00.000Z"];
	await writeRecord(jobs(p, id), {
		role: "worker",
		route: HIGH,
		...branchOf(id),
		...ran("done", times),
		landed: { sha: SHA, at: "2026-11-02T12:00:00.000Z" },
	});
	await transcript(jobs(p, id), [assistant("2026-11-02T10:10:00.000Z", tokens, model)]);
}

// R-129, T-01: a price the file does not give is unknown in every sum it belongs to, never 0, and Not read says why.
test("R-129: limen stats prints unknown for each cost with a model the price file has no rates for, and names it on Not read", async (t) => {
	const p = await project(t);
	await landedWorker(p, "2026-11-02-worker-1a2b3c4d", "claude-opus-5-5", usage(100_000, 0, 0, 0));
	await landedWorker(p, "2026-11-02-worker-2b3c4d5e", "claude-opus-4-7", usage(100_000, 0, 0, 0));
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [
			assistant("2026-11-02T09:00:00.000Z", usage(100_000, 0, 0, 0)),
			assistant("2026-11-02T13:00:00.000Z", usage(100_000, 0, 0, 0), "claude-opus-4-7"),
		],
	});
	const run = limen(p, ["stats", "--sessions", dir]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[lines[2]?.endsWith("  unknown"), lines.filter((line) => /^(Lands|Coordinator|Not read)/.test(line))],
		[
			true,
			[
				"Lands (2, 2026-11-02 to 2026-11-02), per land: jobs 1.0 · input 0.1M · cache write 0 · cache read 0 · output 0 · cost unknown",
				"Coordinator (1 session, 2 turns, 2026-11-02 to 2026-11-02): input 0.2M · cache write 0 · cache read 0 · output 0 · cost unknown",
				"Coordinator cache read: 0 per turn · 0 per land · first turn after a land: none found",
				`Not read: the cost of 2 entries: no rates for claude-opus-4-7 in ${pricesOf(p)}`,
			],
		],
		lines.join("\n"),
	);
});

// R-129 Decision 5 (F1), z. 16: a job can write its transcript, so the model id it names reaches the coordinator escaped.
test("R-129: limen stats keeps Not read one line when a transcript names a model id with a newline, escaped", async (t) => {
	const p = await project(t);
	await landedWorker(p, "2026-11-02-worker-1a2b3c4d", "claude\nforged: line", usage(100_000, 0, 0, 0));
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[lines.filter((line) => line.startsWith("Not read:")), lines.some((line) => line.startsWith("forged"))],
		[[`Not read: the cost of 1 entry: no rates for claude\\nforged: line in ${pricesOf(p)}`], false],
		lines.join("\n"),
	);
});

test("R-129: limen stats without a price file prints unknown for each cost of an entry and $0.00 for none, naming the file", async (t) => {
	const p = await project(t);
	await rm(pricesOf(p));
	await landedWorker(p, "2026-11-02-worker-1a2b3c4d", "claude-opus-5-5", usage(100_000, 0, 0, 0));
	await writeRecord(jobs(p, "2026-10-03-scout-6f7a8b9c"), {
		role: "scout",
		route: OLD,
		...old("done", "2026-10-03T08:00:00.000Z", "2026-10-03T08:20:00.000Z"),
	});
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[
			lines.slice(2, 4).map((line) => line.split(/ {2,}/).at(-1)),
			lines.filter((line) => /^(Lands|Not read)/.test(line)),
		],
		[
			["unknown", "$0.00"],
			[
				"Lands (1, 2026-11-02 to 2026-11-02), per land: jobs 1.0 · input 0.1M · cache write 0 · cache read 0 · output 0 · cost unknown",
				`Not read: the cost of 1 entry: no file ${pricesOf(p)}`,
			],
		],
		lines.join("\n"),
	);
});

test("SESSIONS_NOT_FOUND: limen stats --sessions with a folder that does not exist exits 2 and names limen stats --help", async (t) => {
	const p = await project(t);
	const run = limen(p, ["stats", "--sessions", join(p.parent, "no-sessions")]);
	assert.equal(run.status, 2, run.stdout);
	assert.deepEqual(readOutcome(run), { class: "usage", code: "SESSIONS_NOT_FOUND", next: "limen stats --help" });
});

test("SESSIONS_NOT_FOUND: limen stats --sessions with a path that names a file, not a folder, refuses as for no folder", async (t) => {
	const p = await project(t);
	const file = join(p.parent, "sessions.jsonl");
	await writeFile(file, `${assistant("2026-11-02T09:00:00.000Z", usage(10, 20, 1_000, 30))}\n`);
	const run = limen(p, ["stats", "--sessions", file]);
	assert.equal(run.status, 2, run.stdout);
	assert.deepEqual(readOutcome(run), { class: "usage", code: "SESSIONS_NOT_FOUND", next: "limen stats --help" });
});

// D-057 (6): until the migration ran, a command that reads jobs refuses the project and names the migration.
test("NOT_MIGRATED: limen stats refuses a project not yet migrated with exit 4 and names limen migrate --dry-run", async (t) => {
	const p = await project(t);
	const dir = jobs(p, "2026-11-11-old-1a2b3c4d");
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, "state"), "done\n");
	const run = limen(p, ["stats"]);
	assert.equal(run.status, 4, run.stdout);
	assert.deepEqual(readOutcome(run), { class: "environment", code: "NOT_MIGRATED", next: "limen migrate --dry-run" });
});

/** The lines of `limen stats --signals` on the project `p`, with `more` words after the flag, from a run that exits 0. */
function signals(p: TestProject, more: readonly string[] = []): string[] {
	const run = limen(p, ["stats", "--signals", ...more]);
	assert.equal(run.status, 0, run.stderr);
	return outputText(run).split("\n");
}
/** The output of `limen stats --signals` when no signal reaches its minimum and the read left nothing out. */
const NO_SIGNAL = ["Signals: none at 3 or more events", ""];

/** A worker of `id` on `route` that failed with `kind` on the day its id names. */
async function failedWorker(p: TestProject, id: string, kind: FailureKind, route = HIGH): Promise<void> {
	const day = id.slice(0, 10);
	await writeRecord(jobs(p, id), {
		role: "worker",
		route,
		...ran("failed", [`${day}T10:00:00.000Z`, `${day}T10:00:05.000Z`, `${day}T10:40:00.000Z`]),
		failure: { kind, detail: "the job failed", resetAt: null },
	});
}

// D-193, R-138 Decision (1): a failure kind recurs on one route from its third job; the jobs of another route add none.
test("limen stats --signals shows a failure kind on one route from its third job there, naming the newest", async (t) => {
	const p = await project(t);
	await failedWorker(p, "2026-11-02-worker-1a2b3c4d", "timeout");
	await failedWorker(p, "2026-11-04-worker-2b3c4d5e", "timeout");
	await failedWorker(p, "2026-11-05-worker-3c4d5e6f", "timeout", XHIGH);
	const two = signals(p);
	await failedWorker(p, "2026-11-03-worker-4d5e6f7a", "timeout");
	assert.deepEqual(
		[two, signals(p)],
		[
			NO_SIGNAL,
			[
				"Signals at 3 or more events (4 records, 2026-11-02 to 2026-11-05)",
				"  failed timeout on anthropic/claude-opus-5-5 high: 3 jobs, newest 2026-11-04-worker-2b3c4d5e",
				"",
			],
		],
	);
});

/** `count` failed runs of Limen's checks at a writing job's tip, each one round of its ticket (R-069). */
function failedRuns(count: number): CriteriaRun[] {
	return Array.from({ length: count }, (_, index) => ({
		tip: String(index + 1).repeat(40),
		startedAt: "2026-11-02T11:00:00.000Z",
		endedAt: "2026-11-02T11:05:00.000Z",
		outcome: "failed" as const,
		reason: null,
		results: [],
		runner: { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-11-02T11:00:00.000Z" },
	}));
}
/** A done worker of `id` on the ticket `number`, whose `rounds` failed runs of the checks each used a round. */
async function roundsWorker(p: TestProject, id: string, number: string, rounds: number): Promise<void> {
	await writeRecord(jobs(p, id), {
		role: "worker",
		route: HIGH,
		ticket: `spec/features/active/${number}-demo/ticket.md`,
		...ran("done", ["2026-11-02T10:00:00.000Z", "2026-11-02T10:00:05.000Z", "2026-11-02T11:10:00.000Z"]),
		criteriaRuns: failedRuns(rounds),
	});
}

// R-138 Decision (2): a ticket at its round limit (3, as the project's limits file sets none) is where escalation
// starts.
test("limen stats --signals lists the tickets at their round limit once three of them reached it", async (t) => {
	const p = await project(t);
	await roundsWorker(p, "2026-11-02-worker-1a2b3c4d", "F001", 3);
	await roundsWorker(p, "2026-11-02-worker-2b3c4d5e", "F002", 4);
	await roundsWorker(p, "2026-11-02-worker-3c4d5e6f", "F003", 2);
	const two = signals(p);
	await roundsWorker(p, "2026-11-02-worker-3c4d5e6f", "F003", 3);
	assert.deepEqual(
		[two, signals(p)],
		[
			NO_SIGNAL,
			[
				"Signals at 3 or more events (3 records, 2026-11-02 to 2026-11-02)",
				"  tickets at their round limit: 3 (F001, F002, F003)",
				"",
			],
		],
	);
});

/** Writes `texts` as the delivered steers of the job folder `dir` from `first` on, as the steering hook leaves each. */
async function delivered(dir: string, texts: readonly string[], first = 1): Promise<void> {
	for (const [index, text] of texts.entries()) {
		const entry = join(dir, "steer", "delivered", String(first + index).padStart(4, "0"));
		await mkdir(entry, { recursive: true });
		await writeFile(join(entry, "owner"), "4242\n2026-11-02T10:20:00.000Z\n");
		await writeFile(join(entry, "text"), `${text}\n`);
		await writeFile(join(entry, "accepted"), "1\n");
	}
}
/** A done worker of `id` on the route HIGH, which the steers of a test are delivered to. */
async function doneWorker(p: TestProject, id: string): Promise<void> {
	await writeRecord(jobs(p, id), {
		role: "worker",
		route: HIGH,
		...ran("done", ["2026-11-02T10:00:00.000Z", "2026-11-02T10:00:05.000Z", "2026-11-02T11:00:00.000Z"]),
	});
}

// R-053, R-138 Decision (7): a delivered steer's origin is the prefix the hook wrote before its text.
test("limen stats --signals counts the delivered steers per origin from the third steer of that origin", async (t) => {
	const p = await project(t);
	const [first, second] = ["2026-11-02-worker-1a2b3c4d", "2026-11-02-worker-2b3c4d5e"];
	await doneWorker(p, first);
	await doneWorker(p, second);
	await delivered(jobs(p, first), ["Coordinator correction: fix the test first", "Coordinator correction: rerun it"]);
	await delivered(jobs(p, second), ["Limen notice: 10 minutes left"]);
	const two = signals(p);
	await delivered(jobs(p, second), ["Coordinator correction: commit now"], 2);
	assert.deepEqual(
		[two, signals(p)],
		[
			NO_SIGNAL,
			[
				"Signals at 3 or more events (2 records, 2026-11-02 to 2026-11-02)",
				"  steered by coordinator: 2 jobs, 3 steers, most 2 in 2026-11-02-worker-1a2b3c4d",
				"",
			],
		],
	);
});

/** A done worker of `id` that landed the ticket `number` at `at`, whose transcript holds one turn of `input` tokens. */
async function landedTicket(p: TestProject, id: string, number: string, at: string, input = 0): Promise<void> {
	await writeRecord(jobs(p, id), {
		role: "worker",
		route: HIGH,
		ticket: `spec/features/done/2026-11/${number}-demo/ticket.md`,
		...branchOf(id),
		...ran("done", ["2026-11-02T08:00:00.000Z", "2026-11-02T08:00:05.000Z", "2026-11-02T09:00:00.000Z"]),
		landed: { sha: SHA, at },
	});
	await transcript(jobs(p, id), [assistant("2026-11-02T08:10:00.000Z", usage(input, 0, 0, 0))]);
}
/** The coordinator's request `id`, about the ticket `number` when given, open. */
function request(id: string, number?: string): Question {
	return {
		id,
		kind: "request",
		asked: "2026-11-03T09:00:00.000Z",
		question: "Which time zone do the exports use?",
		...(number === undefined ? {} : { ticket: number }),
		need: "the time zone",
		without: "the export waits",
	};
}

// T-40, M-08: a cause recurs from its third question, and per landed ticket counts the questions of the landed tickets.
test("limen stats --signals shows a cause of questions from its third question, with its questions per landed ticket", async (t) => {
	const p = await project(t);
	await landedTicket(p, "2026-11-02-worker-1a2b3c4d", "F001", "2026-11-02T12:00:00.000Z");
	await landedTicket(p, "2026-11-02-worker-2b3c4d5e", "F002", "2026-11-02T13:00:00.000Z");
	await askedFile(p, request("Q-001", "F001"));
	await askedFile(p, request("Q-002", "F002"));
	const two = signals(p);
	await askedFile(p, request("Q-003"));
	assert.deepEqual(
		[two, signals(p)],
		[
			NO_SIGNAL,
			[
				"Signals at 3 or more events (2 records, 2026-11-02 to 2026-11-02)",
				"  questions from coordinator: 3, 1.0 per landed ticket",
				"",
			],
		],
	);
});

// R-129, R-138 Decision (3): the cost per landed ticket by ISO week, each week from its third ticket, from two weeks on.
test("limen stats --signals shows the cost per landed ticket by week once two weeks each landed three tickets", async (t) => {
	const p = await project(t);
	const week45 = ["F001", "F002", "F003"];
	for (const [index, number] of week45.entries()) {
		await landedTicket(p, `2026-11-02-worker-${index}a2b3c4d`, number, "2026-11-03T12:00:00.000Z", 100_000);
	}
	await landedTicket(p, "2026-11-02-worker-4a2b3c4d", "F004", "2026-11-10T12:00:00.000Z", 200_000);
	await landedTicket(p, "2026-11-02-worker-5a2b3c4d", "F005", "2026-11-11T12:00:00.000Z", 200_000);
	const two = signals(p);
	await landedTicket(p, "2026-11-02-worker-6a2b3c4d", "F006", "2026-11-15T12:00:00.000Z", 200_000);
	// At OPUS_RATES, 100,000 input tokens cost $0.40 and 200,000 cost $0.80; each ticket is one land of one job.
	assert.deepEqual(
		[two, signals(p)],
		[
			NO_SIGNAL,
			[
				"Signals at 3 or more events (6 records, 2026-11-02 to 2026-11-02)",
				"  cost per landed ticket by week: 2026-W45 $0.40 (3) · 2026-W46 $0.80 (3)",
				"",
			],
		],
	);
});

test("limen stats --signals on a project with no records prints the one line of no signal", async (t) => {
	const p = await project(t);
	assert.deepEqual(signals(p), NO_SIGNAL);
});

// T-10: a route is the record's text, so a signal that names a long one goes on in the next line, 4 spaces deeper.
test("T-10: limen stats --signals wraps a signal wider than 100 characters at a space", async (t) => {
	const p = await project(t);
	for (const id of ["2026-10-02-worker-1a2b3c4d", "2026-10-03-worker-2b3c4d5e", "2026-10-04-worker-3c4d5e6f"]) {
		await writeRecord(jobs(p, id), {
			role: "worker",
			route: OLD,
			...old("failed", `${id.slice(0, 10)}T08:00:00.000Z`, `${id.slice(0, 10)}T09:30:00.000Z`),
			failure: { kind: "timeout", detail: "timeout after 5400000ms", resetAt: null },
		});
	}
	assert.deepEqual(signals(p), [
		"Signals at 3 or more events (3 records, 2026-10-02 to 2026-10-04)",
		"  failed timeout on unknown/openai-codex/gpt-6-astra:high unknown: 3 jobs, newest",
		"      2026-10-04-worker-3c4d5e6f",
		"",
	]);
});

// R-138 Decision (8): --sessions keeps its meaning beside --signals and adds the coordinator's two lines.
test("limen stats --signals --sessions prints the coordinator's two lines after the signals", async (t) => {
	const p = await project(t);
	const dir = join(p.parent, "sessions");
	await sessions(dir, {
		"2026-11-02T09-00-00-000Z_0a1b.jsonl": [assistant("2026-11-02T09:00:00.000Z", usage(10, 20, 1_000, 30))],
	});
	assert.deepEqual(signals(p, ["--sessions", dir]), [
		"Signals: none at 3 or more events",
		"Coordinator (1 session, 1 turn, 2026-11-02 to 2026-11-02): input 10 · cache write 30 · cache read 1.0k · output 20 · cost $0.00",
		"Coordinator cache read: 1.0k per turn · — per land · first turn after a land: none found",
		"",
	]);
});

// T-04: the signals read the delivered steers too, and still write nothing.
test("T-04: limen stats --signals writes nothing: the project's state snapshot stays identical", async (t) => {
	const p = await project(t);
	await history(p);
	await delivered(jobs(p, "2026-11-02-worker-1a2b3c4d"), ["Coordinator correction: fix the test first"]);
	const before = snapshot(p.root);
	signals(p);
	assert.deepEqual(snapshot(p.root), before);
});

// z. 10, R-138 Decision (7): a delivered entry with no readable text, or a text of neither origin, is named, never fatal.
test("limen stats --signals names on Not read the delivered steers it cannot read, by their job, and exits 0", async (t) => {
	const p = await project(t);
	const id = "2026-11-02-worker-1a2b3c4d";
	await doneWorker(p, id);
	await delivered(jobs(p, id), ["Coordinator correction: fix the test first", "fix the test first"]);
	await rm(join(jobs(p, id), "steer", "delivered", "0001"), { recursive: true });
	await writeFile(join(jobs(p, id), "steer", "delivered", "0001"), '{"from":"coordinator","text":"fix it"}\n');
	assert.deepEqual(signals(p), ["Signals: none at 3 or more events", `Not read: 2 delivered steers of ${id}`, ""]);
});

// R-076 open point 3: a question file that does not parse is named, as a record that does not parse is.
test("limen stats --signals names on Not read a question file that does not parse, and exits 0", async (t) => {
	const p = await project(t);
	await mkdir(join(p.root, ".limen", "questions"), { recursive: true });
	await writeFile(join(p.root, ".limen", "questions", "Q-001.json"), "{");
	assert.deepEqual(signals(p), [
		"Signals: none at 3 or more events",
		"Not read: 1 question file that does not parse (.limen/questions/Q-001.json)",
		"",
	]);
});
