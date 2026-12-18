// src/project/main-guard.ts: the hook on main refuses a Limen session's move of main that no Limen command makes and a
// move of main back but the hold step's, names the step that takes the change to main, lets a person's shell, Limen's
// own commands, every other ref and a write of HEAD alone (a detached worktree, a detached HEAD) pass, and is installed
// where git reads it (T-22 (3), D-224, R-156, R-170).
import assert from "node:assert/strict";
import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { judgeTips } from "../../src/project/coverage-rule.ts";
import { gitHookPath, repositoryReader } from "../../src/project/git.ts";
import { GUARD_MARKER, installMainGuard, mainGuardState, mainGuardText } from "../../src/project/main-guard.ts";
import { moveMain } from "../../src/project/main-move.ts";
import { isOwnerPath } from "../../src/project/owner-files.ts";
import { withEnvironment } from "../environment.ts";
import {
	git,
	jobRecord,
	landable,
	limen,
	repository,
	reviewToFile,
	spawnJob,
	TICKET,
	testProject,
	waitJob,
} from "../test-project.ts";

// The tests run git in this process too: neither the user's nor the system's configuration may name hooks.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";

/** The command the install names as its next in these tests. */
const AGAIN = "limen init";
/** A job's branch as a spawn names it, `limen/<id>`. */
const JOB = "2026-12-06-guard-1a2b3c4d";

/** A repository with one commit on `main` in a folder of its own, removed after the test; its real path. */
async function project(t: TestContext): Promise<string> {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-main-guard-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const root = join(folder, "repo");
	await repository(root);
	return root;
}

/** A repository with the hook on main installed, as `limen init` leaves one. */
async function guarded(t: TestContext): Promise<string> {
	const root = await project(t);
	await installMainGuard(root, AGAIN);
	return root;
}

/**
 * The environment of a process of a Limen session of `kind`, or of a person's shell for null: this process's own
 * without either name of the hook, then the marker and `extra`.
 */
function sessionEnvironment(kind: string | null, extra: Readonly<Record<string, string>> = {}): NodeJS.ProcessEnv {
	const base = Object.fromEntries(
		Object.entries(process.env).filter(([name]) => name !== "LIMEN_SESSION" && name !== "LIMEN_MAIN_BY"),
	);
	return { ...base, ...(kind === null ? {} : { LIMEN_SESSION: kind }), ...extra };
}

/** `git <args>` in `cwd` as a process of a session of `kind` runs it (`sessionEnvironment`). */
function sessionGit(
	cwd: string,
	args: readonly string[],
	kind: string | null = "coordinator",
	extra: Readonly<Record<string, string>> = {},
): SpawnSyncReturns<string> {
	return spawnSync("git", args, { cwd, encoding: "utf8", env: sessionEnvironment(kind, extra) });
}

/** Writes `files` into the checkout at `root` and stages them, as a hand commit's first step. */
async function stage(root: string, files: Readonly<Record<string, string>>): Promise<void> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", "--", path);
	}
}

/** The two lines of the hook's refusal of a move of `main` that no Limen command made, with `next`. */
function noCommand(kind: string, next: string): string {
	return `refused: main moves only through a Limen command, and this ${kind} session ran none, so the owner channel would never publish it; your files and the index are kept\nnext: ${next}\n`;
}

/** The two lines of the hook's refusal of a move of `main` that takes `old` off it, with `next`. */
function notForward(old: string, next: string): string {
	return `refused: this would take ${old.slice(0, 12)} off main, which moves only forward outside the seat sweep's hold step; your files and the index are kept\nnext: ${next}\n`;
}

/** What a refused commit of `run` leaves: its exit, the hook's lines in its stderr, main, and the paths staged. */
function refusal(root: string, run: SpawnSyncReturns<string>, lines: string) {
	return [run.status !== 0, run.stderr.includes(lines), git(root, "rev-parse", "main"), staged(root)];
}

/** The paths the index of the checkout at `root` changes against HEAD. */
function staged(root: string): string[] {
	return git(root, "diff", "--cached", "--name-only").split("\n").filter(Boolean);
}

