// S3 · finish and wake. Every way a job ends records one terminal state, and the project's coordinator is woken exactly
// once (A-033). The coordinator is the fake engine running the real hook/wake.ts under PI_SESSION_ID, a child of this
// process, which the project's registration names; its fake-events.jsonl holds every wake it received. Absence is
// proved by order, never by waiting: a session confirms a wake by moving its claim to notify/delivered/<session>, and
// no listener injects that wake again afterwards, so once the delivered record exists every wake the job will cause is
// already recorded.
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { outputText } from "./final-line.ts";
import {
	engineEvents,
	FINAL,
	git,
	jobDir,
	jobFile,
	jobRecord,
	jobState,
	limen,
	loggedAt,
	type Plant,
	plant,
	registerThisProcess,
	release,
	republish,
	spawnJob,
	spawnWords,
	startedJob,
	until,
	waitJob,
	writeLimits,
	writeRoutes,
} from "./plant.ts";

const WAKE_HOOK = fileURLToPath(new URL("../hook/wake.ts", import.meta.url));
/** The flag each job takes; its route is its role's in the plant's routes file (R-152). */
const ROUTE = ["--detached"];
let p: Plant;
let coord = "";
const sessions: ChildProcess[] = [];

/**
 * A session of the project's coordinator: the fake engine with the real wake hook, a child of this process, which the
 * registration names, running `script` as PI_SESSION_ID `session`.
 */
function coordinator(name: string, session: string, script: string): string {
	const dir = join(p.parent, name);
	mkdirSync(dir);
	writeFileSync(join(dir, "task.md"), script);
	const args = ["--session-dir", join(dir, "session"), "--extension", WAKE_HOOK, `@${join(dir, "task.md")}`];
	const options = { cwd: p.root, env: { ...p.env, PI_SESSION_ID: session }, stdio: "ignore" } as const;
	sessions.push(spawn(p.pi, args, options));
	return dir;
}
/**
 * A detached job running the fake-engine `script`, spawned from a shell whose environment holds `env`, its task's first
 * line `name`, which the fake engine skips and Limen builds its label from, `<name> · worker` (R-067).
 */
function job(script: string, name: string, flags: readonly string[] = [], env: Record<string, string> = {}): string {
	return spawnJob(p, `${name}\n${script}`, [...ROUTE, ...flags], { env });
}
/** The wakes a session received for job `id`, with their position in its event record. */
function wakes(dir: string, id: string) {
	return engineEvents(dir).flatMap((event, index) =>
		event.text?.startsWith("Limen job") && event.text.includes(id) ? [{ ...event, index }] : [],
	);
}
/** Resolves once every job of `ids` has its wake delivered to `session`; the wait ends with the test of `signal`. */
const delivered = (ids: readonly string[], signal: AbortSignal, session = "coord") =>
	until(
		join(p.root, ".limen", "jobs"),
		() => ids.every((id) => existsSync(join(jobDir(p, id), "notify", "delivered", session))),
		signal,
	);
/** Each job woke the listeners of its session exactly once, and its wake names the job's label and recorded state. */
function wokeOnce(ids: Readonly<Record<string, string>>, listeners: readonly string[]): void {
	for (const [name, id] of Object.entries(ids)) {
		const [wake, ...extra] = listeners.flatMap((dir) => wakes(dir, id));
		assert.equal(extra.length, 0, `${name} woke its session once`);
		const named = wake?.text?.includes(jobRecord(p, id)?.label ?? "?") && wake.text.includes(jobState(p, id));
		assert.ok(named, `${name} wake names its label and state`);
	}
}

before(async () => {
	p = await plant();
	await registerThisProcess(p.root);
	coord = coordinator("coord", "coord", "block\n/limen off\nblock\n/limen on\nblock\n");
});
after(async () => {
	for (const session of sessions) {
		session.kill();
	}
	await p.cleanup();
});

