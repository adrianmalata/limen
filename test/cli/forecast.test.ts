// `limen forecast` on records, question files and ticket folders written by hand: the forecast of one ticket, of a
// series, of a milestone and of the project from the history of its lands, the error of the closed tickets' estimates
// against their work times (R-219), and its refusals (D-204 (2), R-146).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, test } from "node:test";
import type { JobRecord, Question } from "../../src/job/record.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import { limen, type TestProject, testProject, writeRecord } from "../test-project.ts";

const SHA = "a".repeat(40);
const ROUTE = { engine: "pi", provider: "anthropic", model: "claude-opus-5-5", thinking: "high" };
const SUCCESS = '{"class":"ok","code":null,"next":null}';

/** A land as the fixture writes it: its job's id, its ticket (none for a job of no ticket), its start and its land. */
type Landing = {
	readonly id: string;
	readonly ticket?: string;
	readonly start: string;
	readonly at: string;
	readonly migrated?: true;
};

/** Writes the record of a done worker of `landing` that landed, with the ticket path a job of a done ticket holds. */
async function landed(p: TestProject, landing: Landing): Promise<void> {
	const { id, ticket, start, at, migrated } = landing;
	const fields: Partial<JobRecord> = {
		role: "worker",
		route: ROUTE,
		...(ticket === undefined ? {} : { ticket: `spec/features/done/2026-11/${ticket}-work/ticket.md` }),
		state: "done",
		startedAt: start,
		finishedAt: at,
		transitions: [
			{ from: null, to: "starting", at: start },
			{ from: "starting", to: "running", at: start },
			{ from: "running", to: "done", at },
		],
		landed: { sha: SHA, at },
		...(migrated ? { migrated: { at: "2026-11-20T12:00:00.000Z" } } : {}),
	};
	await writeRecord(join(p.root, ".limen", "jobs", id), fields);
}

/** Writes the ticket `number` in the folder `lane` (below spec/features/) with the front matter lines `fields`. */
async function ticketFile(p: TestProject, lane: string, number: string, fields: readonly string[]): Promise<void> {
	const folder = join(p.root, "spec", "features", lane, `${number}-work`);
	await mkdir(folder, { recursive: true });
	const text = ["---", "opened: 2026-11-01", ...fields, "---", "", `# ${number} · Work ${number} is done`, ""];
	await writeFile(join(folder, "ticket.md"), text.join("\n"));
}

/** Writes the coordinator's request `id` about the ticket `number`, asked at `asked` and answered by the owner at `at`. */
async function request(p: TestProject, id: string, number: string, asked: string, at: string): Promise<void> {
	const question: Question = {
		id,
		kind: "request",
		asked,
		question: "Which time zone do the exports use?",
		ticket: number,
		need: "the time zone",
		without: "the export waits",
		answer: { decision: "D-001", quote: "write the dates in UTC", at },
	};
	const folder = join(p.root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, `${id}.json`), `${JSON.stringify(question, null, 2)}\n`);
}

/**
 * The history's lands: seven of a ticket with a lead time, landed on 2026-11-02 (two), 11-04, 11-05 (three) and 11-07,
 * so its days hold 2, 0, 1, 3, 0 and 1 lands; their lead times are 2, 6, 12, 3, 8, 28 and 24.5 hours, and F007's job
 * is a migrated record, whose wait for the owner no record holds. Beside them a land by `limen ticket done`, which has
 * no lead time, and a land of no ticket.
 */
