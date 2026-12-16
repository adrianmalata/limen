// `limen stop` (src/job/stopping.ts) on a job named approximately, on a word that names no job, two jobs or another
// team's job, on a running job with no pid, on a job whose wrapper moves it from starting to running while the stop
// runs, on a job that waits in the start queue, the stop request it records in a running job, the end it prints, which
// is the record's (A-081), and `--done`, by which the registered coordinator alone declares the job done as data in its
// record, which a later plain stop removes, while a reason's `done:` prefix declares nothing (A-032, R-186).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before, describe, type TestContext } from "node:test";
import { isTerminal } from "../../src/job/job.ts";
import { readRecord } from "../../src/job/record.ts";
import { stopJob } from "../../src/job/stopping.ts";
import { completionWake } from "../../src/job/wake-text.ts";
import { platform } from "../../src/platform/platform.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	fakeCgroup,
	fakeSystemd,
	git,
	jobDir,
	jobFile,
	jobRecord,
	jobState,
	limen,
	lockReleased,
	type Plant,
	plant,
	registerThisProcess,
	repository,
	spawnJob,
	until,
	waitJob,
	writeRecord,
	writeStartReading,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

const ID = "2026-11-21-stop-1a2b3c4d";

/**
 * A folder for a project in the OS temporary folder, removed after the test. A stop that ends a job ends its systemd
 * user scope, so the test runs with the tests' systemd (test/plant.ts), never the machine's.
 */
async function project(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-stop-"));
	const systemd = await mkdtemp(join(tmpdir(), "limen-stop-systemd-"));
	t.after(() => Promise.all([root, systemd].map((folder) => rm(folder, { recursive: true, force: true }))));
	withEnvironment(t, await fakeSystemd(systemd));
	return root;
}

// The stop read `starting`, wrote its first line, and the wrapper won the race to running before the stop's terminal
// transition: the seam `requested` (D-029) runs in that window, so the stop must find the job running and signal it.
test("a stop that read a starting job, whose wrapper then won the race to running, signals the wrapper as for a running job", async (t) => {
	const root = await project(t);
	await repository(root);
	const job = join(root, ".limen", "jobs", ID);
	await writeRecord(job, { state: "starting", label: "demo", spawnerPid: process.pid });
	// The wrapper stands in as a sleeping child in its own process group, which the stop signals.
	const wrapper = spawn(process.execPath, ["-e", "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0)"], {
		detached: true,
		stdio: "ignore",
	});
	t.after(() => wrapper.kill("SIGKILL"));
	const exited = once(wrapper, "exit");
	const info = await platform.processInfo(wrapper.pid ?? 0);
	assert.ok(info.kind === "present", "the wrapper is present");
	await stopJob(ID, "", root, {
		requested: () =>
			writeRecord(job, {
				state: "running",
				label: "demo",
				identity: { pid: info.process.pid, born: info.process.born, bootId: platform.bootId() ?? null },
				startedAt: new Date().toISOString(),
			}),
	});
	let timer: NodeJS.Timeout | undefined;
	const signal = await Promise.race([
		exited.then(([, code]) => String(code)),
		new Promise<string>((resolve) => {
			timer = setTimeout(() => resolve("still running"), 3_000);
		}),
	]);
	clearTimeout(timer);
	assert.deepEqual([signal, (await readRecord(job))?.state], ["SIGTERM", "stopped"]);
});

/** The terminal lines of the job's log: one per job, from the finisher that won (A-019). */
function terminalLines(p: Plant, id: string): string[] {
	return jobFile(p, id, "log").match(/\] (?:done|failed|stopped): .*/g) ?? [];
}

/** A running job of a fresh plant whose engine waits at its first `block`, and the plant, removed after the test. */
async function blockedJob(t: TestContext): Promise<{ readonly p: Plant; readonly id: string }> {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
	return { p, id };
}

