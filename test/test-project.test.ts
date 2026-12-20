// test/test-project.ts: the shared helpers' waits, hand-written records, git, cleanup, fake Herdr readers, landable
// jobs, the project's clock and a job's steer inbox; test/environment.ts: the order of a test's teardown.
import assert from "node:assert/strict";
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { temporaryPath } from "../src/atomic-write.ts";
import { TERMINAL_STATES } from "../src/job/job.ts";
import { emptyRecord, type Identity, startOrder } from "../src/job/record.ts";
import { lockPath } from "../src/lock.ts";
import { platform } from "../src/platform/platform.ts";
import { TESTS_JUDGMENT } from "../src/spec/acceptance.ts";
import { teardown } from "./environment.ts";
import { outputText } from "./final-line.ts";
import {
	advanceClock,
	editRecord,
	git,
	HELD,
	herdrFake,
	inboxSteers,
	jobDir,
	jobRecord,
	jobWait,
	landable,
	limen,
	processExited,
	spawnJob,
	type TestProject,
	TICKET,
	testProject,
	until,
	waitJob,
	writeRecord,
	writeStartReading,
} from "./test-project.ts";

const JOB = "2026-11-18-waited-1a2b3c4d";
/**
 * How long the stand-in wrapper lives after its record is terminal. A helper that returns at the state returns well
 * inside it, so the test fails every time without the wait for the process.
 */
const WRAPPER_TAIL_MS = 1_000;

test("A-088: waitJob returns only after the job's state is terminal and its pid is gone, whatever born holds", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "limen-wait-"));
	const dir = join(root, ".limen", "jobs", JOB);
	// Another process plays the wrapper's tail, since `waitJob` blocks this one until it returns.
	const tail: ChildProcess = spawn(process.execPath, ["--eval", `setTimeout(() => {}, ${WRAPPER_TAIL_MS})`], {
		stdio: "ignore",
	});
	t.after(async () => {
		if (tail.exitCode === null && tail.signalCode === null) {
			await once(tail, "exit");
		}
		rmSync(root, { recursive: true, force: true });
	});
	const pid = tail.pid ?? 0;
	// The record names the tail's process without its start time, as a record whose start time is unknown does.
	await writeRecord(dir, { state: "done", identity: { pid, born: null, bootId: null } });
	// `waitJob` reads only the project's root; the other fields are never used here.
	const project = { parent: root, root, bin: root, pi: root, env: {}, cleanup: async () => {} } satisfies TestProject;
	const state = waitJob(project, JOB);
	assert.deepEqual([state, processExited(pid)], ["done", true]);
});

// N6 of R-083, R-246 Decision 2: Limen's runner of a done job's criteria writes the run's outcome under the job's lock
// and releases the lock after, so a wait that read the record and the process alone could return while the lock stood,
// and a snapshot taken then still held the lock.
test("the check of waitJob leaves a terminal job whose process and runs ended unsettled while its folder's lock stands, and settles it once the lock is gone", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "limen-wait-lock-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const dir = join(root, ".limen", "jobs", JOB);
	await writeRecord(dir, { state: "done", identity: { pid: null, born: null, bootId: null }, criteriaRuns: [] });
	const lock = lockPath({ folder: dir });
	writeFileSync(lock, "");
	const held = jobWait(dir, TERMINAL_STATES, lock);
	rmSync(lock);
	assert.deepEqual([held, jobWait(dir, TERMINAL_STATES, lock)], [{ poll: false }, { settled: "done" }]);
});

/** How often the record-write test rewrites the record while the reader reads it. */
const WRITES = 300;
const RECORD_MODULE = new URL("../src/job/record.ts", import.meta.url).href;
/**
 * The reader of the record-write test: it reads the job folder's record (argument 1) through the record module, as
 * `finalizeJob` does, until the stop file (argument 2) exists, then prints how many reads it made and the error of
 * each read that did not take the record.
 */
const READER = [
	'import { existsSync } from "node:fs";',
	`import { readRecordSync } from ${JSON.stringify(RECORD_MODULE)};`,
	"const [dir, stop] = process.argv.slice(1);",
	"let reads = 0;",
	"const failed = [];",
	'process.stdout.write("reading\\n");',
	"while (!existsSync(stop)) {",
	"\treads += 1;",
	"\ttry {",
	"\t\treadRecordSync(dir);",
	"\t} catch (error) {",
	"\t\tfailed.push(String(error?.message ?? error));",
	"\t}",
	"}",
	'process.stdout.write(JSON.stringify({ reads, failed }) + "\\n");',
].join("\n");

