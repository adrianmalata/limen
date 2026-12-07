// `limen land`'s refusals before its merge, each a code of its own that leaves the project's snapshot as it was
// (T-38 (1), (4), R-103), the test-line cap of the published copy's limits file among them (R-137, T-11); a merge git
// stops, which is git's failure; and the lands that pass by fast-forward, by merge beside another session's uncommitted
// file, and of a branch that changes files that are no owner files.
import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { ownerRequest } from "../../src/owner/request.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	commitWithBoard,
	git,
	jobDir,
	jobRecord,
	landable,
	limen,
	type Plant,
	plant,
	type Run,
	type RunOptions,
	release,
	republish,
	spawnJob,
	TICKET,
	waitJob,
	writeLimits,
	writeRecord,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** A done job of the plant that ran `task`. */
function done(p: Plant, task = "commit", flags: readonly string[] = []): string {
	const id = spawnJob(p, task, flags);
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** Commits `files` on the branch of the done job `id`, in its worktree, which its unlanded commit keeps (A-001). */
async function amend(p: Plant, id: string, files: Readonly<Record<string, string>>): Promise<void> {
	const worktree = jobRecord(p, id)?.worktree ?? "";
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(worktree, path)), { recursive: true });
		await writeFile(join(worktree, path), text);
	}
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "candidate");
}

/** Lands with `args` and returns the run with the snapshots before and after it. */
function refusedLand(p: Plant, args: readonly string[], options: RunOptions = {}) {
	const before = snapshot(p.root);
	const run = limen(p, ["land", ...args], options);
	return { run, before, after: snapshot(p.root) };
}

/** A done job's record written by hand with `fields`, whose branch and base are the plant's main. */
async function handJob(p: Plant, id: string, fields: Parameters<typeof writeRecord>[1]): Promise<string> {
	const head = git(p.root, "rev-parse", "HEAD");
	await writeRecord(jobDir(p, id), { state: "done", label: "hand", branch: "limen/hand", base: head, ...fields });
	return id;
}

const HAND = "2026-11-25-hand-1a2b3c4d";

/**
 * A done job's record written by hand, as `handJob` writes it, whose branch `limen/<id>` holds one commit on the
 * plant's main: `change` runs in a worktree of the branch, which is removed after the commit, so the checkout, the
 * worktree list and the job's record are all a snapshot holds of it.
 */
async function branchJob(p: Plant, id: string, change: (worktree: string) => Promise<void>): Promise<string> {
	const branch = `limen/${id}`;
	const worktree = join(p.parent, `branch-${id}`);
	git(p.root, "worktree", "add", "-q", "-b", branch, worktree, "HEAD");
	await change(worktree);
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", `the work of ${id}`);
	git(p.root, "worktree", "remove", "--force", worktree);
	return handJob(p, id, { branch });
}

/** Writes `files` into the worktree `worktree`, each with the folders it lies in. */
async function writeFiles(worktree: string, files: Readonly<Record<string, string>>): Promise<void> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(worktree, path)), { recursive: true });
		await writeFile(join(worktree, path), text);
	}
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

// A-012: a member of a group lands nothing; the lead owns the land (before R-103 an untyped refusal).
test("LAND_IN_GROUP: land from a group member exits 1 before it resolves the job and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const { run, before, after } = refusedLand(p, ["2026-11-25-none-1a2b3c4d"], { env: { LIMEN_GROUP_ID: "g1" } });
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "LAND_IN_GROUP", next: null }, before],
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
	const { run, before, after } = refusedLand(p, [id, "--onto", "other", "--yes"]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "TARGET_NOT_CHECKED_OUT", next: `limen land ${id} --onto other --yes` }, before],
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

// A-070: before R-065 such a land merged, printed "land: no active ticket for F002; nothing closed" and exited 0.
test("TICKET_NOT_ACTIVE: land of a job whose ticket is in planned/ exits 1 before its merge, names the ticket and its folder, has limen ticket start in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const planned = "spec/features/planned/F002-next/ticket.md";
	await mkdir(join(p.root, dirname(planned)), { recursive: true });
	await writeFile(join(p.root, planned), "---\nopened: 2026-12-01\n---\n\n# F002 · Next\n");
	await commitWithBoard(p.root, "F002: a planned ticket");
	const id = done(p, "F002 next work\ncommit");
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
	const id = done(p, "F001 demo work\ncommit");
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
	const { run, before, after } = refusedLand(p, [id, "--keep-open", "--note", "More slices remain."]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "NOTE_WITHOUT_CLOSE", next: `limen land ${id} --keep-open` }, before],
		run.stderr,
	);
});

