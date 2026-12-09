// `limen board`: the board generated from the ticket folders at HEAD with each active ticket's jobs under its Now line
// (R-066 Change 6), by the ticket each job's record names, every line within 100 characters (R-189).
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { outputText } from "../final-line.ts";
import { commitWithBoard, jobDir, limen, type Plant, plant, TICKET, writeRecord } from "../plant.ts";

/** The board's lines of `limen board` in the plant, from its Now heading on, `count` of them. */
function nowLines(p: Plant, count: number): { readonly status: number; readonly lines: readonly string[] } {
	const run = limen(p, ["board"]);
	const lines = outputText(run).split("\n");
	const now = lines.indexOf("## Now");
	return { status: run.status, lines: lines.slice(now, now + count) };
}

/** Starts a second ticket in the plant, F002, in a commit with its board, so that Now holds two tickets. */
async function secondTicket(p: Plant): Promise<void> {
	const folder = join(p.root, "spec", "features", "active", "F002-other");
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "ticket.md"), "---\nopened: 2026-12-01\n---\n\n# F002 · The other ticket\n");
	await commitWithBoard(p.root, "Start F002");
}

// R-066 review round 1, finding 4 (Decision (8) (4)): no test read a job line under a Now line of the generated board.
test("limen board puts a running job's line under its ticket's Now line of the generated board", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = "2026-12-06-f001-worker-1a2b3c4d";
	const startedAt = new Date().toISOString();
	await writeRecord(jobDir(p, id), { state: "running", label: "F001 worker", ticket: TICKET, startedAt });
	assert.deepEqual(nowLines(p, 5), {
		status: 0,
		lines: [
			"## Now",
			"",
			"- The demo plant has one ticket (F001)",
			`  - running: F001 worker (\`${id}\`, started just now)`,
			"",
		],
	});
});

// T-10, D-244 (10): the job lines under Now had no bound, so a label of 40 characters ran past 100 (R-066 OP 5).
test("T-10: every line of limen board is at most 100 characters, a long job line going on 4 spaces deeper", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = "2026-12-08-f001-worker-1a2b3c4d";
	const label = "The import reads both · worker r1 · F001";
	await writeRecord(jobDir(p, id), { state: "running", label, ticket: TICKET, startedAt: new Date().toISOString() });
	const run = limen(p, ["board"]);
	const lines = outputText(run).split("\n");
	const at = lines.indexOf("- The demo plant has one ticket (F001)");
	assert.deepEqual(
		[run.status, label.length, lines.slice(at + 1, at + 3), lines.filter((line) => line.length > 100)],
		[0, 40, [`  - running: ${label} (\`${id}\`, started`, "      just now)"], []],
		run.stdout,
	);
});

// T-24, R-073 (limen-rebuild-90): the board read a job's tickets from the numbers of its label, its task and its
// commits, so a label whose title names another ticket put the job under that ticket too.
test("T-24: limen board shows a job under its record's ticket alone, not under another ticket its label names", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await secondTicket(p);
	const id = "2026-12-08-f001-worker-5e6f7a8b";
	const label = "Port F002 · worker r1 · F001";
	await writeRecord(jobDir(p, id), { state: "running", label, ticket: TICKET, startedAt: new Date().toISOString() });
	assert.deepEqual(nowLines(p, 6), {
		status: 0,
		lines: [
			"## Now",
			"",
			"- The demo plant has one ticket (F001)",
			`  - running: ${label} (\`${id}\`, started just now)`,
			"- The other ticket (F002)",
			"",
		],
	});
});

// T-24: a record from before R-063 names no ticket, and its label is no source of one.
test("T-24: limen board lists a running job whose record names no ticket under Running without an active ticket", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = "2026-12-08-f001-worker-9c0d1e2f";
	await writeRecord(jobDir(p, id), { state: "running", label: "F001 worker", startedAt: new Date().toISOString() });
	assert.deepEqual(nowLines(p, 7), {
		status: 0,
		lines: [
			"## Now",
			"",
			"- The demo plant has one ticket (F001)",
			"",
			"Running without an active ticket:",
			`- F001 worker (\`${id}\`, started just now)`,
			"",
		],
	});
});
