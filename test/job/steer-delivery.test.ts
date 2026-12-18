// src/job/steer-delivery.ts: only the registered coordinator steers, a review job takes no steer, a steer goes into
// the job's inbox as one coordinator envelope, and a job that stops running or whose last entry number is taken after
// the steer's checks, or after their re-read, gets none.
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { steerJobs, steerOperation } from "../../src/job/steer-delivery.ts";
import { enqueueSteer } from "../../src/job/steer-inbox.ts";
import { validated } from "../../src/operation.ts";
import { type CommandText, LimenError } from "../../src/outcome.ts";
import { platform } from "../../src/platform/platform.ts";
import { withEnvironment } from "../environment.ts";
import { type Snapshot, snapshot } from "../snapshot.ts";
import { registerThisProcess, repository, writeRecord } from "../test-project.ts";

const ID = "2026-12-02-steer-1a2b3c4d";
/** The output of a steer that a test does not read. */
const QUIET: CommandText = { line: () => undefined, diagnostic: () => undefined };

/**
 * A Git project in the OS temporary folder with one running job of `role`, whose process is a sleeping child in a
 * process group of its own, as a job's engine is, and whose steering hook has marked its inbox ready; this process
 * runs in a login session of the account, no job's scope, and in no group. Both go after the test. Gives the root and
 * the job's folder.
 */
async function runningJob(
	t: TestContext,
	role: string,
): Promise<{ readonly root: string; readonly job: string; readonly child: ChildProcess }> {
	const root = await mkdtemp(join(tmpdir(), "limen-steer-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await repository(root);
	withEnvironment(t, {
		LIMEN_CGROUP: `/user.slice/user-${process.getuid?.() ?? 0}.slice/session-tests.scope`,
		LIMEN_GROUP_ID: "",
	});
	const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)"], { detached: true, stdio: "ignore" });
	t.after(() => child.kill("SIGKILL"));
	const info = await platform.processInfo(child.pid ?? 0);
	assert.ok(info.kind === "present", "the job's process is present");
	const identity = { pid: info.process.pid, born: info.process.born, bootId: platform.bootId() ?? null };
	const job = join(root, ".limen", "jobs", ID);
	await writeRecord(job, { state: "running", role, identity, startedAt: new Date().toISOString() });
	await mkdir(join(job, "steer", "inbox"), { recursive: true });
	await writeFile(join(job, "steer", "ready"), "1\n");
	return { root, job, child };
}

/** The failure `work` ends with, as its class, code and next; a work that succeeds fails the test. */
async function failureFrom(work: Promise<unknown>): Promise<readonly [string, string, string | null, string]> {
	const thrown = await work.then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.ok(thrown instanceof LimenError, `a LimenError, got ${String(thrown)}`);
	return [thrown.class, thrown.code, thrown.next, thrown.message];
}

// Gate 2 §2, A-028: any process of the account can run `limen steer`, so a steer is the registered coordinator's only
// by R-131's function; a group member runs in a job's scope, which the same function refuses.
test("NOT_COORDINATOR: a steer from a process that is no registered coordinator exits 1 before it writes, and leaves the snapshot identical", async (t) => {
	const { root } = await runningJob(t, "worker");
	const before = snapshot(root);
	const [kind, code, next, message] = await failureFrom(steerJobs({ word: ID }, "fix the test first", root, QUIET));
	assert.deepEqual(
		[kind, code, next, message.includes("no live registered coordinator"), snapshot(root)],
		["refused", "NOT_COORDINATOR", null, true, before],
	);
});

// A-028: a different focus for a reviewer is a new review with another brief, so the refusal names that way.
test("STEER_REVIEWER: the registered coordinator's steer of a running review job exits 1, names a new review with another brief, and leaves the snapshot identical", async (t) => {
	const { root } = await runningJob(t, "reviewer");
	await registerThisProcess(root);
	const before = snapshot(root);
	const [kind, code, next, message] = await failureFrom(steerJobs({ word: ID }, "also check the docs", root, QUIET));
	assert.deepEqual(
		[kind, code, next, message.includes("a new review with another brief"), snapshot(root)],
		["refused", "STEER_REVIEWER", null, true, before],
	);
});

// A-028: the hook delivers only an entry with a valid envelope, so `limen steer` writes one with its origin.
test("the registered coordinator's steer of a running worker writes one coordinator envelope into its inbox and names it", async (t) => {
	const { root, job } = await runningJob(t, "worker");
	await registerThisProcess(root);
	const lines: string[] = [];
	const out: CommandText = { line: (text) => lines.push(text), diagnostic: () => undefined };
	await steerJobs({ word: ID }, "  fix the test first\n", root, out);
	const inbox = join(job, "steer", "inbox");
	assert.deepEqual(
		[await readdir(inbox), await readFile(join(inbox, "0001"), "utf8"), lines],
		[["0001"], '{"from":"coordinator","text":"fix the test first"}\n', [`steered ${ID} · 0001`]],
	);
});

// T-38 (2): the steer's apply reads the job's process again under the job's lock, which the job's end takes as well, so
// a job whose process went after validate gets no envelope that no hook would ever read.
test("STATE_CHANGED: a steer whose job's process ended between validate and apply exits 3, names the same steer and leaves the snapshot identical", async (t) => {
	const { root, child } = await runningJob(t, "worker");
	await registerThisProcess(root);
	const again = `limen steer ${ID} 'fix the test first'`;
	const checked = await validated(steerOperation({ word: ID }, "fix the test first", root, again));
	const exited = once(child, "exit");
	child.kill("SIGKILL");
	await exited;
	const changed = snapshot(root);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: again });
	assert.deepEqual(snapshot(root), changed);
});

