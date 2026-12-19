// Herdr, the terminal multiplexer Limen's jobs and coordinators run in: a job's watch, log and diff tabs, their places
// recorded in the job's folder, `limen open`, the one close of a job's recorded tabs that the seat sweep, `limen land`,
// `limen ticket done` and `limen abandon` share (R-103), and the seat's notifications. Each Herdr call's outcome is a
// value (`herdrAnswer`): its answer read by a validator of src/boundary.ts, or its failure, HERDR_FAILED or BAD_DATA.
// The close's bound and its retry's wait run on the process's clock (src/clock.ts, R-266).
import { type ChildProcess, execFile, spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { appendFile, mkdir, readFile, rm } from "node:fs/promises";
import { basename } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { arrayOf, at, matching, object, optional, parseJson, shownField, type Validator } from "../boundary.ts";
import { type Clock, processClock } from "../clock.ts";
import { testKnob } from "../config.ts";
import { closedJobFeatures, isTerminal } from "../job/job.ts";
import { type JobRecord, jobFolders, readRecord } from "../job/record.ts";
import { type JobReference, resolveJob } from "../job/reference.ts";
import { runOperation } from "../operation.ts";
import { environmentError, LimenError, refused } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { limenRoot } from "../project/git.ts";
import { startOutsideJob } from "../runtime/launcher.ts";
import { bestEffort, type SideError, type SideFailureSink } from "../side.ts";
import { closedFeatures } from "../spec/lanes.ts";
import { missingPath } from "../system-error.ts";

export type HerdrPlace = {
	readonly workspace: string;
	readonly tab: string;
	readonly pane: string;
	readonly mode: "watch" | "log" | "diff";
};

export function herdrAvailable(): boolean {
	return process.env.HERDR_ENV === "1" && Boolean(herdrBinary());
}

export async function openWatchTab(input: {
	readonly jobDir: string;
	readonly label: string;
	readonly cwd: string;
	readonly logPath: string;
	readonly role: string;
}): Promise<HerdrPlace | undefined> {
	if (process.env.HERDR_ENV !== "1") {
		return;
	}
	return createTab({ ...input, label: `${input.label} · running`, mode: "watch", follow: true, focus: false });
}

/**
 * Terminal jobs leave no open tabs. A detached closer does the close so finalize never waits on Herdr; the closer
 * records the result in the job log. It runs in a systemd user scope of its own, so the end of the job's scope, which
 * follows, does not end it (A-029).
 */
export async function settleJobTab(jobDir: string): Promise<void> {
	const place = await readPlace(jobDir);
	if (!place) {
		return;
	}
	const herdr = herdrBinary();
	if (!herdr) {
		return skip(jobDir, "herdr is not available");
	}
	// The closer has no caller, so its sink of the log's lines rejects: a line the log does not take ends the closer
	// with that failure, after its close (T-01), as a failed append ends a job's finisher.
	const sink = "{ add: ({ error }) => Promise.reject(error) }";
	const closer = `import { closeJobTab } from ${JSON.stringify(import.meta.url)}; await closeJobTab(${JSON.stringify(herdr)}, ${JSON.stringify(jobDir)}, ${JSON.stringify(place.tab)}, Number.POSITIVE_INFINITY, ${sink});`;
	const args = ["--no-warnings", "--input-type=module", "--eval", closer];
	// The close is a side channel of the job's end (A-029): a closer that does not start is a line of the job's log.
	await bestEffort(skipSink(jobDir), "tab close could not start", () =>
		startOutsideJob(process.execPath, args, { env: process.env }),
	);
}

/** The bound of one Herdr call that closes or reads a job's tab; a constant, as no setting chooses it (R-015). */
const TAB_CALL_MS = 10_000;
/** The wait before the one retry of a tab's close, on the process's clock (R-266). */
const RETRY_MS = 1_000;
/**
 * The bound of the seat sweep's daily close of leftover tabs, so a hung Herdr leaves the prune and the retire most of
 * the sweep unit's 300 s (R-103, Decision 23 (d)); a constant, as no setting chooses it (R-015), on the process's clock
 * (R-266).
 */
const LEFTOVER_CLOSE_MS = 60_000;
/**
 * The file of a place's folder that names the tab Limen found closed there, so no close asks Herdr about it again
 * (R-103, Decision 23 (a)): Limen's own bookkeeping, which a new tab recorded in that place removes.
 */
const CLOSED_MARK = "closed";

/**
 * When a close of tabs ends: its `deadline` on `clock`, the daily close's 60 s from its start, or no end
 * (`Number.POSITIVE_INFINITY`) for the close of one job's tabs, whose calls end by their own bound alone.
 */
type CloseBound = { readonly deadline: number; readonly clock: Clock };

/** Whether the close of `bound` has no time left; one with no end never reads its clock. */
function boundPassed(bound: CloseBound): boolean {
	return Number.isFinite(bound.deadline) && bound.clock.now() >= bound.deadline;
}

/**
 * The closer of a job's tab: close the tab, retry a refusal once, and record the result in the job log, whose lines go
 * through `sink` (`noteTabClose`). Returns whether the tab is closed, also when Herdr had closed it already; false when
 * it stays open after the retry. Each call ends by `deadline` on `clock` too, and a refusal with no time left for its
 * retry is not tried again; the retry's wait runs on `clock` (R-266).
 */
export async function closeJobTab(
	herdr: string,
	jobDir: string,
	tab: string,
	deadline: number,
	sink: SideFailureSink,
	clock: Clock = processClock(),
): Promise<boolean> {
	const note = (message: string) => noteTabClose(jobDir, tab, message, sink);
	const bound: CloseBound = { deadline, clock };
	let refusal = "";
	for (const attempt of [1, 2]) {
		const closed = await closeCall(herdr, ["tab", "close", tab], DONE, bound);
		if (closed === true) {
			await note(attempt === 1 ? "closed" : "closed on retry");
			return true;
		}
		if (herdrCodeOf(closed) === "tab_not_found") {
			await note("already closed");
			return true;
		}
		refusal = closed.message;
		if (attempt === 1 && Number.isFinite(deadline) && deadline - clock.now() <= RETRY_MS) {
			await note(`failed with no time left for a retry (${refusal})`);
			return false;
		}
		if (attempt === 1) {
			await note(`refused (${refusal}); retrying once`);
			await clock.sleep(RETRY_MS);
		}
	}
	await note(`failed after one retry (${refusal})`);
	// The tab stays open; its label must stop saying running.
	const record = await readRecord(jobDir);
	advisoryCall(herdr, ["tab", "rename", tab, `${jobLabel(jobDir, record)} · ${record?.state ?? "finished"}`]);
	return false;
}

/**
 * The close of the recorded tabs of the finished job at `jobDir` that `limen land`'s `cleaned` step, `limen ticket
 * done` and `limen abandon` make (D-096 (3) (i), T-18 (1)): synchronous, as the seat sweep closes leftover tabs
 * (`closeRecordedTabs`), one line for each tab it closes or that stays open. With no Herdr it is one line, and the
 * caller's step is done; a job with no recorded tab, or only tabs a close found gone, gives none. A retry waits on
 * `clock`.
 */
export async function closeJobTabs(jobDir: string, clock: Clock = processClock()): Promise<string[]> {
	const tabs = await recordedTabs(jobDir, await readRecord(jobDir));
	if (tabs.length === 0) {
		return [];
	}
	const herdr = herdrBinary();
	if (!herdr) {
		const [count, one] = [tabs.length, tabs.length === 1];
		return [
			`herdr is not available, so the ${count} Herdr ${one ? "tab" : "tabs"} of job ${shownField(basename(jobDir))} ${one ? "stays" : "stay"} open`,
		];
	}
	const named = (tab: RecordedTab) => `the Herdr tab ${shownField(tab.tab)} of job ${shownField(basename(tab.jobDir))}`;
	return (await closeRecordedTabs(herdr, tabs, named, { deadline: Number.POSITIVE_INFINITY, clock })).lines;
}

/**
 * `limen ticket done`'s close of tabs, after its markers (D-096 (3) (i)): the recorded tabs of every finished job of
 * the project at `root` whose features are all closed (`closedJobFeatures`, the seat sweep's rule, T-25) and include
 * one of the tickets `codes`, so a job with a feature still open keeps its tabs; one `closeJobTabs` per job.
 */
export async function closeTicketTabs(root: string, codes: readonly string[]): Promise<string[]> {
	const jobsRoot = `${root}/.limen/jobs`;
	const wanted = new Set(codes.map((code) => code.toUpperCase()));
	const closed = closedFeatures(root);
	const lines: string[] = [];
	for (const id of await jobFolders(jobsRoot)) {
		const jobDir = `${jobsRoot}/${id}`;
		const record = await readRecord(jobDir);
		const features = record && isTerminal(record.state) ? closedJobFeatures(record.label ?? "", id, closed) : [];
		if (features.some((feature) => wanted.has(feature))) {
			lines.push(...(await closeJobTabs(jobDir)));
		}
	}
	return lines;
}

/** A tab a finished job recorded: the job's folder, the label its tabs start with, its place, and the tab's id. */
type RecordedTab = {
	readonly jobDir: string;
	readonly label: string;
	readonly place: "diff" | undefined;
	readonly tab: string;
};

/**
 * The one close of a job's recorded tabs `tabs` (T-25, R-103 Decision 21), which the seat sweep's daily step, `limen
 * land`, `limen ticket done` and `limen abandon` share: each tab that Herdr lists with the job's label closes as
 * `closeJobTab` closes one, with its bound and one retry. Every recorded place is a tab Limen made for the job, and a
 * tab id Herdr gave again carries another label, so the label check leaves every tab that is not the job's, the
 * coordinator's among them; a run from a Herdr pane also leaves its own `HERDR_TAB_ID`. A tab that closes, or that
 * Herdr no longer lists, is marked closed in its place's folder, so no later close asks about it; one that stays open
 * is not (Decision 23 (a)). Each line names the tab as `named` does; a tab id, a job name and Herdr's error text reach
 * the coordinator's model, so each is escaped (`shownField`; z. 15, R-101 review round 2, G1). A line of the close that
 * the job's log does not take is a line here too, after the tab's own (T-01). A tab it reaches no more before the
 * deadline of `bound` asks Herdr nothing and comes back in `unreached`.
 */
async function closeRecordedTabs(
	herdr: string,
	tabs: readonly RecordedTab[],
	named: (tab: RecordedTab) => string,
	bound: CloseBound,
): Promise<{ readonly lines: string[]; readonly unreached: RecordedTab[] }> {
	const own = process.env.HERDR_TAB_ID?.trim();
	const lines: string[] = [];
	const unreached: RecordedTab[] = [];
	for (const recorded of tabs) {
		if (recorded.tab === own) {
			continue;
		}
		if (boundPassed(bound)) {
			unreached.push(recorded);
			continue;
		}
		const unlogged: SideError[] = [];
		const sink = {
			add: (failure: SideError) => {
				unlogged.push(failure);
			},
		};
		const listed = await listedTab(herdr, recorded.tab, bound);
		if (listed === undefined) {
			// The closer's word for a tab Herdr does not find goes to the job's log (R-103, review round 1, F2).
			await noteTabClose(recorded.jobDir, recorded.tab, "already closed", sink);
			await markClosed(recorded);
		} else if ("unread" in listed) {
			lines.push(`${named(recorded)} stays open: herdr tab get failed (${shownField(listed.unread)})`);
		} else if (listed.label === recorded.label || listed.label.startsWith(`${recorded.label} · `)) {
			const closed = await closeJobTab(herdr, recorded.jobDir, recorded.tab, bound.deadline, sink, bound.clock);
			if (closed) {
				await markClosed(recorded);
			}
			lines.push(closed ? `closed ${named(recorded)}` : `${named(recorded)} did not close; its log says why`);
		}
		for (const { error } of unlogged) {
			lines.push(`${named(recorded)} has no line in its job's log: ${shownField(wordsOf(error))}`);
		}
	}
	return { lines, unreached };
}

/** The tabs of the job at `jobDir` that it recorded (`herdr/`, `herdr/diff/`), the log tab first, but those marked closed. */
async function recordedTabs(jobDir: string, record: JobRecord | undefined): Promise<RecordedTab[]> {
	const tabs: RecordedTab[] = [];
	for (const place of [undefined, "diff"] as const) {
		const recorded = await readPlace(jobDir, place);
		if (recorded && (await text(`${placeFolder(jobDir, place)}/${CLOSED_MARK}`)) !== recorded.tab) {
			tabs.push({ jobDir, label: jobLabel(jobDir, record), place, tab: recorded.tab });
		}
	}
	return tabs;
}

/**
 * The line of a tab's close in the job's log, `herdr tab close <tab>: <message>`, a side channel of the close (T-01):
 * a log that cannot take it hands its failure to `sink`, and the close goes on, since its result is the caller's line.
 */
async function noteTabClose(jobDir: string, tab: string, message: string, sink: SideFailureSink): Promise<void> {
	const line = `[limen ${new Date().toISOString()}] herdr tab close ${tab}: ${message}\n`;
	await bestEffort(sink, "the job's log", () => appendFile(`${jobDir}/log`, line));
}

/** Marks the place of `recorded` as holding a tab Limen found closed, by its tab id. */
async function markClosed(recorded: RecordedTab): Promise<void> {
	await atomicWrite(`${placeFolder(recorded.jobDir, recorded.place)}/${CLOSED_MARK}`, `${recorded.tab}\n`);
}

/** The folder of a job's recorded place: `herdr/` for its log or watch tab, `herdr/diff/` for its diff tab. */
function placeFolder(jobDir: string, record: "diff" | undefined): string {
	return record ? `${jobDir}/herdr/${record}` : `${jobDir}/herdr`;
}

/** The label of a job's tabs before the part after ` · `: the record's label, else the job's id. */
function jobLabel(jobDir: string, record: JobRecord | undefined): string {
	return record?.label || basename(jobDir);
}

/** The seat's notice as a Herdr notification; false when Herdr is missing or cannot show it. */
export async function showSeatNotification(title: string, body: string): Promise<boolean> {
	const herdr = herdrBinary();
	if (!herdr) {
		return false;
	}
	return notify(herdr, ["notification", "show", title, "--body", body, "--sound", "request"]);
}
/** How long a seat notice waits for Herdr; a constant, as no setting chooses it (R-015). */
const NOTIFY_TIMEOUT_MS = 2_000;
function notify(command: string, args: readonly string[]): Promise<boolean> {
	return new Promise((done) => execFile(command, args, { timeout: NOTIFY_TIMEOUT_MS }, (error) => done(!error)));
}

/**
 * `limen diff` in Herdr, the apply of its operation (src/integrations/hunk.ts): focuses the job's recorded diff tab,
 * or opens one that runs Hunk and records its place, so that a close finds it (D-096 (2)); returns the line that says
 * which. A tab Herdr does not open is the environment's failure, HERDR_FAILED.
 */
export async function openDiffTab(input: {
	readonly herdr: string;
	readonly jobDir: string;
	readonly label: string;
	readonly cwd: string;
	readonly workspaceCwd: string;
	readonly hunk: string;
	readonly args: readonly string[];
}): Promise<string> {
	const { herdr } = input;
	const recorded = await readPlace(input.jobDir, "diff");
	const there = recorded === undefined ? false : tabThere(herdr, recorded.tab);
	if (there instanceof LimenError) {
		await skip(input.jobDir, `the recorded diff tab's check failed, so a new one opens: ${there.message}`);
	}
	if (recorded && there === true) {
		call(herdr, ["tab", "focus", recorded.tab], DONE);
		return `focused ${input.label} diff`;
	}
	const place = await createTab({
		jobDir: input.jobDir,
		label: `${input.label} · diff`,
		cwd: input.cwd,
		workspaceCwd: input.workspaceCwd,
		logPath: `${input.jobDir}/log`,
		mode: "diff",
		follow: false,
		focus: true,
		herdr,
		shellOnly: true,
		record: "diff",
		strict: true,
	});
	call(herdr, ["pane", "run", place.pane, input.hunk, ...input.args], DONE);
	return `opened ${input.label} diff`;
}

/** What `limen open` decided: the job's folder, the project's root, whether the job runs, and the Herdr binary. */
type OpenPlan = { readonly jobDir: string; readonly cwd: string; readonly running: boolean; readonly herdr: string };

/**
 * `limen open`, a change command since it opens a Herdr tab and records its place so that a close finds it (D-096
 * (2), T-38): its validate resolves the job, reads its record and refuses with HERDR_UNAVAILABLE where Herdr is not;
 * its apply focuses or opens the tab. Returns the line that says what it did.
 */
export async function openJob(cwd: string, query: JobReference): Promise<string> {
	return runOperation<OpenPlan, string>({
		validate: async (view) => {
			const { jobDir } = await resolveJob(cwd, query, "read");
			const herdr = herdrBinary();
			if (!herdr) {
				throw refused("HERDR_UNAVAILABLE", "limen open opens the job's tab in Herdr, and Herdr is not available here");
			}
			const running = (await view.record(jobDir))?.state === "running";
			return { jobDir, cwd: limenRoot(cwd), running, herdr };
		},
		apply: (plan) => openJobPlace(plan),
	});
}

/**
 * The apply of `limen open`: focuses the job's recorded tab, or opens one that shows its log and records its place. A
 * check or a focus of the recorded tab that fails is a line of the job's log, and a new tab opens.
 */
async function openJobPlace(input: OpenPlan): Promise<string> {
	const { herdr } = input;
	const record = await readRecord(input.jobDir);
	const label = record?.label || basename(input.jobDir);
	const recorded = await readPlace(input.jobDir);
	const there = recorded === undefined ? false : tabThere(herdr, recorded.tab);
	const focused = recorded && there === true ? herdrAnswer(herdr, ["tab", "focus", recorded.tab], DONE) : there;
	if (focused === true) {
		return `focused ${label}`;
	}
	if (focused instanceof LimenError) {
		await skip(input.jobDir, focused.message);
	}
	const state = record?.state ?? "done";
	await createTab({
		jobDir: input.jobDir,
		label: `${label} · ${state}`,
		cwd: input.cwd,
		logPath: `${input.jobDir}/log`,
		mode: input.running ? "watch" : "log",
		follow: input.running,
		focus: true,
		herdr,
		strict: true,
	});
	return `opened ${label}`;
}

/**
 * The seat sweep's daily close of leftover Herdr tabs (D-096 (1), D-097 (4) (k), T-18 (1)): for every finished job of
 * the project at `root` whose features are all closed (`closedJobFeatures`), the tabs it recorded and no close marked
 * closed close as `closeRecordedTabs` closes a job's tabs. Returns one line for each tab it closed or that stays open:
 * a tab that does not close is a line, and the step is done (T-01). With no Herdr it is one line, which counts the tabs
 * that stay open. The whole close ends by `LEFTOVER_CLOSE_MS` on `clock`, so a hung Herdr cannot keep the sweep's unit
 * past its 300 s (R-103, Decision 23 (d)): once that passes it ends the call in flight, asks Herdr nothing more, names
 * the tabs it did not reach in one line, and the step is done, so the next daily run takes them.
 */
export async function closeLeftoverTabs(root: string, clock: Clock = processClock()): Promise<string[]> {
	const leftover = await leftoverTabs(root);
	const count = leftover.reduce((sum, tabs) => sum + tabs.length, 0);
	if (count === 0) {
		return [];
	}
	const herdr = herdrBinary();
	if (!herdr) {
		const one = count === 1;
		return [
			`herdr is not available, so the ${count} leftover ${one ? "tab" : "tabs"} of finished jobs of closed features ${one ? "stays" : "stay"} open`,
		];
	}
	const bound: CloseBound = { deadline: clock.now() + LEFTOVER_CLOSE_MS, clock };
	const named = (tab: RecordedTab) =>
		`the leftover Herdr tab ${shownField(tab.tab)} of job ${shownField(basename(tab.jobDir))}`;
	const lines: string[] = [];
	const unreached: RecordedTab[] = [];
	for (const tabs of leftover) {
		const closed = await closeRecordedTabs(herdr, tabs, named, bound);
		lines.push(...closed.lines);
		unreached.push(...closed.unreached);
	}
	if (unreached.length > 0) {
		const left = unreached.map((tab) => `${shownField(tab.tab)} of job ${shownField(basename(tab.jobDir))}`);
		const one = unreached.length === 1;
		lines.push(
			`the close of leftover Herdr tabs reached its bound of ${LEFTOVER_CLOSE_MS / 1000} s, so ${unreached.length} ${one ? "tab waits" : "tabs wait"} for the next daily run: ${left.join(", ")}`,
		);
	}
	return lines;
}

/**
 * The recorded tabs that no close marked closed of each finished job of the project at `root` whose features are all
 * closed, one list per job, the log tab first.
 */
async function leftoverTabs(root: string): Promise<RecordedTab[][]> {
	const jobsRoot = `${root}/.limen/jobs`;
	const closed = closedFeatures(root);
	const jobs: RecordedTab[][] = [];
	for (const id of await jobFolders(jobsRoot)) {
		const jobDir = `${jobsRoot}/${id}`;
		const record = await readRecord(jobDir);
		if (!(record && isTerminal(record.state)) || closedJobFeatures(record.label ?? "", id, closed).length === 0) {
			continue;
		}
		const tabs = await recordedTabs(jobDir, record);
		if (tabs.length > 0) {
			jobs.push(tabs);
		}
	}
	return jobs;
}

/**
 * The label Herdr lists the tab `tab` with, read within `TAB_CALL_MS` and by the deadline of `bound`; undefined when
 * Herdr lists no such tab, and the failure's words when the read fails another way or its answer does not read, so the
 * caller names it (T-01).
 */
async function listedTab(
	herdr: string,
	tab: string,
	bound: CloseBound,
): Promise<{ readonly label: string } | { readonly unread: string } | undefined> {
	const label = await closeCall(herdr, ["tab", "get", tab], TAB_LABEL, bound);
	if (!(label instanceof LimenError)) {
		return { label };
	}
	return herdrCodeOf(label) === "tab_not_found" ? undefined : { unread: label.message };
}

/**
 * One Herdr call of a close of tabs, its outcome as `herdrAnswer` gives one, run beside the caller: it ends by
 * `TAB_CALL_MS` of the machine's time, as each such call did, and by the deadline of `bound` on its clock, whose timer
 * is armed before the call starts and ends it with SIGTERM, as the call's own bound does, so the daily close's bound
 * passes on the tests' clock with no real wait (R-266). A clock that fails ends the call too, naming the failure.
 */
function closeCall<T>(
	herdr: string,
	args: readonly string[],
	validator: Validator<T>,
	bound: CloseBound,
): Promise<T | LimenError> {
	const { promise, resolve } = Promise.withResolvers<T | LimenError>();
	const call: { cut?: string; child?: ChildProcess } = {};
	const cut = (why: string) => {
		call.cut ??= why;
		call.child?.kill("SIGTERM");
	};
	const cancel = Number.isFinite(bound.deadline)
		? bound.clock.after(
				Math.max(0, bound.deadline - bound.clock.now()),
				() => cut(`the call reached the close's bound of ${LEFTOVER_CLOSE_MS / 1000} s`),
				(error) => cut(`the clock of the close's bound failed: ${error.message}`),
			)
		: () => {};
	call.child = execFile(herdr, args, { encoding: "utf8", timeout: TAB_CALL_MS }, (error, stdout, stderr) => {
		cancel();
		const status = error === null ? 0 : typeof error.code === "number" ? error.code : null;
		const failed = error !== null && status === null ? error : undefined;
		resolve(
			call.cut === undefined
				? answerOf(args, validator, { error: failed, status, stdout, stderr })
				: herdrFailed(call.cut, undefined),
		);
	});
	return promise;
}

/** A tab to open for a job: its job, its label and folder, the log it shows, its mode, and the place it records. */
type NewTab = {
	readonly jobDir: string;
	readonly label: string;
	readonly cwd: string;
	readonly workspaceCwd?: string;
	readonly logPath: string;
	readonly mode: HerdrPlace["mode"];
	readonly follow: boolean;
	readonly focus: boolean;
	readonly role?: string;
	readonly herdr?: string;
	readonly shellOnly?: boolean;
	readonly record?: "diff";
	/** Set by a command whose work is the tab (`limen open`, `limen diff`): a failure throws instead of a log line. */
	readonly strict?: true;
};

/**
 * Opens the tab `input` names and records its place. A watch tab of a job's start is a side channel, so a failure
 * there is a line in the job's log and gives undefined (A-029, T-01's `bestEffort`); for `limen open` and `limen diff`
 * (`strict`) the tab is the command's work, so a failure ends it as the environment's, HERDR_FAILED (T-01).
 */
function createTab(input: NewTab & { readonly strict: true }): Promise<HerdrPlace>;
function createTab(input: NewTab): Promise<HerdrPlace | undefined>;
async function createTab(input: NewTab): Promise<HerdrPlace | undefined> {
	const herdr = input.herdr ?? herdrBinary();
	if (!herdr) {
		await skip(input.jobDir, "herdr is not available");
		return;
	}
	if (!input.strict) {
		return bestEffort(skipSink(input.jobDir), "the tab did not open", () => openTab(herdr, input));
	}
	try {
		return await openTab(herdr, input);
	} catch (error) {
		throw new LimenError({
			class: "environment",
			code: "HERDR_FAILED",
			message: `herdr did not open the tab of job ${shownField(basename(input.jobDir))}: ${shownField(wordsOf(error))}`,
			next: null,
			cause: error,
		});
	}
}

/** The Herdr calls that open the tab `input` names in its role space and record its place; a failed call throws. */
async function openTab(herdr: string, input: NewTab): Promise<HerdrPlace> {
	const record = input.role ? undefined : await readRecord(input.jobDir);
	const { workspace, seeded } = ensureWorkspace(
		herdr,
		input.workspaceCwd ?? input.cwd,
		input.role ?? (record?.role || (record?.candidate ? "reviewer" : "worker")),
	);
	const focus = input.focus ? "--focus" : "--no-focus";
	const args = ["tab", "create", "--workspace", workspace, "--label", input.label, "--cwd", input.cwd, focus];
	const { tab, pane } = call(herdr, args, CREATED_TAB);
	const place: HerdrPlace = { workspace, tab, pane, mode: input.mode };
	await recordPlace(input.jobDir, place, input.record);
	if (seeded) {
		advisoryCall(herdr, ["tab", "close", seeded]);
	}
	if (!input.shellOnly) {
		call(
			herdr,
			input.follow
				? ["pane", "run", place.pane, "tail", "-f", input.logPath]
				: ["pane", "run", place.pane, "tail", "-n", "+1", input.logPath],
			DONE,
		);
	}
	return place;
}

/** The one rule for the Herdr binary: `LIMEN_HERDR=0` turns Herdr off; another value must exist; otherwise `herdr` on PATH. */
export function herdrBinary(): string | undefined {
	const override = testKnob("LIMEN_HERDR")?.trim();
	if (override === "0") {
		return;
	}
	if (override) {
		return existsSync(override) ? override : undefined;
	}
	return platform.programOnPath("herdr");
}

/**
 * The role space of `role` for the folder `cwd`, made when Herdr lists none. A created workspace is seeded with one
 * empty tab; `seeded` names it so the first job tab can replace it. Two spaces of one name are Herdr's state that no
 * tab can be placed in, HERDR_FAILED (T-02, exit 4).
 */
function ensureWorkspace(
	herdr: string,
	cwd: string,
	role: string,
): { readonly workspace: string; readonly seeded?: string } {
	const root = realpathSync(cwd);
	// Herdr has no immutable root field. Qualify the label; an unqualified legacy space proves nothing.
	const name = `${basename(root)} ${role}s · ${root}`;
	const { matches, workspace } = call(herdr, ["workspace", "list"], spacesNamed(name));
	if (matches > 1) {
		throw environmentError("HERDR_FAILED", `ambiguous Herdr role space: ${name} (${matches} matches)`);
	}
	if (workspace !== undefined) {
		return { workspace };
	}
	const created = call(herdr, ["workspace", "create", "--cwd", root, "--label", name, "--no-focus"], CREATED_SPACE);
	return { workspace: created.workspace, ...(created.seeded === undefined ? {} : { seeded: created.seeded }) };
}

/**
 * Whether Herdr lists the tab `tab`: false for its `tab_not_found`, and the failure of the read, or of its answer, as
 * a value, which its caller names.
 */
function tabThere(herdr: string, tab: string): boolean | LimenError {
	const listed = herdrAnswer(herdr, ["tab", "get", tab], TAB_LISTED);
	if (listed === true) {
		return true;
	}
	return herdrCodeOf(listed) === "tab_not_found" ? false : listed;
}

function advisoryCall(herdr: string, args: readonly string[]): void {
	// These surfaces are additive. A slow or unavailable daemon must not stall supervision.
	spawnSync(herdr, args, { stdio: "ignore", timeout: 2_000 });
}

/** One Herdr call that must succeed: its answer, read by `validator`, or its failure thrown (`herdrAnswer`). */
function call<T>(herdr: string, args: readonly string[], validator: Validator<T>, timeout?: number): T {
	const answer = herdrAnswer(herdr, args, validator, timeout);
	if (answer instanceof LimenError) {
		throw answer;
	}
	return answer;
}

/** A Herdr call that failed: HERDR_FAILED with Herdr's own words, and the code its answer names, such as `tab_not_found`. */
type HerdrFailure = LimenError & { readonly herdrCode: string | undefined };

/**
 * One Herdr call within `timeout`, its outcome as a value with no handler (T-01): its answer's `result`, or the whole
 * answer when it holds none, read by `validator` (T-27 (2)); HERDR_FAILED with Herdr's words when the call does not run
 * or exits with another code than 0; BAD_DATA, naming the call, when its answer does not read.
 */
function herdrAnswer<T>(
	herdr: string,
	args: readonly string[],
	validator: Validator<T>,
	timeout = 180_000,
): T | LimenError {
	const result = spawnSync(herdr, args, { encoding: "utf8", timeout });
	return answerOf(args, validator, result);
}

/** How a Herdr call ran: the error of a call that did not run or was ended, its exit code, and its output. */
type HerdrRun = {
	readonly error?: Error | undefined;
	readonly status: number | null;
	readonly stdout: string;
	readonly stderr: string;
};

/**
 * The outcome of the Herdr call with `args` that ran as `ran` says, with no handler (T-01): its answer's `result`, or
 * the whole answer when it holds none, read by `validator` (T-27 (2)); HERDR_FAILED with Herdr's words when the call
 * did not run or exited with another code than 0; BAD_DATA, naming the call, when its answer does not read.
 */
function answerOf<T>(args: readonly string[], validator: Validator<T>, ran: HerdrRun): T | LimenError {
	if (ran.error) {
		return herdrFailed(ran.error.message, undefined);
	}
	if (ran.status !== 0) {
		const raw = ran.stderr.trim() || ran.stdout.trim() || `herdr ${args[0]} failed`;
		const said = parseJson("herdr's error", raw, HERDR_ERROR);
		return said instanceof LimenError ? herdrFailed(raw, undefined) : herdrFailed(said.message ?? raw, said.code);
	}
	return parseJson(`herdr ${args.join(" ")}`, ran.stdout || "{}", inResult(validator));
}

/** HERDR_FAILED with `message`, Herdr's words, and `herdrCode`, the code Herdr's answer names. */
function herdrFailed(message: string, herdrCode: string | undefined): HerdrFailure {
	return Object.assign(environmentError("HERDR_FAILED", message), { herdrCode });
}

/** The code Herdr's answer names for the failed call `failure`; none for a failure of another kind. */
function herdrCodeOf(failure: LimenError): string | undefined {
	return "herdrCode" in failure && typeof failure.herdrCode === "string" ? failure.herdrCode : undefined;
}

/** Herdr's answer read by `validator`: the `result` it holds, or the whole answer when it holds none. */
function inResult<T>(validator: Validator<T>): Validator<T> {
	return (value, field) => {
		const result = object()(value, field).get("result");
		return result === undefined || result === null ? validator(value, field) : validator(result, at(field, "result"));
	};
}

/** The field `key` of the object `value` found at `field`, read by `validator` at its own place. */
function member<T>(value: unknown, field: string, key: string, validator: Validator<T>): T {
	return validator(object()(value, field).get(key), at(field, key));
}

/** A text that is not empty, as Herdr's ids are. */
const ID = matching(/^[\s\S]+$/, "an id that is not empty");
/** An answer whose content the caller does not read; it must still be JSON. */
const DONE: Validator<true> = () => true;
/** `tab get`'s answer of a tab that Herdr lists: its `tab.tab_id`. */
const TAB_LISTED: Validator<true> = (value, field) => {
	member(value, field, "tab", (tab, place) => member(tab, place, "tab_id", ID));
	return true;
};
/** `tab get`'s label of the tab, "" when its answer holds none as text. */
const TAB_LABEL: Validator<string> = (value, field) => {
	const label = member(value, field, "tab", (tab, place) => object()(tab, place).get("label"));
	return typeof label === "string" ? label : "";
};
/** `tab create`'s answer: the new tab's id and its root pane's. */
const CREATED_TAB: Validator<{ readonly tab: string; readonly pane: string }> = (value, field) => ({
	tab: member(value, field, "tab", (tab, place) => member(tab, place, "tab_id", ID)),
	pane: member(value, field, "root_pane", (pane, place) => member(pane, place, "pane_id", ID)),
});
/** `workspace create`'s answer: the new space's id, and the id of the tab Herdr seeds it with, when it names one. */
const CREATED_SPACE: Validator<{ readonly workspace: string; readonly seeded: string | undefined }> = (
	value,
	field,
) => {
	const workspace = member(value, field, "workspace", (space, place) => member(space, place, "workspace_id", ID));
	const tab = member(value, field, "tab", optional(object()));
	const seeded = tab?.get("tab_id");
	return { workspace, seeded: typeof seeded === "string" && seeded !== "" ? seeded : undefined };
};

/** `workspace list`'s spaces labelled `name`: how many, and the id of the last one, which must be one. */
function spacesNamed(name: string): Validator<{ readonly matches: number; readonly workspace: string | undefined }> {
	return (value, field) => {
		const rows = member(value, field, "workspaces", optional(arrayOf(object()))) ?? [];
		const named = [...rows.entries()].filter(([, row]) => row.get("label") === name);
		const last = named.at(-1);
		if (last === undefined) {
			return { matches: 0, workspace: undefined };
		}
		const [index, row] = last;
		const place = at(at(at(field, "workspaces"), String(index)), "workspace_id");
		return { matches: named.length, workspace: ID(row.get("workspace_id"), place) };
	};
}

/** Herdr's error answer: its `error`'s message and code, each when it is text that is not empty. */
const HERDR_ERROR: Validator<{ readonly message: string | undefined; readonly code: string | undefined }> = (
	value,
	field,
) => {
	const error = member(value, field, "error", object());
	const text = (key: string) => {
		const said = error.get(key);
		return typeof said === "string" && said !== "" ? said : undefined;
	};
	return { message: text("message"), code: text("code") };
};

/** The words of a thrown value: an error's message, or the value as text. */
function wordsOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Records `place` as the job's tab of its kind. The mark that a close found the place's earlier tab closed goes first,
 * so a close asks Herdr about the new tab, also when Herdr gave it the earlier tab's id (R-103, Decision 23 (b)).
 */
async function recordPlace(jobDir: string, place: HerdrPlace, record?: "diff"): Promise<void> {
	const directory = placeFolder(jobDir, record);
	await mkdir(directory, { recursive: true });
	await rm(`${directory}/${CLOSED_MARK}`, { force: true });
	await Promise.all(
		(["workspace", "tab", "pane", "mode"] as const).map((name) =>
			atomicWrite(`${directory}/${name}`, `${place[name]}\n`),
		),
	);
}

/** The recorded place, or none when a file is missing or the mode is one this version does not open (an old record's). */
async function readPlace(jobDir: string, record?: "diff"): Promise<HerdrPlace | undefined> {
	const directory = placeFolder(jobDir, record);
	const [workspace, tab, pane, mode] = await Promise.all(
		(["workspace", "tab", "pane", "mode"] as const).map((name) => text(`${directory}/${name}`)),
	);
	if (!workspace || !tab || !pane || (mode !== "watch" && mode !== "log" && mode !== "diff")) {
		return;
	}
	return { workspace, tab, pane, mode };
}

/** The trimmed text of a place's file, "" when it is gone; any other failure of the read goes on (T-01). */
function text(path: string): Promise<string> {
	return readFile(path, "utf8").then(
		(value) => value.trim(),
		(error: unknown) => {
			if (missingPath(error)) {
				return "";
			}
			throw error;
		},
	);
}

function skip(jobDir: string, message: string): Promise<void> {
	return appendFile(`${jobDir}/log`, `[limen ${new Date().toISOString()}] herdr skipped: ${message}\n`);
}

/**
 * The sink of a job's Herdr side channels (A-029): each failure is a `herdr skipped: <channel>: <message>` line of the
 * job's log, whose write the side channel awaits, so a log that does not take it is the caller's failure (T-01).
 */
function skipSink(jobDir: string): SideFailureSink {
	return { add: ({ channel, error }) => skip(jobDir, `${channel}: ${wordsOf(error)}`) };
}
