// `limen seat sweep` (A-024, T-04, R-032): the one minute run of the seat over every registered project, and the
// install, removal and status of the user timer that runs it, with the usage poll's timer (R-059). Only this run and
// the explicit change commands finalize a job: the read commands and the coordinator's hook never reap. A run, through
// the runner of src/operation.ts (T-38), does for each project in parallel: the reap of every dead running job
// (src/runtime/reap.ts), the end of each finished job's scope that the user manager still lists, one more start of
// each criteria run whose runner is lost (src/job/criteria-runs.ts, R-159) and of each review's filing whose runner is
// lost (src/job/filing.ts, R-070), the owner's hold of a
// commit that holds publication, then each owner change the owner landed, then each escalation the owner resolved
// through the owner channel, when no job of the project runs (src/runtime/hold-step.ts, src/runtime/owner-step.ts,
// src/runtime/escalation-step.ts), the wake of a quality pass due by the landings since the newest findings file
// (src/runtime/quality-step.ts), the filing of each research question's reports and judgment on main and the end of
// each question, which frees its job slot (src/runtime/research-step.ts, R-202), the resume of each job the
// subscription limit stopped and the
// release of the wakes the limit kept from a coordinator
// (src/runtime/resuming.ts), the removal of the refusal files of coordinator processes that are gone, one Herdr ring
// for an end nobody heard of, and the read of the check runs of the published commit on GitHub, at most every 5
// minutes, which wakes the coordinator for a failed one (src/runtime/checks-step.ts); after these, once a day per
// project, the daily steps: prune (src/runtime/pruning.ts), retire (src/runtime/retiring.ts) and the close of leftover
// Herdr tabs, so the sweep is the one caller of prune and retire besides land and abandon (D-097 (4), T-26 (2)); then,
// once, the removal of the start
// queue's dead entries and the report of the account's foreign work (T-42, A-029, R-060), which `--status` shows and
// the alerts read. A job record that does not read and a step that fails are named with their reasons once every
// other job, step and project is done (z. 10), and the run ends with the worst class among them (T-02). It refuses to
// run inside a job's scope, since it would signal the scope it runs in, and so does the install, since a job makes no
// timer (T-42).
import * as fs from "node:fs";
import { userInfo } from "node:os";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite, atomicWriteSync, TEMPORARY_NAME } from "../atomic-write.ts";
import { proxyValues } from "../config.ts";
import { removeDeadRefusals } from "../integrations/coordinator-refusals.ts";
import { closeLeftoverTabs, showSeatNotification } from "../integrations/herdr.ts";
import { recoverRuns } from "../job/criteria-runs.ts";
import { recoverFiling } from "../job/filing.ts";
import { isTerminal } from "../job/job.ts";
import {
	advisorySource,
	type JobRecord,
	jobFolderNames,
	readRecord,
	type SideFailure,
	unmigratedFolder,
} from "../job/record.ts";
import { advisoryFamily, receiptFamily } from "../job/wake-delivery.ts";
import { runOperation, stepFailure } from "../operation.ts";
import {
	type CommandText,
	environmentError,
	failureOf,
	LimenError,
	refused,
	usageError,
	worstFailure,
} from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { installSweepUnits, SWEEP_TIMER, USAGE_TIMER, uninstallSweepUnits } from "../platform/systemd-units.ts";
import { updateRegisteredProjects } from "../project/seat.ts";
import { sweepLines, usagePollLines } from "../project/summary.ts";
import { listSink } from "../side.ts";
import { hasCode } from "../system-error.ts";
import { checksStep } from "./checks-step.ts";
import { escalationStep } from "./escalation-step.ts";
import {
	foreignWorkFile,
	foreignWorkLines,
	foundLine,
	gatherForeignWork,
	readForeignWork,
	writeForeignWork,
} from "./foreign-work.ts";
import { holdStep } from "./hold-step.ts";
import { ownJobScope } from "./launcher.ts";
import { ownerStep } from "./owner-step.ts";
import { heldLine, keptLine, type PruneKept, pruneFinishedWorktrees, pruneLine, trashLine } from "./pruning.ts";
import { qualityStep } from "./quality-step.ts";
import { confirmDeadJobs, eachRecord, endLeftoverScopes, type JobFailure, orSweepFailure } from "./reap.ts";
import { researchStep } from "./research-step.ts";
import { resumeAfterQuota } from "./resuming.ts";
import { retiredLine, retireMarkedJobs } from "./retiring.ts";
import { removeDeadEntries } from "./start-queue.ts";