test("T-22: the hook on main goes where git reads it: below core.hooksPath, and a job worktree reads the shared folder's file", async (t) => {
	const root = await project(t);
	const worktree = join(dirname(root), "job");
	git(root, "worktree", "add", "-q", "-b", `limen/${JOB}`, worktree, "HEAD");
	const shared = await installMainGuard(root, AGAIN);
	const other = await project(t);
	const hooks = join(dirname(other), "hooks");
	git(other, "config", "core.hooksPath", hooks);
	const configured = await installMainGuard(other, AGAIN);
	assert.deepEqual(
		[
			shared.path,
			gitHookPath(worktree, "reference-transaction"),
			(statSync(shared.path).mode & 0o100) !== 0,
			configured.path,
			readFileSync(configured.path, "utf8") === mainGuardText(),
		],
		[join(root, ".git/hooks/reference-transaction"), shared.path, true, join(hooks, "reference-transaction"), true],
	);
});

test("T-22: a coordinator session's commit on main of a ticket folder alone is refused with limen ticket commit and its number", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const path = "spec/features/planned/F007-guard/ticket.md";
	await stage(root, { [path]: "# F007 · A ticket\n" });
	const run = sessionGit(root, ["commit", "-q", "-m", "a ticket by hand"]);
	const lines = noCommand("coordinator", "limen ticket commit F007");
	assert.deepEqual(refusal(root, run, lines), [true, true, main, [path]]);
});

test("T-22: a coordinator session's hand merge of a job's branch on main is refused with limen land and the job", async (t) => {
	const root = await guarded(t);
	git(root, "checkout", "-q", "-b", `limen/${JOB}`);
	await stage(root, { "src/work.ts": "work\n" });
	git(root, "commit", "-q", "-m", "the job's work");
	git(root, "checkout", "-q", "main");
	const main = git(root, "rev-parse", "main");
	const run = sessionGit(root, ["merge", "-q", "--no-ff", "--no-edit", `limen/${JOB}`]);
	const lines = noCommand("coordinator", `limen land ${JOB}`);
	assert.deepEqual(
		[run.status !== 0, run.stderr.includes(lines), git(root, "rev-parse", "main")],
		[true, true, main],
		run.stderr,
	);
});

test("T-22: a coordinator session's commit on main of an owner file is refused with the owner channel's land-owner step", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	await stage(root, { ".agents/limen/limits.json": '{"maxJobs":2}\n', "src/a.ts": "a\n" });
	const run = sessionGit(root, ["commit", "-q", "-m", "a limit by hand"]);
	const next = "commit the owner files alone on a branch limen/owner/<name> from main, for the owner's land-owner";
	assert.deepEqual(refusal(root, run, noCommand("coordinator", next)), [
		true,
		true,
		main,
		[".agents/limen/limits.json", "src/a.ts"],
	]);
});

test("T-22: a coordinator session's deletion of main is refused as a move back with limen status", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const run = sessionGit(root, ["update-ref", "-d", "refs/heads/main"]);
	assert.deepEqual(
		[run.status !== 0, run.stderr.includes(notForward(main, "limen status")), git(root, "rev-parse", "main")],
		[true, true, main],
		run.stderr,
	);
});

test("T-22: any other commit of a coordinator session on main is refused with limen ticket new", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	await stage(root, { "src/app.ts": "app\n" });
	const run = sessionGit(root, ["commit", "-q", "-m", "work by hand"]);
	assert.deepEqual(refusal(root, run, noCommand("coordinator", 'limen ticket new "<what becomes true>"')), [
		true,
		true,
		main,
		["src/app.ts"],
	]);
});

test("T-22: a job session's commit on main is refused and its refusal names the job session", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	await stage(root, { "src/app.ts": "app\n" });
	const run = sessionGit(root, ["commit", "-q", "-m", "work by hand"], "job");
	assert.deepEqual(refusal(root, run, noCommand("job", 'limen ticket new "<what becomes true>"')), [
		true,
		true,
		main,
		["src/app.ts"],
	]);
});