// R-258: a test project's limits on the clock wait for its test alone, so its clock stands where its creation left it.
test("a test project's clock file holds the time of the project's creation", async (t) => {
	const before = Date.now();
	const p = await testProject();
	t.after(() => p.cleanup());
	const after = Date.now();
	const clock = Number(readFileSync(p.env.LIMEN_CLOCK ?? "", "utf8"));
	assert.ok(before <= clock && clock <= after, `${before} <= ${clock} <= ${after}`);
});

// A new inode shows the rename of a whole temp onto the clock file (src/atomic-write.ts), so no reader saw it empty.
test("advanceClock moves a test project's clock on by the milliseconds given, its file replaced whole", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "limen-clock-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const file = join(root, "now");
	writeFileSync(file, "1000\n");
	const before = statSync(file).ino;
	const env = { LIMEN_CLOCK: file };
	await advanceClock({ parent: root, root, bin: root, pi: root, env, cleanup: async () => {} }, 250);
	assert.deepEqual([readFileSync(file, "utf8"), statSync(file).ino === before], ["1250\n", false]);
});

// D-063 (1): a test that rewrites a record while a Limen process reads it, as the race test of test/cli/stop.test.ts
// does, must meet only whole records, as production writes them (src/atomic-write.ts).
test("a reader running while the project writes record.json reads only whole records", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "lim-project-write-"));
	const dir = join(root, ".limen", "jobs", JOB);
	const stop = join(root, "stop");
	await writeRecord(dir, { label: "first" });
	const reader: ChildProcess = spawn(process.execPath, ["--input-type=module", "--eval", READER, dir, stop], {
		stdio: ["ignore", "pipe", "pipe"],
	});
	t.after(() => {
		reader.kill("SIGKILL");
		rmSync(root, { recursive: true, force: true });
	});
	let output = "";
	let errors = "";
	reader.stdout?.on("data", (chunk) => (output += chunk));
	reader.stderr?.on("data", (chunk) => (errors += chunk));
	const exited = once(reader, "exit");
	const reading = reader.stdout ? once(reader.stdout, "data") : Promise.reject(new Error("the reader has no stdout"));
	const first = await Promise.race([reading.then(() => "reading"), exited.then(() => "exited")]);
	assert.equal(first, "reading", errors);
	for (let write = 0; write < WRITES; write += 1) {
		await (write % 2 === 0
			? writeRecord(dir, { label: `written ${write}` })
			: editRecord(dir, () => ({ label: `edited ${write}` })));
	}
	writeFileSync(stop, "");
	const [code] = await exited;
	assert.equal(code, 0, errors);
	const report = JSON.parse(output.trim().split("\n").at(-1) ?? "");
	assert.ok(report.reads > 0, output);
	assert.deepEqual(report.failed.slice(0, 3), [], `${report.failed.length} of ${report.reads} reads failed`);
});

/** A project of the folder `root` for a helper that reads only its job folders; no other field is used. */
function folderProject(root: string): TestProject {
	return { parent: root, root, bin: root, pi: root, env: {}, cleanup: async () => {} };
}

/** The inbox of the job JOB of `project`, made empty, as the steering hook makes it (hook/steering.ts). */
function emptyInbox(project: TestProject): string {
	const inbox = join(jobDir(project, JOB), "steer", "inbox");
	mkdirSync(inbox, { recursive: true });
	return inbox;
}

/** The text of an inbox entry of Limen's deadline notice that says `text` (src/job/steer-inbox.ts). */
function deadlineEnvelope(text: string): string {
	return `${JSON.stringify({ from: "limen-deadline", text })}\n`;
}

