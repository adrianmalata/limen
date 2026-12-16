// src/runtime/pruning.ts on a plant: the daily prune that moves what Git does not hold elsewhere into the job archive.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs, { existsSync, readdirSync, readFileSync, renameSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { shownField } from "../../src/boundary.ts";
import { worktreeGuard } from "../../src/job/creation.ts";
import type { SideFailure } from "../../src/job/record.ts";
import { unlandedWork } from "../../src/job/unlanded.ts";
import { withLock } from "../../src/lock.ts";
import { LimenError } from "../../src/outcome.ts";
import { worktreeChanges } from "../../src/project/git.ts";
import {
	type BranchResult,
	deleteLandedBranches,
	pruneFinishedWorktrees,
	pruneLine,
	trashLine,
} from "../../src/runtime/pruning.ts";
import { listSink, type SideFailureSink } from "../../src/side.ts";
import { withEnvironment } from "../environment.ts";
import {
	git,
	jobDir,
	jobRecord,
	nestedJob,
	type Plant,
	plant,
	repository,
	spawnJob,
	waitJob,
	writeRecord,
} from "../plant.ts";

/** The sink of a moved worktree whose delete fails, in a test that expects none: such a failure fails the step. */
const STRICT_TRASH: SideFailureSink = {
	add: ({ error }) => {
		throw error;
	},
};

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** Every file below `dir` with its bytes in base64, by its path below `dir`; none when `dir` does not exist. */
function tree(dir: string): Record<string, string> {
	const files: Record<string, string> = {};
	if (!existsSync(dir)) {
		return files;
	}
	for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
		if (entry.isFile()) {
			const path = join(entry.parentPath, entry.name);
			files[path.slice(dir.length + 1)] = readFileSync(path).toString("base64");
		}
	}
	return files;
}

/** The folder beside the plant's repository that Limen makes its job worktrees in. */
const worktreeRoot = (p: Plant) => join(p.parent, ".repo-limen-worktrees");

/** The month folder of the job archive for the UTC month of `at`. */
const archiveOf = (p: Plant, at: string) => join(p.root, ".limen", "archive", at.slice(0, 7));

/** The folder of the project's archive that takes the folders of the worktree root Git does not register. */
const unregisteredOf = (p: Plant) => join(p.root, ".limen", "archive", "unregistered");

/** The one reason of every folder of the worktree root that Git does not register (R-104 Decision 2). */
const UNREGISTERED = "the directory is not a registered Git worktree";

/** The lock wait of the tests of a held lock: 200 ms instead of 60 s, so a prune that still waits fails at once. */
const SHORT_WAIT = { LIMEN_LOCK_WAIT_MS: "200" };

// D-097 (4) (d), z. 29 (R-031 open point 1): before R-101 prune deleted the folder of such a record with all it held.
test("prune moves a record that never started, its spawner gone, to the job archive of its start's month, every file byte for byte, and a second prune moves nothing", async (t) => {
	const p = await fresh(t);
	const id = "2026-10-01-stale-1a2b3c4d";
	const dir = jobDir(p, id);
	await writeRecord(dir, { state: "starting", startedAt: "2026-10-01T00:00:00.000Z", spawnerPid: null });
	await writeFile(join(dir, "task.md"), "the task, which nothing else holds\n");
	await writeFile(join(dir, "log"), Buffer.from([0, 1, 2, 255]));
	const before = tree(dir);
	const target = join(archiveOf(p, "2026-10-01"), id);
	const first = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const second = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	assert.deepEqual(
		{ left: existsSync(dir), archived: tree(target), lines: first.removed.map(pruneLine), again: second.removed },
		{
			left: false,
			archived: before,
			lines: [`archived ${dir} to ${target} (job ${id}): its record never started and its spawner is gone`],
			again: [],
		},
	);
});

test("prune moves a folder of .limen/jobs/ with no record to the job archive of the month of the move, every file byte for byte, and a second prune moves nothing", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-norecord-1a2b3c4d";
	const dir = jobDir(p, id);
	await mkdir(join(dir, "session"), { recursive: true });
	await writeFile(join(dir, "session", "2026-11-24T00-00-00-000Z_a.jsonl"), '{"type":"session"}\n');
	const before = tree(dir);
	const month = new Date().toISOString();
	const first = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const second = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const target = join(archiveOf(p, month), id);
	assert.deepEqual(
		[existsSync(dir), tree(target), first.removed.map(pruneLine), second.removed],
		[false, before, [`archived ${dir} to ${target} (job ${id}): the folder holds no record`], []],
	);
});

