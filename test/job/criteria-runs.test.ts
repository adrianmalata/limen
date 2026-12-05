// src/job/criteria-runs.ts: Limen's own run of a done job's Check criteria and of the project's gate command at the
// job's tip (A-031 (3), (6), (7), R-159): each ID in a scope of its own outside the job's, in a worktree of its own at
// the tip, with its time limit, an environment built from the allow-list and its output in a file of the job folder,
// and the results in the record.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import type { JobRecord } from "../../src/job/record.ts";
import { platform } from "../../src/platform/platform.ts";
import { outputText } from "../final-line.ts";
import {
	git,
	jobDir,
	jobRecord,
	limen,
	type Plant,
	plant,
	type RunOptions,
	republish,
	scopeCalls,
	spawnJob,
	startedJob,
	until,
	waitJob,
	writeLimits,
} from "../plant.ts";

/** The fixture ticket of the runner's tests, whose `## Acceptance` holds Check criteria (R-159 Decision 13). */
const CHECKED = "spec/features/active/F002-checked/ticket.md";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** Commits the fixture ticket with `acceptance` as its lines, then publishes main, as a spawn reads the copy's. */
async function checkedTicket(p: Plant, acceptance: readonly string[]): Promise<void> {
	await mkdir(join(p.root, dirname(CHECKED)), { recursive: true });
	const head = "---\nopened: 2026-12-05\n---\n\n# F002 · Limen runs the checks\n\n## Outcome\n\nIt runs.\n";
	await writeFile(join(p.root, CHECKED), `${head}\n## Acceptance\n\n${acceptance.join("\n")}\n`);
	git(p.root, "add", "-A");
	git(p.root, "commit", "-qm", "the checked ticket");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** A worker of the fixture ticket that commits and ends done, waited for with its run; its id. */
function doneWorker(p: Plant, options: RunOptions = {}): string {
	const id = spawnJob(p, `commit\nsay done\nTicket: ${CHECKED}`, [], options);
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** The one run the record of job `id` holds, which the test needs. */
function onlyRun(p: Plant, id: string): NonNullable<JobRecord["criteriaRuns"]>[number] {
	const runs = jobRecord(p, id)?.criteriaRuns ?? [];
	assert.equal(runs.length, 1, JSON.stringify(jobRecord(p, id)));
	const [run] = runs;
	assert.ok(run);
	return run;
}

/** The tip of the branch of job `id`. */
function tipOf(p: Plant, id: string): string {
	return git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
}

/** The full output of the ID `id` of the run at `tip` of the job `job`, as the file of its job folder holds it. */
function wholeOutput(p: Plant, job: string, tip: string, id: string): string {
	return readFileSync(join(jobDir(p, job), "criteria-runs", tip.slice(0, 12), id), "utf8");
}

// A-031 (3), (6), (7), R-159 Decisions 2, 4, 5 and 8: the run starts at the job's end, takes the ticket's Checks in the
// order of their IDs' numbers, then the gate, each in a scope of its own, in a worktree at the tip that is not the job's.
test("limen criteria: a worker's done end runs each Check in ID order, then the gate as AC-gate, at its tip in a worktree of its own, each in its own scope", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, [
		"- AC-1 Judgment: It reads well.",
		"- AC-10 Check: `echo tenth; exit 3`",
		"- AC-2 Check: `git rev-parse HEAD; pwd`",
	]);
	const id = doneWorker(p);
	const tip = tipOf(p, id);
	const run = onlyRun(p, id);
	const [second, tenth, gate] = run.results;
	const [head, where] = (second?.tail ?? "").split("\n");
	const scoped = scopeCalls(p, "systemd-run").filter((line) => / -- \/bin\/sh -c /.test(line));
	const units = scoped.map((line) => /--unit=(\S+)/.exec(line)?.[1]);
	assert.deepEqual(
		{
			tip: run.tip,
			outcome: run.outcome,
			reason: run.reason,
			results: run.results.map((result) => [result.id, result.command, result.exit, result.signal, result.timedOut]),
			head,
			own: where !== jobRecord(p, id)?.worktree && /\/\.repo-limen-worktrees\/\.criteria-/.test(where ?? ""),
			tenth: tenth?.tail,
			gate: [gate?.tail, gate?.cut],
			runner: [/^limen-run-[0-9a-f]{8}\.scope$/.test(run.runner.unit), run.runner.starts],
			scopes: [
				units.length,
				new Set(units).size,
				units.every((unit) => /^limen-run-[0-9a-f]{8}\.scope$/.test(unit ?? "")),
			],
			started: scopeCalls(p, "systemd-run").some((line) => line.includes(`--unit=${run.runner.unit} `)),
			left: git(p.root, "worktree", "list").includes(".criteria-"),
		},
		{
			tip,
			outcome: "failed",
			reason: null,
			results: [
				["AC-2", "git rev-parse HEAD; pwd", 0, null, false],
				["AC-10", "echo tenth; exit 3", 3, null, false],
				["AC-gate", "true", 0, null, false],
			],
			head: tip,
			own: true,
			tenth: "tenth",
			gate: ["", { lines: 0, bytes: 0 }],
			runner: [true, 1],
			scopes: [3, 3, true],
			started: true,
			left: false,
		},
	);
});

