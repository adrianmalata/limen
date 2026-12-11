// src/picture/activity.ts: what the job activity shows of a stopped job's reason, the tickets a job works on, and the
// tree of a group whose run file does not read.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { type JobFiles, jobActivity } from "../../src/picture/activity.ts";
import { writeRecord } from "../plant.ts";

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
test("the page shows a group member with no tree of its group when the run file is a FIFO with no writer, read with no wait", async (t) => {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-activity-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	const jobs = join(root, ".limen", "jobs");
	const finished = { state: "done", finishedAt: new Date().toISOString(), group: "g1", team: "team-1" } as const;
	await writeRecord(join(jobs, MEMBER), finished);
	await mkdir(join(root, ".limen", "groups", "g1"), { recursive: true });
	execFileSync("mkfifo", [join(root, ".limen", "groups", "g1", "run.json")]);
	const script = [
		`import { activityReader } from ${JSON.stringify(ACTIVITY_MODULE)};`,
		"const snapshot = await activityReader(process.argv[1])();",
		"console.log(JSON.stringify({ jobs: snapshot.jobs.map((job) => job.id), groups: snapshot.groups }));",
	].join("\n");
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", script, jobs], {
		encoding: "utf8",
		timeout: NO_WAIT_BOUND_MS,
	});
	assert.deepEqual(
		{ failure: run.error?.message, status: run.status, page: run.stdout },
		{ failure: undefined, status: 0, page: `${JSON.stringify({ jobs: [MEMBER], groups: [] })}\n` },
	);
});
