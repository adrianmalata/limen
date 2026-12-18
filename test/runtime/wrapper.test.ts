// src/runtime/wrapper.ts: a job's wrapper from its queue and setup to its engine's end, its limits and its scope.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { object, optionalFields, string } from "../../src/boundary.ts";
import { isTerminal } from "../../src/job/job.ts";
import { type Identity, readProgressSync, readRecordSync, transition } from "../../src/job/record.ts";
import { limitMilliseconds, limitValue } from "../../src/limit-registry.ts";
import { platform } from "../../src/platform/platform.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { hookEntry, hookSet } from "../../src/runtime/hook-set.ts";
import { ownerState } from "../../src/runtime/liveness.ts";
import type { StreamEvent } from "../../src/runtime/stream.ts";
import {
	createStdoutDecoder,
	deadlineSteer,
	deadlineSteerText,
	endGate,
	failInternalJob,
	runInternalJob,
} from "../../src/runtime/wrapper.ts";
import { checkedJson } from "../checked-json.ts";
import { withEnvironment } from "../environment.ts";
import {
	advanceClock,
	breakClock,
	engineArgs,
	engineEvents,
	exitedWithin,
	fakeSystemd,
	git,
	jobDir,
	jobEnded,
	jobFile,
	jobRecord,
	jobState,
	limen,
	pathWithFailingScopeEnd,
	pathWithUnscopedRun,
	release,
	republish,
	servedScope,
	spawnJob,
	spawnWords,
	startedJob,
	type TestProject,
	testProject,
	until,
	waitJob,
	within,
	writeLimits,
	writeRecord,
	writeRoutes,
	writeStartReading,
} from "../test-project.ts";

/**
 * How long the test waits for the wrapper and its process group to end. A passing wrapper exits at its next poll
 * (50 ms in a test project); the bound only ends the wait for one that never exits, so it is far above any poll on a
 * loaded machine.
 */
const EXIT_BOUND_MS = 10_000;
/** The package's hook folder, whose entries a job's engine loads with --extension. */
const HOOKS = fileURLToPath(new URL("../../hook", import.meta.url));
/** The group's grace between its TERM and its KILL (A-020), which a test passes by moving the project's clock (R-264). */
const GRACE_MS = 10_000;
/** How long an exhausted job's wrapper and group may take to end once the grace passed: far above an exit, for load. */
const GRACE_BOUND_MS = 20_000;
/**
 * How long a test waits for a job to end after a signal or a move of the clock: the engine's exit takes milliseconds,
 * so the bound only ends the wait for a job that never ends, before the suite's timeout does.
 */
const END_BOUND_MS = 20_000;
/** A worker's time limit at its default, the registry's job-minutes, which no route of the test project changes. */
const TIMEOUT_MS = limitMilliseconds("job-minutes");
/** When the deadline steer of that limit comes, after the engine's start. */
const STEER_MS = deadlineSteer(TIMEOUT_MS, limitValue("deadline-steer-percent")).at;
/** The stall's window at its default, the registry's tool-stall-minutes, which no limits file here changes. */
const WINDOW_MS = limitMilliseconds("tool-stall-minutes");
/** The start queue's failAfter at its seat default, the registry's queue-fail-hours, which no gate file changes. */
const FAIL_AFTER_MS = limitMilliseconds("queue-fail-hours");

/**
 * Waits until the log of the job `id` holds `text`; the wait ends with the test of `signal`. A line that the wrapper
 * writes after it arms a limit on the project's clock is the sign that a move of the clock reaches that limit.
 */
async function logged(p: TestProject, id: string, text: string, signal: AbortSignal): Promise<void> {
	await until(jobDir(p, id), () => jobFile(p, id, "log").includes(text), signal);
}

/** Waits until the job `id` has armed its time limit and its steer: the wrapper logs "worker started" after them. */
function limitsArmed(p: TestProject, id: string, signal: AbortSignal): Promise<void> {
	return logged(p, id, "] worker started, time limit ", signal);
}

/** The texts of the steers in the inbox of the job `id`, which a job with no tool result keeps there (R-149). */
function inboxSteers(p: TestProject, id: string): string[] {
	const inbox = join(jobDir(p, id), "steer", "inbox");
	return existsSync(inbox) ? readdirSync(inbox).map((name) => readFileSync(join(inbox, name), "utf8")) : [];
}

/** Whether the job `id` of `p` ends within `END_BOUND_MS`. */
function endsWithin(p: TestProject, id: string): Promise<boolean> {
	return within(jobDir(p, id), () => isTerminal(jobState(p, id)), END_BOUND_MS);
}

/** Sends `signal` to the job's wrapper alone, by the pid its record names, as a manual `kill <pid>` does (A-020). */
function signalWrapper(p: TestProject, id: string, signal: NodeJS.Signals): void {
	const pid = jobRecord(p, id)?.identity?.pid;
	assert.ok(pid, "the record names the job's wrapper");
	assert.equal(platform.signalProcess(pid, signal), "sent");
}

/** The job `id` of `p` once its engine waits at its first `block`; the wait ends with the test of `signal`. */
async function blocked(p: TestProject, id: string, signal: AbortSignal): Promise<void> {
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), signal);
}

/** The SIGTERM events the job's engine recorded: `sigterm` as it ended on one, `sigterm ignored` once it was deaf. */
function sigtermEvents(p: TestProject, id: string): string[] {
	return engineEvents(jobDir(p, id))
		.map(({ event }) => event)
		.filter((event) => event.startsWith("sigterm"));
}

/**
 * Whether the wrapper `identity` names and every process of its group ended within `boundMs`, read through the
 * test project's poll of processes (`exitedWithin`), since an exit raises no file event. The wrapper leads its own
 * group, which holds the engine and the setup's commands it starts; an exited wrapper stays in the group until it is
 * reaped, so the group is read until it is empty. The identity is the record's, so a reused pid is not the wrapper.
 */
function wrapperEnded(identity: Identity, boundMs: number): Promise<boolean> {
	const gone = async () =>
		(await ownerState(identity)) === "dead" && !(identity.pid && platform.processGroupAlive(identity.pid));
	return exitedWithin(gone, boundMs);
}