// A-121: a test that listed every file of the inbox met an entry under two names, since atomicWrite's exclusive write
// links its temp onto the entry before it removes the temp (src/atomic-write.ts), and counted that steer twice.
test("A-121: inboxSteers gives each numbered entry of a job's inbox once, and neither the temp of its write nor another name", (t) => {
	const root = mkdtempSync(join(tmpdir(), "limen-inbox-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const project = folderProject(root);
	const inbox = emptyInbox(project);
	const entry = join(inbox, "0001");
	writeFileSync(entry, deadlineEnvelope("18 min left before the timeout."));
	// The inbox between the link and the removal: the temp is a second name of the entry's file.
	linkSync(entry, temporaryPath(entry));
	writeFileSync(join(inbox, "ready"), "1\n");
	assert.deepEqual(
		[readdirSync(inbox).length, inboxSteers(project, JOB)],
		[3, [deadlineEnvelope("18 min left before the timeout.")]],
	);
});

// The steering hook takes every name of digits and sorts the names by their numbers (hook/steering.ts). Limen writes
// four digits, whose order as text is the same, so names of other widths tell the hook's order from a listing's, which
// Node sorts as text.
test("inboxSteers gives the entries of a job's inbox in the order of their numbers", (t) => {
	const root = mkdtempSync(join(tmpdir(), "limen-inbox-order-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const project = folderProject(root);
	const inbox = emptyInbox(project);
	for (const name of ["10", "9", "0002"]) {
		writeFileSync(join(inbox, name), deadlineEnvelope(`steer ${name}`));
	}
	assert.deepEqual(
		inboxSteers(project, JOB),
		["0002", "9", "10"].map((name) => deadlineEnvelope(`steer ${name}`)),
	);
});

// R-242 Decision 3: `within` reads its check again on each file event, so a check of the fake Herdr's calls met the
// calls.jsonl that a call had made and not yet written, and its read failed in JSON.parse.
test("the fake Herdr's calls and pids are the whole lines of their files, none of a line it has not ended", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-herdr-lines-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const herdr = await herdrFake(folder, { tabs: {} });
	const write = (calls: string, pids: string) => {
		writeFileSync(join(folder, "calls.jsonl"), calls);
		writeFileSync(join(folder, "pids"), pids);
	};
	write("", "");
	const made = { calls: herdr.calls(), pids: herdr.pids() };
	write(`${JSON.stringify(["tab", "get", "tab-1"])}\n["tab", "ren`, "4242\n42");
	const written = { calls: herdr.calls(), pids: herdr.pids() };
	assert.deepEqual(
		{ made, written },
		{ made: { calls: [], pids: [] }, written: { calls: [["tab", "get", "tab-1"]], pids: [4242] } },
	);
});

// D-060: the laptop's first git is not the system's, and a test project's PATH is fixed, so without the link a test
// project would meet the system's git instead of the one the suite runs with.
test("D-060: a test project runs the git that comes first on the runner's PATH", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-runner-git-"));
	const runnerPath = process.env.PATH ?? "";
	// The fixture answers --version itself and passes every other call to the git of the runner's own PATH.
	const script = [
		"#!/bin/sh",
		'if [ "$1" = --version ]; then',
		'\techo "git version 0.0.0-fixture"',
		"\texit 0",
		"fi",
		`PATH='${runnerPath}' exec git "$@"`,
	].join("\n");
	writeFileSync(join(folder, "git"), `${script}\n`, { mode: 0o755 });
	process.env.PATH = `${folder}:${runnerPath}`;
	t.after(() => {
		process.env.PATH = runnerPath;
		rmSync(folder, { recursive: true, force: true });
	});
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(execFileSync("git", ["--version"], { env: p.env, encoding: "utf8" }), "git version 0.0.0-fixture\n");
});

/**
 * The poll of the queued job in the cleanup test: one decision, then a sleep longer than the test, so the wrapper
 * cannot notice by itself that its folder is gone (src/runtime/start-queue.ts) and only cleanup can end it.
 */
const QUEUED_POLL_MS = "600000";

// D-063 (3): a queued wrapper has no engine and no path of the project in its command line, so the project's
// `pkill -f` missed it, and it outlived the project that cleanup removed.
test("cleanup stops every wrapper the project started, a queued one with no engine included", async (t) => {
	const p = await testProject();
	const wrappers: Identity[] = [];
	t.after(async () => {
		// For a cleanup that misses one: only a live process that still has the recorded start time gets the signal. The
		// platform adapter sends it, so a process that exits after the check is `missing` and the project's cleanup still
		// runs; a signal the system refuses fails the test once that cleanup has run.
		const denied: number[] = [];
		for (const { pid, born } of wrappers) {
			const now = pid === null ? undefined : await platform.processInfo(pid);
			const live = pid !== null && now?.kind === "present" && now.process.born === born;
			if (live && platform.signalProcess(pid, "SIGKILL") === "denied") {
				denied.push(pid);
			}
		}
		await p.cleanup();
		assert.deepEqual(denied, [], "the test may signal every wrapper the project started");
	});
	const running = spawnJob(p, "block");
	await until(jobDir(p, running), () => existsSync(join(jobDir(p, running), "fake-blocked-1")), t.signal);
	// Below the start gate's 25% CPU idle, so the next job waits in the queue and starts no engine.
	writeStartReading(p, HELD);
	const queued = spawnJob(p, "say queued", [], { env: { LIMEN_START_POLL_MS: QUEUED_POLL_MS } });
	await until(jobDir(p, queued), () => Boolean(jobRecord(p, queued)?.queued?.detail), t.signal);
	for (const id of [running, queued]) {
		const identity = jobRecord(p, id)?.identity;
		assert.ok(identity?.pid, `${id} names its wrapper`);
		wrappers.push(identity);
	}
	assert.deepEqual(
		wrappers.map(({ pid }) => processExited(pid ?? 0)),
		[false, false],
		"both wrappers run before cleanup",
	);
	await p.cleanup();
	assert.deepEqual(
		wrappers.map(({ pid }) => processExited(pid ?? 0)),
		[true, true],
		"no wrapper of the project runs after cleanup",
	);
});

/** The test timeout of the run below: short, so its wait times out long before the run's bound. */
const SHORT_TIMEOUT_MS = 500;
/**
 * The bound of that run. Its file ends about a second after the timeout; a wait that outlives its test keeps the
 * file's process open, so the run is still open at the bound and is killed there.
 */
const RUN_BOUND_MS = 30_000;
const PROJECT_MODULE = new URL("./test-project.ts", import.meta.url).href;

// A-098: without --test-force-exit, a wait whose watch and interval outlive its timed-out test keeps the file's
// process open, and `node --test` waits for that process forever (R-158).
test("A-098: a wait of until whose check never holds ends with its timed-out test, so the file's run ends", (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-until-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const file = join(folder, "never.test.mts");
	const source = [
		'import { test } from "node:test";',
		`import { until } from ${JSON.stringify(PROJECT_MODULE)};`,
		`test("a wait that never holds", (t) => until(${JSON.stringify(folder)}, () => false, t.signal));`,
	].join("\n");
	writeFileSync(file, `${source}\n`);
	// A parent `node --test` passes NODE_TEST_CONTEXT down, and an inner `node --test` that sees it runs no file.
	const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== "NODE_TEST_CONTEXT"));
	// The file runs in the runner's own process, so the bound's SIGKILL ends the whole run: a runner killed at the
	// bound leaves the process of a file it started running, with the wait's watch and interval live.
	const isolation = "--test-isolation=none";
	const args = ["--test", isolation, "--test-reporter=tap", `--test-timeout=${SHORT_TIMEOUT_MS}`, file];
	const options = { cwd: folder, env, encoding: "utf8", timeout: RUN_BOUND_MS, killSignal: "SIGKILL" } as const;
	const run = spawnSync(process.execPath, args, options);
	assert.equal(run.error, undefined, `the run was still open after ${RUN_BOUND_MS} ms:\n${run.stdout}${run.stderr}`);
	assert.equal(run.status, 1, run.stdout + run.stderr);
	assert.match(run.stdout, /^not ok 1 - a wait that never holds$/m);
	assert.match(run.stdout, new RegExp(`test timed out after ${SHORT_TIMEOUT_MS}ms`));
});

