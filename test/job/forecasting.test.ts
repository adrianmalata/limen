// src/job/forecasting.ts: the forecast of `limen forecast`, called directly (T-26 (5)): its percentiles, the history's
// days, the simulation of them, the owner's share and the estimates' error over the closed tickets' work times, each
// on fixed inputs.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	dailyTickets,
	estimateError,
	type HistoryLand,
	ownerShare,
	percentiles,
	seeded,
	simulatedDays,
} from "../../src/job/forecasting.ts";
import type { ClosedWork } from "../../src/job/statistics.ts";

const HOUR = 3_600_000;

/** A land of the history of `ticket` at `at`, whose lead time is `hours` and its wait for the owner `owner` hours. */
function land(ticket: string, at: string, hours: number, owner?: number): HistoryLand {
	return {
		ticket,
		landedAt: Date.parse(at),
		total: hours * HOUR,
		owner: owner === undefined ? undefined : owner * HOUR,
	};
}

/** A generator that gives `values` in their order, as the seeded one gives its own. */
function sequence(values: readonly number[]): () => number {
	let next = 0;
	return () => {
		const value = values[next];
		next += 1;
		assert.ok(value !== undefined, "the simulation drew more values than the test gives");
		return value;
	};
}

test("the percentiles are nearest-rank: of seven values the 50th is the fourth, the 85th the sixth and the 95th the seventh", () => {
	assert.deepEqual(percentiles([7, 1, 6, 2, 5, 3, 4]), [4, 6, 7]);
});

test("the percentiles of one value are that value each time, and none has none", () => {
	assert.deepEqual([percentiles([5]), percentiles([])], [[5, 5, 5], undefined]);
});

test("the history's days run from its first land's UTC day to its last, and a day with none counts 0", () => {
	const history = [
		land("F001", "2026-11-04T00:10:00.000Z", 1),
		land("F002", "2026-11-02T23:30:00.000Z", 1),
		land("F003", "2026-11-02T08:00:00.000Z", 1),
	];
	assert.deepEqual(dailyTickets(history), [2, 0, 1]);
});

test("a ticket landed several times counts once in the history's days, on the UTC day of its last land", () => {
	const history = [
		land("F001", "2026-11-02T09:00:00.000Z", 1),
		land("F002", "2026-11-03T12:00:00.000Z", 1),
		land("F001", "2026-11-04T10:00:00.000Z", 1),
	];
	assert.deepEqual(dailyTickets(history), [0, 1, 1]);
});

test("a trial draws each day from the history by the generator and ends on the day its tickets reach those to land", () => {
	// The first trial draws the days of 0, 2 and 1 tickets, the second those of 2 and 2.
	const random = sequence([0, 0.5, 0.9, 0.4, 0.4]);
	assert.deepEqual(simulatedDays([0, 2, 1], 3, random, 2), [3, 2]);
});

test("no ticket to land takes 0 days in every trial", () => {
	assert.deepEqual(simulatedDays([1], 0, sequence([]), 3), [0, 0, 0]);
});

// T-10: the number of trials is a limit of the registry, `forecast-trials`.
test("the simulation runs 10,000 trials when its caller gives no number", () => {
	assert.equal(simulatedDays([2, 0, 1, 3, 0, 1], 4).length, 10_000);
});

test("the simulation of one history by the seeded generator gives the same days on each run", () => {
	assert.deepEqual(simulatedDays([2, 0, 1, 3, 0, 1], 4), simulatedDays([2, 0, 1, 3, 0, 1], 4));
});

test("the simulation of days of 2, 0, 1, 3, 0 and 1 tickets gives four tickets 4, 6 and 7 days at the percentiles", () => {
	assert.deepEqual(percentiles(simulatedDays([2, 0, 1, 3, 0, 1], 4)), [4, 6, 7]);
});

test("the seeded generator gives the same values for one seed, each from 0 to below 1, and others for another seed", () => {
	const draw = (seed: number) => {
		const random = seeded(seed);
		return Array.from({ length: 1_000 }, () => random());
	};
	const values = draw(7);
	assert.deepEqual(
		[draw(7), values.every((value) => value >= 0 && value < 1), isEqual(draw(8), values)],
		[values, true, false],
	);
});
const isEqual = (a: readonly number[], b: readonly number[]) => a.every((value, index) => value === b[index]);

test("a history whose days landed no ticket ends the simulation with an error instead of drawing forever", () => {
	assert.throws(() => simulatedDays([0, 0], 1, sequence([])), RangeError);
});

test("the owner's share is the sum of the known owner waits over the sum of those lands' lead times", () => {
	const history = [
		land("F001", "2026-11-02T10:00:00.000Z", 2, 1),
		land("F002", "2026-11-02T11:00:00.000Z", 6, 0),
		land("F003", "2026-11-02T12:00:00.000Z", 4),
	];
	assert.deepEqual([ownerShare(history), ownerShare(history.slice(2))], [0.125, undefined]);
});

/** A closed ticket `code` with `estimate` (null for none) and a work time of `minutes` (undefined for none). */
function closed(code: string, estimate: string | null, minutes: number | undefined): ClosedWork {
	const workTime = minutes === undefined ? undefined : minutes * 60_000;
	return { code, title: `Work ${code} is done`, estimate, workTime, lastLand: Date.parse("2026-11-02T10:00:00.000Z") };
}

// D-263 (3), R-219 Decision 2: an estimate is work time, in whole minutes, hours or days of 24 hours.
test("the estimates' error is the median of work time over estimate, with m as a minute, h as an hour and d as 24 hours", () => {
	const tickets = [
		closed("F001", "90m", 135),
		closed("F002", "1d", 12 * 60),
		closed("F003", null, 60),
		closed("F004", "4h", 8 * 60),
	];
	assert.deepEqual(estimateError(tickets), { count: 3, median: 1.5, noWorkTime: 0 });
});

test("the estimates' error leaves out a closed ticket with an estimate and no work time, and counts it apart", () => {
	const tickets = [closed("F001", "2h", 60), closed("F002", "3h", undefined), closed("F003", null, undefined)];
	assert.deepEqual(estimateError(tickets), { count: 1, median: 0.5, noWorkTime: 1 });
});
