// src/commands/land.ts: `limen land` through the CLI, its steps `merged`, `closed` and `cleaned` in the job's record
// and a run again that goes on from the first one not recorded (A-021, R-103), the worktree with unlanded work that it
// keeps (A-001), the `landed` marker it writes (A-002), the merge git merge would make, built outside the checkout
// (R-187), the close of the ticket the job's record names, which refuses or fails, and rewrites the map's sources of its
// folder (R-167), the board's commit of a land that closes nothing (R-187), the land of a survey's notes with no review
// (T-34 (2), R-071), the job's Herdr tabs it closes,
// and no test-line cap without the limits file's testLineCap (T-11).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { worktreeGuard } from "../../src/job/creation.ts";
import { emptyRecord, type Landed } from "../../src/job/record.ts";
import { lockPath, withLock } from "../../src/lock.ts";
import { doneFolder, localDay } from "../../src/spec/lanes.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	commitWithBoard,
	git,
	herdrFake,
	installHook,
	jobDir,
	jobRecord,
	landable,
	limen,
	lockReleased,
	nestedJob,
	type Plant,
	plant,
	recordTab,
	release,
	republish,
	SEAM,
	seamText,
	spawnJob,
	TICKET,
	until,
	waitJob,
	writeRecord,
	writeSeam,
} from "../plant.ts";
import { type Snapshot, snapshot } from "../snapshot.ts";

const ID = "2026-11-21-land-label-5e6f7a8b";

test("JOB_NOT_EXACT: land with a job's label exits 2, names the command with the token in next and leaves the record byte-identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const record = join(jobDir(p, ID), "record.json");
	await writeRecord(jobDir(p, ID), { state: "done", label: "F001 demo work", branch: "main", base: "HEAD" });
	const before = await readFile(record);
	const run = limen(p, ["land", "F001 demo work", "--keep-open"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), {
		class: "usage",
		code: "JOB_NOT_EXACT",
		next: "limen land 5e6f7a8b --keep-open",
	});
	assert.deepEqual(await readFile(record), before);
});

// A-001: before R-030 land deleted the branch and moved this worktree out of reach, the untracked file with it.
test("limen land: a done job lands, and its worktree that holds an untracked file stays with its branch and says why", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const [branch, worktree] = [jobRecord(p, id)?.branch ?? "", jobRecord(p, id)?.worktree ?? ""];
	await writeFile(join(worktree, "notes.txt"), "a note the job left\n");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(outputText(run).includes(`kept ${worktree} (job ${id}): unlanded work\n`), run.stdout);
	assert.deepEqual(
		[
			git(p.root, "merge-base", "--is-ancestor", branch, "HEAD"),
			git(p.root, "for-each-ref", "--format=%(refname:short)", `refs/heads/${branch}`),
			await readFile(join(worktree, "notes.txt"), "utf8"),
		],
		["", branch, "a note the job left\n"],
	);
});

// T-11: the test-line cap is testLineCap of the limits file alone, unset by default; before R-062 the land read the cap
// from a sentence of the published vision, so a vision that named one refused this land.
test("T-11: with no testLineCap a land of a branch that adds test lines passes, though the published vision's sentence caps test/ below them", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await appendFile(join(p.root, "spec/vision.md"), "\n`test/` holds at most 5 lines.\n");
	await mkdir(join(p.root, "test"));
	await writeFile(join(p.root, "test/old.test.ts"), "x\n".repeat(8));
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "main holds more test lines than the vision's sentence names");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await writeFile(join(worktree, "test/new.test.ts"), "x\n".repeat(3));
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "more test lines");
	const tip = git(worktree, "rev-parse", "HEAD");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			/\bholds \d+ lines after this land\b/.test(outputText(run)),
			git(p.root, "merge-base", "--is-ancestor", tip, "HEAD"),
		],
		[0, false, ""],
		run.stderr,
	);
});

// A-002: before R-031 land wrote nothing in the job's record, so retire could only guess the land from the git graph.
test("land writes the landed marker with the commit its merge left on the target and the time of the land", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	// The record names the plant's ticket, so land's closing commit follows the merge: the marker names the merge's.
	const id = ticketJob(p);
	await landable(p, id);
	const before = Date.now();
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const landed = jobRecord(p, id)?.landed;
	const at = Date.parse(landed?.at ?? "");
	assert.deepEqual(
		[landed?.sha, at >= before - 1_000 && at <= Date.now(), git(p.root, "log", "-1", "--format=%s")],
		[git(p.root, "rev-parse", "HEAD~1"), true, `Close F001: landed by ${id}`],
		JSON.stringify(landed),
	);
});

// R-055, Decision 1: the owner channel covers what a land brought from its marker's from, the target's HEAD before it.
// R-187 Change 1: the target moves to the branch's tip itself, with no merge commit, and the close follows it.
test("a fast-forward land moves the target to the branch's tip with no merge commit and writes from, the target's HEAD before its merge, beside it", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const [before, tip] = [git(p.root, "rev-parse", "HEAD"), git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "")];
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const landed = jobRecord(p, id)?.landed;
	assert.deepEqual(
		[landed?.sha, landed?.from, git(p.root, "rev-parse", "HEAD~1")],
		[tip, before, tip],
		JSON.stringify(landed),
	);
});

/** A done job landed by a merge commit after a commit on the target: its branch, the target's HEAD before, its marker. */
async function mergeLand(
	p: Plant,
): Promise<{ readonly branch: string; readonly before: string; readonly landed: Landed }> {
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const branch = jobRecord(p, id)?.branch ?? "";
	git(p.root, "commit", "-q", "--allow-empty", "-m", "later work on the target");
	const before = git(p.root, "rev-parse", "HEAD");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const landed = jobRecord(p, id)?.landed;
	assert.ok(landed, `job ${id} has no landed marker`);
	return { branch, before, landed };
}

