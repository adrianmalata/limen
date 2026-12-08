// `limen answer` (src/owner/question-changes.ts): the registered coordinator closes a question with a quote that stands
// verbatim at `path:line` of the published copy; it starts nothing and opens no ticket (D-239), and a refused answer
// writes nothing (T-05 (2),
// R-068), a source that a symbolic link of the copy leads to among them (R-169), an escalation, which only the owner
// channel closes (R-178), and a question the owner's decision answered (R-180).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import test, { type TestContext } from "node:test";
import type { Question } from "../../src/job/record.ts";
import { limenCommand } from "../../src/parser.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	copiedSha,
	git,
	jobDir,
	jobRecord,
	limen,
	type Plant,
	plant,
	registerThisProcess,
	republish,
	writeRecord,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** The file of main the answers quote, its second line the owner's decision. */
const DECISIONS = "# Decisions\nDates are exported in UTC, on every machine.\n";
const SOURCE = "docs/decisions.md:2";
const QUOTE = "Dates are exported in UTC";

/**
 * A fresh plant whose registered coordinator is this process, with `docs/decisions.md` committed and published; removed
 * after the test.
 */
async function coordinated(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	await mkdir(join(p.root, "docs"), { recursive: true });
	await writeFile(join(p.root, "docs", "decisions.md"), DECISIONS);
	git(p.root, "add", "docs/decisions.md");
	git(p.root, "commit", "-q", "-m", "the owner's decisions");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	return p;
}

/** A worker's question, as `limen ask` writes it into its record. */
const QUESTION: Question = {
	id: "Q-007",
	kind: "decision",
	asked: "2026-12-04T09:00:00.000Z",
	question: "Export dates in UTC or in local time?",
	know: "the ticket names no time zone",
	options: ["UTC", "local time"],
	recommend: "a",
	because: "the files are compared across machines",
	committed: "the export",
	blocked: "the date format",
};
const JOB = "2026-12-04-f001-export-1a2b3c4d";

/** The job that asked `QUESTION`, planted in `state` with `fields`; its folder. */
async function askingJob(p: Plant, state: "needs-decision" | "running", fields = {}): Promise<string> {
	const dir = jobDir(p, JOB);
	await writeRecord(dir, { state, role: "worker", label: "export · F001", question: QUESTION, ...fields });
	return dir;
}

/** `limen answer` of `id` with `source` and `quote`. */
function answer(p: Plant, id = "Q-007", source = SOURCE, quote = QUOTE) {
	return limen(p, ["answer", id, "--source", source, "--quote", quote]);
}

// T-05 (2), T-07: before R-068 the coordinator answered a worker's plain question file and resumed the branch by hand.
test("limen answer: a job's question is closed with its quote, and next continues the job with a task built from the question and the quote", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	const sha = await copiedSha(p);
	const run = answer(p);
	assert.equal(run.status, 0, run.stderr);
	const task = `Your question Q-007 is answered from main. Question: Export dates in UTC or in local time? Answer: ${SOURCE} says "${QUOTE}". Continue the work with this answer.`;
	const recorded = jobRecord(p, JOB)?.question?.answer;
	assert.deepEqual(
		[readOutcome(run), outputText(run), recorded && { ...recorded, at: "" }],
		[
			{
				class: "ok",
				code: null,
				next: limenCommand("continue", { positionals: [JOB, task] }),
				ids: { question: "Q-007" },
			},
			[
				`Q-007 is closed: line 2 of docs/decisions.md in the published copy at ${sha?.slice(0, 12)} holds the quote.`,
				`Job ${JOB} asked it; the next command continues the job with the answer.`,
				"",
			].join("\n"),
			{ source: SOURCE, quote: QUOTE, commit: sha, at: "" },
		],
	);
});

// D-239: the coordinator's answer from sources already stands quoted in a file on main, so, unlike the owner's answer
// of `decide --answers`, it opens no ticket that would record it again.
test("limen answer: an answer opens no ticket, so HEAD, the tree and spec/ stay as they were", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	const head = git(p.root, "rev-parse", "HEAD");
	const run = answer(p);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).ids,
			git(p.root, "rev-parse", "HEAD"),
			git(p.root, "status", "--porcelain", "--untracked-files=all"),
		],
		[0, { question: "Q-007" }, head, ""],
		run.stderr,
	);
});

