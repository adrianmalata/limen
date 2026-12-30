// src/job/criteria-runs.ts: Limen's own run of a done job's Checks and of the project's gate at the job's tip.
import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { isTerminal } from "../../src/job/job.ts";
import type { JobRecord } from "../../src/job/record.ts";
import { platform } from "../../src/platform/platform.ts";
import { worktreeRootOf } from "../../src/runtime/pruning.ts";
import { outputText } from "../final-line.ts";
import {
	advanceClock,
	breakClock,
	fresh,
	git,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	type RunOptions,
	registerThisProcess,
	release,
	republish,
	scopeCalls,
	spawnJob,
	start,
	startedJob,
	type TestProject,
	until,
	waitJob,
	writeLimits,
} from "../test-project.ts";

/** The line of a wrapper that waits at the end gate LIMEN_END_GATE (D-029) once its engine ended. */
const END_GATE_LINE = "engine ended; waiting for the test gate";
/** One minute of a Check's time limit, which a test passes by a move of the project's clock (R-265). */
const MINUTE_MS = 60_000;

/** The fixture ticket of the runner's tests, whose `## Acceptance` holds Check criteria (R-159 Decision 13). */
const CHECKED = "spec/features/active/F002-checked/ticket.md";

/** Commits the fixture ticket with `acceptance` as its lines, then publishes main, as a spawn reads the copy's. */
async function checkedTicket(p: TestProject, acceptance: readonly string[]): Promise<void> {
	await mkdir(join(p.root, dirname(CHECKED)), { recursive: true });
	const head = "---\nopened: 2026-12-05\n---\n\n# F002 · Limen runs the checks\n\n## Outcome\n\nIt runs.\n";
	await writeFile(join(p.root, CHECKED), `${head}\n## Acceptance\n\n${acceptance.join("\n")}\n`);
	git(p.root, "add", "-A");
	git(p.root, "commit", "-qm", "the checked ticket");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** A worker of the fixture ticket that commits and ends done, waited for with its run; its id. */
function doneWorker(p: TestProject, options: RunOptions = {}): string {
	const id = spawnJob(p, `commit\nsay done\nTicket: ${CHECKED}`, [], options);
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** The one run the record of job `id` holds, which the test needs. */
function onlyRun(p: TestProject, id: string): NonNullable<JobRecord["criteriaRuns"]>[number] {
	const runs = jobRecord(p, id)?.criteriaRuns ?? [];
	assert.equal(runs.length, 1, JSON.stringify(jobRecord(p, id)));
	const [run] = runs;
	assert.ok(run);
	return run;
}

/** The tip of the branch of job `id`. */
function tipOf(p: TestProject, id: string): string {
	return git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
}

/** The full output of the ID `id` of the run at `tip` of the job `job`, as the file of its job folder holds it. */
function wholeOutput(p: TestProject, job: string, tip: string, id: string): string {
	return readFileSync(join(jobDir(p, job), "criteria-runs", tip.slice(0, 12), id), "utf8");
}

// A-031 (3), (6), (7), R-159 Decisions 2, 4, 5 and 8: the run starts at the job's end, takes the ticket's Checks in the
// order of their IDs' numbers, then the gate, each in a scope of its own, in a worktree at the tip that is not the job's.
// D-310: under contention the runner's scope and each of theirs give way to a coordinator's on the CPU.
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
	const runner = scopeCalls(p, "systemd-run").find((line) => line.includes(`--unit=${run.runner.unit} `));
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
			started: runner !== undefined,
			weighted: [runner, ...scoped].map((line) => line?.includes(" --property=CPUWeight=20 -- ")),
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
			weighted: [true, true, true, true],
			left: false,
		},
	);
});

// R-236 Decision 4: the delete of a run's moved worktree failed with no word, and the folder stayed beside the worktrees.
test("a run whose moved worktree cannot be deleted names it in the job's log, and its outcome stands", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root deletes a file whatever the folder's mode");
		return;
	}
	const p = await fresh(t);
	// The Check leaves a folder in the run's worktree that the delete cannot empty.
	await checkedTicket(p, ["- AC-1 Check: `mkdir held && touch held/file && chmod 500 held`"]);
	const worktrees = worktreeRootOf(p.root);
	let id: string;
	try {
		id = doneWorker(p);
	} finally {
		for (const name of existsSync(worktrees) ? readdirSync(worktrees) : []) {
			if (existsSync(join(worktrees, name, "held"))) {
				chmodSync(join(worktrees, name, "held"), 0o755);
			}
		}
	}
	const log = jobFile(p, id, "log");
	assert.deepEqual(
		{
			outcome: onlyRun(p, id).outcome,
			line: /^\[limen [^\]]+\] moved worktree: EACCES: permission denied, \S+ .+\.pruned-.+$/m.test(log),
		},
		{ outcome: "passed", line: true },
		log,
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