/** The package root of the running CLI, whose `bin/limen` the sweep's service runs (`/opt/limen` on the seat). */
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** How old a job's seat event is before the sweep rings for it; a constant, as no setting chooses it (R-015). */
const SEAT_RING_MS = 5 * 60_000;
/** The command that runs the sweep again, the `next` of a run that failed. */
const AGAIN = "limen seat sweep";
/**
 * The file of a project's `.limen/` that holds the time, ISO, of its last daily steps that all succeeded (D-097 (4)
 * (a)); `.limen/last-sweep` is the wake hook's tick, another stamp (Decision 1).
 */
const DAILY_STAMP = "daily-sweep";
/** How old a project's daily stamp is before its daily steps are due again; a constant, as no setting chooses it. */
const DAILY_MS = 24 * 60 * 60_000;

/** The flags of `limen seat sweep`, of which a call gives at most one. */
export type SweepFlags = { readonly install: boolean; readonly uninstall: boolean; readonly status: boolean };
type Mode = "run" | "install" | "uninstall" | "status";

/** `limen seat sweep` with `flags`: a run, or the install, removal or status of its timer; `again` is its command
 * line. */
export async function seatSweep(flags: SweepFlags, out: CommandText, again: string): Promise<void> {
	await runOperation<Mode, void>({
		again,
		validate: async () => {
			const mode = modeOf(flags);
			if (mode === "run" || mode === "install") {
				refuseInJob(mode);
			}
			if (mode === "install") {
				requireLinger();
			}
			return mode;
		},
		apply: async (mode) => {
			if (mode === "run") {
				await sweepSeat(out);
			} else if (mode === "install") {
				printed(out, await installSweepUnits(PACKAGE_ROOT, proxyValues(process.env)));
			} else if (mode === "uninstall") {
				printed(out, await uninstallSweepUnits());
			} else {
				await sweepStatus(out);
			}
		},
	});
}

/**
 * `--status`: the lines `limen status` prints of the sweep and of the usage poll, or that each timer is active, then
 * the foreign work of the last run's report (R-060). A report that does not read is the environment's failure, after
 * the timers' lines (T-01).
 */
async function sweepStatus(out: CommandText): Promise<void> {
	const [sweep, usage] = [sweepLines(), usagePollLines()];
	printed(out, [
		...(sweep.length === 0 ? [`${SWEEP_TIMER} is active`] : sweep),
		...(usage.length === 0 ? [`${USAGE_TIMER} is active`] : usage),
	]);
	const report = await readForeignWork();
	if (report instanceof LimenError) {
		throw report;
	}
	printed(out, foreignWorkLines(report));
}

/** The one mode the flags name; a usage error for two or three of them, which exclude each other. */
function modeOf(flags: SweepFlags): Mode {
	const given = (["install", "uninstall", "status"] as const).filter((flag) => flags[flag]);
	if (given.length > 1) {
		throw usageError(
			"SWEEP_FLAGS",
			`limen seat sweep takes one of --install, --uninstall and --status, not ${given.map((flag) => `--${flag}`).join(" and ")}`,
			"limen seat sweep --help",
		);
	}
	return given[0] ?? "run";
}

/**
 * SWEEP_IN_JOB: a run inside a job's scope would signal that scope, and itself with it, and an install there would make
 * an agent's lasting timer (T-42), so either refuses first.
 */
function refuseInJob(mode: "run" | "install"): void {
	const scope = ownJobScope();
	if (scope === undefined) {
		return;
	}
	const message =
		mode === "run"
			? `limen seat sweep runs in the scope ${scope} of a job, which a run could end with itself in it; run it from outside every job: its timer, or a shell of the agents' account`
			: `limen seat sweep --install runs in the scope ${scope} of a job, and a job makes no timer, whose work would run outside every check; install it from a shell of the agents' account outside every job`;
	throw refused("SWEEP_IN_JOB", message);
}

/**
 * NO_LINGER (A-024): without lingering the account's user manager, and the sweep's timer with it, stops when its last
 * login session ends, so the install stops before it writes, and names root's command.
 */
