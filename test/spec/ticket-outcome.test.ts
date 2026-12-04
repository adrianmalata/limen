// src/spec/ticket-outcome.ts: the outcome.md Limen writes in the commit that closes or drops a ticket, fact lines of at
// most 100 characters each (D-214 65.1 (a), T-10).
import assert from "node:assert/strict";
import { test } from "node:test";
import { droppedOutcome, landedOutcome } from "../../src/spec/ticket-outcome.ts";

const TICKET = { code: "F012", title: "Spawn names every missing route flag" };
const MERGE = "0123456789abcdef0123456789abcdef01234567";
const JOB = "2026-12-04-route-flags-a1b2c3d4";

/** The record's `commits` line of the commit `sha` with `subject`, as `git log --oneline` writes it. */
const oneline = (sha: string, subject: string) => `${sha} ${subject}`;

test("a land's outcome holds the title, the date with the merge and the job, and the job's commits, one fact a line", () => {
	const commits = [oneline("abcdef12", "Spawn names the flags"), oneline("1234567", "A test of the names")];
	assert.equal(
		landedOutcome(TICKET, "2026-12-04", { merge: MERGE, job: JOB, commits }),
		[
			"# F012 · Spawn names every missing route flag",
			"",
			`Landed: 2026-12-04, merge 0123456789ab, job ${JOB}`,
			"Commits: abcdef1 Spawn names the flags; 1234567 A test of the names",
			"",
		].join("\n"),
	);
});

test("a close with no job writes the title and the landed date alone", () => {
	assert.equal(
		landedOutcome(TICKET, "2026-12-04"),
		"# F012 · Spawn names every missing route flag\n\nLanded: 2026-12-04\n",
	);
});

test("a drop's outcome holds the title, the dropped date and why", () => {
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
	const lines = landedOutcome(TICKET, "2026-12-04", { merge: MERGE, job: JOB, commits }).trimEnd().split("\n");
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
	const line = landedOutcome(TICKET, "2026-12-04", { merge: MERGE, job: JOB, commits })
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
	const landed = landedOutcome(TICKET, "2026-12-04", { merge: MERGE, job: JOB, commits: [], note }).trimEnd();
	const dropped = droppedOutcome(TICKET, "2026-12-04", why).trimEnd();
	const read = (text: string, label: string) =>
		text
			.split("\n")
			.filter((line) => line.startsWith(`${label}: `))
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
