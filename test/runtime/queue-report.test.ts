// src/runtime/queue-report.ts: the gate line of `limen seat queue` names the wait's two thresholds after the settle.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { queueReport } from "../../src/runtime/queue-report.ts";
import { withEnvironment } from "../environment.ts";
import { queueSeat } from "../test-project.ts";

/**
 * The lines of the report of a seat for one test whose gate file holds `gate` (none when undefined) and whose reading,
 * from the test knob's file, is CPU 90 % idle and memory 80 % free, so the machine's load never decides it.
 */
async function report(t: TestContext, gate?: string): Promise<string[]> {
	const home = await queueSeat(t, gate);
	const reading = join(home, "start-reading.json");
	await writeFile(reading, JSON.stringify({ cpuIdle: 90, memoryFree: 80 }));
	withEnvironment(t, { LIMEN_START_READING: reading });
	return (await queueReport()).split("\n");
}

/** The gate line of an open gate with the default values and the test's reading, up to its thresholds. */
const OPEN = "start gate open: CPU 90% idle (gate 25%), memory 80% free (gate 20%); settle 1m";

// D-244 (13) (a): the thresholds hold or fail a waiting job, yet the report named neither.
test("the gate line of seat queue ends with the wait's default thresholds, diagnose after 30m, fail after 2h", async (t) => {
	assert.deepEqual(await report(t), [`${OPEN}; diagnose after 30m, fail after 2h`, "queue empty"]);
});

test("the gate line of seat queue names the thresholds the seat's gate file sets", async (t) => {
	const lines = await report(t, '{ "diagnoseAfter": "45m", "failAfter": "3h" }\n');
	assert.deepEqual(lines, [`${OPEN}; diagnose after 45m, fail after 3h`, "queue empty"]);
});

// R-190 Decision (3): with the gate off a detached job starts at once, so no wait reaches a threshold.
test("the line of the off gate in seat queue names no thresholds", async (t) => {
	assert.deepEqual(await report(t, '"off"\n'), [
		'start gate off (start-gate.json is "off"): detached jobs start at once',
		"queue empty",
	]);
});
