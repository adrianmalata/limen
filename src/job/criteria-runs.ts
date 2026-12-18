// Limen's own run of a job's Check criteria and of the project's gate command at the job's tip (A-031 (3), (6), (7),
// A-059, R-159), outside the model session and outside the job's scope, on the agents' account. A writing role's `done`
// end on a ticket writes its tip's run `pending` in its terminal record (`dueRun`, src/job/finalize.ts), unless its
// parent's run at that tip passed or failed, which is final for the tip and is copied instead (Decision 2); the end then
// starts the runner, `limen criteria <id>`, in the scope the run names (Decision 3). The runner claims the run when it
// runs in that scope, makes a detached worktree at the tip under the worktree lock, never the job's own, which continue,
// land and prune use (Decision 4), and runs each Check in the order of its ID's number, then the gate as `AC-gate`, each
// in a scope of its own with its time limit (src/runtime/launcher.ts, Decisions 5 and 7), in an environment built from
// the allow-list with a TMPDIR of the run's own (Decision 6), its output in a file of the job folder whose counted tail
// goes to the record (src/job/criteria-output.ts, Decision 8). The gate does not run for a branch whose change since
// its merge base with `main` touches only `spec/`, whose reason the run records (R-157, D-224 (3)), by the rule land's
// conditions read too (src/job/spec-only.ts, R-071). No command that sets PATH or names the account's home runs, so a
// run uses only root's tools (A-025, R-188), and the run records why instead (`commandRefusal`). A failing ID does
// not stop the run. It records each result as it comes and the run's outcome at its end through the record's writer
// after a job's end, then removes the worktree. The seat sweep starts a run whose runner is gone once more, and records
// a second loss once it has removed what that runner left (Decision 9). No output reaches a wake or an alert: `limen
// show` prints it (A-008, Decision 10).
import { closeSync, existsSync } from "node:fs";
import { chmod, mkdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type Clock, processClock, systemClock } from "../clock.ts";
import { criteriaEnvironment, endedJobEnvironment } from "../config.ts";
import { runOperation, stepFailure } from "../operation.ts";
import { type CommandText, environmentError, LimenError } from "../outcome.ts";
import { jobAgentFolder } from "../platform/job-agent-folder.ts";
import { type ProcessEnd, platform, type ScopedProcess } from "../platform/platform.ts";
import { addDetachedWorktree, branchTip, pruneWorktrees } from "../project/git.ts";
import { gateCommand } from "../project/limits.ts";
import { engineRoute, runsBridgeIsolated } from "../runtime/engine.ts";
import { runScope, startCriterion, startLimen } from "../runtime/launcher.ts";
import { removeTrash, removeWorktree, worktreeRootOf } from "../runtime/pruning.ts";
import { KILL_WAIT_MS, stopGraceMs } from "../runtime/reap.ts";
import { jobRole } from "../runtime/roles.ts";
import { bestEffort, type SideFailureSink, sideFailure } from "../side.ts";
import { CHECK_TIMEOUT_MINUTES, type Criterion, GATE_ID } from "../spec/acceptance.ts";
import { worktreeLock } from "./creation.ts";
import { freshOutputFolder, openOutput, outputTail, ROOT_TOOLS, ranMark, resultFailed } from "./criteria-output.ts";
import { isTerminal, repositoryOf } from "./job.ts";
import {
	appendLimenLog,
	type CriteriaRun,
	type CriterionResult,
	type JobRecord,
	type Runner,
	type RunOutcome,
	readRecord,
	recordSideFailure,
	writeCriteriaRun,
} from "./record.ts";
import { type JobReference, resolveJob } from "./reference.ts";
import { ONLY_SPEC, touchesOnlySpec } from "./spec-only.ts";

/** One minute of a time limit, which runs on the runner's clock, so a test moves its clock past it (R-265). */
const MINUTE_MS = 60_000;
/** The longest delay one timer of Node takes; a longer time limit waits in several (Decision 7: no upper bound). */
const LONGEST_TIMER_MS = 2 ** 31 - 1;
/**
 * How long after a runner's start the seat sweep leaves its pending run to it, though it finds no scope of it: the end
 * that wrote the run starts the runner next, within the 10 s bound of a start in a scope (src/platform/linux.ts). A
 * review's filing shares it (`runnerLost`, src/job/filing.ts, R-070).
 */
