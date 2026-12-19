// `limen land`: its merge, its steps merged, closed and cleaned, its run again, and its refusals before the merge.
import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync } from "node:fs";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";
import { worktreeGuard } from "../../src/job/creation.ts";
import { type CriteriaRun, emptyRecord, type JobRecord, type Landed } from "../../src/job/record.ts";
import type { Review } from "../../src/job/verdict.ts";
import { lockPath, withLock } from "../../src/lock.ts";
import { ownerRequest } from "../../src/owner/request.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { doneFolder, localDay } from "../../src/spec/lanes.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { type Snapshot, snapshot } from "../snapshot.ts";
import {
	commitWithBoard,
	editRecord,
	fresh,
	git,
	herdrFake,
	installHook,
	jobDir,
	jobRecord,
	LOCK_WAIT_MS,
	landable,
	limen,
	nestedJob,
	pastArmedLimit,
	type Run,
	type RunOptions,
	recordTab,
	release,
	republish,
	SEAM,
	seamText,
	spawnJob,
	type TestProject,
	TICKET,
	testProject,
	until,
	waitJob,
	writeFiles,
	writeLimits,
	writeRecord,
	writeSeam,
} from "../test-project.ts";

const ID = "2026-11-21-land-label-5e6f7a8b";

test("JOB_NOT_EXACT: land with a job's label exits 2, names the command with the token in next and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	await writeRecord(jobDir(p, ID), { state: "done", label: "F001 demo work", branch: "main", base: "HEAD" });
	const before = snapshot(p.root);
	const run = limen(p, ["land", "F001 demo work", "--keep-open"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), {
		class: "usage",
		code: "JOB_NOT_EXACT",
		next: "limen land 5e6f7a8b --keep-open",
	});
	assert.deepEqual(snapshot(p.root), before);
});

// A-001: before R-030 land deleted the branch and moved this worktree out of reach, the untracked file with it.
test("limen land: a done job lands, and its worktree that holds an untracked file stays with its branch and says why", async (t) => {
	const p = await testProject();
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

// R-236 Decision 4: the cleaned step's delete of the moved worktree failed with no word, and the folder stayed beside the
// worktrees.
test("land names a moved worktree its cleaned step cannot delete on a line of its output, and still exits 0", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root deletes a file whatever the folder's mode");
		return;
	}
	const p = await testProject();
	t.after(p.cleanup);
	const id = spawnJob(p, "write held/file\ncommit");
	assert.equal(waitJob(p, id), "done");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await landable(p, id);
	// Git keeps no folder's mode, so the worktree stays clean, and the delete cannot empty this folder.
	chmodSync(join(worktree, "held"), 0o500);
	let run: Run;
	try {
		run = limen(p, ["land", id]);
	} finally {
		for (const name of readdirSync(dirname(worktree))) {
			if (existsSync(join(dirname(worktree), name, "held"))) {
				chmodSync(join(dirname(worktree), name, "held"), 0o755);
			}
		}
	}
	assert.equal(run.status, 0, run.stderr);
	assert.match(
		outputText(run),
		/^kept moved worktree: EACCES: permission denied, \S+ .+\.pruned-.+; the next daily prune deletes it$/m,
	);
});

// T-11: the test-line cap is testLineCap of the limits file alone, unset by default; before R-062 the land read the cap
// from a sentence of the published vision, so a vision that named one refused this land.
test("T-11: with no testLineCap a land of a branch that adds test lines passes, though the published vision's sentence caps test/ below them", async (t) => {
	const p = await testProject();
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
	const p = await testProject();
	t.after(p.cleanup);
	// The record names the project's ticket, so land's closing commit follows the merge: the marker names the merge's.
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
	const p = await testProject();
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
	p: TestProject,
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
	const p = await testProject();
	t.after(p.cleanup);
	const { before, landed } = await mergeLand(p);
	assert.deepEqual(
		[landed.from, git(p.root, "rev-parse", `${landed.sha}^1`)],
		[before, before],
		JSON.stringify(landed),
	);
});

test("a merge land's merge commit keeps git's message for the branch", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const { branch, landed } = await mergeLand(p);
	assert.equal(git(p.root, "log", "-1", "--format=%s", landed.sha), `Merge branch '${branch}'`, JSON.stringify(landed));
});

/** The lines of a file that a job's branch and the target change, the branch at its top and the target at its bottom. */
const LINES = ["one", "two", "three", "four", "five", "six", "seven"];

// R-187 Decision (1): land's merge is git merge's own merge, built outside the checkout; a read-tree in a temporary
// index merges no file's content, so it would leave this file unmerged though the two hunks lie apart.
test("a land of a branch that changes a file in a hunk apart from the target's change lands a merge commit whose tree holds both changes", async (t) => {
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject({ modules: ["picture"] });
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
 * What the outcome of the land of the done job `id` of the project's ticket, landable with the reviewer `reviewer` at
 * the branch's tip `tip`, says of the land's conditions and rounds: its run there passed, the PASS, and one round, the
 * review's.
 */
function landFacts(p: TestProject, id: string, reviewer: string, tip: string): readonly string[] {
	const ran = jobRecord(p, id)?.criteriaRuns?.find((run) => run.tip === tip)?.results.length;
	return [`passed at ${tip.slice(0, 12)} (${ran} of ${ran})`, `PASS at ${tip.slice(0, 12)}, review ${reviewer}`, "1"];
}

// A-070, D-214 65.1 (a): before R-065 no code wrote outcome.md; the coordinator wrote prose in it by hand after a land.
// D-243 (16): before R-185 it said nothing of what let the land pass.
test("land writes the closed ticket's outcome.md in its closing commit: the title, the land's date, merge and job, what its conditions read, the rounds and the job's commits", async (t) => {
	const p = await testProject();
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
			["# F001 · The demo project has one ticket", "", `Landed: ${day}, merge ${merge.slice(0, 12)}, job ${id}`],
			landFacts(p, id, reviewer, tip),
			`Commits: ${commitItems(jobRecord(p, id)?.commits ?? [])}`,
			true,
		],
		outcome,
	);
});

/** The outcome of the project's ticket that a land closed today, as the closing commit at HEAD holds it. */
const closedOutcome = (p: TestProject): string =>
	git(p.root, "show", `HEAD:${doneFolder(dirname(TICKET), localDay())}/outcome.md`);

/** What `Checks:` and `Verdict:` say in the outcome of a land run again after its merge. */
const UNKNOWN = "unknown; the run of this land that merged read it, and it stopped before the close";

// D-096 (3) (c), R-185 review round 1, F1: a land run again after its merge makes no check of the merge, yet it read the
// conditions again for its outcome alone, at the branch's tip, where a change only in spec/ read as none after a merge.
test("a land run again after its close failed reads no land condition: its outcome's checks and verdict are unknown, and its rounds counted", async (t) => {
	const p = await testProject();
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
	const p = await testProject();
	t.after(p.cleanup);
	const id = await rejectedClose(p);
	const damaged = jobDir(p, "2026-12-08-damaged-0a1b2c3d");
	await mkdir(damaged);
	await writeFile(join(damaged, "record.json"), "{ not json\n");
	const again = limen(p, ["land", id]);
	// The cleaned step reads the records for itself, so the land may still end there with the one step of a damaged
	// record (R-237), which leaves the folder where it is.
	const closed = git(p.root, "log", "-1", "--format=%s") === `Close F001: landed by ${id}`;
	assert.deepEqual(
		[
			closed,
			jobRecord(p, id)?.land?.closed?.sha === git(p.root, "rev-parse", "HEAD"),
			closed ? fact(closedOutcome(p), "Rounds") : "",
			outputText(again).includes(`and leave the job folder ${damaged} where it is`),
		],
		[true, true, "unknown; a job record did not read when the land counted them", true],
		`${again.stdout}${again.stderr}`,
	);
});

// D-214 (2): the coordinator's note is part of the closing commit, not an edit after it.
test("land --note writes the coordinator's note as the last line of the closed ticket's outcome.md", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const run = limen(p, ["land", id, "--note", "The flag stays until the next release."]);
	assert.equal(run.status, 0, run.stderr);
	const outcome = git(p.root, "show", `HEAD:${doneFolder(dirname(TICKET), localDay())}/outcome.md`);
	assert.equal(outcome.split("\n").at(-1), "Note: The flag stays until the next release.", outcome);
});

/** The title of the survey ticket of the T-34 test, which `ticket new --survey` numbers F002 in the project. */
const SURVEY_TITLE = "Which seams the importer has";
const SURVEY = "spec/features/planned/F002-which-seams-the-importer-has/ticket.md";