// D-224 (1): the hook refuses only the processes of Limen's sessions; a person's shell commits as today.
test("D-224: the same commit on main passes from a shell with no session marker or an empty one, as a person's", async (t) => {
	const root = await guarded(t);
	const moved: boolean[] = [];
	const said: string[] = [];
	for (const kind of [null, ""]) {
		const main = git(root, "rev-parse", "main");
		await stage(root, { "src/app.ts": `app ${moved.length}\n` });
		const run = sessionGit(root, ["commit", "-q", "-m", "a person's commit"], kind);
		moved.push(run.status === 0 && git(root, "rev-parse", "main^") === main);
		said.push(run.stderr);
	}
	assert.deepEqual(moved, [true, true], said.join(""));
});

test("T-22: a session's amend of main's tip is refused as a move that takes the tip off main", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const run = sessionGit(root, ["commit", "-q", "--amend", "-m", "a rewrite"]);
	assert.deepEqual(
		[
			run.status !== 0,
			run.stderr.includes(notForward(main, 'limen ticket new "<what becomes true>"')),
			git(root, "rev-parse", "main"),
		],
		[true, true, main],
		run.stderr,
	);
});

test("T-22: a session's reset --hard of main to its parent is refused as a move back", async (t) => {
	const root = await guarded(t);
	await stage(root, { "src/app.ts": "app\n" });
	git(root, "commit", "-q", "-m", "a second commit");
	const main = git(root, "rev-parse", "main");
	const run = sessionGit(root, ["reset", "-q", "--hard", "HEAD~1"]);
	assert.deepEqual(
		[
			run.status !== 0,
			run.stderr.includes(notForward(main, 'limen ticket new "<what becomes true>"')),
			git(root, "rev-parse", "main"),
		],
		[true, true, main],
		run.stderr,
	);
});

// Inventory §5 risk 10: git reports a move of main through HEAD as a line of refs/heads/main, with a line of HEAD too
// in some versions; the hook judges the line of refs/heads/main alone (R-170), so each form is refused.
test("T-22: a session's update-ref HEAD and git commit on main are both refused by their line of refs/heads/main", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const next = git(root, "commit-tree", "-p", "HEAD", "-m", "next", "HEAD^{tree}");
	const updated = sessionGit(root, ["update-ref", "HEAD", next]);
	const committed = sessionGit(root, ["commit", "-q", "--allow-empty", "-m", "empty"]);
	const lines = noCommand("coordinator", 'limen ticket new "<what becomes true>"');
	assert.deepEqual(
		[
			updated.status !== 0,
			updated.stderr.includes(lines),
			committed.status !== 0,
			committed.stderr.includes(lines),
			git(root, "rev-parse", "main"),
		],
		[true, true, true, true, main],
	);
});

/** A reference-transaction hook that appends each line git gives it in `prepared` to the file `TRANSACTION_LOG`. */
const LOGGING_HOOK = [
	"#!/bin/sh",
	'[ "$1" = prepared ] || { cat >/dev/null; exit 0; }',
	'while read -r old new ref; do printf \'%s %s %s\\n\' "$old" "$new" "$ref" >>"$TRANSACTION_LOG"; done',
	"exit 0",
	"",
].join("\n");