test("a job that ends done, failed or on a provider error wakes its session once, with two listeners on that session", async (t) => {
	const second = coordinator("second", "coord", "block\n");
	const handoff = `${FINAL.line.replace("Note check:", "Report:")}\\n## Note check\\n- Hold: not proven. No run.\\n- Cap: proven. \`npm test\``;
	// The jobs that commit wait for their release until the last spawn: a finished job with unlanded work refuses a worker
	// spawn (A-001).
	const ids = {
		done: job(`block\ncommit\nfinish ${handoff}`, "a done"),
		failed: job("fail 7", "a failed"),
		provider: job(`block\nsay ${FINAL.line}\ncommit\nerror`, "a provider error"),
	};
	await Promise.all([release(jobDir(p, ids.done), t.signal), release(jobDir(p, ids.provider), t.signal)]);
	const states = Object.fromEntries(Object.entries(ids).map(([name, id]) => [name, waitJob(p, id)]));
	await delivered(Object.values(ids), t.signal);
	// Every wake is recorded now. The second listener ends, so only the coord session hears the next jobs.
	await release(second, t.signal);
	await until(second, () => engineEvents(second).some((event) => event.event === "exit"), t.signal);
	assert.deepEqual(states, { done: "done", failed: "failed", provider: "failed" });
	// T-31 (3): each end has the kind its detector set (A-016 (1)): a nonzero exit, and an engine error with no limit.
	assert.deepEqual(
		[jobRecord(p, ids.failed)?.failure?.kind, jobRecord(p, ids.provider)?.failure?.kind],
		["exit", "engine-error"],
	);
	// The first finish ends the job with its handoff; no check before it is sent (A-044).
	assert.equal(jobFile(p, ids.done, "log").includes("note check sent"), false);
	// A provider error after a commit fails the job (967ab4b recorded it as done) and keeps the commit on its branch.
	assert.equal(git(p.root, "rev-list", "--count", `main..${jobRecord(p, ids.provider)?.branch}`), "1");
	wokeOnce(ids, [coord, second]);
	const [failed = "", done = "", provider = ""] = [ids.failed, ids.done, ids.provider].map(
		(id) => [coord, second].flatMap((dir) => wakes(dir, id))[0]?.text,
	);
	assert.match(failed, /produced nothing/);
	assert.doesNotMatch(done, /produced nothing/);
	assert.equal(jobFile(p, ids.provider, "result"), FINAL.text); // stdout cut it inside letters of 2, 3 and 4 bytes
	// A-008: a wake is a header that names where the result is, never the text the job wrote in it.
	const result = (wake: string, id: string) => new RegExp(`\\nResult: \\S+/${id}/result, [\\d,]+ bytes; `).test(wake);
	assert.deepEqual([result(done, ids.done), result(provider, ids.provider)], [true, true]);
	// A-012, R-185: a done wake's one line on a land states its condition; no line tells the coordinator to land.
	const landing = done.split("\n").filter((line) => /\bland\b/i.test(line) && !line.startsWith("Land of job "));
	assert.deepEqual(
		[done.includes("## Note check"), provider.includes(FINAL.text), landing, /open checks/i.test(done)],
		[false, false, [], false],
	);
	// The next tests of this plant spawn workers, which these two commits would refuse.
	for (const id of [ids.done, ids.provider]) {
		const abandoned = limen(p, ["abandon", id]);
		assert.equal(abandoned.status, 0, abandoned.stderr);
	}
});