// D-063 (3): a wrapper whose test project was removed polled the start queue until it was killed. Its own "gone" branch
// keeps the steps after the queue from running: setup, which runs the spawn's --prepare (src/runtime/job-setup.ts), and
// the engine, which runs in the wrapper's process group and writes its records into the job folder. Before R-101 the
// setup also pruned finished worktrees, which this test read instead of the --prepare's mark.
test("a queued wrapper whose job folder is removed exits without running its setup or its engine and recreates no folder", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const prepared = join(p.parent, "prepared");
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const queued = spawnJob(p, "say queued", ["--prepare", `touch ${prepared}`]);
	const dir = jobDir(p, queued);
	// The log line follows the record's change, so the job's lock is released and the wrapper sleeps to its next poll.
	await until(dir, () => jobFile(p, queued, "log").includes("] queued: CPU 10% idle"), t.signal);
	const identity = jobRecord(p, queued)?.identity;
	assert.ok(identity?.pid && identity.born, "the record names the queued job's wrapper");
	await rm(dir, { recursive: true });
	const exited = await wrapperEnded(identity, EXIT_BOUND_MS);
	assert.deepEqual(
		{ exited, folder: existsSync(dir), prepared: existsSync(prepared) },
		{ exited: true, folder: false, prepared: false },
	);
});

// A-036: a wait in the start queue had no limit, so a job the gate held never ended. Its wait counts on the
// project's clock from the queue time that clock wrote, so only the test's move past failAfter at its seat value ends
// it, after the job's first decision, whose line the wrapper writes once its queue time is in the record (T-31 (4),
// R-265).
test("a queued job whose wait passes the gate file's failAfter ends failed, kind queue, keeps its wait in queueWait and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const id = spawnJob(p, "say queued");
	await logged(p, id, "] queued: ", t.signal);
	await advanceClock(p, FAIL_AFTER_MS);
	assert.equal(await endsWithin(p, id), true, "the job ends once its wait passes failAfter");
	const record = jobRecord(p, id);
	assert.deepEqual(
		{
			state: record?.state,
			kind: record?.failure?.kind,
			detail: record?.failure?.detail,
			queued: record?.queued,
			since: typeof record?.queueWait?.since,
			left: typeof record?.queueWait?.leftAt,
			engine: jobFile(p, id, "fake-argv.json"),
		},
		{
			state: "failed",
			kind: "queue",
			detail: "queued for 2h without a start: CPU 10% idle (gate 25%), memory 80% free (gate 20%)",
			queued: null,
			since: "string",
			left: "string",
			engine: "",
		},
	);
});

// The wait in the start queue is no part of the job's run, so the wrapper counts the timeout from its engine's start.
// The clock passes the whole limit while the job waits, then its steer at 80 % after the start finds it running, and
// only the rest of the limit ends it, each by a move of the project's clock (T-31 (4), R-264). The queue's wait runs
// on the same clock: the first move passes its diagnoseAfter, a diagnosis with no end, and stays below its failAfter
// (R-265).
test("a queued job's timeout counts from its engine's start, so a job that waited longer than it in the queue runs for the whole timeout", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine yet.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const id = spawnJob(p, "block");
	await logged(p, id, "] queued: ", t.signal);
	await advanceClock(p, TIMEOUT_MS + 1);
	writeStartReading(p, { cpuIdle: 90, memoryFree: 80 });
	await limitsArmed(p, id, t.signal);
	await advanceClock(p, STEER_MS);
	await until(jobDir(p, id), () => inboxSteers(p, id).length > 0, t.signal);
	const steered = jobState(p, id);
	await advanceClock(p, TIMEOUT_MS - STEER_MS);
	assert.deepEqual([steered, waitJob(p, id), jobRecord(p, id)?.failure?.kind], ["running", "failed", "timeout"]);
});

// A-029: outside its scope the job's end could not reach what the engine detaches, so the wrapper runs nothing.
test("a wrapper that does not run in its job's systemd user scope ends the job failed and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["spawn", ...spawnWords(p, "say never", [])], {
		env: { PATH: await pathWithUnscopedRun(p) },
	});
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(
		[
			jobRecord(p, id)?.failure?.kind,
			jobRecord(p, id)?.failure?.detail.startsWith("not in its scope: "),
			jobFile(p, id, "fake-argv.json"),
		],
		["launch", true, ""],
	);
});

// D-095: an error the wrapper itself throws had no kind, so the alert said `failed:unknown`.
test("an error the job's wrapper throws ends its job failed, kind internal, with the error's message", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-wrapper-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const job = join(folder, "2026-11-24-internal-1a2b3c4d");
	withEnvironment(t, { ...(await fakeSystemd(folder)), LIMEN_JOB_DIR: job });
	await writeRecord(job, { state: "running", identity: { pid: 4242, born: "123", bootId: null } });
	await failInternalJob(new Error("internal job wrapper is missing LIMEN_TASK_FILE"));
	assert.deepEqual(readRecordSync(job)?.failure, {
		kind: "internal",
		detail: "internal job wrapper is missing LIMEN_TASK_FILE",
		resetAt: null,
	});
});

// R-251 Change 2: the wrapper's one untyped throw, a transport name its launcher sets and did not, ended UNTYPED.
test("TRANSPORT_MISSING: a job's wrapper run without a transport name its launcher sets fails as an internal error that names it", async (t) => {
	withEnvironment(t, { LIMEN_JOB_DIR: "" });
	await assert.rejects(runInternalJob(), { class: "internal", code: "TRANSPORT_MISSING", message: /LIMEN_JOB_DIR/ });
});

// A-086, E-1: the bridge drops Pi's system prompt, so the role's text rides the job's context message instead.
test("A-086: a job's engine starts with no --append-system-prompt in its argv", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
	const argv = engineArgs(p, id);
	assert.equal(argv.includes("--append-system-prompt"), false, argv.join(" "));
});

// T-01, D-095 (R-044 Decision 20 G2): a limits file that turns unreadable while the job runs is the wrapper's own
// failure, so the job ends failed, kind internal, naming the file, the published copy's (R-137); the tool start whose
// cap read failed is still recorded, its log line and its count, and no side failure's line hides the cause (R-235).
test("a limits file that becomes unreadable while the job runs ends it failed, kind internal, naming the file, and loses no event", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block\ntool echo one\nsay done");
	await blocked(p, id, t.signal);
	rmSync(join(p.root, ".agents/limen/limits.json"));
	mkdirSync(join(p.root, ".agents/limen/limits.json"), { recursive: true });
	const link = await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "failed");
	const log = jobFile(p, id, "log");
	const failure = jobRecord(p, id)?.failure;
	assert.deepEqual(
		[
			failure?.kind,
			(failure?.detail ?? "").startsWith(`${link}/.agents/limen/limits.json cannot be read: EISDIR`),
			log.includes("side failure"),
			log.split("\n").includes("bash echo one"),
			readProgressSync(jobDir(p, id))?.toolCalls,
		],
		["internal", true, false, true, 1],
		log,
	);
});

