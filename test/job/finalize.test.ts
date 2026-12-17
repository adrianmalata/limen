// src/job/finalize.ts: a job's end through its terminal transition, what it writes and reads, and its scope's end.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	closeSync,
	constants,
	existsSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
	writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { finalizeJob, type JobEnd, requestedEnd } from "../../src/job/finalize.ts";
import { type JobRecord, type Question, readRecord, type Scope, transition } from "../../src/job/record.ts";
import { hasCode } from "../../src/system-error.ts";
import { withEnvironment } from "../environment.ts";
import {
	editRecord,
	failingSystemdRun,
	fakeCgroup,
	fakeSystemd,
	git,
	repository,
	SCOPE_READINGS,
	scopeProcess,
	systemdCalls,
	until,
	writeRecord,
} from "../plant.ts";

const IDENTITY = { pid: 4242, born: "123", bootId: null } as const;
const UNIT = "limen-job-job.scope";

/**
 * A job folder `job` in the OS temporary folder `folder`, removed after the test, and the folder of the tests' cgroups:
 * the end of a job ends its scope, so the test runs with the tests' systemd (test/plant.ts), never the machine's.
 */
async function jobFolder(
	t: TestContext,
): Promise<{ readonly folder: string; readonly job: string; readonly cgroups: string }> {
	const folder = mkdtempSync(join(tmpdir(), "limen-finalize-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const systemd = await fakeSystemd(folder);
	withEnvironment(t, systemd);
	return { folder, job: join(folder, "job"), cgroups: systemd.LIMEN_CGROUP_ROOT };
}

/** The scope a wrapper records in the transition to running: its unit and cgroup, no reading yet. */
const RECORDED: Scope = {
	unit: UNIT,
	cgroup: fakeCgroup(UNIT),
	memoryPeakBytes: null,
	cpuMicroseconds: null,
	oomKills: null,
};

/** The folder of the scope's cgroup below `cgroups`, with the readings the tests' systemd-run writes. */
function cgroupWithReadings(cgroups: string): string {
	const folder = join(cgroups, RECORDED.cgroup);
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "memory.peak"), `${SCOPE_READINGS.memoryPeakBytes}\n`);
	writeFileSync(join(folder, "cpu.stat"), `usage_usec ${SCOPE_READINGS.cpuMicroseconds}\nuser_usec 0\nsystem_usec 0\n`);
	writeFileSync(join(folder, "memory.events"), "low 0\nhigh 0\nmax 0\noom 1\noom_kill 1\n");
	return folder;
}

/** The lines of the job's log that say its scope was not ended. */
function notEnded(job: string): string[] {
	return readFileSync(join(job, "log"), "utf8")
		.split("\n")
		.filter((line) => / was not ended: /.test(line));
}

// A temp of src/atomic-write.ts sits beside its target until the link; a leftover one, after a crash, stays.
test("finalizeJob counts each steer left in the inbox in its log line, but not the temp of a steer write", async (t) => {
	const { job } = await jobFolder(t);
	await writeRecord(job, { state: "running", identity: IDENTITY });
	mkdirSync(join(job, "steer", "inbox"), { recursive: true });
	writeFileSync(join(job, "steer", "inbox", "0001"), "check the logs\n");
	writeFileSync(join(job, "steer", "inbox", "0002.4242.9f3c.tmp"), "stop\n");
	await finalizeJob(job, { state: "stopped", detail: "stopped by request" });
	assert.equal((await readRecord(job))?.state, "stopped");
	assert.match(
		readFileSync(join(job, "log"), "utf8"),
		/\] stopped: stopped by request; 1 steer\(s\) never delivered\n$/,
	);
});

