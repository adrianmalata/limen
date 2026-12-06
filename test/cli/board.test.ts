// `limen board`: the board generated from the ticket folders at HEAD with each active ticket's jobs under its Now line
// (R-066 Change 6).
import assert from "node:assert/strict";
import { test } from "node:test";
import { jobDir, limen, plant, writeRecord } from "../plant.ts";

// R-066 review round 1, finding 4 (Decision (8) (4)): no test read a job line under a Now line of the generated board.
test("limen board puts a running job's line under its ticket's Now line of the generated board", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = "2026-12-06-f001-worker-1a2b3c4d";
	await writeRecord(jobDir(p, id), { state: "running", label: "F001 worker", startedAt: new Date().toISOString() });
	const run = limen(p, ["board"]);
	const lines = run.stdout.split("\n");
	const now = lines.indexOf("## Now");
	assert.deepEqual(
		[run.status, lines.slice(now, now + 5)],
		[
			0,
			[
				"## Now",
				"",
				"- The demo plant has one ticket (F001)",
				`  - running: F001 worker (\`${id}\`, started just now)`,
				"",
			],
		],
		run.stderr,
	);
});
