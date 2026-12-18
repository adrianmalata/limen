// src/runtime/hold-step.ts on fixture repositories: the seat sweep's move of a held commit and every commit after it
// onto its held branch and of `main` back to the published copy, its wait while a job runs, its refusals before
// anything moves, its compare-and-swap, and its run again (T-22 (1), R-134 Change 3).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, realpath, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { copyLayout, treeName } from "../../src/project/published-copy.ts";
import { holdStep } from "../../src/runtime/hold-step.ts";
import { withEnvironment } from "../environment.ts";
import { git, own, repository, writeRecord } from "../test-project.ts";

const AT = "2026-12-02T10:00:00.000Z";

/**
 * A project whose publication the hand commit `held` holds: `copy` published, then `held`, then `after` on `main`; its
 * copy at `copy` in the folder of the copies of the test (LIMEN_COPY_ROOT), and the owner's hold record of `held`.
 */
type Held = { readonly root: string; readonly copy: string; readonly held: string; readonly after: string };

/** A commit of `files` on the checked-out branch of `root`; its id. */
async function commitFiles(root: string, files: Readonly<Record<string, string>>, message: string): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", path);
	}
	git(root, "commit", "-q", "-m", message);
	return git(root, "rev-parse", "HEAD");
}

/** The copy of the project at `root` at the commit `sha`, as the owner channel's run leaves its link. */
async function copyAt(root: string, folder: string, sha: string): Promise<void> {
	const layout = copyLayout(root, folder);
	await mkdir(join(folder, treeName(layout, sha)), { recursive: true });
	await symlink(treeName(layout, sha), `${layout.link}.new`);
	await rename(`${layout.link}.new`, layout.link);
}

async function heldProject(t: TestContext): Promise<Held> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-hold-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	const copies = join(parent, "copies");
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, LIMEN_HOME: join(parent, "home") });
	await repository(root);
	await mkdir(join(root, ".limen", "jobs"), { recursive: true });
	const copy = await commitFiles(root, { "src/a.ts": "a\n" }, "covered A");
	const held = await commitFiles(root, { "src/hand.ts": "by hand\n" }, "uncovered U");
	const after = await commitFiles(root, { "src/b.ts": "b\n" }, "covered B");
	await copyAt(root, copies, copy);
	const record = { version: 1, project: "repo", sha: held, at: AT };
	await writeFile(copyLayout(root, copies).state.replace(/\.state$/, ".hold"), `${JSON.stringify(record)}\n`);
	return { root, copy, held, after };
}

/** The sweep's output that the step writes into, as lines. */
function output(): {
	readonly lines: string[];
	readonly out: { line: (text: string) => void; diagnostic: () => void };
} {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

const heldBranch = (held: string) => `limen/held/${held.slice(0, 12)}`;
/** The commit of the branch `branch`, or "" when there is none. */
const tipOf = (root: string, branch: string) =>
	git(root, "for-each-ref", "--format=%(objectname)", `refs/heads/${branch}`);
const wakeFolder = (root: string, held: string) => join(root, ".limen", "project-wakes", `hold-${held.slice(0, 12)}`);

/** Whether `promise` rejects with the code `code`. */
async function rejectsWith(promise: Promise<unknown>, code: string): Promise<void> {
	await assert.rejects(promise, (error) => error instanceof LimenError && error.code === code);
}

test("the hold step moves the held commit and every commit after it onto its held branch and main back to the copy", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	const { lines, out } = output();
	await holdStep(root, out);
	assert.deepEqual(
		[tipOf(root, "main"), tipOf(root, heldBranch(held)), existsSync(join(root, "src/hand.ts")), lines],
		[
			copy,
			after,
			false,
			[
				`moved ${held.slice(0, 12)} and every commit after it, 2 in all, onto ${heldBranch(held)}; main of ${root} is back at ${copy.slice(0, 12)}`,
			],
		],
	);
});

