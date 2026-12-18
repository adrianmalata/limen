// src/runtime/job-setup.ts: the setup a job's wrapper runs before its engine: no prune, then the project's --prepare.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { arrayOf, string } from "../../src/boundary.ts";
import { ENVIRONMENT, engineEnvironment } from "../../src/config.ts";
import { setUpJob } from "../../src/runtime/job-setup.ts";
import { checkedJson } from "../checked-json.ts";
import { withEnvironment } from "../environment.ts";
import {
	jobFile,
	jobRecord,
	repository,
	republish,
	spawnJob,
	testCopyRoot,
	testProject,
	waitJob,
	writeLimits,
} from "../test-project.ts";

// R-087 (c): the prepare command is the project's code, as the engine's tools are, so it runs with what the engine
// gets.
test("the prepare command runs with the engine's environment, with no Herdr name and no transport name only the wrapper reads", async (t) => {
	const folder = await mkdtemp(join(tmpdir(), "limen-job-setup-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const [project, job, names] = [join(folder, "project"), join(folder, "job"), join(folder, "prepare-names.json")];
	await Promise.all([repository(project), mkdir(job)]);
	// The setup reads the limits file of the project's published copy (R-137).
	await republish(project, await testCopyRoot(t));
	const record = `require("node:fs").writeFileSync(${JSON.stringify(names)}, JSON.stringify(Object.keys(process.env)))`;
	// The wrapper's environment: what its spawner passed, its Herdr pane among it.
	withEnvironment(t, {
		HERDR_ENV: "1",
		HERDR_PANE_ID: "pane",
		LIMEN_JOB_DIR: job,
		LIMEN_WORKTREE: project,
		LIMEN_LABEL: "setup",
		LIMEN_INTERNAL_RUN: "1",
		LIMEN_JOB_ID: "job-setup",
		LIMEN_CONTEXT_ROOT: project,
		LIMEN_SETUP: "1",
		LIMEN_SETUP_PREPARE: `${JSON.stringify(process.execPath)} -e ${JSON.stringify(record)}`,
	});
	await setUpJob(job, project, engineEnvironment(process.env, { LIMEN_JOB: "1", LIMEN_JOB_ID: "job-setup" }));
	const got = checkedJson(names, readFileSync(names, "utf8"), arrayOf(string));
	const wrapperNames = Object.entries(ENVIRONMENT).flatMap(([name, entry]) =>
		entry.kind === "transport" && entry.reader === "wrapper" ? [name] : [],
	);
	assert.deepEqual(
		[
			got.filter((name) => name.startsWith("HERDR_") || wrapperNames.includes(name)),
			["LIMEN_JOB", "LIMEN_JOB_ID", "LIMEN_CONTEXT_ROOT"].filter((name) => !got.includes(name)),
		],
		[[], []],
	);
});

// T-10: the prepare limit of the registry, which the limits file's `prepare` replaces, here with 1 s.
test("a prepare command that outlives the prepare limit is ended, and the job's log says it timed out", async (t) => {
	const folder = await mkdtemp(join(tmpdir(), "limen-job-setup-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const [project, job] = [join(folder, "project"), join(folder, "job")];
	await Promise.all([repository(project), mkdir(job)]);
	await writeLimits(project, { prepare: "1s" });
	await republish(project, await testCopyRoot(t));
	withEnvironment(t, {
		LIMEN_JOB_DIR: job,
		LIMEN_WORKTREE: project,
		LIMEN_LABEL: "setup",
		LIMEN_INTERNAL_RUN: "1",
		LIMEN_JOB_ID: "job-setup",
		LIMEN_CONTEXT_ROOT: project,
		LIMEN_SETUP: "1",
		LIMEN_SETUP_PREPARE: "exec sleep 30",
	});
	await setUpJob(job, project, engineEnvironment(process.env, { LIMEN_JOB: "1", LIMEN_JOB_ID: "job-setup" }));
	assert.match(readFileSync(join(job, "log"), "utf8"), /prepare failed: timed out after 1 s/);
});

// D-097 (4) (c), T-26 (2): before R-101 every spawn's setup pruned the project, so the sweep was not prune's one caller.
test("a spawn's setup prunes nothing: a finished job's clean worktree stays, and the new job's log has no prune line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const finished = spawnJob(p, "say clean");
	assert.equal(waitJob(p, finished), "done");
	const next = spawnJob(p, "say next");
	assert.equal(waitJob(p, next), "done");
	assert.deepEqual(
		[existsSync(jobRecord(p, finished)?.worktree ?? ""), jobFile(p, next, "log").includes("prune")],
		[true, false],
	);
});