/**
 * Writes, commits, starts and publishes the survey ticket F002 (T-34 (2)): its Outcome holds its question, its
 * template's Scope and Out of scope removed, as the ticket check asks of a new ticket; returns its path in `active/`.
 */
async function startedSurvey(p: TestProject): Promise<string> {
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
	const p = await testProject();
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
	const p = await testProject();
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
test("a land of a job whose record names no ticket closes none, though its label names the project's ticket", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	// A worker's record names its ticket since R-181, so the record of a job from before a0.6.0 is written by hand: one
	// with none.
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
	const p = await testProject();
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
async function branchAddsTicket(p: TestProject, id: string): Promise<void> {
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
function afterMerge(p: TestProject, id: string): readonly unknown[] {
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
function boardCommitAfter(p: TestProject, id: string, merge: string | undefined): readonly unknown[] {
	const head = git(p.root, "rev-parse", "HEAD");
	return [`Board: after the land of job ${id}\n\nLimen-Command: land ${id}`, "spec/build.md", merge, head, 0];
}

// R-165 open point 2, D-243 (14): a land that closes nothing made no closing commit, so a branch that added a ticket
// left main's board stale, and the next land or ticket check refused with limen spec fix.
test("a land with --keep-open of a branch that adds a ticket ends with a commit after the merge that writes only the board, with the land's trailer, recorded as the closed step, and ticket check passes", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await branchAddsTicket(p, id);
	const run = limen(p, ["land", id, "--keep-open"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(afterMerge(p, id), boardCommitAfter(p, id, jobRecord(p, id)?.landed?.sha), run.stdout);
});

test("a land of a job whose record names no ticket, of a branch that adds a ticket, ends with a commit after the merge that writes only the board, recorded as the closed step", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	// A worker's record names its ticket since R-181, so the record of a job from before a0.6.0 is written by hand: one
	// with none.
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
 * A done job of the project's ticket F001, with one commit on its branch, waited for with Limen's run of its criteria:
 * its task names the ticket with `Ticket:`, so its record holds the ticket, which its land closes (R-063, R-071).
 */
function ticketJob(p: TestProject): string {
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
	const p = await testProject();
	t.after(p.cleanup);
	const id = ticketJob(p);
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
	const p = await testProject();
	t.after(p.cleanup);
	const id = ticketJob(p);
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
	const p = await testProject();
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
async function rejectedClose(p: TestProject): Promise<string> {
	const id = ticketJob(p);
	await landable(p, id);
	await installHook(p, "pre-commit", "exit 1");
	assert.equal(limen(p, ["land", id]).status, 4);
	await installHook(p, "pre-commit", "exit 0");
	return id;
}

// D-096 (3) (e): a land run again after its merge never merges again; before R-103 it refused "has no commits to land".
test("a land run again after its close failed closes the ticket in one commit on the merge, cleans up and merges nothing again", async (t) => {
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const before = snapshot(p.root);
	const run = await withLock({ file: join(p.root, ".limen", "ticket-lanes") }, async () =>
		pastArmedLimit(p, ["land", id], LOCK_WAIT_MS, t.signal),
	);
	assert.deepEqual(
		[run.armed, run.status, readOutcome(run), untouched(snapshot(p.root))],
		[true, 3, { class: "transient", code: "LOCK_TIMEOUT", next: `limen land ${id}` }, untouched(before)],
		run.stderr,
	);
});

// D-096 (3) (e): the cleaned step's failure leaves the closed step recorded, so a land run again makes no second close.
test("a land run again after its clean-up failed on a held worktree lock cleans up and makes no second closing commit", async (t) => {
	const p = await testProject();
	t.after(p.cleanup);
	const id = ticketJob(p);
	await landable(p, id);
	const failed = await withLock(worktreeGuard(join(p.root, ".limen", "jobs")), async () =>
		pastArmedLimit(p, ["land", id], LOCK_WAIT_MS, t.signal),
	);
	const close = git(p.root, "rev-parse", "HEAD");
	assert.deepEqual(
		[
			failed.armed,
			failed.status,
			readOutcome(failed),
			jobRecord(p, id)?.land?.closed?.sha,
			jobRecord(p, id)?.land?.cleaned,
		],
		[true, 3, { class: "transient", code: "LOCK_TIMEOUT", next: `limen land ${id}` }, close, undefined],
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
	const p = await testProject();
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
// checkout and records the commit; `ticket done`'s keeps `next` null (test/spec/lanes.test.ts).
test("CHECKOUT_BEHIND: a land run again after a stop past the branch's move, with a file of the close changed in the checkout, exits 4 with the land in next and keeps the file", async (t) => {
	const p = await testProject();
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
 * The commit a close makes of the project's ticket on HEAD, built in a worktree of its own, with `subject`; the
 * checkout of the project and its branch stay as they are.
 */
async function closeByHand(p: TestProject, subject: string): Promise<string> {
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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
	const p = await testProject();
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

// `limen land`'s refusals before its merge, each a code of its own that leaves the project's snapshot as it was
// (T-38 (1), (4), R-103), the conditions its job's records hold of the commit it merges (R-071), the test-line cap
// of the published copy's limits file (R-137, T-11) and a map source at a ticket folder HEAD holds elsewhere or nowhere
// (R-167) among them; a merge that conflicts, which is the environment's failure and leaves the checkout as it was
// (R-187); and the lands that pass by fast-forward, by merge beside another session's uncommitted file, and of a branch
// that changes files that are no owner files.

/**
 * A done job of the project that ran `task`, a worker of the project's ticket (R-181), once the runner of its criteria
 * released the job's lock, which `waitJob` waits for, so a snapshot taken after it holds still.
 */
function done(p: TestProject, task = "commit", flags: readonly string[] = []): string {
	const id = spawnJob(p, task, flags);
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** Commits `files` on the branch of the done job `id`, in its worktree, which its unlanded commit keeps (A-001). */
async function amend(p: TestProject, id: string, files: Readonly<Record<string, string>>): Promise<void> {
	const worktree = jobRecord(p, id)?.worktree ?? "";
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(worktree, path)), { recursive: true });
		await writeFile(join(worktree, path), text);
	}
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "candidate");
}

/** Lands with `args` and returns the run with the snapshots before and after it. */
function refusedLand(p: TestProject, args: readonly string[], options: RunOptions = {}) {
	const before = snapshot(p.root);
	const run = limen(p, ["land", ...args], options);
	return { run, before, after: snapshot(p.root) };
}

/** A done job's record written by hand with `fields`, whose branch and base are the project's main. */
async function handJob(p: TestProject, id: string, fields: Parameters<typeof writeRecord>[1]): Promise<string> {
	const head = git(p.root, "rev-parse", "HEAD");
	await writeRecord(jobDir(p, id), { state: "done", label: "hand", branch: "limen/hand", base: head, ...fields });
	return id;
}

const HAND = "2026-11-25-hand-1a2b3c4d";

/**
 * A done job's record written by hand, as `handJob` writes it, whose branch `limen/<id>` holds one commit on the
 * project's main: `change` runs in a worktree of the branch, which is removed after the commit, so the checkout, the
 * worktree list and the job's record are all a snapshot holds of it.
 */
async function branchJob(p: TestProject, id: string, change: (worktree: string) => Promise<void>): Promise<string> {
	const branch = `limen/${id}`;
	const worktree = join(p.parent, `branch-${id}`);
	git(p.root, "worktree", "add", "-q", "-b", branch, worktree, "HEAD");
	await change(worktree);
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", `the work of ${id}`);
	git(p.root, "worktree", "remove", "--force", worktree);
	return handJob(p, id, { branch });
}

/**
 * The outcome of a land that the owner-file rule refuses (R-054, Decision 1): exit 1, and in `next` the ready request
 * that asks the owner to land those files through the owner channel (T-21 (1), R-068 Change 10), whose words the test
 * of the rename below checks whole.
 */
const OWNER_FILES = { class: "refused", code: "OWNER_FILES", asks: true } as const;
/** The class and code of `run`'s outcome, and whether its `next` is a ready `limen ask --kind request`. */
function ownerFilesOutcome(run: Run): unknown {
	const outcome = readOutcome(run);
	return { class: outcome.class, code: outcome.code, asks: outcome.next?.startsWith("limen ask --kind request ") };
}

// A-012, W2: a member of a group lands nothing; the coordinator lands the group by the job of group land (before
// R-103 an untyped refusal).
test("LAND_IN_GROUP: land from a group member exits 1 before it resolves the job, says who lands a group and how, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { run, before, after } = refusedLand(p, ["2026-11-25-none-1a2b3c4d"], { env: { LIMEN_GROUP_ID: "g1" } });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "LAND_IN_GROUP", next: null },
			"a group's member cannot land: only the coordinator lands a group, by the job that limen group land makes at its final result's tip\n",
			before,
		],
		run.stderr,
	);
});

// A-029: the group variable is a mistake guard that a member's shell can drop, so land reads the group from the job's
// record too, and a member's job never lands on its own; before R-203 such a shell could land it.
test("LAND_IN_GROUP: land from a shell with no group variable of a done job whose record names a group exits 1, names the group and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await branchJob(p, HAND, (worktree) => writeFiles(worktree, { "team-work.txt": "a team's work\n" }));
	await editRecord(jobDir(p, HAND), () => ({ group: "g1", team: "team-1" }));
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "LAND_IN_GROUP", next: null },
			`job ${HAND} belongs to group g1; a member's job never lands on its own, only its group's result does\n`,
			before,
		],
		run.stderr,
	);
});

// T-02, R-077: a group in the record that is not of a group id's form names no run file, so land reads none and
// refuses as it did before its next read the run, with no next and no code that land does not declare.
test("LAND_IN_GROUP: land of a done job whose record names a group not of a group id's form exits 1 with next null and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await branchJob(p, HAND, (worktree) => writeFiles(worktree, { "team-work.txt": "a team's work\n" }));
	await editRecord(jobDir(p, HAND), () => ({ group: "../g1", team: "team-1" }));
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "LAND_IN_GROUP", next: null },
			`job ${HAND} belongs to group ../g1; a member's job never lands on its own, only its group's result does\n`,
			before,
		],
		run.stderr,
	);
});

