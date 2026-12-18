// src/job/statistics.ts: the operation of `limen stats`, called directly (T-26 (5)): the units of its tokens, the jobs
// of a land, a land's lead time and work time, a closed ticket's work time, the questions to the owner and the criteria
// runs.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { type CriteriaRun, dayOnlyTime, emptyRecord, type JobRecord, type Question } from "../../src/job/record.ts";
import { closedWorkTimes, landsOf, leadTimeOf, projectStatistics, workTimeOf } from "../../src/job/statistics.ts";
import type { QuestionEntry } from "../../src/owner/questions.ts";
import { WIDTH } from "../../src/parser.ts";
import { type TicketRecord, ticketRecords } from "../../src/spec/tickets.ts";
import { type TestProject, testProject, writeRecord } from "../test-project.ts";

type Tokens = {
	readonly input: number;
	readonly cacheWrite: number;
	readonly cacheRead: number;
	readonly output: number;
};

/**
 * The report's lines on a project whose one job has a transcript of one assistant message of `model` with `tokens`,
 * each cost at the rates the seat's price file of the project holds: `models`, or no file when undefined (R-129).
 */
async function report(
	t: TestContext,
	tokens: Tokens,
	{ model = "claude-opus-5-5", models }: { readonly model?: string; readonly models?: object } = {},
): Promise<string[]> {
	const p = await testProject();
	t.after(() => p.cleanup());
	const dir = join(p.root, ".limen", "jobs", "2026-11-02-worker-1a2b3c4d");
	await writeRecord(dir);
	const message = { role: "assistant", content: [], provider: "anthropic", model, usage: tokens };
	const timestamp = "2026-11-02T10:10:00.000Z";
	await mkdir(join(dir, "session"));
	await writeFile(
		join(dir, "session", "2026-11-02T10-00-00-000Z_0b1c.jsonl"),
		`${JSON.stringify({ type: "message", id: "a", parentId: null, timestamp, message })}\n`,
	);
	const prices = join(p.parent, ".limen", "prices.json");
	if (models !== undefined) {
		await mkdir(join(p.parent, ".limen"), { recursive: true });
		await writeFile(prices, JSON.stringify({ version: 1, readAt: timestamp, models }));
	}
	return (await projectStatistics(p.root, undefined, prices)).split("\n");
}
/** The cells of the one row of `lines`, the third line after the heading and the headers, at least two spaces apart. */
const rowCells = (lines: readonly string[]) => (lines[2] ?? "").trim().split(/ {2,}/);

/** The four token cells (input, cache write, cache read, output) of the one row of the report on `tokens`. */
async function tokenCells(t: TestContext, tokens: Tokens): Promise<string[]> {
	return rowCells(await report(t, tokens)).slice(6, 10);
}

test("the decimal of a token count follows its rounded value: 9,949 tokens are 9.9k, and 9,950 to 10,000 are 10k", async (t) => {
	const cells = await tokenCells(t, { input: 9_949, cacheWrite: 9_950, cacheRead: 9_999, output: 10_000 });
	assert.deepEqual(cells, ["9.9k", "10k", "10k", "10k"]);
});

test("the unit of a token count follows its rounded value: 99,499 tokens are 99k, and 99,500 to 100,000 are 0.1M", async (t) => {
	const cells = await tokenCells(t, { input: 99_499, cacheWrite: 99_500, cacheRead: 99_999, output: 100_000 });
	assert.deepEqual(cells, ["99k", "0.1M", "0.1M", "0.1M"]);
});

/** Rates of one tier above 200,000 input tokens of a call, whose products here are exact. */
const TIERED = {
	input: 4,
	output: 20,
	cacheRead: 0.5,
	cacheWrite: 5,
	tiers: [{ inputTokensAbove: 200_000, input: 8, output: 40, cacheRead: 1, cacheWrite: 10 }],
};

// R-129: a turn is priced at the rates of its model, a tier for the call that crossed it, each cache write as 1 h.
test("the cost of a job's turn is its tokens at its model's rates, at the tier its call crossed, as the row's last cell", async (t) => {
	const tokens = { input: 1_000, output: 500, cacheRead: 300_000, cacheWrite: 10_000 };
	// 311,000 input tokens of the call, above 200,000: 8 × 1,000 + 40 × 500 + 1 × 300,000 + 2 × 8 × 10,000, per million.
	const lines = await report(t, tokens, { models: { "claude-opus-5-5": TIERED } });
	assert.deepEqual([lines[1]?.trim().split(/ {2,}/).at(-1), rowCells(lines).at(-1)], ["cost", "$0.49"]);
});