test("a merge land writes from, the target's HEAD before its merge, the merge commit's first parent", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const { before, landed } = await mergeLand(p);
	assert.deepEqual(
		[landed.from, git(p.root, "rev-parse", `${landed.sha}^1`)],
		[before, before],
		JSON.stringify(landed),
	);
});

test("a merge land's merge commit keeps git's message for the branch", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const { branch, landed } = await mergeLand(p);
	assert.equal(git(p.root, "log", "-1", "--format=%s", landed.sha), `Merge branch '${branch}'`, JSON.stringify(landed));
});

/** The lines of a file that a job's branch and the target change, the branch at its top and the target at its bottom. */
const LINES = ["one", "two", "three", "four", "five", "six", "seven"];

// R-187 Decision (1): land's merge is git merge's own merge, built outside the checkout; a read-tree in a temporary
// index merges no file's content, so it would leave this file unmerged though the two hunks lie apart.
test("a land of a branch that changes a file in a hunk apart from the target's change lands a merge commit whose tree holds both changes", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	await writeFile(join(p.root, "notes.txt"), `${LINES.join("\n")}\n`);
	git(p.root, "add", "notes.txt");
	git(p.root, "commit", "-q", "-m", "a file both sides change");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await writeFile(join(worktree, "notes.txt"), `${["ONE", ...LINES.slice(1)].join("\n")}\n`);
	git(worktree, "commit", "-q", "-am", "the job changes the top");
	await writeFile(join(p.root, "notes.txt"), `${[...LINES.slice(0, -1), "SEVEN"].join("\n")}\n`);
	git(p.root, "commit", "-q", "-am", "the target changes the bottom");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	const sha = jobRecord(p, id)?.landed?.sha ?? "";
	assert.deepEqual(
		[
			run.status,
			sha === "" ? [] : git(p.root, "rev-list", "--parents", "--max-count=1", sha).split(" ").length,
			sha === "" ? "" : git(p.root, "show", `${sha}:notes.txt`),
		],
		[0, 3, ["ONE", ...LINES.slice(1, -1), "SEVEN"].join("\n")],
		run.stderr,
	);
});

// R-055, Decision 14 (F1): when git merge makes no commit, the first parent of the target's HEAD, a merge made by hand,
// is no place where the target was when the land merged.
test("a land whose branch a merge by hand holds already merges nothing, and its marker's from is its commit, so it covers nothing", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	git(p.root, "merge", "-q", "--no-ff", "--no-edit", jobRecord(p, id)?.branch ?? "");
	const head = git(p.root, "rev-parse", "HEAD");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const landed = jobRecord(p, id)?.landed;
	assert.deepEqual([landed?.sha, landed?.from], [head, head], JSON.stringify(landed));
});

// R-055, D-182 (2): the owner channel covers a closing commit by the trailer of the command that made it.
test("land's closing commit ends its message with the trailer Limen-Command: land <id>", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(git(p.root, "log", "-1", "--format=%B"), `Close F001: landed by ${id}\n\nLimen-Command: land ${id}`);
});

// R-167, A-045: before it the closing commit left the map's sources at the ticket's active folder, which land warned of
// only at the next land of a branch that changed the ticket.
test("land's closing commit rewrites the map source of the ticket's active folder to its done folder, and land names it", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(p.cleanup);
	await writeSeam(p.root, [TICKET]);
	const id = ticketJob(p);
	await landable(p, id);
	const run = limen(p, ["land", id]);
	const closed = `${doneFolder(dirname(TICKET), localDay())}/ticket.md`;
	assert.deepEqual(
		[
			run.status,
			outputText(run).includes(`\nland: map: ${SEAM}:10: ${TICKET} → ${closed}\n`),
			await readFile(join(p.root, SEAM), "utf8"),
		],
		[0, true, seamText([closed])],
		run.stderr,
	);
});

// A-021: before R-103 the record held only the merge, so a land that failed after it could not say what was left.
test("land records its closing commit as the closed step and then the cleaned step, each with its time", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const land = jobRecord(p, id)?.land;
	assert.deepEqual(
		[
			land?.closed?.sha,
			Number.isFinite(Date.parse(land?.closed?.at ?? "")),
			Number.isFinite(Date.parse(land?.cleaned?.at ?? "")),
		],
		[git(p.root, "rev-parse", "HEAD"), true, true],
		JSON.stringify(land),
	);
});

// R-031, review round 1, F1: a land whose worktree stays leaves its branch for a land run again; before the fix that land
// wrote the target's new HEAD as the marker and exited 5 MARKER_DIFFERS once a commit had moved the target.
test("land run again after a new commit on the target exits 0 and keeps the landed marker of the first land", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await writeFile(join(jobRecord(p, id)?.worktree ?? "", "notes.txt"), "a note the job left\n");
	await landable(p, id);
	// The job is its ticket's (R-181), which the land keeps open, so its merge is the target's last commit.
	assert.equal(limen(p, ["land", id, "--keep-open"]).status, 0);
	const first = jobRecord(p, id)?.landed;
	// R-031, review round 2, G3: without this the test passed when the first land wrote no marker at all.
	assert.equal(first?.sha, git(p.root, "rev-parse", "HEAD"), "the first land wrote its merge as the marker");
	git(p.root, "commit", "-q", "--allow-empty", "-m", "later work on the target");
	const again = limen(p, ["land", id, "--keep-open"]);
	assert.deepEqual([again.status, jobRecord(p, id)?.landed], [0, first], again.stderr);
});