/** The group of `HAND` in the record-based LAND_IN_GROUP tests below, which its run file and the job's record name. */
const GROUP = "g1";

/** The file of the run `GROUP` in the project `p`. */
const groupRunFile = (p: TestProject) => join(p.root, ".limen", "groups", GROUP, "run.json");

/**
 * `HAND`, done on a branch of its own, as the job of the final round of the run `GROUP`, two rounds of one team, whose
 * run file holds `fields` over a run whose final round runs: the land of that job, refused by its record.
 */
async function groupLand(p: TestProject, fields: Readonly<Record<string, unknown>>) {
	await groupJob(p);
	await writeGroupRun(p, fields);
	return refusedLand(p, [HAND]);
}

/**
 * Writes the run file of `GROUP`, two rounds of one team whose final round runs, with `fields` over it and `member`
 * over its one member, `HAND` as team-1's job of the final round.
 */
async function writeGroupRun(
	p: TestProject,
	fields: Readonly<Record<string, unknown>>,
	member: Readonly<Record<string, unknown>> = {},
): Promise<void> {
	const now = Date.now();
	const run = {
		id: GROUP,
		root: p.root,
		feature: dirname(TICKET),
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 0,
		rounds: ["draft", "final"],
		round: 1,
		deadline: now + 3_600_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [{ id: HAND, team: "team-1", role: "team", deadline: now + 3_600_000, round: 1, ...member }],
		...fields,
	};
	await mkdir(dirname(groupRunFile(p)), { recursive: true });
	await writeFile(groupRunFile(p), `${JSON.stringify(run)}\n`);
}

/** `HAND`, done on a branch of its own, whose record names the group `GROUP` and its team. */
async function groupJob(p: TestProject): Promise<void> {
	await branchJob(p, HAND, (worktree) => writeFiles(worktree, { "team-work.txt": "a team's work\n" }));
	await editRecord(jobDir(p, HAND), () => ({ group: GROUP, team: "team-1" }));
}

// Q-173 settlement 8: the group's wake names its land once the group has a final result, so land of the final job
// names that command, which makes the job that review and land take.
test("LAND_IN_GROUP: land of the done final job of an open group that finished names limen group land in next and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { run, before, after } = await groupLand(p, { finishedAt: Date.now() });
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "LAND_IN_GROUP", next: `limen group land ${GROUP}` }, before],
		run.stderr,
	);
});

// Q-173 settlement 8: an open group with no final result yet has no land, so next is its status, as its wake says.
test("LAND_IN_GROUP: land of a job of an open group that has no final result yet names limen group status in next and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { run, before, after } = await groupLand(p, {});
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "LAND_IN_GROUP", next: `limen group status ${GROUP}` }, before],
		run.stderr,
	);
});

// T-27 (2), R-077: a job can write the run file, so a final job whose id or team is not of the form Limen gives it is
// joined into no path, and the next is the group's status, as the group's wake then names no land either.
test("LAND_IN_GROUP: land of a job of a finished group whose run names its final job by an id or a team not of Limen's form names limen group status in next and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await groupJob(p);
	for (const member of [{ id: `../jobs/${HAND}` }, { team: "../team-1" }]) {
		await writeGroupRun(p, { finishedAt: Date.now() }, member);
		const { run, before, after } = refusedLand(p, [HAND]);
		assert.deepEqual(
			[run.status, readOutcome(run), after],
			[1, { class: "refused", code: "LAND_IN_GROUP", next: `limen group status ${GROUP}` }, before],
			`${JSON.stringify(member)}: ${run.stderr}`,
		);
	}
});

// Q-173 settlement 8, T-37: a closed group lands nothing more, so no command follows.
test("LAND_IN_GROUP: land of the final job of a closed group exits 1 with next null and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { run, before, after } = await groupLand(p, { finishedAt: Date.now(), stopped: true, closed: true });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "LAND_IN_GROUP", next: null },
			`job ${HAND} belongs to group ${GROUP}; a member's job never lands on its own, only its group's result does\n`,
			before,
		],
		run.stderr,
	);
});

// T-01, Q-173 settlement 8: the record's refusal reads the group's run for its next, so a run file that does not read
// refuses as its read does, naming the file, never as a group that is gone.
test("GROUP_RECORD: land of a job whose record names a group whose run file is no JSON exits 1, names the file and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await groupJob(p);
	await mkdir(dirname(groupRunFile(p)), { recursive: true });
	await writeFile(groupRunFile(p), "not json\n");
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "GROUP_RECORD", next: null },
			`the run file ${groupRunFile(p)} of group ${GROUP} is no JSON\n`,
			before,
		],
		run.stderr,
	);
});

test("JOB_NOT_DONE: land of a failed job exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await handJob(p, HAND, { state: "failed" });
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(`job ${HAND} is failed; land requires a done job`)],
		[1, { class: "refused", code: "JOB_NOT_DONE", next: null }, before, true],
		run.stderr,
	);
});

test("JOB_NO_BRANCH: land of a done job whose record names no branch exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await handJob(p, HAND, { branch: null });
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "JOB_NO_BRANCH", next: null }, before],
		run.stderr,
	);
});

test("JOB_NO_BASE: land of a done job whose record names no base exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await handJob(p, HAND, { base: null });
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "JOB_NO_BASE", next: null }, before],
		run.stderr,
	);
});

test("TARGET_NOT_CHECKED_OUT: land with --onto a branch that is not checked out exits 1, names the land again and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	git(p.root, "branch", "other");
	const { run, before, after } = refusedLand(p, [id, "--onto", "other"]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "TARGET_NOT_CHECKED_OUT", next: `limen land ${id} --onto other` }, before],
		run.stderr,
	);
});

test("ON_JOB_BRANCH: land of a job whose branch is the checked-out one exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await handJob(p, HAND, { branch: "main" });
	const { run, before, after } = refusedLand(p, [HAND]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "ON_JOB_BRANCH", next: `limen land ${HAND}` }, before],
		run.stderr,
	);
});

test("TARGET_STAGED: land into a checkout with a staged file exits 1, names the file and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	await writeFile(join(p.root, "staged.txt"), "staged\n");
	git(p.root, "add", "staged.txt");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes("staged.txt")],
		[1, { class: "refused", code: "TARGET_STAGED", next: `limen land ${id}` }, before, true],
		run.stderr,
	);
});

test("NOTHING_TO_LAND: land of a done job with no commit exits 1 and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p, "say nothing to commit");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "NOTHING_TO_LAND", next: null }, before],
		run.stderr,
	);
});

// Another session may edit the checkout: land merges beside its files and never over them.
test("UNCOMMITTED_OVERLAP: land whose merge would change a file with uncommitted edits exits 1, keeps the edit and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	const [file = ""] = git(p.root, "diff", "--name-only", `main...${jobRecord(p, id)?.branch ?? ""}`).split("\n");
	await writeFile(join(p.root, file), "another session\n");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, await readFile(join(p.root, file), "utf8")],
		[1, { class: "refused", code: "UNCOMMITTED_OVERLAP", next: `limen land ${id}` }, before, "another session\n"],
		run.stderr,
	);
});

