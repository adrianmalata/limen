// src/job/group-packet.ts: what a group member's task holds of the group contract, `templates/group-member.md`.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import type { GroupMember, GroupRun } from "../../src/job/group-cabinet.ts";
import { memberPacket } from "../../src/job/group-packet.ts";

/** The package's group contract, which carries a source comment under each heading (T-09). */
const TEMPLATE = fileURLToPath(new URL("../../templates/group-member.md", import.meta.url));

/** A run of one team on one route, in the rounds draft and critique, of the project folder `root`. */
function groupRun(root: string): GroupRun {
	return {
		id: "run-1",
		root,
		feature: "spec/features/active/F001-demo",
		lead: "lead",
		startedAt: 0,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "provider", model: "model", thinking: "high" } },
		workersPerTeam: 0,
		rounds: ["draft", "critique"],
		round: 1,
		deadline: 0,
		reserveMs: 0,
		stopped: false,
		closed: false,
		members: [],
	} satisfies GroupRun;
}

// T-25 (1): the one function that strips the package texts' source comments keeps them out of every member's task
// too, as out of the context message (R-046 `## Decisions`, 2026-11-28 night default, confirmed by D-143).
test("T-09: a team's packet holds the group contract and its round's instruction without the template's source comments", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-group-packet-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const member = { id: "job-1", team: "team-1", role: "coordinator", deadline: 0, round: 1 } satisfies GroupMember;
	const packet = await memberPacket(groupRun(root), "team-1", member);
	const template = await readFile(TEMPLATE, "utf8");
	assert.deepEqual(
		{
			commented: template.includes("<!-- source: "),
			contract: packet.startsWith("# Group contract\n"),
			round: packet.includes("\nRound 2 of 2: critique. "),
			comments: packet.includes("<!--"),
		},
		{ commented: true, contract: true, round: true, comments: false },
	);
});