// R-170 Change 1: the rule the hook keeps comes from git's own transactions. When every move of main through HEAD
// carries a line of refs/heads/main, a line of HEAD alone writes HEAD itself and moves no main.
test("T-22: git gives a line of refs/heads/main to each move of main through HEAD in the main checkout: a commit, an amend, a reset --hard back and a fast-forward merge", async (t) => {
	const root = await project(t);
	const hook = gitHookPath(root, "reference-transaction");
	await mkdir(dirname(hook), { recursive: true });
	await writeFile(hook, LOGGING_HOOK, { mode: 0o755 });
	const log = join(dirname(root), "transactions");
	git(root, "branch", "ahead", git(root, "commit-tree", "-p", "HEAD", "-m", "ahead", "HEAD^{tree}"));
	const moves: Readonly<Record<string, readonly string[]>> = {
		commit: ["commit", "-q", "--allow-empty", "-m", "a commit"],
		amend: ["commit", "-q", "--amend", "--allow-empty", "-m", "an amend"],
		"reset --hard back": ["reset", "-q", "--hard", "HEAD~1"],
		"fast-forward merge": ["merge", "-q", "--ff-only", "ahead"],
	};
	const seen: Record<string, readonly unknown[]> = {};
	for (const [name, args] of Object.entries(moves)) {
		await writeFile(log, "");
		const before = git(root, "rev-parse", "main");
		const run = sessionGit(root, args, "coordinator", { TRANSACTION_LOG: log });
		const tip = git(root, "rev-parse", "main");
		const lines = (await readFile(log, "utf8")).split("\n");
		seen[name] = [run.status, tip !== before, lines.some((line) => line.endsWith(` ${tip} refs/heads/main`))];
	}
	assert.deepEqual(seen, Object.fromEntries(Object.keys(moves).map((name) => [name, [0, true, true]])));
});

// A-101: a review's and a criteria run's worktree is a detached one, whose HEAD the process in the main checkout
// writes; before R-170 the hook read that line as a move of the main checkout's HEAD, so of main, and refused it.
test("A-101: a session's git worktree add --detach of a commit ahead of main passes the hook on main and makes the worktree", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const candidate = git(root, "commit-tree", "-p", "main", "-m", "a candidate", "main^{tree}");
	const worktree = join(dirname(root), "review");
	const run = sessionGit(root, ["worktree", "add", "-q", "--detach", worktree, candidate]);
	assert.deepEqual(
		[run.status, existsSync(worktree) && git(worktree, "rev-parse", "HEAD"), git(root, "rev-parse", "main")],
		[0, candidate, main],
		run.stderr,
	);
});

// R-156 Open point 6: a detached HEAD in the main checkout leaves refs/heads/main where it is.
test("A-101: a session's git checkout --detach HEAD~1 in the main checkout passes the hook on main, and main stays", async (t) => {
	const root = await guarded(t);
	await stage(root, { "src/app.ts": "app\n" });
	git(root, "commit", "-q", "-m", "a second commit");
	const [main, parent] = [git(root, "rev-parse", "main"), git(root, "rev-parse", "main~1")];
	const run = sessionGit(root, ["checkout", "-q", "--detach", "HEAD~1"]);
	assert.deepEqual(
		[run.status, git(root, "rev-parse", "HEAD"), git(root, "rev-parse", "main")],
		[0, parent, main],
		run.stderr,
	);
});

test("T-22: a session's move of any ref but main passes: a branch, a commit on it and a checkout of it", async (t) => {
	const root = await guarded(t);
	const main = git(root, "rev-parse", "main");
	const runs = [
		sessionGit(root, ["branch", "other", "HEAD"]),
		sessionGit(root, ["checkout", "-q", "-b", "feature"]),
		sessionGit(root, ["commit", "-q", "--allow-empty", "-m", "on feature"]),
		sessionGit(root, ["update-ref", "refs/heads/other", "feature"]),
		sessionGit(root, ["checkout", "-q", "main"]),
	];
	assert.deepEqual(
		[runs.map((run) => run.status), git(root, "rev-parse", "main"), git(root, "rev-parse", "other")],
		[[0, 0, 0, 0, 0], main, git(root, "rev-parse", "feature")],
		runs.map((run) => run.stderr).join(""),
	);
});

test("T-22: a job worktree reads the same hook: its session's move of main is refused and its commit on its branch passes", async (t) => {
	const root = await guarded(t);
	const worktree = join(dirname(root), "job");
	git(root, "worktree", "add", "-q", "-b", `limen/${JOB}`, worktree, "HEAD");
	const main = git(root, "rev-parse", "main");
	const own = sessionGit(worktree, ["commit", "-q", "--allow-empty", "-m", "the job's commit"], "job");
	const moved = sessionGit(worktree, ["update-ref", "refs/heads/main", `limen/${JOB}`], "job");
	assert.deepEqual(
		[own.status, moved.status !== 0, moved.stderr.includes("refused: main moves only"), git(root, "rev-parse", "main")],
		[0, true, true, main],
		own.stderr,
	);
});