test("the hold step leaves the project's wake hold with the held commit's full id", async (t) => {
	const { root, held } = await heldProject(t);
	await holdStep(root, output().out);
	assert.equal(await readFile(join(wakeFolder(root, held), "wake"), "utf8"), `hold ${held}\n`);
});

// T-22 (1), git reset --keep: the move keeps every uncommitted file on a path it does not change.
test("the hold step's move keeps an uncommitted change on a path the move does not change", async (t) => {
	const { root, copy } = await heldProject(t);
	await writeFile(join(root, "README.md"), "edited by the coordinator\n");
	await holdStep(root, output().out);
	assert.deepEqual(
		[tipOf(root, "main"), await readFile(join(root, "README.md"), "utf8")],
		[copy, "edited by the coordinator\n"],
	);
});

// T-22 Check: the reset refuses on a conflict with an uncommitted change in the coordinator's checkout.
test("HOLD_UNCOMMITTED: an uncommitted change on a path the move changes fails the hold step, and nothing moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	await writeFile(join(root, "src/hand.ts"), "edited by the coordinator\n");
	await rejectsWith(holdStep(root, output().out), "HOLD_UNCOMMITTED");
	assert.deepEqual(
		[tipOf(root, "main"), tipOf(root, heldBranch(held)), await readFile(join(root, "src/hand.ts"), "utf8")],
		[after, "", "edited by the coordinator\n"],
	);
});

// R-134 Open point 6, R-135 Change 4: a change staged alone was met only by the read-tree after main had moved, where
// git reset --keep refuses before it moves anything.
test("HOLD_UNCOMMITTED: a change staged alone on a path the move changes fails the hold step before anything moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	await writeFile(join(root, "src/hand.ts"), "staged by the coordinator\n");
	git(root, "add", "src/hand.ts");
	await rejectsWith(holdStep(root, output().out), "HOLD_UNCOMMITTED");
	assert.deepEqual(
		[tipOf(root, "main"), tipOf(root, heldBranch(held)), git(root, "diff", "--cached", "--name-only")],
		[after, "", "src/hand.ts"],
	);
});

// T-22 Check, §7 D3: the hold waits while a job runs.
test("T-22: the hold step waits while a job of the project runs, with a line in the sweep's output, and nothing moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	const id = "2026-12-02-running-0001";
	await writeRecord(join(root, ".limen", "jobs", id), { state: "running", identity: await own(), startedAt: AT });
	const { lines, out } = output();
	await holdStep(root, out);
	assert.deepEqual(
		[tipOf(root, "main"), tipOf(root, heldBranch(held)), lines],
		[after, "", [`kept the hold of ${held.slice(0, 12)} in ${root} for the next sweep: job ${id} runs`]],
	);
});

// R-134 Decision 16 (F7): a record.json that is a link, one that names nothing included, is read through the record's
// read rule, which refuses it, so a job cannot hide from the running-job check by it.
test("BAD_DATA: a job folder whose record.json is a dangling link fails the hold step, naming the link, and nothing moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	const folder = join(root, ".limen", "jobs", "2026-12-02-linked-0002");
	await mkdir(folder);
	await symlink(join(root, "no-such-record.json"), join(folder, "record.json"));
	await assert.rejects(
		holdStep(root, output().out),
		(error) =>
			error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes(join(folder, "record.json")),
	);
	assert.deepEqual([tipOf(root, "main"), tipOf(root, heldBranch(held))], [after, ""]);
});

// T-28 (3): run again, the step moves nothing, and the wake it left stays the one wake.
test("the hold step run again moves nothing and leaves no second wake", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	await holdStep(root, output().out);
	await mkdir(join(wakeFolder(root, held), "notify", "delivered", "session-1"), { recursive: true });
	const { lines, out } = output();
	await holdStep(root, out);
	assert.deepEqual(
		[
			tipOf(root, "main"),
			tipOf(root, heldBranch(held)),
			await readdir(join(root, ".limen", "project-wakes")),
			await readdir(join(wakeFolder(root, held), "notify", "delivered")),
			lines,
		],
		[copy, after, [`hold-${held.slice(0, 12)}`], ["session-1"], []],
	);
});