test("stop, timeout and a stalled tool each end a job once and wake its session once; 80% of a timeout steers once", async (t) => {
	await writeLimits(p.root, { prepare: "1s", toolStall: "2s", timeout: "2h" });
	// A reviewer's time limit is the reviewer's route's in the routes file, which no flag changes (A-059, R-152).
	await writeRoutes(p.root, { reviewer: { timeout: "3s" } });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	// A reviewer reviews its ticket's newest finished worker with unlanded work (R-181): the candidate, which ends while
	// the other two workers run, so neither takes its work over; it is abandoned at the end, since the next tests'
	// workers would take its work over.
	const [stopped, stall] = [job("block", "b stopped"), job("idle", "b stall", ["--prepare", "sleep 30"])];
	const candidate = job("commit", "b candidate");
	assert.equal(waitJob(p, candidate), "done");
	const ids = { stopped, timeout: job("block", "b timeout", ["--role", "reviewer"]), stall };
	t.after(() => assert.equal(limen(p, ["abandon", candidate]).status, 0));
	await until(jobDir(p, ids.stopped), () => existsSync(join(jobDir(p, ids.stopped), "fake-blocked-1")), t.signal);
	assert.equal(limen(p, ["stop", ids.stopped, "test stop"]).status, 0);
	const states = Object.fromEntries(Object.entries(ids).map(([name, id]) => [name, waitJob(p, id)]));
	assert.deepEqual(states, { stopped: "stopped", timeout: "failed", stall: "failed" });
	// T-31 (3): each end has the kind its detector set (A-016 (1)).
	assert.deepEqual(
		[jobRecord(p, ids.timeout)?.failure?.kind, jobRecord(p, ids.stall)?.failure?.kind],
		["timeout", "stall"],
	);
	// D-121: the wrapper takes the steer's text from the job's record.role; a reviewer's, which reviews a candidate whose
	// task lists the judgments since R-181, differs from the commit text of a record with no role, so a wrapper that
	// dropped the role fails here. The fake's job makes no tool call before its timeout, and the hook delivers an entry
	// only at a tool result or a turn's end (R-149), so the notice stays in the job's inbox, once.
	const inbox = join(jobDir(p, ids.timeout), "steer", "inbox");
	const text = "1 min left before the timeout: write your verdict and the judgments now.";
	assert.deepEqual(
		readdirSync(inbox).map((name) => readFileSync(join(inbox, name), "utf8")),
		[`${JSON.stringify({ from: "limen-deadline", text })}\n`],
	);
	assert.match(
		jobFile(p, ids.stall, "log"),
		/limits: ignored \.agents\/limen\/limits\.json: timeout: expected one of the fields prepare, toolStall, toolCalls, wakeGrace, handoffPercent, maxJobs, testLineCap, maxOpenDecisions, maxReviewRounds, gateCommand, qualityLandings or modules, got "2h"\n.*timed out after 1 s.*stalled tool bash sleep 600: scope CPU idle and no tool progress for 2s/s,
	);
	// One terminal line each; a stop logs two until F928 lands (stop.ts's 25 ms grace races the finalize).
	for (const id of [ids.timeout, ids.stall]) {
		assert.equal(jobFile(p, id, "log").match(/\] (?:done|failed|stopped):/g)?.length, 1, id);
	}
	await delivered([candidate, ...Object.values(ids)], t.signal);
	wokeOnce(ids, [coord]);
});

test("the tool cap of the project's limits file ends a job once and wakes its session once", async (t) => {
	// The later tests of this file run with the earlier limits, so a cap of one tool start ends with this test.
	const limits = join(p.root, ".agents/limen/limits.json");
	const earlier = readFileSync(limits, "utf8");
	t.after(async () => {
		writeFileSync(limits, earlier);
		await republish(p.root, p.env.LIMEN_COPY_ROOT);
	});
	await writeLimits(p.root, { toolCalls: 1 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	// The wrapper counts the tool start before the engine's exit, so the cap decides even when the engine ends first.
	const ids = { cap: job("tool ls\nsay capped", "b tool cap") };
	const state = waitJob(p, ids.cap);
	// Every wake is in before the first assertion, so a failure here leaves the coord session idle for the next test.
	await delivered(Object.values(ids), t.signal);
	const log = jobFile(p, ids.cap, "log");
	assert.deepEqual(
		[state, log.match(/\] failed: (tool-call cap reached after \d+ calls)/)?.[1], jobRecord(p, ids.cap)?.failure?.kind],
		["failed", "tool-call cap reached after 1 calls", "tool-cap"],
	);
	assert.equal(log.match(/\] (?:done|failed|stopped):/g)?.length, 1);
	wokeOnce(ids, [coord]);
});

test("wakes of jobs that end while muted arrive after /limen on, in one turn, each exactly once (F042)", async (t) => {
	await release(coord, t.signal, 1);
	await until(coord, () => existsSync(join(coord, "fake-blocked-2")), t.signal);
	const muted = [job("say one", "m one"), job("say two", "m two")];
	for (const id of muted) {
		assert.equal(waitJob(p, id), "done");
	}
	await release(coord, t.signal, 2);
	await delivered(muted, t.signal);
	const on = engineEvents(coord).findIndex(
		(event) => event.event === "notify" && event.text?.startsWith("limen wake on"),
	);
	assert.ok(on >= 0, "the session saw /limen on");
	const heard = muted.map((id) => wakes(coord, id));
	// Before 7e43d23 the batched turn confirmed only its last wake, and the first was injected again.
	assert.equal(heard.map((list) => list.length).join(), "1,1");
	const afterOn = heard.every(([wake]) => (wake?.index ?? -1) > on);
	assert.ok(afterOn, "muted wakes arrive only after /limen on");
	// Each is a follow-up custom message (E-16): the first opens a turn, and the second joins it.
	assert.equal(heard.map(([wake]) => wake?.event).join(), "followUp,followUp");
});

