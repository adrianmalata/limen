// src/job/wake-delivery.ts: the notify/ record of who heard a job: its claims, its slots, its attempts and its log.
import assert from "node:assert/strict";
import {
	chmodSync,
	existsSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import test, { type TestContext } from "node:test";
import { emptyRecord, type JobRecord, serialized } from "../../src/job/record.ts";
import {
	appendWakeLog,
	claimDelivery,
	claimMarker,
	claimSlots,
	completionOwed,
	deliveredSlots,
	receiptFamily,
	recordUnconfirmed,
	recoverClaims,
	refreshClaim,
} from "../../src/job/wake-delivery.ts";
import { LimenError } from "../../src/outcome.ts";
import type { SideError } from "../../src/side.ts";

/** A job folder in the OS temporary folder, removed after the test. */
function jobFolder(t: TestContext): string {
	const job = mkdtempSync(join(tmpdir(), "limen-wake-delivery-"));
	t.after(() => rmSync(job, { recursive: true, force: true }));
	return job;
}

// A temp of src/atomic-write.ts sits beside its target until the rename or link; a leftover one, after a crash, stays.
test("deliveredSlots does not take the temp of a delivery write for a delivered slot", (t) => {
	const job = jobFolder(t);
	mkdirSync(join(job, "notify", "delivered"), { recursive: true });
	writeFileSync(join(job, "notify", "delivered", "_advisory.1"), "");
	writeFileSync(join(job, "notify", "delivered", "session-a.4242.9f3c.tmp"), "");
	assert.deepEqual(deliveredSlots(job), ["_advisory.1"]);
});

// The D-092 note: one family per job made a heard queue diagnosis hold back a later stall note in the same session.
// The slots written before R-036 (`_advisory.<session>`, and `_uncertainty.` before R-005) stay advisory receipts of no
// source, never a completion's.
test("receiptFamily gives each advisory source its own family, an older advisory slot the family of no source, and the others theirs", () => {
	const slots = [
		"_advisory.queue.s1",
		"_advisory.stall._fallback",
		"_advisory.s1",
		"_uncertainty.s1",
		"_start.s1",
		"s1",
	];
	assert.deepEqual(slots.map(receiptFamily), [
		"_advisory.queue",
		"_advisory.stall",
		"_advisory",
		"_advisory",
		"_start",
		"_completion",
	]);
});

/** A sink of a delivery's side failures that the test does not watch. */
const UNWATCHED = { add() {} };
/** Callbacks of a delivery that the test does not watch. */
const QUIET = { failures: UNWATCHED, blocked() {}, protected: () => false, pending() {}, accepted() {}, released() {} };

// The D-092 note: the attempt counter's family is per source, so the queue's failed wakes do not spend the stall's.
test("an advisory source whose two attempts went unconfirmed does not stop the delivery of another source's", (t) => {
	const job = jobFolder(t);
	const queue = join(job, "notify", "claims", "_advisory.queue.s1");
	for (let attempt = 0; attempt < 2; attempt += 1) {
		mkdirSync(queue, { recursive: true });
		recordUnconfirmed(queue, UNWATCHED);
	}
	const sent: string[] = [];
	const routed = claimDelivery(
		job,
		"_advisory.stall.s1",
		() => true,
		() => {
			sent.push("stall");
		},
		QUIET,
	);
	assert.deepEqual([existsSync(join(queue, "blocked")), routed, sent], [true, true, ["stall"]]);
});

/** A finished job's folder of `job` that the project's coordinator could be woken of: its record and its ready mark. */
function finishedJob(job: string, fields: Partial<JobRecord> = {}): JobRecord {
	const record: JobRecord = { ...emptyRecord(basename(job)), state: "done", finishedAt: "2026-12-02T14:00:00.000Z" };
	const written = { ...record, ...fields };
	mkdirSync(join(job, "notify"), { recursive: true });
	writeFileSync(join(job, "record.json"), serialized(written));
	writeFileSync(join(job, "notify", "ready"), "1\n");
	return written;
}

// R-132 Decision 10 (F3): land and abandon are the coordinator's own acts on a job, yet its end still counted as owed,
// so a start summary and the no-coordinator alert could name it.
test("completionOwed owes a finished job's wake, and not once its record holds landed or abandoned", (t) => {
	const job = jobFolder(t);
	const owed = completionOwed(job, finishedJob(job));
	const landed = completionOwed(job, finishedJob(job, { landed: { sha: "a1b2c3d", at: "2026-12-02T15:00:00.000Z" } }));
	const abandoned = finishedJob(job, {
		abandoned: { branch: "limen/abandon/x", commit: "a1b2c3d", at: "2026-12-02T15:00:00.000Z" },
	});
	assert.deepEqual([owed, landed, completionOwed(job, abandoned)], [true, false, false]);
});

// R-070 Decision 3: the wake waits for a review's filing as it waits for a pending criteria run, so it comes once and
// names the file, and the record's change reopens it.
test("completionOwed does not owe a finished reviewer's wake while its filing is pending, and owes it once it is filed or not filed", (t) => {
	const job = jobFolder(t);
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-12-07T10:00:00.000Z" } as const;
	const endedAt = "2026-12-07T10:00:05.000Z";
	const filings: readonly NonNullable<JobRecord["filing"]>[] = [
		{ outcome: "pending", reason: null, runner },
		{ outcome: "pending", reason: "a hook rejected it (HOOK_REJECTED)", runner },
		{
			outcome: "filed",
			path: "spec/features/active/F001-demo/review-1.md",
			commit: "0123456789abcdef0123456789abcdef01234567",
			runner,
			endedAt,
		},
		{ outcome: "not filed", reason: "its runner ended twice", runner: { ...runner, starts: 2 }, endedAt },
	];
	const owed = filings.map((filing) => completionOwed(job, finishedJob(job, { role: "reviewer", filing })));
	assert.deepEqual(owed, [false, false, true, true]);
});

// R-134 Decision 15 (F5), R-052 Decision 8: a log with a second name is another file's too, which a job can name.
test("BAD_DATA: a wake's log line is refused for a log with a second name, and neither name's file changes", (t) => {
	const job = jobFolder(t);
	const other = join(job, "a-file-of-the-project");
	writeFileSync(other, "kept\n");
	linkSync(other, join(job, "log"));
	assert.throws(
		() => appendWakeLog(job, "dropped duplicate wake for s1"),
		(error: unknown) => error instanceof LimenError && error.code === "BAD_DATA",
	);
	assert.equal(readFileSync(other, "utf8"), "kept\n");
});

// T-01: the log line of a counted attempt that could not be written was lost ("The allowance and retained claim remain
// authoritative if logging fails"), so nothing named it; the attempt still counts.
test("an unconfirmed attempt whose log line cannot be written is counted, and the log's failure reaches the sink", (t) => {
	const job = jobFolder(t);
	const claim = join(job, "notify", "claims", "s1");
	mkdirSync(claim, { recursive: true });
	mkdirSync(join(job, "log"));
	const failures: SideError[] = [];
	const stopped = recordUnconfirmed(claim, { add: (failure) => failures.push(failure) });
	assert.deepEqual(
		[
			stopped,
			readFileSync(join(job, "notify", "unconfirmed", "_completion"), "utf8"),
			failures.map(({ channel }) => channel),
		],
		[false, "1\n", ["wake log"]],
	);
});

// T-01, R-132 Decision 10 (F4): every error of the read counted as no delivery, so a folder the alerts' account cannot
// read made a delivered wake look owed.
test("deliveredSlots and claimSlots read a missing folder as none and throw BAD_DATA naming a folder they cannot read", (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root reads every folder");
		return;
	}
	const job = jobFolder(t);
	const none = [deliveredSlots(job), claimSlots(job)];
	const failures: string[] = [];
	for (const folder of ["delivered", "claims"]) {
		const path = join(job, "notify", folder);
		mkdirSync(path, { recursive: true });
		chmodSync(path, 0o000);
		try {
			(folder === "delivered" ? deliveredSlots : claimSlots)(job);
		} catch (error) {
			failures.push(error instanceof LimenError && error.code === "BAD_DATA" ? error.message : String(error));
		} finally {
			chmodSync(path, 0o755);
		}
	}
	assert.deepEqual(none, [[], []]);
	assert.deepEqual(
		failures.map((message) => message.startsWith(join(job, "notify"))),
		[true, true],
		failures.join("\n"),
	);
});

