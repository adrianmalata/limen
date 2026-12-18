// `limen seat queue`: the seat's start gate with its reading and the waiting jobs of its start queue in start order.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
	advanceClock,
	clockNow,
	jobDir,
	limen,
	OPEN,
	testProject,
	writeRecord,
	writeStartReading,
} from "../test-project.ts";

// D-076: the golden test of the whole output.
test("limen seat queue: the open gate with its reading, and two waiting jobs of the project, the higher priority first", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeStartReading(p, OPEN);
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	// A wrapper writes a job's queue time on the project's clock, and the report reads each wait as that clock's now less
	// it; the clock runs an hour ahead of the machine's here, so a wait read on the machine's time would be none (R-265).
	await advanceClock(p, 3_600_000);
	const now = await clockNow(p);
	const waiting = [
		{ id: "2026-12-17-early-1a2b3c4d", label: "early · worker r1 · F001", priority: 2, queuedAt: now - 300_000 },
		{ id: "2026-12-17-urgent-5e6f7a8b", label: "urgent · worker r1 · F001", priority: 1, queuedAt: now - 120_000 },
	];
	for (const { id, ...fields } of waiting) {
		// The queue lists an entry whose wrapper lives, this test's process here, in a job folder of a project the seat
		// registers, whose record runs; the seat sweep removes any other.
		await writeRecord(jobDir(p, id), { state: "running", label: fields.label });
		const entry = { id, jobDir: jobDir(p, id), ...fields, pid: process.pid };
		await writeFile(join(entries, `${id}.json`), `${JSON.stringify(entry)}\n`);
	}
	const run = limen(p, ["seat", "queue"]);
	assert.equal(run.status, 0, run.stderr);
	// Each wait is whole minutes since the queue time above, on the project's clock, which stands while the run reads it.
	assert.deepEqual(run.stdout.split("\n"), [
		"start gate open: CPU 90% idle (gate 25%), memory 80% free (gate 20%); settle 0s; diagnose after 30m, fail after 2h",
		"1. 2026-12-17-urgent-5e6f7a8b · priority 1 · waiting 2m · urgent · worker r1 · F001",
		`   ${jobDir(p, "2026-12-17-urgent-5e6f7a8b")}`,
		"2. 2026-12-17-early-1a2b3c4d · priority 2 · waiting 5m · early · worker r1 · F001",
		`   ${jobDir(p, "2026-12-17-early-1a2b3c4d")}`,
		'{"class":"ok","code":null,"next":null}',
		"",
	]);
});