// R-159 Decision 8, T-10: the record holds a counted tail; the whole is a file of the job folder that `limen show` names.
test("the record holds the last 20 lines or 4 KiB of an ID's output, whichever is less, with the lines and bytes cut, and the file holds the whole", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, [
		"- AC-1 Check: `seq 1 25`",
		"- AC-2 Check: `for i in 1 2 3 4 5 6 7 8 9 10; do printf '%01000d\\n' 0; done`",
	]);
	const id = doneWorker(p);
	const tip = tipOf(p, id);
	const [lines, bytes] = onlyRun(p, id).results;
	const zeros = `${"0".repeat(1000)}\n`;
	assert.deepEqual(
		{
			lines: [lines?.tail, lines?.cut],
			bytes: [bytes?.tail, bytes?.cut],
			whole: [wholeOutput(p, id, tip, "AC-1"), wholeOutput(p, id, tip, "AC-2")],
		},
		{
			lines: [Array.from({ length: 20 }, (_, n) => String(n + 6)).join("\n"), { lines: 5, bytes: 10 }],
			bytes: [`${"0".repeat(91)}\n${zeros.repeat(4).trimEnd()}`, { lines: 5, bytes: 5914 }],
			whole: [`${Array.from({ length: 25 }, (_, n) => String(n + 1)).join("\n")}\n`, zeros.repeat(10)],
		},
	);
});

// A-059, R-159 Decisions 5 and 7: a Check's time limit is its own; the end of its scope reaches what it detached.
test("a Check that outlives its time limit is timed out with its whole scope, a child it detached with setsid included, and counts as failed", async (t) => {
	const p = await fresh(t);
	const pidFile = join(p.parent, "detached.pid");
	await checkedTicket(p, [
		`- AC-1 Check [timeout: 1m]: \`setsid sh -c 'echo $$ > ${pidFile}; exec sleep 600' & sleep 600\``,
	]);
	// One minute of a time limit lasts a second here, and the grace between its TERM and its KILL 200 ms.
	const id = doneWorker(p, { env: { LIMEN_CRITERIA_MINUTE_MS: "1000", LIMEN_STOP_GRACE_MS: "200" } });
	const [result] = onlyRun(p, id).results;
	const detached = Number(readFileSync(pidFile, "utf8").trim());
	assert.deepEqual(
		{
			outcome: onlyRun(p, id).outcome,
			result: [result?.id, result?.exit, result?.signal, result?.timedOut],
			detached: (await platform.processInfo(detached)).kind,
		},
		{ outcome: "failed", result: ["AC-1", null, "SIGTERM", true], detached: "absent" },
	);
});