// A-033, R-132 Decision 5: the end prompted the Herdr pane a record named, a second wake beside the wake hook's.
test("finalizeJob prompts no Herdr pane, also of an older record that names one, and claims no Herdr receipt", async (t) => {
	const { folder, job } = await jobFolder(t);
	const calls = join(folder, "herdr-calls");
	const herdr = join(folder, "herdr");
	writeFileSync(herdr, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${calls}'\n`, { mode: 0o755 });
	withEnvironment(t, { LIMEN_HERDR: herdr });
	await writeRecord(job, {
		state: "running",
		identity: IDENTITY,
		label: "older work",
		origin: { tab: "w1:t1", pane: "w1:p1", session: null },
	});
	await finalizeJob(job, { state: "done", detail: "done: finished" });
	const prompted = existsSync(calls)
		? readFileSync(calls, "utf8")
				.split("\n")
				.filter((line) => line.startsWith("agent prompt"))
		: [];
	assert.deepEqual(
		[(await readRecord(job))?.state, prompted, existsSync(join(job, "notify", "herdr-prompt"))],
		["done", [], false],
	);
});

// A-016 (1): the kind is set by whoever detected the failure, never read back from its detail, so a detail that one of
// the migration's patterns would name otherwise keeps the kind its detector passed.
test("finalizeJob records the kind, the detail and the reset time its detector passes, whatever a pattern reads in the detail", async (t) => {
	const { folder } = await jobFolder(t);
	const passed = [
		{ kind: "launch", detail: "timeout after 5ms", resetAt: null },
		{ kind: "quota", detail: "error: You've hit your session limit", resetAt: "2026-11-24T15:00:00.000Z" },
	] as const;
	const failures = [];
	for (const [n, failure] of passed.entries()) {
		const job = join(folder, `job-${n}`);
		await writeRecord(job, { state: "running", identity: IDENTITY });
		await finalizeJob(job, { state: "failed", failure });
		failures.push((await readRecord(job))?.failure);
	}
	assert.deepEqual(failures, passed);
});

// A-044: the end parsed the "Note check" of the result into open checks; the task note is cut, so nothing reads it.
test("finalizeJob of a done job whose result holds a Note check with lines not proven records openChecks null", async (t) => {
	const { job } = await jobFolder(t);
	await writeRecord(job, { state: "running", identity: IDENTITY });
	writeFileSync(join(job, "result"), "Done.\n\n## Note check\n- Tests: not proven. No run.\n- Build: dropped.\n");
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const record = await readRecord(job);
	assert.deepEqual([record?.state, record?.openChecks], ["done", null]);
});

// The field stays in schema version 1 as history (R-042 Decision 1), so a record that holds its value still reads.
test("a version-1 record of a done job that holds openChecks reads with its lines", async (t) => {
	const { job } = await jobFolder(t);
	await writeRecord(job, { state: "done", openChecks: ["Tests: not proven. No run."] });
	const record = await readRecord(job);
	assert.deepEqual([record?.version, record?.openChecks], [1, ["Tests: not proven. No run."]]);
});

// A-036, D-072: any finisher of a queued job, such as `limen stop` or the reaper, clears `queued`, so the wait itself
// stays in `queueWait` with the time the job left the queue.
test("finalizeJob of a job still in the start queue keeps its wait in queueWait, with the time it left", async (t) => {
	const { job } = await jobFolder(t);
	const since = "2026-11-21T09:00:00.000Z";
	await writeRecord(job, { state: "running", identity: IDENTITY, queued: { since, detail: "held", ahead: 0 } });
	await finalizeJob(job, { state: "stopped", detail: "stopped by request" });
	const record = await readRecord(job);
	const wait = record?.queueWait;
	assert.deepEqual(
		{ queued: record?.queued, wait: wait && { ...wait, leftAt: Number.isFinite(Date.parse(wait.leftAt ?? "")) } },
		{ queued: null, wait: { since, diagnosedAt: null, diagnosis: null, leftAt: true } },
	);
});

// M-09, A-052: the scope's memory.peak goes with the scope, so the finisher reads it before the transition.
test("finalizeJob writes the memory peak, CPU time and OOM kills of the job's scope with its terminal state", async (t) => {
	const { job, cgroups } = await jobFolder(t);
	cgroupWithReadings(cgroups);
	await writeRecord(job, { state: "running", identity: IDENTITY, scope: RECORDED });
	await finalizeJob(job, { state: "failed", failure: { kind: "exit", detail: "worker exited with code 137" } });
	const record = await readRecord(job);
	assert.deepEqual([record?.state, record?.scope], ["failed", { ...RECORDED, ...SCOPE_READINGS, oomKills: 1 }]);
});

// A-052: an OOM kill ends a process by SIGKILL, so it shows as an engine's signal death or as a wrapper the reaper
// found gone; a limit's kind stays, since its own detector decided the end (R-034 resumes `quota` jobs).
test("finalizeJob records kind oom for a signal death or a reaped wrapper when the job's scope counted an OOM kill, and keeps quota and timeout", async (t) => {
	const { folder, cgroups } = await jobFolder(t);
	const passed = [
		{ kind: "signal", detail: "killed by SIGKILL" },
		{
			kind: "reaped",
			detail: "process group gone: wrapper 4242 is not running; scope limen-job-job.scope ended after TERM",
		},
		{ kind: "quota", detail: "error: You've hit your session limit · resets 3pm (UTC)" },
		{ kind: "timeout", detail: "timeout after 3000ms" },
	] as const;
	const kinds: (string | null | undefined)[] = [];
	for (const [n, failure] of passed.entries()) {
		// Each end ends the scope, which takes its folder with it, so each job gets the readings anew.
		cgroupWithReadings(cgroups);
		const job = join(folder, `job-${n}`);
		await writeRecord(job, { state: "running", identity: IDENTITY, scope: RECORDED });
		await finalizeJob(job, { state: "failed", failure });
		kinds.push((await readRecord(job))?.failure?.kind);
	}
	assert.deepEqual(kinds, ["oom", "oom", "quota", "timeout"]);
});

// A-016 (5), D-097 (5) (g): the third resume is the last, so its end on the limit is the one terminal record that says
// so; a resume before it stays `quota`, for the next one.
test("finalizeJob records kind quota-exhausted for a limit end of a job whose quotaAttempt is 3, and quota for attempt 2", async (t) => {
	const { folder } = await jobFolder(t);
	const failure = {
		kind: "quota",
		detail: "error: You've hit your session limit · resets 3pm (UTC)",
		resetAt: "2026-11-24T15:00:00.000Z",
	} as const;
	const failures = [];
	for (const quotaAttempt of [2, 3]) {
		const job = join(folder, `job-${quotaAttempt}`);
		await writeRecord(job, { state: "running", identity: IDENTITY, quotaAttempt });
		await finalizeJob(job, { state: "failed", failure });
		failures.push((await readRecord(job))?.failure);
	}
	assert.deepEqual(failures, [failure, { ...failure, kind: "quota-exhausted" }]);
});

test("finalizeJob writes null readings when the job's scope is already gone, and a record without a scope keeps none", async (t) => {
	const { job } = await jobFolder(t);
	await writeRecord(job, { state: "running", identity: IDENTITY, scope: RECORDED });
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const plain = join(job, "..", "plain");
	await writeRecord(plain, { state: "running", identity: IDENTITY });
	await finalizeJob(plain, { state: "done", detail: "pi exited 0" });
	const [scoped, unscoped] = [await readRecord(job), await readRecord(plain)];
	assert.deepEqual([scoped?.scope, unscoped && "scope" in unscoped], [RECORDED, false]);
});

/**
 * A descriptor of the FIFO at `path` open to write, once a reader has opened its other end. An open that does not block
 * fails with ENXIO until then, so it is tried again under `until`, bounded by the test whose `signal` it is given,
 * where an open that blocked waited for the reader with no bound (T-31 (4), R-246).
 */
async function fifoWriter(path: string, signal: AbortSignal): Promise<number> {
	const opened: { fd?: number } = {};
	const open = (): boolean => {
		try {
			opened.fd = openSync(path, constants.O_WRONLY | constants.O_NONBLOCK);
			return true;
		} catch (error) {
			if (hasCode(error, "ENXIO")) {
				return false;
			}
			throw error;
		}
	};
	await until(dirname(path), open, signal);
	return opened.fd ?? assert.fail(`${path} did not open`);
}

// T-05 (1), R-068 Decisions (8) 2: a worker's `limen ask` can record its question after the finisher, as a declared
// done stop, read the record and before its terminal transition; the question still makes the end `needs-decision`.
test("T-05: a done end of a worker whose question is recorded after the finisher's first read of the record ends needs-decision", async (t) => {
	const { job, cgroups } = await jobFolder(t);
	// The scope's memory.peak as a FIFO: the finisher reads it after its first read of the record and before its
	// transition, and the read waits until the test has written the question and then the reading.
	const peak = join(cgroupWithReadings(cgroups), "memory.peak");
	rmSync(peak);
	execFileSync("mkfifo", [peak]);
	await writeRecord(job, { state: "running", role: "worker", identity: IDENTITY, scope: RECORDED });
	const ending = finalizeJob(job, requestedEnd("the worker reported its work", "coordinator"));
	// The FIFO opens to write once a reader opened it: the finisher has read the record by then.
	const writer = await fifoWriter(peak, t.signal);
	const question = {
		id: "Q-001",
		kind: "decision",
		asked: "2026-12-04T09:00:00.000Z",
		question: "UTC or local time?",
	} as const satisfies Question;
	await transition(job, { from: ["running"], set: { question } });
	writeSync(writer, `${SCOPE_READINGS.memoryPeakBytes}\n`);
	closeSync(writer);
	const ended = await ending;
	const record = await readRecord(job);
	assert.deepEqual(
		[ended, record?.state, record?.question?.id, record?.scope?.memoryPeakBytes],
		[true, "needs-decision", "Q-001", SCOPE_READINGS.memoryPeakBytes],
	);
});

// A-029: a process the engine detached left the job's process group, so only the end of the scope reaches it.
test("finalizeJob ends the job's scope after its terminal state: every process left in the scope gets SIGKILL", async (t) => {
	const { job, cgroups } = await jobFolder(t);
	cgroupWithReadings(cgroups);
	await writeRecord(job, { state: "running", identity: IDENTITY, scope: RECORDED });
	const member = await scopeProcess(t, RECORDED.cgroup);
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	assert.deepEqual(
		[(await readRecord(job))?.state, await member.end(), systemdCalls(cgroups, "systemctl").at(-1)],
		["done", "SIGKILL", `--user kill --signal=SIGKILL ${UNIT}`],
	);
});

// A-029, R-026: any terminal transition stops the whole scope, so no step after the transition can skip its end.
test("finalizeJob ends the job's scope also when a step after the transition rejects, and the rejection goes on", async (t) => {
	const { job, cgroups } = await jobFolder(t);
	cgroupWithReadings(cgroups);
	await writeRecord(job, { state: "running", identity: IDENTITY, scope: RECORDED });
	const member = await scopeProcess(t, RECORDED.cgroup);
	const grace = () => Promise.reject(new Error("the grace failed"));
	await assert.rejects(
		finalizeJob(job, { state: "stopped", detail: "stopped by request" }, { beforeScopeEnd: grace }),
		/the grace failed/,
	);
	assert.equal(await member.end(), "SIGKILL");
});

// A launch that failed, or a stop before systemd-run ran, leaves a job with no scope: there is nothing to end.
test("finalizeJob of a job whose scope never started sends no kill and logs no failed end of its scope", async (t) => {
	const { job, cgroups } = await jobFolder(t);
	await writeRecord(job, { state: "starting" });
	const detail = "failed to launch wrapper: the job's systemd user scope did not start";
	await finalizeJob(job, { state: "failed", failure: { kind: "launch", detail } });
	const kills = systemdCalls(cgroups, "systemctl").filter((words) => words.includes(" kill "));
	assert.deepEqual([(await readRecord(job))?.state, kills, notEnded(job)], ["failed", [], []]);
});

// A-102: a launch refused before its worktree was made leaves a record that names the worktree; git run there could not
// start for want of the folder, and the commit count recorded "git is not on PATH", a fault that was not there.
test("finalizeJob of a launch refused before its worktree was made records that the worktree does not exist and counts no commit", async (t) => {
	const { folder, job } = await jobFolder(t);
	const worktree = join(folder, "never-made");
	const planned = { role: "worker", worktree, branch: "limen/never-made", base: "0".repeat(40) };
	await writeRecord(job, { state: "starting", ...planned });
	await finalizeJob(job, { state: "failed", failure: { kind: "launch", detail: "spawn failed: refused" } });
	const record = await readRecord(job);
	assert.deepEqual(
		{ commits: record?.commits, side: record?.sideFailures.map(({ channel, message }) => [channel, message]) },
		{
			commits: null,
			side: [["commit count", `the worktree ${worktree} does not exist, so no commit is counted`]],
		},
	);
});

/** The run of a group whose one member, a team's coordinator in its first round, is the job `id` of `root`. */
function groupOf(root: string, id: string, group: string): void {
	const deadline = Date.now() + 3_600_000;
	const run = {
		id: group,
		root,
		feature: "spec/features/active/F001-demo",
		lead: "lead",
		startedAt: Date.now(),
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 0,
		rounds: ["draft", "final"],
		round: 0,
		deadline,
		reserveMs: 0,
		stopped: false,
		closed: false,
		members: [{ id, team: "team-1", role: "coordinator", deadline, round: 0 }],
	};
	mkdirSync(join(root, ".limen", "groups", group), { recursive: true });
	writeFileSync(join(root, ".limen", "groups", group, "run.json"), `${JSON.stringify(run)}\n`);
}

// T-01: the next round is a side channel of the end of a team's job, so its failure is written where the job is read.
test("finalizeJob of a team's coordinator writes a line in the job's log when the group's next round cannot start", async (t) => {
	const { folder } = await jobFolder(t);
	process.env.PATH = `${await failingSystemdRun(folder)}:${process.env.PATH ?? ""}`;
	const root = join(folder, "project");
	const id = "2026-11-22-team-1a2b3c4d";
	const job = join(root, ".limen", "jobs", id);
	groupOf(root, id, "g1");
	await writeRecord(job, { state: "running", identity: IDENTITY, group: "g1", team: "team-1" });
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	assert.match(
		readFileSync(join(job, "log"), "utf8"),
		/\] the group's next round could not start: systemd-run did not run .+: it ended with exit code 1\n/,
	);
});