// D-181 (3), R-137 Change 1: the wrapper reads its limits from the project's published copy alone, so a copy that goes
// while the job runs ends it as an unreadable limits file does, naming the missing copy, and loses no event.
test("NO_PUBLISHED_COPY: a published copy that goes while the job runs ends it failed, kind internal, naming the copy, and loses no event", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block\ntool echo one\nsay done");
	await blocked(p, id, t.signal);
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	await rm(link);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "failed");
	const log = jobFile(p, id, "log");
	const failure = jobRecord(p, id)?.failure;
	assert.deepEqual(
		[
			failure?.kind,
			(failure?.detail ?? "").includes(`no published copy of the project ${p.root}: ${link} is missing`),
			log.includes("side failure"),
			log.split("\n").includes("bash echo one"),
			readProgressSync(jobDir(p, id))?.toolCalls,
		],
		["internal", true, false, true, 1],
		log,
	);
});

// A-011 (a), T-03: a job can write the checkout, so a cap it read there would be one the job set itself; the cap is
// the published copy's, read at each tool start.
test("A-011: a job's tool-start cap is the published copy's, so a checkout edit that lowers it while the job runs ends nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block\ntool echo one\ntool echo two\nsay done");
	await blocked(p, id, t.signal);
	writeFileSync(join(p.root, ".agents/limen/limits.json"), '{"toolCalls":1}\n');
	await release(jobDir(p, id), t.signal);
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.failure ?? null], ["done", null], jobFile(p, id, "log"));
});

// A-082: the wrapper names no hook of its own; a job that is no group's member loads the set of hookSet for a job, each
// hook by its entry (R-194).
test("a job's engine argv names the hooks of its set, in its order, and no other file of hook/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
	const argv = engineArgs(p, id);
	const hooks = argv.flatMap((word, index) =>
		argv[index - 1] === "--extension" && word.startsWith(`${HOOKS}/`) ? [word] : [],
	);
	assert.deepEqual(
		hooks,
		hookSet({ session: "job", member: false }).map((hook) => hookEntry(hook)),
	);
});

// D-121: one text for every role asked a reviewer to commit and every role to mark checks for the cut task note (A-044);
// the steer now says per role only what is true, so only a writing role on a ticket hears that Limen runs the checks,
// since only its done end starts a run (A-059, R-159 Decision 11), and only a reviewer whose task lists judgments,
// a review of a candidate whose record holds some, hears to answer them (R-162 Decision 6); a reviewer spawned with no
// candidate gets no list in its task, and a judge answers no judgment a review asks but writes its judgment of a
// research question (D-251 (1)).
test("the 80 % steer asks a reviewer of a candidate for the verdict and the judgments its record holds, a judge for its judgment, a researcher for the report and a writing role for a commit, and on a ticket says Limen runs the checks", () => {
	const ticket = "spec/features/active/F001-demo/ticket.md";
	const candidate = "0123456789abcdef0123456789abcdef01234567";
	const criteria = [
		{ id: "AC-1", kind: "check", text: "npm test" },
		{ id: "AC-tests", kind: "judgment", text: "No existing test was removed or weakened." },
	] as const;
	const records = [
		{ role: "reviewer", ticket, candidate, criteria },
		{ role: "reviewer", ticket, candidate },
		{ role: "reviewer", candidate: null, criteria },
		{ role: "judge", candidate, criteria },
		{ role: "researcher" },
		{ role: "worker" },
		{ role: "worker", ticket },
		{ role: "quality", ticket },
		{ role: null, ticket },
		// R-208 Change 4: a group's team is the role team, which writes and works on no ticket of its own record.
		{ role: "team" },
	];
	const texts = records.map((record) => deadlineSteerText(record, 18));
	assert.deepEqual(
		{ texts, note: texts.filter((text) => /note|unverified/i.test(text)) },
		{
			texts: [
				"18 min left before the timeout: write your verdict and the judgments now.",
				"18 min left before the timeout: write your verdict now.",
				"18 min left before the timeout: write your verdict now.",
				"18 min left before the timeout: write your judgment now.",
				"18 min left before the timeout: give your report in your final message now.",
				"18 min left before the timeout: commit your work now.",
				"18 min left before the timeout: commit your work now; Limen runs the checks.",
				"18 min left before the timeout: commit your work now; Limen runs the checks.",
				"18 min left before the timeout: commit your work now; Limen runs the checks.",
				"18 min left before the timeout: commit your work now.",
			],
			note: [],
		},
	);
});

// A-059: a model cannot see the clock, so the steer comes early enough to leave a commit or a verdict before the end.
test("the 80 % steer comes at 80 % of a job's time limit and names the whole minutes left, at least one", () => {
	assert.deepEqual(
		[90 * 60_000, 60 * 60_000, 3_000].map((limit) => deadlineSteer(limit, limitValue("deadline-steer-percent"))),
		[
			{ at: 72 * 60_000, minutes: 18 },
			{ at: 48 * 60_000, minutes: 12 },
			{ at: 2_400, minutes: 1 },
		],
	);
});

/** A reply's text with two-byte letters (ż, ó, ł, ć) and a three-byte one (€), which a pipe can cut between chunks. */
const LETTERS = "zażółć €";

/** The events the engine's stdout decoder gives for `chunks` in their order, with its flush at the stream's end. */
function decodedEvents(chunks: readonly Buffer[]): StreamEvent[] {
	const decoder = createStdoutDecoder();
	return [...chunks.flatMap((chunk) => decoder.push(chunk)), ...decoder.flush()];
}

// R-246's note (2), R-257: a pipe can cut a multi-byte letter between two chunks, and the end-to-end runs seldom do, so
// the decoder is fed every cut here. The stream ends right after a whole letter, so its last line comes from the flush.
test("the engine's stdout decoder gives the events of the whole stream however its bytes are cut, one byte a chunk or at any byte, inside a two-byte or a three-byte letter too", () => {
	const reply = JSON.stringify({
		type: "message_end",
		message: { role: "assistant", content: [{ type: "text", text: LETTERS }] },
	});
	const bytes = Buffer.from(`${reply}\n${LETTERS}`);
	const whole = [
		{ kind: "assistant", text: LETTERS },
		{ kind: "log", line: LETTERS },
	];
	const cutAt = (at: number) => decodedEvents([bytes.subarray(0, at), bytes.subarray(at)]);
	const points = Array.from({ length: bytes.length - 1 }, (_, n) => n + 1);
	assert.deepEqual(
		{
			whole: decodedEvents([bytes]),
			bytewise: decodedEvents([...bytes].map((byte) => Buffer.of(byte))),
			cutsThatDiffer: points.filter((at) => !isDeepStrictEqual(cutAt(at), whole)),
		},
		{ whole, bytewise: whole, cutsThatDiffer: [] },
	);
});