// A-129: the marker's temporary file was written and synced before the link found the marker there, in every sweep.
test("A-129: claimMarker answers false for a marker that exists in a folder that takes no write", (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root writes in every folder");
		return;
	}
	const job = jobFolder(t);
	const first = claimMarker(job, "herdr", "s1");
	const folder = join(job, "notify", "herdr");
	chmodSync(folder, 0o555);
	try {
		assert.deepEqual([first, claimMarker(job, "herdr", "s1")], [true, false]);
	} finally {
		// The folder's removal after the test needs it writable again.
		chmodSync(folder, 0o755);
	}
});

const SLOT = "coord";

/**
 * A job folder in the OS temporary folder whose wake `listen` claims for one session; a claim's age comes from its file
 * times, set with utimes, never by waiting.
 */
async function job(t: TestContext) {
	const dir = await mkdtemp(join(tmpdir(), "u4-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const claim = join(dir, "notify", "claims", SLOT);
	const events: string[] = [];
	let sends = 0;
	/** One listener's attempt; `send` may return a promise (a wake still being accepted) or throw (a rejected injection). */
	const listen = (name: string, send: () => void | Promise<void> = () => {}) =>
		claimDelivery(
			dir,
			SLOT,
			() => true,
			() => {
				sends += 1;
				return send();
			},
			{
				failures: UNWATCHED,
				blocked: () => events.push(`${name} blocked`),
				protected: () => false,
				pending: () => {},
				accepted: () => events.push(`${name} accepted`),
				released: () => events.push(`${name} released`),
			},
		);
	/** Moves the claim, and its heartbeat when asked, 31 seconds into the past: past the 30-second stale line. */
	const age = (heartbeat: boolean) => {
		const old = new Date(Date.now() - 31_000);
		if (heartbeat) {
			utimesSync(join(claim, "live"), old, old);
		}
		utimesSync(claim, old, old);
	};
	return { dir, claim, events, listen, age, sends: () => sends };
}

// A finished job's wake is claimed before it is injected, so two listeners on one session inject it once.
// regression: 7e43d23
test("a second listener never takes a live claim, even one aged past 30 seconds while its owner's heartbeat is fresh", async (t) => {
	const { claim, events, listen, age, sends } = await job(t);
	assert.deepEqual([listen("a"), listen("b")], [true, false]);
	refreshClaim(claim);
	age(false);
	assert.deepEqual([listen("b"), sends(), events], [false, 1, ["a accepted"]]);
});

test("a dead owner's claim is recovered: an unaccepted one is released, an accepted one spends one attempt and is delivered again", async (t) => {
	const { dir, claim, events, listen, age, sends } = await job(t);
	assert.ok(listen("a", () => Promise.withResolvers<void>().promise));
	age(false);
	assert.equal(listen("b"), true);
	refreshClaim(claim);
	age(true);
	assert.deepEqual([listen("c"), sends()], [true, 3]);
	assert.deepEqual(events, ["b released", "b accepted", "c released", "c accepted"]);
	assert.equal(readFileSync(join(dir, "notify", "unconfirmed", "_completion"), "utf8"), "1\n");
});

// regression: a14640f
test("after two unsuccessful attempts the claim stays blocked for a human and no listener retries it", async (t) => {
	for (const failure of ["rejected injection", "errored turn"]) {
		const { dir, claim, events, listen, sends } = await job(t);
		const fail = () => {
			if (failure === "rejected injection") {
				throw new Error("pane is gone");
			}
		};
		for (const name of ["a", "b"]) {
			assert.equal(listen(name, fail), failure === "errored turn", failure);
			if (failure === "errored turn") {
				recordUnconfirmed(claim, UNWATCHED);
			}
		}
		assert.deepEqual(
			[listen("c"), recoverClaims(dir, UNWATCHED), sends()],
			[false, false, 2],
			`${failure}: stays blocked`,
		);
		assert.ok(existsSync(join(claim, "blocked")), failure);
		assert.deepEqual(readdirSync(join(dir, "notify", "delivered")), []);
		if (failure === "rejected injection") {
			assert.deepEqual(events, ["a released", "b released", "b blocked"]);
		}
	}
});