// A-052: the wrapper tells a stop from any other TERM only by the request in the record; before, only a queued job's
// stop wrote it, and a running job's request was a log line alone.
test("limen stop of a running job records its reason as the job's stop request and ends the job stopped with it", async (t) => {
	const { p, id } = await blockedJob(t);
	const run = limen(p, ["stop", id, "the ticket changed"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(waitJob(p, id), "stopped");
	assert.deepEqual(
		[jobRecord(p, id)?.stopRequested, jobRecord(p, id)?.failure, terminalLines(p, id)],
		["the ticket changed", null, ["] stopped: the ticket changed"]],
	);
});

// A-019: a stop of a job that waits in the start queue and the job's waiting wrapper may both finish the job, and the
// first finisher wins, so the job's log holds one terminal line.
test("limen stop of a job that waits in the start queue ends it stopped with its reason, in one terminal line", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const id = spawnJob(p, "say never");
	const run = limen(p, ["stop", id, "not needed"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(waitJob(p, id), "stopped");
	assert.deepEqual([outputText(run), terminalLines(p, id)], [`stopped ${id}: not needed\n`, ["] stopped: not needed"]]);
});

// A-019: the first finisher wins, so the wrapper that ends the job first must end it as the stop asked, read from the
// record's `doneBy` (R-186, D-243 (11)); before, its own detail replaced the stop's reason. The seam `signalled`
// (D-029) holds the stop after its TERM until the wrapper has ended the job. This process declares the done, so it is
// the registered coordinator (R-186 Decision (4)).
test("a declared done stop of a running job whose wrapper ends the job first ends it done, with the stop's reason", async (t) => {
	const { p, id } = await blockedJob(t);
	await registerThisProcess(p.root);
	// The stop runs in this process, so it gets the plant's environment: its systemd, its seat folder and no Herdr.
	withEnvironment(t, {
		PATH: p.env.PATH ?? "",
		LIMEN_HOME: p.env.LIMEN_HOME ?? "",
		LIMEN_HERDR: "0",
		LIMEN_HUNK: "0",
		LIMEN_CGROUP_ROOT: p.env.LIMEN_CGROUP_ROOT ?? "",
	});
	const ended = () => until(jobDir(p, id), () => isTerminal(jobState(p, id)), t.signal);
	const line = await stopJob(id, "accepted", p.root, { signalled: ended }, null, "coordinator");
	assert.equal(waitJob(p, id), "done");
	assert.deepEqual(
		[line, jobRecord(p, id)?.stopRequested, jobRecord(p, id)?.doneBy, terminalLines(p, id)],
		[`${id} is already done`, "accepted", "coordinator", ["] done: accepted"]],
	);
});

// R-186 Decision (5), review round 1 F1: the newest stop request decides who declared the job done, so a plain stop that
// replaces a `--done` request before the end removes its `doneBy`, and a reason that any caller may give never ends the
// job done nor reaches a wake as the coordinator's. The end gate LIMEN_END_GATE (D-029) holds the wrapper after the
// first stop's TERM; the plain stop runs in that stop's seam `signalled` and opens the gate in its own, once its request
// is written, then waits for the wrapper's end, so the wrapper ends the job by the order of events.
test("a plain stop that replaces a declared done before the end removes doneBy, so the wrapper ends the job stopped with its reason", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const gate = join(p.parent, "end-gate");
	const id = spawnJob(p, "block", [], { env: { LIMEN_END_GATE: gate } });
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
	await registerThisProcess(p.root);
	// Both stops and the wake run in this process, so they get the plant's environment: its systemd, its seat folder, no
	// Herdr, and its published copy, whose limits the wake's round line reads.
	withEnvironment(t, {
		PATH: p.env.PATH ?? "",
		LIMEN_HOME: p.env.LIMEN_HOME ?? "",
		LIMEN_HERDR: "0",
		LIMEN_HUNK: "0",
		LIMEN_CGROUP_ROOT: p.env.LIMEN_CGROUP_ROOT ?? "",
		LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "",
	});
	const ended = async () => {
		writeFileSync(gate, "");
		await until(jobDir(p, id), () => isTerminal(jobState(p, id)), t.signal);
	};
	let plain = "";
	const replace = async () => {
		plain = await stopJob(id, "not needed", p.root, { signalled: ended });
	};
	const declared = await stopJob(id, "accepted", p.root, { signalled: replace }, null, "coordinator");
	const state = waitJob(p, id);
	const record = jobRecord(p, id);
	assert.deepEqual(
		{
			lines: [declared, plain],
			end: [state, record?.stopRequested, record?.doneBy, terminalLines(p, id)],
			wake: completionWake(jobDir(p, id)).includes("Done by:"),
		},
		{
			lines: [`${id} is already stopped`, `${id} is already stopped`],
			end: ["stopped", "not needed", undefined, ["] stopped: not needed"]],
			wake: false,
		},
	);
});

// R-045 Decision 17 F1, T-16: the stop's line is what its caller reads of the end, and the stop marks the caller as
// told, so it names the end the record holds: a read-only role's declared done after a write ends `failed` (A-081).
// Each wrapper waits at the end gate LIMEN_END_GATE (D-029), whose file never appears, once its engine ended, so the
// stop's own transition ends the job, by the order of events. Each stop descends from this process, the registered
// coordinator (R-186 Decision (4)).
test("a stop --done of a review job whose script committed prints the failed end its record holds, while a worker's prints done", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	const held = { env: { LIMEN_END_GATE: join(p.parent, "end-gate") } };
	const worker = spawnJob(p, "commit\nblock", [], held);
	const candidate = spawnJob(p, "commit");
	assert.equal(waitJob(p, candidate), "done");
	const branch = jobRecord(p, candidate)?.branch ?? "";
	const tip = git(p.root, "rev-parse", branch).slice(0, 12);
	const review = spawnJob(p, "commit\nblock", ["--review", "--branch", branch], held);
	for (const id of [worker, review]) {
		await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
	}
	const stop = (id: string) => limen(p, ["stop", id, "--done", "accepted"], { env: { LIMEN_STOP_GRACE_MS: "200" } });
	const [workerStop, reviewStop] = [stop(worker), stop(review)];
	const head = git(jobRecord(p, review)?.worktree ?? "", "rev-parse", "HEAD").slice(0, 12);
	assert.deepEqual(
		{
			worker: [workerStop.status, outputText(workerStop), jobState(p, worker)],
			review: [reviewStop.status, outputText(reviewStop), jobRecord(p, review)?.failure?.kind],
		},
		{
			worker: [0, `done ${worker}: accepted\n`, "done"],
			review: [0, `failed ${review}: read-only-violation: HEAD moved ${tip}..${head}\n`, "read-only-violation"],
		},
	);
});

// A-032: a declared done is the coordinator's, recorded as data beside the stop's reason, and it ends the job as an
// engine's done does, so Limen runs the criteria at its tip (R-159), and land reads it the same way (R-071). The stop
// descends from this process, the registered coordinator (R-186 Decision (4)).
test("stop --done of a running worker ends it done with doneBy coordinator and its reason, and runs its criteria at its tip", async (t) => {
	const { p, id } = await blockedJob(t);
	await registerThisProcess(p.root);
	const run = limen(p, ["stop", id, "--done", "the work is complete"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(waitJob(p, id), "done");
	const record = jobRecord(p, id);
	const tip = git(p.root, "rev-parse", record?.branch ?? "");
	// The record, not the stop's line: the line says `already done` when the wrapper won the end (A-019).
	assert.deepEqual(
		{
			fields: [record?.doneBy, record?.stopRequested, terminalLines(p, id)],
			runs: record?.criteriaRuns?.map((each) => [each.tip, each.outcome, each.runner?.starts]),
		},
		{
			fields: ["coordinator", "the work is complete", ["] done: the work is complete"]],
			runs: [[tip, "passed", 1]],
		},
	);
	await lockReleased(p, id, t.signal);
});

test("DONE_NO_REASON: stop --done with no reason or a blank one exits 2, names limen stop --help and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await registerThisProcess(p.root);
	await writeRecord(jobDir(p, ID), { state: "starting", label: "demo", spawnerPid: process.pid });
	const before = snapshot(p.root);
	const runs = [limen(p, ["stop", ID, "--done"]), limen(p, ["stop", ID, "--done", "   "])];
	const refusal = { class: "usage", code: "DONE_NO_REASON", next: "limen stop --help" };
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run)]), snapshot(p.root)],
		[
			[
				[2, refusal],
				[2, refusal],
			],
			before,
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

// D-243 (10): a prefix of the reason's text changes no state, and a coordinator used to it gets the one form that
// declares the job done in `next`, with the call's job and the rest of its reason (D-046 (1)).
test("DONE_PREFIX: stop with a reason that starts with done: exits 2, writes nothing and names stop --done with the rest of the reason", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await writeRecord(jobDir(p, ID), { state: "starting", label: "demo", spawnerPid: process.pid });
	const before = snapshot(p.root);
	const run = limen(p, ["stop", "1a2b3c4d", "done: the work is complete"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[2, { class: "usage", code: "DONE_PREFIX", next: "limen stop 1a2b3c4d 'the work is complete' --done" }, before],
		run.stderr,
	);
});

// R-186 Decision (4), A-008: `doneBy: "coordinator"` and the reason a wake carries are the coordinator's only when the
// coordinator wrote them, so a job's own `limen stop --done`, which its scope proves, declares nothing.
test("NOT_COORDINATOR: stop --done from a job's scope exits 1, names that scope and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await registerThisProcess(p.root);
	await writeRecord(jobDir(p, ID), { state: "starting", label: "demo", spawnerPid: process.pid });
	const before = snapshot(p.root);
	const run = limen(p, ["stop", ID, "--done", "the work is complete"], {
		env: { LIMEN_CGROUP: fakeCgroup(jobScope(ID)) },
	});
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("a job is never the coordinator"), snapshot(p.root)],
		[1, "NOT_COORDINATOR", true, before],
		run.stderr,
	);
});

