// `limen replay` (src/project/replaying.ts) in a plant whose hand commit the owner held: T-22's recovery end to end
// with the owner channel's run, its forced command `hold`, a local bare repository in GitHub's place and the seat
// sweep's hold step; the commits it recreates and leaves, its run again, and each of its refusals, which leave main,
// the checkout and the project's state as they were (T-22, T-38, R-134); and the repair of a diverged main that the
// seat's manual gives a person, which ends in a replay (R-156).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmod, mkdir, readlink, rename, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { runOwnerChannel } from "../../seat/owner-channel.ts";
import { runProgram } from "../../seat/program.ts";
import { landedMarkers } from "../../src/job/record.ts";
import { judgeTips } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import { copyLayout, readCopyState, treeName } from "../../src/project/published-copy.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { git, landable, limen, type Plant, plant, registerThisProcess, writeRecord } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

const AT = "2026-12-02T10:00:00.000Z";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** A commit on the checked-out branch of the plant of `files`, a path with null removed; its id. */
async function commitFiles(p: Plant, files: Readonly<Record<string, string | null>>, message: string): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		if (text === null) {
			git(p.root, "rm", "-q", path);
			continue;
		}
		await mkdir(dirname(join(p.root, path)), { recursive: true });
		await writeFile(join(p.root, path), text);
		git(p.root, "add", path);
	}
	git(p.root, "commit", "-q", "-m", message);
	return git(p.root, "rev-parse", "HEAD");
}

/** How many jobs the tests landed, so each has a name of its own. */
let landed = 0;

/** A land as `limen land` makes one: a job's branch from HEAD with `files`, merged, and its record's marker. */
async function landJob(p: Plant, files: Readonly<Record<string, string | null>>): Promise<string> {
	landed += 1;
	const from = git(p.root, "rev-parse", "HEAD");
	git(p.root, "checkout", "-q", "-b", `limen/job-${landed}`);
	await commitFiles(p, files, `job ${landed}`);
	git(p.root, "checkout", "-q", "main");
	git(p.root, "merge", "-q", "--no-edit", `limen/job-${landed}`);
	const sha = git(p.root, "rev-parse", "HEAD");
	await writeRecord(join(p.root, ".limen", "jobs", `2026-12-02-job-${landed}`), {
		state: "done",
		landed: { sha, from, at: AT },
	});
	return sha;
}

/** The published copy of the plant at the commit `sha`: its tree renamed for the commit, its link swapped in. */
async function copyAt(p: Plant, sha: string): Promise<void> {
	const folder = p.env.LIMEN_COPY_ROOT ?? "";
	const layout = copyLayout(p.root, folder);
	await rename(join(folder, await readlink(layout.link)), join(folder, treeName(layout, sha)));
	await symlink(treeName(layout, sha), `${layout.link}.new`);
	await rename(`${layout.link}.new`, layout.link);
}

/** T-22's fixture after the hold step: covered A published, uncovered U, covered B; B's line held, main back at A. */
type Held = { readonly a: string; readonly u: string; readonly b: string; readonly branch: string };

/**
 * The plant with A, its copy's commit, then U, a hand commit of `held`, then B, a land of `after` from U; then the hold
 * step's move done by hand: B's line on U's held branch and `main` back at A. The plant's process is its coordinator.
 */
async function heldPlant(
	p: Plant,
	held: Readonly<Record<string, string>> = { "src/hand.ts": "by hand\n" },
	after: Readonly<Record<string, string>> = { "src/b.ts": "b\n" },
): Promise<Held> {
	const a = git(p.root, "rev-parse", "HEAD");
	await copyAt(p, a);
	const u = await commitFiles(p, held, "an uncovered commit");
	const b = await landJob(p, after);
	const branch = `limen/held/${u.slice(0, 12)}`;
	git(p.root, "branch", branch, b);
	git(p.root, "reset", "-q", "--hard", a);
	await registerThisProcess(p.root);
	return { a, u, b, branch };
}

/** The stable patch-id of the commit `commit`'s diff against its first parent, as the coverage rule computes it. */
function patchIdOf(p: Plant, commit: string): string {
	const options = { cwd: p.root, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } } as const;
	const diff = execFileSync("git", ["diff-tree", "-p", "--binary", "--no-renames", `${commit}^`, commit], options);
	return execFileSync("git", ["patch-id", "--stable"], { ...options, input: diff }).split(" ")[0] ?? "";
}