test("the cost of a job whose model has no rates in the price file is unknown, and Not read names the model", async (t) => {
	const tokens = { input: 1_000, output: 500, cacheRead: 300_000, cacheWrite: 10_000 };
	const lines = await report(t, tokens, { model: "claude-opus-4-7", models: { "claude-opus-5-5": TIERED } });
	assert.deepEqual(
		[
			rowCells(lines).at(-1),
			lines.find((line) => line.startsWith("Not read:"))?.includes("no rates for claude-opus-4-7"),
		],
		["unknown", true],
	);
});

const SHA = "a".repeat(40);
/** A finished record of the job `id` that went from `starting` to `done` at the two times, with `fields`. */
function job(id: string, [started, ended]: readonly [string, string], fields: Partial<JobRecord> = {}): JobRecord {
	return {
		...emptyRecord(id),
		state: "done",
		startedAt: started,
		finishedAt: ended,
		transitions: [
			{ from: null, to: "starting", at: started },
			{ from: "starting", to: "running", at: started },
			{ from: "running", to: "done", at: ended },
		],
		...fields,
	};
}
const ids = (records: readonly JobRecord[]) => records.map((record) => record.id);

// D-098 (1): a land's jobs come from `parent` and from the reviewer's branch, never from Git.
test("a land holds its job, the jobs its parent chain reaches and the reviewers of its branch, and no reviewer of another branch", () => {
	const branch = { branch: "limen/2026-11-01-worker-1a2b3c4d" };
	const parent = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		...branch,
	});
	const landed = job("2026-11-01-worker-2b3c4d5e", ["2026-11-01T12:00:00.000Z", "2026-11-01T12:30:00.000Z"], {
		role: "worker",
		parent: parent.id,
		landed: { sha: SHA, at: "2026-11-01T14:00:00.000Z" },
		...branch,
	});
	const reviewer = job("2026-11-01-reviewer-3c4d5e6f", ["2026-11-01T12:40:00.000Z", "2026-11-01T13:00:00.000Z"], {
		role: "reviewer",
		...branch,
	});
	const elsewhere = job("2026-11-01-reviewer-4d5e6f7a", ["2026-11-01T12:40:00.000Z", "2026-11-01T13:00:00.000Z"], {
		role: "reviewer",
		branch: "limen/2026-11-01-worker-9f8e7d6c",
	});
	const lands = landsOf([reviewer, elsewhere, parent, landed], []);
	assert.deepEqual(
		lands.map((land) => ids(land.jobs)),
		[[landed.id, parent.id, reviewer.id]],
	);
});

test("a parent that two lands reach through parent belongs only to the land that came first", () => {
	const parent = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
	});
	const child = (id: string, at: string) =>
		job(id, ["2026-11-01T12:00:00.000Z", "2026-11-01T12:30:00.000Z"], {
			role: "worker",
			parent: parent.id,
			landed: { sha: SHA, at },
		});
	const later = child("2026-11-01-worker-2b3c4d5e", "2026-11-02T09:00:00.000Z");
	const first = child("2026-11-01-worker-3c4d5e6f", "2026-11-01T15:00:00.000Z");
	assert.deepEqual(
		landsOf([later, parent, first], []).map((land) => ids(land.jobs)),
		[[first.id, parent.id], [later.id]],
	);
});

// M-06: a part the records cannot give stays unknown, never guessed (D-057 (4)); a migrated record holds no criteria
// run and no question, so its checks and its wait for the owner are unknown too.
test("a land's lead time runs from its first start to its land, split into its parts, a migrated job's queue, run part, checks and owner wait unknown", () => {
	const branch = "limen/2026-10-09-worker-1a2b3c4d";
	const migrated = { at: "2026-11-20T12:00:00.000Z" };
	const worker = job("2026-10-09-worker-1a2b3c4d", ["2026-10-09T08:00:00.000Z", "2026-10-09T09:20:00.000Z"], {
		role: "worker",
		branch,
		migrated,
		landed: { sha: SHA, at: "2026-10-09T10:00:00.000Z" },
	});
	const reviewer = job("2026-10-09-reviewer-2b3c4d5e", ["2026-10-09T09:30:00.000Z", "2026-10-09T09:55:00.000Z"], {
		role: "reviewer",
		branch,
		queueWait: {
			since: "2026-10-09T09:30:00.000Z",
			diagnosedAt: null,
			diagnosis: null,
			leftAt: "2026-10-09T09:35:00.000Z",
		},
	});
	const [land] = landsOf([worker, reviewer], []);
	assert.ok(land);
	const minutes = (count: number) => count * 60_000;
	assert.deepEqual(leadTimeOf(land), {
		total: minutes(120),
		queue: undefined,
		runs: undefined,
		review: minutes(20),
		checks: undefined,
		owner: undefined,
	});
});