// T-03, R-159 Decision 1 and Migration: the gate command is a setting with no default, so a run without one has no
// result for AC-gate, which names the file and the field; the ticket's Checks still run.
test("a run whose project's limits file sets no gateCommand runs each Check and records not run, naming AC-gate, the file and the field", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, { gateCommand: undefined });
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const id = doneWorker(p);
	const run = onlyRun(p, id);
	assert.deepEqual([run.outcome, run.results.map((result) => [result.id, result.exit])], ["not run", [["AC-1", 0]]]);
	assert.match(
		run.reason ?? "",
		/^AC-gate not run: \S+\/\.agents\/limen\/limits\.json sets no gateCommand; the owner sets gateCommand, /,
	);
});

/** The names of the environment a run's AC-1 printed with `env`, one per line, sorted, and its TMPDIR's value. */
function printedEnvironment(p: Plant, job: string): { readonly names: string[]; readonly temporary: string } {
	const lines = wholeOutput(p, job, tipOf(p, job), "AC-1").trimEnd().split("\n");
	const names = lines.map((line) => line.slice(0, line.indexOf("=")));
	const temporary = lines.find((line) => line.startsWith("TMPDIR="))?.slice("TMPDIR=".length) ?? "";
	return { names: [...new Set(names)].sort(), temporary };
}

// R-159 Decision 6, R-087 (c): the run's environment is the engine's, built from the allow-list, so whoever ended the
// job, its wrapper in the job's scope or `limen stop` in the coordinator's, the Checks see the same names.
test("a run's environment comes from the allow-list, with the same names after the wrapper's end and after limen stop's, and a TMPDIR of its own", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `env`"]);
	// The stop's grace, a test knob, reaches both runs, so the names both print can be the same.
	const spawner = { R159_SPAWNER_NAME: "kept out", SHELL: "/bin/zsh", LIMEN_STOP_GRACE_MS: "200" };
	// The job the stop ends runs first, since a worker spawn refuses while a finished job holds unlanded work (A-001).
	const held = { env: { ...spawner, LIMEN_END_GATE: join(p.parent, "end-gate") } };
	const stopped = spawnJob(p, `commit\nblock\nTicket: ${CHECKED}`, [], held);
	await until(jobDir(p, stopped), () => existsSync(join(jobDir(p, stopped), "fake-blocked-1")), t.signal);
	const ended = doneWorker(p, { env: spawner });
	const stop = limen(p, ["stop", stopped, "done: accepted"], { env: spawner });
	assert.equal(stop.status, 0, `${outputText(stop)}${stop.stderr}`);
	assert.equal(waitJob(p, stopped), "done");
	const [wrapper, stopper] = [printedEnvironment(p, ended), printedEnvironment(p, stopped)];
	const kept = ["R159_SPAWNER_NAME", "SHELL", "LIMEN_JOB", "LIMEN_JOB_ID", "LIMEN_JOB_DIR", "LIMEN_CONTEXT_ROOT"];
	assert.deepEqual(
		{
			same: wrapper.names.join(" ") === stopper.names.join(" "),
			out: kept.filter((name) => wrapper.names.includes(name) || stopper.names.includes(name)),
			in: ["HOME", "PATH", "GIT_TERMINAL_PROMPT", "TMPDIR"].every((name) => wrapper.names.includes(name)),
			temporary: [wrapper.temporary, stopper.temporary].map(
				(path) => path !== "" && !path.startsWith(jobDir(p, ended)) && !path.startsWith(jobDir(p, stopped)),
			),
		},
		{ same: true, out: [], in: true, temporary: [true, true] },
		JSON.stringify({ wrapper, stopper }),
	);
});

// R-159 Decision 2, A-031 (7): a run with exit codes is final for its tip, so a continuation that ends done at the tip
// its parent's run ran at runs nothing and records that run, naming the parent.
test("a continuation that ends done at the tip of its parent's finished run records that run with its job and starts no runner", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const parent = doneWorker(p);
	const runners = () => scopeCalls(p, "systemd-run").filter((line) => / criteria /.test(line)).length;
	const before = runners();
	const child = startedJob(limen(p, ["continue", parent, "say again"]));
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual(
		[jobRecord(p, child)?.criteriaRuns, runners()],
		[[{ ...onlyRun(p, parent), copiedFrom: parent }], before],
	);
});