// A-033: a job's wake went to the session its spawn's shell named (PI_SESSION_ID), and a job of another session or of
// none reached this one only as a fallback after a grace, with a text that told it not to act.
test("a job spawned from another session's shell or from no session wakes the registered coordinator's session once", async (t) => {
	const ids = { other: job("say other", "o other", [], { PI_SESSION_ID: "other" }), none: job("say none", "o none") };
	for (const id of Object.values(ids)) {
		assert.equal(waitJob(p, id), "done");
	}
	await delivered(Object.values(ids), t.signal);
	wokeOnce(ids, [coord]);
});

// A-033: spawn recorded its shell's Pi session, Herdr tab and pane as the job's wake route; no record names one now.
test("a job spawned from another session's shell or from no session records no origin", async (t) => {
	const ids = [job("say other", "r other", [], { PI_SESSION_ID: "other" }), job("say none", "r none")];
	for (const id of ids) {
		assert.equal(waitJob(p, id), "done");
	}
	// Every wake is in before the assertion, so the coord session is idle for the next test.
	await delivered(ids, t.signal);
	assert.deepEqual(
		ids.map((id) => jobRecord(p, id)?.origin),
		Array(2).fill({ tab: null, pane: null, session: null }),
	);
});

/** The seat's start reading of the plant, which holds the gate at 10% CPU idle and opens it at 90%. */
const startReading = () => join(p.parent, "start-reading.json");
const HELD = '{"cpuIdle":10,"memoryFree":80}';
const OPEN = '{"cpuIdle":90,"memoryFree":80}';

test("a held gate starts its queued jobs by priority, then by queue time, and a dead wrapper or a stopped job ahead holds none", async (t) => {
	writeFileSync(startReading(), HELD);
	const [dead = "", stopped = ""] = ["q dead", "q stopped"].map((label) => job("say no", label, ["--priority", "1"]));
	const early = job("say early", "q early");
	const run = limen(p, ["spawn", ...spawnWords(p, "late\nsay late", ROUTE)], { env: { PI_SESSION_ID: "coord" } });
	const later = startedJob(run);
	assert.equal(
		outputText(run),
		`queued ${jobRecord(p, later)?.label}: CPU 10% idle (gate 25%), memory 80% free (gate 20%), 3 ahead\n${later}\nEnd your turn; Limen wakes you when the job ends.\n`,
	);
	const urgent = job("say urgent", "q urgent", ["--priority", "1"]);
	process.kill(jobRecord(p, dead)?.identity?.pid ?? 0, "SIGKILL");
	const stop = limen(p, ["stop", stopped, "not needed"]);
	assert.equal(stop.status, 0, stop.stderr);
	// The gate opens: urgent, the head by priority, starts first, then early and late by their time in the queue.
	writeFileSync(startReading(), OPEN);
	assert.equal([urgent, early, later].map((id) => waitJob(p, id)).join(), "done,done,done");
	const started = (id: string) => loggedAt(p, id, "start queue: started");
	assert.ok(started(urgent) < started(early) && started(early) < started(later), "priority, then queue time");
	// Every wake is in before the next test, so the coord session is idle for it.
	await delivered([urgent, early, later], t.signal);
});

test("a queued job tells its session once that it started, and then its finish wakes the session once", async (t) => {
	writeFileSync(startReading(), HELD);
	const heard = job("block", "n heard");
	writeFileSync(startReading(), OPEN);
	await until(jobDir(p, heard), () => existsSync(join(jobDir(p, heard), "notify/delivered/_start.coord")), t.signal);
	await release(jobDir(p, heard), t.signal);
	assert.equal(waitJob(p, heard), "done");
	await delivered([heard], t.signal);
	const wokeWith = wakes(coord, heard).map((wake) => wake.text?.includes(") started after "));
	assert.deepEqual(wokeWith, [true, false]);
});

// The start notice is its own receipt and comes first; a job that ended before its session heard it carries the line
// of its wait in the start queue, from its record, in its finish wake instead (R-051 Decision 7).
test("a queued job that ends before its session hears that it started carries the start in its one finish wake", async (t) => {
	sessions[0]?.kill("SIGSTOP"); // the coord session sleeps until the job has ended
	writeFileSync(startReading(), HELD);
	const ended = job("say ended", "n ended");
	writeFileSync(startReading(), OPEN);
	const state = waitJob(p, ended);
	sessions[0]?.kill("SIGCONT");
	assert.equal(state, "done");
	await delivered([ended], t.signal);
	const wokeWith = wakes(coord, ended).map((wake) => /\nStart queue: waited \d/.test(wake.text ?? ""));
	assert.deepEqual(wokeWith, [true]);
});