// M-06 is a split: a job waits in the start queue while its record is `running` (src/runtime/wrapper.ts), so its run
// part leaves out its own queue wait, which `queue` counts.
test("a land's queue, job runs and review add up to its jobs' run times: a job's run part leaves out its own queue wait", () => {
	const branch = "limen/2026-11-01-worker-1a2b3c4d";
	const wait = (since: string, leftAt: string) => ({ since, diagnosedAt: null, diagnosis: null, leftAt });
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		branch,
		landed: { sha: SHA, at: "2026-11-01T13:00:00.000Z" },
		queueWait: wait("2026-11-01T10:00:00.000Z", "2026-11-01T10:15:00.000Z"),
	});
	const reviewer = job("2026-11-01-reviewer-2b3c4d5e", ["2026-11-01T11:10:00.000Z", "2026-11-01T11:50:00.000Z"], {
		role: "reviewer",
		branch,
		queueWait: wait("2026-11-01T11:10:00.000Z", "2026-11-01T11:20:00.000Z"),
	});
	const [land] = landsOf([worker, reviewer], []);
	assert.ok(land);
	const minutes = (count: number) => count * 60_000;
	const time = leadTimeOf(land);
	assert.deepEqual(time, {
		total: minutes(180),
		queue: minutes(25),
		runs: minutes(45),
		review: minutes(30),
		checks: 0,
		owner: 0,
	});
	assert.equal((time?.queue ?? 0) + (time?.runs ?? 0) + (time?.review ?? 0), minutes(60) + minutes(40));
});

// R-098, review round 3, note 2: the marker's day-only form had two copies, the writer's and this reader's (T-25 (2)).
test("a land by limen ticket done, whose marker holds the ticket's day at midnight, has no lead time", () => {
	const record = job("2026-11-03-worker-1a2b3c4d", ["2026-11-03T09:00:00.000Z", "2026-11-03T09:50:00.000Z"], {
		role: "worker",
		landed: { sha: SHA, at: dayOnlyTime("2026-11-04") },
	});
	const [land] = landsOf([record], []);
	assert.ok(land);
	assert.equal(leadTimeOf(land), undefined);
});

const minutes = (count: number) => count * 60_000;
/** The path of the ticket numbered `number` as a job's record names it. */
const ticketPath = (number: string) => `spec/features/active/${number}-demo/ticket.md`;
/** A criteria run at the tip `tip` from `startedAt` to `endedAt` with `outcome`, as Limen's runner records it. */
function run(
	tip: string,
	[startedAt, endedAt]: readonly [string | null, string | null],
	outcome: CriteriaRun["outcome"],
	fields: Partial<CriteriaRun> = {},
): CriteriaRun {
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: startedAt ?? "2026-11-01T00:00:00.000Z" };
	return { tip, startedAt, endedAt, outcome, reason: null, results: [], runner, ...fields };
}
/** A question `id` of `kind` asked at `asked`, with `fields`. */
function question(id: string, kind: Question["kind"], asked: string, fields: Partial<Question> = {}): Question {
	return { id, kind, asked, question: `the question ${id}`, ...fields };
}
/** The quoted answer of `limen answer` at `at`. */
const fromSources = (at: string) => ({ source: "spec/vision.md:3", quote: "the vision says so", commit: SHA, at });
/** The owner's answer of `limen decide --answers` at `at`. */
const fromOwner = (at: string) => ({ decision: "D-001", quote: "the owner's words", at });
/** The entry of `question` that the job of `record` asked. */
const askedBy = (record: JobRecord, asked: Question): QuestionEntry => ({
	question: asked,
	job: { id: record.id, jobDir: join("/limen/jobs", record.id), record },
});
/** The entry of the coordinator's `question`, from its file. */
const coordinators = (asked: Question): QuestionEntry => ({
	question: asked,
	file: `/limen/questions/${asked.id}.json`,
});

