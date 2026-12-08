// src/job/spawning.ts: the versions a spawn records, those of the engine read from root's install (D-178 (4)), two
// spawns of one project whose checks both ran before either wrote (A-014), a review whose branch gained a newer job in
// between (R-064), a review spawned from a coordinator session past the hook on main (A-101), an in-process review of a
// branch no record names (R-181), in a plant in the OS temporary folder, and the cause the wait for a wrapper's
// handshake names (A-099).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdirSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { readRecord } from "../../src/job/record.ts";
import { capturedVersions, checkedSpawn, startChecked, waitForHandshake } from "../../src/job/spawning.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import type { ProcessEnd, ScopedProcess } from "../../src/platform/platform.ts";
import { mainGuardState } from "../../src/project/main-guard.ts";
import { withEnvironment } from "../environment.ts";
import {
	CLAUDE_CODE_VERSION,
	engineInstallRoot,
	fakeSystemd,
	git,
	jobDir,
	jobRecord,
	plant,
	release,
	republish,
	waitJob,
	writeLimits,
	writeRecord,
} from "../plant.ts";

// D-178 (4): the versions come from the package.json files of root's install, so no process starts for them,
// and the fake engine, which prints 0.0.0-test when run with --version, is not run.
test("the versions of Pi, the bridge and Claude Code come from their package.json files in root's install, with no process started and no pi or node on PATH", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0", PATH: join(made, "none") });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} ${CLAUDE_CODE_VERSION}\n`,
	);
});

// T-01, R-049 review round 2, note 3 (D-092): the versions are a side channel, so a read that fails says why in the
// record and never rejects the promise, which a spawn starts before it awaits it.
test("a package of root's install whose package.json cannot be read is recorded as unreadable with the error's code, and the versions still resolve", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	const manifest = join(engineInstallAt(root).claudeCode, "package.json");
	await rm(manifest);
	await mkdir(manifest);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} unreadable (EISDIR)\n`,
	);
});

test("a package of root's install whose package.json is missing is recorded as unavailable", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine", ["bridge"]);
	await rm(join(engineInstallAt(root).claudeCode, "package.json"));
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} unavailable\n${CLAUDE_CODE.package} unavailable\n`,
	);
});

// A-014, T-38 (2): a free job slot is a fact the spawn's validate holds and its apply reads again under the jobs lock,
// so of two spawns that both found the one slot free, the one that writes second finds the first one's job and writes
// nothing. The first job blocks until the end, so it still holds its slot at the second one's re-check; before R-062 a
// spawn held no such fact, and both started.
test("two spawns of one project checked before either writes while one job slot is free start one job, and the second ends in STATE_CHANGED", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await writeLimits(p.root, { maxJobs: 1 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	// The routes of a coordinator's shell stay out, so the job's wake goes to the origin of a plain shell.
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		HERDR_TAB_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_GROUP_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["block"] };
	const again = "limen spawn block";
	const first = await checkedSpawn(request, p.root, quiet, { again });
	const second = await checkedSpawn(request, p.root, quiet, { again });
	const started = await startChecked(first);
	await assert.rejects(startChecked(second), {
		class: "transient",
		code: "STATE_CHANGED",
		message: `the job slots of ${p.root} changed since the command checked it, so it wrote nothing; run it again`,
		next: again,
	});
	const id = started.ids?.job ?? "";
	assert.deepEqual(readdirSync(join(p.root, ".limen", "jobs")), [id]);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
});

// R-064 Decision 12 (3), T-38 (2): the reviewed job is a fact the review's validate holds, so a job a `continue` creates
// on the branch after the checks, whose criteria the review would then miss, ends it before its first write.
test("a review whose branch gains a newer job between its checks and its writes ends in STATE_CHANGED and writes nothing", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	git(p.root, "branch", "feature");
	const worker = { state: "done", role: "worker", branch: "feature" } as const;
	await writeRecord(jobDir(p, "2026-12-04-worker-1a2b3c4d"), { ...worker, startedAt: "2026-12-04T10:00:00.000Z" });
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const again = "limen spawn --review --branch feature review";
	const checked = await checkedSpawn({ task: ["review"], review: true, branch: "feature" }, p.root, quiet, { again });
	await writeRecord(jobDir(p, "2026-12-04-worker-5e6f7a8b"), { ...worker, startedAt: "2026-12-04T11:00:00.000Z" });
	await assert.rejects(startChecked(checked), {
		class: "transient",
		code: "STATE_CHANGED",
		message:
			"the reviewed job of branch feature changed since the command checked it, so it wrote nothing; run it again",
		next: again,
	});
	assert.deepEqual(readdirSync(join(p.root, ".limen", "jobs")).sort(), [
		"2026-12-04-worker-1a2b3c4d",
		"2026-12-04-worker-5e6f7a8b",
	]);
});

// A-101: a review's worktree is a detached one at the candidate's tip, which the spawn's process in the main checkout
// writes; in a coordinator session's process the hook on main that `limen init` installed refused that write before
// R-170, so the spawn failed with GIT_FAILED and no review started.
test("A-101: a review spawned from a coordinator session with the hook on main installed makes its detached worktree at the candidate and starts", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const candidate = git(p.root, "commit-tree", "-p", "main", "-m", "the candidate's work", "main^{tree}");
	git(p.root, "branch", "feature", candidate);
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_SESSION: "coordinator",
		LIMEN_MAIN_BY: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["say reviewed"], review: true, branch: "feature" };
	const checked = await checkedSpawn(request, p.root, quiet, { again: "limen spawn --review --branch feature" });
	const id = (await startChecked(checked)).ids?.job ?? "";
	const worktree = jobRecord(p, id)?.worktree ?? "";
	assert.deepEqual(
		[mainGuardState(p.root).state, git(worktree, "rev-parse", "HEAD"), waitJob(p, id)],
		["installed", candidate, "done"],
	);
});