// R-257: the stream's own decoder (`setEncoding`) gave the cut bytes left at the stream's end as U+FFFD, so a line whose
// last letter the end cuts still reaches the log.
test("the engine's stdout decoder gives a last line whose letter the stream's end cuts with U+FFFD in its place", () => {
	const cut = Buffer.from(LETTERS).subarray(0, -1);
	assert.deepEqual(decodedEvents([cut]), [{ kind: "log", line: "zażółć \uFFFD" }]);
});

// R-039 Decision 13: an engine with no standing instructions would end as a false success. The job waits in the start
// queue while its context.md goes, so the file is gone before the wrapper looks, by the order of events (T-31 (4)).
test("a job whose folder holds no context.md when its engine would start ends failed, kind launch, naming the file, and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine yet.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const id = spawnJob(p, "say never");
	await until(jobDir(p, id), () => jobFile(p, id, "log").includes("] queued: CPU 10% idle"), t.signal);
	const file = join(jobDir(p, id), "context.md");
	rmSync(file);
	writeStartReading(p, { cpuIdle: 90, memoryFree: 80 });
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(
		[jobRecord(p, id)?.failure, jobFile(p, id, "fake-argv.json")],
		[
			{
				kind: "launch",
				detail: `${file} is missing, so the engine did not start without its context message`,
				resetAt: null,
			},
			"",
		],
	);
});

/** A worker job of `p` that committed once and ended done: a candidate a review job reads, by its id and branch. */
function candidateJob(p: TestProject): { readonly id: string; readonly branch: string } {
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	return { id, branch: jobRecord(p, id)?.branch ?? "" };
}

// A-081, R-045 Decision 7: a read-only role's start state is taken after setup and before its engine, so the commit its
// script makes first is not in it; a writer's job takes none.
test("a review job's wrapper writes start-state.json at its candidate's commit before its engine runs, and a worker job writes none", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const worker = candidateJob(p);
	const review = spawnJob(p, "commit", ["--review", "--branch", worker.branch]);
	waitJob(p, review);
	const head = (value: unknown, field: string) => optionalFields(object()(value, field), field, { head: string });
	const start = checkedJson("start-state.json", jobFile(p, review, "start-state.json") || "{}", head);
	assert.deepEqual(
		{ head: start.head, worker: existsSync(join(jobDir(p, worker.id), "start-state.json")) },
		{ head: git(p.root, "rev-parse", worker.branch), worker: false },
	);
});

// R-045 Decision 12, D-095: a start state git cannot take leaves nothing to compare the end with, so no engine starts.
// The --prepare command makes the worktree's `.git` file name no repository, which stops git at once.
test("a review job whose start state git cannot take ends failed, kind launch, naming the worktree, and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { branch } = candidateJob(p);
	const broken = "printf 'gitdir: /nonexistent\\n' > .git";
	const review = spawnJob(p, "say never", ["--review", "--branch", branch, "--prepare", broken]);
	assert.equal(waitJob(p, review), "failed");
	const { failure, worktree } = jobRecord(p, review) ?? {};
	assert.deepEqual(
		[failure?.kind, failure?.detail.split(": ").slice(0, 1).join(""), jobFile(p, review, "fake-argv.json")],
		["launch", `the start state of the worktree ${worktree} could not be taken`, ""],
	);
});

/** The 5-hour limit's text as the provider gives it: a synthetic copy of the format of audit.md, gate 2 §1, Q1. */
const SESSION_LIMIT = "You've hit your session limit · resets 3pm (UTC)";
const DAY_MS = 24 * 60 * 60 * 1000;

// A-016 (1), E-9: without a rate-limit event the reset time comes from the provider's errorMessage, the first 3pm UTC
// after the error; a reset time that stayed null left the resume of R-034 nothing to wait for.
test("an engine that stops on the provider's limit text ends its job failed, kind quota, with the reset time the text names", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, `error ${SESSION_LIMIT}`);
	assert.equal(waitJob(p, id), "failed");
	const record = jobRecord(p, id);
	const reset = Date.parse(record?.failure?.resetAt ?? "");
	const started = Date.parse(record?.startedAt ?? "");
	assert.deepEqual(
		[
			record?.failure?.kind,
			record?.failure?.detail,
			record?.failure?.resetAt?.endsWith("T15:00:00.000Z"),
			reset > started && reset - started <= DAY_MS + 60_000,
		],
		["quota", `error: ${SESSION_LIMIT}`, true, true],
	);
});

// E-9: the bridge gives the structured reset time only on Pi's event bus, so it wins over the text; seat step 3.4 reads
// the log line.
test("a kendex:rate-limit event before the limit's text gives the job's quota failure the event's reset time and a log line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const resetAtMs = Date.parse("2026-11-24T17:40:00.000Z");
	const id = spawnJob(p, `rate-limit five_hour ${resetAtMs}\nerror ${SESSION_LIMIT}`);
	assert.equal(waitJob(p, id), "failed");
	const record = jobRecord(p, id);
	assert.deepEqual(
		[
			record?.failure?.kind,
			record?.failure?.resetAt,
			record?.rateLimit?.type,
			record?.rateLimit?.resetAt,
			jobFile(p, id, "log").includes("] rate-limit event: five_hour, resets 2026-11-24T17:40:00.000Z\n"),
		],
		["quota", "2026-11-24T17:40:00.000Z", "five_hour", "2026-11-24T17:40:00.000Z", true],
	);
});

// T-32 (4), D-055 (2): Pi reports a hook's error and goes on, so a job whose hook refused a malformed event ended done.
test("a hook's refusal of a malformed Pi event in a job ends the job failed, kind engine-error, naming the event and the field", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "malformed message_end\nsay done");
	assert.equal(waitJob(p, id), "failed");
	const record = jobRecord(p, id);
	assert.deepEqual(
		[record?.failure, record?.refusal?.event, record?.refusal?.field],
		[
			{
				kind: "engine-error",
				detail: "a Limen hook refused Pi event message_end: message: expected an object, got nothing",
				resetAt: null,
			},
			"message_end",
			"message",
		],
	);
});

// A-116: a job on a route whose provider had no login ended "worker exited with code 1", kind exit, and Pi's line that
// named the cause stood only in its log.
test("a job whose engine ends on Pi's no-login line ends failed, kind launch, naming its route's provider and Pi's line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeRoutes(p.root, { worker: { provider: "openai-codex" } });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "no-login");
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(jobRecord(p, id)?.failure, {
		kind: "launch",
		detail: "the route's provider openai-codex has no login for the engine: No API key found for openai-codex.",
		resetAt: null,
	});
});