// T-05 (2): the coordinator's own question waits for no job, so its answer starts nothing and names no next command.
test("T-05: the coordinator's question is closed in its file with the quote and the copy's commit, and next is null", async (t) => {
	const p = await coordinated(t);
	const asked = limen(p, [
		"ask",
		"--kind",
		"request",
		"--need",
		"a token",
		"--without",
		"no poll",
		"--question",
		"Do you give one?",
	]);
	assert.equal(asked.status, 0, asked.stderr);
	const run = answer(p, "Q-001");
	const file = JSON.parse(readFileSync(join(p.root, ".limen", "questions", "Q-001.json"), "utf8"));
	assert.deepEqual(
		[run.status, readOutcome(run), { ...file.answer, at: "" }],
		[
			0,
			{ class: "ok", code: null, next: null, ids: { question: "Q-001" } },
			{ source: SOURCE, quote: QUOTE, commit: await copiedSha(p), at: "" },
		],
		run.stderr,
	);
});

// T-05 (2): "Code checks that the quote stands at that place on main (the published copy); otherwise it refuses".
test("QUOTE_NOT_FOUND: an answer whose quote is not in that line of the published copy exits 1, writes nothing, and the question stays open", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	const before = snapshot(p.root);
	const run = answer(p, "Q-007", "docs/decisions.md:1");
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes('which holds "# Decisions"'),
			snapshot(p.root),
			jobRecord(p, JOB)?.question?.answer,
		],
		[1, { class: "refused", code: "QUOTE_NOT_FOUND", next: null }, true, before, undefined],
		run.stderr,
	);
});

// A-011 (a): the quote is checked in the published copy, never in the checkout, which a job can write.
test("QUOTE_NOT_FOUND: a quote that stands only in the checkout's line, not the published copy's, exits 1 and writes nothing", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	await writeFile(join(p.root, "docs", "decisions.md"), "# Decisions\nDates are exported in local time.\n");
	const before = snapshot(p.root);
	const run = answer(p, "Q-007", SOURCE, "Dates are exported in local time");
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "QUOTE_NOT_FOUND", before], run.stderr);
});

test("SOURCE_NOT_FOUND: an answer whose source names no file of the published copy exits 1 and writes nothing", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	const before = snapshot(p.root);
	const run = answer(p, "Q-007", "docs/missing.md:2");
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("holds no file docs/missing.md"), snapshot(p.root)],
		[1, "SOURCE_NOT_FOUND", true, before],
		run.stderr,
	);
});

// D-230 (2): the copy keeps a link that a job's branch landed, so a quote read through a linked folder stands in a text
// no review saw.
test("BAD_DATA: an answer whose source is reached through a linked folder of the published copy exits 4, names the link, writes nothing, and the question stays open", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	await mkdir(join(p.root, "notes"));
	await writeFile(join(p.root, "notes", "decisions.md"), DECISIONS);
	await symlink("../notes", join(p.root, "docs", "linked"));
	git(p.root, "add", "notes", "docs/linked");
	git(p.root, "commit", "-q", "-m", "the decisions in a folder that docs/linked names");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = answer(p, "Q-007", "docs/linked/decisions.md:2");
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("/docs/linked: expected a path of the published copy that no symbolic link leads"),
			snapshot(p.root),
			jobRecord(p, JOB)?.question?.answer,
		],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before, undefined],
		run.stderr,
	);
});

test("QUESTION_NOT_FOUND: an answer of a number no question holds exits 1, names limen status and writes nothing", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = answer(p, "Q-009");
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "QUESTION_NOT_FOUND", next: "limen status" }, before],
		run.stderr,
	);
});

test("QUESTION_CLOSED: an answer of an answered question exits 1, names the first answer and writes nothing", async (t) => {
	const p = await coordinated(t);
	const first = {
		source: "docs/decisions.md:1",
		quote: "Decisions",
		commit: "0".repeat(40),
		at: "2026-12-04T10:00:00.000Z",
	};
	await askingJob(p, "needs-decision", { question: { ...QUESTION, answer: first } });
	const before = snapshot(p.root);
	const run = answer(p);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("docs/decisions.md:1 answered it"), snapshot(p.root)],
		[1, "QUESTION_CLOSED", true, before],
		run.stderr,
	);
});

