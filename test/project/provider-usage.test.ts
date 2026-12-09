// src/project/provider-usage.ts: the format of the seat's usage reading through a write and a read, a missing and an
// unreadable file, and the rules by which `usageReset` gives a resume the reset of a fresh reading after the stop.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	readUsage,
	USAGE_FRESH_MS,
	type UsageReading,
	type UsageWindow,
	usageFile,
	usageReset,
	writeUsage,
} from "../../src/project/provider-usage.ts";

const MINUTE = 60_000;
/** The time the tests of `usageReset` take as now. */
const NOW = Date.parse("2026-12-01T12:00:00.000Z");
/** An ISO time `minutes` after `NOW`: before it when negative. */
const atMinute = (minutes: number) => new Date(NOW + minutes * MINUTE).toISOString();
/** The time of the stop that the tests of `usageReset` take, before every reading they make. */
const STOPPED = atMinute(-30);

/** A seat folder in a new folder of the OS temporary folder, removed after the test; not made yet. */
async function seat(t: TestContext): Promise<string> {
	const parent = await mkdtemp(join(tmpdir(), "limen-provider-usage-"));
	t.after(() => rm(parent, { recursive: true, force: true }));
	return join(parent, ".limen");
}

/** A reading taken at `readAt` with the windows `fiveHour` and `sevenDay`. */
function reading(readAt: string | null, fiveHour: UsageWindow | null, sevenDay: UsageWindow | null): UsageReading {
	return {
		version: 1,
		attemptedAt: readAt ?? atMinute(0),
		failure: null,
		readAt,
		windows: { fiveHour, sevenDay },
	};
}

const OPEN: UsageWindow = { utilization: 40, resetsAt: atMinute(120) };

test("a reading written to usage.json reads back the same, failure and windows included, and the write made the folder", async (t) => {
	const folder = await seat(t);
	const written: UsageReading = {
		version: 1,
		attemptedAt: atMinute(0),
		failure: { code: "ENDPOINT_STATUS", detail: "the usage endpoint answered 503" },
		readAt: atMinute(-4),
		windows: {
			fiveHour: { utilization: 100, resetsAt: atMinute(90) },
			sevenDay: { utilization: 12.5, resetsAt: null },
		},
	};
	await writeUsage(usageFile(folder), written);
	assert.deepEqual(await readUsage(usageFile(folder)), written);
});

// R-192: the poll records when an expired token expired, so the alerts can tell an idle seat from a failed renewal.
test("a failure with its expiredAt reads back the same, and a file whose failure has none still reads", async (t) => {
	const folder = await seat(t);
	const expired: UsageReading = {
		...reading(atMinute(-10), OPEN, null),
		failure: { code: "TOKEN_EXPIRED", detail: "the token expired", expiredAt: atMinute(-30) },
	};
	await writeUsage(usageFile(folder), expired);
	const withIt = await readUsage(usageFile(folder));
	const older = { ...expired, failure: { code: "TOKEN_EXPIRED", detail: "the token expired" } };
	await writeFile(usageFile(folder), JSON.stringify(older));
	assert.deepEqual([withIt, await readUsage(usageFile(folder))], [expired, older]);
});

test("BAD_DATA: a failure whose expiredAt is no ISO time reads as the typed error that names the field", async (t) => {
	const folder = await seat(t);
	await mkdir(folder);
	const failure = { code: "TOKEN_EXPIRED", detail: "the token expired", expiredAt: 1_764_590_400_000 };
	await writeFile(usageFile(folder), JSON.stringify({ ...reading(atMinute(0), OPEN, OPEN), failure }));
	const read = await readUsage(usageFile(folder));
	assert.ok(read instanceof LimenError);
	assert.deepEqual(
		[read.code, read.message],
		["BAD_DATA", `${usageFile(folder)}: failure.expiredAt: expected an ISO time, got 1764590400000`],
	);
});

test("the file is usage.json in the seat folder, and it holds the reading as JSON", async (t) => {
	const folder = await seat(t);
	const written = reading(atMinute(0), OPEN, null);
	await writeUsage(usageFile(folder), written);
	assert.deepEqual(
		[usageFile(folder), JSON.parse(await readFile(join(folder, "usage.json"), "utf8"))],
		[join(folder, "usage.json"), written],
	);
});

