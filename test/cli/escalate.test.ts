// `limen escalate` (src/owner/escalation.ts): the registered coordinator's escalation of a ticket that used its review
// rounds, a question of kind escalation with the ticket and four checked parts, which only the owner channel closes;
// each refusal writes nothing (A-015 L3, T-05 3a, R-178).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { jobScope } from "../../src/runtime/launcher.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { fakeCgroup, git, limen, type Plant, plant, registerThisProcess, spentRounds } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** The ticket F012 the tests escalate, a planned one. */
const F012 = "spec/features/planned/F012-login/ticket.md";
/** The four parts, each with its flag, in A-015 L3's order. */
const PARTS = [
	"--problem",
	"the export fails on DST days",
	"--tried",
	"two repairs of the date code",
	"--why",
	"the fixture holds no DST day",
	"--alternatives",
	"split the ticket: a DST fixture first",
] as const;

/**
 * A fresh plant whose registered coordinator is this process, with the ticket at `ticket` committed and `rounds` of its
 * review rounds used; removed after the test.
 */
async function coordinated(t: TestContext, rounds = 3, ticket = F012): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	await mkdir(join(p.root, dirname(ticket)), { recursive: true });
	await writeFile(join(p.root, ticket), "---\nopened: 2026-12-01\n---\n\n# F012 · Login works\n");
	git(p.root, "add", ticket);
	git(p.root, "commit", "-q", "-m", "the ticket F012");
	await spentRounds(p, ticket, rounds);
	return p;
}

/** `limen escalate F012` with `parts`. */
function escalate(p: Plant, parts: readonly string[] = PARTS, env: Readonly<Record<string, string>> = {}) {
	return limen(p, ["escalate", "F012", ...parts], { env });
}

/** The question file `id` of the plant, as JSON. */
function questionFile(p: Plant, id: string): Record<string, unknown> {
	return JSON.parse(readFileSync(join(p.root, ".limen", "questions", `${id}.json`), "utf8"));
}

// A-015 L3: "limen escalate, which checks in code that four parts are present and non-empty … and stores it with the
// ticket"; T-05 3a: it creates a question Q-NNN of kind escalation.
test("limen escalate: the escalation of a ticket at its round limit is Q-001 of kind escalation with the ticket and the four parts, and names the owner channel's two actions", async (t) => {
	const p = await coordinated(t);
	const run = escalate(p);
	assert.equal(run.status, 0, run.stderr);
	const project = basename(p.root);
	assert.deepEqual(
		[readOutcome(run), { ...questionFile(p, "Q-001"), asked: "" }, outputText(run)],
		[
			{ class: "ok", code: null, next: null, ids: { question: "Q-001" } },
			{
				id: "Q-001",
				kind: "escalation",
				asked: "",
				question: "F012 used its 3 review rounds: one more round, or abandon?",
				ticket: "F012",
				problem: "the export fails on DST days",
				tried: "two repairs of the date code",
				why: "the fixture holds no DST day",
				alternatives: "split the ticket: a DST fixture first",
			},
			[
				"Q-001 (escalation): F012 used its 3 review rounds: one more round, or abandon?",
				"Problem: the export fails on DST days",
				"Tried: two repairs of the date code",
				"Why it failed: the fixture holds no DST day",
				"Alternatives: split the ticket: a DST fixture first",
				`Owner channel: round ${project} Q-001 gives one more round; abandon ${project} Q-001 drops the ticket`,
				"Only the owner closes Q-001, through the owner channel; Limen wakes you once the owner chose.",
				"",
			].join("\n"),
		],
	);
});

test("ESCALATION_PARTS: an escalation with a part missing or blank exits 1, names every such part, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = escalate(p, ["--problem", "the export fails on DST days", "--why", "   "]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("here --tried, --why, --alternatives are missing or empty"),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "ESCALATION_PARTS", next: null }, true, before],
		run.stderr,
	);
});

// R-178 Decision (7): an escalation is what A-015 L3 makes it, the exit of a ticket whose rounds are used up.
test("ROUNDS_LEFT: an escalation of a ticket below its round limit exits 1, names its count and its limit, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t, 2);
	const before = snapshot(p.root);
	const run = escalate(p);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("ticket F012 has used 2 of its 3 review rounds"),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "ROUNDS_LEFT", next: null }, true, before],
		run.stderr,
	);
});

// R-178 Decision (4): a ticket that left planned/ and active/ has nothing left to escalate.
test("TICKET_CLOSED: an escalation of a ticket in done/ exits 1 and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t, 3, "spec/features/done/2026-12/F012-login/ticket.md");
	const before = snapshot(p.root);
	const run = escalate(p);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CLOSED", next: null }, before],
		run.stderr,
	);
});

// R-178 Decision (7): one open escalation per ticket, so the owner gets one question per exhausted ticket.
test("ESCALATED: a second escalation of a ticket with an open one exits 1, names its Q-NNN, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	assert.equal(escalate(p).status, 0);
	const before = snapshot(p.root);
	const run = escalate(p);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("the open escalation Q-001"), snapshot(p.root)],
		[1, { class: "refused", code: "ESCALATED", next: "limen status" }, true, before],
		run.stderr,
	);
});

// Gate 2 §2: only the registered coordinator escalates, never a job, whose scope proves it is one.
test("NOT_COORDINATOR: an escalation from a job's scope exits 1 and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = escalate(p, PARTS, { LIMEN_CGROUP: fakeCgroup(jobScope("2026-12-07-f012-login-1a2b3c4d")) });
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("a job is never the coordinator"), snapshot(p.root)],
		[1, "NOT_COORDINATOR", true, before],
		run.stderr,
	);
});