test("a job whose engine exits 1 with no no-login line still ends failed, kind exit, worker exited with code 1", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "fail 1");
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(jobRecord(p, id)?.failure, { kind: "exit", detail: "worker exited with code 1", resetAt: null });
});

// A-019: the first cause stays, so a refusal recorded before a limit ends the job leaves the limit's kind. The refusal
// is written into the record while the job's --prepare waits on a FIFO, before its engine and its time limit start, so
// the order is fixed by the test, not by how fast the engine starts (z. 17, T-31 (4)); the record's one writer writes
// it, as the adapter's `recorded` does.
test("a hook's refusal recorded before the job's timeout leaves the job failed, kind timeout", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const [marker, gate] = [join(p.parent, "prepare-started"), join(p.parent, "prepare-gate")];
	execFileSync("mkfifo", [gate]);
	// The --prepare reads one line, not up to an end of file, which the test's open of the FIFO below would hold back.
	const prepare = `touch ${JSON.stringify(marker)}; read -r go < ${JSON.stringify(gate)}`;
	const id = spawnJob(p, "block", ["--prepare", prepare]);
	await until(p.parent, () => existsSync(marker), t.signal);
	const refusal = {
		event: "message_end",
		field: "message",
		message: "Pi event message_end: message: expected an object, got nothing",
		at: new Date().toISOString(),
	};
	assert.ok(await transition(jobDir(p, id), { from: ["running"], set: { refusal } }), "the running record takes it");
	// R-242, R-246: opened to read and write, the FIFO opens at once, where a write-only open waits for a reader with no
	// bound, so a dead --prepare fails the job's wait instead of holding the test; kept open until the job ended, it
	// holds the line for a --prepare that opens it late.
	const opened = await open(gate, "r+");
	let state = "";
	try {
		await opened.write("go\n");
		await limitsArmed(p, id, t.signal);
		await advanceClock(p, TIMEOUT_MS);
		state = waitJob(p, id);
	} finally {
		await opened.close();
	}
	assert.equal(state, "failed");
	const record = jobRecord(p, id);
	assert.deepEqual([record?.failure?.kind, record?.refusal?.event], ["timeout", "message_end"]);
});

// T-01, the D-092 note: the exhaustion's TERM dropped its result and logged only that it would send one.
test("a timeout's TERM to the job's process group leaves its result in the log after the call", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	await limitsArmed(p, id, t.signal);
	await advanceClock(p, TIMEOUT_MS);
	assert.equal(waitJob(p, id), "failed");
	const wrapper = jobRecord(p, id)?.identity?.pid;
	assert.equal(
		jobFile(p, id, "log").includes(`] timeout after ${TIMEOUT_MS}ms; TERM sent to process group ${wrapper}\n`),
		true,
		jobFile(p, id, "log"),
	);
});

// The D-092 note (R-028 review, round 2): the TERM's flag was taken at the engine's `close`, which waits for every
// holder of its pipes, so a TERM after the engine exited still made the job a signal death. The engine's child holds
// the pipes, and the test sends the TERM once the wrapper has reaped the engine, by the order of events (T-31 (4)).
test("a TERM to the job's wrapper after its engine exited, while a child still holds the engine's pipes, ends the job done", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "linger\nsay all done");
	await until(jobDir(p, id), () => engineEvents(jobDir(p, id)).some(({ event }) => event === "exit"), t.signal);
	const engine = engineEvents(jobDir(p, id)).find(({ event }) => event === "pid")?.pid;
	assert.ok(engine, "the engine recorded its pid");
	assert.equal(await within(jobDir(p, id), () => !platform.processAlive(engine), END_BOUND_MS), true);
	signalWrapper(p, id, "SIGTERM");
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.failure, jobFile(p, id, "result")], ["done", null, "all done"]);
});

// A-029, R-026 Deviation 1: an exhaustion ends the job's scope after the group's grace instead of killing its own group,
// which the wrapper leads; when that end fails, the group's KILL still ends an engine that ignores TERM, and the wrapper.
// The exhaustion arms its grace before it logs its TERM, so the test passes the grace once that line is there.
test("an exhausted job whose scope cannot be ended kills its process group after the grace, an engine that ignores TERM included", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["spawn", ...spawnWords(p, "deaf\nblock", [])], {
		env: { PATH: await pathWithFailingScopeEnd(p) },
	});
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	await blocked(p, id, t.signal);
	await limitsArmed(p, id, t.signal);
	await advanceClock(p, TIMEOUT_MS);
	await logged(p, id, `] timeout after ${TIMEOUT_MS}ms; TERM sent to process group`, t.signal);
	await until(jobDir(p, id), () => jobRecord(p, id)?.state === "failed", t.signal);
	const identity = jobRecord(p, id)?.identity;
	assert.ok(identity?.pid && identity.born, "the record names the job's wrapper");
	await advanceClock(p, GRACE_MS);
	const gone = await wrapperEnded(identity, GRACE_BOUND_MS);
	assert.deepEqual([gone, / was not ended: Failed to connect to bus/.test(jobFile(p, id, "log"))], [true, true]);
});

// A-020: a TERM to the wrapper's pid alone, as a manual `kill <pid>` sends it, reached only the wrapper, and the engine
// ran on with no limit armed. With no stop request in the record it is a failure (A-052); Pi exits 143 on it (E-17),
// and the log names that exit before the job's last line, as seat step 3.8 reads it. The forwarded TERM leaves its
// result in the log (T-01).
test("a TERM to the job's wrapper alone reaches its engine and ends the job failed, kind signal, killed by SIGTERM", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	await blocked(p, id, t.signal);
	const wrapper = jobRecord(p, id)?.identity?.pid;
	signalWrapper(p, id, "SIGTERM");
	assert.equal(await endsWithin(p, id), true, "the job ends after the TERM");
	const log = jobFile(p, id, "log");
	const [exited, last] = [log.indexOf("engine exited with code 143"), log.indexOf("] failed: killed by SIGTERM")];
	// The engine ends on the TERM itself, within the grace, so the wrapper sends no KILL.
	assert.deepEqual(
		[
			jobRecord(p, id)?.state,
			jobRecord(p, id)?.failure,
			sigtermEvents(p, id),
			log.includes(`SIGTERM received; TERM sent to process group ${wrapper}`),
			/TERM grace elapsed/.test(log),
			exited >= 0 && exited < last,
		],
		["failed", { kind: "signal", detail: "killed by SIGTERM", resetAt: null }, ["sigterm"], true, false, true],
	);
});