// D-263 (3), R-219 Decision 1: the work time leaves out the queue, the quota stops and the owner's waits.
test("a land's work time is the sum of its job runs, review and checks, without its queue wait and its wait for the owner", () => {
	const branch = "limen/2026-11-01-worker-1a2b3c4d";
	const wait = (since: string, leftAt: string) => ({ since, diagnosedAt: null, diagnosis: null, leftAt });
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		branch,
		ticket: "spec/features/active/F002-demo/ticket.md",
		landed: { sha: SHA, at: "2026-11-01T15:00:00.000Z" },
		queueWait: wait("2026-11-01T10:00:00.000Z", "2026-11-01T10:15:00.000Z"),
		criteriaRuns: [run("b".repeat(40), ["2026-11-01T11:00:00.000Z", "2026-11-01T11:05:00.000Z"], "passed")],
	});
	const reviewer = job("2026-11-01-reviewer-2b3c4d5e", ["2026-11-01T11:10:00.000Z", "2026-11-01T11:50:00.000Z"], {
		role: "reviewer",
		branch,
		queueWait: wait("2026-11-01T11:10:00.000Z", "2026-11-01T11:20:00.000Z"),
	});
	const asked = question("Q-001", "decision", "2026-11-01T12:00:00.000Z", {
		answer: fromOwner("2026-11-01T14:00:00.000Z"),
	});
	const [land] = landsOf([worker, reviewer], [askedBy(worker, asked)]);
	assert.ok(land);
	assert.equal(workTimeOf(land), minutes(45) + minutes(30) + minutes(5));
});

test("a land's work time is unknown when one of its parts is, as a migrated job's run part", () => {
	const worker = job("2026-10-09-worker-1a2b3c4d", ["2026-10-09T08:00:00.000Z", "2026-10-09T09:20:00.000Z"], {
		role: "worker",
		migrated: { at: "2026-11-20T12:00:00.000Z" },
		landed: { sha: SHA, at: "2026-10-09T10:00:00.000Z" },
	});
	const [land] = landsOf([worker], []);
	assert.ok(land);
	assert.equal(workTimeOf(land), undefined);
});

// R-219 Decision 1: a land's parts come from its jobs' records, so they need no time of the land itself.
test("a land by limen ticket done has a work time though it has no lead time", () => {
	const record = job("2026-11-03-worker-1a2b3c4d", ["2026-11-03T09:00:00.000Z", "2026-11-03T09:50:00.000Z"], {
		role: "worker",
		landed: { sha: SHA, at: dayOnlyTime("2026-11-04") },
	});
	const [land] = landsOf([record], []);
	assert.ok(land);
	assert.deepEqual([leadTimeOf(land), workTimeOf(land)], [undefined, minutes(50)]);
});

/** The ticket records of the closed tickets `numbers`, each in `done/2026-11/` with no front matter. */
function closedTickets(...numbers: readonly string[]): TicketRecord[] {
	const files = numbers.map((number) => ({
		path: `spec/features/done/2026-11/${number}-work/ticket.md`,
		text: `# ${number} · Work ${number} is done\n`,
	}));
	return ticketRecords(files).tickets;
}
/** A finished worker of the ticket `number` that ran `[start, end]` and landed at `at`, with `fields`. */
function ticketLand(
	id: string,
	number: string,
	[start, end, at]: readonly [string, string, string],
	fields: Partial<JobRecord> = {},
): JobRecord {
	return job(id, [start, end], {
		role: "worker",
		ticket: `spec/features/active/${number}-work/ticket.md`,
		landed: { sha: SHA, at },
		...fields,
	});
}

// R-219 Decision 1: a ticket landed several times (`limen land --keep-open`) did the work of each land.
test("a closed ticket's work time is the sum over every land of it, a land by limen ticket done included, with the time of its last land", () => {
	const records = [
		ticketLand("2026-11-02-worker-1a2b3c4d", "F002", [
			"2026-11-02T08:00:00.000Z",
			"2026-11-02T10:00:00.000Z",
			"2026-11-02T11:00:00.000Z",
		]),
		ticketLand("2026-11-03-worker-2b3c4d5e", "F002", [
			"2026-11-03T08:00:00.000Z",
			"2026-11-03T08:30:00.000Z",
			dayOnlyTime("2026-11-04"),
		]),
	];
	assert.deepEqual(closedWorkTimes(closedTickets("F002"), landsOf(records, [])), [
		{
			code: "F002",
			title: "Work F002 is done",
			estimate: null,
			workTime: minutes(150),
			lastLand: Date.parse("2026-11-04T00:00:00.000Z"),
		},
	]);
});