/**
 * The bound of the teardown's run below. Its file ends once its test's teardown has run; a hook session left running
 * keeps the file's process open, as A-122's did, so the run is then still open at the bound and is killed there.
 */
const TEARDOWN_RUN_BOUND_MS = 30_000;
const ENVIRONMENT_MODULE = new URL("./environment.ts", import.meta.url).href;

/**
 * The source of a test file whose one test makes a temporary project and then adds a session's shutdown to its
 * teardown, as test/hook/steering.test.ts adds its hook's, while the project's removal fails with the ENOTEMPTY of
 * A-122; each of the two steps appends its name to the file `steps` when it runs. The project's module imports `rm` by
 * name, so it meets the failing one only once the named exports are synced.
 */
function failedRemovalSource(steps: string): string {
	return [
		'import { appendFileSync } from "node:fs";',
		'import fsPromises from "node:fs/promises";',
		'import { syncBuiltinESMExports } from "node:module";',
		'import { test } from "node:test";',
		`import { inTemporaryProject, teardown } from ${JSON.stringify(ENVIRONMENT_MODULE)};`,
		`const steps = ${JSON.stringify(steps)};`,
		'test("a hook session over a project whose removal fails", async (t) => {',
		'\tawait inTemporaryProject(t, "limen-teardown-project-");',
		'\tteardown(t, () => appendFileSync(steps, "shutdown\\n"));',
		'\tt.mock.method(fsPromises, "rm", async () => {',
		'\t\tappendFileSync(steps, "removal\\n");',
		'\t\tthrow Object.assign(new Error("ENOTEMPTY: directory not empty, rmdir"), { code: "ENOTEMPTY" });',
		"\t});",
		"\tsyncBuiltinESMExports();",
		"});",
	].join("\n");
}

