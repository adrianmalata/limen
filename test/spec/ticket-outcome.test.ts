// src/spec/ticket-outcome.ts: the outcome.md Limen writes in the commit that closes or drops a ticket, fact lines of at
// most 100 characters each (D-214 65.1 (a), T-10), a land's with what its conditions read and the ticket's rounds
// (A-070, D-243 (16)).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { LandEvidence } from "../../src/job/land-conditions.ts";
import type { CriteriaRun } from "../../src/job/record.ts";
import { droppedOutcome, type LandFacts, landedOutcome } from "../../src/spec/ticket-outcome.ts";

const TICKET = { code: "F012", title: "Spawn names every missing route flag" };
const MERGE = "0123456789abcdef0123456789abcdef01234567";
const JOB = "2026-12-04-route-flags-a1b2c3d4";
const REVIEW = "2026-12-04-route-flags-review-1-5e6f7a8b";
const TIP = "89abcdef0123456789abcdef0123456789abcdef";

/** The record's `commits` line of the commit `sha` with `subject`, as `git log --oneline` writes it. */
const oneline = (sha: string, subject: string) => `${sha} ${subject}`;

/** A result of the ID `id` that exited 0, as a run records it. */
const ran = (id: string) => ({
	id,
	command: "true",
	exit: 0,
	signal: null,
	timedOut: false,
	ms: 5,
	tail: "",
	cut: { lines: 0, bytes: 0 },
});

/** A run at `TIP` with `outcome`, the reason `reason` and a result for each of `ids`. */
function runAt(outcome: CriteriaRun["outcome"], reason: string | null, ids: readonly string[]): CriteriaRun {
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-12-04T10:00:00.000Z" };
	return { tip: TIP, startedAt: runner.at, endedAt: runner.at, outcome, reason, results: ids.map(ran), runner };
}

/** What a land's conditions read for a change outside spec/: a passed run at the tip and a PASS there. */
const PASSED: LandEvidence = {
	run: runAt("passed", null, ["AC-2", "AC-gate"]),
	pass: { id: REVIEW, candidate: TIP },
};

/** A land's facts with `PASSED`, its second round, and `fields`. */
const facts = (fields: Partial<LandFacts> = {}): LandFacts => ({
	merge: MERGE,
	job: JOB,
	evidence: PASSED,
	rounds: 2,
	commits: [],
	...fields,
});

/** The lines of `text` that start with `label`. */
const labelled = (text: string, label: string) => text.split("\n").filter((line) => line.startsWith(`${label}: `));

test("a land's outcome holds the title, the date with the merge and the job, the checks, the verdict, the rounds and the job's commits, one fact a line", () => {
	const commits = [oneline("abcdef12", "Spawn names the flags"), oneline("1234567", "A test of the names")];
	assert.equal(
		landedOutcome(TICKET, "2026-12-04", facts({ commits })),
		[
			"# F012 · Spawn names every missing route flag",
			"",
			`Landed: 2026-12-04, merge 0123456789ab, job ${JOB}`,
			"Checks: passed at 89abcdef0123 (2 of 2)",
			`Verdict: PASS at 89abcdef0123, review ${REVIEW}`,
			"Rounds: 2",
			"Commits: abcdef1 Spawn names the flags; 1234567 A test of the names",
			"",
		].join("\n"),
	);
});

// A-013 V2, D-224 (2), (3): a change only in spec/ needs no gate and no review, which the closed ticket says.
test("a land of a change only in spec/ says its run skipped the gate and that it needed no review", () => {
	const evidence = {
		run: runAt("not run", "AC-gate not run: the change touches only spec/", ["AC-1"]),
		pass: undefined,
	};
	const outcome = landedOutcome(TICKET, "2026-12-04", facts({ evidence, rounds: 0 }));
	assert.deepEqual(
		[labelled(outcome, "Checks"), labelled(outcome, "Verdict"), labelled(outcome, "Rounds")],
		[
			["Checks: not run at 89abcdef0123: AC-gate not run: the change touches only spec/"],
			["Verdict: none; the change touches only spec/, which needs no review"],
			["Rounds: 0"],
		],
	);
});

// D-243 (7): a job whose record names no ticket holds no run and needs none.
test("a land of a job with no run says Checks: none, and names a PASS whose record names no commit as at none", () => {
	const evidence = { run: undefined, pass: { id: REVIEW, candidate: undefined } };
	const outcome = landedOutcome(TICKET, "2026-12-04", facts({ evidence }));
	assert.deepEqual(
		[labelled(outcome, "Checks"), labelled(outcome, "Verdict")],
		[["Checks: none"], [`Verdict: PASS at no recorded commit, review ${REVIEW}`]],
	);
});