test("a closed ticket has no work time with no land or with a land whose work time is unknown, and an open ticket is no closed one", () => {
	const records = [
		ticketLand("2026-11-02-worker-1a2b3c4d", "F002", [
			"2026-11-02T08:00:00.000Z",
			"2026-11-02T10:00:00.000Z",
			"2026-11-02T11:00:00.000Z",
		]),
		ticketLand(
			"2026-11-03-worker-2b3c4d5e",
			"F002",
			["2026-11-03T08:00:00.000Z", "2026-11-03T08:30:00.000Z", "2026-11-03T09:00:00.000Z"],
			{ migrated: { at: "2026-11-20T12:00:00.000Z" } },
		),
		ticketLand("2026-11-03-worker-3c4d5e6f", "F001", [
			"2026-11-03T08:00:00.000Z",
			"2026-11-03T08:30:00.000Z",
			"2026-11-03T09:00:00.000Z",
		]),
	];
	const open = ticketRecords([
		{ path: "spec/features/active/F001-work/ticket.md", text: "---\nopened: 2026-11-01\n---\n\n# F001 · Work\n" },
	]).tickets;
	const closed = closedWorkTimes([...open, ...closedTickets("F002", "F003")], landsOf(records, []));
	assert.deepEqual(
		closed.map(({ code, workTime, lastLand }) => [code, workTime, lastLand]),
		[
			["F002", undefined, Date.parse("2026-11-03T09:00:00.000Z")],
			["F003", undefined, undefined],
		],
	);
});

// R-159: a continuation copies its parent's run at the same tip, which ran once, so its time counts once (Decision (4)).
test("a land's checks are its jobs' criteria run times, a run a continuation copied from its parent counted once", () => {
	const branch = "limen/2026-11-01-worker-1a2b3c4d";
	const first = run("b".repeat(40), ["2026-11-01T11:00:00.000Z", "2026-11-01T11:10:00.000Z"], "failed");
	const parent = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		branch,
		criteriaRuns: [first],
	});
	const child = job("2026-11-01-worker-2b3c4d5e", ["2026-11-01T11:20:00.000Z", "2026-11-01T12:00:00.000Z"], {
		role: "worker",
		branch,
		parent: parent.id,
		landed: { sha: SHA, at: "2026-11-01T13:00:00.000Z" },
		criteriaRuns: [
			{ ...first, copiedFrom: parent.id },
			run("c".repeat(40), ["2026-11-01T12:00:00.000Z", "2026-11-01T12:05:00.000Z"], "passed"),
		],
	});
	const [land] = landsOf([parent, child], []);
	assert.ok(land);
	assert.equal(leadTimeOf(land)?.checks, minutes(15));
});

// D-242 (5): a job's question belongs to its job's ticket, a coordinator's to the ticket `ask --ticket` named.
test("a land's owner wait is the time to an answer of its job's question and of the coordinator's question about its ticket", () => {
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		landed: { sha: SHA, at: "2026-11-01T18:00:00.000Z" },
	});
	const own = question("Q-001", "decision", "2026-11-01T10:30:00.000Z", {
		answer: fromSources("2026-11-01T11:30:00.000Z"),
	});
	const about = question("Q-002", "request", "2026-11-01T12:00:00.000Z", {
		ticket: "F001",
		answer: fromOwner("2026-11-01T14:00:00.000Z"),
	});
	const elsewhere = question("Q-003", "decision", "2026-11-01T12:00:00.000Z", {
		ticket: "F002",
		answer: fromOwner("2026-11-01T17:00:00.000Z"),
	});
	const [land] = landsOf([worker], [askedBy(worker, own), coordinators(about), coordinators(elsewhere)]);
	assert.ok(land);
	assert.equal(leadTimeOf(land)?.owner, minutes(180));
});

// T-05 (6), Decision (1): an escalation waits for the owner until the owner channel resolved it.
test("a land's owner wait counts an escalation of its ticket until its resolution", () => {
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		landed: { sha: SHA, at: "2026-11-01T18:00:00.000Z" },
	});
	const escalation = question("Q-001", "escalation", "2026-11-01T11:00:00.000Z", {
		ticket: "F001",
		resolved: { by: "round", at: "2026-11-01T11:45:00.000Z" },
	});
	const [land] = landsOf([worker], [coordinators(escalation)]);
	assert.ok(land);
	assert.equal(leadTimeOf(land)?.owner, minutes(45));
});