function requireLinger(): void {
	const account = userInfo().username;
	if (!platform.lingers(account)) {
		throw environmentError(
			"NO_LINGER",
			`the user manager of ${account} stops with its last login session, and the sweep's timer with it; as root, run loginctl enable-linger ${account}, then install again`,
			"limen seat sweep --install",
		);
	}
}

/** Each line of `lines` on stdout, as the shared wrapper prints a command's text (D-061 (3)). */
function printed(out: CommandText, lines: readonly string[]): void {
	for (const line of lines) {
		out.line(line);
	}
}

/** A step of the run that failed: where, the failure, and the root of the project it failed for, when one. */
type Failed = { readonly where: string; readonly error: unknown; readonly project?: string };

/**
 * One run over every registered project: each project's steps in parallel, then the start queue's dead entries once.
 * The user manager's units are listed once for every project; when this process runs under none, the scopes of
 * finished jobs are not read, and the run names that.
 */
async function sweepSeat(out: CommandText): Promise<void> {
	const projects = await updateRegisteredProjects((registered) =>
		registered.filter((root) => isAbsolute(root) && fs.existsSync(root) && fs.statSync(root).isDirectory()),
	);
	const units = await platform.userUnits();
	const failed: Failed[] = [];
	if (units === undefined) {
		const message =
			"this process runs under no systemd user manager, so the sweep cannot list the scopes of finished jobs";
		failed.push({ where: "the seat", error: environmentError("NO_USER_MANAGER", message, AGAIN) });
	}
	const live = units === undefined ? undefined : new Set(units.map(({ unit }) => unit));
	for (const failures of await Promise.all(projects.map((root) => sweepProject(root, live, out)))) {
		failed.push(...failures);
	}
	const dead = await orSweepFailure(removeDeadEntries);
	if ("failed" in dead) {
		failed.push({ where: "the start queue", error: dead.failed });
	} else if (dead.done > 0) {
		out.line(`removed ${dead.done} dead ${dead.done === 1 ? "entry" : "entries"} of the start queue`);
	}
	failed.push(...(await reportForeignWork(projects, out)));
	out.line(`swept ${projects.length} ${projects.length === 1 ? "project" : "projects"}`);
	if (failed.length > 0) {
		throw runFailure(failed);
	}
}

/**
 * The reviews of the project's jobs in `jobs` whose filing's runner is lost (R-070): each starts once more, or after its
 * second start is recorded `not filed` (src/job/filing.ts). A job that fails to read or to start is returned with its
 * failure, and the other jobs go on.
 */
async function recoverFilings(jobs: string, out: CommandText): Promise<readonly JobFailure[]> {
	const failed: JobFailure[] = [];
	await eachRecord(jobs, failed, async (_id, jobDir, record) => {
		if (record !== undefined) {
			await recoverFiling(jobDir, record, out);
		}
	});
	return failed;
}

/** Where the run names a failure of its report of foreign work. */
const FOREIGN_WORK = "the report of foreign work";

/**
 * The criteria runs of the project's jobs in `jobs` whose runner is lost (R-159 Decision 9): each starts once more, or
 * after its second start is recorded `not run` (src/job/criteria-runs.ts). A job that fails to read or to start is
 * returned with its failure, and the other jobs go on.
 */
async function recoverCriteriaRuns(jobs: string, out: CommandText): Promise<readonly JobFailure[]> {
	const failed: JobFailure[] = [];
	await eachRecord(jobs, failed, async (_id, jobDir, record) => {
		if (record !== undefined) {
			await recoverRuns(jobDir, record, out);
		}
	});
	return failed;
}

/**
 * The run's report of foreign work (T-42, A-029, src/runtime/foreign-work.ts): the account's user timers but Limen's,
 * its crontab entries, its `at` jobs and its engines outside every job's and live coordinator's scope among
 * `projects`, written whole into the account's Limen home at every run, with one line that counts them when there is
 * any. It stops, removes and signals nothing. Each reading that failed, and a report that could not be written, is
 * returned to be named with the run's other failures (T-01), and the report still holds what the other readings found.
 */
async function reportForeignWork(projects: readonly string[], out: CommandText): Promise<readonly Failed[]> {
	const reported = await orSweepFailure(async () => {
		const { report, failures } = await gatherForeignWork(projects, new Date());
		await writeForeignWork(foreignWorkFile(), report);
		const found = foundLine(report);
		if (found !== undefined) {
			out.line(found);
		}
		return failures;
	});
	const failures = "failed" in reported ? [reported.failed] : reported.done;
	return failures.map((error) => ({ where: FOREIGN_WORK, error }));
}