const RUNNER_START_GRACE_MS = 60_000;
/**
 * The starts of one runner: the end's, and the seat sweep's one start again (Decision 9), for a criteria run and for a
 * review's filing alike (R-070), so the retry of work after a job's end has one hard limit (z. 1).
 */
export const RUNNER_STARTS = 2;
/** The prefix of the worktree of a run, a dot entry of the worktree root, which no prune removes. */
const RUN_WORKTREE = ".criteria-";

/** A command a run runs: its ID, its command and its time limit in minutes. */
type Planned = { readonly id: string; readonly command: string; readonly minutes: number };
/** Where a run runs: its worktree at the tip, and its own temporary folder beside it. */
type Place = { readonly worktree: string; readonly temporary: string };
/** What the runner's validate found: the job, its project, its record and the run this process is the runner of. */
type RunPlan = {
	readonly id: string;
	readonly jobDir: string;
	readonly root: string;
	readonly record: JobRecord;
	readonly run: CriteriaRun;
};

/** The project root of the job folder `jobDir`, `<root>/.limen/jobs/<id>`. */
export function projectOf(jobDir: string): string {
	return dirname(dirname(dirname(jobDir)));
}

/** Whether a run has results that make it final for its tip (Decision 2): it passed or failed. */
function isFinal(run: CriteriaRun): boolean {
	return run.outcome === "passed" || run.outcome === "failed";
}

/**
 * The run the terminal transition of the job of `jobDir`, whose record is `record`, writes when it ends `done`
 * (Decision 2), which its finisher asks only for such an end: none unless the record holds a ticket (R-063 Decision 5)
 * and its role writes, since a read-only role changes no tip (A-081); else the run of its branch's tip, `pending`, with
 * the runner's scope chosen now, so the sweep finds it when that runner is lost; or, when its parent's run at the same
 * tip passed or failed, that run, naming the job it is of. A tip that cannot be read is the environment's failure,
 * which the end writes as a side failure; a parent record that cannot be read goes to `failures`, the end's sink of
 * side failures (src/side.ts, `parentRuns`).
 */
export async function dueRun(
	jobDir: string,
	record: JobRecord,
	failures: SideFailureSink,
): Promise<CriteriaRun | undefined> {
	if (record.ticket === undefined || jobRole(record.role ?? "worker")?.readOnly !== false || !record.branch) {
		return undefined;
	}
	const repository = repositoryOf(projectOf(jobDir), record);
	const tip = branchTip(repository, record.branch);
	if (tip === undefined) {
		throw environmentError(
			"CRITERIA_TIP",
			`the tip of branch ${record.branch} could not be read in ${repository}, so no criteria run is due`,
		);
	}
	const final = (await parentRuns(jobDir, record, failures)).find((run) => run.tip === tip && isFinal(run));
	if (record.parent && final !== undefined) {
		return { ...final, copiedFrom: final.copiedFrom ?? record.parent };
	}
	const runner = { unit: runScope(), starts: 1, at: new Date().toISOString() };
	return { tip, startedAt: null, endedAt: null, outcome: "pending", reason: null, results: [], runner };
}

/**
 * The criteria runs of the parent of the job of `jobDir`, whose record is `record`: none for a job with no parent or
 * whose parent's folder holds no record. They serve only to copy a final run, so a parent record that cannot be read
 * gives none, and its failure, which names the parent, goes to `failures` through T-01's best-effort function; the
 * job's run is then made anew, never lost (T-01, R-159 review round 1 note 7).
 */
async function parentRuns(
	jobDir: string,
	record: JobRecord,
	failures: SideFailureSink,
): Promise<readonly CriteriaRun[]> {
	const { parent } = record;
	if (!parent) {
		return [];
	}
	const named: SideFailureSink = {
		add: ({ channel, error }) => {
			const message = `the record of the parent job ${parent} could not be read, so the run is made anew: ${thrownText(error)}`;
			return failures.add({ channel, error: new Error(message, { cause: error }) });
		},
	};
	const read = await bestEffort(named, "criteria run", () => readRecord(join(dirname(jobDir), parent)));
	return read?.criteriaRuns ?? [];
}