/**
 * A running job `name` of `role` in `folder` whose worktree is a new repository on `main`, clean at its one commit,
 * and the job folder's `start-state.json` as docs/jobs.md describes it: that commit as HEAD, no branch of its own (a
 * reviewer's), no path in `git status`. A writer's job holds the file too, which its end does not read.
 */
async function roleJob(folder: string, name: string, role: string): Promise<{ job: string; worktree: string }> {
	const worktree = join(folder, `${name}-worktree`);
	await repository(worktree);
	const job = join(folder, name);
	const base = git(worktree, "rev-parse", "HEAD");
	await writeRecord(job, { state: "running", identity: IDENTITY, role, worktree, branch: "main", base });
	writeFileSync(join(job, "start-state.json"), `${JSON.stringify({ head: base, branch: null, status: [] })}\n`);
	return { job, worktree };
}

/** The record of the job folder `job`, which the test wrote. */
async function recordOf(job: string): Promise<JobRecord> {
	const record = await readRecord(job);
	assert.ok(record, `${job} holds a record`);
	return record;
}

/** The first 12 hex digits of HEAD in `worktree`. */
const head = (worktree: string) => git(worktree, "rev-parse", "HEAD").slice(0, 12);

// A-081: the tool list is a noise guard, since bash can still write; the effect check at the end is the guarantee, and
// it holds a read-only role only, so a worker's commit is its work.
test("A-081: a reviewer's done end after a commit in its worktree ends failed, kind read-only-violation, naming HEAD's move, and a worker's done end after a commit stays done", async (t) => {
	const { folder } = await jobFolder(t);
	const reviewer = await roleJob(folder, "reviewer", "reviewer");
	const worker = await roleJob(folder, "worker", "worker");
	const before = head(reviewer.worktree);
	for (const { worktree } of [reviewer, worker]) {
		git(worktree, "commit", "-q", "--allow-empty", "-m", "a write");
	}
	await finalizeJob(reviewer.job, { state: "done", detail: "pi exited 0" });
	await finalizeJob(worker.job, { state: "done", detail: "pi exited 0" });
	const [ended, kept] = [await recordOf(reviewer.job), await recordOf(worker.job)];
	assert.deepEqual(
		{ reviewer: [ended.state, ended.failure], worker: [kept.state, kept.failure, kept.commits?.length] },
		{
			reviewer: [
				"failed",
				{ kind: "read-only-violation", detail: `HEAD moved ${before}..${head(reviewer.worktree)}`, resetAt: null },
			],
			worker: ["done", null, 1],
		},
	);
});

