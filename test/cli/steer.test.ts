// `limen steer`: what a steer of a running job refuses and writes, and how its correction reaches the job's model.
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { JobRecord } from "../../src/job/record.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	engineEvents,
	engineViews,
	jobDir,
	jobFile,
	limen,
	liveProcess,
	pastArmedLimit,
	registerThisProcess,
	release,
	spawnJob,
	type TestProject,
	testProject,
	until,
	waitJob,
	within,
	writeRecord,
} from "../test-project.ts";

/** The job the refusal tests below steer. */
const ID = "2026-12-16-steer-1a2b3c4d";

/**
 * A test project whose registered coordinator this process is, so the `limen steer` a test runs, a child of this
 * process, is the registered coordinator's (gate 2 §2), with the job `ID`, a worker whose record says running with
 * `fields` over it: its process is a sleeping child in a process group of its own, as a job's engine is, which writes
 * nothing, and its steering hook has marked its inbox ready. The project and the child go after the test.
 */
async function steeredProject(
	t: TestContext,
	fields: Partial<JobRecord> = {},
): Promise<{ readonly p: TestProject; readonly dir: string; readonly child: ChildProcess }> {
	const p = await testProject();
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	const { child, identity } = await liveProcess(t);
	const dir = jobDir(p, ID);
	const startedAt = new Date().toISOString();
	await writeRecord(dir, { state: "running", role: "worker", identity, startedAt, ...fields });
	await mkdir(join(dir, "steer", "inbox"), { recursive: true });
	await writeFile(join(dir, "steer", "ready"), "1\n");
	return { p, dir, child };
}

// T-02: the correction is the steer's argument, so a blank one is a usage error, found before any job is read.
test("STEER_EMPTY: a steer whose message is blank exits 2 and leaves the snapshot identical", async (t) => {
	const { p } = await steeredProject(t);
	const before = snapshot(p.root);
	const run = limen(p, ["steer", ID, "  "]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[2, { class: "usage", code: "STEER_EMPTY", next: null }, before],
		run.stderr,
	);
});

// A-028: only a running job's steering hook reads its inbox, so an envelope for an ended job would never be read.
test("JOB_NOT_RUNNING: a steer of a job that ended exits 1, names its state, and leaves the snapshot identical", async (t) => {
	const { p } = await steeredProject(t, { state: "done", finishedAt: new Date().toISOString() });
	const before = snapshot(p.root);
	const run = limen(p, ["steer", ID, "fix the test first"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[1, { class: "refused", code: "JOB_NOT_RUNNING", next: null }, `${ID} is already done; not steered\n`, before],
		run.stderr,
	);
});

// A record that says running whose process group is gone is a job no hook serves any more, which the seat sweep ends.
test("JOB_NOT_RUNNING: a steer of a running record whose process group is gone exits 1 and leaves the snapshot identical", async (t) => {
	const { p, child } = await steeredProject(t);
	const exited = once(child, "exit");
	child.kill("SIGKILL");
	await exited;
	const before = snapshot(p.root);
	const run = limen(p, ["steer", ID, "fix the test first"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "JOB_NOT_RUNNING", next: null },
			`${ID} is not running: its process group is gone; not steered\n`,
			before,
		],
		run.stderr,
	);
});

/** How long a steer waits for the steering hook's ready mark, 2 s on its clock (src/job/steer-delivery.ts). */
const READY_WAIT_MS = 2_000;

// R-231 → Risk: the steer waits up to 2 s for the hook's ready mark in its validate, which may wait but writes nothing.
// R-266: the wait ran on the machine's time, which the test waited out; the project's clock moves past it once armed.
test("STEER_NOT_READY: a steer of a running job whose steering hook never marked its inbox ready exits 1 after its wait and leaves the snapshot identical", async (t) => {
	const { p, dir } = await steeredProject(t);
	await rm(join(dir, "steer", "ready"));
	const before = snapshot(p.root);
	const run = await pastArmedLimit(p, ["steer", ID, "fix the test first"], READY_WAIT_MS, t.signal);
	assert.deepEqual(
		[run.armed, run.status, readOutcome(run), snapshot(p.root)],
		[true, 1, { class: "refused", code: "STEER_NOT_READY", next: null }, before],
		run.stderr,
	);
});

// A delivered or rejected entry keeps its number (src/job/steer-inbox.ts), so a job whose last number is taken never
// takes another steer and a rerun fails the same way: a refusal, which T-38 (1) lets arise only in validate (T-02).
test("STEER_INBOX_FULL: a steer of a job whose entry numbers are all taken exits 1, says no steer can reach it any more, and leaves the snapshot identical", async (t) => {
	const { p, dir } = await steeredProject(t);
	await mkdir(join(dir, "steer", "delivered", "9999"), { recursive: true });
	const before = snapshot(p.root);
	const run = limen(p, ["steer", ID, "fix the test first"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "STEER_INBOX_FULL", next: null },
			`no steer can reach ${ID} any more: every entry number up to 9999 is taken, and a delivered or rejected entry keeps its number\n`,
			before,
		],
		run.stderr,
	);
});

