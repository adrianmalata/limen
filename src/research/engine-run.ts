// The research runner (R-210, D-251 (7), (10), (12), (13), D-255, B8, B9 (b)): one run of the research account's
// runner unit runs at most one engine. It first settles the work folders a run before it left (src/research/runs.ts):
// one whose run the scan collected goes, one no hand-off names goes, and one with no end file whose hand-off is there
// gets an end file, `failed`, kind `reaped`, since the runner cannot tell afterwards whether a lingering process, a
// stop or a reboot cut that run (Decision 4). Then it runs the first hand-off in name order that has no work folder
// and no collected run. A run fails, kind `launch`, with no engine started, when the research store is no regular file
// or its route's timeout and the stop's grace pass the unit's bound (Decision 5), and a judge's when a researcher's run
// is not collected `done` with a report (R-214). Otherwise its work folder is a job-shaped folder (B9 (b)): the
// engine's working folder and its hooks' project root, with a job folder whose record `createRecord` makes and
// `transition` moves to `running` and to its end, and whose task holds the role's preamble, for the judge then the
// synthesis rule, since a research run gets no context message (D-262 (3)), and the question, then for the judge, for
// each researcher, the paths of its fetched sources, which the judge reads (B2 (a), D-251 (7)), and its collected report
// in a fence no line of it closes (A-008), and nothing else; its `fixed.md` holds the part before the question, which
// the research hooks' fixed-text sends again after a compaction (D-267 (3), R-220). Pi runs with the role's tools, the
// research hooks and the route, in an environment built from the research allow-list (src/config.ts, B10); the deadline
// steer comes at the registry's share of the route's timeout, the engine is ended at the timeout, kind `timeout`, and at
// the registry's tool cap, kind `tool-cap` (Decision 6). The end comes from Pi's stdout stream, the first line of its
// stderr for Pi's no-login end, kind `launch` (A-116), and the record's rate-limit event, never from a file the engine
// wrote (Decision 3, A-016 (1)), and the runner writes it only once its own cgroup holds no other process; else it
// writes nothing and its unit's end kills what is left, so the next run records the run `reaped` (B8). The end file
// comes before the record's move to its end, since the engine can write the record (Decision 12 (3)).
import { type ChildProcess, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { appendFile, lstat, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import { type Clock, processClock } from "../clock.ts";
import { researchEnvironment } from "../config.ts";
import { isFailedStopReason } from "../job/finalize.ts";
import { appendLimenLog, createRecord, engineStopKind, limitReset, readRecord, transition } from "../job/record.ts";
import { withNewJobId } from "../job/reference.ts";
import { enqueueSteer } from "../job/steer-inbox.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import type { LimenError } from "../outcome.ts";
import { ENGINE_SETUP, engineInstall } from "../platform/engine-install.ts";
import { platform } from "../platform/platform.ts";
import { FIXED_FILE } from "../runtime/compaction.ts";
import { synthesisRule, withoutComments } from "../runtime/context-message.ts";
import { argvFor, ENGINES } from "../runtime/engine.ts";
import { noLoginFailure, stderrFirstLine } from "../runtime/engine-login.ts";
import { hookEntry, hookSet } from "../runtime/hook-set.ts";
import { stopGraceMs } from "../runtime/reap.ts";
import { type JobRole, jobRole, resolvePreamble } from "../runtime/roles.ts";
import { createStreamParser, type StreamEvent } from "../runtime/stream.ts";
import { deadlineSteer, deadlineSteerText } from "../runtime/wrapper.ts";
import { bestEffort, type SideFailureSink } from "../side.ts";
import { missingPath } from "../system-error.ts";
import { entryKind, entryThere } from "./requests.ts";
import {
	claudeFolder,
	endPath,
	type HandOff,
	handOffNames,
	hasWorkFolder,
	type NoRun,
	RESEARCHER_RUNS,
	type RunEnd,
	type RunFailure,
	type RunKey,
	readCollected,
	readHandOff,
	runHome,
	runOfName,
	runWords,
	sourcesFolder,
	sourcesIndexPath,
	workFolder,
	workFolderNames,
	workRoot,
	writeEnd,
} from "./runs.ts";

/** The runner unit's bound, its `TimeoutStartSec=` (seat/units.ts): no run whose route would pass it starts. */
const RUN_BOUND_MS = limitMilliseconds("research-run-minutes");
/** The tool starts after which the runner ends a run's engine (Decision 6), since its unit hides the limits file. */
const TOOL_CALLS = limitValue("tool-calls");
/** The share of the route's timeout at which a run gets its one deadline steer (A-059, D-251 (13)). */
const STEER_PERCENT = limitValue("deadline-steer-percent");
/** The task file of a run's job folder, as a job's is named. */
const TASK = "task.md";

/** What one run of the runner did: its journal lines, and what it could not do, which ends it with exit 4. */
export type RunnerReport = { readonly lines: string[]; readonly problems: string[] };

/** A run's end before its fields of the run and its times: how it ended, its reset time and its report. */
type Ending = Pick<RunEnd, "state" | "failure" | "resetAt" | "report">;

/** How a run's engine ended, once the runner's cgroup holds no other process: its end and its stop reason. */
type Ended = { readonly kind: "ended"; readonly ending: Ending; readonly stopReason: string };

/** How a run's engine ended; or why the runner writes no end. */
type EngineEnd = Ended | { readonly kind: "not alone"; readonly why: string };

/** The run of one hand-off: its name, the hand-off, its work folder and when it started. */
type Run = { readonly name: string; readonly handOff: HandOff; readonly work: string; readonly startedAt: string };

/** What a run launches with: its role's entry of the role table, and the parts of its task (`TaskParts`). */
type Launch = { readonly role: JobRole } & TaskParts;

/**
 * The parts of a run's task around its question: `rule`, the synthesis rule, after the preamble, and `inputs`, the
 * part after the question, each the judge's alone (D-262 (3), `judgeInputs`) and empty for a researcher.
 */
type TaskParts = { readonly rule: string; readonly inputs: string };

/**
 * One run of the runner: the work folders settled, then at most one engine, of the first hand-off in name order with
 * no work folder and no collected run. A hand-off that does not read is named among the problems and skipped. The
 * engine's time limit, its steer and the stop's grace run on `clock` (R-264), which a test hands in.
 */
export async function runResearchRun(clock: Clock = processClock()): Promise<RunnerReport> {
	const report: RunnerReport = { lines: [], problems: [] };
	const names = await handOffNames();
	await settleWorkFolders(names, report);
	for (const name of names) {
		if (await taken(name)) {
			continue;
		}
		const handOff = await readHandOff(name);
		if (handOff === undefined) {
			continue;
		}
		if ("why" in handOff) {
			report.problems.push(`the hand-off of ${words(name)} is no hand-off: ${handOff.why}`);
			continue;
		}
		await runHandOff(name, handOff, report, clock);
		break;
	}
	return report;
}

/** How a journal line names the run of the hand-off `name`, which `handOffNames` gave. */
function words(name: string): string {
	return runWords(runOfName(name) ?? { project: "unknown", folder: "unknown", n: 0 });
}

/** Whether the run of the hand-off `name` has a work folder, of any kind, or a collected run. */
async function taken(name: string): Promise<boolean> {
	const run = runOfName(name);
	return (await hasWorkFolder(name)) || (run !== undefined && (await readCollected(run)) !== undefined);
}

/**
 * Settles each entry of the work folders' root that a run before this one left (Decisions 2, 4): an entry no hand-off
 * of `names` names goes, and so does the work folder of a collected run, each with `rm`, which follows no link; a work
 * folder with no end file whose hand-off is there gets one, `failed`, kind `reaped`.
 */
async function settleWorkFolders(names: readonly string[], report: RunnerReport): Promise<void> {
	const byFolder = new Map(names.map((name) => [workFolder(name), name]));
	for (const entry of await workFolderNames()) {
		const work = join(workRoot(), entry);
		const name = byFolder.get(work);
		const run = name === undefined ? undefined : runOfName(name);
		if (name === undefined || run === undefined) {
			await rm(work, { recursive: true, force: true });
			report.lines.push("removed a work folder that no hand-off names");
		} else if ((await readCollected(run)) !== undefined) {
			await rm(work, { recursive: true, force: true });
			report.lines.push(`removed the work folder of ${runWords(run)}, which the scan collected`);
		} else if (!(await entryThere(endPath(work)))) {
			await reap(name, run, work, report);
		}
	}
}

/** Writes the end of the cut run `run` of the hand-off `name` into its work folder `work`: `failed`, kind `reaped`. */
async function reap(name: string, run: RunKey, work: string, report: RunnerReport): Promise<void> {
	const handOff = await readHandOff(name);
	if (handOff === undefined) {
		return;
	}
	if ("why" in handOff) {
		report.problems.push(`the hand-off of ${runWords(run)} is no hand-off: ${handOff.why}`);
		return;
	}
	const failure: RunFailure = { kind: "reaped", detail: "the run ended with no end file" };
	const ending: Ending = { state: "failed", failure, resetAt: null, report: null };
	await endRun({ name, handOff, work, startedAt: null }, ending, report);
}

/**
 * Writes the end `ending` of `run` once into its work folder, with its run's fields and its times, and says it in a
 * journal line; an end file already there, which the engine wrote, fails the run with no write (B8).
 */
async function endRun(
	run: Omit<Run, "startedAt"> & { readonly startedAt: string | null },
	ending: Ending,
	report: RunnerReport,
): Promise<void> {
	const { project, folder, n, role } = run.handOff;
	const end: RunEnd = {
		version: 1,
		project,
		folder,
		n,
		role,
		...ending,
		startedAt: run.startedAt,
		endedAt: new Date().toISOString(),
	};
	const what = runWords(run.handOff);
	if (!(await writeEnd(run.work, end))) {
		report.problems.push(`${what} found an end file in its work folder before it wrote its own, so it wrote none`);
		return;
	}
	const how = end.failure === null ? end.state : `${end.state}, kind ${end.failure.kind}`;
	report.lines.push(`${run.startedAt === null ? "recorded" : "ran"} ${what}: ${how}`);
}

/**
 * Runs the hand-off `handOff` of the name `name` in a new work folder: a run that cannot launch fails with no engine;
 * any other runs its engine in a job-shaped folder and ends as the engine's end says, its end file first and then its
 * record, unless the runner's cgroup holds another process then, which leaves no end file.
 */
async function runHandOff(name: string, handOff: HandOff, report: RunnerReport, clock: Clock): Promise<void> {
	const work = workFolder(name);
	await makeDurableFolder(workRoot(), 0o700);
	await mkdir(work, { mode: 0o700 });
	const run: Run = { name, handOff, work, startedAt: new Date().toISOString() };
	const launch = await launchOf(handOff);
	if ("why" in launch) {
		const failure = { kind: "launch", detail: launch.why } as const;
		await endRun(run, { state: "failed", failure, resetAt: null, report: null }, report);
		return;
	}
	const { id, jobDir } = await jobFolder(run, launch);
	const ended = await runEngine(run, { role: launch.role, id, jobDir }, report, clock);
	if (ended.kind === "not alone") {
		report.problems.push(`${runWords(handOff)} ${ended.why}, so it wrote no end file; the next run records it reaped`);
		return;
	}
	await endRun(run, ended.ending, report);
	await closeRecord(jobDir, ended, runWords(handOff), report);
}

/**
 * Moves the record of `jobDir` from `running` to the end `ended` holds, after the run's end file (Decision 12 (3)): the
 * record lies in the work folder the engine can write, so the end file is the run's one result (B8), and a record the
 * engine rewrote or broke, which does not move, is named and changes no end.
 */
async function closeRecord(jobDir: string, ended: Ended, what: string, report: RunnerReport): Promise<void> {
	const { ending, stopReason } = ended;
	const failure = ending.failure === null ? null : { ...ending.failure, resetAt: ending.resetAt };
	const set = { failure, stopReason: stopReason === "" ? null : stopReason };
	const problem = (why: string) =>
		sideProblem(jobDir, `its record did not move to ${ending.state} at the run's end: ${why}`, { what, report });
	// The record's move is a side channel of the run's end, whose one result is the end file (B8).
	const unmoved: SideFailureSink = { add: ({ error }) => problem(String(error)) };
	const moved = await bestEffort(
		unmoved,
		"the record's move",
		async () => (await transition(jobDir, { from: ["running"], to: ending.state, set })) !== undefined,
	);
	if (moved === false) {
		await problem("it was missing or not running");
	}
}

/**
 * Names `problem` of the run `what` in the job's log of `jobDir` and among the runner's problems, which end the runner
 * with exit 4 after the end file (T-01): the job's log goes with its work folder once the scan collected the run.
 */
async function sideProblem(
	jobDir: string,
	problem: string,
	run: { readonly what: string; readonly report: RunnerReport },
): Promise<void> {
	run.report.problems.push(`${run.what}: ${problem}`);
	const unlogged: SideFailureSink = {
		add: ({ error }) => {
			run.report.problems.push(`${run.what}: the job's log could not be written: ${String(error)}`);
		},
	};
	await bestEffort(unlogged, "the job's log", () => appendLimenLog(jobDir, problem));
}

/**
 * Why the run of `handOff` cannot launch, kind `launch`, before any engine starts: the research store of root's install
 * is no regular file, so Pi has no store of logins to lock (D-202), or the route's timeout and the stop's grace pass
 * the unit's bound, which would stop the run with no end (Decision 5). Undefined when it can.
 */
async function launchRefusal(handOff: HandOff): Promise<string | undefined> {
	const store = engineInstall().researchAgentStore;
	let kind: string;
	try {
		const info = await lstat(store);
		kind = info.isFile() ? "" : entryKind(info);
	} catch (error) {
		if (!missingPath(error)) {
			throw error;
		}
		kind = "missing";
	}
	if (kind !== "") {
		return `the research store ${store} is ${kind}, not a regular file; root makes it with ${ENGINE_SETUP}`;
	}
	const grace = stopGraceMs();
	if (handOff.route.timeout + grace > RUN_BOUND_MS) {
		const minutes = RUN_BOUND_MS / 60_000;
		return `the route's timeout of ${handOff.route.timeout} ms and the stop's grace of ${grace} ms pass the runner's bound of ${minutes} minutes (research-run-minutes), so its unit would stop it with no end`;
	}
	return undefined;
}

/**
 * What the run of `handOff` launches with (`Launch`), or why it cannot launch, kind `launch`, before any engine starts:
 * `launchRefusal`'s reason, a role outside the role table, or for the judge a researcher's run it cannot read
 * (`judgeInputs`).
 */
async function launchOf(handOff: HandOff): Promise<Launch | { readonly why: string }> {
	const refusal = await launchRefusal(handOff);
	if (refusal !== undefined) {
		return { why: refusal };
	}
	const role = jobRole(handOff.role);
	if (role === undefined) {
		return { why: `the role ${handOff.role} has no entry in the role table, so the engine did not start` };
	}
	if (handOff.role !== "judge") {
		return { role, rule: "", inputs: "" };
	}
	const inputs = await judgeInputs(handOff);
	return typeof inputs === "string" ? { role, rule: synthesisRule(), inputs } : inputs;
}

/**
 * The part of the judge's task after the question (B2 (a), D-251 (7)): for each researcher's run of its question, in
 * order, a heading, the absolute paths of its fetched sources' folder and index, which the layout module builds
 * (src/research/runs.ts, T-25), so the judge reads the sources there, and then the run's report as the scan collected
 * it inside a fence that no line of the report closes (`reportFence`), so a report's own text cannot fake a heading or
 * a path of the task (A-008, R-214 Decision 1 (1)). A researcher's run that is not collected, does not read, ended
 * failed or holds no report gives why the judge cannot start instead, naming that run and never a report's text.
 */
async function judgeInputs(handOff: HandOff): Promise<string | { readonly why: string }> {
	const parts: string[] = [];
	for (const n of RESEARCHER_RUNS) {
		const run: RunKey = { project: handOff.project, folder: handOff.folder, n };
		const end = await readCollected(run);
		const report = collectedReport(run, end);
		if (typeof report !== "string") {
			return { why: `${report.why}, so the judge lacks its report and its engine did not start` };
		}
		const paths = `Sources folder: ${sourcesFolder(run)}\nSources index: ${sourcesIndexPath(run)}`;
		const fence = reportFence(report);
		parts.push(`## Report ${n}\n\n${paths}\n\n${fence}\n${report}\n${fence}`);
	}
	return parts.join("\n\n");
}

/**
 * The fence of backticks around the report `report` in the judge's task: one longer than the longest run of backticks
 * in the report, and at least three, since a closing fence needs as many backticks as its opening one and a report
 * line holds fewer, so the report stays one block whatever it holds (A-008).
 */
function reportFence(report: string): string {
	let longest = 0;
	for (const [run] of report.matchAll(/`+/g)) {
		longest = Math.max(longest, run.length);
	}
	return "`".repeat(Math.max(3, longest + 1));
}

/**
 * The report of the researcher's collected run `run`, whose collected end is `end`, without the blank space around it;
 * or why there is none, in words that name the run and hold no text of its file (A-008).
 */
function collectedReport(run: RunKey, end: RunEnd | NoRun | undefined): string | { readonly why: string } {
	if (end === undefined) {
		return { why: `${runWords(run)} is not collected` };
	}
	if ("why" in end) {
		return { why: `the collected ${runWords(run)} does not read (${end.why})` };
	}
	if (end.state !== "done") {
		return { why: `${runWords(run)} ended failed` };
	}
	return end.report === null ? { why: `${runWords(run)} ended done with no report` } : end.report.trim();
}

/**
 * The job-shaped folder of `run` in its work folder (B9 (b)): `.limen/jobs/<id>/`, an id of the job id's module,
 * with the record of the hand-off's role and route, moved to `running`, and the task file, the role's preamble without
 * its comments, for the judge `rule`, the synthesis rule, since a research run gets no context message (D-262 (3)),
 * the question and `inputs`, the judge's part after it (`judgeInputs`), each a blank line apart, nothing else, so the
 * request's folder text reaches no task (Decision 2). The part before the question is the run's fixed text too, which
 * `fixed.md` holds and the fixed-text hook sends again after a compaction (D-267 (3), R-220); the question and the
 * inputs are no text of Limen's, so it holds neither.
 */
async function jobFolder(
	run: Run,
	{ rule, inputs }: TaskParts,
): Promise<{ readonly id: string; readonly jobDir: string }> {
	const { work, handOff } = run;
	const jobs = join(work, ".limen", "jobs");
	const id = await withNewJobId(work, handOff.role, async (made) => {
		await mkdir(join(jobs, made), { recursive: true, mode: 0o700 });
		const { provider, model, thinking, timeout } = handOff.route;
		await createRecord(join(jobs, made), made, {
			label: null,
			branch: null,
			worktree: null,
			base: null,
			role: handOff.role,
			repo: null,
			origin: { tab: null, pane: null, session: null },
			group: null,
			team: null,
			parent: null,
			spawner: null,
			spawnedBy: null,
			candidate: null,
			priority: null,
			route: { engine: ENGINES.pi.id, model, provider, thinking, timeout },
			extensions: null,
			spawnerPid: null,
			startedAt: run.startedAt,
		});
		return made;
	});
	const jobDir = join(jobs, id);
	await transition(jobDir, { from: ["starting"], to: "running" });
	const preamble = withoutComments(readFileSync(resolvePreamble(work, handOff.role, "record"), "utf8")).trim();
	const fixed = [preamble, ...(rule === "" ? [] : [rule])].join("\n\n");
	const task = [fixed, handOff.question.trim(), ...(inputs === "" ? [] : [inputs])].join("\n\n");
	await atomicWrite(join(jobDir, TASK), `${task}\n`, { mode: 0o600 });
	await atomicWrite(join(jobDir, FIXED_FILE), fixed, { mode: 0o600 });
	return { id, jobDir };
}

/** What the runner has seen of the engine's stream: the last non-empty assistant text, the last stop reason, tools. */
type Seen = { report: string | null; stop: string; stopAt: number; tools: number };

/** How the engine process ended: its exit code or its signal, or why it did not start. */
type Exit = { readonly code: number | null; readonly signal: NodeJS.Signals | null; readonly error?: Error };

/**
 * Runs the engine of `run` as `role` in its job folder `jobDir` of the id `id`, and its end: the deadline steer at the
 * registry's share of the route's timeout, the engine ended at that timeout and at the tool cap, with the stop's grace
 * before a KILL of its process group; then, after its exit, the runner's cgroup read for any other process.
 */
async function runEngine(
	run: Run,
	{ role, id, jobDir }: { readonly role: JobRole; readonly id: string; readonly jobDir: string },
	report: RunnerReport,
	clock: Clock,
): Promise<EngineEnd> {
	const { handOff, work } = run;
	const { provider, model, thinking, timeout } = handOff.route;
	const [program, ...args] = argvFor(ENGINES.pi, {
		jobDir,
		label: id,
		tools: role.tools,
		skills: [],
		extensions: hookSet({ session: "research" }).map((hook) => hookEntry(hook)),
		provider,
		model,
		thinking,
		taskFile: join(jobDir, TASK),
	});
	const temporary = join(work, "tmp");
	for (const folder of [runHome(), claudeFolder(), temporary]) {
		await makeDurableFolder(folder, 0o700);
	}
	const agentFolder = engineInstall().researchAgentFolder;
	const facts = { agentFolder, home: runHome(), claude: claudeFolder(), root: work, temporary, jobId: id };
	const child = spawn(program, args, {
		cwd: work,
		env: researchEnvironment(process.env, facts),
		detached: true,
		stdio: ["ignore", "pipe", "pipe"],
	});
	const watched = watchEngine(child, jobDir, { timeout, role: handOff.role, clock });
	const exit = await watched.exit;
	watched.stop();
	const crowd = othersInCgroup();
	if (crowd !== undefined) {
		child.stdout?.destroy();
		child.stderr?.destroy();
		child.unref();
		return { kind: "not alone", why: crowd };
	}
	await watched.closed;
	const what = runWords(handOff);
	const problems = await watched.problems();
	report.problems.push(...problems.map((problem) => `${what}: ${problem}`));
	const seen = watched.seen;
	const end = ending(exit, seen, watched.ownEnd(), noLoginFailure(watched.stderrLine(), provider));
	const recorded = end.failure?.kind === "quota" ? await recordedReset(jobDir, { what, report }) : null;
	return { kind: "ended", ending: { ...end, resetAt: recorded ?? end.resetAt }, stopReason: seen.stop };
}

/**
 * The reset the rate-limit hook recorded from the bridge's event in the record of `jobDir` (E-9), which a quota end
 * takes before the one its limit's text names (A-016 (1)); null when it holds none, and when the record does not read,
 * since the engine can write it: that is named as `sideProblem` names it, and the end keeps the text's reset.
 */
async function recordedReset(
	jobDir: string,
	run: { readonly what: string; readonly report: RunnerReport },
): Promise<string | null> {
	const unread: SideFailureSink = {
		add: ({ error }) =>
			sideProblem(
				jobDir,
				`its record did not read, so the end takes the reset its limit's text names: ${String(error)}`,
				run,
			),
	};
	const record = await bestEffort(unread, "the record's reset", () => readRecord(jobDir));
	return record?.rateLimit?.resetAt ?? null;
}

/**
 * Watches the engine `child` of the job folder `jobDir`: its stream, its stderr into the job's log and its first line
 * kept beside it (`stderrLine`, A-116), the deadline steer and the ends the runner makes of it, at the route's
 * `timeout` and at the tool cap. `exit` resolves at the engine's exit, `closed` once its pipes closed, `stop` clears
 * the timers, and `problems` names what the side channels could not write (T-01). The limit, the steer and the grace
 * run on `clock` (R-264): a clock that fails ends the run, kind `internal`, with its named failure, and a grace it cannot
 * time ends at once, a problem of the run (R-264 Decision 3 (a)).
 */
function watchEngine(
	child: ChildProcess,
	jobDir: string,
	{ timeout, role, clock }: { readonly timeout: number; readonly role: string; readonly clock: Clock },
) {
	const parser = createStreamParser();
	const seen: Seen = { report: null, stop: "", stopAt: 0, tools: 0 };
	const stderrLine = stderrFirstLine();
	const failed: string[] = [];
	let own: RunFailure | undefined;
	let exited = false;
	let cancelKill = () => {};
	let logging = Promise.resolve();
	const signal = (sent: "SIGTERM" | "SIGKILL") => {
		if (child.pid !== undefined && !exited) {
			platform.signalProcessGroup(child.pid, sent);
		}
	};
	const end = (failure: RunFailure) => {
		if (own !== undefined || exited) {
			return;
		}
		own = failure;
		signal("SIGTERM");
		cancelKill = clock.after(
			stopGraceMs(),
			() => signal("SIGKILL"),
			(error) => {
				failed.push(`the stop's grace: ${error.message}`);
				signal("SIGKILL");
			},
		);
	};
	const take = (events: readonly StreamEvent[]) => {
		for (const event of events) {
			if (event.kind === "assistant") {
				seen.report = event.text === "" ? seen.report : event.text;
				seen.stop = event.stopReason ?? "";
				seen.stopAt = Date.now();
			} else if (event.kind === "tool") {
				seen.tools += 1;
				if (seen.tools >= TOOL_CALLS) {
					end({ kind: "tool-cap", detail: `tool-call cap reached after ${seen.tools} calls` });
				}
			}
		}
	};
	child.stdout?.setEncoding("utf8");
	child.stdout?.on("data", (chunk: string) => take(parser.push(chunk)));
	// The job's log and the deadline steer are side channels of the run (T-01): a failure is a problem of the run, which
	// the runner names and ends with, and the engine runs on.
	const sideFailed: SideFailureSink = {
		add: ({ channel, error }) => {
			failed.push(`${channel}: ${String(error)}`);
		},
	};
	child.stderr?.on("data", (chunk: Buffer) => {
		stderrLine.add(chunk);
		logging = logging.then(async () => {
			await bestEffort(sideFailed, "its stderr could not be written to the job's log", () =>
				appendFile(join(jobDir, "log"), chunk),
			);
		});
	});
	const limits = runLimits(clock, { jobDir, timeout, role }, sideFailed, end);
	const exit = new Promise<Exit>((resolve) => {
		child.once("error", (error) => resolve({ code: null, signal: null, error }));
		child.once("exit", (code, signal) => resolve({ code, signal }));
	});
	const closed = new Promise<void>((resolve) => {
		child.once("close", () => resolve());
		child.once("error", () => {
			if (child.pid === undefined) {
				resolve();
			}
		});
	});
	return {
		seen,
		exit,
		closed: closed.then(() => take(parser.flush())),
		ownEnd: () => own,
		stderrLine: () => stderrLine.line(),
		stop: () => {
			exited = true;
			limits.cancel();
			cancelKill();
		},
		problems: async () => {
			await Promise.all([logging, limits.steered()]);
			return failed;
		},
	};
}

/**
 * The run's limits on `clock` (R-264): the deadline steer at the registry's share of the route's `timeout`, queued
 * through `sink` as a side channel, and the end at `timeout` by `end`; a clock that fails ends the run by `end`, kind
 * `internal`, with its named failure, which names the clock's file (R-264 Decision 3 (a)). Gives what cancels both, and
 * the steer's queuing, which the run's problems wait for.
 */
function runLimits(
	clock: Clock,
	run: { readonly jobDir: string; readonly timeout: number; readonly role: string },
	sink: SideFailureSink,
	end: (failure: RunFailure) => void,
): { readonly cancel: () => void; readonly steered: () => Promise<void> } {
	const clockFailed = (error: LimenError) => end({ kind: "internal", detail: error.message });
	let steering = Promise.resolve();
	const steer = deadlineSteer(run.timeout, STEER_PERCENT);
	const cancelSteer = clock.after(
		steer.at,
		() => {
			const text = deadlineSteerText({ role: run.role }, steer.minutes);
			steering = bestEffort(sink, "its deadline steer could not be queued", () =>
				enqueueSteer(run.jobDir, "limen-deadline", text),
			).then(() => undefined);
		},
		clockFailed,
	);
	const cancelTimeout = clock.after(
		run.timeout,
		() => end({ kind: "timeout", detail: `timeout after ${run.timeout}ms` }),
		clockFailed,
	);
	return {
		cancel: () => {
			cancelSteer();
			cancelTimeout();
		},
		steered: () => steering,
	};
}

/**
 * Why the runner's own cgroup does not hold its process alone after the engine's exit (B8): the pids of the others,
 * or why the cgroup does not read; undefined when it holds this process alone.
 */
function othersInCgroup(): string | undefined {
	const cgroup = platform.ownCgroup();
	if (cgroup === undefined) {
		return "found no cgroup of the runner to read";
	}
	const read = platform.cgroupProcesses(cgroup);
	if (read.kind === "unreadable") {
		return `could not read the runner's cgroup ${cgroup}: ${read.detail}`;
	}
	const others = read.pids.filter((pid) => pid !== process.pid);
	return others.length === 0 ? undefined : `left processes ${others.join(", ")} in the runner's cgroup ${cgroup}`;
}

/**
 * The end of a run whose engine exited as `exit`, from what the stream gave, `seen`, and the end the runner made of it,
 * `own`: the runner's own end first; a spawn error is `launch`; a failed stop reason is `engineStopKind`'s kind, a
 * `quota` with the reset the provider's text names (A-016 (1)), which the caller replaces by the rate-limit event's;
 * a signal or a non-zero exit with none is `signal` or `exit`, but a non-zero exit whose first stderr line is Pi's
 * no-login end is `noLogin`, its `launch` with the route's provider (src/runtime/engine-login.ts, A-116); a clean exit
 * is `done` with the report, or `exit` with no report.
 */
function ending(exit: Exit, seen: Seen, own: RunFailure | undefined, noLogin: RunFailure | undefined): Ending {
	const failed = (failure: RunFailure, resetAt: string | null = null): Ending => ({
		state: "failed",
		failure,
		resetAt,
		report: seen.report,
	});
	if (own !== undefined) {
		return failed(own);
	}
	if (exit.error !== undefined) {
		return failed({ kind: "launch", detail: exit.error.message });
	}
	if (isFailedStopReason(seen.stop)) {
		const kind = engineStopKind(seen.stop);
		return failed({ kind, detail: seen.stop }, kind === "quota" ? limitReset(seen.stop, seen.stopAt) : null);
	}
	if (exit.signal !== null) {
		return failed({ kind: "signal", detail: `killed by ${exit.signal}` });
	}
	if (exit.code !== 0) {
		return failed(noLogin ?? { kind: "exit", detail: `the engine exited with code ${exit.code ?? "unknown"}` });
	}
	if (seen.report === null) {
		return failed({ kind: "exit", detail: "the engine ended with no report" });
	}
	return { state: "done", failure: null, resetAt: null, report: seen.report };
}