/**
 * The run's failure (T-02): each step that failed on its line, by where it failed, its message and its code, once per
 * project, with the class and the code of the worst of them (`worstFailure` of src/outcome.ts), which a timer reads. A
 * step's failure has the class `stepFailure` gives it, so none is a refusal.
 */
function runFailure(failed: readonly Failed[]): LimenError {
	const failures = failed.map(({ where, error, project }) => ({
		where,
		project,
		failure: failureOf(stepFailure(error)),
	}));
	const worst = worstFailure(failures).failure;
	// A job that fails to read in several steps of its project, the daily ones among them, is named once, where it
	// failed first: one failure of one project, with its message and its code, is one line, and the same failure of
	// another project is a line of its own (T-01, R-101 review round 1, F6).
	const named = new Map<string, string>();
	for (const { where, project, failure } of failures) {
		const said = `${failure.message} (${failure.code})`;
		const key = `${project ?? ""}\n${said}`;
		if (!named.has(key)) {
			named.set(key, `${where}: ${said}`);
		}
	}
	const lines = [...named.values()];
	return new LimenError({
		class: worst.class,
		code: worst.code,
		message: [`the sweep did not finish ${counted(lines.length)}:`, ...lines].join("\n"),
		next: AGAIN,
		cause: new AggregateError(failed.map(({ error }) => error)),
	});
}

const counted = (steps: number) => (steps === 1 ? "one step" : `${steps} steps`);

/**
 * The steps of one project: its dead running jobs reaped, the scopes its finished jobs left in `live` ended (none when
 * the units could not be listed), its lost runners of criteria runs and of reviews' filings started again or their work
 * recorded as ended, the owner's hold, owner changes and escalations done, its quality wake left when a pass is due,
 * its open research questions' reports and judgments filed on main and their ends written, which free their job slots
 * (`researchStep`), its jobs due after the subscription limit resumed and its owed wakes released, the refusal files of
 * its coordinator processes that are gone removed, its unheard ends rung for, the check runs of its published commit
 * read, and then its daily steps when they are due (`dailySteps`). A job that fails to read, to end or to resume, a
 * research question whose filing or end fails, and a step that fails, are returned with where they failed and the
 * project's root, and stop neither the project's other jobs and questions nor its other steps (z. 10, R-032 review
 * round 1, note 8).
 */
async function sweepProject(
	root: string,
	live: ReadonlySet<string> | undefined,
	out: CommandText,
): Promise<readonly Failed[]> {
	const jobs = join(root, ".limen", "jobs");
	const failed: Failed[] = [];
	const step = async (work: () => Promise<readonly JobFailure[] | undefined>) => {
		const ran = await orSweepFailure(work);
		if ("failed" in ran) {
			failed.push({ where: root, error: ran.failed });
		} else {
			failed.push(...(ran.done ?? []).map(({ jobDir, error }) => ({ where: jobDir, error })));
		}
	};
	await step(() => confirmDeadJobs(jobs));
	if (live !== undefined) {
		await step(() => endLeftoverScopes(jobs, live));
	}
	// After the reap, whose end of a dead job writes and starts that job's run itself (R-159 Decision 9).
	await step(() => recoverCriteriaRuns(jobs, out));
	// After the criteria runs' recovery, as a review's filing is started the same way (R-070 Change 5).
	await step(() => recoverFilings(jobs, out));
	// After the reap and the scopes' end, so that a dead job does not count as running, and before the quota resume, so
	// that no resumed job starts on a main the hold is about to move (R-134 Decision 8).
	await step(async () => {
		await holdStep(root, out);
		return undefined;
	});
	// After the hold step, so that a held commit leaves main before an owner change is merged onto it, and before the
	// quota resume for the hold's reason (R-135 Decision 8).
	await step(async () => {
		await ownerStep(root, out);
		return undefined;
	});
	// After the owner step, as the owner's other decision on the project, and before the quota resume, so that no resumed
	// job of a ticket the owner abandoned starts first (R-178 Change 7).
	await step(async () => {
		await escalationStep(root, out);
		return undefined;
	});
	// After the escalation step, as one more step whose failure is named with the others; it moves nothing and only reads
	// main's history, so it waits for no job (R-079 Change 3).
	await step(async () => {
		await qualityStep(root, out);
		return undefined;
	});
	// After the escalation step and before the quota resume, so a question that ended frees its job slot for a job the
	// resume starts in the same run (R-202 B5 (a)); its failures are named per question's record.
	await step(() => researchStep(root, out));
	// After the reap, so that a dead job is finalized before it can be a candidate (R-034 Decision 1).
	await step(() => resumeAfterQuota(root, out));
	await step(async () => {
		await removeDeadRefusals(root);
		return undefined;
	});
	await step(() => ringUnheard(root, jobs, out));
	// Last of the minute steps, since it moves nothing and only reads GitHub (R-122 Decision 9).
	await step(async () => {
		await checksStep(root, out);
		return undefined;
	});
	// After the minute steps, so that a job the reap finalized is pruned and retired as a finished one (D-097 (4) (a)).
	failed.push(...(await dailySteps(root, out)));
	return failed.map((each) => ({ ...each, project: root }));
}