// R-064 Decision 1, R-162 Decision 3: a branch no job's record names, as a GitHub pull request's, gets Limen's fixed
// judgments alone and has no run to wait for; since R-181 only an in-process caller reviews a branch by its name.
test("an in-process review of a branch no job's record names, as a GitHub review's, starts and records AC-tests alone, no ticket and no commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const candidate = git(p.root, "commit-tree", "-p", "main", "-m", "the pull request's work", "main^{tree}");
	git(p.root, "branch", "feature", candidate);
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["say reviewed"], review: true, branch: "feature" };
	const checked = await checkedSpawn(request, p.root, quiet, { again: null });
	const id = (await startChecked(checked)).ids?.job ?? "";
	const record = jobRecord(p, id) ?? {};
	assert.deepEqual(
		[
			waitJob(p, id),
			jobRecord(p, id)?.criteria?.map(({ id: one }) => one),
			"ticket" in record,
			"criteriaCommit" in record,
		],
		["done", ["AC-tests"], false, false],
	);
});

/**
 * A starting job's folder in the OS temporary folder, removed after the test, with the tests' systemd first on PATH, so
 * the job's end reaches no systemd of the machine; its record is the one a spawn writes before it starts the wrapper.
 */
async function startingJob(t: TestContext): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-handshake-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	withEnvironment(t, await fakeSystemd(folder));
	const job = join(folder, "job");
	await writeRecord(job, { state: "starting" });
	return job;
}

/**
 * A stand-in for a job's wrapper that never hands shake: a Node process detached into a process group of its own, as a
 * wrapper's start makes one, that runs `setup` and then waits, with no handler of its own for a TERM.
 */
function standIn(t: TestContext, setup = ""): ScopedProcess {
	const child = spawn(process.execPath, ["-e", `${setup}\nsetInterval(() => {}, 1 << 30);`], {
		detached: true,
		stdio: "ignore",
	});
	// A pid of 0 would make the group signals below reach the test's own process group.
	if (child.pid === undefined) {
		throw new Error("the stand-in for the wrapper did not start");
	}
	t.after(() => child.kill("SIGKILL"));
	const ended = once(child, "exit").then(([code, signal]): ProcessEnd => ({ code, signal }));
	return { pid: child.pid, ended };
}

/** The job's state with its failure's kind and detail. */
async function failure(job: string): Promise<readonly unknown[]> {
	const record = await readRecord(job);
	return [record?.state, record?.failure?.kind, record?.failure?.detail];
}

// A-099: at the bound Limen's own TERM ends the wrapper, and before R-161 the message was built from that end, "it ended
// with SIGTERM", as for a TERM from outside. The bound is the third argument here, so no test waits the spawn's own.
test("WRAPPER_NOT_READY: a wrapper still starting at the bound fails naming the bound, not the end of Limen's own TERM", async (t) => {
	const job = await startingJob(t);
	const cause = "it did not leave starting within 0.3 s";
	await assert.rejects(waitForHandshake(job, standIn(t), 300), {
		class: "environment",
		code: "WRAPPER_NOT_READY",
		message: `detached wrapper did not start (${cause}); inspect the job record`,
	});
	assert.deepEqual(await failure(job), ["failed", "launch", `detached wrapper did not become ready (${cause})`]);
});

// A-099: a TERM from outside, a stop's or a sweep's, ends the wrapper's group before the bound; the end is caught at once,
// and the message says it came before the handshake, so it cannot be read as the bound's.
test("WRAPPER_NOT_READY: a wrapper whose group a TERM from outside ends before its handshake fails naming that end", async (t) => {
	const job = await startingJob(t);
	const wrapper = standIn(t);
	const waited = waitForHandshake(job, wrapper);
	process.kill(-wrapper.pid, "SIGTERM");
	const cause = "it ended with SIGTERM before its handshake";
	await assert.rejects(waited, {
		class: "environment",
		code: "WRAPPER_NOT_READY",
		message: `detached wrapper did not start (${cause}); inspect the job record`,
	});
	assert.deepEqual(await failure(job), ["failed", "launch", `detached wrapper did not become ready (${cause})`]);
});

// The end the wrapper gives itself was named before R-161 too: the message keeps it.
test("WRAPPER_NOT_READY: a wrapper that exits before its handshake fails naming its exit code", async (t) => {
	const job = await startingJob(t);
	const exited = /^detached wrapper did not (?:start|become ready) \(it ended with exit code 3\b/;
	await assert.rejects(waitForHandshake(job, standIn(t, "process.exit(3);")), (error: unknown) => {
		assert.ok(error instanceof Error && "code" in error && error.code === "WRAPPER_NOT_READY");
		assert.match(error.message, exited);
		return true;
	});
	const [state, kind, detail] = await failure(job);
	assert.deepEqual([state, kind], ["failed", "launch"]);
	assert.match(String(detail), exited);
});