/**
 * The move of `main` of `root` back from its tip to its parent through the one mover of `main`, named by `by`, in a
 * process of a coordinator session (this test's own, for `t`); the parent.
 */
async function moveBack(t: TestContext, root: string, by: "hold" | "land"): Promise<string> {
	await stage(root, { "src/app.ts": "app\n" });
	git(root, "commit", "-q", "-m", "a commit the move takes off");
	const [tip, parent] = [git(root, "rev-parse", "main"), git(root, "rev-parse", "main^")];
	withEnvironment(t, { LIMEN_SESSION: "coordinator" });
	const failure = (what: string) => () => assert.fail(`the move of main failed before git: ${what}`);
	await moveMain({
		root,
		from: tip,
		to: parent,
		reflog: `limen ${by}: test`,
		by,
		uncommitted: failure("uncommitted"),
		headMoved: failure("HEAD moved"),
		next: null,
	});
	return parent;
}

test("T-22: the hold step's move of main back passes the hook in a session", async (t) => {
	const root = await guarded(t);
	const parent = await moveBack(t, root, "hold");
	assert.equal(git(root, "rev-parse", "main"), parent);
});

test("T-22: a move of main back that another command names is refused in a session, and main stays", async (t) => {
	const root = await guarded(t);
	await assert.rejects(moveBack(t, root, "land"), {
		code: "GIT_FAILED",
		message: /refused: this would take [0-9a-f]{12} off main/,
	});
	assert.equal(git(root, "log", "-1", "--format=%s", "main"), "a commit the move takes off");
});

// A-029: the hook is a mistake guard keyed on variables a session's shell controls; the coverage rule is the limit.
test("A-029: a commit made with LIMEN_MAIN_BY set by hand passes the hook, and the coverage rule still holds it as uncovered", async (t) => {
	const root = await guarded(t);
	const base = git(root, "rev-parse", "main");
	await stage(root, { "src/app.ts": "app\n" });
	const run = sessionGit(root, ["commit", "-q", "-m", "a forged pass"], "coordinator", { LIMEN_MAIN_BY: "land" });
	const candidate = git(root, "rev-parse", "main");
	const judged = judgeTips({ git: repositoryReader(root), base, candidate, markers: [], held: [], ownerChanges: [] });
	assert.deepEqual(
		[run.status, candidate !== base, judged.target, judged.blocked],
		[0, true, base, { sha: candidate, reason: "uncovered" }],
		run.stderr,
	);
});

/**
 * Runs the written hook of `root` as git runs it in `prepared` for a session, on the line of a move of `main` from HEAD
 * to a new commit that adds `paths`, each with one line, made in a temporary index so nothing of the checkout changes;
 * the step its refusal names.
 */
