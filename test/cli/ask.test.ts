// `limen ask` (src/owner/question-changes.ts): a typed question to the owner, a worker's decision in its job's record,
// whose wrapper then ends the job, and the registered coordinator's decision or request in a file of its own, each part
// checked (T-05, T-15, R-068), with the open ticket it is about when `--ticket` names one (R-145).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { JobRecord } from "../../src/job/record.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	engineEvents,
	fakeCgroup,
	git,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	type Plant,
	plant,
	registerThisProcess,
	republish,
	spawnJob,
	waitJob,
	writeRecord,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** A fresh plant whose registered coordinator is this process, so every `limen` the test runs is the coordinator's. */
async function coordinated(t: TestContext): Promise<Plant> {
	const p = await fresh(t);
	await registerThisProcess(p.root);
	return p;
}

/** The words of a request with every part (T-15 (4)). */
const REQUEST = [
	"ask",
	"--kind",
	"request",
	"--need",
	"a GitHub token with read access",
	"--without",
	"the poller stays off",
	"--question",
	"Do you give the token?",
] as const;

/** The words of a coordinator's decision with every part, its rule the plant's ticket's Outcome (T-15 (2), (3)). */
const DECISION = [
	"ask",
	"--kind",
	"decision",
	"--question",
	"Export dates in UTC or in local time?",
	"--rule",
	"spec/features/active/F001-demo/ticket.md#outcome",
	"--know",
	"the ticket names no time zone",
	"--option",
	"UTC: the same file on every machine",
	"--option",
	"local time: matches the screen",
	"--recommend",
	"a",
	"--because",
	"the files are compared across machines",
] as const;

/** The parts a worker's decision gives beyond the coordinator's: what it committed and what blocks (T-05 (1)). */
const JOB_PARTS = ["--committed", "the export of the report", "--blocked", "the date format of the export"] as const;
/** A worker's decision with every part: the coordinator's without the rule, with the job's own two. */
const JOB_DECISION = [...DECISION.filter((_, index) => index !== 5 && index !== 6), ...JOB_PARTS];

/**
 * A job of the plant planted in `state` with `fields`, a worker of no group by default, on a worktree of its own, and the
 * environment its engine gives a command it runs (src/config.ts): the job's id and its project's root as hints, and its
 * scope's cgroup, which the tests' systemd gives it (test/plant.ts).
 */
async function plantedJob(p: Plant, id: string, fields: Partial<JobRecord> = {}) {
	const worktree = join(p.parent, `worktree-${id}`);
	git(p.root, "worktree", "add", "-q", "-b", `limen/${id}`, worktree);
	await writeRecord(jobDir(p, id), {
		state: "running",
		role: "worker",
		label: "export · F001",
		branch: `limen/${id}`,
		worktree,
		...fields,
	});
	const env = { LIMEN_JOB: "1", LIMEN_JOB_ID: id, LIMEN_CONTEXT_ROOT: p.root, LIMEN_CGROUP: fakeCgroup(jobScope(id)) };
	return { worktree, env };
}

const JOB = "2026-12-04-f001-export-1a2b3c4d";

/** What a coordinator's question prints: the coordinator gave its parts, and the hook shows its block (D-244 (7)). */
const RECORDED = "Question Q-001 is recorded; the owner sees its block after your reply, so do not write it again.\n";

// T-15, D-244 (7): the hook shows the block as a chat entry, so the coordinator reads one line and retypes nothing.
test("limen ask: the coordinator's request is Q-001, and its output is the one line that the owner sees its block", async (t) => {
	const p = await coordinated(t);
	const run = limen(p, REQUEST);
	assert.equal(run.status, 0, run.stderr);
	const file = JSON.parse(readFileSync(join(p.root, ".limen", "questions", "Q-001.json"), "utf8"));
	assert.deepEqual(
		[readOutcome(run), outputText(run), file.need],
		[{ class: "ok", code: null, next: null, ids: { question: "Q-001" } }, RECORDED, "a GitHub token with read access"],
	);
});