const replay = (p: Plant, branch: string) => limen(p, ["replay", branch]);

test("limen replay: each covered commit of the held branch is recreated on main with its patch-id and one replay trailer", async (t) => {
	const p = await fresh(t);
	const { a, u, b, branch } = await heldPlant(p);
	const run = replay(p, branch);
	assert.equal(run.status, 0, run.stderr);
	const main = git(p.root, "rev-parse", "main");
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "main^"),
			patchIdOf(p, main),
			git(p.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)", main),
			outputText(run).trim().split("\n"),
		],
		[
			a,
			patchIdOf(p, b),
			`replay ${b}`,
			[
				`recreated ${b.slice(0, 12)} as ${main.slice(0, 12)}`,
				`left ${u.slice(0, 12)}: uncovered: publication would stop at it again, so its change becomes a ticket or is dropped`,
				`main of ${p.root} moved from ${a.slice(0, 12)} to ${main.slice(0, 12)}; ${branch} stays until a person deletes it`,
			],
		],
	);
});

// R-156 Change 7: the repair of docs/seat/README.md → The owner channel → Repair of a diverged main, step by step, as
// the agents' account in a person's shell, on a main that rewrote the published land and then landed another job.
test("the repair of a diverged main takes it from diverged to covered: a held branch, main back with the checkout, and a session's replay", async (t) => {
	const p = await fresh(t);
	const published = await landJob(p, { "src/a.ts": "a\n" });
	await copyAt(p, published);
	git(p.root, "commit", "-q", "--amend", "-m", "the published land, rewritten");
	const later = await landJob(p, { "src/b.ts": "b\n" });
	await registerThisProcess(p.root);
	const judged = async (held: readonly string[]) => {
		const { markers } = await landedMarkers(p.root);
		const candidate = git(p.root, "rev-parse", "main");
		return judgeTips({ git: repositoryReader(p.root), base: published, candidate, markers, held, ownerChanges: [] });
	};
	const before = (await judged([])).blocked;
	// Step 1: the held branch at the agents' tip, named for the first commit of main past the published one.
	const tip = git(p.root, "rev-parse", "main");
	const first = git(p.root, "rev-list", "--first-parent", "--reverse", tip, `^${published}`).split("\n")[0] ?? "";
	const branch = `limen/held/${first.slice(0, 12)}`;
	git(p.root, "branch", branch, tip);
	// Step 2: main back to the published commit while it still is the tip, and the checkout with it.
	git(p.root, "update-ref", "refs/heads/main", published, tip);
	git(p.root, "update-index", "-q", "--refresh");
	git(p.root, "read-tree", "-m", "-u", tip, published);
	// Step 3: the coordinator's replay, whose move of main the hook on main lets pass.
	const run = limen(p, ["replay", branch], { env: { LIMEN_SESSION: "coordinator" } });
	const main = git(p.root, "rev-parse", "main");
	const after = await judged([first.slice(0, 12)]);
	assert.deepEqual(
		[
			before,
			run.status,
			git(p.root, "rev-parse", "main^"),
			git(p.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)", main),
			after.blocked,
			after.target,
		],
		[{ sha: published, reason: "diverged" }, 0, published, `replay ${later}`, undefined, main],
		run.stderr,
	);
});

// T-28 (3): run again, replay recreates nothing.
test("a second replay recreates nothing, exits 0 and leaves main as it was", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p);
	assert.equal(replay(p, branch).status, 0);
	const before = snapshot(p.root);
	const again = replay(p, branch);
	assert.equal(again.status, 0, again.stderr);
	assert.deepEqual(snapshot(p.root), before);
	assert.match(
		outputText(again),
		/^nothing to recreate: main of .* stays at [0-9a-f]{12}; limen\/held\/[0-9a-f]{12} stays/m,
	);
});

// T-28 (3), z. 29: nothing is lost; the held branch keeps every original, and each is on main or named.
test("replay keeps every commit of the held branch: each is on main by its patch-id or named as left, and the branch stays", async (t) => {
	const p = await fresh(t);
	const { u, b, branch } = await heldPlant(p);
	const run = replay(p, branch);
	assert.equal(run.status, 0, run.stderr);
	const onMain = git(p.root, "rev-list", "main")
		.split("\n")
		.filter((commit) => git(p.root, "rev-list", "--parents", "-n", "1", commit).split(" ").length === 2)
		.map((commit) => patchIdOf(p, commit));
	const kept = git(p.root, "rev-list", "--reverse", branch, "^main");
	assert.deepEqual(
		[kept.split("\n"), onMain.includes(patchIdOf(p, b)), outputText(run).includes(`left ${u.slice(0, 12)}: `)],
		[[u, b], true, true],
	);
});