async function stepFor(root: string, paths: readonly string[]): Promise<string> {
	const scratch = await mkdtemp(join(tmpdir(), "limen-main-guard-index-"));
	try {
		const env = { ...process.env, GIT_INDEX_FILE: join(scratch, "index") };
		const run = (args: readonly string[], input?: string) =>
			spawnSync("git", args, { cwd: root, encoding: "utf8", env, input }).stdout.trim();
		run(["read-tree", "HEAD"]);
		for (const path of paths) {
			const blob = run(["hash-object", "-w", "--stdin"], `${path}\n`);
			run(["update-index", "--add", "--cacheinfo", `100644,${blob},${path}`]);
		}
		const commit = run(["commit-tree", "-p", "HEAD", "-m", "paths", run(["write-tree"])]);
		const hook = mainGuardState(root).path;
		const ran = spawnSync("sh", [hook, "prepared"], {
			cwd: root,
			encoding: "utf8",
			env: sessionEnvironment("coordinator"),
			input: `${git(root, "rev-parse", "HEAD")} ${commit} refs/heads/main\n`,
		});
		return /^next: (.*)$/m.exec(ran.stderr)?.[1] ?? `no step: ${ran.status} ${ran.stderr}`;
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
}

/** Paths of every shape `isOwnerPath` reads, and near misses of each. */
const OWNER_TABLE = [
	"AGENTS.md",
	"docs/AGENTS.md",
	"CLAUDE.md",
	"src/CLAUDE.md",
	"CLAUDE.local.md",
	"a/b/CLAUDE.local.md",
	"xCLAUDE.md",
	".claude/settings.json",
	".claude/agents/x.md",
	".claudex/settings.json",
	".agents/limen/limits.json",
	".agents/limen/deep/file.md",
	".agents/other.md",
	".agents",
	"spec",
	"spec/vision.md",
	"spec/vision.md.bak",
	"spec/build.md",
	"README.md",
] as const;

test("T-22: the written hook names the owner channel's step exactly for the paths isOwnerPath takes as owner files", async (t) => {
	const root = await guarded(t);
	const owner = "commit the owner files alone on a branch limen/owner/<name> from main, for the owner's land-owner";
	const named: Record<string, boolean> = {};
	for (const path of OWNER_TABLE) {
		named[path] = (await stepFor(root, [path])) === owner;
	}
	assert.deepEqual(named, Object.fromEntries(OWNER_TABLE.map((path) => [path, isOwnerPath(path)])));
});

test("T-22: the written hook names limen ticket commit only for paths in the folders of one ticket in planned/ or active/", async (t) => {
	const root = await guarded(t);
	const planned = "spec/features/planned/F007-guard/ticket.md";
	const cases: ReadonlyArray<readonly [readonly string[], string]> = [
		[[planned], "limen ticket commit F007"],
		[["spec/features/active/F1234-wide/notes/a.md"], "limen ticket commit F1234"],
		[[planned, "spec/features/active/F007-guard/notes.md"], "limen ticket commit F007"],
		[[planned, "spec/features/planned/F008-other/ticket.md"], "new"],
		[[planned, "src/app.ts"], "new"],
		[["spec/features/done/2026-12/F007-guard/ticket.md"], "new"],
		[["spec/features/planned/F07-short/ticket.md"], "new"],
		[["spec/features/planned/F007/ticket.md"], "new"],
		[["spec/features/planned/.keep"], "new"],
	];
	const steps: string[] = [];
	for (const [paths] of cases) {
		steps.push(await stepFor(root, paths));
	}
	assert.deepEqual(
		steps,
		cases.map(([, step]) => (step === "new" ? 'limen ticket new "<what becomes true>"' : step)),
	);
});

test("the install writes the hook where git reads none, executable, and its place then reads as installed", async (t) => {
	const root = await project(t);
	const before = mainGuardState(root);
	const found = await installMainGuard(root, AGAIN);
	assert.deepEqual(
		[before.state, found.state, mainGuardState(root).state, (await readFile(found.path, "utf8")).split("\n")[1]],
		["missing", "missing", "installed", GUARD_MARKER],
	);
});

test("the install replaces the map watch's hook (R-007) and an older text of the guard, each Limen's own", async (t) => {
	const root = await project(t);
	const path = join(root, ".git/hooks/reference-transaction");
	await mkdir(dirname(path), { recursive: true });
	const seen: string[] = [];
	for (const text of [
		'#!/bin/sh\n# limen picture watch {"branch":"main"}\nexit 0\n',
		`#!/bin/sh\n${GUARD_MARKER}\nexit 0\n`,
	]) {
		await writeFile(path, text, { mode: 0o755 });
		seen.push(mainGuardState(root).state, (await installMainGuard(root, AGAIN)).state);
		seen.push(String((await readFile(path, "utf8")) === mainGuardText()));
	}
	assert.deepEqual(seen, ["stale", "stale", "true", "stale", "stale", "true"]);
});

test("the install keeps the current hook byte for byte and does not write it again", async (t) => {
	const root = await guarded(t);
	const path = mainGuardState(root).path;
	const before = statSync(path);
	const again = await installMainGuard(root, AGAIN);
	assert.deepEqual(
		[again.state, statSync(path).ino, statSync(path).mtimeMs],
		["installed", before.ino, before.mtimeMs],
	);
});

test("the install refuses a hook of the project's own with MAIN_HOOK_FOREIGN, names it and keeps it", async (t) => {
	const root = await project(t);
	const path = join(root, ".git/hooks/reference-transaction");
	await mkdir(dirname(path), { recursive: true });
	const own = "#!/bin/sh\n# the project's own hook\nexit 0\n";
	await writeFile(path, own, { mode: 0o755 });
	await assert.rejects(installMainGuard(root, AGAIN), {
		code: "MAIN_HOOK_FOREIGN",
		next: AGAIN,
		message: new RegExp(`^${path} is a reference-transaction hook that is not Limen's`),
	});
	assert.deepEqual([mainGuardState(root).state, await readFile(path, "utf8")], ["foreign", own]);
});

test("the install refuses a hooks folder inside the working tree with MAIN_HOOK_IN_TREE and writes nothing there", async (t) => {
	const root = await project(t);
	git(root, "config", "core.hooksPath", ".githooks");
	await assert.rejects(installMainGuard(root, AGAIN), {
		code: "MAIN_HOOK_IN_TREE",
		message: new RegExp(`^the hooks folder ${join(root, ".githooks")}, which core.hooksPath names`),
	});
	assert.deepEqual([mainGuardState(root).foreign, existsSync(join(root, ".githooks"))], ["tree", false]);
});

// R-156 Change 9: Limen's own commands pass with the marker set, since each names itself to the hook.
test("T-22: limen ticket commit, ticket renumber and ticket start of a coordinator session pass the hook on main", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const ticket = "spec/features/planned/F002-next/ticket.md";
	await mkdir(join(p.root, dirname(ticket)), { recursive: true });
	await writeFile(
		join(p.root, ticket),
		"---\nopened: 2026-12-01\n---\n\n# F002 · The next ticket is planned\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n",
	);
	const env = { LIMEN_SESSION: "coordinator" };
	const before = git(p.root, "rev-parse", "main");
	const committed = limen(p, ["ticket", "commit", "F002"], { env });
	// R-166: the renumber names itself to the hook as the other ticket commands do.
	const renumbered = limen(p, ["ticket", "renumber", "F002", "F005"], { env });
	const started = limen(p, ["ticket", "start", "F005"], { env });
	assert.deepEqual(
		[
			mainGuardState(p.root).state,
			committed.status,
			renumbered.status,
			started.status,
			git(p.root, "rev-list", "--count", `${before}..main`),
		],
		["installed", 0, 0, 0, "3"],
		committed.stderr + renumbered.stderr + started.stderr,
	);
});