// z. 10: a run still pending has no time yet, so the land's checks are unknown, never a smaller sum; its owner wait,
// with no question, is 0.
test("a land whose criteria run has no end has no checks part", () => {
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		landed: { sha: SHA, at: "2026-11-01T13:00:00.000Z" },
		criteriaRuns: [run("b".repeat(40), ["2026-11-01T11:00:00.000Z", null], "pending")],
	});
	const [land] = landsOf([worker], []);
	assert.ok(land);
	const time = leadTimeOf(land);
	assert.deepEqual([time?.checks, time?.owner], [undefined, 0]);
});

// z. 10: an open question has no time to an answer yet, so the land's owner wait is unknown, never a smaller sum; its
// checks, with no run, are 0.
test("a land with an open question of its ticket has no owner wait part", () => {
	const worker = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		landed: { sha: SHA, at: "2026-11-01T13:00:00.000Z" },
	});
	const open = question("Q-001", "decision", "2026-11-01T12:00:00.000Z", { ticket: "F001" });
	const [land] = landsOf([worker], [coordinators(open)]);
	assert.ok(land);
	const time = leadTimeOf(land);
	assert.deepEqual([time?.checks, time?.owner], [0, undefined]);
});

/** A project removed after the test, with no price file: these tests read no transcript. */
async function project(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	return p;
}
/** The job folder `id` of the project `p`. */
const jobDir = (p: TestProject, id: string) => join(p.root, ".limen", "jobs", id);
/** Writes the coordinator's `asked` as its file in `.limen/questions/` of the project `p`, as `limen ask` writes it. */
async function askedFile(p: TestProject, asked: Question): Promise<void> {
	const folder = join(p.root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, `${asked.id}.json`), `${JSON.stringify(asked, null, 2)}\n`);
}
/** The lines of `limen stats` on the project `p`. */
async function statistics(p: TestProject): Promise<string[]> {
	return (await projectStatistics(p.root, undefined, join(p.parent, ".limen", "prices.json"))).split("\n");
}
/** The lines of `lines` from the one that starts with `first`, `count` of them. */
function linesFrom(lines: readonly string[], first: string, count: number): string[] {
	const at = lines.findIndex((line) => line.startsWith(first));
	return at === -1 ? [] : lines.slice(at, at + count);
}

/**
 * A project with four questions: a worker's decision on F001 answered from the sources in an hour, the coordinator's
 * decision on F001 answered by the owner in two, the coordinator's request about no ticket, open, and the coordinator's
 * escalation of F002, resolved with one more round in 45 minutes. F001 and F003 landed, F002 did not.
 */
async function questions(p: TestProject): Promise<void> {
	const id = "2026-11-02-worker-1a2b3c4d";
	await writeRecord(
		jobDir(p, id),
		job(id, ["2026-11-02T09:00:00.000Z", "2026-11-02T10:00:00.000Z"], {
			role: "worker",
			ticket: ticketPath("F001"),
			landed: { sha: SHA, at: "2026-11-03T12:00:00.000Z" },
			question: question("Q-001", "decision", "2026-11-02T09:30:00.000Z", {
				answer: fromSources("2026-11-02T10:30:00.000Z"),
			}),
		}),
	);
	const other = "2026-11-04-worker-2b3c4d5e";
	await writeRecord(
		jobDir(p, other),
		job(other, ["2026-11-04T09:00:00.000Z", "2026-11-04T10:00:00.000Z"], {
			role: "worker",
			ticket: ticketPath("F003"),
			landed: { sha: SHA, at: "2026-11-04T12:00:00.000Z" },
		}),
	);
	await askedFile(
		p,
		question("Q-002", "decision", "2026-11-02T12:00:00.000Z", {
			ticket: "F001",
			answer: fromOwner("2026-11-02T14:00:00.000Z"),
		}),
	);
	await askedFile(p, question("Q-003", "request", "2026-11-03T09:00:00.000Z"));
	await askedFile(
		p,
		question("Q-004", "escalation", "2026-11-04T08:00:00.000Z", {
			ticket: "F002",
			resolved: { by: "round", at: "2026-11-04T08:45:00.000Z" },
		}),
	);
}

// T-05 (6), T-40: decisions, requests and escalations apart, each answered from the sources, by the owner, resolved by
// the owner channel, abandoned with its job (R-138 Decision (4)) or open, with the median time to an answer (D-242 (5)).
test("limen stats counts the questions per kind as asked, answered from sources, by the owner, resolved, abandoned and open, with the median time to an answer", async (t) => {
	const p = await project(t);
	await questions(p);
	assert.deepEqual(linesFrom(await statistics(p), "Questions (", 5), [
		"Questions (4, 2026-11-02 to 2026-11-04)",
		"  kind        asked  from sources  by the owner  resolved  abandoned  open  median time to an answer",
		"  decision        2             1             1         0          0     0                    1 h 30",
		"  request         1             0             0         0          0     1                         —",
		"  escalation      1             0             0         1          0     0                    0 h 45",
	]);
});