// R-187 Decisions (6): git status skips an ignored file, which the move of the target would refuse to overwrite; before
// the fix such a land passed its checks and every run of it ended in STATE_CHANGED, though nothing had changed.
test("UNCOMMITTED_OVERLAP: land of a branch that commits a path the checkout holds as an ignored file exits 1, names the file, keeps it, and leaves HEAD, the index and the checkout as they were", async (t) => {
	const p = await fresh(t);
	const id = done(p, "say nothing to commit");
	await amend(p, id, { "build/out.txt": "the job's build output\n" });
	// The job's worktree shares the repository's info/exclude, so the file is ignored only after the job committed it.
	await writeFile(join(p.root, ".git", "info", "exclude"), "build/\n");
	await writeFiles(p.root, { "build/out.txt": "another session's build output\n" });
	await landable(p, id);
	const index = git(p.root, "ls-files", "--stage");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("build/out.txt"),
			after,
			git(p.root, "ls-files", "--stage"),
			await readFile(join(p.root, "build/out.txt"), "utf8"),
			jobRecord(p, id)?.landed,
		],
		[
			1,
			{ class: "refused", code: "UNCOMMITTED_OVERLAP", next: `limen land ${id}` },
			true,
			before,
			index,
			"another session's build output\n",
			undefined,
		],
		run.stderr,
	);
});

// A-070: before R-065 such a land merged, printed "land: no active ticket for F002; nothing closed" and exited 0.
test("TICKET_NOT_ACTIVE: land of a job whose ticket is in planned/ exits 1 before its merge, names the ticket and its folder, has limen ticket start in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const planned = "spec/features/planned/F002-next/ticket.md";
	await mkdir(join(p.root, dirname(planned)), { recursive: true });
	await writeFile(join(p.root, planned), "---\nopened: 2026-12-01\n---\n\n# F002 · Next\n");
	await commitWithBoard(p.root, "F002: a planned ticket");
	// The close reads the ticket the job's record names (R-071), as a spawn of the planned ticket records it.
	const id = await branchJob(p, "2026-11-25-planned-0a0b0c60", (worktree) =>
		writeFiles(worktree, { "src/work.ts": "export const work = 1;\n" }),
	);
	await editRecord(jobDir(p, id), () => ({ ticket: planned }));
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(`F002 is in ${dirname(planned)}`), after],
		[1, { class: "refused", code: "TICKET_NOT_ACTIVE", next: "limen ticket start F002" }, true, before],
		run.stderr,
	);
});

// Change 6, T-01: the closing commit writes the ticket's outcome.md, and never over one written by hand.
test("OUTCOME_EXISTS: land of a job whose active ticket's folder holds an outcome.md exits 1 before its merge, names the file, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const outcome = join(dirname(TICKET), "outcome.md");
	await writeFile(join(p.root, outcome), "# Outcome\n\nWritten by hand.\n");
	git(p.root, "add", outcome);
	git(p.root, "commit", "-qm", "F001: an outcome by hand");
	// A spawn of the ticket reads it from the published copy, which then holds the outcome's commit (R-065 Decision 7).
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = done(p, `commit\nTicket: ${TICKET}`);
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(outcome), after],
		[1, { class: "refused", code: "OUTCOME_EXISTS", next: "limen ticket commit F001" }, true, before],
		run.stderr,
	);
});

// T-07's limit of a coordinator's note, which the outcome.md of the closing commit holds (D-214 (2)).
test("BAD_NOTE: land --note of more than 120 words exits 1 before its merge, counts them, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p, "F001 demo work\ncommit");
	const { run, before, after } = refusedLand(p, [id, "--note", Array.from({ length: 121 }, () => "word").join(" ")]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("121 words"), after],
		[1, { class: "refused", code: "BAD_NOTE", next: null }, true, before],
		run.stderr,
	);
});

// The note goes into the outcome.md of the tickets the land closes, so a land that closes none would lose it (T-01).
test("NOTE_WITHOUT_CLOSE: land --note with --keep-open exits 1 before its merge, names the land without the note in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p, "F001 demo work\ncommit");
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id, "--keep-open", "--note", "More slices remain."]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "NOTE_WITHOUT_CLOSE", next: `limen land ${id} --keep-open` }, before],
		run.stderr,
	);
});

// The ticket fails on a place id the map lacks, which land checks only with the picture module on (A-048). The fix line
// names the job's continuation, the job's own way to change its branch, since R-165 cut the spec role it named before.
test("TICKET_CHECK_FAILED: land of a branch whose ticket fails the strict check exits 1 with the job's continuation and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = done(p);
	// The job files a ticket that touches no known place.
	const ticket = TICKET.replace("F001-demo", "F002-bad");
	const text = (await readFile(join(p.root, TICKET), "utf8")).replace("demo.place", "nope").replaceAll("F001", "F002");
	await amend(p, id, { [ticket]: text });
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			after,
			outputText(run).includes(`${ticket}:3`),
			outputText(run).includes(`\nfix: limen continue ${id} "Fix the tickets limen ticket check names"\n`),
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: `limen land ${id}` }, before, true, true],
		run.stderr,
	);
});

// R-167, A-072: a map source at a ticket's old folder was a warning that land printed only for the tickets its branch
// changed; now land refuses it before its merge, as limen ticket check does, and limen spec fix rewrites it.
test("MAP_SOURCE_MOVED: land while a map source names a ticket's old folder exits 1 before its merge, names the source's file and line, has limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = done(p);
	await landable(p, id);
	await writeSeam(p.root, ["spec/features/planned/F001-demo/"]);
	const { run, before, after } = refusedLand(p, [id]);
	const error = `error ${SEAM}:10: map.source-moved: "spec/features/planned/F001-demo/"; F001-demo is at spec/features/active/F001-demo; fix: limen spec fix`;
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(error)],
		[1, { class: "refused", code: "MAP_SOURCE_MOVED", next: "limen spec fix" }, before, true],
		run.stderr,
	);
});

test("MAP_SOURCE_GONE: land while a map source names a ticket folder no lane holds exits 1 before its merge, names the source's file and line with the fix to edit it, has no next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = done(p);
	await landable(p, id);
	await writeSeam(p.root, ["spec/features/done/2026-11/F009-gone/ticket.md"]);
	const { run, before, after } = refusedLand(p, [id]);
	const error = `error ${SEAM}:10: map.source-gone: "spec/features/done/2026-11/F009-gone/ticket.md"; HEAD holds no ticket folder F009-gone; fix: edit or remove the source in the map`;
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(error)],
		[1, { class: "refused", code: "MAP_SOURCE_GONE", next: null }, before, true],
		run.stderr,
	);
});

/**
 * Commits 8 lines under `checks/` and 20 under `test/` on the project's main, so a cap of 5 on `checks` lies below the
 * lines it counts, and the lines of `test/` lie outside its path.
 */
async function overTheCap(p: TestProject): Promise<void> {
	await mkdir(join(p.root, "checks"));
	await mkdir(join(p.root, "test"));
	await writeFile(join(p.root, "checks/old.test.ts"), "x\n".repeat(8));
	await writeFile(join(p.root, "test/other.test.ts"), "x\n".repeat(20));
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "main is over its test cap");
}

/** The limits file's test-line cap of `lines` lines below `checks`, which the land reads (T-11). */
const checksCap = (lines: number) => ({ testLineCap: { lines, path: "checks" } });

// T-11, T-21 (1): the cap counts the lines below its own path, not a fixed test/, and the refusal states the excess and
// names the owner's file, its field and the owner channel's land-owner, never a person.
test("TEST_LINE_CAP: land of a branch that adds lines below testLineCap's path past its lines exits 1, states the excess, names the file, the field and land-owner, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, checksCap(5));
	await overTheCap(p);
	const link = await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = done(p);
	await amend(p, id, { "checks/new.test.ts": "x\n", "test/new.test.ts": "x\n".repeat(3) });
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	// main holds 8 lines below checks, the cap is 5, the branch adds 1 there: 9 lines, 4 over, 1 to remove in the branch;
	// the lines of test/, the branch's 3 among them, count for nothing. The count is a text line, the refusal the error.
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			after,
			run.stdout.split("\n").filter((line) => line.startsWith("land: ")),
			outputText(run),
		],
		[
			1,
			// T-21 (1), R-068 Change 10: the coordinator's own step is in the message, and `next` asks the owner for the cap.
			{ class: "refused", code: "TEST_LINE_CAP", next: CAP_REQUEST },
			before,
			["land: checks holds 9 lines after this land (testLineCap 5); this branch +1 -0"],
			`land refused: checks would hold 9 lines, 4 over the 5 of testLineCap in ${link}/.agents/limen/limits.json. Remove 1 line below checks in this branch; only the owner raises the cap, in that file through the owner channel's land-owner.\n`,
		],
		run.stderr,
	);
});