// T-28 (3), D-096 (3) (e): a land run again after all its steps has nothing left to do.
test("a second land after all its steps prints the steps' line, exits 0 and changes nothing", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	assert.equal(limen(p, ["land", id]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["land", id]);
	const [merge, close] = [git(p.root, "rev-parse", "HEAD~1"), git(p.root, "rev-parse", "HEAD")];
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `job ${id} is landed: merged in ${merge}, closed in ${close}, cleaned\n`, before],
		again.stderr,
	);
});

/** The `Commits:` items of an outcome for the record's `commits`, each its 7-character commit and its subject. */
const commitItems = (commits: readonly string[]): string =>
	commits.map((line) => `${line.slice(0, 7)}${line.slice(line.indexOf(" "))}`).join("; ");

/** The text of the lines of `outcome` that start with `label`, joined, as a fact that went on more than one line. */
const fact = (outcome: string, label: string): string =>
	outcome
		.split("\n")
		.filter((line) => line.startsWith(`${label}: `))
		.map((line) => line.slice(label.length + 2))
		.join(" ");

/**
 * What the outcome of the land of the done job `id` of the plant's ticket, landable with the reviewer `reviewer` at the
 * branch's tip `tip`, says of the land's conditions and rounds: its run there passed, the PASS, and one round, the
 * review's.
 */
function landFacts(p: Plant, id: string, reviewer: string, tip: string): readonly string[] {
	const ran = jobRecord(p, id)?.criteriaRuns?.find((run) => run.tip === tip)?.results.length;
	return [`passed at ${tip.slice(0, 12)} (${ran} of ${ran})`, `PASS at ${tip.slice(0, 12)}, review ${reviewer}`, "1"];
}

// A-070, D-214 65.1 (a): before R-065 no code wrote outcome.md; the coordinator wrote prose in it by hand after a land.
// D-243 (16): before R-185 it said nothing of what let the land pass.
test("land writes the closed ticket's outcome.md in its closing commit: the title, the land's date, merge and job, what its conditions read, the rounds and the job's commits", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	const reviewer = await landable(p, id);
	const tip = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const day = localDay();
	const merge = git(p.root, "rev-parse", "HEAD~1");
	const outcome = git(p.root, "show", `HEAD:${doneFolder(dirname(TICKET), day)}/outcome.md`);
	const lines = outcome.split("\n");
	assert.deepEqual(
		[
			lines.slice(0, 3),
			["Checks", "Verdict", "Rounds"].map((label) => fact(outcome, label)),
			lines.at(-1),
			lines.every((line) => line.length <= 100),
		],
		[
			["# F001 · The demo plant has one ticket", "", `Landed: ${day}, merge ${merge.slice(0, 12)}, job ${id}`],
			landFacts(p, id, reviewer, tip),
			`Commits: ${commitItems(jobRecord(p, id)?.commits ?? [])}`,
			true,
		],
		outcome,
	);
});

/** The outcome of the plant's ticket that a land closed today, as the closing commit at HEAD holds it. */
const closedOutcome = (p: Plant): string =>
	git(p.root, "show", `HEAD:${doneFolder(dirname(TICKET), localDay())}/outcome.md`);

/** What `Checks:` and `Verdict:` say in the outcome of a land run again after its merge. */
const UNKNOWN = "unknown; the run of this land that merged read it, and it stopped before the close";

// D-096 (3) (c), R-185 review round 1, F1: a land run again after its merge makes no check of the merge, yet it read the
// conditions again for its outcome alone, at the branch's tip, where a change only in spec/ read as none after a merge.
test("a land run again after its close failed reads no land condition: its outcome's checks and verdict are unknown, and its rounds counted", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const again = limen(p, ["land", id]);
	assert.equal(again.status, 0, again.stderr);
	const outcome = closedOutcome(p);
	assert.deepEqual(
		["Checks", "Verdict", "Rounds"].map((label) => fact(outcome, label)),
		[UNKNOWN, UNKNOWN, "1"],
		outcome,
	);
});

// R-185 review round 1, F1: a record of another job that does not read ended the land run again after its merge in
// BAD_DATA, read only for the outcome's lines, so the merged land could not close its ticket.
test("a land run again after its merge, beside a job record that does not read, closes its ticket and says the ticket's rounds are unknown", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const damaged = jobDir(p, "2026-12-08-damaged-0a1b2c3d");
	await mkdir(damaged);
	await writeFile(join(damaged, "record.json"), "{ not json\n");
	const again = limen(p, ["land", id]);
	// The cleaned step reads the records for itself, so the land may still end there with the folder's remedy.
	const closed = git(p.root, "log", "-1", "--format=%s") === `Close F001: landed by ${id}`;
	assert.deepEqual(
		[
			closed,
			jobRecord(p, id)?.land?.closed?.sha === git(p.root, "rev-parse", "HEAD"),
			closed ? fact(closedOutcome(p), "Rounds") : "",
			outputText(again).includes(`move the job folder ${damaged} out of .limen/`),
		],
		[true, true, "unknown; a job record did not read when the land counted them", true],
		`${again.stdout}${again.stderr}`,
	);
});

// D-214 (2): the coordinator's note is part of the closing commit, not an edit after it.
test("land --note writes the coordinator's note as the last line of the closed ticket's outcome.md", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const run = limen(p, ["land", id, "--note", "The flag stays until the next release."]);
	assert.equal(run.status, 0, run.stderr);
	const outcome = git(p.root, "show", `HEAD:${doneFolder(dirname(TICKET), localDay())}/outcome.md`);
	assert.equal(outcome.split("\n").at(-1), "Note: The flag stays until the next release.", outcome);
});