/**
 * The prefixes of a creation folder, the hidden folder of `.limen/` a job is created in: this version's, and the one an
 * older version gave it before "publish" was kept for the owner channel's publication of `main` (R-136), which a crash
 * of that version may have left.
 */
const CREATION_PREFIXES = [".creating-", ".publishing-"] as const;

// D-080 (R-099 open point 8): a crash before the rename of a job's creation left its creation folder, which nothing
// removed; R-136 renamed `.publishing-<id>` to `.creating-<id>`, and prune moves both.
for (const prefix of CREATION_PREFIXES) {
	test(`prune moves a creation folder ${prefix}<id> past its grace, its spawner gone, to the job archive once and leaves one within its grace`, async (t) => {
		const p = await fresh(t);
		const [old, young] = ["2026-10-02-left-1a2b3c4d", "2026-11-24-young-5e6f7a8b"];
		const recent = new Date().toISOString();
		for (const [id, startedAt] of [
			[old, "2026-10-02T00:00:00.000Z"],
			[young, recent],
		] as const) {
			await writeRecord(jobDir(p, id), { state: "starting", startedAt, spawnerPid: null });
			await writeFile(join(jobDir(p, id), "task.md"), `the task of ${id}\n`);
			await rename(jobDir(p, id), join(p.root, ".limen", `${prefix}${id}`));
		}
		const left = join(p.root, ".limen", `${prefix}${old}`);
		const before = tree(left);
		const { removed } = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
		const second = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
		const target = join(archiveOf(p, "2026-10-02"), old);
		assert.deepEqual(
			{
				archived: tree(target),
				old: existsSync(left),
				young: existsSync(join(p.root, ".limen", `${prefix}${young}`)),
				lines: removed.map(pruneLine),
				again: second.removed,
			},
			{
				archived: before,
				old: false,
				young: true,
				lines: [`archived ${left} to ${target} (job ${old}): its creation never finished and its spawner is gone`],
				again: [],
			},
		);
	});
}

// R-101 review round 1, F4: a spawn renames its `.limen/.creating-<id>` into `.limen/jobs/` under the worktree lock,
// which prune does not hold while it lists those folders, so one can go between the listing and its stat; before the
// fix that stat's ENOENT failed the daily prune. The rename runs inside the stat of that folder, so it falls there.
test("prune skips a creation folder that its spawn renamed into .limen/jobs/ between the listing and its stat", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-renamed-1a2b3c4d";
	await writeRecord(jobDir(p, id), { state: "starting", startedAt: new Date().toISOString(), spawnerPid: process.pid });
	const creating = join(p.root, ".limen", `.creating-${id}`);
	await rename(jobDir(p, id), creating);
	const original = fs.statSync;
	const stat = t.mock.method(fs, "statSync", (path: fs.PathLike, options?: fs.StatSyncOptions) => {
		if (String(path) === creating && existsSync(creating)) {
			renameSync(creating, jobDir(p, id));
		}
		return original(path, options);
	});
	syncBuiltinESMExports();
	let pruned: Awaited<ReturnType<typeof pruneFinishedWorktrees>>;
	try {
		pruned = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	} finally {
		stat.mock.restore();
		syncBuiltinESMExports();
	}
	assert.deepEqual([pruned.removed, existsSync(join(jobDir(p, id), "record.json"))], [[], true]);
});

// D-097 (4) (d): before R-101 prune deleted such a folder with all it held, since `git status` reads nothing there.
test("prune moves a folder of the worktree root that Git does not register and that holds no .git into the project's archive, under a name that is no month, once", async (t) => {
	const p = await fresh(t);
	const leftover = join(worktreeRoot(p), "leftover");
	await mkdir(join(leftover, "sub"), { recursive: true });
	await writeFile(join(leftover, "notes.txt"), "a note in no checkout\n");
	await writeFile(join(leftover, "sub", "data.bin"), Buffer.from([9, 8, 7]));
	const before = tree(leftover);
	const first = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const second = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const unregistered = join(p.root, ".limen", "archive", "unregistered");
	const [name = ""] = existsSync(unregistered) ? readdirSync(unregistered) : [];
	assert.match(name, /^leftover-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/);
	assert.deepEqual(
		[existsSync(leftover), tree(join(unregistered, name)), first.removed.map(pruneLine), second.removed],
		[false, before, [`archived ${leftover} to ${join(unregistered, name)} (job none): ${UNREGISTERED}`], []],
	);
});

