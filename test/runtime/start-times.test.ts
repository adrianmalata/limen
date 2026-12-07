// src/runtime/start-times.ts: the mark each hook makes at its start, and the times of the process's start that the
// communication hook writes into the session for seat step 5.10 (A-107).
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";
import { markHookStart, startTimes } from "../../src/runtime/start-times.ts";

// A-107: the steps of a start are the differences of these times, so each is an epoch time on one clock with the
// process's start, and the hooks come in the order Pi called their factories.
test("startTimes gives the process's start and each hook's start in the order of its mark, in whole epoch milliseconds, none before the process", () => {
	performance.clearMarks();
	markHookStart("a");
	markHookStart("b");
	const now = Date.now();
	const { process: started, hooks } = startTimes();
	const times = [started, ...hooks.map(({ at }) => at)];
	assert.deepEqual(
		{
			process: started,
			hooks: hooks.map(({ hook }) => hook),
			whole: times.every(Number.isInteger),
			notBeforeProcess: hooks.every(({ at }) => at >= started),
			notAfterNow: hooks.every(({ at }) => at <= now + 1),
		},
		{
			process: Math.round(performance.timeOrigin),
			hooks: ["a", "b"],
			whole: true,
			notBeforeProcess: true,
			notAfterNow: true,
		},
	);
});

// Pi, the bridge or a library may mark the same timeline; only a hook's own start is a step of Limen's.
test("startTimes leaves out a performance mark that is not a hook's start", () => {
	performance.clearMarks();
	performance.mark("a");
	markHookStart("b");
	performance.mark("limen");
	assert.deepEqual(
		startTimes().hooks.map(({ hook }) => hook),
		["b"],
	);
});