/**
 * The daily steps of the project at `root`, when its stamp is absent or at least 24 hours old (`dailyDue`): prune,
 * retire, and the close of leftover Herdr tabs, in that order, each one whether or not one before it failed, as the
 * minute steps run. Each line of a removal, a move or a retire goes out, and of a job folder that prune or retire keeps
 * since another process holds a lock its move needs, which keeps the step a success (R-104), and a `kept` line once,
 * though prune and retire both keep a worktree. A moved worktree whose delete failed is a line of its own, the step's
 * side failure, which keeps the step a success too (R-236 Decision 1). Only when every step succeeded is the stamp
 * written, atomically, and named; a step that fails is returned, named `<root> (daily <step>)`, with no stamp, so the
 * next minute's run does the daily steps again (T-02). A manual run does what the timer does (D-097 (4) (a)).
 */
async function dailySteps(root: string, out: CommandText): Promise<readonly Failed[]> {
	const where = (step: string) => `${root} (daily ${step})`;
	const due = await orSweepFailure(() => dailyDue(root));
	if ("failed" in due) {
		return [{ where: where("stamp"), error: due.failed }];
	}
	if (!due.done) {
		return [];
	}
	const kept = new Set<string>();
	const keptLines = (list: readonly PruneKept[]) => {
		const lines = list.map(keptLine).filter((line) => !kept.has(line));
		for (const line of lines) {
			kept.add(line);
		}
		return [...new Set(lines)];
	};
	const steps: ReadonlyArray<readonly [string, () => Promise<readonly string[]>]> = [
		[
			"prune",
			async () => {
				const trash: SideFailure[] = [];
				const pruned = await pruneFinishedWorktrees(root, listSink(trash));
				const held = pruned.held.map((id) => heldLine(id, "prune"));
				return [...pruned.removed.map(pruneLine), ...keptLines(pruned.kept), ...held, ...trash.map(trashLine)];
			},
		],
		[
			"retire",
			async () => {
				const trash: SideFailure[] = [];
				const { retired, held, branches, kept: stays } = await retireMarkedJobs(root, listSink(trash));
				const deleted = branches === 0 ? [] : [`deleted ${branches} landed branch${branches === 1 ? "" : "es"}`];
				const waiting = held.map((id) => heldLine(id, "retire"));
				return [...keptLines(stays), ...retired.map(retiredLine), ...waiting, ...deleted, ...trash.map(trashLine)];
			},
		],
		["close of leftover tabs", () => closeLeftoverTabs(root)],
	];
	const failed: Failed[] = [];
	for (const [name, work] of steps) {
		const ran = await orSweepFailure(work);
		if ("failed" in ran) {
			failed.push({ where: where(name), error: ran.failed });
		} else {
			printed(out, ran.done);
		}
	}
	if (failed.length > 0) {
		return failed;
	}
	// The bare time, which `Date.parse` reads as it is.
	const stamp = await orSweepFailure(() => atomicWrite(join(root, ".limen", DAILY_STAMP), new Date().toISOString()));
	if ("failed" in stamp) {
		return [{ where: where("stamp"), error: stamp.failed }];
	}
	out.line(`ran the daily steps of ${root}`);
	return [];
}

/**
 * Whether the daily steps of the project at `root` are due: its stamp is absent, holds no time, or holds a time at
 * least `DAILY_MS` before now, or one after now, as a clock set back leaves it, which would hold them off for as long.
 */