/**
 * The job of `p` once a worker of the fixture ticket that commits and ends done was spawned and the Check of its run
 * wrote `pidFile` in `marks`, a folder of its own: the runner arms a Check's time limit on the project's clock before
 * the Check starts, so a move of the clock after that file passes the limit (R-265). The job's wrapper has ended its
 * engine, whose limits are no longer armed.
 */
async function checkRunning(p: TestProject, marks: string, pidFile: string, signal: AbortSignal): Promise<string> {
	const id = spawnJob(p, `commit\nsay done\nTicket: ${CHECKED}`);
	await until(marks, () => existsSync(pidFile), signal);
	return id;
}

/** The unit of the scope of the run's one Check, which the tests' systemd-run logged at its start. */
function checkUnit(p: TestProject): string | undefined {
	const check = scopeCalls(p, "systemd-run").find((line) => / -- \/bin\/sh -c /.test(line)) ?? "";
	return /--unit=(\S+)/.exec(check)?.[1];
}

// A-059, R-159 Decisions 5 and 7: a Check's time limit is its own; the end of its scope reaches what it detached.
test("a Check that outlives its time limit is timed out with its whole scope, a child it detached with setsid included, and counts as failed", async (t) => {
	const p = await fresh(t);
	const marks = join(p.parent, "marks");
	await mkdir(marks);
	const pidFile = join(marks, "detached.pid");
	await checkedTicket(p, [
		`- AC-1 Check [timeout: 1m]: \`setsid sh -c 'echo $$ > ${pidFile}; exec sleep 600' & sleep 600\``,
	]);
	// One minute's move passes the Check's own limit, which the default of 30 minutes would outlast; the Check and the
	// child it detached end on the TERM, so the grace before the KILL (R-264) is not waited for. The Check ran for less
	// than the minute the move passed, so a limit back on the machine's time fails the test (R-266 Decision 2 (a)).
	const id = await checkRunning(p, marks, pidFile, t.signal);
	await advanceClock(p, MINUTE_MS);
	assert.equal(waitJob(p, id), "done");
	const [result] = onlyRun(p, id).results;
	const detached = Number(readFileSync(pidFile, "utf8").trim());
	assert.deepEqual(
		{
			outcome: onlyRun(p, id).outcome,
			result: [result?.id, result?.exit, result?.signal, result?.timedOut],
			detached: (await platform.processInfo(detached)).kind,
			withinTheMinute: (result?.ms ?? MINUTE_MS) < MINUTE_MS,
		},
		{ outcome: "failed", result: ["AC-1", null, "SIGTERM", true], detached: "absent", withinTheMinute: true },
		`the Check ran ${result?.ms} ms`,
	);
});

// R-264 Decision 5 (b): a clock that failed in the grace after a Check's time limit rejected the run before the end of
// the Check's scope, so a Check that ignores TERM outlived its run. The grace is a side channel of the end its limit
// decided: a clock that cannot time it ends it at once, the scope ends, the result stands, and the job's log names the
// clock's failure. One minute's move passes the limit (R-265 Decision 1); the clock breaks once the tests' systemctl
// logged the TERM to the Check's scope, which comes after the limit, after the job's end, so no other timer waits on it.
// The Check ran for less than the minute the move passed, so a limit back on the machine's time fails the test (R-266
// Decision 2 (a)).
test("a Check past its time limit whose grace's clock fails is ended with its scope at once, counts as timed out, and the job's log names the clock's failure", async (t) => {
	const p = await fresh(t);
	const marks = join(p.parent, "marks");
	await mkdir(marks);
	const pidFile = join(marks, "deaf.pid");
	await checkedTicket(p, [`- AC-1 Check [timeout: 1m]: \`trap '' TERM; echo $$ > ${pidFile}; exec sleep 600\``]);
	const id = await checkRunning(p, marks, pidFile, t.signal);
	const unit = checkUnit(p);
	await advanceClock(p, MINUTE_MS);
	const term = `--user kill --signal=SIGTERM ${unit}`;
	await until(p.env.LIMEN_CGROUP_ROOT ?? "", () => scopeCalls(p, "systemctl").includes(term), t.signal);
	const failure = await breakClock(p);
	assert.equal(waitJob(p, id), "done");
	const [result] = onlyRun(p, id).results;
	const deaf = Number(readFileSync(pidFile, "utf8").trim());
	const line = `the grace of the scope ${unit} of a criteria run ended at once: ${failure}`;
	assert.deepEqual(
		{
			result: [result?.id, result?.exit, result?.signal, result?.timedOut],
			deaf: (await platform.processInfo(deaf)).kind,
			line: jobFile(p, id, "log").includes(line),
			withinTheMinute: (result?.ms ?? MINUTE_MS) < MINUTE_MS,
		},
		{ result: ["AC-1", null, "SIGKILL", true], deaf: "absent", line: true, withinTheMinute: true },
		`the Check ran ${result?.ms} ms\n${jobFile(p, id, "log")}`,
	);
});