// R-135: a recreated owner change would be a commit no land-owner record names, which publication stops at, while the
// record brings the original back through the seat sweep's owner step.
test("replay leaves an owner change that a land-owner record covers, naming the owner step", async (t) => {
	const p = await fresh(t);
	const a = git(p.root, "rev-parse", "HEAD");
	await copyAt(p, a);
	const u = await commitFiles(p, { "src/hand.ts": "by hand\n" }, "an uncovered commit");
	const owner = await commitFiles(p, { ".agents/limen/limits.json": '{"modules":{}}\n' }, "an owner change");
	const folder = copyLayout(p.root, p.env.LIMEN_COPY_ROOT ?? "").state.replace(/\.state$/, ".owner");
	await mkdir(folder);
	await writeFile(join(folder, owner), `${JSON.stringify({ version: 1, project: "repo", sha: owner, at: AT })}\n`);
	const branch = `limen/held/${u.slice(0, 12)}`;
	git(p.root, "branch", branch, owner);
	git(p.root, "reset", "-q", "--hard", a);
	await registerThisProcess(p.root);
	const run = replay(p, branch);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(
		outputText(run).includes(
			`left ${owner.slice(0, 12)}: land-owner: an owner change, which only the seat sweep's owner step brings into main, by its record`,
		),
		outputText(run),
	);
});

// T-22 (2), Check: replay with other content exits 1. U makes the file executable and B deletes it; on main without U,
// git applies B's deletion of an executable file to the plain one with a warning, so the recreated commit deletes a
// file of another mode, which its patch-id tells from B's.
test("REPLAY_PATCH_ID: replay of a commit whose recreated change differs from its original exits 1 and leaves main", async (t) => {
	const p = await fresh(t);
	await commitFiles(p, { "src/tool.sh": "echo one\n" }, "a tool");
	const a = git(p.root, "rev-parse", "HEAD");
	await copyAt(p, a);
	git(p.root, "update-index", "--chmod=+x", "src/tool.sh");
	await chmod(join(p.root, "src/tool.sh"), 0o755);
	git(p.root, "commit", "-q", "-m", "an uncovered mode change");
	const u = git(p.root, "rev-parse", "HEAD");
	const b = await landJob(p, { "src/tool.sh": null });
	const branch = `limen/held/${u.slice(0, 12)}`;
	git(p.root, "branch", branch, b);
	git(p.root, "reset", "-q", "--hard", a);
	await registerThisProcess(p.root);
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "REPLAY_PATCH_ID", before]);
});

test("REPLAY_CONFLICT: replay of a commit whose diff does not apply on main exits 1 and leaves main", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p, { "src/hand.ts": "by hand\n" }, { "src/hand.ts": "by the job\n" });
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "REPLAY_CONFLICT", before]);
});

test("UNCOMMITTED_OVERLAP: replay with an untracked file on a path it changes exits 1 and leaves main", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p);
	await mkdir(join(p.root, "src"));
	await writeFile(join(p.root, "src/b.ts"), "the coordinator's own\n");
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "UNCOMMITTED_OVERLAP", before]);
	assert.match(run.stderr, /src\/b\.ts; move them aside or restore them, then run it again/);
});

// R-134 Open point 6, R-135 Change 4: a change staged alone was met only by the read-tree after main had moved.
test("UNCOMMITTED_OVERLAP: replay with a change staged alone on a path it changes exits 1 and leaves main", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p);
	await mkdir(join(p.root, "src"));
	await writeFile(join(p.root, "src/b.ts"), "staged by the coordinator\n");
	git(p.root, "add", "src/b.ts");
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "UNCOMMITTED_OVERLAP", before]);
});

test("MAIN_NOT_CHECKED_OUT: replay in a checkout whose HEAD is another branch exits 1 and moves nothing", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p);
	git(p.root, "checkout", "-q", "-b", "elsewhere");
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "MAIN_NOT_CHECKED_OUT", before]);
});

