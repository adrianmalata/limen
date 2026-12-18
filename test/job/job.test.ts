// src/job/job.ts: a job's id and timeout, the ticket numbers its label and its id name, the form of a duration, and the
// job a view shows.
import assert from "node:assert/strict";
import test from "node:test";
import {
	closedJobFeatures,
	formatDuration,
	type JobInput,
	jobFeatures,
	makeJobId,
	parseDuration,
	parseJob,
} from "../../src/job/job.ts";
import { LimenError } from "../../src/outcome.ts";

/** The id of the job of R-141's failed gate (A-097): its token is F and seven digits, so it reads as a ticket number. */
const FAILED_GATE_JOB = "2026-12-04-f001-demo-work-f0205518";

/** A running job as a view of its record gives it to `parseJob` (src/job/listing.ts). */
const RUNNING_JOB = {
	id: "2026-12-16-demo-0a1b2c3d",
	state: "running",
	label: "demo",
	branch: "limen/2026-12-16-demo-0a1b2c3d",
	startedAt: new Date(0),
	lastOutputAt: new Date(0),
	detail: "",
} satisfies JobInput;

// R-237 (D-269 (5), open point 7): parseJob threw a plain Error, though the view gives it a record's fields that the
// record's validator already took. The wrapper ends a plain Error that is no Node system error as INTERNAL (exit 5),
// and parseJob throws an internal error of its own, which names the fault.
test("JOB_FIELD_EMPTY: parseJob of a job with an empty id, label or branch throws an internal error with no next", () => {
	const codes = (["id", "label", "branch"] as const).map((field) => {
		try {
			parseJob({ ...RUNNING_JOB, [field]: "" });
			return `${field}: parsed`;
		} catch (error) {
			return error instanceof LimenError ? `${field}: ${error.class} ${error.code} ${error.next}` : String(error);
		}
	});
	assert.deepEqual(codes, [
		"id: internal JOB_FIELD_EMPTY null",
		"label: internal JOB_FIELD_EMPTY null",
		"branch: internal JOB_FIELD_EMPTY null",
	]);
});

test("JOB_STATE_UNKNOWN: parseJob of a state no job has throws an internal error that names the job and the state", () => {
	assert.throws(
		() => parseJob({ ...RUNNING_JOB, state: "paused" }),
		(error) =>
			error instanceof LimenError &&
			error.class === "internal" &&
			error.code === "JOB_STATE_UNKNOWN" &&
			error.next === null &&
			error.message === `job ${RUNNING_JOB.id} has unknown state "paused"`,
	);
});

// A-097: `limen ticket done` closed none of the job's tabs, since the token named a ticket that never closes (R-154).
test("closedJobFeatures reads no ticket number from the hex characters that end a job's id, of either form", () => {
	const closed = new Set(["F001"]);
	assert.deepEqual(
		[
			closedJobFeatures("F001 demo work", FAILED_GATE_JOB, closed),
			closedJobFeatures("F001 demo work", "2025-08-01-f001-demo-work-f123", closed),
		],
		[["F001"], ["F001"]],
	);
});

test("closedJobFeatures reads the ticket number that a job's id names before its token, for a job with no label", () => {
	assert.deepEqual(closedJobFeatures("", "2026-12-04-f001-demo-work-0a1b2c3d", new Set(["F001"])), ["F001"]);
});

// A-097: land, the board and a resume's task read the same features, so the token named a ticket there too (R-154).
test("jobFeatures reads no ticket number from the token that ends a job's id", () => {
	assert.deepEqual([...jobFeatures("F001 demo work", FAILED_GATE_JOB, "", [])], ["F001"]);
});

// R-190 Decision (1): the owner approved `time-limit 3h` and `fail after 2h`, which this form printed as 3h0m and 2h0m.
test("formatDuration prints whole hours as the hours alone, and every other time as before", () => {
	assert.deepEqual([10_800_000, 252_000, 5_400_000, 59_000].map(formatDuration), ["3h", "4m", "1h30m", "59s"]);
});

// Every spawn names its job here: a job id from its label and its token.
test("a job id hoists the feature number, keeps a bounded slug, and ends in a random suffix", () => {
	const shape = /^\d{4}-\d{2}-\d{2}-([a-z0-9-]+)-[0-9a-f]{8}$/;
	const slug = (label: string) => shape.exec(makeJobId(label))?.[1];
	assert.deepEqual([slug("Review F927 candidate"), slug("!!!")], ["f927-review-candidate", "job"]);
	const long = slug("an extremely long label that keeps going well past the slug bound");
	assert.ok(long && long.length <= 32 && !long.endsWith("-"), long);
	assert.notEqual(makeJobId("same"), makeJobId("same"));
});

// Every spawn bounds its job here: an explicit timeout that fits Node's timer.
test("a timeout needs a unit, is positive, and fits Node's maximum timer", () => {
	const valid = [
		["500ms", 500],
		["90s", 90_000],
		["20m", 1_200_000],
		["2h", 7_200_000],
		["596h", 2_145_600_000],
	] as const;
	for (const [value, ms] of valid) {
		assert.equal(parseDuration(value), ms, value);
	}
	for (const value of ["20", "0s", "-1m", "1.5h", "597h", "999999999999999999h", "1d", ""]) {
		assert.throws(() => parseDuration(value), value);
	}
});