// R-264 Decision 3 (a): a limit whose clock fails ends what it bounds through its owner's way out, and a failing clock
// never lengthens a bound. A Check's limit is its run's: the Check's scope ends at once, with no grace, which the same
// clock would time, and the ID records why it has no result in the run's reason, which the job's wake names (R-159).
// The clock breaks once the Check runs, after the job's end, so no other timer waits on it (R-265).
test("a Check whose time limit's clock fails is ended with its scope at once, and the run records it not run, naming the clock's failure", async (t) => {
	const p = await fresh(t);
	const marks = join(p.parent, "marks");
	await mkdir(marks);
	const pidFile = join(marks, "check.pid");
	await checkedTicket(p, [`- AC-1 Check: \`echo $$ > ${pidFile}; exec sleep 600\``]);
	const id = await checkRunning(p, marks, pidFile, t.signal);
	const failure = await breakClock(p);
	assert.equal(waitJob(p, id), "done");
	const run = onlyRun(p, id);
	const check = Number(readFileSync(pidFile, "utf8").trim());
	const ended = `AC-1 ended at once with no result: the clock of its time limit failed: ${failure}`;
	assert.deepEqual(
		{
			outcome: run.outcome,
			result: run.results.some((result) => result.id === "AC-1"),
			reason: run.reason?.startsWith(ended),
			check: (await platform.processInfo(check)).kind,
		},
		{ outcome: "not run", result: false, reason: true, check: "absent" },
		run.reason ?? "no reason",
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

/** The words that end the reason of every command a criteria run refuses to run (R-188). */
const ROOT_TOOLS = "a criteria run runs only root's tools, on the declared PATH of root's folders";

// A-025, R-188: synchronizer's gate put the agents' account's own Node first on its PATH, a file any job of the account
// can replace outside its diff, so a passed AC-gate could be forged unseen by review.
test("a run whose gate command sets PATH from the account's home runs each Check and records AC-gate not run, naming what the command does and that a run uses only root's tools", async (t) => {
	const p = await fresh(t);
	await writeLimits(p.root, { gateCommand: 'PATH="$HOME/.local/node/bin:$PATH" true' });
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const id = doneWorker(p);
	const reason = `AC-gate not run: the command sets PATH and names the account's home ($HOME); ${ROOT_TOOLS}`;
	assert.deepEqual(runSummary(p, id), ["not run", reason, [["AC-1", 0]]]);
});

// R-188 Decision (2): a gate refused for its PATH would move the same prefix into the Checks, so the rule covers each
// command of the run; a refused one records why and the run goes on (T-01).
test("each Check that sets PATH or names the account's home records <ID> not run with what it does, and the run goes on with the next Check and the gate", async (t) => {
	const p = await fresh(t);
	const home = p.env.HOME;
	assert.ok(home);
	await checkedTicket(p, [
		"- AC-1 Check: `PATH=/usr/bin:/bin true`",
		"- AC-2 Check: `export PATH=/usr/bin:/bin`",
		"- AC-3 Check: `env PATH=/usr/bin:/bin true`",
		"- AC-4 Check: `test -d ~/`",
		"- AC-5 Check: `test -d $HOME`",
		`- AC-6 Check: \`test -d "\${HOME}"\``,
		`- AC-7 Check: \`test -d ${home}/\``,
		"- AC-8 Check: `true`",
	]);
	const id = doneWorker(p);
	const sets = `the command sets PATH; ${ROOT_TOOLS}`;
	const names = (as: string) => `the command names the account's home (${as}); ${ROOT_TOOLS}`;
	const refused = [sets, sets, sets, names("~"), names("$HOME"), names("$HOME"), names(home)];
	assert.deepEqual(runSummary(p, id), [
		"not run",
		refused.map((why, at) => `AC-${at + 1} not run: ${why}`).join("; "),
		[
			["AC-8", 0],
			["AC-gate", 0],
		],
	]);
});

// R-188 Change 1: sh expands no `~` inside quotes or inside a word, and a variable whose name only ends in PATH is not
// the PATH the shell finds programs on, so the rule leaves each of them alone.
test("a Check with ~ inside quotes or inside a word, or that sets a variable whose name ends in PATH, runs", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, [
		"- AC-1 Check: `echo '~/' \"~/\"`",
		"- AC-2 Check: `echo a~b`",
		"- AC-3 Check: `MANPATH=/usr/share/man true`",
	]);
	const id = doneWorker(p);
	const ran = [
		["AC-1", 0],
		["AC-2", 0],
		["AC-3", 0],
		["AC-gate", 0],
	];
	assert.deepEqual(runSummary(p, id), ["passed", null, ran]);
});

/** The names of the environment a run's AC-1 printed with `env`, one per line, sorted, and its TMPDIR's value. */
function printedEnvironment(p: TestProject, job: string): { readonly names: string[]; readonly temporary: string } {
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
	const spawner = { R159_SPAWNER_NAME: "kept out", SHELL: "/bin/zsh" };
	// The job the stop ends runs first, since a worker spawn refuses while a finished job holds unlanded work (A-001).
	const held = { env: { ...spawner, LIMEN_END_GATE: join(p.parent, "end-gate") } };
	const stopped = spawnJob(p, `commit\nblock\nTicket: ${CHECKED}`, [], held);
	await until(jobDir(p, stopped), () => existsSync(join(jobDir(p, stopped), "fake-blocked-1")), t.signal);
	const ended = doneWorker(p, { env: spawner });
	// Only the registered coordinator declares a done (R-186 Decision (4)); the stop descends from this process.
	await registerThisProcess(p.root);
	// The held wrapper outlives the stop's TERM, so the stop waits its grace on the project's clock (R-264), which it arms
	// before its transition. Once the record is terminal and the wrapper waits at the end gate, with no timer of its own
	// on the clock, the test breaks the clock, and the stop keeps its grace's failure as the job's side failure, a line
	// of its log, and ends the job's scope at once (R-264 Decision 3 (a)).
	const stopping = start(p, ["stop", stopped, "--done", "accepted"], { env: spawner });
	const gated = () =>
		isTerminal(jobRecord(p, stopped)?.state ?? "") && jobFile(p, stopped, "log").includes(END_GATE_LINE);
	await until(jobDir(p, stopped), gated, t.signal);
	const failure = await breakClock(p);
	const stop = await stopping.done;
	assert.equal(stop.status, 0, `${outputText(stop)}${stop.stderr}`);
	assert.equal(waitJob(p, stopped), "done");
	assert.ok(jobFile(p, stopped, "log").includes(`the stop's TERM grace: ${failure}`), "the grace ended on the clock");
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

/** Waits until the job `id` holds at its first `block`. */
async function blocked(p: TestProject, t: TestContext, id: string): Promise<void> {
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
}

/**
 * Commits `files` in the worktree of the job `id`, held at its first `block`, each path with its text, then releases
 * it and waits until it ended done with its run. No file makes no commit. The fake's `commit` would also write a file
 * at the worktree's root, a path outside `spec/`, so the job's change is the test's own.
 */
async function commitAndRelease(
	p: TestProject,
	t: TestContext,
	id: string,
	files: Readonly<Record<string, string>>,
): Promise<void> {
	await blocked(p, t, id);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(worktree, path)), { recursive: true });
		await writeFile(join(worktree, path), text);
	}
	if (Object.keys(files).length > 0) {
		git(worktree, "add", "-A");
		git(worktree, "commit", "-qm", "the job's change");
	}
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
}