// The ticket fails on a place id the map lacks, which land checks only with the picture module on (A-048). The fix line
// names the job's continuation, the job's own way to change its branch, since R-165 cut the keeper it named before.
test("TICKET_CHECK_FAILED: land of a branch whose ticket fails the strict check exits 1 with the job's continuation and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = done(p);
	// The job files a ticket that touches no known place.
	const ticket = TICKET.replace("F001-demo", "F002-bad");
	const text = (await readFile(join(p.root, TICKET), "utf8")).replace("demo.place", "nope").replaceAll("F001", "F002");
	await amend(p, id, { [ticket]: text });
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

/**
 * Commits 8 lines under `checks/` and 20 under `test/` on the plant's main, so a cap of 5 on `checks` lies below the
 * lines it counts, and the lines of `test/` lie outside its path.
 */
async function overTheCap(p: Plant): Promise<void> {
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
// later role reads or planted a Claude Code hook for later jobs.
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

// D-181 (5), gate 2 §2: land refuses a job branch that touches spec/build.md, which only Limen's commands write (T-23).
// The board is no owner file, so the refusal asks the owner nothing: the job undoes its change in a continuation. Before
// R-165 such a branch merged.
test("BRANCH_CHANGES_BOARD: land of a branch that changes spec/build.md beside docs/ exits 1, names the job's continuation in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const board = `${await readFile(join(p.root, "spec/build.md"), "utf8")}\nA line the job added.\n`;
	const id = await branchJob(p, "2026-11-25-board-0a0b0c30", (worktree) =>
		writeFiles(worktree, { "spec/build.md": board, "docs/guide.md": "# Guide\n" }),
	);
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

// T-38 (1), (3): a merge git stops is land's first write, which no check before it decides, so it is git's failure.
test("MERGE_FAILED: a land that conflicts beside an uncommitted file exits 4 with the land in next, aborts the merge and leaves the checkout as it was", async (t) => {
	const p = await fresh(t);
	const id = done(p, "say nothing to commit");
	await amend(p, id, { "README.md": "the job's readme\n" });
	await writeFile(join(p.root, "README.md"), "main's readme\n");
	git(p.root, "commit", "-q", "-am", "main edits the readme");
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	await landable(p, id);
	const [head, status] = [git(p.root, "rev-parse", "HEAD"), git(p.root, "status", "--porcelain")];
	const run = limen(p, ["land", id]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			git(p.root, "rev-parse", "HEAD"),
			git(p.root, "status", "--porcelain"),
			await readFile(join(p.root, "README.md"), "utf8"),
			jobRecord(p, id)?.landed,
		],
		[
			4,
			{ class: "environment", code: "MERGE_FAILED", next: `limen land ${id}` },
			head,
			status,
			"main's readme\n",
			undefined,
		],
		run.stderr,
	);
});

test("limen land: a done job fast-forwards without --yes off a TTY, a landed branch is deleted, and a merge lands beside an uncommitted file and closes its ticket", async (t) => {
	const p = await fresh(t);
	// A worker spawn refuses while a finished job holds unlanded work (A-001), so both start before either commits.
	const a = spawnJob(p, "block\ncommit");
	const b = spawnJob(p, "demo · F001\nblock\ncommit");
	for (const id of [a, b]) {
		await release(jobDir(p, id), t.signal);
	}
	assert.deepEqual([waitJob(p, a), waitJob(p, b)], ["done", "done"]);
	const [branchA, branchB] = [jobRecord(p, a)?.branch ?? "", jobRecord(p, b)?.branch ?? ""];
	const tipA = git(p.root, "rev-parse", branchA);
	await landable(p, a);
	assert.equal(limen(p, ["land", a]).status, 0);
	assert.equal(git(p.root, "rev-parse", "main"), tipA);
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	const status = git(p.root, "status", "--porcelain");
	const tipB = git(p.root, "rev-parse", branchB);
	await landable(p, b);
	const run = limen(p, ["land", b, "--yes"]);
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
	assert.match(
		board,
		/\n## Now\n\n- none\n[\s\S]*\n## Proven\n\n[^\n]*\n\n- The demo plant has one ticket \(F001\) · \d{4}-\d\d-\d\d\n/,
	);
});

/** A planned ticket's text numbered `code` that passes the strict check of a changed ticket. */
const plannedText = (code: string, title: string) =>
	`---\nopened: 2026-12-01\n---\n\n# ${code} · ${title}\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n`;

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