// D-096 (3) (c), R-185 review round 1, F1: a land run again after its merge makes no check of it, so it reads none.
test("a land that cannot say what its run that merged read says unknown on both lines, each within 100 characters", () => {
	const outcome = landedOutcome(TICKET, "2026-12-04", facts({ evidence: undefined }));
	const unknown = (label: string) =>
		labelled(outcome, label)
			.map((line) => line.slice(label.length + 2))
			.join(" ");
	const said = "unknown; the run of this land that merged read it, and it stopped before the close";
	assert.deepEqual(
		[unknown("Checks"), unknown("Verdict"), outcome.split("\n").every((line) => line.length <= 100)],
		[said, said, true],
	);
});

// R-185 review round 1, F1: a count of rounds that could not read its records stops no close of a merged land.
test("a land whose count of the ticket's rounds did not read says Rounds: unknown and why", () => {
	const outcome = landedOutcome(TICKET, "2026-12-04", facts({ rounds: undefined }));
	assert.deepEqual(labelled(outcome, "Rounds"), [
		"Rounds: unknown; a job record did not read when the land counted them",
	]);
});

test("a close with no job writes the title and the landed date alone, with no checks, verdict or rounds", () => {
	assert.equal(
		landedOutcome(TICKET, "2026-12-04"),
		"# F012 · Spawn names every missing route flag\n\nLanded: 2026-12-04\n",
	);
});

test("a drop's outcome holds the title, the dropped date and why, with no checks, verdict or rounds", () => {
	assert.equal(
		droppedOutcome(TICKET, "2026-12-04", "the owner chose another way"),
		"# F012 · Spawn names every missing route flag\n\nDropped: 2026-12-04\nWhy: the owner chose another way\n",
	);
});

// D-214 (5), T-10: the commits go on as many lines as they need, each split at "; ", so every commit stays whole.
test("the commits go on as many Commits lines as they need, each at most 100 characters and split at a commit's end", () => {
	const commits = Array.from({ length: 12 }, (_, index) =>
		oneline(`abc${index}def0`, `The subject of commit number ${index}`),
	);
	const lines = landedOutcome(TICKET, "2026-12-04", facts({ commits })).trimEnd().split("\n");
	const listed = lines.filter((line) => line.startsWith("Commits: "));
	assert.deepEqual(
		[
			listed.length > 1,
			lines.every((line) => line.length <= 100),
			listed.flatMap((line) => line.slice("Commits: ".length).split("; ")),
		],
		[true, true, commits.map((line) => `${line.slice(0, 7)}${line.slice(line.indexOf(" "))}`)],
	);
});

// D-214 (5): a subject that alone passes the width is cut with "…"; its commit keeps the whole subject findable.
test("a commit whose subject alone passes the width is cut with … to a line of 100 characters", () => {
	const commits = [oneline("abcdef12", "word ".repeat(40).trim())];
	const line = landedOutcome(TICKET, "2026-12-04", facts({ commits }))
		.split("\n")
		.find((each) => each.startsWith("Commits: "));
	assert.deepEqual(
		[line?.length, line?.endsWith("…"), line?.startsWith("Commits: abcdef1 word word ")],
		[100, true, true],
	);
});

test("a note and a why longer than one line go on as many lines of their label as they need, word by word, nothing cut", () => {
	const note = Array.from({ length: 120 }, (_, index) => `w${index}`).join(" ");
	const why = "the owner chose another way ".repeat(6).trim();
	const landed = landedOutcome(TICKET, "2026-12-04", facts({ note })).trimEnd();
	const dropped = droppedOutcome(TICKET, "2026-12-04", why).trimEnd();
	const read = (text: string, label: string) =>
		labelled(text, label)
			.map((line) => line.slice(label.length + 2))
			.join(" ");
	assert.deepEqual(
		[
			[...landed.split("\n"), ...dropped.split("\n")].every((line) => line.length <= 100),
			read(landed, "Note"),
			read(dropped, "Why"),
			landed.includes("Commits:"),
		],
		[true, note, why, false],
	);
});

test("a title that passes the width is cut with … in the heading", () => {
	const heading = landedOutcome({ code: "F012", title: "long ".repeat(30).trim() }, "2026-12-04").split("\n")[0] ?? "";
	assert.deepEqual([heading.length, heading.endsWith("…")], [100, true]);
});