/** A worker of the fixture ticket whose change is `files` (`commitAndRelease`); its id once its run ended. */
async function workerCommitting(
	p: TestProject,
	t: TestContext,
	files: Readonly<Record<string, string>>,
): Promise<string> {
	const id = spawnJob(p, `block\nsay done\nTicket: ${CHECKED}`);
	await commitAndRelease(p, t, id, files);
	return id;
}

/** A continuation of the job `parent` whose own change is `files` (`commitAndRelease`); its id once its run ended. */
async function continuationCommitting(
	p: TestProject,
	t: TestContext,
	parent: string,
	files: Readonly<Record<string, string>>,
): Promise<string> {
	const id = startedJob(limen(p, ["continue", parent, "block\nsay done"]));
	await commitAndRelease(p, t, id, files);
	return id;
}

/** The outcome, the reason and each result's ID with its exit code of the one run of the job `id`. */
function runSummary(p: TestProject, id: string): readonly unknown[] {
	const run = onlyRun(p, id);
	return [run.outcome, run.reason, run.results.map((result) => [result.id, result.exit])];
}

/** The notes file of the fixture ticket's folder, the one path a survey's job changes. */
const NOTES = join(dirname(CHECKED), "notes.md");
/** The text of the notes the tests commit. */
const NOTES_TEXT = "The checks run in one module.\n";
/** A run whose Check passed and whose gate ran and passed, as `runSummary` gives it. */
const GATE_RAN = [
	"passed",
	null,
	[
		["AC-1", 0],
		["AC-gate", 0],
	],
];
/** A run whose Check passed and whose gate did not run, since the change touches only spec/, as `runSummary` gives it. */
const GATE_SKIPPED = ["not run", "AC-gate not run: the change touches only spec/", [["AC-1", 0]]];