test("HELD_BRANCH_MISSING: replay of a held branch the project does not have exits 1 and names limen status", async (t) => {
	const p = await fresh(t);
	await registerThisProcess(p.root);
	const before = snapshot(p.root);
	const run = replay(p, "limen/held/0123456789ab");
	const outcome = readOutcome(run);
	assert.deepEqual(
		[run.status, outcome.code, outcome.next, snapshot(p.root)],
		[1, "HELD_BRANCH_MISSING", "limen status", before],
	);
});

test("BAD_HELD_BRANCH: replay of a branch that is no held branch exits 2", async (t) => {
	const p = await fresh(t);
	await registerThisProcess(p.root);
	const before = snapshot(p.root);
	const run = replay(p, "main");
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [2, "BAD_HELD_BRANCH", before]);
});

// D-184 (4): replay moves main, so only the registered coordinator runs it (R-131).
test("NOT_COORDINATOR: replay by a process that does not descend from the registered coordinator exits 1", async (t) => {
	const p = await fresh(t);
	const { branch } = await heldPlant(p);
	// A coordinator whose process is gone: no process descends from a live registration.
	await writeFile(
		join(p.root, ".limen", "coordinator.json"),
		`${JSON.stringify({ root: p.root, pid: 2_147_483_646, startedAt: AT })}\n`,
	);
	const before = snapshot(p.root);
	const run = replay(p, branch);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "NOT_COORDINATOR", before]);
});

/** The owner channel's run, its forced command and its fixture for the plant: its folders and GitHub's bare repository. */
type Channel = {
	readonly remote: string;
	readonly run: () => Promise<number>;
	readonly hold: (commit: string) => Promise<number>;
};

/**
 * The owner channel of the plant's project `repo`: root's entries among its credentials, beside a token, a state folder,
 * the plant's folder of the copies, and a bare clone of the plant in GitHub's place, as after the owner's last hand push.
 */
async function ownerChannel(p: Plant): Promise<Channel> {
	const [credentials, state, remote] = [
		join(p.parent, "owner-credentials"),
		join(p.parent, "owner-state"),
		join(p.parent, "github.git"),
	];
	await mkdir(credentials);
	await mkdir(state);
	git(p.parent, "clone", "-q", "--bare", p.root, remote);
	await writeFile(join(credentials, "owner_repo.checkout"), `${p.root}\n`);
	await writeFile(join(credentials, "owner_repo.remote"), `${remote}\n`);
	await writeFile(join(credentials, "token"), "owner-channel-test-token\n", { mode: 0o600 });
	const passwd = join(p.parent, "passwd");
	await writeFile(passwd, `agents:x:${process.getuid?.() ?? 1000}:0::${p.parent}:/bin/sh\n`);
	const input = (args: readonly string[], env: NodeJS.ProcessEnv) => ({
		args,
		passwd,
		env,
		uid: 0,
		rootUid: 0,
		run: runProgram,
		unitFolder: join(p.parent, "units"),
		tokenFile: join(p.parent, "owner-token"),
		entryFolder: join(p.parent, "owner"),
		copyFolder: p.env.LIMEN_COPY_ROOT ?? "",
		stateFolder: state,
		stdin: async () => "",
		now: () => new Date(AT),
	});
	const service = { CREDENTIALS_DIRECTORY: credentials, STATE_DIRECTORY: state, PATH: process.env.PATH };
	return {
		remote,
		run: async () => (await runOwnerChannel(input(["run"], service))).code,
		hold: async (commit) =>
			(await runOwnerChannel(input(["command"], { SSH_ORIGINAL_COMMAND: `hold repo ${commit}` }))).code,
	};
}