// R-070 Change 6, D-224 (1): the filing of a review names its command to the hook, as every mover of main does.
test("T-22: limen file-review of a coordinator session passes the hook on main with its filing commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = "2026-12-07-review-1a2b3c4d";
	await reviewToFile(p, id);
	const before = git(p.root, "rev-parse", "main");
	const run = limen(p, ["file-review", id], { env: { LIMEN_SESSION: "coordinator" } });
	assert.deepEqual(
		[
			mainGuardState(p.root).state,
			run.status,
			git(p.root, "rev-parse", "main^"),
			git(p.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)"),
		],
		["installed", 0, before, "file-review F001"],
		run.stderr,
	);
});

test("T-22: limen land of a coordinator session passes the hook on main with its merge and its closing commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// The job's record names the project's ticket, so its land makes a closing commit (R-071).
	const id = spawnJob(p, `commit\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, id), "done");
	git(p.root, "commit", "-q", "--allow-empty", "-m", "a person's commit on the target");
	await landable(p, id);
	const run = limen(p, ["land", id], { env: { LIMEN_SESSION: "coordinator" } });
	const merge = jobRecord(p, id)?.landed?.sha ?? "";
	assert.deepEqual(
		[
			run.status,
			git(p.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)"),
			git(p.root, "rev-parse", "main^"),
			git(p.root, "rev-list", "--parents", "-n", "1", merge).split(" ").length,
		],
		[0, `land ${id}`, merge, 3],
		run.stderr,
	);
});