// A-019, A-052: whether the wrapper got a TERM is taken as its engine's outcome resolves, so a TERM that comes after the
// engine ended reached no engine and changes nothing: the engine's exit decides the end. The test gate LIMEN_END_GATE
// (D-029) holds the wrapper between its engine's end and its read of the record, so the TERM lands there by the order
// of events, not by time (z. 17, T-31 (4)).
test("a TERM to the job's wrapper after its engine exited 0 changes nothing: the job ends done with the engine's result", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const gate = join(p.parent, "end-gate");
	const id = spawnJob(p, "say all done", [], { env: { LIMEN_END_GATE: gate } });
	const logged = (line: string) => within(jobDir(p, id), () => jobFile(p, id, "log").includes(line), END_BOUND_MS);
	assert.equal(await logged("engine ended; waiting for the test gate"), true, "the wrapper waits at the gate");
	signalWrapper(p, id, "SIGTERM");
	assert.equal(await logged("SIGTERM received"), true, "the wrapper handled the TERM at the gate");
	writeFileSync(gate, "");
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.failure, jobFile(p, id, "result")], ["done", null, "all done"]);
});

// T-03, R-087 (b): the test gate has no bound of its own, so a spawner's environment on the seat that held the knob
// would hold every job's end until `limen stop` (the R-087 note of `plan.md`). The gate file exists, so a gate that is
// read logs its wait and opens at once; outside test mode the knob is not read and nothing is logged.
test("the end gate of LIMEN_END_GATE holds a wrapper's end only in test mode", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-end-gate-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const [gate, outside, inside] = [join(folder, "gate"), join(folder, "outside"), join(folder, "inside")] as const;
	writeFileSync(gate, "");
	mkdirSync(outside);
	mkdirSync(inside);
	withEnvironment(t, { LIMEN_END_GATE: gate, LIMEN_TEST_MODE: "0" });
	await endGate(outside);
	process.env.LIMEN_TEST_MODE = "1";
	await endGate(inside);
	const log = (dir: string) => (existsSync(join(dir, "log")) ? readFileSync(join(dir, "log"), "utf8") : "");
	assert.deepEqual([log(outside), log(inside).includes(`engine ended; waiting for the test gate ${gate}`)], ["", true]);
});

// A-020, R-026 Deviation 1: the KILL after the grace goes to the engine's pid, not to the group the wrapper leads, so the
// wrapper lives on to record the end; the KILL leaves its result in the log (T-01). The grace is a timer on the job's
// clock (R-264), armed before the wrapper logs the TERM it forwarded: a move of the clock past it brings the KILL, and a
// clock that stops reading ends it at once, the clock's failure kept as the job's side failure (R-264 Decision 3 (a)).
// Both engines ignore the TERM; the clock breaks once the first job ended, so only the second job's timers wait on it.
test("an engine that ignores the TERM its wrapper forwards is killed once the job's clock passes the grace, and a clock that fails in the grace is the job's side failure", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const [passed, broken] = [spawnJob(p, "deaf\nblock"), spawnJob(p, "deaf\nblock")];
	for (const id of [passed, broken]) {
		await blocked(p, id, t.signal);
	}
	const engine = engineEvents(jobDir(p, passed)).find(({ event }) => event === "pid")?.pid;
	const forwarded = async (id: string) => {
		signalWrapper(p, id, "SIGTERM");
		await logged(p, id, "] SIGTERM received; TERM sent to process group", t.signal);
	};
	await forwarded(passed);
	await advanceClock(p, GRACE_MS);
	assert.equal(await endsWithin(p, passed), true, "the job ends after the grace");
	await forwarded(broken);
	const failure = await breakClock(p);
	assert.equal(await endsWithin(p, broken), true, "the job ends once its clock failed");
	const grace = jobRecord(p, broken)?.sideFailures.find(({ channel }) => channel === "the forwarded TERM's grace");
	assert.deepEqual(
		[
			jobRecord(p, passed)?.failure?.detail,
			sigtermEvents(p, passed),
			jobFile(p, passed, "log").includes(`TERM grace elapsed; KILL sent to engine ${engine}`),
			grace?.message.startsWith(failure),
		],
		["killed by SIGTERM", ["sigterm ignored"], true, true],
	);
});

// A-020: no TERM disarms a limit, so a limit reached during the TERM's grace ends the job with its own failure; the
// first finisher wins (A-019). The engine starts the tools that reach the cap only on the TERM its wrapper forwards, so
// the TERM comes first by the order of events, not by time (z. 17, T-31 (4)); the grace stands on the project's clock,
// which the test does not move, and the engine ends on the exhaustion's TERM.
test("a TERM to the job's wrapper disarms no limit: a tool cap reached during its grace ends the job failed, kind tool-cap", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeLimits(p.root, { toolCalls: 2 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "tools-on-term 2\nblock");
	await blocked(p, id, t.signal);
	signalWrapper(p, id, "SIGTERM");
	assert.equal(await endsWithin(p, id), true, "the tool cap ends the job");
	const log = jobFile(p, id, "log");
	const [termed, limit] = [log.indexOf("SIGTERM received"), log.indexOf("tool-call cap reached after 2 calls")];
	assert.deepEqual(
		[jobRecord(p, id)?.failure?.kind, termed >= 0 && termed < limit],
		["tool-cap", true],
		"the TERM came first, then the tool cap ended the job",
	);
});

// A-052: an engine that a signal ends, with no stop request in the record, fails with the signal's name; before, a
// SIGKILL read as a stop and any other signal lost its name ("worker exited with code unknown").
test("an engine that dies by SIGKILL or SIGSEGV with no stop request ends its job failed, kind signal, with the signal's name", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const signals = ["SIGKILL", "SIGSEGV"];
	const ids = signals.map((signal) => spawnJob(p, `die ${signal}`));
	const failed = (signal: string) => ({ kind: "signal", detail: `killed by ${signal}`, resetAt: null });
	assert.deepEqual(
		ids.map((id) => [waitJob(p, id), jobRecord(p, id)?.failure]),
		signals.map((signal) => ["failed", failed(signal)]),
	);
});

// A-052: the kernel's OOM killer ends a process by SIGKILL, and the job scope's memory.events counts it (R-026).
test("an engine killed by SIGKILL in a scope whose memory.events counts an OOM kill ends its job failed, kind oom", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block\ndie SIGKILL");
	await blocked(p, id, t.signal);
	const cgroup = jobRecord(p, id)?.scope?.cgroup;
	assert.ok(cgroup, "the record names the job's scope");
	const events = join(p.env.LIMEN_CGROUP_ROOT ?? "", cgroup, "memory.events");
	writeFileSync(events, "low 0\nhigh 0\nmax 0\noom 1\noom_kill 1\n");
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(
		[jobRecord(p, id)?.failure, jobRecord(p, id)?.scope?.oomKills],
		[{ kind: "oom", detail: "killed by SIGKILL", resetAt: null }, 1],
	);
});