// T-22 Check: after hold, A is published, the held branch holds U and B, main is A + B′ with patch-id(B′) = patch-id(B)
// and a coverage entry, and publication goes on.
test("T-22: after hold, the sweep and replay, GitHub's main is A then B′ with B's patch-id, and the held branch holds U and B", async (t) => {
	const p = await fresh(t);
	const channel = await ownerChannel(p);
	const a = await landJob(p, { "src/a.ts": "a\n" });
	const u = await commitFiles(p, { "src/hand.ts": "by hand\n" }, "an uncovered commit");
	const b = await landJob(p, { "src/b.ts": "b\n" });
	assert.equal(await channel.run(), 0);
	assert.equal(await channel.hold(u.slice(0, 12)), 0);
	const swept = limen(p, ["seat", "sweep"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.equal(swept.status, 0, swept.stderr);
	await registerThisProcess(p.root);
	const replayed = replay(p, `limen/held/${u.slice(0, 12)}`);
	assert.equal(replayed.status, 0, replayed.stderr);
	assert.equal(await channel.run(), 0);
	const published = git(channel.remote, "rev-parse", "main");
	const state = await readCopyState(copyLayout(p.root, p.env.LIMEN_COPY_ROOT ?? "").state);
	assert.deepEqual(
		[
			git(channel.remote, "rev-parse", "main^"),
			published,
			patchIdOf(p, published),
			git(p.root, "rev-list", "--reverse", `limen/held/${u.slice(0, 12)}`, `^${a}`).split("\n"),
			state?.blocked,
		],
		[a, git(p.root, "rev-parse", "main"), patchIdOf(p, b), [u, b], null],
	);
});

/**
 * A done job whose branch starts at the plant's HEAD with one commit of `src/later.ts`, made in a worktree that is
 * removed after the commit, and its record written by hand, as a finished job's; its id.
 */
async function laterJob(p: Plant): Promise<string> {
	const id = "2026-12-02-later-0a0b0c50";
	const branch = `limen/${id}`;
	const worktree = join(p.parent, "later");
	const base = git(p.root, "rev-parse", "HEAD");
	git(p.root, "worktree", "add", "-q", "-b", branch, worktree, base);
	await mkdir(join(worktree, "src"), { recursive: true });
	await writeFile(join(worktree, "src/later.ts"), "later\n");
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "the work of a later job");
	git(p.root, "worktree", "remove", "--force", worktree);
	await writeRecord(join(p.root, ".limen", "jobs", id), { state: "done", label: "later", branch, base });
	return id;
}

/** T-22's fixture after the owner's hold and the sweep, with a done job whose branch started after U. */
type HeldWithJob = { readonly a: string; readonly u: string; readonly job: string };

/**
 * Covered A, uncovered U, covered B, then a done job whose branch starts at B; the owner channel's run stops at U, the
 * owner holds U, and the seat sweep moves U and B onto U's held branch and `main` back to A.
 */
async function heldWithLaterJob(p: Plant, channel: Channel): Promise<HeldWithJob> {
	const a = await landJob(p, { "src/a.ts": "a\n" });
	const u = await commitFiles(p, { "src/hand.ts": "by hand\n" }, "an uncovered commit");
	await landJob(p, { "src/b.ts": "b\n" });
	const job = await laterJob(p);
	assert.equal(await channel.run(), 0);
	assert.equal(await channel.hold(u.slice(0, 12)), 0);
	const swept = limen(p, ["seat", "sweep"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.equal(swept.status, 0, swept.stderr);
	assert.equal(git(p.root, "rev-parse", "main"), a);
	return { a, u, job };
}

// R-134 Decision 14: a job whose branch started after U still landed after the hold, and its land brought U back.
test("T-22: after the hold, a land of a job whose branch started after the held commit is refused and main stays at the copy", async (t) => {
	const p = await fresh(t);
	const channel = await ownerChannel(p);
	const { a, job } = await heldWithLaterJob(p, channel);
	const run = limen(p, ["land", job]);
	assert.deepEqual([run.status, readOutcome(run).code, git(p.root, "rev-parse", "main")], [1, "HELD_COMMIT", a]);
});

// R-134 Decision 14 (a), z. 14: a job can delete the agents' held branch, so land's refusal passes; the owner channel
// keeps its own copy of the branch's name, never pruned, and covers no land that brought the held commit back.
test("T-22: with the agents' held branch deleted, a land of a job whose branch started after the held commit does not get it published", async (t) => {
	const p = await fresh(t);
	const channel = await ownerChannel(p);
	const { a, u, job } = await heldWithLaterJob(p, channel);
	assert.equal(await channel.run(), 0);
	git(p.root, "branch", "-D", "-q", `limen/held/${u.slice(0, 12)}`);
	await landable(p, job);
	const landed = limen(p, ["land", job]);
	assert.equal(landed.status, 0, landed.stderr);
	assert.equal(await channel.run(), 0);
	const state = await readCopyState(copyLayout(p.root, p.env.LIMEN_COPY_ROOT ?? "").state);
	assert.deepEqual(
		[git(channel.remote, "rev-parse", "main"), state?.blocked?.sha, state?.blocked?.reason],
		[a, u, "uncovered"],
	);
});