// T-40, D-242 (5): a question's cause is its asker, a job's role or the coordinator, and an escalation's the round limit.
test("limen stats counts the questions by cause: the asking job's role, the coordinator, and the round limit of an escalation", async (t) => {
	const p = await project(t);
	await questions(p);
	assert.deepEqual(
		(await statistics(p)).filter((line) => line.startsWith("Questions by cause:")),
		["Questions by cause: coordinator 2 · round limit 1 · worker 1"],
	);
});

// M-08: the touchpoints of the landed tickets over their number; a question of no ticket counts apart (R-145).
test("limen stats gives the questions per landed ticket by kind, and counts a question of no ticket apart", async (t) => {
	const p = await project(t);
	await questions(p);
	assert.deepEqual(linesFrom(await statistics(p), "Questions per landed ticket", 2), [
		"Questions per landed ticket (2 tickets): 1.0 · decision 1.0 · request 0.0 · escalation 0.0",
		"Questions of no ticket: 1",
	]);
});

// R-159 point 34: the check results and their times, each job's own runs, never a continuation's copy (Decision (4)).
test("limen stats counts the criteria runs by outcome with their median time, a continuation's copy not counted", async (t) => {
	const p = await project(t);
	const parent = "2026-11-02-worker-1a2b3c4d";
	const failed = run("b".repeat(40), ["2026-11-02T11:00:00.000Z", "2026-11-02T11:20:00.000Z"], "failed");
	await writeRecord(
		jobDir(p, parent),
		job(parent, ["2026-11-02T10:00:00.000Z", "2026-11-02T11:00:00.000Z"], { role: "worker", criteriaRuns: [failed] }),
	);
	const child = "2026-11-02-worker-2b3c4d5e";
	await writeRecord(
		jobDir(p, child),
		job(child, ["2026-11-02T12:00:00.000Z", "2026-11-02T13:00:00.000Z"], {
			role: "worker",
			parent,
			criteriaRuns: [
				{ ...failed, copiedFrom: parent },
				run("c".repeat(40), ["2026-11-02T13:00:00.000Z", "2026-11-02T13:10:00.000Z"], "passed"),
				run("d".repeat(40), ["2026-11-02T14:00:00.000Z", null], "pending"),
			],
		}),
	);
	assert.deepEqual(
		(await statistics(p)).filter((line) => line.startsWith("Criteria runs")),
		["Criteria runs (3): pending 1 · passed 1 · failed 1 · median time 0 h 15"],
	);
});

// z. 10: a part the records cannot give is named on Not read, as the other parts of a lead time are (D-057 (4)).
test("limen stats names on Not read a land whose criteria run or question has no end", async (t) => {
	const p = await project(t);
	const id = "2026-11-02-worker-1a2b3c4d";
	await writeRecord(
		jobDir(p, id),
		job(id, ["2026-11-02T10:00:00.000Z", "2026-11-02T11:00:00.000Z"], {
			role: "worker",
			ticket: ticketPath("F001"),
			landed: { sha: SHA, at: "2026-11-02T13:00:00.000Z" },
			criteriaRuns: [run("b".repeat(40), ["2026-11-02T11:00:00.000Z", null], "pending")],
		}),
	);
	await askedFile(p, question("Q-001", "decision", "2026-11-02T12:00:00.000Z", { ticket: "F001" }));
	assert.deepEqual(
		(await statistics(p)).filter((line) => line.startsWith("Not read:")),
		["Not read: the checks of 1 land · the owner wait of 1 land"],
	);
});