// R-101 review round 1, F3 (z. 15): a job can name a folder of the worktree root, and the sweep's lines reach the
// coordinator's model, so a name with a newline could add a line of its own to them; before the fix it did.
test("the line of a folder prune moves names the folder and its archive folder escaped, on one line", async (t) => {
	const p = await fresh(t);
	const name = "leftover\nretired 2026-11-24-fake-1a2b3c4d";
	await mkdir(join(worktreeRoot(p), name), { recursive: true });
	const { removed } = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const [to = ""] = removed.map((removal) => removal.to ?? "");
	const escaped = (path: string) => path.replaceAll("\n", "\\n");
	assert.deepEqual(removed.map(pruneLine), [
		`archived ${escaped(join(worktreeRoot(p), name))} to ${escaped(to)} (job none): ${UNREGISTERED}`,
	]);
});

/**
 * Two prunes of the plant `p` and what they show of the folder `path` of its worktree root, which Git does not
 * register: where the first moved it (`to`), whether it is still there, the folder that took it and what that holds,
 * the first's lines, and what the second removed.
 */
async function prunedTwice(p: Plant, path: string) {
	const first = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const second = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const [to = ""] = first.removed.map((removal) => removal.to ?? "");
	const lines = first.removed.map(pruneLine);
	return { to, shown: { left: existsSync(path), into: dirname(to), archived: tree(to), lines, again: second.removed } };
}

// D-107 (4), R-101 open point 3 (z. 29): before R-104 prune deleted a clean clone that Git does not register, and with
// it the commit that only the clone's own `.git` held.
test("prune moves a clean clone in the worktree root that Git does not register, its .git with it, into the project's archive, every file byte for byte, once", async (t) => {
	const p = await fresh(t);
	const clone = join(worktreeRoot(p), "clone");
	await mkdir(worktreeRoot(p), { recursive: true });
	git(p.parent, "clone", "-q", p.root, clone);
	const identity = ["-c", "user.name=Limen Test", "-c", "user.email=limen@example.test"];
	git(clone, ...identity, "commit", "-q", "--allow-empty", "-m", "a commit only the clone holds");
	assert.equal(git(clone, "status", "--porcelain"), "", "the clone is clean");
	const before = tree(clone);
	const { to, shown } = await prunedTwice(p, clone);
	assert.deepEqual(shown, {
		left: false,
		into: unregisteredOf(p),
		archived: before,
		lines: [`archived ${clone} to ${to} (job none): ${UNREGISTERED}`],
		again: [],
	});
});

/** Writes into `folder` a `.git` file that names a gitdir of the repository at `repo` that is gone. */
async function staleGitFile(repo: string, folder: string): Promise<void> {
	await writeFile(join(folder, ".git"), `gitdir: ${join(repo, ".git", "worktrees", "gone")}\n`);
}

/**
 * Git's words when `git status` in `folder` fails with a message other than `not a git repository`, which the status
 * read takes for no checkout (src/project/git.ts); undefined when it succeeds or says that.
 */
function statusFailure(folder: string): string | undefined {
	const status = spawnSync("git", ["status", "--porcelain"], { cwd: folder, encoding: "utf8" });
	const words = status.stderr.trim();
	return status.status === 0 || words.includes("not a git repository") ? undefined : words;
}

/**
 * The message of the `GIT_FAILED` that the status read (`worktreeChanges`) throws for `folder`, which names `job`, the
 * job whose record names the folder, or none, and whose prune line carries that message whole (D-139); undefined when
 * the read does not fail. The test takes it from the read instead of repeating its wording, so a reworded message
 * fails no prune test (T-29).
 */
function statusReadFailure(folder: string, job?: string): string | undefined {
	try {
		worktreeChanges(folder, job);
	} catch (error) {
		if (error instanceof LimenError && error.code === "GIT_FAILED") {
			return error.message;
		}
		throw error;
	}
	return undefined;
}

