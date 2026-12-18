// src/job/group-packet.ts: what a group member's task holds of the group contract, `templates/group-member.md`, the
// line that ends a team's first round, and the member's place, the packet without its round; and the token budget of
// the fixed text of a member's packet and of each round's continuation (T-09, R-086).
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import {
	memberContract,
	memberPacket,
	memberPlace,
	roundEnd,
	roundInstruction,
	roundNames,
} from "../../src/job/group-packet.ts";
import { FINAL_ROUND, type GroupMember, type GroupRun } from "../../src/job/group-registry.ts";
import { RESULTS_HEADING } from "../../src/job/group-rounds.ts";
import { synthesisRule } from "../../src/runtime/context-message.ts";
import { overBudget } from "../references.ts";

/** The package's group contract, which carries a source comment under each heading (T-09). */
const TEMPLATE = fileURLToPath(new URL("../../templates/group-member.md", import.meta.url));

/** A run of one team on one route, in the rounds draft and critique, of the project folder `root`. */
function groupRun(root: string): GroupRun {
	return {
		id: "run-1",
		root,
		feature: "spec/features/active/F001-demo",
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

/** A project folder in the OS temporary folder, removed after the test. */
async function projectFolder(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-group-packet-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

/** The lines of the group contract as a member's packet holds it: the template's text before its first round. */
async function contractLines(): Promise<string[]> {
	const [contract = ""] = (await readFile(TEMPLATE, "utf8")).split("\n## Round: ");
	return contract
		.split("\n")
		.filter((line) => line.trim() !== "" && !line.startsWith("<!--"))
		.map((line) => line.trim());
}

// T-25 (1): the one function that strips the package texts' source comments keeps them out of every member's task
// too, as out of the context message (R-046 `## Decisions`, 2026-11-28 night default, confirmed by D-143).
test("T-09: a team's packet holds the group contract and its round's instruction without the template's source comments", async (t) => {
	const root = await projectFolder(t);
	const member = { id: "job-1", team: "team-1", role: "team", deadline: 0, round: 1 } satisfies GroupMember;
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

// D-262 (7), Q-173 settlement 6: every round but the final one ends with the line that says what Limen does with the
// team's final message, the first round too, whose instruction the team's first task holds.
test("a team's first-round packet ends with its round's instruction, a blank line and the line of its round 1 result", async (t) => {
	const root = await projectFolder(t);
	const run = { ...groupRun(root), rounds: ["draft", "final"], round: 0 };
	const member = { id: "job-1", team: "team-1", role: "team", deadline: 0, round: 0 } satisfies GroupMember;
	const lines = (await memberPacket(run, "team-1", member)).split("\n");
	assert.deepEqual(
		[lines.at(-3)?.startsWith("Round 1 of 2: draft. "), lines.at(-2), lines.at(-1)],
		[true, "", "Your final message is your round 1 result; Limen saves it for the next round."],
	);
});

// D-262 (7): a worker works in no round of its own, so its packet is the contract and the group's facts alone.
test("a worker's packet holds the group contract and no round's instruction or round line", async (t) => {
	const root = await projectFolder(t);
	const run = { ...groupRun(root), rounds: ["draft", "final"], round: 0 };
	const worker = { id: "job-2", team: "team-1", role: "worker", deadline: 0 } satisfies GroupMember;
	const packet = await memberPacket(run, "team-1", worker);
	const lines = packet.split("\n");
	assert.deepEqual(
		{
			contract: (await contractLines()).filter((line) => !lines.includes(line)),
			rounds: lines.filter((line) => /^Round \d+ of \d+: /.test(line) || line.startsWith("Your final message is")),
		},
		{ contract: [], rounds: [] },
		packet,
	);
});

// R-220 Change 2, Decision 2: a member's fixed text is its packet but the round, which a round's continuation holds with
// its own round, so the packet is built from that place and the round, and the two cannot differ.
test("a team's first packet is its place, a blank line, its round's instruction and its round line, and a worker's its place alone", async (t) => {
	const root = await projectFolder(t);
	const run = { ...groupRun(root), rounds: ["draft", "final"], round: 0 };
	const team = { id: "job-1", team: "team-1", role: "team", deadline: 0, round: 0 } satisfies GroupMember;
	const worker = { id: "job-2", team: "team-1", role: "worker", deadline: 0 } satisfies GroupMember;
	const round = [await roundInstruction(run, 0), ...roundEnd(run, 0)].join("\n");
	const [teamPlace, workerPlace] = await Promise.all([
		memberPlace(run, "team-1", "team"),
		memberPlace(run, "team-1", "worker"),
	]);
	assert.deepEqual(
		{
			team: await memberPacket(run, "team-1", team),
			worker: await memberPacket(run, "team-1", worker),
			rounds: [teamPlace, workerPlace].filter((place) => /^Round \d+ of \d+: /m.test(place)),
		},
		{ team: `${teamPlace}\n\n${round}`, worker: workerPlace, rounds: [] },
	);
});

// R-086 Decision 5 (1): the budget measures the contract that memberContract gives, so it is the contract every place
// starts with.
test("every member's place starts with the contract that memberContract gives, a blank line and the run's root", async (t) => {
	const root = await projectFolder(t);
	const run = groupRun(root);
	const start = `${await memberContract()}\n\nCanonical root: ${root}\n`;
	const places = await Promise.all(["team", "worker"].map((role) => memberPlace(run, "team-1", role)));
	assert.deepEqual(
		places.map((place) => place.startsWith(start)),
		[true, true],
	);
});

/**
 * Each entry is the size in ≈tokens of a fixed part of a group member's task as R-086 measured it at its tree (T-09,
 * D-267 (7)): `contract`, a worker's packet, and for each round of `templates/group-member.md` the most that a team's
 * packet or continuation in that round holds. Each part is Limen's own text alone, with none of a run's values (its
 * paths, ids and route, the approach note, the results' lines), so it counts the same on every machine (R-086 Decision
 * 3). Its budget is its size plus 10 %, rounded up (`overBudget`): a text that would pass the budget enters only when
 * another leaves, or with a raise recorded in adrian-rebuild/plan.md → ## Decisions.
 */
const GROUP_SIZES: Readonly<Record<string, number>> = {
	contract: 212,
	draft: 291,
	critique: 340,
	revise: 300,
	final: 579,
};

/**
 * The fixed text of each entry of `GROUP_SIZES`, built by the functions a packet and a continuation use: the contract;
 * for a round, the contract, a blank line, the round's instruction, a blank line, in the final round the synthesis rule
 * and a blank line, the results' heading line, and the round's end, in the order `roundPrompt` gives them
 * (src/job/group-rounds.ts). A run of every round of the template numbers each instruction.
 */
async function groupFixedTexts(): Promise<Map<string, string>> {
	const contract = await memberContract();
	const names = await roundNames();
	const run = { ...groupRun(""), rounds: names };
	const texts = new Map([["contract", contract]]);
	for (const [round, name] of names.entries()) {
		const synthesis = name === FINAL_ROUND ? [synthesisRule(), ""] : [];
		const lines = [contract, "", await roundInstruction(run, round), "", ...synthesis, RESULTS_HEADING];
		texts.set(name, [...lines, ...roundEnd(run, round)].join("\n"));
	}
	return texts;
}

test("T-09: the fixed part of a group member's packet and of each round's continuation is at most its budget", async () => {
	const over = [...(await groupFixedTexts())].flatMap(([name, text]) => {
		const fault = overBudget(text, GROUP_SIZES[name] ?? 0);
		return fault === undefined ? [] : [`${name}: ${fault}`];
	});
	assert.deepEqual(over, []);
});

test("the group's budget table holds the contract and every round of templates/group-member.md, so a new round gets a budget", async () => {
	assert.deepEqual(Object.keys(GROUP_SIZES), ["contract", ...(await roundNames())]);
});
