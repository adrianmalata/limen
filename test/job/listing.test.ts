// src/job/listing.ts: what the human view of `limen status` and `limen show` takes of a job's long values and its log,
// and which of its record's facts the detail alone shows.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { renderJobDirectory } from "../../src/job/listing.ts";
import type { JobRecord } from "../../src/job/record.ts";
import { writeRecord } from "../test-project.ts";

const ID = "2026-11-22-demo-1a2b3c4d";

/**
 * A project at a temporary root with one done job, its record's `fields`, its task and its `log`, as the `view` of it
 * shows it; removed after.
 */
async function doneJob(t: TestContext, fields: Partial<JobRecord>, log: string, view: "human" | "detail" = "human") {
	const root = await mkdtemp(join(tmpdir(), "limen-listing-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const jobs = join(root, ".limen", "jobs");
	const at = "2026-11-22T10:00:00.000Z";
	await writeRecord(join(jobs, ID), { state: "done", label: "demo", branch: "limen/demo", startedAt: at, ...fields });
	await writeFile(join(jobs, ID, "task.md"), "say done\n");
	await writeFile(join(jobs, ID, "log"), log);
	return (await renderJobDirectory(root, jobs, ID, view)).record;
}

// R-190 Decision (5): the two lines are `limen show`'s, in its text and in the job its terminal view shows, never a row.
test("the detail's shown job holds the job's wait in the start queue and its time limit, and the human view neither", async (t) => {
	const fields: Partial<JobRecord> = {
		route: { engine: null, model: null, provider: null, thinking: null, timeout: 5_400_000 },
		queueWait: {
			since: "2026-11-22T09:00:00.000Z",
			diagnosedAt: null,
			diagnosis: null,
			leftAt: "2026-11-22T10:00:00.000Z",
		},
	};
	const shown = async (view: "human" | "detail") => {
		const { queueWait, timeLimit } = await doneJob(t, fields, "done\n", view);
		return { queueWait, timeLimit };
	};
	assert.deepEqual(
		[await shown("detail"), await shown("human")],
		[
			{ queueWait: "1h", timeLimit: "1h30m" },
			{ queueWait: undefined, timeLimit: undefined },
		],
	);
});

// T-10: a row keeps one line per value, so a long value is cut there; the detail view shows it whole.
test("the human view cuts a label longer than 160 characters to 159 of them and an ellipsis", async (t) => {
	const record = await doneJob(t, { label: "l".repeat(200) }, "done\n");
	assert.equal(record.job?.label, `${"l".repeat(159)}…`);
});

/** The log line `n` of a test log: its number and a fill to `width` characters. */
const line = (n: number, width = 0) => `step ${String(n).padStart(2, "0")} ${"x".repeat(width)}`.trimEnd();

test("the human view shows the last 20 lines of a job's log", async (t) => {
	const lines = Array.from({ length: 30 }, (_, at) => line(at + 1));
	const record = await doneJob(t, {}, `${lines.join("\n")}\n`);
	assert.deepEqual(record.logTail?.split("\n"), lines.slice(-20));
});

test("the human view shows at most the last 4 KiB of those lines, after a line that marks the cut", async (t) => {
	const lines = Array.from({ length: 20 }, (_, at) => line(at + 1, 292));
	const record = await doneJob(t, {}, `${lines.join("\n")}\n`);
	const shown = record.logTail?.split("\n") ?? [];
	const kept = shown.slice(1).join("\n");
	// 20 lines of 300 characters hold 6,019 bytes; the last 4,096 begin inside line 7, which the cut leaves out.
	assert.deepEqual([shown[0], kept, Buffer.byteLength(kept) <= 4096], ["…", lines.slice(7).join("\n"), true]);
});