// R-045 Decision 12: a silent false success is critical, so an end that cannot be compared is never done.
test("a reviewer's done end with no start state, a damaged one, or a worktree git cannot read ends failed, kind read-only-violation, detail unproven", async (t) => {
	const { folder } = await jobFolder(t);
	const missing = await roleJob(folder, "missing", "reviewer");
	rmSync(join(missing.job, "start-state.json"));
	const damaged = await roleJob(folder, "damaged", "reviewer");
	writeFileSync(join(damaged.job, "start-state.json"), "{");
	// A `.git` file that names no repository stops git at once, so it never reads a repository above the worktree.
	const gone = await roleJob(folder, "gone", "reviewer");
	rmSync(join(gone.worktree, ".git"), { recursive: true, force: true });
	writeFileSync(join(gone.worktree, ".git"), "gitdir: /nonexistent\n");
	const failures = [];
	for (const { job } of [missing, damaged, gone]) {
		await finalizeJob(job, { state: "done", detail: "pi exited 0" });
		const { state, failure } = await recordOf(job);
		failures.push([state, failure?.kind, failure?.detail.split(": ").slice(0, 2).join(": ")]);
	}
	assert.deepEqual(failures, [
		["failed", "read-only-violation", `unproven: ${join(missing.job, "start-state.json")} is missing`],
		["failed", "read-only-violation", `unproven: ${join(damaged.job, "start-state.json")}`],
		["failed", "read-only-violation", `unproven: the worktree ${gone.worktree} cannot be read`],
	]);
});