/**
 * Starts the runner of the pending run of the terminal record `ended` of `jobDir` in the scope the run names, outside
 * the job's scope (Decision 3); resolves once it runs there. Its caller writes a failure to the job's log, and the seat
 * sweep starts the runner again (Decision 9).
 */
export async function startPendingRun(jobDir: string, ended: JobRecord): Promise<void> {
	const run = ended.criteriaRuns?.find((one) => one.outcome === "pending");
	if (ended.state !== "done" || run === undefined) {
		return;
	}
	await startLimen(["criteria", ended.id], {
		cwd: projectOf(jobDir),
		env: endedJobEnvironment(),
		unit: run.runner.unit,
	});
}

/** The unit of the scope this process runs in, the last part of its cgroup; undefined when the system gives none. */
function ownScope(): string | undefined {
	return platform.ownCgroup()?.split("/").at(-1);
}

/**
 * `limen criteria <job>`: runs the pending run of the job `reference` names whose runner's scope is the one this process
 * runs in; prints that there is nothing to run for any other, as a runner the sweep replaced finds (exit 0). A failure
 * after its first write is a step's (T-38 (3)), which leaves the run pending for the sweep.
 */
export async function runCriteria(
	cwd: string,
	reference: JobReference,
	out: CommandText,
	again: string | null,
): Promise<void> {
	const plan = await runOperation<RunPlan | null, RunPlan | null>({
		again,
		validate: async (view) => {
			const { id, jobDir } = await resolveJob(cwd, reference, "read");
			const record = await view.record(jobDir);
			const unit = ownScope();
			const run = record?.criteriaRuns?.find((one) => one.outcome === "pending" && one.runner.unit === unit);
			return record && run ? { id, jobDir, root: projectOf(jobDir), record, run } : null;
		},
		apply: async (plan) => plan,
	});
	if (plan === null) {
		out.line("nothing to run: no pending criteria run of this job names the scope this process runs in");
		return;
	}
	try {
		await executeRun(plan, out);
	} catch (error) {
		throw stepFailure(error);
	}
}

/** Whether `current` is still the pending run that `run`'s runner owns. */
function owned(current: CriteriaRun, run: CriteriaRun): boolean {
	return current.outcome === "pending" && current.runner.unit === run.runner.unit;
}

/** The run of `plan`, from its claim to its outcome, with a line per ID and one for the outcome. */
async function executeRun(plan: RunPlan, out: CommandText): Promise<void> {
	const { jobDir, run } = plan;
	// Each command's time limit and the grace after it run on this one clock: the machine's, or a test project's file.
	const clock = processClock();
	const startedAt = new Date().toISOString();
	const claimed = await writeCriteriaRun(jobDir, run.tip, (current) =>
		owned(current, run) ? { ...current, startedAt, endedAt: null, reason: null, results: [] } : undefined,
	);
	if (claimed?.criteriaRuns?.find((one) => one.tip === run.tip)?.startedAt !== startedAt) {
		out.line("nothing to run: another runner holds this run");
		return;
	}
	await freshOutputFolder(jobDir, run.tip);
	const reasons: string[] = [];
	const results = await atTip(plan, reasons, clock);
	const { outcome, reason } = outcomeOf(results, reasons);
	const endedAt = new Date().toISOString();
	await writeCriteriaRun(jobDir, run.tip, (current) =>
		owned(current, run) ? { ...current, endedAt, outcome, reason } : undefined,
	);
	for (const result of results) {
		out.line(`${result.id}: ${result.timedOut ? "timed out" : (result.signal ?? `exit ${result.exit}`)}`);
	}
	out.line(`criteria at ${run.tip.slice(0, 12)} of job ${plan.id}: ${outcome}${reason === null ? "" : `: ${reason}`}`);
}

/**
 * Each result of the run of `plan`, in a worktree at its tip made for it and removed after it, each command's time
 * limit on `clock`; each ID with no result adds its reason to `reasons`, and a worktree that cannot be made runs
 * nothing.
 */