// D-139, A-093 (z. 29): Git 2.56.1 reads such a `.git` as a failure, `gitfile does not point to a valid repository`,
// not as no checkout, and before R-113 the held checks threw GIT_FAILED for it, so the daily prune failed every minute
// and moved nothing (R-104 Decision 9). A Git that says `not a git repository` there moves it with no Git part. The
// folder's name holds a tab, which Git's words repeat, so the line proves that Git's part is escaped (z. 15).
test("prune moves a folder of the worktree root whose .git names a gitdir that is gone into the project's archive, every file byte for byte, with Git's failure escaped on its line, once", async (t) => {
	const p = await fresh(t);
	const stale = join(worktreeRoot(p), "stale\tfolder");
	await mkdir(stale, { recursive: true });
	await staleGitFile(p.root, stale);
	await writeFile(join(stale, "notes.txt"), "a note that no branch holds\n");
	const before = tree(stale);
	const words = statusFailure(stale);
	const failure = statusReadFailure(stale);
	const { to, shown } = await prunedTwice(p, stale);
	const plain = `archived ${shownField(stale)} to ${shownField(to)} (job none): ${UNREGISTERED}`;
	assert.deepEqual(
		{
			...shown,
			wordsHoldTab: words?.includes("\t"),
			rawControl: shown.lines.filter((line) => /\p{Cc}/u.test(line)),
		},
		{
			left: false,
			into: unregisteredOf(p),
			archived: before,
			lines: [failure === undefined ? plain : `${plain}; Git cannot read it: ${shownField(failure)}`],
			again: [],
			wordsHoldTab: words === undefined ? undefined : true,
			rawControl: [],
		},
	);
});

// D-139 (R-113 Decision 1): the move covers only a folder Git does not register; a registered worktree whose status
// Git cannot read still ends the daily prune, as every other reader of that status ends its command.
test("a registered worktree whose .git names a gitdir that is gone fails the prune with GIT_FAILED, the message names the worktree, and the worktree stays byte for byte", async (t) => {
	const p = await fresh(t);
	const worktree = join(worktreeRoot(p), "broken");
	git(p.root, "worktree", "add", "-q", "--detach", worktree);
	await staleGitFile(p.root, worktree);
	await writeFile(join(worktree, "notes.txt"), "a note that no branch holds\n");
	const before = tree(worktree);
	await assert.rejects(
		pruneFinishedWorktrees(p.root, STRICT_TRASH),
		(error: unknown) => error instanceof LimenError && error.code === "GIT_FAILED" && error.message.includes(worktree),
	);
	assert.deepEqual(tree(worktree), before);
});

/**
 * Plants a finished job of the plant `p`, whose record names as its worktree the folder `recorded` of the worktree
 * root, which Git does not register, and `branch`, when one is given; the folder holds a `.git` file that names a
 * gitdir that is gone and a note no branch holds. Returns the job's id and the folder.
 */
async function recordedStaleFolder(p: Plant, branch: string | null = null) {
	const id = "2026-11-30-recorded-1a2b3c4d";
	const folder = join(worktreeRoot(p), "recorded");
	await mkdir(folder, { recursive: true });
	await staleGitFile(p.root, folder);
	await writeFile(join(folder, "notes.txt"), "a note that no branch holds\n");
	await writeRecord(jobDir(p, id), { state: "done", startedAt: "2026-11-30T00:00:00.000Z", worktree: folder, branch });
	return { id, folder };
}

// D-146 (6), A-093 (z. 29; R-113 Open point 4): when a job's record still named such a folder as its worktree, the read
// of the unlanded work threw GIT_FAILED for it before the held checks, so the daily prune failed every minute and moved
// nothing. A Git that says `not a git repository` there moves it with no Git part.
test("prune moves a folder of the worktree root that a finished job's record names and whose .git names a gitdir that is gone into the project's archive, every file byte for byte, its line naming the job and Git's failure, once", async (t) => {
	const p = await fresh(t);
	const { id, folder } = await recordedStaleFolder(p);
	const before = tree(folder);
	const failure = statusReadFailure(folder, id);
	const { to, shown } = await prunedTwice(p, folder);
	const plain = `archived ${shownField(folder)} to ${shownField(to)} (job ${id}): job done`;
	assert.deepEqual(shown, {
		left: false,
		into: unregisteredOf(p),
		archived: before,
		lines: [failure === undefined ? plain : `${plain}; Git cannot read it: ${shownField(failure)}`],
		again: [],
	});
});