// Fact 4 of R-045: a stop that declares the job done ends it through the same end as the engine's (R-186).
test("a declared done stop of a reviewer that committed ends failed, kind read-only-violation", async (t) => {
	const { folder } = await jobFolder(t);
	const { job, worktree } = await roleJob(folder, "reviewer", "reviewer");
	const before = head(worktree);
	git(worktree, "commit", "-q", "--allow-empty", "-m", "a write");
	await finalizeJob(job, requestedEnd("reviewed", "coordinator"));
	const { state, failure } = await recordOf(job);
	assert.deepEqual(
		[state, failure?.kind, failure?.detail],
		["failed", "read-only-violation", `HEAD moved ${before}..${head(worktree)}`],
	);
});

// D-243 (11): the stop request carries the declared done as data, so a reason's text changes no state; before R-186 a
// reason that started with `done:` ended the job done.
test("the end of a stop request comes from the record's doneBy, so a reason that starts with done: and no doneBy ends stopped", async (t) => {
	const { job } = await jobFolder(t);
	await writeRecord(job, { state: "running", identity: IDENTITY, stopRequested: "done: the work is complete" });
	const request = await recordOf(job);
	await finalizeJob(job, requestedEnd(request.stopRequested ?? "", request.doneBy));
	const ended = await recordOf(job);
	const log = readFileSync(join(job, "log"), "utf8");
	assert.deepEqual(
		[ended.state, "doneBy" in ended, log.endsWith("] stopped: done: the work is complete\n")],
		["stopped", false, true],
		log,
	);
});

// A-016 (1): one cause per job, so a failed end keeps its kind and a stopped end its state; the log keeps the write.
test("a reviewer's failed end keeps its kind and a stopped end its state, and each logs read-only: with the difference", async (t) => {
	const { folder } = await jobFolder(t);
	const failed = await roleJob(folder, "failed", "reviewer");
	const stopped = await roleJob(folder, "stopped", "reviewer");
	for (const { worktree } of [failed, stopped]) {
		writeFileSync(join(worktree, "notes.txt"), "a write through bash\n");
	}
	await finalizeJob(failed.job, { state: "failed", failure: { kind: "timeout", detail: "timeout after 3000ms" } });
	await finalizeJob(stopped.job, { state: "stopped", detail: "stopped by request" });
	const ends = [];
	for (const { job } of [failed, stopped]) {
		const { state, failure } = await recordOf(job);
		const logged = readFileSync(join(job, "log"), "utf8").includes("] read-only: 1 path changed: notes.txt\n");
		ends.push([state, failure?.kind ?? null, logged]);
	}
	assert.deepEqual(ends, [
		["failed", "timeout", true],
		["stopped", null, true],
	]);
});