/** The title of the survey ticket of the T-34 test, which `ticket new --survey` numbers F002 in the plant. */
const SURVEY_TITLE = "Which seams the importer has";
const SURVEY = "spec/features/planned/F002-which-seams-the-importer-has/ticket.md";

/**
 * Writes, commits, starts and publishes the survey ticket F002 (T-34 (2)): its Outcome holds its question, its
 * template's Scope and Out of scope removed, as the ticket check asks of a new ticket; returns its path in `active/`.
 */
async function startedSurvey(p: Plant): Promise<string> {
	assert.equal(limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]).status, 0);
	const text = await readFile(join(p.root, SURVEY), "utf8");
	const outcome = `## Outcome\n\nWhich modules read the import file?\n\n`;
	await writeFile(
		join(p.root, SURVEY),
		`${text.slice(0, text.indexOf("## Outcome"))}${outcome}${text.slice(text.indexOf("## Acceptance"))}`,
	);
	for (const command of [
		["ticket", "commit", "F002"],
		["ticket", "start", "F002"],
	] as const) {
		const run = limen(p, command);
		assert.equal(run.status, 0, run.stderr);
	}
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	return SURVEY.replace("/planned/", "/active/");
}

// T-34 (2)'s Check, D-224 (2), (3): a survey's notes are a change only in spec/, so its land needs no review and no
// Judgment met, and the run that skipped the gate for it passes; before R-071 land read none of the records.
test("T-34: a land of a survey's notes, a change only in spec/ whose run skipped the gate, passes with no review and closes the survey", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const survey = await startedSurvey(p);
	const id = spawnJob(p, `block\nsay done\nTicket: ${survey}`);
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await writeFile(join(worktree, dirname(survey), "notes.md"), "The importer reads the file in one module.\n");
	git(worktree, "add", "-A");
	git(worktree, "commit", "-qm", "F002: the notes");
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			jobRecord(p, id)?.criteriaRuns?.map(({ outcome, reason }) => [outcome, reason]),
			existsSync(join(p.root, survey)),
			git(p.root, "log", "-1", "--format=%s"),
		],
		[0, [["not run", "AC-gate not run: the change touches only spec/"]], false, `Close F002: landed by ${id}`],
		run.stderr,
	);
});

// The note of R-067, D-243 (16): since R-067 a job's label carries its ticket's title, so before R-071 a title that
// named another ticket put that ticket among those the land closed.
test("a land of a job whose ticket's title names another ticket closes only the ticket the job's record names", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const other = "spec/features/active/F002-follow-up/ticket.md";
	await mkdir(join(p.root, dirname(other)), { recursive: true });
	const text = "---\nopened: 2026-12-07\n---\n\n# F002 · Follow-up (F001)\n\n## Outcome\n\nIt follows the demo.\n";
	await writeFile(join(p.root, other), `${text}\n## Acceptance\n\n- AC-1 Judgment: It follows.\n`);
	await commitWithBoard(p.root, "F002: a follow-up ticket");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, `commit\nTicket: ${other}`);
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			jobRecord(p, id)?.label?.includes("(F001)"),
			git(p.root, "log", "-1", "--format=%s"),
			existsSync(join(p.root, other)),
			existsSync(join(p.root, TICKET)),
		],
		[0, true, `Close F002: landed by ${id}`, false, true],
		run.stderr,
	);
});

// D-243 (7): a job with no recorded ticket, as one from before a0.6.0, closes none, though its label names one; `limen
// ticket done` closes that ticket. Before R-071 land closed the ticket its label named.
test("a land of a job whose record names no ticket closes none, though its label names the plant's ticket", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	// A worker's record names its ticket since R-181, so the record of a job from before a0.6.0 is planted: one with none.
	const { ticket, criteria, criteriaCommit, criteriaRuns, round, ...older } = jobRecord(p, id) ?? emptyRecord(id);
	assert.deepEqual(
		[ticket, criteria?.length, criteriaCommit === undefined, criteriaRuns?.length, round],
		[TICKET, 1, false, 1, 1],
	);
	await writeRecord(jobDir(p, id), older);
	await landable(p, id);
	const run = limen(p, ["land", id]);
	const record = jobRecord(p, id);
	assert.deepEqual(
		[
			run.status,
			record?.ticket,
			record?.label?.includes("F001"),
			record?.land?.closed?.sha,
			existsSync(join(p.root, TICKET)),
			git(p.root, "log", "-1", "--format=%s"),
		],
		[0, undefined, true, null, true, "fake commit"],
		run.stderr,
	);
});

// T-28 (3), z. 29: land deletes the branch only once its tip is in the target's history.
test("land keeps the merge, the closed ticket and every commit of the job's branch on the target, so the branch it deletes loses nothing", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	const [branch, base] = [jobRecord(p, id)?.branch ?? "", jobRecord(p, id)?.base ?? ""];
	const commits = git(p.root, "rev-list", `${base}..${branch}`).split("\n");
	await landable(p, id);
	assert.equal(limen(p, ["land", id]).status, 0);
	const done = join(doneFolder(dirname(TICKET), localDay()), "ticket.md");
	assert.deepEqual(
		[
			commits.filter((commit) => git(p.root, "branch", "--contains", commit, "--format=%(refname:short)") !== "main"),
			git(p.root, "for-each-ref", `refs/heads/${branch}`),
			git(p.root, "ls-files", done),
			existsSync(join(p.root, TICKET)),
		],
		[[], "", done, false],
	);
});

/** A planned ticket's text numbered `code` that passes the strict check of a ticket a branch adds. */
const plannedText = (code: string, title: string) =>
	`---\nopened: 2026-12-08\n---\n\n# ${code} · ${title}\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n`;