// A-122: the project's removal was an `after` hook added before the hook session's shutdown, and Node runs a test's
// `after` hooks in the order they were added, the first that throws skipping the rest, so the folder went while the
// hook still wrote in it, and a removal that failed left the hook running and the file's process open.
test("A-122: a shutdown a test adds after making its temporary project runs before the project's removal, also when the removal throws", (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-teardown-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const steps = join(folder, "steps");
	const file = join(folder, "failed-removal.test.mts");
	writeFileSync(file, `${failedRemovalSource(steps)}\n`);
	// A parent `node --test` passes NODE_TEST_CONTEXT down, and an inner `node --test` that sees it runs no file. The
	// project is made in this test's folder, which the failed removal leaves it in.
	const inherited = Object.entries(process.env).filter(([name]) => name !== "NODE_TEST_CONTEXT");
	const env = { ...Object.fromEntries(inherited), TMPDIR: folder };
	// The file runs in the runner's own process, so the bound's SIGKILL ends the whole run.
	const args = ["--test", "--test-isolation=none", "--test-reporter=tap", file];
	const bound = { timeout: TEARDOWN_RUN_BOUND_MS, killSignal: "SIGKILL" } as const;
	const run = spawnSync(process.execPath, args, { cwd: folder, env, encoding: "utf8", ...bound });
	const output = `${run.stdout}${run.stderr}`;
	assert.equal(run.error, undefined, `the run was still open after ${TEARDOWN_RUN_BOUND_MS} ms:\n${output}`);
	const ran = existsSync(steps) ? readFileSync(steps, "utf8") : "";
	assert.deepEqual([ran, run.status, run.stdout.includes("ENOTEMPTY")], ["shutdown\nremoval\n", 1, true], output);
});

// A shutdown and a removal can both fail, the removal because the session it races still writes, and the shutdown's
// error is the cause, so the test reports every error of its teardown, not only the first.
test("teardown runs a test's steps last added first, each also when another threw, and fails with every error", async () => {
	const hooks: (() => unknown)[] = [];
	const context = {
		after: (hook: () => unknown) => {
			hooks.push(hook);
		},
	};
	const ran: string[] = [];
	const step = (name: string, fails: boolean) => () => {
		ran.push(name);
		if (fails) {
			throw new Error(`${name} failed`);
		}
	};
	teardown(context, step("removal", true));
	teardown(context, step("environment", false));
	teardown(context, step("shutdown", true));
	const errors = await Promise.resolve(hooks[0]?.()).then(
		() => [],
		(error: unknown) => (error instanceof AggregateError ? error.errors.map(String) : [String(error)]),
	);
	assert.deepEqual(
		{ hooks: hooks.length, ran, errors },
		{
			hooks: 1,
			ran: ["shutdown", "environment", "removal"],
			errors: ["Error: shutdown failed", "Error: removal failed"],
		},
	);
});

/**
 * A done job of a fresh test project, removed after the test, that ran `task`: the project, the job and its branch's
 * tip.
 */
async function doneJob(
	t: TestContext,
	task: string,
): Promise<{ readonly p: TestProject; readonly id: string; readonly tip: string }> {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, task);
	assert.equal(waitJob(p, id), "done");
	return { p, id, tip: git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "") };
}

/**
 * Writes the record of the done job `id` of `p` again without its ticket, criteria, run and round, as a record from
 * before a0.6.0 holds none: a worker's job is its ticket's since R-181.
 */
async function ticketless(p: TestProject, id: string): Promise<void> {
	const { ticket, criteria, criteriaCommit, criteriaRuns, round, ...older } = jobRecord(p, id) ?? emptyRecord(id);
	const held = [ticket, criteria?.length, criteriaCommit === undefined, criteriaRuns?.length, round];
	assert.deepEqual(held, [TICKET, 1, false, 1, 1], `job ${id} is the project ticket's, with its run`);
	await writeRecord(jobDir(p, id), older);
}

