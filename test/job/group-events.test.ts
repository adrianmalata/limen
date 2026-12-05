// src/job/group-events.ts: how many of a group's events, and how much of their text, one delivery holds.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { GroupIdentity, GroupRun } from "../../src/job/group-cabinet.ts";
import { acceptBatch, shareEvent } from "../../src/job/group-events.ts";

/** A running group of one team at a temporary root, with no member job yet; its lead and a member of team-1. */
async function group(t: TestContext): Promise<{ readonly lead: GroupIdentity; readonly member: GroupIdentity }> {
	const root = await mkdtemp(join(tmpdir(), "limen-group-events-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const now = Date.now();
	const run: GroupRun = {
		id: "events-group",
		root,
		feature: "spec/features/active/F001-demo",
		lead: "events-lead",
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 1,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [],
	};
	await mkdir(join(root, ".limen", "groups", run.id), { recursive: true });
	await writeFile(join(root, ".limen", "groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	const finder = { id: "team-1-finder", team: "team-1", role: "worker", deadline: run.deadline } as const;
	return { lead: { run, recipient: `lead-${run.lead}` }, member: { run, member: finder, recipient: finder.id } };
}

// A-075: a delivery is one message, so it holds a bounded batch and says how many events wait for the next one.
test("one delivery holds the first 8 of 9 events and says that 1 more waits", async (t) => {
	const { lead, member } = await group(t);
	for (let at = 1; at <= 9; at++) {
		await shareEvent(member, `finding ${at}`);
	}
	const batch = await acceptBatch(lead);
	assert.deepEqual(
		[batch?.events.map(({ text }) => text), batch?.omitted, batch?.text.includes("1 more eligible events retained")],
		[Array.from({ length: 8 }, (_, at) => `finding ${at + 1}`), 1, true],
	);
});

test("one delivery holds events while their text stays within 8000 characters, and the next waits", async (t) => {
	const { lead, member } = await group(t);
	for (const letter of ["a", "b", "c"]) {
		await shareEvent(member, letter.repeat(3_000));
	}
	const batch = await acceptBatch(lead);
	assert.deepEqual([batch?.events.map(({ text }) => text[0]), batch?.omitted], [["a", "b"], 1]);
});
