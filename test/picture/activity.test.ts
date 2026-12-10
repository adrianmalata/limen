// src/picture/activity.ts: what the job activity shows of a stopped job's reason, and the tickets a job works on.
import assert from "node:assert/strict";
import test from "node:test";
import { type JobFiles, jobActivity } from "../../src/picture/activity.ts";

const NOW = Date.parse("2026-12-05T10:00:00.000Z");

/** A job that failed a second before `NOW` with `reason`, as its folder gives it to the page. */
const failed = (reason: string): JobFiles => ({
	id: "2026-12-05-demo-1a2b3c4d",
	state: "failed",
	spawning: false,
	owner: "gone",
	label: "demo",
	engine: "pi",
	model: "m",
	activity: "",
	lastTool: "",
	detail: "",
	stopReason: reason,
	tools: 0,
	role: "worker",
	spawnedBy: "",
	group: "",
	team: "",
	startedAt: NOW - 60_000,
	lastEventAt: NOW - 1_000,
	finishedAt: NOW - 1_000,
});

// T-10: a page line stays readable, so a long reason keeps its start.
test("the page shows the first 160 characters of a failed job's longer reason", () => {
	const reason = `pi exited 1: ${"r".repeat(200)}`;
	assert.equal(jobActivity(failed(reason), NOW)?.doing, reason.slice(0, 160));
});

// R-080 Change 5: a job's tickets are read as every reader of a ticket number reads them (src/spec/ticket-number.ts).
test("a label naming f123 links the ticket F123, and an F with two digits names no ticket", () => {
	const job = { ...failed("stopped"), label: "fix f123 and F45 for F0067", id: "2026-12-05-f124-1a2b3c4d" };
	assert.deepEqual(jobActivity(job, NOW)?.work, ["F123", "F0067", "F124"]);
});
