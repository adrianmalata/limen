// src/picture/activity.ts: what the job activity says each job does, read from its folder, and the tree of its group.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { type JobRecord, type Progress, writeProgress } from "../../src/job/record.ts";
import { activityReader, type JobFiles, jobActivity } from "../../src/picture/activity.ts";
import { processIdentity } from "../../src/runtime/reap.ts";
import { writeRecord } from "../test-project.ts";

const NOW = Date.parse("2026-12-05T10:00:00.000Z");

/** A job that failed a second before `NOW` with `reason`, as its folder gives it to the page. */
const failed = (reason: string): JobFiles => ({
	id: "2026-12-05-demo-1a2b3c4d",
	state: "failed",
	spawning: false,
	owner: "gone",
	label: "demo",
	engine: "pi",
	model: "m",
	activity: "",
	lastTool: "",
	detail: "",
	stopReason: reason,
	tools: 0,
	role: "worker",
	spawnedBy: "",
	group: "",
	team: "",
	startedAt: NOW - 60_000,
	lastEventAt: NOW - 1_000,
	finishedAt: NOW - 1_000,
});

// T-10: a page line stays readable, so a long reason keeps its start.
test("the page shows the first 160 characters of a failed job's longer reason", () => {
	const reason = `pi exited 1: ${"r".repeat(200)}`;
	assert.equal(jobActivity(failed(reason), NOW)?.doing, reason.slice(0, 160));
});

// R-080 Change 5: a job's tickets are read as every reader of a ticket number reads them (src/spec/ticket-number.ts).
test("a label naming f123 links the ticket F123, and an F with two digits names no ticket", () => {
	const job = { ...failed("stopped"), label: "fix f123 and F45 for F0067", id: "2026-12-05-f124-1a2b3c4d" };
	assert.deepEqual(jobActivity(job, NOW)?.work, ["F123", "F0067", "F124"]);
});

/** The module under test, for a test that runs it in a process of its own, since a read that waits blocks its process. */
const ACTIVITY_MODULE = new URL("../../src/picture/activity.ts", import.meta.url).href;
/** Far longer than a read that does not wait takes, so a read that waits on a FIFO fails the test instead of hanging it. */
const NO_WAIT_BOUND_MS = 30_000;
/** A group's worker that finished a moment ago, which the page shows for an hour. */
const MEMBER = "2026-12-11-f012-team-1-worker-1a2b3c4d";

// R-206 review round 3 note 1, R-208 review round 1 note 3: a job can put any file at its group's run path, so the page
// reads the run through the one read of a run file (`readRun`), which waits on no pipe, and shows no tree of a run that
// does not read. The page is read in a process of its own within a bound, since a read that waited would never end.
// T-01: the tree is a side channel of the page, so the run's failure goes to the reader's sink, where it was lost.
test("the page shows a group member with no tree of its group when the run file is a FIFO with no writer, read with no wait, and names the run's failure", async (t) => {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-activity-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	const jobs = join(root, ".limen", "jobs");
	const finished = { state: "done", finishedAt: new Date().toISOString(), group: "g1", team: "team-1" } as const;
	await writeRecord(join(jobs, MEMBER), finished);
	await mkdir(join(root, ".limen", "groups", "g1"), { recursive: true });
	execFileSync("mkfifo", [join(root, ".limen", "groups", "g1", "run.json")]);
	const script = [
		`import { activityReader } from ${JSON.stringify(ACTIVITY_MODULE)};`,
		"const failures = [];",
		"const sink = { add: ({ channel, error }) => { failures.push(channel + ': ' + error.code); } };",
		"const snapshot = await activityReader(process.argv[1], sink)();",
		"console.log(JSON.stringify({ jobs: snapshot.jobs.map((job) => job.id), groups: snapshot.groups, failures }));",
	].join("\n");
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", script, jobs], {
		encoding: "utf8",
		timeout: NO_WAIT_BOUND_MS,
	});
	const page = { jobs: [MEMBER], groups: [], failures: ["the run of group g1: GROUP_RECORD"] };
	assert.deepEqual(
		{ failure: run.error?.message, status: run.status, page: run.stdout },
		{ failure: undefined, status: 0, page: `${JSON.stringify(page)}\n` },
	);
});

/**
 * The registry's bounds of a quiet job, of a quiet job that runs a check and of a finished job's stay on the page
 * (`quiet-minutes`, `check-quiet-minutes`, `finished-shown-minutes`), as the tests' names say them.
 */
