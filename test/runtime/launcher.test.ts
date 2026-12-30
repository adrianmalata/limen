// src/runtime/launcher.ts: a run of Limen's CLI gives its final line, read past the text for people before it, a
// job's wrapper starts in the job's own systemd user scope, and a process tells the job's scope it runs in.
import assert from "node:assert/strict";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { jobScope, ownJobScope, runLimen } from "../../src/runtime/launcher.ts";
import { withEnvironment } from "../environment.ts";
import { fakeCgroup, jobRecord, LIMEN, scopeCalls, spawnJob, testProject, waitJob } from "../test-project.ts";

/** A stand-in for the CLI at another path, as the GitHub poller names it: a script that prints `body`'s lines. */
async function standIn(t: TestContext, body: string): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-launcher-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const path = join(folder, "limen");
	await writeFile(path, `#!${process.execPath}\n${body}\n`);
	await chmod(path, 0o755);
	return path;
}

test("T-26: a run of this package's CLI returns the final line that ends its help text, and the text with it", () => {
	const ran = runLimen(["--help"], { env: { PATH: process.env.PATH ?? "/usr/bin:/bin", NODE_NO_WARNINGS: "1" } });
	assert.deepEqual(ran.outcome, { class: "ok", code: null, next: null });
	assert.match(ran.output.stdout, /^ {2}limen spawn <role> /m);
});

test("T-26: a run of a CLI at another path reads its final line past the text before it", async (t) => {
	const cli = await standIn(
		t,
		'console.log("said first");\nconsole.log(JSON.stringify({ class: "ok", code: null, next: "limen status" }));',
	);
	const ran = runLimen(["status"], { cli });
	assert.deepEqual(
		[ran.outcome, ran.output.stdout],
		[
			{ class: "ok", code: null, next: "limen status" },
			`said first\n{"class":"ok","code":null,"next":"limen status"}\n`,
		],
	);
});

test("T-26: a run whose process left no final line is an internal failure, which the caller sees as a failed run", async (t) => {
	const cli = await standIn(t, 'console.error("sudo: a password is required");\nprocess.exitCode = 1;');
	const ran = runLimen(["github", "ensure"], { cli });
	assert.deepEqual(
		[ran.outcome, ran.output.stderr],
		[{ class: "internal", code: "INTERNAL", next: null }, "sudo: a password is required\n"],
	);
});

// A-029: the wrapper leaves the spawner's cgroup (a coordinator's Herdr pane), so --prepare, the engine, its tools and
// whatever they detach run in the job's scope, which the job's end stops. D-310: under contention the scope gives way
// to a coordinator's, which keeps systemd's default weight of 100 (test/seat/coordinator.test.ts).
test("a spawned job's wrapper starts in its own systemd user scope limen-job-<id>.scope, which its record names", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say in its scope");
	assert.equal(waitJob(p, id), "done");
	const unit = `limen-job-${id}.scope`;
	assert.deepEqual(
		[scopeCalls(p, "systemd-run").filter((words) => words.includes(unit)), jobRecord(p, id)?.scope?.cgroup],
		[
			[`--user --scope --quiet --collect --unit=${unit} --property=CPUWeight=20 -- ${process.execPath} ${LIMEN}`],
			fakeCgroup(unit),
		],
	);
});

// T-25 (1): the coordinator's function and the seat sweep's SWEEP_IN_JOB ask one owner whether the caller is a job's.
test("ownJobScope names the job's scope this process's cgroup lies in, and nothing for a cgroup outside every job's scope", (t) => {
	const scope = jobScope("2026-12-02-runner-5e6f7a8b");
	withEnvironment(t, { LIMEN_CGROUP: `${fakeCgroup(scope)}/inner` });
	const inJob = ownJobScope();
	process.env.LIMEN_CGROUP = fakeCgroup("limen-run-1a2b3c4d.scope");
	assert.deepEqual([inJob, ownJobScope()], [scope, undefined]);
});