/** The judgments a review asks, as its spawn records them (R-064 Decisions 1–3): a ticket's, then the fixed one. */
const ASKED: NonNullable<JobRecord["criteria"]> = [
	{ id: "AC-1", kind: "check", text: "npm test" },
	{ id: "AC-2", kind: "judgment", text: "It holds." },
	{ id: "AC-tests", kind: "judgment", text: "No existing test was removed or weakened unless the ticket requires it." },
];

/**
 * A running reviewer `name` in `folder` as `roleJob` makes it, its candidate the worktree's HEAD and its criteria
 * `ASKED`, with `result` as the result its `finish` wrote when given.
 */
async function reviewerJob(folder: string, name: string, result?: (candidate: string) => string): Promise<string> {
	const { job } = await roleJob(folder, name, "reviewer");
	await editRecord(job, (record) => ({ candidate: record.base, criteria: ASKED }));
	const candidate = (await recordOf(job)).candidate ?? "";
	if (result) {
		writeFileSync(join(job, "result"), result(candidate));
	}
	return job;
}

/** A reply that passes the candidate `candidate`, every asked judgment met. */
const passing = (candidate: string) =>
	`PASS ${candidate.slice(0, 12)}\nAC-2: met: src/a.ts:3\nAC-tests: met: no test changed\n`;

// R-064 Decision 6, AC-6: a reader that sees done sees the review, since the terminal claim holds the record it writes.
test("a reviewer's done end writes its review in the terminal record itself, which the terminal claim holds", async (t) => {
	const { folder } = await jobFolder(t);
	const job = await reviewerJob(folder, "reviewer", passing);
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const record = await recordOf(job);
	const claim = JSON.parse(readFileSync(join(job, "terminal"), "utf8"));
	assert.deepEqual(
		[record.state, record.review?.verdict, record.review?.answers.map(({ id }) => id), claim.review],
		["done", "PASS", ["AC-2", "AC-tests"], record.review],
	);
});

// R-064 Decision 6: only a done end is read; a failed or stopped reviewer, and a worker, record no review.
test("a reviewer that ends failed or stopped and a worker that ends done record no review", async (t) => {
	const { folder } = await jobFolder(t);
	const failed = await reviewerJob(folder, "failed", passing);
	const stopped = await reviewerJob(folder, "stopped", passing);
	const worker = await roleJob(folder, "worker", "worker");
	writeFileSync(join(worker.job, "result"), passing(git(worker.worktree, "rev-parse", "HEAD")));
	await finalizeJob(failed, { state: "failed", failure: { kind: "timeout", detail: "timeout after 3000ms" } });
	await finalizeJob(stopped, { state: "stopped", detail: "stopped by request" });
	await finalizeJob(worker.job, { state: "done", detail: "pi exited 0" });
	const ends = [];
	for (const job of [failed, stopped, worker.job]) {
		const record = await recordOf(job);
		ends.push([record.state, "review" in record]);
	}
	assert.deepEqual(ends, [
		["failed", false],
		["stopped", false],
		["done", false],
	]);
});

/** A `met` of AC-2 carried over from the ticket's previous review, as the review's creation records it (R-177). */
const CARRIED = { id: "AC-2", job: "2026-12-06-review-0c0ffee0", sha: "0123456789abcdef0123456789abcdef01234567" };
/** The answer a reviewer's done end gives the carried AC-2: met, with the job and the sha it was carried from. */
const CARRIED_ANSWER = {
	id: "AC-2",
	answer: "met",
	evidence: `carried from job ${CARRIED.job} at ${CARRIED.sha}; no path of its scope changed since`,
} as const;

/**
 * A running reviewer `name` in `folder` as `reviewerJob` makes it, its AC-2 scoped to `src/` and carried over, with
 * `result` as the result its `finish` wrote.
 */
async function carryingReviewer(folder: string, name: string, result: (candidate: string) => string): Promise<string> {
	const job = await reviewerJob(folder, name, result);
	const criteria = ASKED.map((one) =>
		one.kind === "judgment" && one.id === "AC-2" ? { ...one, paths: ["src/"] } : one,
	);
	await editRecord(job, () => ({ criteria, carried: [CARRIED] }));
	return job;
}

// T-06, R-177 Change 4: every Judgment ID has an answer for the candidate in the one place, a carried one as met.
test("a reviewer's done end puts each carried ID into its review's answers as met, its evidence naming the job and the sha, after its own answers", async (t) => {
	const { folder } = await jobFolder(t);
	const job = await carryingReviewer(
		folder,
		"reviewer",
		(candidate) => `PASS ${candidate.slice(0, 12)}\nAC-tests: met: no test changed\n`,
	);
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const { review } = await recordOf(job);
	assert.deepEqual(
		[review?.verdict, review?.answers],
		["PASS", [{ id: "AC-tests", answer: "met", evidence: "no test changed" }, CARRIED_ANSWER]],
	);
});

