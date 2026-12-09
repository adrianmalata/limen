// src/job/job.ts: the ticket numbers a job names in its label and its id, which its closes and its land read, and the
// form of a duration in Limen's views.
import assert from "node:assert/strict";
import test from "node:test";
import { closedJobFeatures, formatDuration, jobFeatures } from "../../src/job/job.ts";

/** The id of the job of R-141's failed gate (A-097): its token is F and seven digits, so it reads as a ticket number. */
const FAILED_GATE_JOB = "2026-12-04-f001-demo-work-f0205518";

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