// D-243: R-071's land reads the run of the newest writing record at the tip it holds.
test("landable: a done job of no ticket gains a passed run at its branch's tip with no result, read through the record module", async (t) => {
	const { p, id, tip } = await doneJob(t, "commit");
	await ticketless(p, id);
	await landable(p, id);
	const runs = jobRecord(p, id)?.criteriaRuns ?? [];
	assert.deepEqual(
		runs.map(({ tip: at, outcome, reason, results }) => [at, outcome, reason, results]),
		[[tip, "passed", null, []]],
	);
});

// D-243: R-071's land reads the newest reviewer record on the branch, which must hold a PASS at the held tip.
test("landable: its reviewer is done on the job's branch, started after the job, with a PASS at the tip that answers every judgment met", async (t) => {
	const { p, id, tip } = await doneJob(t, "commit");
	await ticketless(p, id);
	const reviewer = await landable(p, id);
	const [job, review] = [jobRecord(p, id), jobRecord(p, reviewer)];
	assert.ok(job && review, `job ${id} and reviewer ${reviewer} hold records`);
	assert.deepEqual(
		{
			facts: [review.state, review.role, review.branch, review.candidate, review.base],
			criteria: review.criteria,
			review: review.review,
			after: startOrder(review) > startOrder(job),
			ticket: [review.ticket, review.round, review.filing],
		},
		{
			facts: ["done", "reviewer", job.branch, tip, tip],
			criteria: [TESTS_JUDGMENT],
			review: {
				verdict: "PASS",
				sha: tip.slice(0, 12),
				reason: null,
				answers: [{ id: "AC-tests", answer: "met", evidence: "the project's landable job" }],
				findings: [],
			},
			after: true,
			ticket: [undefined, undefined, undefined],
		},
	);
});

test("landable: limen show of its reviewer prints the PASS at the job's tip", async (t) => {
	const { p, id, tip } = await doneJob(t, "commit");
	const reviewer = await landable(p, id);
	const run = limen(p, ["show", reviewer]);
	assert.equal(run.status, 0, run.stderr);
	// `limen show` prints the review's lines indented below its indented `review:` heading.
	const lines = outputText(run)
		.split("\n")
		.map((line) => line.trim());
	assert.equal(lines[lines.indexOf("review:") + 1], `Verdict: PASS ${tip.slice(0, 12)}`, run.stdout);
});

// A-031 (6): a run that passed holds the gate's result, since a gate that did not run leaves the run not run.
test("landable: a job of the project's ticket whose branch moved after its end keeps Limen's run and gains one at the new tip with the gate's result", async (t) => {
	const { p, id, tip } = await doneJob(t, `commit\nsay done\nTicket: ${TICKET}`);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	git(worktree, "commit", "-q", "--allow-empty", "-m", "a commit after the job's end");
	const moved = git(worktree, "rev-parse", "HEAD");
	await landable(p, id);
	const runs = jobRecord(p, id)?.criteriaRuns ?? [];
	assert.deepEqual(
		runs.map((run) => [run.tip, run.outcome, run.results.map((result) => [result.id, result.command, result.exit])]),
		[
			[tip, "passed", [["AC-gate", "true", 0]]],
			[moved, "passed", [["AC-gate", "true", 0]]],
		],
	);
});

// R-064 Decision 1, A-015: a review of a ticket's job asks its criteria and takes the ticket's next round.
test("landable: the reviewer of a job of the project's ticket asks its criteria and the fixed judgment, in round 1, with a pending filing", async (t) => {
	const { p, id, tip } = await doneJob(t, `commit\nsay done\nTicket: ${TICKET}`);
	const reviewer = await landable(p, id);
	const [job, review] = [jobRecord(p, id), jobRecord(p, reviewer)];
	assert.deepEqual(
		{
			ticket: [review?.ticket, review?.criteriaCommit, review?.criteria],
			answers: review?.review?.answers.map((answer) => [answer.id, answer.answer]),
			verdict: [review?.review?.verdict, review?.review?.sha],
			round: [review?.round, review?.label?.endsWith(" · review r1 · F001")],
			filing: review?.filing?.outcome,
		},
		{
			ticket: [TICKET, job?.criteriaCommit, [...(job?.criteria ?? []), TESTS_JUDGMENT]],
			answers: [
				["AC-1", "met"],
				["AC-tests", "met"],
			],
			verdict: ["PASS", tip.slice(0, 12)],
			round: [1, true],
			filing: "pending",
		},
	);
});