const QUIET_MS = 5 * 60_000;
const CHECK_QUIET_MS = 15 * 60_000;
const FINISHED_SHOWN_MS = 60 * 60_000;
const job = (over: Partial<JobFiles>): JobFiles => ({
	id: "2026-10-08-f932-live-1a2b3c4d",
	state: "running",
	spawning: false,
	owner: "alive",
	label: "F932 follow-up for F780",
	engine: "pi",
	model: "pi-claude/claude-opus-5-5",
	activity: "tool",
	lastTool: "bash",
	detail: "npm test",
	stopReason: "",
	tools: 3,
	role: "worker",
	spawnedBy: "",
	group: "",
	team: "",
	startedAt: NOW - 60_000,
	lastEventAt: NOW - 1_000,
	finishedAt: undefined,
	...over,
});
const seen = (over: Partial<JobFiles>) => {
	const live = jobActivity(job(over), NOW);
	return live && [live.state, live.doing, live.detail];
};
const gone = Number(spawnSync(process.execPath, ["-e", "process.stdout.write(String(process.pid))"]).stdout.toString());
/** A job written by hand: its record's fields, its progress, and its content files by name. */
type HandJob = {
	readonly record: Partial<JobRecord>;
	readonly progress: Progress;
	readonly files?: Record<string, string>;
};
const folder = async (jobs: string, id: string, { record, progress, files = {} }: HandJob) => {
	const dir = join(jobs, id);
	await writeRecord(dir, record);
	await writeProgress(dir, progress);
	await mkdir(join(dir, "session"), { recursive: true });
	for (const [name, body] of Object.entries(files)) {
		await writeFile(join(dir, name), body);
	}
};
/** The identity of a process that has exited. */
const goneIdentity = { pid: gone, born: "1", bootId: null };
/** A sink that fails its test with the side failure it gets, for a reader whose every group run reads. */
const NO_SIDE_FAILURE = {
	add: ({ channel, error }: { readonly channel: string; readonly error: unknown }) => {
		throw new Error(`${channel} failed: ${String(error)}`);
	},
};

test("a running record reads by its owner and its last event, never as working when either is stale", () => {
	assert.deepEqual(seen({}), ["working", "running tests and checks", "npm test"]);
	assert.deepEqual(seen({ owner: "gone" }), ["dead", "running tests and checks", ""]);
	assert.deepEqual(seen({ owner: "none" }), ["starting", "starting", ""]);
	const stale = NOW - CHECK_QUIET_MS - 1;
	assert.deepEqual(seen({ owner: "gone", lastEventAt: stale }), ["dead", "running tests and checks", ""]);
	assert.deepEqual(seen({ activity: "wait" }), ["waiting", "waiting", ""]);
	assert.deepEqual(seen({ activity: "think" }), ["working", "thinking", ""]);
	assert.deepEqual(seen({ state: "", spawning: true }), ["starting", "starting", ""]);
	assert.equal(seen({ state: "", spawning: false }), undefined);
});

test("a job turns quiet after 5 minutes without an event, or 15 while it runs a test or check", () => {
	const state = (over: Partial<JobFiles>) => jobActivity(job(over), NOW)?.state;
	assert.equal(state({ detail: "ls -la", lastEventAt: NOW - QUIET_MS }), "working");
	assert.equal(state({ detail: "ls -la", lastEventAt: NOW - QUIET_MS - 1 }), "quiet");
	assert.equal(state({ activity: "think", lastEventAt: NOW - QUIET_MS - 1 }), "quiet");
	assert.equal(state({ detail: "npm test", lastEventAt: NOW - CHECK_QUIET_MS }), "working");
	assert.equal(state({ detail: "npm test", lastEventAt: NOW - CHECK_QUIET_MS - 1 }), "quiet");
});

test("a finished job shows its end for an hour, then leaves the page", () => {
	const finishedAt = NOW - FINISHED_SHOWN_MS;
	assert.deepEqual(seen({ state: "done", finishedAt }), ["done", "", ""]);
	const failed = { state: "failed", finishedAt, stopReason: "error: overloaded" };
	assert.deepEqual(seen(failed), ["failed", "error: overloaded", ""]);
	assert.equal(seen({ state: "stopped", finishedAt: finishedAt - 1 }), undefined);
	assert.deepEqual(jobActivity(job({}), NOW)?.work, ["F932", "F780"]);
});

test("the reader reads a job folder by its owner, its log and its session", async () => {
	const jobs = await mkdtemp(join(tmpdir(), "limen-live-"));
	const running = { state: "running", identity: await processIdentity() } as const;
	const progress = { activity: "tool", lastTool: "bash", toolCalls: 0 };
	const session = "session/2026-10-08T11-59-00Z_a.jsonl";
	await folder(jobs, "2026-10-08-f932-detached-00000001", {
		record: { ...running, route: { engine: "pi", model: null, provider: null, thinking: null } },
		progress,
		files: {
			log: "think\nbash npm test\n",
			[session]: '{"type":"session"}\n{"type":"model_change","provider":"openai-codex","modelId":"gpt-6-sol"}\n',
		},
	});
	await folder(jobs, "2026-10-08-f932-gone-00000003", { record: { ...running, identity: goneIdentity }, progress });
	const snapshot = await activityReader(jobs, NO_SIDE_FAILURE)();
	const rows = snapshot.jobs.map((live) => [live.id.slice(16, -9), live.state, live.doing, live.detail, live.model]);
	assert.deepEqual(rows.sort(), [
		["detached", "working", "running tests and checks", "npm test", "openai-codex/gpt-6-sol"],
		["gone", "dead", "running a command", "", ""],
	]);
});