const HISTORY: readonly Landing[] = [
	{
		id: "2026-11-02-worker-0a000001",
		ticket: "F002",
		start: "2026-11-02T08:00:00.000Z",
		at: "2026-11-02T10:00:00.000Z",
	},
	{
		id: "2026-11-02-worker-0a000002",
		ticket: "F003",
		start: "2026-11-02T09:00:00.000Z",
		at: "2026-11-02T15:00:00.000Z",
	},
	{
		id: "2026-11-03-worker-0a000003",
		ticket: "F004",
		start: "2026-11-03T22:00:00.000Z",
		at: "2026-11-04T10:00:00.000Z",
	},
	{
		id: "2026-11-05-worker-0a000004",
		ticket: "F005",
		start: "2026-11-05T08:00:00.000Z",
		at: "2026-11-05T11:00:00.000Z",
	},
	{
		id: "2026-11-05-worker-0a000005",
		ticket: "F006",
		start: "2026-11-05T06:00:00.000Z",
		at: "2026-11-05T14:00:00.000Z",
	},
	{
		id: "2026-11-04-worker-0a000006",
		ticket: "F007",
		start: "2026-11-04T12:00:00.000Z",
		at: "2026-11-05T16:00:00.000Z",
		migrated: true,
	},
	{
		id: "2026-11-06-worker-0a000007",
		ticket: "F008",
		start: "2026-11-06T09:00:00.000Z",
		at: "2026-11-07T09:30:00.000Z",
	},
];
const LEFT_OUT: readonly Landing[] = [
	{
		id: "2026-11-02-worker-0a000008",
		ticket: "F014",
		start: "2026-11-02T08:00:00.000Z",
		at: "2026-11-03T00:00:00.000Z",
	},
	{ id: "2026-11-04-worker-0a000009", start: "2026-11-04T08:00:00.000Z", at: "2026-11-04T09:00:00.000Z" },
];

/**
 * A project with the lands of `HISTORY` and `LEFT_OUT`; the owner's answers to three requests, which kept F003's land
 * waiting 1 hour, F006's 2 hours and F008's 30 minutes; the done tickets with their estimates, 120m, 4h, 1d, none,
 * 4h, 1d and 1d, F002 naming the milestone m1, so their work times over them are 1, 1.5, 0.5, 2 and 1.02, and F007's
 * migrated job has none; and the open tickets: the project's active F001, and the planned F010, F011 and F012 of the
 * milestone m2.
 */
async function project(): Promise<TestProject> {
	const p = await testProject();
	for (const landing of [...HISTORY, ...LEFT_OUT]) {
		await landed(p, landing);
	}
	await request(p, "Q-001", "F003", "2026-11-02T11:00:00.000Z", "2026-11-02T12:00:00.000Z");
	await request(p, "Q-002", "F006", "2026-11-05T09:00:00.000Z", "2026-11-05T11:00:00.000Z");
	await request(p, "Q-003", "F008", "2026-11-06T20:00:00.000Z", "2026-11-06T20:30:00.000Z");
	const estimates = { F002: "120m", F003: "4h", F004: "1d", F005: null, F006: "4h", F007: "1d", F008: "1d" };
	for (const [number, estimate] of Object.entries(estimates)) {
		const milestone = number === "F002" ? ["milestone: docs/plan.md#m1"] : [];
		await ticketFile(p, "done/2026-11", number, [...(estimate ? [`estimate: ${estimate}`] : []), ...milestone]);
	}
	for (const number of ["F010", "F011", "F012"]) {
		await ticketFile(p, "planned", number, ["milestone: docs/plan.md#m2"]);
	}
	return p;
}

const p = await project();
after(() => p.cleanup());

/**
 * The lines every forecast of the project prints after its own: its history's, its estimates' over the closed tickets'
 * work times (R-219), and what it left out.
 */
const HISTORY_LINE = "History: 7 lands with a ticket and a lead time, 2026-11-02 to 2026-11-07 (6 days)";
const TAIL = [
	"Estimates (5 tickets): median work time over estimate 1.0 · a day counts 24 hours of work time",
	"Not read: the lead time of 1 land · 1 land of no ticket · the owner wait of 1 land",
	"  the work time of 1 closed ticket with an estimate",
	"",
];
/** The owner's share of the history's lead time: 3.5 of the 55.5 hours of the six lands whose wait is known. */
const OWNER_SHARE = "  owner wait: 6% of the history's lead time";