// T-15 (2), (3): the coordinator's decision names why the owner decides, and its file under .limen/ keeps every part.
test("T-15: the coordinator's decision with a rule of the published copy is a file of its own that keeps every part, and its output is the one line", async (t) => {
	const p = await coordinated(t);
	const run = limen(p, DECISION);
	assert.equal(run.status, 0, run.stderr);
	const file = JSON.parse(readFileSync(join(p.root, ".limen", "questions", "Q-001.json"), "utf8"));
	assert.deepEqual(
		[outputText(run), { ...file, asked: "" }],
		[
			RECORDED,
			{
				id: "Q-001",
				kind: "decision",
				asked: "",
				question: "Export dates in UTC or in local time?",
				options: ["UTC: the same file on every machine", "local time: matches the screen"],
				know: "the ticket names no time zone",
				recommend: "a",
				because: "the files are compared across machines",
				rule: "spec/features/active/F001-demo/ticket.md#outcome",
			},
		],
	);
});

/** Writes a ticket F012 in the lane folder `lane` of the plant's checkout, with no commit, as `ticket new` does. */
async function ticketIn(p: Plant, lane: string): Promise<void> {
	const folder = join(p.root, "spec", "features", lane, "F012-export");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "ticket.md"), "---\nopened: 2026-12-07\n---\n\n# F012 · The export names its zone\n");
}

// D-204 (1), R-145 Decision (4): a coordinator's question names its ticket, so its wait for the owner belongs to it.
test("limen ask: the coordinator's request with --ticket F012 of a planned ticket keeps the number in its file", async (t) => {
	const p = await coordinated(t);
	await ticketIn(p, "planned");
	const run = limen(p, [...REQUEST, "--ticket", "F012"]);
	assert.equal(run.status, 0, run.stderr);
	const file = JSON.parse(readFileSync(join(p.root, ".limen", "questions", "Q-001.json"), "utf8"));
	assert.deepEqual([readOutcome(run).ids, file.ticket], [{ question: "Q-001" }, "F012"]);
});

// R-145 Change 6: the number is checked against the checkout's open lanes before anything is written.
test("NO_TICKET: the coordinator's ask --ticket of a number no folder of planned/ or active/ holds exits 1 and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = limen(p, [...REQUEST, "--ticket", "F012"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("F012"), snapshot(p.root)],
		[1, { class: "refused", code: "NO_TICKET", next: null }, true, before],
		run.stderr,
	);
});

// R-145 Change 6: a question about a closed ticket would wait for the owner on work that is over.
test("TICKET_CLOSED: the coordinator's ask --ticket of a ticket in done/ exits 1 and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	await ticketIn(p, "done/2026-12");
	const before = snapshot(p.root);
	const run = limen(p, [...REQUEST, "--ticket", "F012"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("--ticket"), snapshot(p.root)],
		[1, "TICKET_CLOSED", true, before],
		run.stderr,
	);
});

// R-145 Decision (4): a job's question belongs to its job's ticket, which its record names already.
test("ASK_TICKET: a worker's ask with --ticket exits 2 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await ticketIn(p, "planned");
	const { worktree, env } = await plantedJob(p, JOB);
	const before = snapshot(p.root);
	const run = limen(p, [...JOB_DECISION, "--ticket", "F012"], { cwd: worktree, env });
	assert.deepEqual(
		[run.status, readOutcome(run).class, readOutcome(run).code, snapshot(p.root)],
		[2, "usage", "ASK_TICKET", before],
		run.stderr,
	);
});

// R-068 Change 3: one count per project, the questions of jobs and of the coordinator alike.
test("questions are numbered per project from Q-001, after the highest that a job's record or the coordinator's file holds", async (t) => {
	const p = await coordinated(t);
	await writeRecord(jobDir(p, JOB), {
		state: "needs-decision",
		role: "worker",
		question: { id: "Q-004", kind: "decision", asked: "2026-12-04T09:00:00.000Z", question: "Which one?" },
	});
	const ids = [limen(p, REQUEST), limen(p, REQUEST)].map((run) => readOutcome(run).ids?.question);
	assert.deepEqual(ids, ["Q-005", "Q-006"]);
});