// T-38 (2): the steer's validate holds that the job has an entry number left, and its apply reads that again under the
// job's lock, so a deadline notice of the wrapper, which takes no lock of the job, that took the last number in between
// ends the steer before it writes.
test("STATE_CHANGED: a steer whose job's last entry number a notice took between validate and apply exits 3, names the same steer and leaves the snapshot identical", async (t) => {
	const { root, job } = await runningJob(t, "worker");
	await registerThisProcess(root);
	await mkdir(join(job, "steer", "delivered", "9998"), { recursive: true });
	const again = `limen steer ${ID} 'fix the test first'`;
	const checked = await validated(steerOperation({ word: ID }, "fix the test first", root, again));
	await enqueueSteer(job, "limen-deadline", "1 min left before the timeout: commit your work now.");
	const changed = snapshot(root);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: again });
	assert.deepEqual(snapshot(root), changed);
});

// T-38 (2), R-235 Decision 1: a deadline notice takes no lock of the job, so it can take the last entry number after the
// steer's re-read under that lock, inside apply. That is a fact that changed since the checks, not Limen's own fault
// (T-02), so the steer ends as a re-read that finds it ends, and its rerun refuses in validate.
test("STATE_CHANGED: a steer whose job's last entry number a notice took after the re-read under the job's lock exits 3, names the same steer and leaves the snapshot identical", async (t) => {
	const { root, job } = await runningJob(t, "worker");
	await registerThisProcess(root);
	await mkdir(join(job, "steer", "delivered", "9998"), { recursive: true });
	const again = `limen steer ${ID} 'fix the test first'`;
	const operation = steerOperation({ word: ID }, "fix the test first", root, again);
	const taken: Snapshot[] = [];
	// The runner calls apply once it has read every held fact again under the job's lock: the notice comes right there.
	// Both snapshots are taken while that lock is held, so its file is in each.
	const late: typeof operation = {
		...operation,
		apply: async (plan) => {
			await enqueueSteer(job, "limen-deadline", "1 min left before the timeout: commit your work now.");
			taken.push(snapshot(root));
			try {
				return await operation.apply(plan);
			} finally {
				taken.push(snapshot(root));
			}
		},
	};
	const checked = await validated(late);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: again });
	// Two snapshots: the re-read passed and the steer's own apply ran, after the notice.
	assert.deepEqual([taken.length, taken[1]], [2, taken[0]]);
});