/** The text of `limen forecast <args>` on the project, run twice, after checking both runs end with the same success. */
function forecastTwice(args: readonly string[]): string[] {
	const runs = [limen(p, ["forecast", ...args]), limen(p, ["forecast", ...args])];
	for (const run of runs) {
		assert.equal(run.status, 0, run.stderr);
		assert.equal(run.stdout.trimEnd().split("\n").at(-1), SUCCESS);
	}
	const [first, second] = runs.map((run) => outputText(run));
	assert.equal(second, first, "the seeded forecast prints the same text on each run");
	return (first ?? "").split("\n");
}

// The simulation's percentiles over 10,000 trials, each drawing a day of 2, 0, 1, 3, 0 or 1 lands: 4, 6 and 7 days for
// four tickets, from an independent run of the same seeded generator (R-146 Change 2).
test("limen forecast: the project's planned and active tickets, by the seeded simulation of the history's days", () => {
	assert.deepEqual(forecastTwice([]), [
		"Forecast for the project's 4 planned and active tickets: F001 · F010 · F011 · F012",
		HISTORY_LINE,
		"Days from now to land them (10,000 trials): 50% 4 days · 85% 6 days · 95% 7 days",
		OWNER_SHARE,
		...TAIL,
	]);
});

// Nearest rank over the seven lead times 2, 3, 6, 8, 12, 24.5 and 28 hours, and over the six known owner waits 0, 0, 0,
// 0.5, 1 and 2 hours.
test("limen forecast: one ticket, by the percentiles of the history's lead times and apart their owner wait", () => {
	assert.deepEqual(forecastTwice(["F010"]), [
		"Forecast for F010",
		HISTORY_LINE,
		"Lead time from start to land: 50% 8 h 00 · 85% 24 h 30 · 95% 28 h 00",
		"  owner wait: 50% 0 h 00 · 85% 2 h 00 · 95% 2 h 00",
		...TAIL,
	]);
});

test("limen forecast: two tickets as a series, in the order of their numbers, by the seeded simulation", () => {
	assert.deepEqual(forecastTwice(["F010", "f001"]), [
		"Forecast for 2 tickets: F001 · F010",
		HISTORY_LINE,
		"Days from now to land them (10,000 trials): 50% 2 days · 85% 3 days · 95% 5 days",
		OWNER_SHARE,
		...TAIL,
	]);
});

test("limen forecast: --milestone, the planned and active tickets whose milestone is that value, by the seeded simulation", () => {
	assert.deepEqual(forecastTwice(["--milestone", "docs/plan.md#m2"]), [
		"Forecast for the 3 planned and active tickets of docs/plan.md#m2: F010 · F011 · F012",
		HISTORY_LINE,
		"Days from now to land them (10,000 trials): 50% 3 days · 85% 5 days · 95% 6 days",
		OWNER_SHARE,
		...TAIL,
	]);
});

test("T-10: limen forecast wraps a heading wider than 100 characters at a word, as every generated view", async (t) => {
	const long = await testProject();
	t.after(() => long.cleanup());
	for (const landing of HISTORY.slice(0, 5)) {
		await landed(long, landing);
	}
	const milestone = "docs/milestones/2026-q1-the-synchronizer-of-every-project.md#m2-the-sync-engine";
	await ticketFile(long, "planned", "F010", [`milestone: ${milestone}`]);
	const run = limen(long, ["forecast", "--milestone", milestone]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[lines.slice(0, 2), lines.filter((line) => line.length > 100)],
		[["Forecast for the 1 planned and active ticket of", `    ${milestone}: F010`], []],
	);
});