async function atTip(plan: RunPlan, reasons: string[], clock: Clock): Promise<CriterionResult[]> {
	const repository = repositoryOf(plan.root, plan.record);
	const place = placeOf(repository, plan.id);
	const made = await reasonOf(() => makePlace(plan, repository, place));
	if ("failed" in made) {
		reasons.push(`the worktree at ${plan.run.tip.slice(0, 12)} could not be made: ${made.failed}`);
		return [];
	}
	try {
		return await eachResult(plan, place, reasons, clock);
	} finally {
		// The worktree's removal is a side channel of the run, whose results stand (T-01): its failure is a line of the
		// job's log, and the daily prune removes the worktree, which no record names.
		const removal: SideFailureSink = {
			add: ({ error }) =>
				appendLimenLog(
					plan.jobDir,
					`the worktree ${place.worktree} of a criteria run was not removed: ${thrownText(error)}`,
				),
		};
		await bestEffort(removal, "criteria worktree removal", () => removePlace(plan.jobDir, repository, place));
	}
}

/**
 * `work`'s value as `done`, or the words of what it threw as `failed`: a criteria run marks a worktree at its tip that
 * git cannot make and a command whose scope does not start only by a rejection from any depth of that work, so only a
 * handler reads it, listed with this reason among the handler scan's exceptions (test/structure.test.ts, R-240
 * Decision 1). The run gives it back as its own reason or that ID's, which it records with its outcome and the job's
 * wake names (R-159), and goes on with the IDs after it.
 */
async function reasonOf<T>(work: () => Promise<T>): Promise<{ readonly done: T } | { readonly failed: string }> {
	try {
		return { done: await work() };
	} catch (error) {
		return { failed: thrownText(error) };
	}
}

/**
 * The ticket's Checks of `plan` in the order of their IDs' numbers, then the gate (Decision 5), each run to its end and
 * its result written before the next starts, so `limen show` sees each as it comes; an ID with no result, the gate
 * when the setting gives none (Decision 1) or the change touches only `spec/` (R-157), or any command that sets PATH or
 * names the account's home (R-188), adds its reason instead. Each time limit runs on `clock`.
 */
async function eachResult(plan: RunPlan, place: Place, reasons: string[], clock: Clock): Promise<CriterionResult[]> {
	const route = engineRoute(plan.record.route.provider ?? undefined, plan.record.route.model ?? undefined);
	const engine = { agentFolder: jobAgentFolder(), bridgeIsolated: runsBridgeIsolated(route) };
	const env = criteriaEnvironment(plan.jobDir, engine, place.temporary);
	const results: CriterionResult[] = [];
	const record = async (planned: Planned) => {
		const result = await runOne(plan, place, env, planned, clock);
		if ("notRun" in result) {
			reasons.push(result.notRun);
			return;
		}
		results.push(result);
		await writeCriteriaRun(plan.jobDir, plan.run.tip, (current) =>
			owned(current, plan.run) ? { ...current, results: [...current.results, result] } : undefined,
		);
	};
	for (const planned of checksOf(plan.record.criteria)) {
		await record(planned);
	}
	const gate = gateOf(plan);
	if ("missing" in gate) {
		reasons.push(`${GATE_ID} not run: ${gate.missing}`);
	} else {
		await record({ id: GATE_ID, command: gate.command, minutes: CHECK_TIMEOUT_MINUTES });
	}
	return results;
}

/** The Checks of `criteria` in the order of their IDs' numbers, each with its own time limit or the default. */
function checksOf(criteria: readonly Criterion[] | undefined): Planned[] {
	const number = (id: string) => Number(id.slice(id.lastIndexOf("-") + 1));
	return (criteria ?? [])
		.flatMap((criterion) =>
			criterion.kind === "check"
				? [{ id: criterion.id, command: criterion.text, minutes: criterion.timeoutMinutes ?? CHECK_TIMEOUT_MINUTES }]
				: [],
		)
		.sort((left, right) => number(left.id) - number(right.id));
}

/**
 * The gate command of the run of `plan`, or why it does not run: a change that touches only `spec/` (D-224 (3)), the
 * setting's own reason, or the typed failure of a limits file that cannot be read, a project with no copy or a change
 * git cannot list, which the run records as the gate's reason (T-01), so every reader takes a skipped gate as it takes
 * a project with no gate command.
 */