/** The ready request of the two refusals of the cap of 5 that a branch passes with 9 lines below checks. */
const CAP_REQUEST = ownerRequest({
	need: "testLineCap.lines in .agents/limen/limits.json raised from 5 to at least 9",
	without: "the branch removes 1 line below checks before it lands",
	question: "Do you raise testLineCap to 9 lines?",
});

// A-011 (a), R-137 Decision 6: a commit on main is no publication, and a job can make one, so a cap that a commit of
// the limits file raises is not the cap until the owner channel publishes it.
test("TEST_LINE_CAP: the cap is the published copy's, so a commit on main that raises it in the limits file does not lift the refusal", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, checksCap(5));
	await overTheCap(p);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await writeLimits(p.root, checksCap(500));
	git(p.root, "commit", "-qam", "raise the test cap by hand");
	const id = done(p);
	await amend(p, id, { "checks/new.test.ts": "x\n" });
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes("checks would hold 9 lines, 4 over the 5 of")],
		[1, { class: "refused", code: "TEST_LINE_CAP", next: CAP_REQUEST }, before, true],
		run.stderr,
	);
});

// D-181 (3): the cap comes from the published copy alone, so a land with no copy ends in its validate (T-38), naming
// the copy, and never reads the cap from the checkout or merges without it.
test("NO_PUBLISHED_COPY: land of a done job with no published copy exits 4 naming the copy and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	await landable(p, id);
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	await rm(link);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(`${link} is missing`)],
		[4, { class: "environment", code: "NO_PUBLISHED_COPY", next: null }, before, true],
		run.stderr,
	);
});

// A-011 (b), A-095, z. 16: before R-054 land merged a branch that raised the project's limits, rewrote the rules every
// later role reads or placed a Claude Code hook for later jobs.
test("OWNER_FILES: land of a branch that changes CLAUDE.md, limits.json, .claude/settings.json or a nested CLAUDE.local.md beside other work exits 1, names that file and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const changes = [
		["CLAUDE.md", "# rules a job wrote\n"],
		[".agents/limen/limits.json", '{ "toolCalls": 100000 }\n'],
		[".claude/settings.json", '{ "hooks": {} }\n'],
		["src/CLAUDE.local.md", "# local rules a job wrote\n"],
	] as const;
	const seen: unknown[] = [];
	for (const [index, [path, text]] of changes.entries()) {
		const id = await branchJob(p, `2026-11-25-owner-0a0b0c0${index}`, (worktree) =>
			writeFiles(worktree, { [path]: text, "src/work.ts": "export const work = 1;\n" }),
		);
		await landable(p, id);
		const { run, before, after } = refusedLand(p, [id]);
		const words = outputText(run);
		seen.push([
			path,
			run.status,
			ownerFilesOutcome(run),
			isDeepStrictEqual(after, before),
			words.includes(`: ${path};`),
			words.includes("src/work.ts"),
		]);
	}
	assert.deepEqual(
		seen,
		changes.map(([path]) => [path, 1, OWNER_FILES, true, true, false]),
	);
});

// `mergePaths` reads the merge with --no-renames, so a rename lists the owner file it takes away.
test("OWNER_FILES: land of a branch that renames spec/vision.md away exits 1, names spec/vision.md and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = await branchJob(p, "2026-11-25-owner-0a0b0c10", async (worktree) => {
		git(worktree, "mv", "spec/vision.md", "spec/vision-old.md");
	});
	const { run, before, after } = refusedLand(p, [id]);
	const request = ownerRequest({
		need: "the change of spec/vision.md landed through the owner channel's land-owner",
		without: `${jobRecord(p, id)?.branch} stays unlanded until it changes none of them`,
		question: "Do you land the change of spec/vision.md through the owner channel?",
	});
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(": spec/vision.md;")],
		[1, { class: "refused", code: "OWNER_FILES", next: request }, before, true],
		run.stderr,
	);
});

// R-054, Decision 2 (z. 6): a branch that rewrote .agents/limen/ gives a bounded message.
test("OWNER_FILES: the refusal of a branch that changes 25 owner files names the first 20 and counts the other 5", async (t) => {
	const p = await fresh(t);
	const files = Object.fromEntries(
		Array.from({ length: 25 }, (_, n) => [`.agents/limen/cut-${String(n).padStart(2, "0")}.json`, "{}\n"]),
	);
	const id = await branchJob(p, "2026-11-25-owner-0a0b0c20", (worktree) => writeFiles(worktree, files));
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			ownerFilesOutcome(run),
			after,
			text.includes("changes 25 owner files"),
			text.includes(".agents/limen/cut-19.json and 5 more;"),
			text.includes("cut-20"),
		],
		[1, OWNER_FILES, before, true, true, false],
		run.stderr,
	);
});

// R-054 review round 1, F1 (z. 16): the refusal joined the paths the job chose as they were, so a path that holds a
// newline added a line of the job's own to what the coordinator reads.
test("OWNER_FILES: the refusal names an owner path that holds a newline escaped, on the refusal's own line", async (t) => {
	const p = await fresh(t);
	const id = await branchJob(p, "2026-11-25-owner-0a0b0c40", (worktree) =>
		writeFiles(worktree, { ".agents/limen/x\ninjected line.json": "{}\n" }),
	);
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[
			run.status,
			ownerFilesOutcome(run),
			after,
			lines.some((line) => line.startsWith("land refused:") && line.includes(".agents/limen/x\\ninjected line.json;")),
			lines.some((line) => line.startsWith("injected line")),
		],
		[1, OWNER_FILES, before, true, false],
		run.stderr,
	);
});

// R-134 Decision 14: the seat sweep's hold moved the held commit off main, so the land of a branch that started after
// it would bring it back onto main.
test("HELD_COMMIT: land of a branch that reaches a commit a held branch names and main does not exits 1, names limen abandon and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const copy = git(p.root, "rev-parse", "HEAD");
	await writeFile(join(p.root, "hand.txt"), "by hand\n");
	git(p.root, "add", "hand.txt");
	git(p.root, "commit", "-q", "-m", "an uncovered commit");
	const held = git(p.root, "rev-parse", "HEAD");
	const id = await branchJob(p, "2026-11-25-later-0a0b0c50", (worktree) =>
		writeFiles(worktree, { "src/work.ts": "export const work = 1;\n" }),
	);
	git(p.root, "branch", `limen/held/${held.slice(0, 12)}`, held);
	git(p.root, "reset", "-q", "--hard", copy);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), after, outputText(run).includes(`limen/held/${held.slice(0, 12)}`)],
		[1, { class: "refused", code: "HELD_COMMIT", next: `limen abandon ${id}` }, before, true],
		run.stderr,
	);
});

/** How many reviewers the tests wrote by hand, so each starts after every record before it. */
let reviewers = 0;

/**
 * Writes the done reviewer `id` of the branch of the job `job` at the commit `candidate`, with `review`, as its end
 * writes one, started after every record before it, so it is the newest review on the branch.
 */
async function handReviewer(p: TestProject, id: string, job: string, candidate: string, review: Review): Promise<void> {
	reviewers += 1;
	const startedAt = new Date(Date.now() + reviewers * 60_000).toISOString();
	const branch = jobRecord(p, job)?.branch ?? "";
	const fields = { state: "done", role: "reviewer", label: "hand review", branch, base: candidate, candidate } as const;
	await writeRecord(jobDir(p, id), { ...fields, startedAt, review });
}

/** A review whose line 1 named `verdict` at `candidate`, which answered each of `met` met. */
function handReview(verdict: "PASS" | "FAIL", candidate: string, met: readonly string[] = ["AC-tests"]): Review {
	const answers = met.map((id) => ({ id, answer: "met" as const, evidence: "read in the diff" }));
	const findings =
		verdict === "FAIL"
			? [{ weight: "blocking", certainty: "proven", text: "the work breaks main", evidence: "src/work.ts:1" } as const]
			: [];
	return { verdict, sha: candidate.slice(0, 12), reason: null, answers, findings };
}

/** Commits `files` on the branch of the hand job `id`, in a worktree removed after the commit; returns the new tip. */
async function commitOnBranch(p: TestProject, id: string, files: Readonly<Record<string, string>>): Promise<string> {
	const worktree = join(p.parent, `again-${id}`);
	git(p.root, "worktree", "add", "-q", worktree, jobRecord(p, id)?.branch ?? "");
	await writeFiles(worktree, files);
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", `more work of ${id}`);
	const tip = git(worktree, "rev-parse", "HEAD");
	git(p.root, "worktree", "remove", "--force", worktree);
	return tip;
}

/** The hand job `id` whose branch changes `src/work.ts`, outside spec/; its branch's tip. */
async function codeJob(p: TestProject, id: string): Promise<string> {
	await branchJob(p, id, (worktree) => writeFiles(worktree, { "src/work.ts": "export const work = 1;\n" }));
	return git(p.root, "rev-parse", `limen/${id}`);
}

