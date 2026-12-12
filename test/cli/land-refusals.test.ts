// `limen land`'s refusals before its merge, each a code of its own that leaves the project's snapshot as it was
// (T-38 (1), (4), R-103), the conditions its job's records hold of the commit it merges (R-071), the test-line cap
// of the published copy's limits file (R-137, T-11) and a map source at a ticket folder HEAD holds elsewhere or nowhere
// (R-167) among them; a merge that conflicts, which is the environment's
// failure and leaves the checkout as it was (R-187); and the lands that pass by fast-forward, by merge beside another
// session's uncommitted file, and of a branch that changes files that are no owner files.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { CriteriaRun, JobRecord } from "../../src/job/record.ts";
import type { Review } from "../../src/job/verdict.ts";
import { ownerRequest } from "../../src/owner/request.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	commitWithBoard,
	editRecord,
	git,
	jobDir,
	jobRecord,
	landable,
	limen,
	lockReleased,
	type Plant,
	plant,
	type Run,
	type RunOptions,
	release,
	republish,
	SEAM,
	spawnJob,
	TICKET,
	waitJob,
	writeLimits,
	writeRecord,
	writeSeam,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/**
 * A done job of the plant that ran `task`, a worker of the plant's ticket (R-181), once the runner of its criteria
 * released the job's lock, bounded by the test's `signal`, so a snapshot taken after it holds still (`lockReleased`).
 */
async function done(p: Plant, signal: AbortSignal, task = "commit", flags: readonly string[] = []): Promise<string> {
	const id = spawnJob(p, task, flags);
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, signal);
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

/** The file of the run `GROUP` in the plant `p`. */
const groupRunFile = (p: Plant) => join(p.root, ".limen", "groups", GROUP, "run.json");

/**
 * `HAND`, done on a branch of its own, as the job of the final round of the run `GROUP`, two rounds of one team, whose
 * run file holds `fields` over a run whose final round runs: the land of that job, refused by its record.
 */
async function groupLand(p: Plant, fields: Readonly<Record<string, unknown>>) {
	await groupJob(p);
	await writeGroupRun(p, fields);
	return refusedLand(p, [HAND]);
}

/**
 * Writes the run file of `GROUP`, two rounds of one team whose final round runs, with `fields` over it and `member`
 * over its one member, `HAND` as team-1's job of the final round.
 */
async function writeGroupRun(
	p: Plant,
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
async function groupJob(p: Plant): Promise<void> {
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal, "say nothing to commit");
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal, "say nothing to commit");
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
	const id = await done(p, t.signal, `commit\nTicket: ${TICKET}`);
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
	const id = await done(p, t.signal, "F001 demo work\ncommit");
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
	const id = await done(p, t.signal, "F001 demo work\ncommit");
	await landable(p, id);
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
	const id = await done(p, t.signal);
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
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = await done(p, t.signal);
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
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal);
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
async function handReviewer(p: Plant, id: string, job: string, candidate: string, review: Review): Promise<void> {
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
async function commitOnBranch(p: Plant, id: string, files: Readonly<Record<string, string>>): Promise<string> {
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
async function codeJob(p: Plant, id: string): Promise<string> {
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
 * Makes the hand job `id` a job of the plant's ticket F001 with no criteria but Limen's run at `tip`, which passed, as
 * a worker's record holds them, so land reads its review conditions and names the review of its ticket (R-181).
 */
async function ticketJob(p: Plant, id: string, tip: string): Promise<void> {
	const passed = handRun(tip, "passed", [handResult("AC-gate", "true", 0, "")]);
	await editRecord(jobDir(p, id), () => ({ ticket: TICKET, criteria: [], criteriaRuns: [passed] }));
}

// A-013 V2, G4: before R-071 land merged a change outside spec/ that no review had read.
test("NO_REVIEW: land of a change outside spec/ with no review exits 1 before its merge, names the review of the tip in next, and leaves the snapshot identical", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-25-unreviewed-0a0b0c70";
	const tip = await codeJob(p, id);
	await ticketJob(p, id, tip);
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
	await ticketJob(p, id, tip);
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
	await ticketJob(p, id, tip);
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
	const id = await done(p, t.signal);
	const tip = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
	const { run, before, after } = refusedLand(p, [id]);
	const short = tip.slice(0, 12);
	const reason = "the command sets PATH; a criteria run runs only root's tools, on the declared PATH of root's folders";
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next: `limen show ${id}` },
			[
				`land refused: Limen's run of the criteria of job ${id} at ${short}, the commit this land merges, is not run, and land merges only a tip whose run passed; limen continue ${id} "instruction" ends the job done at its tip, which Limen then runs:`,
				`Criteria at ${short}: not run: AC-gate not run: ${reason}`,
				"",
			].join("\n"),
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
	const id = await done(p, t.signal);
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
	const id = await done(p, t.signal);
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
async function conflictingJob(p: Plant, signal: AbortSignal): Promise<string> {
	const id = await done(p, signal, "say nothing to commit");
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
function conflictedLand(p: Plant, id: string): { readonly found: unknown; readonly expected: unknown } {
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
	const id = await conflictingJob(p, t.signal);
	const { found, expected } = conflictedLand(p, id);
	assert.deepEqual(found, expected);
});

// Before R-187 land aborted git merge's stop only beside another session's files, whose next commit would take it.
test("MERGE_FAILED: a land that conflicts beside an uncommitted file exits 4, names each conflicted path, keeps the file, and leaves HEAD, the index and the checkout as they were", async (t) => {
	const p = await fresh(t);
	const id = await conflictingJob(p, t.signal);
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
	// Both jobs are the plant ticket's (R-181), so the first land keeps it open and only fast-forwards, and the second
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