function gateOf(plan: RunPlan): { readonly command: string } | { readonly missing: string } {
	try {
		// The branch's change at the run's tip, what land merges, of `spec/` alone, as land reads it (src/job/spec-only.ts).
		const spec = touchesOnlySpec(repositoryOf(plan.root, plan.record), plan.run.tip);
		return spec ? { missing: ONLY_SPEC } : gateCommand(plan.root);
	} catch (error) {
		if (error instanceof LimenError) {
			return { missing: error.message };
		}
		throw error;
	}
}

/** An assignment of PATH, alone or after `export` or `env`; a longer name that ends in PATH, as MANPATH, is not one. */
const SETS_PATH = /(?<!\w)PATH\+?=/;
/**
 * The account's home by its variable, `$HOME` or `${HOME…}`, anywhere in the command: sh expands it inside double
 * quotes, and an inner `sh -c` inside single quotes.
 */
const HOME_VARIABLE = /\$\{?HOME(?!\w)/;
/** The characters after which sh expands an unquoted `~`: a word's start, and the `=` or `:` of an assignment. */
const TILDE_AFTER = " \t\n;&|()<>`=:";
/** A character of a file name, which goes on from a path that only starts with the home's text. */
const NAME_CHARACTER = /^[\w.-]$/;

/**
 * Why the command `command` of a criteria run must not run, or undefined (A-025, R-188): it sets PATH, or names the
 * account's home, `home`, the HOME of the run's environment, by `~`, `$HOME` or its path, so it could run a tool of the
 * account's, a file any job of the account can replace outside its diff, and its pass would rest on code no review read.
 * It reads the command's text, not what the shell runs: a script the command runs is in the job's diff or the owner's.
 */
function commandRefusal(command: string, home: string | undefined): string | undefined {
	const folder = home?.replace(/\/+$/, "") ?? "";
	const homes = [
		expandsTilde(command) ? "~" : undefined,
		HOME_VARIABLE.test(command) ? "$HOME" : undefined,
		folder !== "" && namesFolder(command, folder) ? folder : undefined,
	].filter((form) => form !== undefined);
	const does = [
		SETS_PATH.test(command) ? "sets PATH" : undefined,
		homes.length > 0 ? `names the account's home (${homes.join(", ")})` : undefined,
	].filter((what) => what !== undefined);
	return does.length > 0 ? `the command ${does.join(" and ")}; ${ROOT_TOOLS}` : undefined;
}

/**
 * Whether `command` holds a `~` that sh expands to a home folder: outside quotes, not after a backslash, and at a word's
 * start or after `=` or `:`, so `'~'`, `"~"` and `a~b` stay as written.
 */
function expandsTilde(command: string): boolean {
	let quote: string | undefined;
	for (let at = 0; at < command.length; at += 1) {
		const character = command[at] ?? "";
		if (quote === "'") {
			quote = character === "'" ? undefined : quote;
		} else if (character === "\\") {
			at += 1;
		} else if (quote === '"') {
			quote = character === '"' ? undefined : quote;
		} else if (character === "'" || character === '"') {
			quote = character;
		} else if (character === "~" && (at === 0 || TILDE_AFTER.includes(command[at - 1] ?? ""))) {
			return true;
		}
	}
	return false;
}

/** Whether `command` names the folder `folder` or a path below it, not a longer name that only starts with its text. */
function namesFolder(command: string, folder: string): boolean {
	for (let at = command.indexOf(folder); at !== -1; at = command.indexOf(folder, at + 1)) {
		const before = command[at - 1] ?? "";
		const after = command[at + folder.length] ?? "";
		if (!NAME_CHARACTER.test(before) && !NAME_CHARACTER.test(after)) {
			return true;
		}
	}
	return false;
}

/**
 * Runs one command of the run of `plan` in `place` with `env`, its output in its file, to its end or its time limit on
 * `clock`; its result, or why it has none: the command is refused before its scope starts (`commandRefusal`), its scope
 * did not start, or the clock could not time its limit, which ended its scope at once (R-265). The limit is armed before
 * the scope starts, so whatever the command writes is a test's sign that a move of the clock reaches it; the scope's
 * start counts toward it, as toward the result's time.
 */
async function runOne(
	plan: RunPlan,
	place: Place,
	env: NodeJS.ProcessEnv,
	planned: Planned,
	clock: Clock,
): Promise<CriterionResult | { readonly notRun: string }> {
	const refusal = commandRefusal(planned.command, env.HOME);
	if (refusal !== undefined) {
		return { notRun: `${planned.id} not run: ${refusal}` };
	}
	const output = openOutput(plan.jobDir, plan.run.tip, planned.id);
	const limit = timeLimit(clock, planned.minutes * MINUTE_MS);
	try {
		const began = Date.now();
		const mark = ranMark(plan.jobDir, plan.run.tip, planned.id);
		const started = await reasonOf(() => startCriterion(planned.command, { cwd: place.worktree, env, output, mark }));
		if ("failed" in started) {
			return { notRun: `${planned.id} did not start: ${started.failed}` };
		}
		const ended = await endOf(plan, started.done, limit, clock);
		if ("unbounded" in ended) {
			const why = `the clock of its time limit failed: ${ended.unbounded.message}`;
			return { notRun: `${planned.id} ended at once with no result: ${why}` };
		}
		const ms = Date.now() - began;
		const { tail, cut } = outputTail(output);
		const { id, command } = planned;
		return { id, command, exit: ended.end.code, signal: ended.end.signal, timedOut: ended.timedOut, ms, tail, cut };
	} finally {
		limit.cancel();
		closeSync(output);
	}
}

/** A time limit on a clock: `passed` gives undefined once the clock passes it, or the clock's failure first; `cancel`. */
type TimeLimit = { readonly passed: Promise<LimenError | undefined>; readonly cancel: () => void };

/**
 * The time limit of `ms` from now on `clock`, armed in timers of at most `LONGEST_TIMER_MS` each, since the machine's
 * clock arms one timer of Node for each and a limit has no upper bound (Decision 7); each counts from the end of the one
 * before. A clock that fails ends it with its failure (R-264 Decision 3 (a)).
 */
function timeLimit(clock: Clock, ms: number): TimeLimit {
	const { promise, resolve } = Promise.withResolvers<LimenError | undefined>();
	let cancel = () => {};
	const arm = (left: number) => {
		cancel = clock.after(
			Math.min(left, LONGEST_TIMER_MS),
			() => (left > LONGEST_TIMER_MS ? arm(left - LONGEST_TIMER_MS) : resolve(undefined)),
			resolve,
		);
	};
	arm(ms);
	return { passed: promise, cancel: () => cancel() };
}

/** How a command's wait for its end came out: it ended, its time limit passed, or the limit's clock failed. */
type Bound = { readonly kind: "ended" | "passed" } | { readonly kind: "failed"; readonly failure: LimenError };

/**
 * How the command `started` of `plan` ended: by itself within `limit`, after which its scope is ended, so nothing it
 * left behind outlives it; or by its time limit, a TERM to its whole scope, the stop's grace on `clock` (R-264), then
 * the scope's end by KILL (Decision 7). A scope that could not be signalled or ended is written to the job's log, and so
 * is a grace that its clock could not time: that grace is a side channel of the end the limit decided, so it ends at
 * once, and the scope's end and the result come as after any grace (R-264 Decision 5 (b)). A limit whose clock failed
 * bounds nothing, so the scope ends at once with no TERM, whose grace the same clock would time, and the command gets
 * no result but the failure (`unbounded`, R-265).
 */
async function endOf(
	plan: RunPlan,
	started: { readonly unit: string; readonly process: ScopedProcess },
	limit: TimeLimit,
	clock: Clock,
): Promise<{ readonly end: ProcessEnd; readonly timedOut: boolean } | { readonly unbounded: LimenError }> {
	const { unit, process: child } = started;
	const bound = await Promise.race([
		child.ended.then((): Bound => ({ kind: "ended" })),
		limit.passed.then((failure): Bound => (failure === undefined ? { kind: "passed" } : { kind: "failed", failure })),
	]);
	const timedOut = bound.kind === "passed";
	const graceFailure = timedOut ? await termAndGrace(plan, unit, child.ended, clock) : undefined;
	const ended = platform.endScope(unit, undefined);
	if (ended.kind === "failed") {
		await appendLimenLog(plan.jobDir, `the scope ${unit} of a criteria run was not ended: ${ended.detail}`);
	}
	if (graceFailure !== undefined) {
		const line = `the grace of the scope ${unit} of a criteria run ended at once: ${graceFailure.message}`;
		await appendLimenLog(plan.jobDir, line);
	}
	const settled = await endedAfterKill(child.ended);
	if (bound.kind === "failed") {
		return { unbounded: bound.failure };
	}
	return { end: settled ? await child.ended : { code: null, signal: null }, timedOut };
}

/**
 * The TERM to the scope `unit` of a command of the run of `plan` past its time limit, then the stop's grace on `clock`
 * (R-264), which ends once `ended` settles; gives the clock's failure when the clock could not time the grace, which
 * then ended at once (R-264 Decision 3 (a)).
 */
async function termAndGrace(
	plan: RunPlan,
	unit: string,
	ended: Promise<unknown>,
	clock: Clock,
): Promise<LimenError | undefined> {
	const termed = platform.signalScope(unit, "SIGTERM");
	if (termed.kind === "failed") {
		await appendLimenLog(plan.jobDir, `the scope ${unit} of a criteria run got no TERM: ${termed.detail}`);
	}
	const grace = Promise.withResolvers<LimenError | undefined>();
	const cancel = clock.after(
		stopGraceMs(),
		() => grace.resolve(undefined),
		(error) => grace.resolve(error),
	);
	try {
		return await Promise.race([ended.then(() => undefined), grace.promise]);
	} finally {
		cancel();
	}
}

/**
 * Whether `ended` settles within the KILL's wait after a scope's end, on the machine's clock, as the reaper's own wait
 * (R-264): the end of a killed scope takes milliseconds of real time, which a test's clock that stands would never pass.
 * Its timer keeps this process alive while it waits, since the command it waits for is detached.
 */
async function endedAfterKill(ended: Promise<unknown>): Promise<boolean> {
	const wait = timeLimit(systemClock, KILL_WAIT_MS);
	try {
		return await Promise.race([ended.then(() => true), wait.passed.then(() => false)]);
	} finally {
		wait.cancel();
	}
}

/** The outcome of a run with `results` and the reasons of the IDs with none (Decision 8). */
function outcomeOf(
	results: readonly CriterionResult[],
	reasons: readonly string[],
): { readonly outcome: RunOutcome; readonly reason: string | null } {
	const reason = reasons.length > 0 ? reasons.join("; ") : null;
	if (results.some(resultFailed)) {
		return { outcome: "failed", reason };
	}
	return { outcome: reason === null ? "passed" : "not run", reason };
}

/** The worktree of the run of the job `id` in `repository`, a dot entry of its worktree root, and its TMPDIR beside. */
function placeOf(repository: string, id: string): Place {
	const worktree = join(worktreeRootOf(repository), `${RUN_WORKTREE}${id}`);
	return { worktree, temporary: `${worktree}.tmp` };
}

/**
 * Makes the worktree of the run of `plan` at its tip, detached, under the worktree lock that prune and land take, after
 * what a lost runner of the job left there; then the run's own TMPDIR beside it, 0700, so no other account opens it.
 */
async function makePlace(plan: RunPlan, repository: string, place: Place): Promise<void> {
	await mkdir(worktreeRootOf(repository), { recursive: true });
	const trash = await worktreeLock(dirname(plan.jobDir), async () => {
		const left = await moveWorktreeAside(repository, place);
		addDetachedWorktree(repository, place.worktree, plan.run.tip);
		return left;
	});
	if (trash !== undefined) {
		await removeTrash(trash, jobSink(plan.jobDir));
	}
	await rm(place.temporary, { recursive: true, force: true });
	await mkdir(place.temporary, { recursive: true, mode: 0o700 });
	await chmod(place.temporary, 0o700);
}

/**
 * Removes the worktree and the TMPDIR of a run of the job of `jobDir` at `place`, the worktree under the worktree lock;
 * a worktree already gone leaves only git's entry of it, which the prune drops.
 */
async function removePlace(jobDir: string, repository: string, place: Place): Promise<void> {
	const trash = await worktreeLock(dirname(jobDir), () => moveWorktreeAside(repository, place));
	if (trash !== undefined) {
		await removeTrash(trash, jobSink(jobDir));
	}
	await rm(place.temporary, { recursive: true, force: true });
}

/**
 * The sink of a run's moved worktree whose delete fails (R-236 Decision 1): the record's side failures of the job of
 * `jobDir` while it runs, and its log, which `limen show` names; the next daily prune deletes the worktree again.
 */
function jobSink(jobDir: string): SideFailureSink {
	return { add: (failure) => recordSideFailure(jobDir, sideFailure(failure)) };
}

/**
 * Moves the worktree at `place` out of git's list when there is one, then drops git's entries of worktrees gone; the
 * folder it moved, for its caller to delete outside the lock. Its caller holds the worktree lock.
 */
async function moveWorktreeAside(repository: string, place: Place): Promise<string | undefined> {
	const moved = existsSync(place.worktree) ? await removeWorktree(repository, place.worktree) : undefined;
	pruneWorktrees(repository);
	return moved;
}

/**
 * Whether the runner `runner` of `what`, such as a criteria run or a review's filing (R-070), is lost: started more than
 * `RUNNER_START_GRACE_MS` ago, and its scope gone, so the seat sweep starts it once more or, after `RUNNER_STARTS`,
 * records its work's end. A scope whose state the user manager does not give is the environment's failure.
 */
export function runnerLost(runner: Runner, what: string): boolean {
	if (Date.now() - Date.parse(runner.at) < RUNNER_START_GRACE_MS) {
		return false;
	}
	const state = platform.scopeState(runner.unit, undefined);
	if (state.kind === "failed") {
		throw environmentError("RUNNER_UNREAD", `the scope ${runner.unit} of ${what}: ${state.detail}`);
	}
	return state.kind === "gone";
}

/**
 * The seat sweep's step for the job of `jobDir`, whose record is `record` (Decision 9): each pending run of a finished
 * job whose runner is lost (`runnerLost`) gets its runner started once more, in a new scope it names first; after its
 * second start it is `not run`, with the reason (T-01), so no run stays pending, and what its runner left is removed
 * first.
 */
export async function recoverRuns(jobDir: string, record: JobRecord, out: CommandText): Promise<void> {
	if (!isTerminal(record.state)) {
		return;
	}
	for (const run of record.criteriaRuns ?? []) {
		if (run.outcome === "pending" && runnerLost(run.runner, "a criteria run")) {
			await recoverRun(jobDir, record, run, out);
		}
	}
}

/**
 * Starts the lost runner of `run` of the job of `record` once more, or records the run not run after its second start.
 * No runner of the job comes after that, so the worktree and the TMPDIR its last runner left go before the run is
 * recorded (R-159 review round 1 note 3); a removal that fails leaves the run pending, and the next sweep tries again.
 */
async function recoverRun(jobDir: string, record: JobRecord, run: CriteriaRun, out: CommandText): Promise<void> {
	const { id } = record;
	const at = run.tip.slice(0, 12);
	if (run.runner.starts >= RUNNER_STARTS) {
		const repository = repositoryOf(projectOf(jobDir), record);
		await removePlace(jobDir, repository, placeOf(repository, id));
		const reason = `its runner ended twice with no result: its scope ${run.runner.unit} is gone`;
		const endedAt = new Date().toISOString();
		await writeCriteriaRun(jobDir, run.tip, (current) =>
			owned(current, run) ? { ...current, endedAt, outcome: "not run", reason } : undefined,
		);
		out.line(`the criteria run of ${id} at ${at} is not run: ${reason}`);
		return;
	}
	const runner = { unit: runScope(), starts: run.runner.starts + 1, at: new Date().toISOString() };
	const written = await writeCriteriaRun(jobDir, run.tip, (current) =>
		owned(current, run) ? { ...current, runner } : undefined,
	);
	if (written?.criteriaRuns?.find((one) => one.tip === run.tip)?.runner.unit !== runner.unit) {
		return;
	}
	await startLimen(["criteria", id], { cwd: projectOf(jobDir), env: endedJobEnvironment(), unit: runner.unit });
	out.line(`restarted the criteria run of ${id} at ${at}, start ${runner.starts} of ${RUNNER_STARTS}`);
}

/** The message of a thrown value, for a reason or a log line. */
function thrownText(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
