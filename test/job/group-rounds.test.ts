// src/job/group-rounds.ts: the line of a team that did not finish, in the group's result for its lead.
import assert from "node:assert/strict";
import test from "node:test";
import { teamEnding } from "../../src/job/group-rounds.ts";

// A-075: the lead reads why each team did not finish once, in one line of its result.
test("a team's end keeps the first 240 characters of the reason it did not finish", () => {
	const reason = `pi exited 1: ${"r".repeat(300)}`;
	assert.equal(teamEnding("failed", 2, reason), `failed after round 2 (${reason.slice(0, 240)})`);
});