// T-10: the lead time's parts wrap, so a long wait keeps every line of the view within the width.
test("T-10: limen stats wraps the parts of a land's lead time within 100 characters when their times are long", async (t) => {
	const p = await project(t);
	const branch = "limen/2000-01-01-worker-1a2b3c4d";
	const worker = "2000-01-01-worker-1a2b3c4d";
	await writeRecord(
		jobDir(p, worker),
		job(worker, ["2000-01-01T00:00:00.000Z", "2012-01-01T00:00:00.000Z"], {
			role: "worker",
			branch,
			ticket: ticketPath("F001"),
			landed: { sha: SHA, at: "2026-12-01T12:00:00.000Z" },
			criteriaRuns: [run("b".repeat(40), ["2000-01-01T00:00:00.000Z", "2011-01-01T00:00:00.000Z"], "passed")],
		}),
	);
	const reviewer = "2012-01-01-reviewer-2b3c4d5e";
	await writeRecord(
		jobDir(p, reviewer),
		job(reviewer, ["2012-01-01T00:00:00.000Z", "2024-01-01T00:00:00.000Z"], { role: "reviewer", branch }),
	);
	await askedFile(
		p,
		question("Q-001", "decision", "2000-01-02T00:00:00.000Z", {
			ticket: "F001",
			answer: fromOwner("2026-11-30T00:00:00.000Z"),
		}),
	);
	const lines = linesFrom(await statistics(p), "Lead time per land", 3);
	assert.deepEqual(
		[lines.every((line) => line.length <= WIDTH), lines[2]?.startsWith("  owner wait ")],
		[true, true],
		lines.join("\n"),
	);
});

/** The marker `limen abandon` writes on the job it gave up on at `at`. */
const abandonedAt = (at: string) => ({ branch: "limen/abandon/2026-11-01-worker-1a2b3c4d", commit: SHA, at });

// R-076 open point 1, R-138 Decision (4): `limen status` takes such a question for closed (`isOpen`), and stats agrees.
test("limen stats counts an unanswered question of an abandoned job as abandoned, not open", async (t) => {
	const p = await project(t);
	const id = "2026-11-02-worker-1a2b3c4d";
	await writeRecord(
		jobDir(p, id),
		job(id, ["2026-11-02T09:00:00.000Z", "2026-11-02T10:00:00.000Z"], {
			role: "worker",
			ticket: ticketPath("F001"),
			question: question("Q-001", "decision", "2026-11-02T09:30:00.000Z"),
			abandoned: abandonedAt("2026-11-02T12:00:00.000Z"),
		}),
	);
	assert.deepEqual(linesFrom(await statistics(p), "Questions (", 3), [
		"Questions (1, 2026-11-02 to 2026-11-02)",
		"  kind        asked  from sources  by the owner  resolved  abandoned  open  median time to an answer",
		"  decision        1             0             0         0          1     0                         —",
	]);
});

// R-138 Decision (4): the land waited for the owner on that question until the job was given up on, so its wait ends.
test("a land's owner wait counts an unanswered question of an abandoned job of its ticket until the job's abandon", () => {
	const gaveUp = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		abandoned: abandonedAt("2026-11-01T11:40:00.000Z"),
	});
	const landed = job("2026-11-01-worker-2b3c4d5e", ["2026-11-01T12:00:00.000Z", "2026-11-01T13:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		landed: { sha: SHA, at: "2026-11-01T15:00:00.000Z" },
	});
	const asked = question("Q-001", "decision", "2026-11-01T10:40:00.000Z");
	const [land] = landsOf([gaveUp, landed], [askedBy(gaveUp, asked)]);
	assert.ok(land);
	assert.equal(leadTimeOf(land)?.owner, minutes(60));
});

// R-076 open point 5, R-138 Decision (5): the lead time of the ticket's last land had ended before such a question.
test("a question asked after its ticket's last land belongs to no land", () => {
	const landed = job("2026-11-01-worker-1a2b3c4d", ["2026-11-01T10:00:00.000Z", "2026-11-01T11:00:00.000Z"], {
		role: "worker",
		ticket: ticketPath("F001"),
		landed: { sha: SHA, at: "2026-11-01T13:00:00.000Z" },
	});
	const late = question("Q-001", "request", "2026-11-01T14:00:00.000Z", {
		ticket: "F001",
		answer: fromOwner("2026-11-01T16:00:00.000Z"),
	});
	const [land] = landsOf([landed], [coordinators(late)]);
	assert.deepEqual(land?.questions, []);
});

// R-076 open point 3, R-138 Decision (6): `limen status` refuses such a file (BAD_DATA); stats names it, as a record.
test("limen stats counts a question file that does not parse on Not read and prints the rest of the report", async (t) => {
	const p = await project(t);
	await askedFile(p, question("Q-001", "decision", "2026-11-02T12:00:00.000Z"));
	await writeFile(join(p.root, ".limen", "questions", "Q-002.json"), "{");
	const lines = await statistics(p);
	assert.deepEqual(
		[lines.find((line) => line.startsWith("Questions (")), lines.filter((line) => line.startsWith("Not read:"))],
		[
			"Questions (1, 2026-11-02 to 2026-11-02)",
			["Not read: 1 question file that does not parse (.limen/questions/Q-002.json)"],
		],
	);
});