test("a missing usage.json reads as undefined, no reading and no error", async (t) => {
	assert.equal(await readUsage(usageFile(await seat(t))), undefined);
});

test("BAD_DATA: a usage.json that is not JSON reads as the typed error that names the file", async (t) => {
	const folder = await seat(t);
	await mkdir(folder);
	await writeFile(join(folder, "usage.json"), "{ half");
	const read = await readUsage(usageFile(folder));
	assert.ok(read instanceof LimenError);
	assert.deepEqual(
		[read.code, read.class, read.message],
		["BAD_DATA", "environment", `${join(folder, "usage.json")}: expected JSON, got "{ half"`],
	);
});

test("a usage.json of another version reads as the typed error that names the field", async (t) => {
	const folder = await seat(t);
	await mkdir(folder);
	await writeFile(join(folder, "usage.json"), JSON.stringify({ ...reading(atMinute(0), OPEN, OPEN), version: 2 }));
	const read = await readUsage(usageFile(folder));
	assert.ok(read instanceof LimenError);
	assert.equal(read.message, `${join(folder, "usage.json")}: version: expected 1, got 2`);
});

test("USAGE_UNREADABLE: a usage.json that cannot be read, such as a folder, reads as the environment's error", async (t) => {
	const folder = await seat(t);
	await mkdir(join(folder, "usage.json"), { recursive: true });
	const read = await readUsage(usageFile(folder));
	assert.ok(read instanceof LimenError);
	assert.deepEqual([read.code, read.class], ["USAGE_UNREADABLE", "environment"]);
});

// A-016 (4): the reset of the full window is when the limit ends.
test("usageReset gives the reset of the window used to 100 % or more", () => {
	const full = { utilization: 100, resetsAt: atMinute(45) };
	assert.equal(usageReset(reading(atMinute(-1), full, OPEN), NOW, STOPPED), atMinute(45));
});

test("usageReset gives the latest reset when both windows are full", () => {
	const fiveHour = { utilization: 100, resetsAt: atMinute(45) };
	const sevenDay = { utilization: 104, resetsAt: atMinute(3000) };
	assert.equal(usageReset(reading(atMinute(-1), fiveHour, sevenDay), NOW, STOPPED), atMinute(3000));
});

// z. 10: a full window with no reset leaves the time unknown.
test("usageReset gives null when a full window has no reset time", () => {
	const fiveHour = { utilization: 100, resetsAt: atMinute(45) };
	const sevenDay = { utilization: 100, resetsAt: null };
	assert.equal(usageReset(reading(atMinute(-1), fiveHour, sevenDay), NOW, STOPPED), null);
});

// The limit is over as of a reading in which no window is full.
test("usageReset gives the reading's own time when no window is full", () => {
	const reset = usageReset(reading(atMinute(-3), OPEN, { utilization: 99.9, resetsAt: null }), NOW, STOPPED);
	assert.equal(reset, atMinute(-3));
});

// R-059 Decision 3: fresh is at most 10 minutes, five periods of the timer.
test("usageReset takes a reading exactly USAGE_FRESH_MS old and gives null for one a millisecond older", () => {
	const at = (age: number) => new Date(NOW - age).toISOString();
	assert.deepEqual(
		[
			usageReset(reading(at(USAGE_FRESH_MS), OPEN, OPEN), NOW, STOPPED),
			usageReset(reading(at(USAGE_FRESH_MS + 1), OPEN, OPEN), NOW, STOPPED),
		],
		[at(USAGE_FRESH_MS), null],
	);
});

// R-059 Decision 7: a reading before the stop says nothing of the limit that stopped the job.
test("usageReset gives null for a reading taken before the stop, and takes one taken at the stop", () => {
	const open = reading(atMinute(-3), OPEN, OPEN);
	assert.deepEqual([usageReset(open, NOW, atMinute(-2)), usageReset(open, NOW, atMinute(-3))], [null, atMinute(-3)]);
});

test("usageReset gives null for a file with no reading that succeeded, and for a reading after now", () => {
	assert.deepEqual(
		[usageReset(reading(null, null, null), NOW, STOPPED), usageReset(reading(atMinute(1), OPEN, OPEN), NOW, STOPPED)],
		[null, null],
	);
});
