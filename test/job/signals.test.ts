// src/job/signals.ts: the operation of `limen stats --signals`, called directly (T-26 (5)): the window of its cost trend
// and the round limit it reads from the questions of its one read (R-138).
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { type CriteriaRun, emptyRecord, type JobRecord, type Question } from "../../src/job/record.ts";
import { projectSignals } from "../../src/job/signals.ts";
import { WIDTH } from "../../src/parser.ts";
import { republish, type TestProject, testCopyRoot, testProject, writeRecord } from "../test-project.ts";

const DAY_MS = 86_400_000;
const SHA = "a".repeat(40);

/** A project removed after the test, with no price file, so a land with no transcript costs $0.00. */
async function project(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	return p;
}
/** The lines of `limen stats --signals` on the project `p`. */
async function signals(p: TestProject): Promise<string[]> {
	return (await projectSignals(p.root, undefined, join(p.parent, ".limen", "prices.json"))).split("\n");
}
/** A record of the job `id`, done on 2026-09-01 from 10:00 to 11:00, with `fields`. */
function done(id: string, fields: Partial<JobRecord>): JobRecord {
	const [started, ended] = ["2026-09-01T10:00:00.000Z", "2026-09-01T11:00:00.000Z"];
	return {
		...emptyRecord(id),
		role: "worker",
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
/** Writes the record of `fields` for the job `id` into the jobs folder of the project `p`. */
async function job(p: TestProject, id: string, fields: Partial<JobRecord>): Promise<void> {
	await writeRecord(join(p.root, ".limen", "jobs", id), done(id, fields));
}
/** The path of the ticket numbered `number` as a job's record names it. */
const ticketPath = (number: string) => `spec/features/active/${number}-demo/ticket.md`;

// R-138 Decision (3): the trend shows the latest weeks, and every line stays within the width (T-10).
test("the cost signal keeps the latest 8 weeks that landed three tickets each, and leaves out the older ones", async (t) => {
	const p = await project(t);
	// Nine weeks, from the Wednesday of 2026-W37, 2026-09-09, each with three landed tickets.
	for (let week = 0; week < 9; week += 1) {
		const at = new Date(Date.UTC(2026, 8, 9) + week * 7 * DAY_MS).toISOString();
		for (let each = 0; each < 3; each += 1) {
			const token = (week * 16 + each).toString(16).padStart(8, "0");
			const number = `F${String(week * 3 + each + 1).padStart(3, "0")}`;
			await job(p, `2026-09-01-worker-${token}`, { ticket: ticketPath(number), landed: { sha: SHA, at } });
		}
	}
	const lines = await signals(p);
	const weeks = lines.join(" ").match(/2026-W\d{2}/g);
	assert.deepEqual(
		[weeks, lines.every((line) => line.length <= WIDTH)],
		[["2026-W38", "2026-W39", "2026-W40", "2026-W41", "2026-W42", "2026-W43", "2026-W44", "2026-W45"], true],
		lines.join("\n"),
	);
});

/** `count` failed runs of Limen's checks at a writing job's tip, each one round of its ticket (R-069). */
function failedRuns(count: number): CriteriaRun[] {
	return Array.from({ length: count }, (_, index) => ({
		tip: String(index + 1).repeat(40),
		startedAt: "2026-09-01T10:30:00.000Z",
		endedAt: "2026-09-01T10:35:00.000Z",
		outcome: "failed" as const,
		reason: null,
		results: [],
		runner: { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-09-01T10:30:00.000Z" },
	}));
}

// R-178 Decision (3): the owner's one more round raises a ticket's limit, read from the questions the stats read holds.
test("the round limit signal takes a ticket the owner gave one more round as below its limit until it uses that round", async (t) => {
	const p = await project(t);
	for (const [token, number] of [
		["1a2b3c4d", "F001"],
		["2b3c4d5e", "F002"],
		["3c4d5e6f", "F003"],
	] as const) {
		await job(p, `2026-09-01-worker-${token}`, { ticket: ticketPath(number), criteriaRuns: failedRuns(3) });
	}
	const escalation: Question = {
		id: "Q-001",
		kind: "escalation",
		asked: "2026-09-01T12:00:00.000Z",
		question: "F003 used all its review rounds",
		ticket: "F003",
		resolved: { by: "round", at: "2026-09-01T13:00:00.000Z" },
	};
	await mkdir(join(p.root, ".limen", "questions"), { recursive: true });
	await writeFile(join(p.root, ".limen", "questions", "Q-001.json"), `${JSON.stringify(escalation)}\n`);
	// The limit reads maxReviewRounds from the published copy, which this process finds in the test's copies.
	await republish(p.root, await testCopyRoot(t));
	assert.deepEqual(await signals(p), ["Signals: none at 3 or more events"]);
});