// D-146 (6) (z. 29): the move takes the folder only; the commits the job's branch holds outside HEAD stay its work.
test("after the prune moves a recorded folder whose .git names a gitdir that is gone, the job's commits on its branch still count as its unlanded work, and the branch keeps its tip", async (t) => {
	const p = await fresh(t);
	const branch = "limen/recorded";
	git(p.root, "switch", "-q", "-c", branch);
	await writeFile(join(p.root, "work.txt"), "the job's work, which only its branch holds\n");
	git(p.root, "add", "work.txt");
	git(p.root, "commit", "-q", "-m", "the job's work");
	git(p.root, "switch", "-q", "main");
	const commit = git(p.root, "rev-parse", branch);
	const { id } = await recordedStaleFolder(p, branch);
	await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const works = (await unlandedWork(p.root)).map((work) => ({
		id: work.id,
		worktree: work.worktree,
		branch: work.branch,
		commits: work.commits,
	}));
	assert.deepEqual(
		{ works, tip: git(p.root, "rev-parse", branch) },
		{ works: [{ id, worktree: undefined, branch, commits: 1 }], tip: commit },
	);
});

// D-146 (6), D-139: only the prune reads such a folder as no checkout; every other reader of the unlanded work, as
// `limen status`, spawn and the daily retire, still fails with GIT_FAILED for it until the prune moved it.
test("the unlanded work of a finished job whose recorded folder's .git names a gitdir that is gone fails with GIT_FAILED, naming the folder and the job, before the prune moves it", async (t) => {
	const p = await fresh(t);
	const { id, folder } = await recordedStaleFolder(p);
	const failure = statusReadFailure(folder, id);
	const read = await unlandedWork(p.root).then(
		(works) => works.map((work) => work.id),
		(error: unknown) => {
			if (error instanceof LimenError) {
				return `${error.code}: ${error.message}`;
			}
			throw error;
		},
	);
	assert.deepEqual(read, failure === undefined ? [] : `GIT_FAILED: ${failure}`);
});

// D-162, A-093 (z. 29; R-119 Open point 1): in a workspace every repository's pass reads the unlanded work of all the
// project's jobs, but before R-123 it took as no checkout only its own repository's unregistered folders, so the pass of
// `a` threw GIT_FAILED for `b`'s recorded folder and the daily prune moved nothing. The passes follow the sorted job
// folders, so the names of the two jobs make the pass of `a` run first.
test("in a workspace, prune moves a folder of one repository's worktree root that a finished job's record names and whose .git names a gitdir that is gone, also when another repository's pass runs first", async (t) => {
	const p = await fresh(t);
	const workspace = join(p.parent, "workspace");
	const jobs = join(workspace, ".limen", "jobs");
	await repository(join(workspace, "a"));
	await repository(join(workspace, "b"));
	const startedAt = "2026-11-30T00:00:00.000Z";
	await writeRecord(join(jobs, "2026-11-30-first-1a2b3c4d"), { state: "done", startedAt, repo: "a" });
	const folder = join(workspace, ".b-limen-worktrees", "recorded");
	await mkdir(folder, { recursive: true });
	await staleGitFile(join(workspace, "b"), folder);
	await writeFile(join(folder, "notes.txt"), "a note that no branch holds\n");
	await writeRecord(join(jobs, "2026-11-30-second-5e6f7a8b"), {
		state: "done",
		startedAt,
		repo: "b",
		worktree: folder,
	});
	const before = tree(folder);
	const { removed } = await pruneFinishedWorktrees(workspace, STRICT_TRASH);
	const [to = ""] = removed.map((removal) => removal.to ?? "");
	assert.deepEqual(
		{ left: existsSync(folder), into: dirname(to), archived: tree(to), paths: removed.map(({ path }) => path) },
		{ left: false, into: join(workspace, ".limen", "archive", "unregistered"), archived: before, paths: [folder] },
	);
});