// T-05 (1): before R-068 a worker wrote its question to a plain file in its worktree and named its path.
test("T-05: a worker's decision goes into its running record, and the job's done end makes it needs-decision", async (t) => {
	const p = await fresh(t);
	const id = spawnJob(p, `asks\nlimen ${JSON.stringify(JOB_DECISION)}\nsay asked`);
	assert.equal(waitJob(p, id), "needs-decision");
	const asked = JSON.parse(jobFile(p, id, "fake-limen.json"));
	const record = jobRecord(p, id);
	assert.deepEqual(
		[
			asked.status,
			asked.stdout.split("\n")[0],
			readOutcome(asked).ids,
			record?.question?.id,
			record?.question?.committed,
			record?.question?.options,
		],
		[
			0,
			"Question Q-001 is recorded. End your turn; the job waits for the answer.",
			{ question: "Q-001" },
			"Q-001",
			"the export of the report",
			["UTC: the same file on every machine", "local time: matches the screen"],
		],
		asked.stderr,
	);
});

/**
 * What a test of the wrapper's end after a worker's `limen ask` asserts about job `id` of `p`: its end, the ask's exit
 * code and line, the record's question, the wrapper's log line for its TERM, and whether the engine got that TERM.
 */
function endAfterAsk(p: Plant, id: string): unknown[] {
	const end = waitJob(p, id);
	const asked = JSON.parse(jobFile(p, id, "fake-limen.json"));
	const events = engineEvents(jobDir(p, id)).map(({ event }) => event);
	return [
		end,
		asked.status,
		asked.stdout.split("\n")[0],
		jobRecord(p, id)?.question?.id,
		jobFile(p, id, "log").includes("question Q-001 asked; TERM sent to process group"),
		events.includes("sigterm"),
	];
}
const ENDED_AFTER_ASK = [
	"needs-decision",
	0,
	"Question Q-001 is recorded. End your turn; the job waits for the answer.",
	"Q-001",
	true,
	true,
];

// T-05 (1), R-068 Decisions (8) 1: a job that went on after its question would stay running with the question open, so
// `limen answer` would refuse it while the alerts could ring. `block` stands for the model's next call, which takes
// seconds on a real engine and here never comes, so only the wrapper's end of the engine ends the job.
test("T-05: once a worker's limen ask has returned, the job ends needs-decision while its next call is pending", async (t) => {
	const p = await fresh(t);
	const id = spawnJob(p, `asks\nlimen ${JSON.stringify(JOB_DECISION)}\nblock`);
	assert.deepEqual(endAfterAsk(p, id), ENDED_AFTER_ASK, jobFile(p, id, "log"));
});

// R-068 Decisions (9) 1: the wrapper read the record only after a batch of events that left no call pending, so an ask's
// end read in one chunk with the start of the next call never ended the engine. `join` writes the two events in one
// write; `idle`'s call never returns, and the wrapper's log names it, so it was pending when the job ended.
test("T-05: a worker's job ends needs-decision when its limen ask's end reaches the wrapper in one write with the start of a call that never returns", async (t) => {
	const p = await fresh(t);
	const id = spawnJob(p, `asks\njoin\nlimen ${JSON.stringify(JOB_DECISION)}\nidle`);
	assert.deepEqual(
		[...endAfterAsk(p, id), jobFile(p, id, "log").split("\n").includes("bash sleep 600")],
		[...ENDED_AFTER_ASK, true],
		jobFile(p, id, "log"),
	);
});

test("NOT_COORDINATOR: ask by a process outside every job that is no registered coordinator exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const before = snapshot(p.root);
	const run = limen(p, REQUEST);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "NOT_COORDINATOR", before], run.stderr);
});

// T-05 (1), T-15: an incomplete question refuses with one code that names every part it lacks.
test("QUESTION_PARTS: a coordinator's decision with no --know, no --rule and one --option exits 1 naming each, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = limen(p, ["ask", "--kind", "decision", "--question", "Which?", "--option", "a", "--recommend", "a"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "QUESTION_PARTS", next: null },
			"the coordinator's decision needs --question, --know, --option, --recommend, --because, --rule, and here --know, --because, --rule missing or empty; 1 --option given, each non-empty, where it needs 2 or 3; give every part and ask again\n",
			before,
		],
		run.stderr,
	);
});

// T-05 (1): a decision has 2 or 3 options, so a fourth refuses as one too few does.
test("QUESTION_PARTS: a coordinator's decision with four --option exits 1, names the count it needs, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = limen(p, [...DECISION, "--option", "a third", "--option", "a fourth"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes("4 --option given, each non-empty, where it needs 2 or 3"),
			snapshot(p.root),
		],
		[1, "QUESTION_PARTS", true, before],
		run.stderr,
	);
});