// A question file that does not parse would make a land's owner wait look known and smaller, so it is named (T-01).
test("limen forecast names on Not read a record and a question file that do not parse, beside the lands it left out", async (t) => {
	const damaged = await testProject();
	t.after(() => damaged.cleanup());
	for (const landing of [...HISTORY.slice(0, 5), ...LEFT_OUT]) {
		await landed(damaged, landing);
	}
	const broken = join(damaged.root, ".limen", "jobs", "2026-11-06-worker-0a00000a");
	await mkdir(broken, { recursive: true });
	await writeFile(join(broken, "record.json"), '{"version":1,"id":"2026-11-06-worker');
	const questions = join(damaged.root, ".limen", "questions");
	await mkdir(questions, { recursive: true });
	await writeFile(join(questions, "Q-001.json"), "{");
	const run = limen(damaged, ["forecast", "F001"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.deepEqual(lines.slice(lines.findIndex((line) => line.startsWith("Not read: "))), [
		"Not read: 1 record that does not parse (limen status --all)",
		"  1 question file that does not parse (.limen/questions/Q-001.json) · the lead time of 1 land",
		"  1 land of no ticket",
		"",
	]);
});

/** The run of `limen forecast <args>` on the project, which must leave its state snapshot identical (T-04). */
function refusedRun(args: readonly string[]) {
	const before = snapshot(p.root);
	const run = limen(p, ["forecast", ...args]);
	assert.deepEqual(snapshot(p.root), before);
	return run;
}

test("NO_TICKET: limen forecast of a number with no ticket folder exits 1, names the number and writes nothing", () => {
	const run = refusedRun(["F010", "F099"]);
	assert.equal(run.status, 1, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "refused", code: "NO_TICKET", next: null });
	assert.match(outputText(run), /no ticket F099 in /);
});

test("TICKET_CLOSED: limen forecast of a done ticket exits 1, names its folder and writes nothing", () => {
	const run = refusedRun(["F002"]);
	assert.equal(run.status, 1, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "refused", code: "TICKET_CLOSED", next: null });
	assert.match(outputText(run), /ticket F002 is closed in spec\/features\/done\/2026-11\/F002-work/);
});

test("FORECAST_NO_MILESTONE: limen forecast of a milestone only a done ticket names exits 1 with limen board in next", () => {
	const run = refusedRun(["--milestone", "docs/plan.md#m1"]);
	assert.equal(run.status, 1, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "refused", code: "FORECAST_NO_MILESTONE", next: "limen board" });
	assert.equal(
		outputText(run),
		"no planned or active ticket names the milestone docs/plan.md#m1; limen board lists the open tickets' milestones\n",
	);
});

test("FORECAST_TICKETS_AND_MILESTONE: limen forecast with a ticket number and --milestone exits 2 and names its help", () => {
	const run = refusedRun(["F010", "--milestone", "docs/plan.md#m2"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), {
		class: "usage",
		code: "FORECAST_TICKETS_AND_MILESTONE",
		next: "limen forecast --help",
	});
});

// T-10: the minimum history is a limit of the registry, `forecast-lands`.
test("FORECAST_NO_HISTORY: limen forecast refuses 4 lands with a ticket and a lead time, fewer than 5, and forecasts from the fifth", async (t) => {
	const short = await testProject();
	t.after(() => short.cleanup());
	const [fifth] = HISTORY.slice(4, 5);
	assert.ok(fifth);
	for (const landing of [...HISTORY.slice(0, 4), ...LEFT_OUT]) {
		await landed(short, landing);
	}
	const before = snapshot(short.root);
	const refusal = limen(short, ["forecast"]);
	assert.deepEqual(snapshot(short.root), before);
	assert.equal(refusal.status, 1, refusal.stderr);
	assert.deepEqual(readOutcome(refusal), { class: "refused", code: "FORECAST_NO_HISTORY", next: null });
	assert.equal(
		outputText(refusal),
		"a forecast reads at least 5 lands with a ticket and a lead time, and this project's records hold 4; limen stats shows its lands\n",
	);
	await landed(short, fifth);
	const run = limen(short, ["forecast"]);
	assert.equal(run.status, 0, run.stderr);
	assert.match(outputText(run), /^History: 5 lands with a ticket and a lead time, /m);
});