/** Commits a planned ticket F002 on the branch of the done job `id`, in its worktree, and makes the job landable. */
async function branchAddsTicket(p: Plant, id: string): Promise<void> {
	const worktree = jobRecord(p, id)?.worktree ?? "";
	const path = "spec/features/planned/F002-later-work/ticket.md";
	await mkdir(join(worktree, dirname(path)), { recursive: true });
	await writeFile(join(worktree, path), plannedText("F002", "Later work"));
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "F002: a ticket the job files");
	await landable(p, id);
}

/**
 * What follows the merge of the land of the job `id` on the target: HEAD's message, the paths HEAD changes, its parent,
 * the closed step's commit, and the exit code of `limen ticket check` of a branch at HEAD, which checks main's board
 * first (A-072).
 */
function afterMerge(p: Plant, id: string): readonly unknown[] {
	git(p.root, "branch", "after-land", "HEAD");
	return [
		git(p.root, "log", "-1", "--format=%B"),
		git(p.root, "show", "--name-only", "--format=", "HEAD"),
		git(p.root, "rev-parse", "HEAD~1"),
		jobRecord(p, id)?.land?.closed?.sha,
		limen(p, ["ticket", "check", "after-land"]).status,
	];
}

/** What `afterMerge` reads after a land whose merge `merge` changed the board: the board's commit after it. */
function boardCommitAfter(p: Plant, id: string, merge: string | undefined): readonly unknown[] {
	const head = git(p.root, "rev-parse", "HEAD");
	return [`Board: after the land of job ${id}\n\nLimen-Command: land ${id}`, "spec/build.md", merge, head, 0];
}

// R-165 open point 2, D-243 (14): a land that closes nothing made no closing commit, so a branch that added a ticket
// left main's board stale, and the next land or ticket check refused with limen spec fix.
test("a land with --keep-open of a branch that adds a ticket ends with a commit after the merge that writes only the board, with the land's trailer, recorded as the closed step, and ticket check passes", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await branchAddsTicket(p, id);
	const run = limen(p, ["land", id, "--keep-open"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(afterMerge(p, id), boardCommitAfter(p, id, jobRecord(p, id)?.landed?.sha), run.stdout);
});

test("a land of a job whose record names no ticket, of a branch that adds a ticket, ends with a commit after the merge that writes only the board, recorded as the closed step", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	// A worker's record names its ticket since R-181, so the record of a job from before a0.6.0 is planted: one with none.
	const {
		ticket: _ticket,
		criteria: _criteria,
		criteriaCommit: _commit,
		criteriaRuns: _runs,
		round: _round,
		...older
	} = jobRecord(p, id) ?? emptyRecord(id);
	await writeRecord(jobDir(p, id), older);
	await branchAddsTicket(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(afterMerge(p, id), boardCommitAfter(p, id, jobRecord(p, id)?.landed?.sha), run.stdout);
});

test("a land with --keep-open whose merge leaves the board as its ticket folders generate it makes no commit after the merge and records no closing commit", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	const run = limen(p, ["land", id, "--keep-open"]);
	assert.deepEqual(
		[run.status, git(p.root, "rev-parse", "HEAD"), jobRecord(p, id)?.land?.closed?.sha],
		[0, jobRecord(p, id)?.landed?.sha, null],
		run.stderr,
	);
});

// R-030, review round 2, G1: before the fix land removed this clean worktree, and the registered worktree in its ignored
// `.limen/` with the untracked file there.
test("land keeps a landed job's clean worktree that holds a registered worktree with an untracked file, and names it", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const [branch, worktree] = [jobRecord(p, id)?.branch ?? "", jobRecord(p, id)?.worktree ?? ""];
	const inner = join(worktree, ".limen/inner");
	git(p.root, "worktree", "add", "-q", "--detach", inner, "HEAD");
	await writeFile(join(inner, "wip.txt"), "half-done edit\n");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(
		outputText(run).includes(`kept ${worktree} (job ${id}): it holds the registered worktree ${inner}\n`),
		run.stdout,
	);
	assert.deepEqual(
		[
			git(p.root, "for-each-ref", "--format=%(refname:short)", `refs/heads/${branch}`),
			await readFile(join(inner, "wip.txt"), "utf8"),
		],
		[branch, "half-done edit\n"],
	);
});

// R-030, review round 4, I1: the job committed a clean nested repository as a gitlink, whose commit lives only in the
// nested `.git`; before the fix land removed the worktree it found clean, and the nested commit with it.
test("land keeps a landed job's clean worktree whose nested repository holds a commit the project lacks, and names it", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const { id, worktree, nested, head } = await nestedJob(p, "vendor/lib", {
		committed: true,
		untracked: false,
		done: true,
	});
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.equal(run.status, 0, run.stderr);
	const cause = "the nested repository vendor/lib holds a commit that the project's repository lacks";
	assert.ok(outputText(run).includes(`kept ${worktree} (job ${id}): ${cause}\n`), run.stdout);
	assert.equal(git(nested, "cat-file", "-t", head), "commit");
});

/**
 * A done job of the plant's ticket F001, with one commit on its branch, waited for with Limen's run of its criteria:
 * its task names the ticket with `Ticket:`, so its record holds the ticket, which its land closes (R-063, R-071).
 */