// D-224 (3), R-157 Change 3: a change that touches only spec/ needs no project gate, so a notes-only answer waits for no
// gate and no red main; the reason is the one field a run without a gate command fills.
test("a run of a job whose branch touches only spec/ runs each Check and no gate, and records not run with the reason AC-gate not run: the change touches only spec/", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `test -s spec/features/*/F002-*/notes.md`"]);
	const id = await workerCommitting(p, t, { [NOTES]: NOTES_TEXT });
	assert.deepEqual(runSummary(p, id), GATE_SKIPPED);
});

// D-224 (3): one path outside spec/ makes the change the gate's again.
test("a run of a job whose branch touches spec/ and one path outside it runs the gate as AC-gate after the Checks", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const id = await workerCommitting(p, t, { [NOTES]: NOTES_TEXT, "src.txt": "code\n" });
	assert.deepEqual(runSummary(p, id), GATE_RAN);
});

// R-157 Decision (4): the skip needs at least one changed path, so a job that changed nothing runs the gate as before.
test("a run of a job that changed nothing runs the gate as AC-gate after the Checks", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const id = await workerCommitting(p, t, {});
	assert.deepEqual(runSummary(p, id), GATE_RAN);
});

// R-157 Decision (6): the change the rule reads is the branch's since its merge base with main, what land merges, not
// the commits since the record's base, so a continuation that adds notes to a branch that changed code is not stuck
// with a run that is not run.
test("a run of a continuation whose own commit touches only spec/, on a branch that changed a path outside spec/, runs the gate as AC-gate after the Checks", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const parent = await workerCommitting(p, t, { "src.txt": "code\n" });
	const child = await continuationCommitting(p, t, parent, { [NOTES]: NOTES_TEXT });
	assert.deepEqual(runSummary(p, child), GATE_RAN);
});

// R-157 Decision (6), T-34 (2): a survey's branch touches only spec/ since its merge base with main, so the continuation
// that writes the notes its parent's run failed for runs no gate either.
test("a run of a continuation that commits the notes its survey parent's run failed for runs each Check and no gate, since the branch touches only spec/", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `test -s spec/features/*/F002-*/notes.md`"]);
	const parent = await workerCommitting(p, t, {});
	assert.equal(onlyRun(p, parent).outcome, "failed");
	const child = await continuationCommitting(p, t, parent, { [NOTES]: NOTES_TEXT });
	assert.deepEqual(runSummary(p, child), GATE_SKIPPED);
});

// R-157 Decision (6): with no merge base to read, as in a repository with no main, the rule has no change to read, so
// the gate runs, as for an empty change.
test("a run of a job whose repository has no main runs the gate as AC-gate after the Checks, though its change touches only spec/", async (t) => {
	const p = await fresh(t);
	await checkedTicket(p, ["- AC-1 Check: `true`"]);
	const id = spawnJob(p, `block\nsay done\nTicket: ${CHECKED}`);
	await blocked(p, t, id);
	git(p.root, "branch", "-m", "main", "trunk");
	await commitAndRelease(p, t, id, { [NOTES]: NOTES_TEXT });
	assert.deepEqual(runSummary(p, id), GATE_RAN);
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