// R-104, R-101 open point 6: prune waited up to 60 s for a folder's own lock while it held the jobs lock, which every
// spawn's token draw takes, and a lock held past the wait failed the daily prune with LOCK_TIMEOUT.
test("prune keeps a record that never started while another process holds its lock, names it as held, and moves it at the next prune", async (t) => {
	const p = await fresh(t);
	withEnvironment(t, SHORT_WAIT);
	const id = "2026-10-03-locked-1a2b3c4d";
	const dir = jobDir(p, id);
	await writeRecord(dir, { state: "starting", startedAt: "2026-10-03T00:00:00.000Z", spawnerPid: null });
	const whileHeld = await withLock({ folder: dir }, () => pruneFinishedWorktrees(p.root, STRICT_TRASH));
	const next = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const target = join(archiveOf(p, "2026-10-03"), id);
	assert.deepEqual(
		{
			held: whileHeld.held,
			removed: whileHeld.removed,
			moved: next.removed.map((removal) => removal.to),
			record: existsSync(join(target, "record.json")),
		},
		{ held: [id], removed: [], moved: [target], record: true },
	);
});

/** Plants a creation folder `.limen/.creating-<id>` below `root` that a spawn left in October 2026; its path. */
async function leftCreation(root: string, id: string): Promise<string> {
	const jobs = join(root, ".limen", "jobs");
	await writeRecord(join(jobs, id), { state: "starting", startedAt: "2026-10-04T00:00:00.000Z", spawnerPid: null });
	const creating = join(root, ".limen", `.creating-${id}`);
	await rename(join(jobs, id), creating);
	return creating;
}

// R-104: the move of a creation folder took the folder's own lock with a wait, under the jobs lock.
test("prune keeps a left creation folder while another process holds its lock, names it as held, and moves it at the next prune", async (t) => {
	const p = await fresh(t);
	withEnvironment(t, SHORT_WAIT);
	const id = "2026-10-04-locked-5e6f7a8b";
	const creating = await leftCreation(p.root, id);
	const whileHeld = await withLock({ folder: creating }, () => pruneFinishedWorktrees(p.root, STRICT_TRASH));
	const next = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	const target = join(archiveOf(p, "2026-10-04"), id);
	assert.deepEqual(
		{ held: whileHeld.held, removed: whileHeld.removed, moved: next.removed.map((removal) => removal.to) },
		{ held: [id], removed: [], moved: [target] },
	);
});

// R-104 Decision 3: the worktree lock, which the move of a creation folder takes under the jobs lock, was taken with a
// wait too. A project with no Git repository has no worktree pass, which takes that lock with a wait outside the jobs
// lock.
test("prune keeps a left creation folder while another process holds the worktree lock, in a project with no Git repository, and moves it at the next prune", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-prune-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	withEnvironment(t, SHORT_WAIT);
	const id = "2026-10-04-waiting-9a8b7c6d";
	const creating = await leftCreation(root, id);
	const lock = worktreeGuard(join(root, ".limen", "jobs"));
	const whileHeld = await withLock(lock, () => pruneFinishedWorktrees(root, STRICT_TRASH));
	const left = existsSync(creating);
	const next = await pruneFinishedWorktrees(root, STRICT_TRASH);
	assert.deepEqual(
		{ held: whileHeld.held, removed: whileHeld.removed, left, moved: next.removed.map((removal) => removal.to) },
		{ held: [id], removed: [], left: true, moved: [join(root, ".limen", "archive", "2026-10", id)] },
	);
});

// R-027 Out of scope, D-097 (4) (e): a terminal job whose scope end failed may still run processes in its worktree.
test("prune keeps the clean worktree of a finished job while its scope holds processes, and removes one whose scope is empty", async (t) => {
	const p = await fresh(t);
	const [live, ended] = [spawnJob(p, "say live"), spawnJob(p, "say ended")];
	assert.deepEqual([waitJob(p, live), waitJob(p, ended)], ["done", "done"]);
	const cgroup = jobRecord(p, live)?.scope?.cgroup ?? "";
	const root = p.env.LIMEN_CGROUP_ROOT ?? "";
	await mkdir(join(root, cgroup), { recursive: true });
	await writeFile(join(root, cgroup, "cgroup.events"), "populated 1\nfrozen 0\n");
	withEnvironment(t, { LIMEN_CGROUP_ROOT: root });
	await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	assert.deepEqual(
		[existsSync(jobRecord(p, live)?.worktree ?? ""), existsSync(jobRecord(p, ended)?.worktree ?? "")],
		[true, false],
	);
});

