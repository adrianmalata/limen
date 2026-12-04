// src/job/spawning.ts: the versions a spawn records, those of the engine read from root's install (D-178 (4)), and two
// spawns of one project whose checks both ran before either wrote (A-014), and a review whose branch gained a newer job
// in between (R-064), in a plant in the OS temporary folder.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { capturedVersions, checkedSpawn, startChecked } from "../../src/job/spawning.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { withEnvironment } from "../environment.ts";
import {
	CLAUDE_CODE_VERSION,
	engineInstallRoot,
	git,
	jobDir,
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