// R-134 Change 3: a step that moved main but never left its wake leaves it at its next run.
test("the hold step leaves the wake of a held commit already moved onto its held branch when none is there", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	git(root, "branch", heldBranch(held), after);
	git(root, "reset", "-q", "--hard", copy);
	await holdStep(root, output().out);
	assert.deepEqual([tipOf(root, "main"), existsSync(join(wakeFolder(root, held), "wake"))], [copy, true]);
});

// R-134 Decision 7: a land that merges between the step's read and its move is never dropped from main.
test("a HEAD that moved between the hold step's checks and its move fails it as a changed state, and main keeps that commit", async (t) => {
	const { root, held } = await heldProject(t);
	let landed = "";
	const beforeMove = async () => {
		landed = await commitFiles(root, { "src/c.ts": "c\n" }, "a land meanwhile");
	};
	await rejectsWith(holdStep(root, output().out, { beforeMove }), "STATE_CHANGED");
	assert.deepEqual([tipOf(root, "main"), existsSync(wakeFolder(root, held))], [landed, false]);
});

// R-134 Decision 15 (F1): a sweep that passed the checks before another one moved main waited for the jobs lock, then
// took main's new tip for the one to move, and failed on its own held branch.
test("a hold step whose held commit another sweep moved off main while it waited for the jobs lock does nothing more", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	const first = output();
	const second = output();
	await holdStep(root, second.out, { beforeLock: () => holdStep(root, first.out) });
	assert.deepEqual(
		[tipOf(root, "main"), tipOf(root, heldBranch(held)), first.lines.length, second.lines],
		[copy, after, 1, []],
	);
});

// R-134 Decision 7: a sweep after such a race finishes the hold instead of failing on its own branch.
test("a held branch whose tip is an ancestor of main's tip moves forward to it, and the hold goes on", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	git(root, "branch", heldBranch(held), held);
	await holdStep(root, output().out);
	assert.deepEqual([tipOf(root, heldBranch(held)), tipOf(root, "main")], [after, copy]);
});

test("HELD_BRANCH_TAKEN: a held branch at a commit main does not hold fails the hold step, and nothing moves", async (t) => {
	const { root, copy, held, after } = await heldProject(t);
	git(root, "checkout", "-q", "-b", "elsewhere", copy);
	const other = await commitFiles(root, { "src/other.ts": "other\n" }, "another line of work");
	git(root, "checkout", "-q", "main");
	git(root, "branch", heldBranch(held), other);
	await rejectsWith(holdStep(root, output().out), "HELD_BRANCH_TAKEN");
	assert.deepEqual([tipOf(root, heldBranch(held)), tipOf(root, "main")], [other, after]);
});

// R-134 Decision 7: the step moves HEAD, so HEAD must be main.
test("HOLD_NOT_ON_MAIN: a checkout whose HEAD is another branch fails the hold step, and nothing moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	git(root, "checkout", "-q", "-b", "elsewhere");
	await rejectsWith(holdStep(root, output().out), "HOLD_NOT_ON_MAIN");
	assert.deepEqual([tipOf(root, "main"), tipOf(root, heldBranch(held))], [after, ""]);
});

// R-134 Decision 16 (F8): HEAD names the branch the move takes, so a switch while the step waits for the jobs lock
// would move that branch instead of main.
test("HOLD_NOT_ON_MAIN: a checkout switched to another branch at main's tip while the hold step waited for the jobs lock fails it, and no branch moves", async (t) => {
	const { root, held, after } = await heldProject(t);
	const beforeLock = async () => {
		git(root, "checkout", "-q", "-b", "elsewhere");
	};
	await rejectsWith(holdStep(root, output().out, { beforeLock }), "HOLD_NOT_ON_MAIN");
	assert.deepEqual([tipOf(root, "main"), tipOf(root, "elsewhere"), tipOf(root, heldBranch(held))], [after, after, ""]);
});