/** The cpu.stat of the job `id`'s scope in the tests' systemd (test/test-project.ts), which its systemd-run wrote. */
function cpuStat(p: TestProject, id: string): string {
	const cgroup = jobRecord(p, id)?.scope?.cgroup;
	assert.ok(cgroup, "the record names the job's scope");
	return join(p.env.LIMEN_CGROUP_ROOT ?? "", cgroup, "cpu.stat");
}

/** Writes `usage` microseconds as the CPU time of the cpu.stat at `path` whole, as the kernel's never reads half. */
function writeUsage(path: string, usage: number): void {
	writeFileSync(`${path}.next`, `usage_usec ${usage}\nuser_usec 0\nsystem_usec 0\n`);
	renameSync(`${path}.next`, path);
}

/**
 * The job `id` of `p` once its engine runs the tool of `idle`: the wrapper logs the tool's line as it starts. The wait
 * ends with the test of `signal`.
 */
async function toolPending(p: TestProject, id: string, signal: AbortSignal): Promise<void> {
	await until(jobDir(p, id), () => jobFile(p, id, "log").split("\n").includes("bash sleep 600"), signal);
}

// A-059: the stall rule read the engine's process tree with ps, so what the tool waited on outside that tree did not
// count; it reads the whole scope now. The window passes by the project's clock (R-264): the test moves it once a tick
// has read the pending tool, which the scope's reads show (`servedScope`).
test("a job whose tool waits while its scope's CPU time stands still ends failed, kind stall, after the window", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "idle");
	await toolPending(p, id, t.signal);
	const scope = servedScope(t, p, id, 0);
	await scope.ticked();
	await advanceClock(p, WINDOW_MS);
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(jobRecord(p, id)?.failure, {
		kind: "stall",
		detail: `stalled tool bash sleep 600: scope CPU idle and no tool progress for ${WINDOW_MS / 1000}s`,
		resetAt: null,
	});
});

// E-19, R-108: Pi runs the tools of one message at once, so a write can end while a `sleep` of its message still runs;
// the wrapper kept one activity, which that end set to `wait`, so the rule left the `sleep` alone and only the job's
// time limit ended it. The wrapper logs `wait` at the write's end, so the ticks after it read the bash call alone.
test("a job whose write ends while a bash tool of its message waits on an idle scope ends failed, kind stall, naming the bash tool", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "parallel");
	const writeEnded = () => {
		const lines = jobFile(p, id, "log").split("\n");
		const bash = lines.indexOf("bash sleep 600");
		return bash >= 0 && lines.indexOf("wait", bash) > bash;
	};
	await until(jobDir(p, id), writeEnded, t.signal);
	const scope = servedScope(t, p, id, 0);
	await scope.ticked();
	await advanceClock(p, WINDOW_MS);
	assert.equal(waitJob(p, id), "failed");
	assert.deepEqual(jobRecord(p, id)?.failure, {
		kind: "stall",
		detail: `stalled tool bash sleep 600: scope CPU idle and no tool progress for ${WINDOW_MS / 1000}s`,
		resetAt: null,
	});
});

/**
 * The CPU time a working build adds to its job's scope at each of the wrapper's reads (`servedScope`): more than the
 * 2 % of the default window that the stall rule calls idle (stall-idle-percent), so a window that holds a read is never
 * idle, however the test moves the clock.
 */
const BUILD_STEP_US = (limitValue("stall-idle-percent") / 100) * WINDOW_MS * 1_000 * 3;

// A-059: a tool that waits on a build that works in the job's scope, detached from the tool or not, keeps the job. Both
// tools wait at the clock's time once a tick of each has read them, and the test moves the clock past the window: the
// idle job stalls, and a tick of the busy job after that move finds its scope's CPU time grown (T-31 (4), R-264).
test("a job whose scope's CPU time grows while its tool waits, as a background build's does, is not ended by the stall rule", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const busy = spawnJob(p, "idle");
	await toolPending(p, busy, t.signal);
	const build = servedScope(t, p, busy, BUILD_STEP_US);
	const idle = spawnJob(p, "idle");
	await toolPending(p, idle, t.signal);
	const still = servedScope(t, p, idle, 0);
	await Promise.all([build.ticked(), still.ticked()]);
	await advanceClock(p, WINDOW_MS);
	await jobEnded(p, idle, t.signal);
	await build.ticked();
	assert.deepEqual(
		[jobRecord(p, idle)?.failure?.kind, jobState(p, busy), jobFile(p, busy, "log").includes("stalled tool")],
		["stall", "running", false],
	);
});

// M-09: the wrapper samples its scope's CPU time at every tick from the engine's start, also while no tool runs, and
// writes the largest rate at its end; until then the record holds null, as a job another process ends keeps it. A rate
// counts only over half a tick or more (review round 2, G1), so the test takes `cpu.stat` away until a tick has logged
// its failed read: the first read of the raised value then lies at least a tick after the last read before, by the
// order of events (T-31 (4)).
test("a job's record holds the peak CPU share of its scope: null while it runs, and at its end the whole machine for more CPU time than the machine has", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	await blocked(p, id, t.signal);
	const running = jobRecord(p, id)?.scope?.cpuPeakPercent;
	const stat = cpuStat(p, id);
	rmSync(stat);
	const unread = `scope CPU unavailable: ${stat} is missing`;
	assert.equal(await within(jobDir(p, id), () => jobFile(p, id, "log").includes(unread), END_BOUND_MS), true);
	// A million CPU seconds within the job's run is more than any machine gives in it, so the rate is all of it.
	writeUsage(stat, 10 ** 12);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
	assert.deepEqual([running, jobRecord(p, id)?.scope?.cpuPeakPercent], [null, 100]);
});

// R-036 review round 2, G1: a pair of samples closer than half a tick gives no rate, so the samples at the start and at
// the end of an engine run shorter than that leave the peak null. A tick of ten minutes makes the run shorter.
test("a job whose engine runs for less than half a tick keeps a null peak CPU share", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done", [], { env: { LIMEN_STALL_TICK_MS: String(10 * 60_000) } });
	assert.equal(waitJob(p, id), "done");
	assert.equal(jobRecord(p, id)?.scope?.cpuPeakPercent, null);
});