// D-076: the steer's success test. A-028: the correction goes into the job's inbox as the coordinator's envelope, under
// the next free number, which the steer names; the job's steering hook delivers it, which the tests below prove.
test("limen steer: a steer of a running worker writes the correction as its inbox's first entry and names that entry", async (t) => {
	const { p, dir } = await steeredProject(t);
	const run = limen(p, ["steer", ID, "fix the test first"]);
	const inbox = join(dir, "steer", "inbox");
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), readdirSync(inbox), readFileSync(join(inbox, "0001"), "utf8")],
		[
			0,
			{ class: "ok", code: null, next: null },
			`steered ${ID} · 0001\n`,
			["0001"],
			`${JSON.stringify({ from: "coordinator", text: "fix the test first" })}\n`,
		],
		run.stderr,
	);
});

/** The text of each steer the fake engine in `dir` received, in order. */
const steers = (dir: string) => engineEvents(dir).flatMap((entry) => (entry.event === "steer" ? [entry.text] : []));

// A-028: the hook names a steer's origin first, so the worker reads the coordinator's text as its correction. The fake's
// task makes no tool call, so its one turn ends with none, where the hook sends each pending steer (R-149).
test("a running worker gets each coordinator steer once, in order, as a coordinator correction; an ended one refuses a late steer and writes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block", ["--detached"]);
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await registerThisProcess(p.root);
	for (const text of ["one", "two"]) {
		assert.equal(limen(p, ["steer", id, text]).status, 0);
	}
	await release(dir, t.signal);
	assert.equal(waitJob(p, id), "done");
	// The engine has exited, so every delivery it will ever get is recorded; each is its inbox text after its origin,
	// since the appendix that asked to log a change in the task note is cut (A-044).
	assert.deepEqual(steers(dir), ["Coordinator correction: one", "Coordinator correction: two"]);
	const before = readdirSync(join(dir, "steer"), { recursive: true }).sort();
	const late = limen(p, ["steer", id, "late"]);
	assert.equal(late.status, 1);
	assert.deepEqual(readdirSync(join(dir, "steer"), { recursive: true }).sort(), before);
});

// A-028, R-053 → Migration: an entry another process wrote by hand, or plain text an older run left, never reaches the
// model; it is kept in steer/rejected with a line in the job's log, and the steers after it still arrive. The steer
// test above owns the delivered text (T-29 (3)).
test("an inbox entry without a valid envelope never reaches a running worker's model: it moves to steer/rejected with a log line, and the next steer arrives", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await registerThisProcess(p.root);
	// Written beside the inbox and moved in whole, so the hook never reads it half-written.
	writeFileSync(join(dir, "steer", "plain"), "check the logs\n");
	renameSync(join(dir, "steer", "plain"), join(dir, "steer", "inbox", "0001"));
	// Bounded, so a hook that delivers the entry instead fails the test rather than holding it open.
	const moved = await within(dir, () => existsSync(join(dir, "steer", "rejected", "0001")), 10_000);
	assert.equal(moved, true, "the entry is in steer/rejected");
	assert.equal(limen(p, ["steer", id, "after"]).status, 0);
	await release(dir, t.signal);
	assert.equal(waitJob(p, id), "done");
	const line = 'steer rejected: steer/inbox/0001: expected JSON, got "check the logs"; moved to steer/rejected/0001';
	// One steer reached the engine, at the end of its turn with no tool call, and the hook delivered entry 0002, the one
	// `limen steer` wrote.
	assert.deepEqual(
		{
			steers: steers(dir).length,
			delivered: readdirSync(join(dir, "steer", "delivered")),
			rejected: readFileSync(join(dir, "steer", "rejected", "0001"), "utf8"),
			logged: jobFile(p, id, "log").includes(`] ${line}\n`),
		},
		{ steers: 1, delivered: ["0002"], rejected: "check the logs\n", logged: true },
	);
});

// R-149, D-207 (1): the bridge 5.0.3 hands a running query only the tool results after the model's last message and
// holds a user message to the query's end, so a steer sent while the worker works ends its next tool result, after the
// tool's own output, and the model reads it in the same query (T-31 (1): the fake's view under the bridge).
test("a steer sent while a worker works reaches its model at the end of its next tool result, with no message", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "tool true\nblock\ntool true");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await registerThisProcess(p.root);
	assert.equal(limen(p, ["steer", id, "one"]).status, 0);
	await release(dir, t.signal);
	assert.equal(waitJob(p, id), "done");
	// The model's last call answers the second tool call, so its view ends with that call's result.
	const result = engineViews(dir).at(-1)?.messages.at(-1);
	assert.deepEqual(
		{ result, steers: steers(dir) },
		{
			result: {
				role: "tool",
				text: ["(no output)", "Coordinator correction: one"],
				tools: ["mcp__custom-tools__bash"],
			},
			steers: [],
		},
	);
});