function dailyDue(root: string): boolean {
	const stamp = join(root, ".limen", DAILY_STAMP);
	if (!fs.existsSync(stamp)) {
		return true;
	}
	const age = Date.now() - Date.parse(fs.readFileSync(stamp, "utf8").trim());
	return !(age >= 0 && age < DAILY_MS);
}

/**
 * One Herdr notification for each event of the project that no coordinator heard of, unless the coordinator's hook
 * stamped `.limen/last-sweep` within `SEAT_RING_MS` and so delivers its own wakes. A folder of an older Limen holds no
 * event the reap did not name already; a record that fails to read is returned, and the other jobs are rung for.
 */
async function ringUnheard(root: string, jobs: string, out: CommandText): Promise<readonly JobFailure[]> {
	if (Date.now() - modified(join(root, ".limen", "last-sweep")) < SEAT_RING_MS) {
		return [];
	}
	const failed: JobFailure[] = [];
	for (const id of await jobFolderNames(jobs)) {
		const job = join(jobs, id);
		const rung = await orSweepFailure(() => ringFor(root, job, id, out));
		if ("failed" in rung) {
			failed.push({ jobDir: job, error: rung.failed });
		}
	}
	return failed;
}

/** One Herdr notification for the event of the job `id` in `job` that no coordinator heard of, once it is due and claimed. */
async function ringFor(root: string, job: string, id: string, out: CommandText): Promise<void> {
	const record = unmigratedFolder(job) ? undefined : await readRecord(job);
	const due = record && seatEvent(job, record);
	if (!(record && due?.since) || Date.now() - due.since < SEAT_RING_MS || !claimSeatEvent(job, due)) {
		return;
	}
	const title = `limen: ${record.label || id}${due.headline}`;
	if (!(await showSeatNotification(title, `job ${id} · ${root}`))) {
		out.diagnostic(`seat notification failed for ${id}; event recorded to avoid an ambiguous retry`);
	}
}

const modified = (path: string) => (fs.existsSync(path) ? fs.statSync(path).mtimeMs : 0);

type SeatEvent = { readonly since: number; readonly event: string; readonly headline: string };
/**
 * What the seat has not heard about a job yet: an advisory of a running job whose source no coordinator heard, keyed
 * by its source and its time (the D-092 note), or its terminal state, keyed by the record's finish time (D-057 (7.7)).
 * A record the migration wrote is history only: the Limen that ran its job rang for it (D-057 (4)).
 */
function seatEvent(job: string, record: JobRecord): SeatEvent | undefined {
	if (record.migrated) {
		return;
	}
	const delivered = fs.existsSync(join(job, "notify", "delivered"))
		? fs.readdirSync(join(job, "notify", "delivered")).filter((name) => !TEMPORARY_NAME.test(name))
		: [];
	const heard = new Set(delivered.map(receiptFamily));
	if (record.state === "running") {
		const advisory = record.advisory;
		const family = advisory ? advisoryFamily(advisorySource(advisory)) : undefined;
		if (!advisory || family === undefined || heard.has(family)) {
			return;
		}
		const since = Date.parse(advisory.at);
		return { since, event: `${family}.${since}`, headline: " · advisory" };
	}
	if (!isTerminal(record.state) || heard.has("_completion")) {
		return;
	}
	const since = Date.parse(record.finishedAt ?? "") || 0;
	return { since, event: `_terminal.${record.state}.${since}`, headline: ` is ${record.state}` };
}

/**
 * Claim before transport: a concurrent sweep or ambiguous failure must not replay this event. False when claimed
 * already. A record changes nothing after its terminal state, so any marker of that state is this event, one an older
 * Limen keyed by a file's time included.
 */
function claimSeatEvent(job: string, { since, event }: SeatEvent): boolean {
	const seat = join(job, "notify", "seat");
	const markers = fs.existsSync(seat) ? fs.readdirSync(seat) : [];
	const terminal = event.startsWith("_terminal.") ? `${event.split(".").slice(0, 2).join(".")}.` : undefined;
	const claimed = (name: string) =>
		name === event ||
		(terminal !== undefined && name.startsWith(terminal)) ||
		(/^\d+$/.test(name) && Number(name) >= since);
	if (markers.some(claimed)) {
		return false;
	}
	fs.mkdirSync(seat, { recursive: true });
	try {
		atomicWriteSync(join(seat, event), `${new Date().toISOString()}\n`, { exclusive: true });
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	return true;
}