// R-180 Change 7: an owner's answer holds no source, so the refusal names the decision entry that answered.
test("QUESTION_CLOSED: an answer of a question the owner's decision answered exits 1, names that decision and writes nothing", async (t) => {
	const p = await coordinated(t);
	const first = { decision: "D-002", quote: "Daty eksportujemy zawsze w UTC", at: "2026-12-04T10:00:00.000Z" };
	await askingJob(p, "needs-decision", { question: { ...QUESTION, answer: first } });
	const before = snapshot(p.root);
	const run = answer(p);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes("the owner's decision D-002 answered it"),
			snapshot(p.root),
		],
		[1, "QUESTION_CLOSED", true, before],
		run.stderr,
	);
});

/** The coordinator's open escalation Q-003 of the plant's ticket F001, as `limen escalate` writes its file (R-178). */
async function escalation(p: Plant): Promise<string> {
	const file = join(p.root, ".limen", "questions", "Q-003.json");
	await mkdir(join(p.root, ".limen", "questions"), { recursive: true });
	const question = {
		id: "Q-003",
		kind: "escalation",
		asked: "2026-12-07T10:00:00.000Z",
		question: "F001 used its 3 review rounds: one more round, or abandon?",
		ticket: "F001",
		problem: "the export fails on DST days",
		tried: "two repairs of the date code",
		why: "the fixture holds no DST day",
		alternatives: "split the ticket",
	};
	await writeFile(file, `${JSON.stringify(question, null, 2)}\n`);
	return file;
}

// T-05 3a, R-178 Decision (9): only an action of the owner channel closes an escalation, so no quote does; the exact
// owner-channel actions go to the text, since only the owner runs them, and next is null (T-37).
test("QUESTION_ESCALATION: an answer of an open escalation exits 1 with next null, names the owner channel's round and abandon of it, and leaves its file byte for byte", async (t) => {
	const p = await coordinated(t);
	const file = await escalation(p);
	const [text, before] = [readFileSync(file), snapshot(p.root)];
	const run = answer(p, "Q-003");
	const project = basename(p.root);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`round ${project} Q-003`),
			outputText(run).includes(`abandon ${project} Q-003`),
			readFileSync(file).equals(text),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "QUESTION_ESCALATION", next: null }, true, true, true, before],
		run.stderr,
	);
});

// R-068 Change 5: a job's question is answered once its job has ended; only that end puts it in needs-decision.
test("JOB_NOT_FINISHED: an answer of a question whose job still runs exits 1 and writes nothing", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "running");
	const before = snapshot(p.root);
	const run = answer(p);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "JOB_NOT_FINISHED", before], run.stderr);
});

// T-05 (2), gate 2 §2: only the registered coordinator answers, as only it steers.
test("NOT_COORDINATOR: an answer by a process that is no registered coordinator exits 1 and writes nothing", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	await writeFile(
		join(p.root, ".limen", "coordinator.json"),
		`${JSON.stringify({ root: p.root, pid: 2_147_483_646, startedAt: "2026-12-04T08:00:00.000Z" })}\n`,
	);
	const before = snapshot(p.root);
	const run = answer(p);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "NOT_COORDINATOR", before], run.stderr);
});

test("BAD_QUESTION_ID: an answer of a word that is no question number exits 2 and writes nothing", async (t) => {
	const p = await coordinated(t);
	const before = snapshot(p.root);
	const run = answer(p, "Q-7");
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [2, "BAD_QUESTION_ID", before], run.stderr);
});

test("BAD_SOURCE: an answer whose source has no line, or leaves the tree, exits 2 and writes nothing", async (t) => {
	const p = await coordinated(t);
	await askingJob(p, "needs-decision");
	const before = snapshot(p.root);
	const runs = [answer(p, "Q-007", "docs/decisions.md"), answer(p, "Q-007", "../outside.md:1")];
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(p.root)],
		[
			[
				[2, "BAD_SOURCE"],
				[2, "BAD_SOURCE"],
			],
			before,
		],
	);
});