function ticketJob(p: Plant): string {
	const id = spawnJob(p, `commit\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** What a land that merged and closed nothing leaves as it was: every path under `spec/`, and the tree's status. */
function untouched(state: Snapshot): unknown {
	return [Object.entries(state.files).filter(([path]) => path.startsWith("spec/")), state.status];
}

// A-021: before R-037 land merged first and met the uncommitted ticket only at its close, which it then skipped.
// R-037, review round 1, F1: the refusal named `limen ticket done F001`, which would close the ticket with the job
// unmerged.
test("TICKETS_UNCOMMITTED: land of a job whose ticket folder has uncommitted changes exits 1 before its merge, names land again, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await lockReleased(p, id, t.signal);
	await landable(p, id);
	await writeFile(join(p.root, dirname(TICKET), "notes.md"), "a note in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			snapshot(p.root),
			outputText(run).includes(`commit them, then run limen land ${id}`),
		],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: `limen land ${id}` }, before, true],
		run.stderr,
	);
});

// R-037, review round 1, F1: the refusal of a file where the ticket moves named `limen ticket done F001` too.
test("TICKETS_UNCOMMITTED: land of a job whose ticket's destination folder holds a file exits 1 before its merge, names land again, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await lockReleased(p, id, t.signal);
	await landable(p, id);
	// R-037, review round 2, G5: the folder comes from the close's own day and destination, for the day now and an
	// hour later, so the land meets a file there even when a month ends between the two.
	for (const at of [new Date(), new Date(Date.now() + 3_600_000)]) {
		const folder = join(p.root, doneFolder(dirname(TICKET), localDay(at)));
		await mkdir(folder, { recursive: true });
		await writeFile(join(folder, "outcome.md"), "another session's draft\n");
	}
	const before = snapshot(p.root);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root), outputText(run).includes(`move them, then run limen land ${id}`)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: `limen land ${id}` }, before, true],
		run.stderr,
	);
});

// A-021: before R-037 a rejected closing commit printed `land: tickets stay active`, exited 0 and left the ticket's
// move and the board staged in the checkout; before R-103 the land had deleted the branch by then and named `limen
// ticket done F001`, so a land run again refused that the job had no commits to land.
test("HOOK_REJECTED: land whose closing commit a pre-commit hook rejects exits 4 with the land in next, records the merge, keeps the branch, and leaves the ticket active with nothing staged", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	const branch = jobRecord(p, id)?.branch ?? "";
	const tip = git(p.root, "rev-parse", branch);
	await installHook(p, "pre-commit", "echo 'lint failed'\nexit 1");
	await landable(p, id);
	const before = snapshot(p.root);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[run.status, readOutcome(run), untouched(snapshot(p.root)), outputText(run).includes("land: tickets stay active")],
		[4, { class: "environment", code: "HOOK_REJECTED", next: `limen land ${id}` }, untouched(before), false],
		run.stderr,
	);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "HEAD"),
			jobRecord(p, id)?.landed?.sha,
			jobRecord(p, id)?.land,
			git(p.root, "rev-parse", branch),
			existsSync(join(p.root, TICKET)),
		],
		[tip, tip, {}, tip, true],
	);
});

/** A land of a ticket job whose closing commit the pre-commit hook rejected, then that hook made to pass. */
async function rejectedClose(p: Plant): Promise<string> {
	const id = ticketJob(p);
	await landable(p, id);
	await installHook(p, "pre-commit", "exit 1");
	assert.equal(limen(p, ["land", id]).status, 4);
	await installHook(p, "pre-commit", "exit 0");
	return id;
}

// D-096 (3) (e): a land run again after its merge never merges again; before R-103 it refused "has no commits to land".
test("a land run again after its close failed closes the ticket in one commit on the merge, cleans up and merges nothing again", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const merge = git(p.root, "rev-parse", "HEAD");
	const branch = jobRecord(p, id)?.branch ?? "";
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[
			again.status,
			git(p.root, "rev-parse", "HEAD~1"),
			git(p.root, "log", "-1", "--format=%s"),
			jobRecord(p, id)?.land?.closed?.sha,
			jobRecord(p, id)?.land?.cleaned !== undefined,
			git(p.root, "for-each-ref", `refs/heads/${branch}`),
			git(p.root, "status", "--porcelain"),
		],
		[0, merge, `Close F001: landed by ${id}`, git(p.root, "rev-parse", "HEAD"), true, "", ""],
		again.stderr,
	);
});

// R-103, review round 1, F1: the close's refusal named `limen ticket done F001`, which, followed, closed the ticket with
// `Close F001: landed`, so the next land recorded no closing commit.
test("a land run again after its merge whose ticket folder has uncommitted changes names the land again in its message and next", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	await writeFile(join(p.root, dirname(TICKET), "notes.md"), "a note in progress\n");
	const again = limen(p, ["land", id, "--onto", "main"]);
	assert.deepEqual(
		[
			again.status,
			readOutcome(again),
			outputText(again).includes(`commit them, then run limen land ${id} --onto main`),
			outputText(again).includes("limen ticket done"),
		],
		[3, { class: "transient", code: "STATE_CHANGED", next: `limen land ${id} --onto main` }, true, false],
		again.stderr,
	);
});

// z. 29, D-097 (4) (d): a branch that holds a commit the target lacks is work that only the branch holds.
test("a land run again keeps the job's branch that holds a commit outside the target, names it, and records cleaned", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const [branch, worktree] = [jobRecord(p, id)?.branch ?? "", jobRecord(p, id)?.worktree ?? ""];
	await writeFile(join(worktree, "later.txt"), "work after the merge\n");
	git(worktree, "add", "later.txt");
	git(worktree, "commit", "-q", "-m", "a commit after the merge");
	const tip = git(p.root, "rev-parse", branch);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[
			again.status,
			outputText(again).includes(`kept branch ${branch}: it holds commits that main does not\n`),
			git(p.root, "rev-parse", branch),
			jobRecord(p, id)?.land?.cleaned !== undefined,
		],
		[0, true, tip, true],
		again.stdout,
	);
});