// R-177 Decision 4, R-064 Decision 4: the carried ID is not asked, so the reviewer's own line for it is an answer to an
// ID not asked, read as free text.
test("a reviewer's own answer to a carried ID is ignored, so a PASS that answers it not met is the verdict PASS with the carried met", async (t) => {
	const { folder } = await jobFolder(t);
	const job = await carryingReviewer(
		folder,
		"reviewer",
		(candidate) => `PASS ${candidate.slice(0, 12)}\nAC-2: not met: src/a.ts:3\nAC-tests: met: no test changed\n`,
	);
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const { review } = await recordOf(job);
	assert.deepEqual([review?.verdict, review?.answers.filter(({ id }) => id === "AC-2")], ["PASS", [CARRIED_ANSWER]]);
});

// R-064 Decision 5, unchanged: the rules of a verdict hold for the IDs the review asks.
test("a reviewer that carries an ID and leaves an asked ID unanswered in a PASS gets no verdict, with the carried met among its answers", async (t) => {
	const { folder } = await jobFolder(t);
	const job = await carryingReviewer(folder, "reviewer", (candidate) => `PASS ${candidate.slice(0, 12)}\n`);
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const { review } = await recordOf(job);
	assert.deepEqual(
		[review?.verdict, review?.reason, review?.answers],
		[null, "PASS with AC-tests unanswered", [CARRIED_ANSWER]],
	);
});

/** A ticket's criteria as a job's record holds them (R-063): one Check and one Judgment. */
const TICKET_CRITERIA = {
	ticket: "spec/features/active/F001-demo/ticket.md",
	criteria: [
		{ id: "AC-1", kind: "check", text: "npm test" },
		{ id: "AC-2", kind: "judgment", text: "It holds." },
	],
	criteriaCommit: "0123456789abcdef0123456789abcdef01234567",
} as const satisfies Partial<JobRecord>;

// R-159 Decisions 2 and 3: the run is due in the same write as done, so no reader sees the end without it, and its
// runner starts outside the job's scope before the scope ends; a runner that cannot start leaves the run pending,
// which the seat sweep starts again (Decision 9), and the failure goes to the job's log.
test("a worker's done end on a ticket writes a pending run at its branch's tip in the terminal record and starts its runner in a scope of its own", async (t) => {
	const { folder } = await jobFolder(t);
	process.env.PATH = `${await failingSystemdRun(folder)}:${process.env.PATH ?? ""}`;
	const root = join(folder, "project");
	await repository(root);
	const tip = git(root, "rev-parse", "HEAD");
	const job = join(root, ".limen", "jobs", "2026-12-05-worker-1a2b3c4d");
	const fields = { identity: IDENTITY, role: "worker", branch: "main", worktree: root, base: tip };
	await writeRecord(job, { state: "running", ...fields, ...TICKET_CRITERIA });
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const record = await recordOf(job);
	const claim = JSON.parse(readFileSync(join(job, "terminal"), "utf8"));
	const { unit = "", at = "" } = record.criteriaRuns?.[0]?.runner ?? {};
	assert.deepEqual(
		[record.state, record.criteriaRuns, claim.criteriaRuns],
		[
			"done",
			[
				{
					tip,
					startedAt: null,
					endedAt: null,
					outcome: "pending",
					reason: null,
					results: [],
					runner: { unit, starts: 1, at },
				},
			],
			record.criteriaRuns,
		],
	);
	assert.match(unit, /^limen-run-[0-9a-f]{8}\.scope$/);
	assert.ok(Date.parse(at) <= Date.parse(record.finishedAt ?? ""), `${at} is no later than the end`);
	assert.match(
		readFileSync(join(job, "log"), "utf8"),
		new RegExp(`\\] the criteria run could not start: systemd-run did not run .+ in the user scope ${unit}: `),
	);
});

// R-159 Decision 2: only a writing role's done end on a ticket is due, since a read-only role changes no tip and a job
// with no ticket has no criteria (R-063 Decision 5); a failed or stopped end has no tip to judge.
test("a reviewer's done end, a worker's done end with no ticket, and a worker's failed or stopped end on a ticket write no run", async (t) => {
	const { folder } = await jobFolder(t);
	const reviewer = await reviewerJob(folder, "reviewer", passing);
	await editRecord(reviewer, () => ({ ticket: TICKET_CRITERIA.ticket }));
	const plain = await roleJob(folder, "plain", "worker");
	const failed = await roleJob(folder, "failed", "worker");
	const stopped = await roleJob(folder, "stopped", "worker");
	for (const { job } of [failed, stopped]) {
		await editRecord(job, () => TICKET_CRITERIA);
	}
	await finalizeJob(reviewer, { state: "done", detail: "pi exited 0" });
	await finalizeJob(plain.job, { state: "done", detail: "pi exited 0" });
	await finalizeJob(failed.job, { state: "failed", failure: { kind: "timeout", detail: "timeout after 3000ms" } });
	await finalizeJob(stopped.job, { state: "stopped", detail: "stopped by request" });
	const ends = [];
	for (const job of [reviewer, plain.job, failed.job, stopped.job]) {
		const record = await recordOf(job);
		ends.push([record.state, "criteriaRuns" in record]);
	}
	assert.deepEqual(ends, [
		["done", false],
		["done", false],
		["failed", false],
		["stopped", false],
	]);
});

