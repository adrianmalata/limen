// src/runtime/queue-reading.ts: the seat's start gate and the wait's two thresholds come from <seat>/start-gate.json
// and their defaults only, the test knob's reading that Limen cannot use is unknown, and the queue as `limen seat
// queue` reads it holds only the live entries of the registered projects' jobs and removes no entry, which the seat
// sweep removes (R-032, R-104, R-212).
import assert from "node:assert/strict";
import { chmodSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import {
	GATE_FILE,
	gateOpen,
	lastReading,
	queueDir,
	queueEntries,
	type Reading,
	readingText,
	readLoad,
	type StartGate,
	settleLeft,
	startGate,
} from "../../src/runtime/queue-reading.ts";
import { withEnvironment } from "../environment.ts";
import { foreignQueueEntry, queueSeat, seatOfQueueEntries, threeQueueEntries } from "../test-project.ts";

const DEFAULTS = { cpuIdle: 25, memoryFree: 20, settleMs: 60_000 };
/** The wait's thresholds with no gate file: a diagnosis after 30 minutes, a failure after 2 hours (A-036). */
const LIMITS = { diagnoseAfterMs: 30 * 60_000, failAfterMs: 2 * 3_600_000 };

test("T-03: LIMEN_START_GATE set in the environment does not override start-gate.json", async (t) => {
	await queueSeat(t, '{ "cpuIdle": 50, "memoryFree": 30, "settle": "5s" }\n');
	const file = { gate: { cpuIdle: 50, memoryFree: 30, settleMs: 5_000 }, limits: LIMITS, ignored: [] };
	withEnvironment(t, { LIMEN_START_GATE: "off" });
	assert.deepEqual(startGate(), file);
	process.env.LIMEN_START_GATE = '{ "cpuIdle": 1 }';
	assert.deepEqual(startGate(), file);
});

test('a start-gate.json that holds the JSON string "off" turns the gate off and keeps the default thresholds', async (t) => {
	await queueSeat(t, '"off"\n');
	assert.deepEqual(startGate(), { gate: undefined, limits: LIMITS, ignored: [] });
});

test("a seat with no start-gate.json gets the default gate, and a gate file object reads as it did", async (t) => {
	const home = await queueSeat(t);
	assert.deepEqual(startGate(), { gate: DEFAULTS, limits: LIMITS, ignored: [] });
	await writeFile(join(home, ".limen", GATE_FILE), '{ "settle": "1ms", "fast": true }\n');
	const { gate, ignored } = startGate();
	assert.deepEqual(
		{ gate, ignored: ignored.map(({ message }) => message) },
		{
			gate: { ...DEFAULTS, settleMs: 1 },
			ignored: [
				"start-gate.json: fast: expected one of the fields cpuIdle, memoryFree, settle, diagnoseAfter or failAfter, got true",
			],
		},
	);
});

// A-036: the wait's two thresholds live in the seat's gate file, read as `settle` is.
test("start-gate.json sets when a wait gets its diagnosis and when it fails, as durations, beside the gate's values", async (t) => {
	await queueSeat(t, '{ "cpuIdle": 50, "diagnoseAfter": "1m", "failAfter": "3m" }\n');
	assert.deepEqual(startGate(), {
		gate: { ...DEFAULTS, cpuIdle: 50 },
		limits: { diagnoseAfterMs: 60_000, failAfterMs: 180_000 },
		ignored: [],
	});
});

// R-265 Decision 2: the settle runs on the clock the queue runs on, which in a test project stands until a test moves
// it, so a gate file turns the settle off with "0s"; the wait's thresholds keep their durations, longer than zero.
test('a start-gate.json whose settle is "0s" turns the settle off, and a threshold of "0s" is ignored', async (t) => {
	await queueSeat(t, '{ "settle": "0s", "diagnoseAfter": "0s" }\n');
	const { gate, limits, ignored } = startGate();
	const now = Date.parse("2026-01-05T09:00:00.000Z");
	await mkdir(queueDir(), { recursive: true });
	await writeFile(join(queueDir(), "last-start"), `${new Date(now).toISOString()}\n`);
	assert.deepEqual(
		{
			gate,
			settling: gate === undefined ? "no gate" : await settleLeft(gate, now),
			limits,
			ignored: ignored.map(({ message }) => message),
		},
		{
			gate: { ...DEFAULTS, settleMs: 0 },
			settling: 0,
			limits: LIMITS,
			ignored: ['start-gate.json: diagnoseAfter: expected a duration such as 90s, 20m or 2h, got "0s"'],
		},
	);
});

// A-036: a failure before the diagnosis would end a job no one was told of, so the pair is one value of the file.
test("BAD_DATA: a failAfter not above diagnoseAfter leaves both at their defaults and names the field, as the gate's other bad values do", async (t) => {
	const home = await queueSeat(t);
	const cases = [
		[
			'{ "cpuIdle": 50, "diagnoseAfter": "2h", "failAfter": "1h" }',
			'failAfter: expected a duration above diagnoseAfter (2h), got "1h"',
		],
		[
			'{ "cpuIdle": 50, "failAfter": "30m" }',
			'failAfter: expected a duration above diagnoseAfter (30m by default), got "30m"',
		],
		[
			'{ "cpuIdle": 50, "diagnoseAfter": "3h" }',
			'diagnoseAfter: expected a duration below failAfter (2h by default), got "3h"',
		],
	];
	const read: unknown[] = [];
	for (const [text] of cases) {
		await writeFile(join(home, ".limen", GATE_FILE), `${text}\n`);
		const { gate, limits, ignored } = startGate();
		read.push({ gate, limits, ignored: ignored.map(({ code, message }) => `${code} ${message}`) });
	}
	assert.deepEqual(
		read,
		cases.map(([, message]) => ({
			gate: { ...DEFAULTS, cpuIdle: 50 },
			limits: LIMITS,
			ignored: [`BAD_DATA start-gate.json: ${message}`],
		})),
	);
});

/** The gate of a seat for one test that has no start-gate.json. */
async function defaultGate(t: TestContext): Promise<StartGate> {
	await queueSeat(t);
	return startGate().gate ?? assert.fail("a seat with no gate file has the gate on");
}

// A-036, R-160 Decision 11: the default gate's three values hold a start back, so each is a limit of the registry.
test("the default gate holds a start while the CPU is less than 25 % idle, and lets it pass at 25 %", async (t) => {
	const gate = await defaultGate(t);
	assert.deepEqual(
		[24.9, 25].map((cpuIdle) => gateOpen({ cpuIdle, memoryFree: 100 }, gate)),
		[false, true],
	);
});

test("the default gate holds a start while less than 20 % of the memory is free, and lets it pass at 20 %", async (t) => {
	const gate = await defaultGate(t);
	assert.deepEqual(
		[19.9, 20].map((memoryFree) => gateOpen({ cpuIdle: 100, memoryFree }, gate)),
		[false, true],
	);
});

// The settle counts on the clock the queue runs on, from the last start that clock wrote, so the test reads it at two
// times of that clock, far from the machine's: 30 s and 60 s after the start (R-265).
test("the default gate holds a start for 60 seconds after the seat's last start", async (t) => {
	const gate = await defaultGate(t);
	await mkdir(queueDir(), { recursive: true });
	const started = Date.parse("2026-01-05T09:00:00.000Z");
	await writeFile(join(queueDir(), "last-start"), `${new Date(started).toISOString()}\n`);
	assert.deepEqual([await settleLeft(gate, started + 30_000), await settleLeft(gate, started + 60_000)], [30_000, 0]);
});

// A-112: a test that rewrote the reading in place left the file empty for a moment, and a queue poll that read it then
// threw from JSON.parse, which ended the waiting job failed, kind internal.
test("a start reading whose body is empty, not JSON or no object reads as unknown, as a missing file does", async (t) => {
	const home = await queueSeat(t);
	const file = join(home, "start-reading.json");
	withEnvironment(t, { LIMEN_START_READING: file });
	const missing = await readLoad();
	const read: Reading[] = [];
	for (const body of ["", '{"cpuIdle":', "null"]) {
		await writeFile(file, body);
		read.push(await readLoad());
	}
	const unknown = { cpuIdle: undefined, memoryFree: undefined };
	assert.deepEqual({ missing, read }, { missing: unknown, read: [unknown, unknown, unknown] });
});

// R-236: a read that failed for any reason held no value, so a folder at the knob's path opened the gate.
test("a folder at the start reading's path fails the read with EISDIR, which a missing file does not", async (t) => {
	const home = await queueSeat(t);
	const folder = join(home, "start-reading.json");
	await mkdir(folder);
	withEnvironment(t, { LIMEN_START_READING: folder });
	await assert.rejects(readLoad(), { code: "EISDIR" });
});

// R-236: a reading that did not parse read as none, so the jobs behind the first said "no reading yet" for a damaged
// file.
test("the reading the jobs behind the first show names a reading file that holds no JSON", async (t) => {
	const gate = await defaultGate(t);
	await mkdir(queueDir(), { recursive: true });
	await writeFile(join(queueDir(), "reading"), "{ not json\n");
	assert.match(readingText(lastReading(), gate), /^no reading: \S+\/start-queue\/reading: expected JSON, got /);
});

// R-236: a reading that could not be read for another reason than its absence read as none (T-01).
test("the reading the jobs behind the first show fails when its path is a folder, with EISDIR", async (t) => {
	await defaultGate(t);
	await mkdir(join(queueDir(), "reading"), { recursive: true });
	assert.throws(() => lastReading(), { code: "EISDIR" });
});

test('a start-gate.json that is neither "off" nor an object keeps the default gate and names the file', async (t) => {
	await queueSeat(t, '"on"\n');
	const { gate, ignored } = startGate();
	assert.deepEqual(
		{ gate, ignored: ignored.map(({ message }) => message) },
		{ gate: DEFAULTS, ignored: ['start-gate.json: expected "off" or an object, got "on"'] },
	);
});

// T-04, R-032 (d): `limen seat queue` reads the queue through `queueEntries`, which removed what it found dead.
test("the queue's entries as seat queue reads them hold only the live one, and every entry file stays", async (t) => {
	const entries = await threeQueueEntries(t);
	const listed = await queueEntries();
	assert.deepEqual(
		[listed.map((entry) => entry.id), readdirSync(entries).sort()],
		[["2026-11-24-live-1a2b3c4d"], ["dead.json", "live.json", "malformed.json"]],
	);
});

// D-107 (5), R-102 open point 9: an entry was live on its pid and its record alone, so any process of the agents'
// account could hold every other job's start until its failAfter with an entry that names a running record anywhere.
test("the queue's entries as seat queue reads them leave out an entry whose folder is no job of a registered project", async (t) => {
	const entries = await threeQueueEntries(t);
	await foreignQueueEntry(seatOfQueueEntries(entries));
	const listed = await queueEntries();
	assert.deepEqual(
		listed.map((entry) => entry.id),
		["2026-11-24-live-1a2b3c4d"],
	);
});

// R-236: `limen seat queue` read an entries folder it could not list as an empty queue, with no word of why.
test("the queue's entries as seat queue reads them fail with the reason of an entries folder that cannot be listed", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root lists a folder whatever its mode");
		return;
	}
	const entries = await threeQueueEntries(t);
	chmodSync(entries, 0o000);
	try {
		await assert.rejects(queueEntries(), { code: "EACCES" });
	} finally {
		chmodSync(entries, 0o755);
	}
});