// R-092, review round 1, finding 12: before R-037 land closed its tickets without the ticket-lanes lock, so a
// `ticket done` that held it did not keep land out.
test("LOCK_TIMEOUT: land while a live process holds the ticket-lanes lock exits 3 with the land in next and closes nothing", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const before = snapshot(p.root);
	const run = await withLock({ file: join(p.root, ".limen", "ticket-lanes") }, async () =>
		limen(p, ["land", id], { env: { LIMEN_LOCK_WAIT_MS: "100" } }),
	);
	assert.deepEqual(
		[run.status, readOutcome(run), untouched(snapshot(p.root))],
		[3, { class: "transient", code: "LOCK_TIMEOUT", next: `limen land ${id}` }, untouched(before)],
		run.stderr,
	);
});

// D-096 (3) (e): the cleaned step's failure leaves the closed step recorded, so a land run again makes no second close.
test("a land run again after its clean-up failed on a held worktree lock cleans up and makes no second closing commit", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const failed = await withLock(worktreeGuard(join(p.root, ".limen", "jobs")), async () =>
		limen(p, ["land", id], { env: { LIMEN_LOCK_WAIT_MS: "100" } }),
	);
	const close = git(p.root, "rev-parse", "HEAD");
	assert.deepEqual(
		[failed.status, readOutcome(failed), jobRecord(p, id)?.land?.closed?.sha, jobRecord(p, id)?.land?.cleaned],
		[3, { class: "transient", code: "LOCK_TIMEOUT", next: `limen land ${id}` }, close, undefined],
		failed.stderr,
	);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[again.status, git(p.root, "rev-parse", "HEAD"), jobRecord(p, id)?.land?.cleaned !== undefined],
		[0, close, true],
		again.stderr,
	);
});

// R-037 Risk 3, D-096 (3) (f): a land killed after its closing commit moved the branch and before the checkout followed
// left the checkout behind, which a land run again before R-103 refused as staged changes.
test("a land run again after a stop between the branch's move and the checkout's finishes the checkout and records the closing commit", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const close = await closeByHand(p, `Close F001: landed by ${id}`);
	git(p.root, "update-ref", "HEAD", close);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[
			again.status,
			git(p.root, "rev-parse", "HEAD"),
			git(p.root, "status", "--porcelain"),
			existsSync(join(p.root, TICKET)),
			jobRecord(p, id)?.land?.closed?.sha,
		],
		[0, close, "", false, close],
		again.stderr,
	);
});

// R-103, review round 1, F4, Decision 6: land's CHECKOUT_BEHIND names the land itself, whose run again finishes the
// checkout and records the commit; `ticket done`'s keeps `next` null (test/project/lanes.test.ts).
test("CHECKOUT_BEHIND: a land run again after a stop past the branch's move, with a file of the close changed in the checkout, exits 4 with the land in next and keeps the file", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const parent = git(p.root, "rev-parse", "HEAD");
	const close = await closeByHand(p, `Close F001: landed by ${id}`);
	git(p.root, "update-ref", "HEAD", close);
	const edited = `${await readFile(join(p.root, TICKET), "utf8")}another session's line\n`;
	await writeFile(join(p.root, TICKET), edited);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[
			again.status,
			readOutcome(again),
			outputText(again).includes(`git read-tree -m -u ${parent} ${close}`),
			await readFile(join(p.root, TICKET), "utf8"),
			jobRecord(p, id)?.land?.closed,
		],
		[4, { class: "environment", code: "CHECKOUT_BEHIND", next: `limen land ${id}` }, true, edited, undefined],
		again.stderr,
	);
});

/**
 * The commit a close makes of the plant's ticket on HEAD, built in a worktree of its own, with `subject`; the checkout
 * of the plant and its branch stay as they are.
 */
async function closeByHand(p: Plant, subject: string): Promise<string> {
	const scratch = join(p.parent, "close-by-hand");
	git(p.root, "worktree", "add", "-q", "--detach", scratch, "HEAD");
	const to = doneFolder(dirname(TICKET), localDay());
	await mkdir(join(scratch, dirname(to)), { recursive: true });
	git(scratch, "mv", dirname(TICKET), to);
	git(scratch, "commit", "-q", "-m", subject);
	const commit = git(scratch, "rev-parse", "HEAD");
	git(p.root, "worktree", "remove", "--force", scratch);
	return commit;
}

// R-037, review round 1, note 6: a release of the ticket-lanes lock that failed after the closing commit was said to
// have written nothing of the close, and named `limen ticket done F001`, which then refused.
test("a land whose ticket-lanes lock is lost after its closing commit says the commit is on the branch, and a land run again records it", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await installHook(p, "pre-commit", `rm -f '${lockPath({ file: join(p.root, ".limen", "ticket-lanes") })}'`);
	await landable(p, id);
	const lost = limen(p, ["land", id]);
	const close = git(p.root, "rev-parse", "HEAD");
	const short = git(p.root, "rev-parse", "--short", "HEAD");
	assert.deepEqual(
		[
			lost.status,
			readOutcome(lost),
			outputText(lost).includes(`its closing commit ${short} is on main, but the land stopped before it recorded`),
			git(p.root, "log", "-1", "--format=%s"),
		],
		[4, { class: "environment", code: "LOCK_LOST", next: `limen land ${id}` }, true, `Close F001: landed by ${id}`],
		lost.stderr,
	);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[again.status, git(p.root, "rev-parse", "HEAD"), jobRecord(p, id)?.land?.closed?.sha],
		[0, close, close],
		again.stderr,
	);
});