/** A running worker of `TICKET_CRITERIA` in the project `root`, its folder `<root>/.limen/jobs/<id>`, with `fields`. */
async function runningTicketWorker(root: string, id: string, fields: Partial<JobRecord>): Promise<string> {
	const job = join(root, ".limen", "jobs", id);
	const base = git(root, "rev-parse", "HEAD");
	const worker = { identity: IDENTITY, role: "worker", branch: "main", worktree: root, base };
	await writeRecord(job, { state: "running", ...worker, ...TICKET_CRITERIA, ...fields });
	return job;
}

/** The side failures of the job `job` that its criteria run wrote, by their messages. */
async function runFailures(job: string): Promise<string[]> {
	const record = await recordOf(job);
	return record.sideFailures.filter((failure) => failure.channel === "criteria run").map(({ message }) => message);
}

// R-159 Decision 2, review round 1 note 5: a run is due only at a done end, so no other end reads the job's tip or
// writes a failure of a run that is never due; the done end beside them shows that the branch's tip cannot be read.
test("only a done end of a worker on a ticket reads its tip: a failed or stopped end whose branch git cannot read writes no side failure of a criteria run", async (t) => {
	const { folder } = await jobFolder(t);
	const root = join(folder, "project");
	await repository(root);
	const gone = { branch: "limen/gone" };
	const ends: [string, JobEnd][] = [
		["2026-12-05-worker-0000d0e1", { state: "done", detail: "pi exited 0" }],
		["2026-12-05-worker-0000fa11", { state: "failed", failure: { kind: "timeout", detail: "timeout after 3000ms" } }],
		["2026-12-05-worker-00005709", { state: "stopped", detail: "stopped by request" }],
	];
	const written = [];
	for (const [id, end] of ends) {
		const job = await runningTicketWorker(root, id, gone);
		await finalizeJob(job, end);
		written.push([(await recordOf(job)).state, (await runFailures(job)).length]);
	}
	assert.deepEqual(written, [
		["done", 1],
		["failed", 0],
		["stopped", 0],
	]);
});

// R-159 Decision 2, review round 1 note 7: the parent's record is read only to copy a final run at the same tip, so a
// parent record that cannot be read costs the copy, not the run: it is made anew, and a side failure names the parent.
test("a worker's done end on a ticket whose parent's record cannot be read writes a pending run of its own and names the parent in a side failure", async (t) => {
	const { folder } = await jobFolder(t);
	process.env.PATH = `${await failingSystemdRun(folder)}:${process.env.PATH ?? ""}`;
	const root = join(folder, "project");
	await repository(root);
	const parent = "2026-12-05-worker-0badf00d";
	mkdirSync(join(root, ".limen", "jobs", parent), { recursive: true });
	writeFileSync(join(root, ".limen", "jobs", parent, "record.json"), "{ damaged\n");
	const job = await runningTicketWorker(root, "2026-12-05-worker-1a2b3c4d", { parent });
	await finalizeJob(job, { state: "done", detail: "pi exited 0" });
	const runs = (await recordOf(job)).criteriaRuns ?? [];
	const failures = await runFailures(job);
	assert.deepEqual(
		{
			runs: runs.map((run) => [run.tip, run.outcome, run.results.length, "copiedFrom" in run]),
			failures: failures.map((text) => text.startsWith(`the record of the parent job ${parent} could not be read, `)),
		},
		{ runs: [[git(root, "rev-parse", "HEAD"), "pending", 0, false]], failures: [true] },
		JSON.stringify(failures),
	);
});

// R-064 Decision 12 (5): the result is the job's file, read by the one rule and to a bound; each miss is no verdict.
test("a reviewer's done end with no result, a result that is a symbolic link or one over 64 KiB ends done with no verdict and its reason", async (t) => {
	const { folder } = await jobFolder(t);
	const missing = await reviewerJob(folder, "missing");
	const linked = await reviewerJob(folder, "linked");
	writeFileSync(join(folder, "elsewhere"), passing((await recordOf(linked)).candidate ?? ""));
	symlinkSync(join(folder, "elsewhere"), join(linked, "result"));
	const large = await reviewerJob(folder, "large", (candidate) => `${passing(candidate)}${"x".repeat(65_536)}\n`);
	const ends = [];
	for (const job of [missing, linked, large]) {
		await finalizeJob(job, { state: "done", detail: "pi exited 0" });
		const { state, review } = await recordOf(job);
		ends.push([state, review?.verdict, review?.reason]);
	}
	assert.deepEqual(ends, [
		["done", null, "no result"],
		[
			"done",
			null,
			`the result is not readable: ${join(linked, "result")}: expected a regular file with one name, got "a symbolic link"`,
		],
		["done", null, "the result holds 65,608 bytes, more than the 65,536 Limen reads for a verdict"],
	]);
});