// T-15 (4): a request has no forced options, so one given is a part of another shape.
test("QUESTION_PARTS: a request with an --option exits 1, names it as no part of a request, and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = limen(p, [...REQUEST, "--option", "a token"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("--option not a part of it"), snapshot(p.root)],
		[1, "QUESTION_PARTS", true, before],
		run.stderr,
	);
});

// T-15 (2): "The rule reference of (2) is checked (the file and the anchor exist)".
test("RULE_NOT_FOUND: a coordinator's decision whose rule names no heading of the published copy exits 1 and leaves the snapshot identical", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const words = DECISION.map((word) => (word.endsWith("#outcome") ? `${word.slice(0, -"outcome".length)}scope` : word));
	const run = limen(p, words);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes("has no heading whose anchor is scope"),
			snapshot(p.root),
		],
		[1, "RULE_NOT_FOUND", true, before],
		run.stderr,
	);
});

// T-15 (2), A-011: the rule is read from the published copy, never the checkout, which a job can write.
test("RULE_NOT_FOUND: a rule whose file only the checkout holds exits 1, since the published copy lacks it", async (t) => {
	const p = await coordinated(t);
	await mkdir(join(p.root, "docs"), { recursive: true });
	await writeFile(join(p.root, "docs", "rules.md"), "# Rules\n\n## Time zones\n");
	const before = snapshot(p.root);
	const words = DECISION.map((word) => (word.endsWith("#outcome") ? "docs/rules.md#time-zones" : word));
	const run = limen(p, words);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("holds no file docs/rules.md"), snapshot(p.root)],
		[1, "RULE_NOT_FOUND", true, before],
		run.stderr,
	);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	assert.equal(limen(p, words).status, 0);
});

// T-05 (1): only a worker asks from a job; a reviewer's job is refused.
test("ASK_NOT_WORKER: ask from the scope of a running review job exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { worktree, env } = await plantedJob(p, JOB, { role: "reviewer" });
	const before = snapshot(p.root);
	const run = limen(p, JOB_DECISION, { cwd: worktree, env });
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "ASK_NOT_WORKER", before], run.stderr);
});

// T-03: the job's id in the environment is a hint of where its record is, which the process's own scope checks.
test("ASK_NOT_WORKER: ask whose environment names another job than the scope it runs in exits 1", async (t) => {
	const p = await fresh(t);
	const { worktree, env } = await plantedJob(p, JOB);
	const other = "2026-12-04-f001-other-5e6f7a8b";
	await writeRecord(jobDir(p, other), { state: "running", role: "worker", worktree });
	const before = snapshot(p.root);
	const run = limen(p, JOB_DECISION, { cwd: worktree, env: { ...env, LIMEN_JOB_ID: other } });
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "ASK_NOT_WORKER", before], run.stderr);
});

// R-068 Change 3: a worker asks a decision only; a request is the coordinator's.
test("ASK_KIND: a worker's request exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { worktree, env } = await plantedJob(p, JOB);
	const before = snapshot(p.root);
	const run = limen(p, REQUEST, { cwd: worktree, env });
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "ASK_KIND", before], run.stderr);
});

// T-05 (1): a job asks one question, as its last step.
test("QUESTION_ASKED: a second question of a worker exits 1, names the first, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const first = { id: "Q-001", kind: "decision", asked: "2026-12-04T09:00:00.000Z", question: "Which?" } as const;
	const { worktree, env } = await plantedJob(p, JOB, { question: first });
	const before = snapshot(p.root);
	const run = limen(p, JOB_DECISION, { cwd: worktree, env });
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("asked Q-001 already"), snapshot(p.root)],
		[1, "QUESTION_ASKED", true, before],
		run.stderr,
	);
});

// T-05 (1): a worker's decision has every part of the coordinator's but the rule, and what it committed and what blocks.
test("QUESTION_PARTS: a worker's decision with no --committed and a --rule exits 1 naming both, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { worktree, env } = await plantedJob(p, JOB);
	const before = snapshot(p.root);
	const words = [...JOB_DECISION.slice(0, -JOB_PARTS.length), "--blocked", "the format", "--rule", "a reason"];
	const run = limen(p, words, { cwd: worktree, env });
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			text.includes("--committed missing or empty"),
			text.includes("--rule not a part of it"),
			snapshot(p.root),
		],
		[1, "QUESTION_PARTS", true, true, before],
		run.stderr,
	);
});