// D-096 (3) (g), A-021: a land before R-103 that failed in its close had deleted the branch and left the tickets active,
// with the `landed` marker and no `land`.
test("a land of a record an older land marked, whose close failed, closes the ticket from Git and records the steps", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	// Before the branch goes, as the older land deleted it: the helper reads the branch's tip.
	await landable(p, id);
	const [branch, worktree] = [jobRecord(p, id)?.branch ?? "", jobRecord(p, id)?.worktree ?? ""];
	git(p.root, "merge", "-q", "--no-edit", branch);
	const merge = git(p.root, "rev-parse", "HEAD");
	git(p.root, "worktree", "remove", "--force", worktree);
	git(p.root, "branch", "-D", branch);
	await writeRecord(jobDir(p, id), { ...jobRecord(p, id), landed: { sha: merge, at: new Date().toISOString() } });
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			git(p.root, "rev-parse", "HEAD~1"),
			git(p.root, "log", "-1", "--format=%s"),
			jobRecord(p, id)?.land?.closed?.sha,
			jobRecord(p, id)?.land?.cleaned !== undefined,
		],
		[0, merge, `Close F001: landed by ${id}`, git(p.root, "rev-parse", "HEAD"), true],
		run.stderr,
	);
});

// D-096 (3) (g): `limen ticket done` marks a job with its closing commit, so that commit is the job's close.
test("a land of a record that limen ticket done marked records its closing commit as closed and deletes the landed branch", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	const branch = jobRecord(p, id)?.branch ?? "";
	git(p.root, "merge", "-q", "--no-edit", branch);
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	const close = git(p.root, "rev-parse", "HEAD");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			git(p.root, "rev-parse", "HEAD"),
			jobRecord(p, id)?.land?.closed?.sha,
			git(p.root, "for-each-ref", `refs/heads/${branch}`),
		],
		[0, close, close, ""],
		run.stderr,
	);
});

// R-103, review round 2, G1 (z. 15, T-01): a job's own commit with its land's closing subject was taken as the close,
// so land said it recorded the closing commit while the ticket stayed active.
test("a land of a job whose own commit carries its closing subject closes the ticket and records its own closing commit", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await writeFile(join(worktree, "forged.txt"), "a commit that names the close\n");
	git(worktree, "add", "forged.txt");
	git(worktree, "commit", "-q", "-m", `Close F001: landed by ${id}`);
	const forged = git(worktree, "rev-parse", "HEAD");
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			jobRecord(p, id)?.land?.closed?.sha,
			git(p.root, "rev-parse", "HEAD~1"),
			existsSync(join(p.root, TICKET)),
		],
		[0, git(p.root, "rev-parse", "HEAD"), forged, false],
		run.stdout,
	);
});

// D-096 (3) (g), D-057 (4): the migration marks a job with the closing commit of its land, which names the job.
test("a land of a record the migration marked with its land's closing commit records that commit as closed", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	assert.equal(limen(p, ["land", id]).status, 0);
	const close = git(p.root, "rev-parse", "HEAD");
	const { land: _land, ...older } = jobRecord(p, id) ?? {};
	await writeRecord(jobDir(p, id), { ...older, landed: { sha: close, at: "2026-11-21T12:00:00.000Z" } });
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[run.status, git(p.root, "rev-parse", "HEAD"), jobRecord(p, id)?.land?.closed?.sha],
		[0, close, close],
		run.stderr,
	);
});

// R-103 open point 6: once Git no longer held the merged commit (a target rewritten and pruned), the test of a closing
// commit failed on it, so a land run again ended exit 4 each time while HEAD's history held a closing commit of the job.
test("a land run again on a record whose merged commit Git no longer holds closes its ticket and cleans up", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	git(p.root, "commit", "-q", "--allow-empty", "-m", `Close F001: landed by ${id}`);
	const rewritten = git(p.root, "rev-parse", "HEAD");
	const gone = "0123456789abcdef0123456789abcdef01234567";
	await writeRecord(jobDir(p, id), {
		...jobRecord(p, id),
		landed: { sha: gone, at: new Date().toISOString() },
		land: {},
	});
	await landable(p, id);
	const again = limen(p, ["land", id]);
	assert.deepEqual(
		[
			again.status,
			git(p.root, "log", "-1", "--format=%s"),
			git(p.root, "rev-parse", "HEAD~1"),
			jobRecord(p, id)?.land?.closed?.sha,
			jobRecord(p, id)?.land?.cleaned !== undefined,
			existsSync(join(p.root, TICKET)),
		],
		[0, `Close F001: landed by ${id}`, rewritten, git(p.root, "rev-parse", "HEAD"), true, false],
		again.stderr,
	);
});

// D-096 (3) (i), T-18 (1): before R-103 land closed no Herdr tab of the job, so its log and diff tabs stayed open.
test("land closes the job's recorded log and diff tabs in its cleaned step and names each", async (t) => {
	const p = await plant();
	t.after(p.cleanup);
	const id = ticketJob(p);
	// The tabs carry the label Limen built from the ticket's title, and the tail Limen adds (R-067).
	const label = jobRecord(p, id)?.label ?? "";
	const herdr = await herdrFake(join(p.parent, "herdr"), {
		tabs: { "w1:t1": { label: `${label} · done` }, "w1:t2": { label: `${label} · diff` } },
	});
	await recordTab(jobDir(p, id), "log", "w1:t1");
	await recordTab(jobDir(p, id), "diff", "w1:t2");
	await landable(p, id);
	const run = limen(p, ["land", id], { env: { LIMEN_HERDR: herdr.binary } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).includes(`closed the Herdr tab w1:t1 of job ${id}\nclosed the Herdr tab w1:t2 of job ${id}\n`),
			herdr.closes(),
		],
		[true, ["w1:t1", "w1:t2"]],
		run.stdout,
	);
});