/**
 * The review of `tip` that a refusal of land's conditions names: the spawn of a reviewer of the landed job's ticket
 * `code` by its number, pinned to the tip (R-181); null for a job of no ticket, as the hand jobs here are, since only a
 * ticket's number names a reviewer's spawn.
 */
const reviewOfTip = (tip: string, code?: string) =>
	code === undefined ? null : `limen spawn reviewer ${code} --head ${tip}`;

/**
 * Makes the hand job `id` a job of the project's ticket F001 with no criteria but Limen's run at `tip`, which passed,
 * as a worker's record holds them, so land reads its review conditions and names the review of its ticket (R-181).
 */
async function toTicketJob(p: TestProject, id: string, tip: string): Promise<void> {
	const passed = handRun(tip, "passed", [handResult("AC-gate", "true", 0, "")]);
	await editRecord(jobDir(p, id), () => ({ ticket: TICKET, criteria: [], criteriaRuns: [passed] }));
}

// A-013 V2, G4: before R-071 land merged a change outside spec/ that no review had read.
test("NO_REVIEW: land of a change outside spec/ with no review exits 1 before its merge, names the review of the tip in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-unreviewed-0a0b0c70";
	const tip = await codeJob(p, id);
	await toTicketJob(p, id, tip);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "NO_REVIEW", next: reviewOfTip(tip, "F001") },
			`land refused: no review of limen/${id} is recorded, and its change touches src/work.ts outside spec/, so it lands only on a PASS at the commit it merges, ${tip.slice(0, 12)}; review that commit\n`,
			before,
		],
		run.stderr,
	);
});

// R-071 review round 1 (1), R-054 Decision 5 (z. 16): the refusal named the path the job chose as it was, so a path
// that holds a newline added a line of the job's own to what the coordinator reads. The hand job names no ticket, so
// no reviewer's spawn stands in next (R-181).
test("NO_REVIEW: the refusal names a path outside spec/ that holds a newline escaped, on the refusal's one line", async (t) => {
	const p = await fresh(t);
	const id = await branchJob(p, "2026-11-25-unreviewed-0a0b0c7c", (worktree) =>
		writeFiles(worktree, { "src/x\ninjected line.ts": "export const x = 1;\n" }),
	);
	const tip = git(p.root, "rev-parse", `limen/${id}`);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "NO_REVIEW", next: reviewOfTip(tip) },
			`land refused: no review of limen/${id} is recorded, and its change touches src/x\\ninjected line.ts outside spec/, so it lands only on a PASS at the commit it merges, ${tip.slice(0, 12)}; review that commit\n`,
			before,
		],
		run.stderr,
	);
});

// A-013 Decision, D-243 (2): the newest review's verdict counts, so no land overrides a FAIL with an older PASS; a
// review of no ticket is filed nowhere, so its findings are read with limen show.
test("REVIEW_FAILED: land whose newest review failed the tip that an older one passed exits 1, names the failed review's result in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-failed-0a0b0c71";
	const tip = await codeJob(p, id);
	await handReviewer(p, "2026-11-25-review-0a0b0c72", id, tip, handReview("PASS", tip));
	const failed = "2026-11-25-review-0a0b0c73";
	await handReviewer(p, failed, id, tip, handReview("FAIL", tip));
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "REVIEW_FAILED", next: `limen show ${failed} --result` },
			`land refused: the newest review of limen/${id}, job ${failed}, is a FAIL at ${tip.slice(0, 12)}, and no land overrides a FAIL; read its blocking findings with limen show ${failed} --result, fix them in a continuation of job ${id}, then review the new tip\n`,
			before,
		],
		run.stderr,
	);
});

// A-013 V1: a reply Limen could not read is no verdict, and no verdict lets no land pass.
test("NO_VERDICT: land whose newest review ended with no verdict exits 1, names its reason and the review of the tip, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-noverdict-0a0b0c74";
	const tip = await codeJob(p, id);
	await toTicketJob(p, id, tip);
	const reviewer = "2026-11-25-review-0a0b0c75";
	const reason = "line 1 is not PASS <sha> or FAIL <sha>";
	await handReviewer(p, reviewer, id, tip, { verdict: null, sha: null, reason, answers: [], findings: [] });
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "NO_VERDICT", next: reviewOfTip(tip, "F001") },
			`land refused: the newest review of limen/${id}, job ${reviewer}, ended done with no verdict: ${reason}; a review with no verdict lets no land pass, so review the commit it merges, ${tip.slice(0, 12)}\n`,
			before,
		],
		run.stderr,
	);
});

// A-013 V3: before R-071 a commit after the PASS landed with the PASS of its parent commit.
test("REVIEW_NOT_AT_TIP: land of a branch with a commit outside spec/ after its PASS exits 1, names the review of the tip in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-moved-0a0b0c76";
	const passed = await codeJob(p, id);
	const reviewer = "2026-11-25-review-0a0b0c77";
	await handReviewer(p, reviewer, id, passed, handReview("PASS", passed));
	const tip = await commitOnBranch(p, id, { "src/more.ts": "export const more = 1;\n" });
	await toTicketJob(p, id, tip);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "REVIEW_NOT_AT_TIP", next: reviewOfTip(tip, "F001") },
			`land refused: the newest review of limen/${id}, job ${reviewer}, is a PASS at ${passed.slice(0, 12)}, and this land merges ${tip.slice(0, 12)}, whose change from the PASS's commit touches src/more.ts outside spec/; a new commit needs a new review, so review ${tip.slice(0, 12)}\n`,
			before,
		],
		run.stderr,
	);
});

/** A run at `tip` with `outcome` and `results`, as Limen's runner ends one. */
function handRun(tip: string, outcome: CriteriaRun["outcome"], results: CriteriaRun["results"]): CriteriaRun {
	const at = "2026-11-25T10:00:00.000Z";
	const runner = { unit: "limen-run-0a0b0c78.scope", starts: 1, at };
	return { tip, startedAt: at, endedAt: at, outcome, reason: null, results, runner };
}

/** A result of the ID `id` with `command`, its exit code `exit` and the output tail `tail`. */
const handResult = (id: string, command: string, exit: number, tail: string) =>
	({ id, command, exit, signal: null, timedOut: false, ms: 5, tail, cut: { lines: 0, bytes: 0 } }) as const;

// A-031 (7), (8): before R-071 land merged a tip whose run of the ticket's checks failed; the refusal names the failed
// ID, its command, its exit code and its output tail, and the continuation that makes it pass.
test("RUN_NOT_PASSED: land of a job of a ticket whose run at the tip failed exits 1, names the failed ID with its tail and the job's continuation, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-redrun-0a0b0c79";
	const tip = await codeJob(p, id);
	const results = [handResult("AC-gate", "npm run check", 1, "12 tests\n1 failed: the importer")];
	await editRecord(jobDir(p, id), () => ({ ticket: TICKET, criteriaRuns: [handRun(tip, "failed", results)] }));
	const { run, before, after } = refusedLand(p, [id]);
	const short = tip.slice(0, 12);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{
				class: "refused",
				code: "RUN_NOT_PASSED",
				next: `limen continue ${id} 'The criteria run at ${short} failed: AC-gate exit 1. Make each pass, then commit.'`,
			},
			[
				`land refused: Limen's run of the criteria of job ${id} at ${short}, the commit this land merges, failed, and land merges only a tip whose run passed; continue the job to make each failed ID pass, and its done end runs them again:`,
				`Criteria at ${short}: failed (0 of 1 passed; failed AC-gate)`,
				"AC-gate `npm run check`: exit 1",
				"  12 tests",
				"  1 failed: the importer",
				"",
			].join("\n"),
			before,
		],
		run.stderr,
	);
});

// A-025, R-188: a criteria run runs no gate command that sets PATH, so the job's run is not run and no land merges it.
test("RUN_NOT_PASSED: land of a job whose run recorded AC-gate not run for a gate command that sets PATH exits 1, names the reason, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, { gateCommand: "PATH=/usr/bin:/bin true" });
	git(p.root, "commit", "-qam", "a gate command that sets PATH");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = done(p);
	const tip = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
	const { run, before, after } = refusedLand(p, [id]);
	const short = tip.slice(0, 12);
	const reason = `the command sets PATH; ${ROOT_TOOLS}`;
	// R-085 Change 5 (R-188 open point 3): a continue runs the same gate command again, so the step is the owner's.
	const step = `the owner changes gateCommand in ${LIMITS} so that it sets no PATH and names no home, ${CHANNEL}`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next: GATE_REFUSED_REQUEST },
			[
				`${notRunHead(id, short)}; ${step}; ${OWN_RERUN(id)}:`,
				`Criteria at ${short}: not run: AC-gate not run: ${reason}`,
				"",
			].join("\n"),
			before,
		],
		run.stderr,
	);
});