// T-01, (d) of R-036: a read of the scope's CPU time that fails ends no job and is never silent.
test("a job whose scope's cpu.stat is gone while its tool waits gets the stall's uncertainty note, which clears once the file reads again", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "idle");
	await toolPending(p, id, t.signal);
	const stat = cpuStat(p, id);
	const kept = readFileSync(stat, "utf8");
	rmSync(stat);
	const text = `tool stall observation uncertain: scope CPU unavailable: ${stat} is missing`;
	const noted = await within(jobDir(p, id), () => jobRecord(p, id)?.advisory?.text === text, END_BOUND_MS);
	const source = jobRecord(p, id)?.advisory?.source;
	writeFileSync(stat, kept);
	const cleared = await within(jobDir(p, id), () => jobRecord(p, id)?.advisory === null, END_BOUND_MS);
	assert.deepEqual([noted, source, cleared, jobState(p, id)], [true, "stall", true, "running"]);
});

// T-01, R-036 review round 1, F1: the sample at the engine's end dropped a failed read. The test gate LIMEN_END_GATE
// (D-029) holds the wrapper after its engine ended and its ticks stopped, so the file is gone only for that sample, by
// the order of events (T-31 (4)).
test("a read of the scope's CPU time that fails at the engine's end is logged once with the stall's words, and sets no note", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const gate = join(p.parent, "end-gate");
	const id = spawnJob(p, "say all done", [], { env: { LIMEN_END_GATE: gate } });
	const waiting = "engine ended; waiting for the test gate";
	assert.equal(await within(jobDir(p, id), () => jobFile(p, id, "log").includes(waiting), END_BOUND_MS), true);
	const stat = cpuStat(p, id);
	rmSync(stat);
	writeFileSync(gate, "");
	assert.equal(waitJob(p, id), "done");
	const line = `tool stall observation uncertain: scope CPU unavailable: ${stat} is missing`;
	const lines = jobFile(p, id, "log").split("\n");
	assert.deepEqual([lines.filter((each) => each.endsWith(`] ${line}`)).length, jobRecord(p, id)?.advisory], [1, null]);
});

// T-01, R-235 (N4): the sample at the engine's end awaited its log line with no catch, so a failed read and a failed log
// append at once rejected the wrapper, and a job whose engine exited 0 ended failed, kind internal. The test gate
// LIMEN_END_GATE (D-029) holds the wrapper after its engine ended, so cpu.stat and the log break only for its end, by the
// order of events (T-31 (4)); a folder in the log's place fails every append, also for root.
test("a job whose engine exits 0 while the end's sample read and the log append both fail ends done, with its side failures in record.json and limen show", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const gate = join(p.parent, "end-gate");
	const id = spawnJob(p, "say all done", [], { env: { LIMEN_END_GATE: gate } });
	const waiting = "engine ended; waiting for the test gate";
	assert.equal(await within(jobDir(p, id), () => jobFile(p, id, "log").includes(waiting), END_BOUND_MS), true);
	rmSync(cpuStat(p, id));
	const log = join(jobDir(p, id), "log");
	rmSync(log);
	mkdirSync(log);
	writeFileSync(gate, "");
	assert.equal(waitJob(p, id), "done");
	const side = jobRecord(p, id)?.sideFailures ?? [];
	const shown = limen(p, ["show", id]).stdout;
	assert.deepEqual(
		{
			channels: [...new Set(side.map(({ channel }) => channel))],
			eisdir: side.every(({ message }) => message.startsWith("EISDIR")),
			shown: shown.includes("side-failures") && shown.includes("scope samples: EISDIR"),
		},
		{ channels: ["scope samples", "log"], eisdir: true, shown: true },
		shown,
	);
});

// T-01, R-235: the deadline steer's failed write went only to a log line. Every entry number is taken before the steer
// comes at 80 % of the limit, so its write refuses, and the timeout ends the job after it: the test moves the clock to
// the steer, waits for its side failure's line, and then moves it past the timeout, so the order is the test's
// (T-31 (4), R-264).
test("a deadline steer whose write fails is a side failure that the job's record holds with its end", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	mkdirSync(join(jobDir(p, id), "steer", "delivered", "9999"), { recursive: true });
	await limitsArmed(p, id, t.signal);
	await advanceClock(p, STEER_MS);
	await logged(p, id, "] side failure: deadline steer: ", t.signal);
	const steered = jobState(p, id);
	await advanceClock(p, TIMEOUT_MS - STEER_MS);
	assert.equal(waitJob(p, id), "failed");
	const record = jobRecord(p, id);
	assert.deepEqual(
		[
			steered,
			record?.failure?.kind,
			record?.sideFailures.map(({ channel, message }) => [channel, message.includes("every entry number up to 9999")]),
		],
		["running", "timeout", [["deadline steer", true]]],
	);
});

// R-264 Decision 3 (a), R-258 review round 1 note 2: a clock file that stopped reading threw in the wrapper's watch of
// it, an uncaught exception that ended the wrapper with no end of its job; the time limit's owner ends the job now.
test("a test project's clock that stops holding a number while a job runs ends the job failed, kind internal, naming the clock's file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	await limitsArmed(p, id, t.signal);
	const failure = await breakClock(p);
	assert.equal(waitJob(p, id), "failed");
	const end = jobRecord(p, id)?.failure;
	assert.deepEqual([end?.kind, end?.detail.startsWith(failure)], ["internal", true]);
});

// A-052: only a stop request in the record makes a stop, also before the engine starts; a TERM without one fails the job.
test("a TERM to a queued job's wrapper with no stop request ends the job failed, killed by SIGTERM while queued, and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// Below the start gate's 25% CPU idle, so the job waits in the queue and starts no engine.
	writeStartReading(p, { cpuIdle: 10, memoryFree: 80 });
	const id = spawnJob(p, "say queued");
	await until(jobDir(p, id), () => jobFile(p, id, "log").includes("] queued: CPU 10% idle"), t.signal);
	signalWrapper(p, id, "SIGTERM");
	assert.equal(await endsWithin(p, id), true, "the job ends after the TERM");
	assert.deepEqual(
		[jobRecord(p, id)?.failure, jobFile(p, id, "fake-argv.json")],
		[{ kind: "signal", detail: "killed by SIGTERM while queued", resetAt: null }, ""],
	);
});

// A-020: the forwarded TERM reaches the --prepare command, which runs in the wrapper's group, and no engine starts after
// the TERM; with no stop request in the record the job fails (A-052).
test("a TERM to the job's wrapper during its setup with no stop request ends the job failed, killed by SIGTERM during setup, and starts no engine", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say never", ["--prepare", "touch prepare-started; exec sleep 600"]);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await until(worktree, () => existsSync(join(worktree, "prepare-started")), t.signal);
	signalWrapper(p, id, "SIGTERM");
	assert.equal(await endsWithin(p, id), true, "the job ends after the TERM");
	assert.deepEqual(
		[jobRecord(p, id)?.failure, jobFile(p, id, "fake-argv.json")],
		[{ kind: "signal", detail: "killed by SIGTERM during setup", resetAt: null }, ""],
	);
});