test("JOB_NOT_EXACT: stop with a job's label exits 2, names the command with the token in next and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await writeRecord(jobDir(p, ID), { state: "starting", label: "demo", spawnerPid: process.pid });
	const before = snapshot(p.root);
	const run = limen(p, ["stop", "demo", "not needed"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), {
		class: "usage",
		code: "JOB_NOT_EXACT",
		next: "limen stop 1a2b3c4d 'not needed'",
	});
	assert.deepEqual(snapshot(p.root), before);
});

// The resolver's refusals of a job word through a change command (T-20, N2), on one plant: each test writes its own jobs
// by hand, no process owns them, and a refused stop writes nothing, so no test sees another's.
describe("stop refuses a word that names no one job it controls", () => {
	let q: Plant;
	before(async () => {
		q = await plant();
	});
	after(() => q.cleanup());
	/** `limen stop` of `word` with a reason, with `env`; the run and the snapshots before and after it. */
	const refusedStop = (word: string, env: Readonly<Record<string, string>> = {}) => {
		const before = snapshot(q.root);
		const run = limen(q, ["stop", word, "not needed"], { env });
		return { run, before, after: snapshot(q.root) };
	};

	test("JOB_NOT_FOUND: stop of a well-formed id that names no job exits 2, names limen status --all in next, and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStop("2026-11-18-none-0b0b0b0b");
		assert.deepEqual(
			[run.status, readOutcome(run), after],
			[2, { class: "usage", code: "JOB_NOT_FOUND", next: "limen status --all" }, before],
			run.stderr,
		);
	});

	test("JOB_TOKEN_SHARED: stop of a token two jobs' ids share exits 2, names limen status --all in next, and leaves the snapshot identical", async () => {
		for (const id of ["2026-11-21-one-7c7c7c7c", "2026-11-21-two-7c7c7c7c"]) {
			await writeRecord(jobDir(q, id), { state: "starting", label: "twin", spawnerPid: process.pid });
		}
		const { run, before, after } = refusedStop("7c7c7c7c");
		assert.deepEqual(
			[run.status, readOutcome(run), after],
			[2, { class: "usage", code: "JOB_TOKEN_SHARED", next: "limen status --all" }, before],
			run.stderr,
		);
	});

	// A group member controls only its own team's jobs; it reads another team's job by the read command in next.
	test("JOB_OTHER_TEAM: a group member's stop of another team's job exits 1, names limen show in next, and leaves the snapshot identical", async () => {
		const [own, other] = ["2026-11-21-team-one-1d1d1d1d", "2026-11-21-team-two-2d2d2d2d"];
		const members = [
			{ id: own, team: "team-1", role: "team" },
			{ id: other, team: "team-2", role: "team" },
		];
		await mkdir(join(q.root, ".limen", "groups", "teams"), { recursive: true });
		await writeFile(join(q.root, ".limen", "groups", "teams", "run.json"), JSON.stringify({ root: q.root, members }));
		for (const id of [own, other]) {
			await writeRecord(jobDir(q, id), { state: "starting", label: "team", spawnerPid: process.pid });
		}
		const env = {
			LIMEN_JOB: "1",
			LIMEN_JOB_ID: own,
			LIMEN_CONTEXT_ROOT: q.root,
			LIMEN_GROUP_ID: "teams",
			LIMEN_TEAM_ID: "team-1",
		};
		const { run, before, after } = refusedStop(other, env);
		assert.deepEqual(
			[run.status, readOutcome(run), after],
			[1, { class: "refused", code: "JOB_OTHER_TEAM", next: "limen show 2d2d2d2d" }, before],
			run.stderr,
		);
	});
});

// Before R-092 the stop appended its "stop requested" line to the job's log before it found no pid.
test("JOB_NO_PID: stop of a running job whose record has no pid exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await writeRecord(jobDir(p, ID), { state: "running", label: "demo", startedAt: new Date().toISOString() });
	const before = snapshot(p.root);
	const run = limen(p, ["stop", ID, "no pid"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "JOB_NO_PID", before], run.stderr);
});

// T-37: the failure after the stop's first write names the same stop, which reads the job again.
test("JOB_PID_PENDING: a stop whose job moved to running with no pid after its first write exits 3 and names the same stop in next", async (t) => {
	const root = await project(t);
	await repository(root);
	const job = join(root, ".limen", "jobs", ID);
	await writeRecord(job, { state: "starting", label: "demo", spawnerPid: process.pid });
	const again = `limen stop ${ID}`;
	const stopping = stopJob(
		ID,
		"",
		root,
		{ requested: () => writeRecord(job, { state: "running", label: "demo" }) },
		again,
	);
	await assert.rejects(stopping, { class: "transient", code: "JOB_PID_PENDING", next: again });
});