/** The words that end the reason of a command a criteria run refuses (A-025, R-188). */
const ROOT_TOOLS = "a criteria run runs only root's tools, on the declared PATH of root's folders";
/** The project's limits file, an owner file, and the owner channel's step that changes it. */
const LIMITS = ".agents/limen/limits.json";
const CHANNEL = "through the owner channel's land-owner";
/** The head of land's refusal of the run at `short` of the job `id` that is not run, up to the step it names. */
const notRunHead = (id: string, short: string) =>
	`land refused: Limen's run of the criteria of job ${id} at ${short}, the commit this land merges, is not run, ` +
	"and land merges only a tip whose run passed";
/** What follows the step: the continuation that ends the job done again, once the copy holds the step. */
const OWN_RERUN = (id: string) =>
	`once the published copy holds it, limen continue ${id} "instruction" ends the job done at its tip, ` +
	"which Limen then runs";
/** The owner's request of a gate command that sets no PATH and names no home (R-085 Change 5). */
const GATE_REFUSED_REQUEST = ownerRequest({
	need: `a gateCommand in ${LIMITS} that sets no PATH and names no home`,
	without: "no land of this project merges, since every criteria run records AC-gate not run",
	question: "Do you change gateCommand so that it sets no PATH and names no home?",
});

// R-085 Change 5 (R-188 open point 3): a continue runs the ticket's Check again as it stands, so the step a Check the
// run refused gives is its change in the ticket, committed, which a continuation then reads from the published copy.
test("RUN_NOT_PASSED: a run whose Check names the home refuses land with the ticket's commit in next", async (t) => {
	const p = await fresh(t);
	const text = await readFile(join(p.root, TICKET), "utf8");
	await writeFile(join(p.root, TICKET), `${text}- AC-2 Check: \`test -d "$HOME"\`\n`);
	git(p.root, "commit", "-qam", "a Check that names the home");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = done(p);
	const short = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "").slice(0, 12);
	const { run, before, after } = refusedLand(p, [id]);
	const reason = `the command names the account's home ($HOME); ${ROOT_TOOLS}`;
	const step =
		"change the Check of AC-2 in ticket F001 so that it sets no PATH and names no home, and commit the ticket with " +
		"limen ticket commit F001";
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next: "limen ticket commit F001" },
			`${notRunHead(id, short)}; ${step}; ${OWN_RERUN(id)}:\nCriteria at ${short}: not run: AC-2 not run: ${reason}\n`,
			before,
		],
		run.stderr,
	);
});

// R-085 Change 5: a project whose limits file sets no gateCommand leaves every run's gate not run, which no continue
// mends, so the step is the owner's setting through the owner channel, with the ready request for it.
test("RUN_NOT_PASSED: a run whose gate had no command refuses land with the owner's request in next", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, { gateCommand: undefined });
	git(p.root, "commit", "-qam", "a limits file with no gate command");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = done(p);
	const short = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "").slice(0, 12);
	const { run, before, after } = refusedLand(p, [id]);
	const step = `the owner sets gateCommand, a shell command that is not empty, in ${LIMITS} ${CHANNEL}`;
	const next = ownerRequest({
		need: `gateCommand, a shell command that is not empty, set in ${LIMITS}`,
		without: "no land of this project merges, since every criteria run records AC-gate not run",
		question: "Which command is this project's gate (gateCommand)?",
	});
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0], after],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next },
			`${notRunHead(id, short)}; ${step}; ${OWN_RERUN(id)}:`,
			before,
		],
		run.stderr,
	);
});

// D-243 (4), A-031 (4): a PASS whose answers leave a Judgment of the landed job's criteria without met, as a review of
// other criteria gives, is no PASS of that Judgment.
test("JUDGMENT_NOT_MET: land whose PASS answers no met for a Judgment of the job's criteria exits 1, names it and the review of the tip, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-judged-0a0b0c7a";
	const tip = await codeJob(p, id);
	const criteria = [
		{ id: "AC-1", kind: "judgment", text: "The work reads one file." },
		{ id: "AC-2", kind: "judgment", text: "A bad row stops the work." },
	] as const satisfies JobRecord["criteria"];
	const passed = handRun(tip, "passed", [handResult("AC-gate", "true", 0, "")]);
	await editRecord(jobDir(p, id), () => ({ ticket: TICKET, criteria, criteriaRuns: [passed] }));
	const reviewer = "2026-11-25-review-0a0b0c7b";
	await handReviewer(p, reviewer, id, tip, handReview("PASS", tip, ["AC-1", "AC-tests"]));
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "JUDGMENT_NOT_MET", next: reviewOfTip(tip, "F001") },
			`land refused: the PASS of job ${reviewer} at ${tip.slice(0, 12)} answers no met for AC-2 of the criteria of job ${id}, and a land needs every Judgment met; review the commit it merges, ${tip.slice(0, 12)}\n`,
			before,
		],
		run.stderr,
	);
});

// D-181 (5), gate 2 §2: land refuses a job branch that touches spec/build.md, which only Limen's commands write (T-23).
// The board is no owner file, so the refusal asks the owner nothing: the job undoes its change in a continuation. Before
// R-165 such a branch merged.
test("BRANCH_CHANGES_BOARD: land of a branch that changes spec/build.md beside docs/ exits 1, names the job's continuation in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const board = `${await readFile(join(p.root, "spec/build.md"), "utf8")}\nA line the job added.\n`;
	const id = await branchJob(p, "2026-11-25-board-0a0b0c30", (worktree) =>
		writeFiles(worktree, { "spec/build.md": board, "docs/guide.md": "# Guide\n" }),
	);
	await landable(p, id);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{
				class: "refused",
				code: "BRANCH_CHANGES_BOARD",
				next: `limen continue ${id} 'Restore spec/build.md as it was at your base'`,
			},
			"the job's branch changes spec/build.md, which only Limen's commands write\n",
			before,
		],
		run.stderr,
	);
});

// docs/ is no owner file and the board is the one main generates, so nothing refuses this branch.
test("land of a branch that changes only docs/, which is no owner file, merges it", async (t) => {
	const p = await fresh(t);
	const id = await branchJob(p, "2026-11-25-docs-0a0b0c31", (worktree) =>
		writeFiles(worktree, { "docs/guide.md": "# Guide\n" }),
	);
	await landable(p, id);
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, git(p.root, "show", "HEAD:docs/guide.md"), jobRecord(p, id)?.landed?.sha],
		[0, null, "# Guide", git(p.root, "rev-parse", "HEAD")],
		run.stderr,
	);
});

/** The words of the board check's refusal for the board of main at `head`, its HEAD (A-072). */
const boardDiffers = (head: string) =>
	`spec/build.md differs from the board generated from spec/features/ at ${head.slice(0, 12)}`;

// A-072, R-165 Decision (3): land checks the board of main's HEAD in its validate, so a board that differs from the one
// main's ticket folders generate refuses before the merge and writes nothing (T-38), with limen spec fix in next.
test("BOARD_DIFFERS: land while main holds a board changed by hand exits 1 before its merge, names limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	await landable(p, id);
	await writeFile(
		join(p.root, "spec/build.md"),
		`${await readFile(join(p.root, "spec/build.md"), "utf8")}\nBy hand.\n`,
	);
	git(p.root, "commit", "-qam", "the board by hand");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "BOARD_DIFFERS", next: "limen spec fix" },
			`${boardDiffers(git(p.root, "rev-parse", "HEAD"))}\n`,
			before,
		],
		run.stderr,
	);
});

test("BOARD_DIFFERS: land while main's board misses a ticket committed without it exits 1 before its merge, names limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = done(p);
	await landable(p, id);
	await writeFiles(p.root, {
		"spec/features/planned/F003-later/ticket.md": "---\nopened: 2026-12-06\n---\n\n# F003 · Later\n",
	});
	git(p.root, "add", "-A", "spec");
	git(p.root, "commit", "-qm", "F003: a planned ticket without its board");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "BOARD_DIFFERS", next: "limen spec fix" },
			`${boardDiffers(git(p.root, "rev-parse", "HEAD"))}\n`,
			before,
		],
		run.stderr,
	);
});

/**
 * A done job, landable, whose branch and main each change `README.md` and add `notes.txt` with other words, so that
 * their merge conflicts in both.
 */