// D-088 (R-030 review round 5, note 2): a gitlink that no nested `.git` backs names a commit this worktree does not
// hold, so removing the worktree loses nothing; before R-101 such a gitlink on main kept every worktree for ever.
test("prune removes a finished job's clean worktree whose gitlink to a commit the project lacks has no nested .git", async (t) => {
	const p = await fresh(t);
	git(p.root, "update-index", "--add", "--cacheinfo", `160000,${"1".repeat(40)},vendor/lib`);
	git(p.root, "commit", "-q", "-m", "record a submodule that is not checked out");
	const id = spawnJob(p, "say clean");
	assert.equal(waitJob(p, id), "done");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	assert.equal(git(worktree, "status", "--porcelain"), "", "the worktree is clean");
	const { removed, kept } = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	assert.deepEqual([existsSync(worktree), kept, removed.map((removal) => removal.path)], [false, [], [worktree]]);
});

// D-088 (R-030 review round 5, note 3): before R-101 the failure gave Git's words only, so nobody knew which worktree.
test("a clean candidate whose HEAD has no commit fails the prune with GIT_FAILED, and the message names the worktree", async (t) => {
	const p = await fresh(t);
	const orphan = join(worktreeRoot(p), "orphan");
	git(p.root, "worktree", "add", "-q", "--orphan", "-b", "orphan", orphan);
	await assert.rejects(
		pruneFinishedWorktrees(p.root, STRICT_TRASH),
		(error: unknown) => error instanceof LimenError && error.code === "GIT_FAILED" && error.message.includes(orphan),
	);
	assert.ok(existsSync(orphan), "the worktree stays");
});

// R-236 review round 2, note 1 (R-237): the line said "the next daily prune deletes it" of a moved worktree outside the
// worktree root, whose folder the daily prune never empties (`emptyTrash` of the worktree root alone).
test("the line of a landed branch's moved worktree outside the worktree root whose delete fails says the daily prune does not empty its folder", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root deletes a file whatever the folder's mode");
		return;
	}
	const p = await fresh(t);
	const id = "2026-12-16-landed-0a1b2c3d";
	const branch = `limen/${id}`;
	const elsewhere = join(p.parent, "elsewhere");
	const worktree = join(elsewhere, id);
	git(p.root, "worktree", "add", "-q", "-b", branch, worktree);
	await mkdir(join(worktree, "held"));
	await writeFile(join(worktree, "held", "file"), "a file the delete cannot unlink\n");
	git(worktree, "add", "held/file");
	git(worktree, "commit", "-q", "-m", "a file in a folder the delete cannot empty");
	git(p.root, "merge", "-q", "--no-edit", branch);
	await writeRecord(jobDir(p, id), { state: "done", branch, worktree });
	// Git keeps no folder's mode, so the worktree stays clean, and the delete cannot empty this folder.
	fs.chmodSync(join(worktree, "held"), 0o500);
	const failures: SideFailure[] = [];
	let results: readonly BranchResult[];
	try {
		results = await deleteLandedBranches(p.root, [{ repository: p.root, branch }], listSink(failures));
	} finally {
		for (const name of readdirSync(elsewhere)) {
			if (existsSync(join(elsewhere, name, "held"))) {
				fs.chmodSync(join(elsewhere, name, "held"), 0o755);
			}
		}
	}
	const after =
		"the daily prune does not empty its folder, so it stays until a land or retire moves another worktree out of that folder, or a person deletes it";
	assert.deepEqual(
		{
			results,
			lines: failures.map(trashLine).map((line) => line.startsWith("kept moved worktree outside the worktree root: ")),
			ends: failures.map(trashLine).map((line) => line.endsWith(`; ${after}`)),
		},
		{ results: [{ branch }], lines: [true], ends: [true] },
		failures.map(trashLine).join("\n"),
	);
});

// D-088 (R-030 review round 5, note 4): a `-z` entry was split at every tab, so a gitlink path with a tab was cut there.
test("prune names a nested repository whose path holds a tab whole in the kept line of its worktree", async (t) => {
	const p = await fresh(t);
	const job = await nestedJob(p, "vendor/a\tb", { committed: true, untracked: false, done: true });
	git(p.root, "merge", "-q", "--no-edit", jobRecord(p, job.id)?.branch ?? "");
	const { kept } = await pruneFinishedWorktrees(p.root, STRICT_TRASH);
	assert.deepEqual(kept, [
		{
			path: job.worktree,
			job: job.id,
			reason: "the nested repository vendor/a\\tb holds a commit that the project's repository lacks",
		},
	]);
});