test("a coordinator's workers and a group's teams nest as one tree with their states counted", async () => {
	const root = await mkdtemp(join(tmpdir(), "limen-tree-"));
	const jobs = join(root, ".limen", "jobs");
	const running = { state: "running", identity: await processIdentity(), role: "worker" } as const;
	const think = { activity: "think", lastTool: "", toolCalls: 0 };
	const handJob = (record: Partial<JobRecord>, progress = think): HandJob => ({
		record: { ...running, ...record },
		progress,
	});
	const member = (team: string, record: Partial<JobRecord> = {}, progress = think) =>
		handJob({ group: "g1", team, ...record }, progress);
	await folder(jobs, "c1", member("team-1", { role: "coordinator" }));
	// An older group worker records no spawn link: it goes under its team job.
	await folder(jobs, "w1", member("team-1", {}, { ...think, activity: "wait" }));
	// Its coordinator is not on the page, so it stays at the top.
	await folder(jobs, "w2", member("team-2", { identity: goneIdentity }));
	await folder(jobs, "boss", handJob({ role: "coordinator" }));
	await folder(jobs, "helper", handJob({ spawnedBy: "boss" }));
	await folder(jobs, "orphan", handJob({ spawnedBy: "2026-01-01-long-gone-00000000" }));
	await mkdir(join(root, ".limen", "groups", "g1"), { recursive: true });
	const deadline = Date.parse("2026-10-09T09:15:00Z");
	const roster = [
		{ id: "w1", team: "team-1", role: "worker", deadline },
		{ id: "c1", team: "team-1", role: "coordinator", deadline },
		{ id: "c2", team: "team-2", role: "coordinator", deadline },
		{ id: "w2", team: "team-2", role: "worker", deadline },
	];
	const run = {
		id: "g1",
		root,
		feature: "spec/features/active/F929-biome",
		startedAt: deadline - 3_600_000,
		teams: ["team-1", "team-2"],
		workersPerTeam: 1,
		deadline,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
	};
	await writeFile(join(root, ".limen/groups/g1/run.json"), JSON.stringify({ ...run, members: roster }));
	const snapshot = await activityReader(jobs, NO_SIDE_FAILURE)();
	const parents = { boss: null, c1: null, helper: "boss", orphan: null, w1: "c1", w2: null };
	assert.deepEqual(Object.fromEntries(snapshot.jobs.map((live) => [live.id, live.parent])), parents);
	// A group worker's label names no feature; it still works on the group's feature.
	assert.deepEqual(snapshot.jobs.find((live) => live.id === "w1")?.work, ["F929"]);
	assert.deepEqual(snapshot.groups, [
		{
			id: "g1",
			work: ["F929"],
			feature: "F929-biome",
			deadline: "2026-10-09T09:15:00.000Z",
			teams: [
				{ name: "team-1", jobs: ["c1", "w1"], count: { working: 1, waiting: 1 } },
				{ name: "team-2", jobs: ["w2"], count: { dead: 1 } },
			],
			count: { working: 1, waiting: 1, dead: 1 },
		},
	]);
});

// T-01: an expected absence is an explicit condition; a folder that could not be listed read as a job with no session.
test("the reader fails with the listing's failure when a job's session folder cannot be listed", async (t) => {
	const jobs = await mkdtemp(join(tmpdir(), "limen-live-"));
	t.after(() => rm(jobs, { recursive: true, force: true }));
	const id = "2026-10-08-f932-locked-00000004";
	const record = { state: "running", identity: await processIdentity() } as const;
	await folder(jobs, id, { record, progress: { activity: "think", lastTool: "", toolCalls: 0 } });
	// The folder is empty, so the removal after the test takes it whatever its mode.
	await chmod(join(jobs, id, "session"), 0o000);
	await assert.rejects(activityReader(jobs, NO_SIDE_FAILURE)(), { code: "EACCES" });
});

// T-01: a session file that could not be opened read as one that names no model.
test("the reader fails with the open's failure when a job's session file cannot be opened", async (t) => {
	const jobs = await mkdtemp(join(tmpdir(), "limen-live-"));
	t.after(() => rm(jobs, { recursive: true, force: true }));
	const id = "2026-10-08-f932-sealed-00000005";
	const session = "session/2026-10-08T11-59-00Z_a.jsonl";
	const record = { state: "running", identity: await processIdentity() } as const;
	const progress = { activity: "think", lastTool: "", toolCalls: 0 };
	await folder(jobs, id, { record, progress, files: { [session]: '{"type":"session"}\n' } });
	await chmod(join(jobs, id, session), 0o000);
	await assert.rejects(activityReader(jobs, NO_SIDE_FAILURE)(), { code: "EACCES" });
});