async function conflictingJob(p: TestProject): Promise<string> {
	const id = done(p, "say nothing to commit");
	await amend(p, id, { "README.md": "the job's readme\n", "notes.txt": "the job's notes\n" });
	await writeFiles(p.root, { "README.md": "main's readme\n", "notes.txt": "main's notes\n" });
	git(p.root, "add", "README.md", "notes.txt");
	git(p.root, "commit", "-q", "-m", "main edits the readme and adds notes");
	await landable(p, id);
	return id;
}

/**
 * The land of the conflicting job `id` (`conflictingJob`) and what it must leave as it was: its exit code and outcome,
 * whether its text names both conflicted paths, the snapshot, the index's entries, no `MERGE_HEAD`, and no marker.
 */
function conflictedLand(p: TestProject, id: string): { readonly found: unknown; readonly expected: unknown } {
	const index = git(p.root, "ls-files", "--stage");
	const { run, before, after } = refusedLand(p, [id]);
	return {
		found: [
			run.status,
			readOutcome(run),
			outputText(run).includes("conflicts in README.md, notes.txt"),
			after,
			git(p.root, "ls-files", "--stage"),
			existsSync(join(p.root, ".git", "MERGE_HEAD")),
			jobRecord(p, id)?.landed,
		],
		expected: [
			4,
			{ class: "environment", code: "MERGE_FAILED", next: `limen land ${id}` },
			true,
			before,
			index,
			false,
			undefined,
		],
	};
}

// T-38 (1), (3), R-187 Change 3: a merge that conflicts is land's failure after its checks, which no check decides, so
// it is the environment's; before R-187 git merge stopped in the checkout and left it there half merged.
test("MERGE_FAILED: a land that conflicts exits 4 with the land in next, names each conflicted path, and leaves HEAD, the index and the checkout as they were, with no MERGE_HEAD", async (t) => {
	const p = await fresh(t);
	const id = await conflictingJob(p);
	const { found, expected } = conflictedLand(p, id);
	assert.deepEqual(found, expected);
});

// Before R-187 land aborted git merge's stop only beside another session's files, whose next commit would take it.
test("MERGE_FAILED: a land that conflicts beside an uncommitted file exits 4, names each conflicted path, keeps the file, and leaves HEAD, the index and the checkout as they were", async (t) => {
	const p = await fresh(t);
	const id = await conflictingJob(p);
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	const { found, expected } = conflictedLand(p, id);
	assert.deepEqual([found, await readFile(join(p.root, "draft.txt"), "utf8")], [expected, "another session drafts\n"]);
});

test("limen land: a done job fast-forwards with no question, a landed branch is deleted, and a merge lands beside an uncommitted file and closes its ticket", async (t) => {
	const p = await fresh(t);
	// A worker spawn refuses while a finished job holds unlanded work (A-001), so both start before either commits.
	const a = spawnJob(p, "block\ncommit");
	const b = spawnJob(p, `block\ncommit\nTicket: ${TICKET}`);
	for (const id of [a, b]) {
		await release(jobDir(p, id), t.signal);
	}
	assert.deepEqual([waitJob(p, a), waitJob(p, b)], ["done", "done"]);
	const [branchA, branchB] = [jobRecord(p, a)?.branch ?? "", jobRecord(p, b)?.branch ?? ""];
	const tipA = git(p.root, "rev-parse", branchA);
	await landable(p, a);
	// Both jobs are the project ticket's (R-181), so the first land keeps it open and only fast-forwards, and the second
	// closes it.
	assert.equal(limen(p, ["land", a, "--keep-open"]).status, 0);
	assert.equal(git(p.root, "rev-parse", "main"), tipA);
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	const status = git(p.root, "status", "--porcelain");
	const tipB = git(p.root, "rev-parse", branchB);
	await landable(p, b);
	const run = limen(p, ["land", b]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			git(p.root, "branch", "--list", branchA, branchB),
			git(p.root, "log", "-1", "--format=%P", "main^").split(" "),
			git(p.root, "status", "--porcelain"),
		],
		["", [tipA, tipB], status],
	);
	const board = git(p.root, "show", "main:spec/build.md");
	const proven = String.raw`\n## Proven\n\n[^\n]*\n\n- The demo project has one ticket \(F001\) · \d{4}-\d\d-\d\d\n`;
	assert.match(board, new RegExp(String.raw`\n## Now\n\n- none\n[\s\S]*${proven}`));
});

/** A planned ticket's text numbered `code` that passes the strict check of a changed ticket. */
// A-045, R-166 Change 2: main's planned ticket with the number moves, so the job's keeps its number; before R-166 the
// check read only the branch's tree, which lacks a ticket main added after the job's base.
test("TICKET_CHECK_FAILED: land of a branch that adds a ticket whose number a planned ticket main added since holds names limen ticket renumber of main's ticket to the next free number", async (t) => {
	const p = await fresh(t);
	const added = "spec/features/planned/F002-job-ticket/ticket.md";
	const id = await branchJob(p, "2026-11-25-dup-0a0b0c31", (worktree) =>
		writeFiles(worktree, { [added]: plannedText("F002", "A job files its own ticket") }),
	);
	const mains = "spec/features/planned/F002-main-ticket/ticket.md";
	await writeFiles(p.root, { [mains]: plannedText("F002", "Main plans its own ticket") });
	await commitWithBoard(p.root, "F002: main plans a ticket");
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "TICKET_CHECK_FAILED", before], run.stderr);
	assert.ok(
		outputText(run).includes(
			`\nerror ${added}:1: F002 is also used by ${mains}; fix: limen ticket renumber F002 F003\n`,
		),
		outputText(run),
	);
});

// R-166 Change 2: a ticket main holds outside planned/ keeps its number, so the job moves its own on its branch.
test("TICKET_CHECK_FAILED: land of a branch that adds a ticket whose number main's active ticket holds names the job's continuation that moves its ticket to the next free number", async (t) => {
	const p = await fresh(t);
	const added = "spec/features/planned/F001-job-ticket/ticket.md";
	const id = await branchJob(p, "2026-11-25-dup-0a0b0c32", (worktree) =>
		writeFiles(worktree, { [added]: plannedText("F001", "A job files its own ticket") }),
	);
	const { run, before, after } = refusedLand(p, [id]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "TICKET_CHECK_FAILED", before], run.stderr);
	assert.ok(
		outputText(run).includes(
			`\nerror ${added}:1: F001 is also used by ${TICKET}; fix: limen continue ${id} "Move F001 to F002: its folder name and its title line"\n`,
		),
		outputText(run),
	);
});

// R-166 Decision (8): the merge's tickets are main's, so once main renumbered its planned ticket, which the branch's
// tree still holds from its base, the job's added ticket keeps its number and the check passes.
test("limen ticket check of a branch that adds a ticket whose number main's planned ticket held at its base passes once main renumbered that ticket", async (t) => {
	const p = await fresh(t);
	const mains = "spec/features/planned/F002-main-ticket/ticket.md";
	await writeFiles(p.root, { [mains]: plannedText("F002", "Main plans its own ticket") });
	await commitWithBoard(p.root, "F002: main plans a ticket");
	const id = await branchJob(p, "2026-11-25-dup-0a0b0c33", (worktree) =>
		writeFiles(worktree, { "spec/features/planned/F002-job-ticket/ticket.md": plannedText("F002", "A job's ticket") }),
	);
	const branch = `limen/${id}`;
	const collided = limen(p, ["ticket", "check", branch]);
	const renumbered = limen(p, ["ticket", "renumber", "F002", "F003"]);
	const checked = limen(p, ["ticket", "check", branch]);
	assert.deepEqual(
		[
			collided.status,
			outputText(collided).includes(`fix: limen ticket renumber F002 F003`),
			renumbered.status,
			checked.status,
		],
		[1, true, 0, 0],
		collided.stderr + renumbered.stderr + checked.stderr,
	);
});

// R-166 review round 1, finding 4: each collision of one branch takes its own free number.
test("TICKET_CHECK_FAILED: land of a branch that adds two tickets whose number main's active ticket holds names a different free number for each", async (t) => {
	const p = await fresh(t);
	const first = "spec/features/planned/F001-first-job-ticket/ticket.md";
	const second = "spec/features/planned/F001-second-job-ticket/ticket.md";
	const id = await branchJob(p, "2026-11-25-dup-0a0b0c34", (worktree) =>
		writeFiles(worktree, {
			[first]: plannedText("F001", "A job files its first ticket"),
			[second]: plannedText("F001", "A job files its second ticket"),
		}),
	);
	const { run } = refusedLand(p, [id]);
	const moves = outputText(run)
		.split("\n")
		.filter((line) => line.startsWith("error ") && line.includes("is also used by"))
		.map((line) => / "Move F001 to (F\d+):/.exec(line)?.[1]);
	assert.deepEqual([run.status, moves], [1, ["F002", "F003"]], outputText(run));
});
