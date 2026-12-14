import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { appendFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { engineEnvironment, type TransportName, testKnob, transport } from "../config.ts";
import { finalizeJob, isFailedStopReason, type JobEnd, requestedEnd } from "../job/finalize.ts";
import { jobMembership } from "../job/group-cabinet.ts";
import { formatDuration } from "../job/job.ts";
import { recordStartState } from "../job/read-only.ts";
import {
	appendLimenLog,
	type DetectedFailure,
	engineStopKind,
	type JobRecord,
	limitReset,
	readRecord,
	refusalDetail,
	textFile,
	transition,
	writeProgress,
} from "../job/record.ts";
import { enqueueSteer } from "../job/steer-inbox.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { platform, type SignalResult } from "../platform/platform.ts";
import { limitCount } from "../project/limits.ts";
import { askedJudgments } from "../spec/acceptance.ts";
import { hasCode } from "../system-error.ts";
import { CONTEXT_FILE } from "./context-message.ts";
import { argvFor, jobProfile } from "./engine.ts";
import { noLoginFailure, stderrFirstLine } from "./engine-login.ts";
import { hookEntry, hookSet } from "./hook-set.ts";
import { setUpJob, worktreeMissing } from "./job-setup.ts";
import { jobScope } from "./launcher.ts";
import { processIdentity, stopGraceMs } from "./reap.ts";
import { type JobRole, jobRole } from "./roles.ts";
import {
	type CpuSample,
	type PendingCall,
	type PendingProgress,
	peakAfter,
	pendingAfter,
	pendingProgress,
	type StallWatch,
	stallStep,
	stallTickMs,
	toolStallMs,
} from "./stalled-tool.ts";
import { enterStartQueue, waitForStart } from "./start-queue.ts";
import { createStreamParser, type StreamEvent, toolCallText } from "./stream.ts";
import { readWorkerExtensions } from "./worker-extensions.ts";

// Coordinators and `limen picture serve` read the job folder; a streamed delta must not rewrite the same word many
// times a second.
const ACTIVITY_REFRESH_MS = 1_000;
// A job is one short turn. These bounds stop a silent runaway from burning a session; they are not a review gate.
const DEFAULT_TIMEOUT_MS = limitMilliseconds("job-minutes");
const MAX_TOOL_CALLS = limitValue("tool-calls");
/**
 * The tool-start cap: `toolCalls` of the limits file of the project's published copy, read at each tool start, else
 * the registry's tool-calls (R-015, R-137).
 */
const toolCallCap = (): number => limitCount("toolCalls", MAX_TOOL_CALLS);
/** What the deadline steer asks of a role that writes work, and of a role that `DEADLINE_ASKS` does not name. */
const COMMIT_ASK = "commit your work now.";
/**
 * What the deadline steer says to a writing role whose record names a ticket (A-059, R-159 Decision 11): its done end
 * starts Limen's run of the ticket's Checks and the project's gate at its tip (src/job/criteria-runs.ts).
 */
const CHECKS_ASK = "commit your work now; Limen runs the checks.";
/**
 * What the deadline steer asks of a reviewer whose task lists judgments to answer (A-059, R-162 Decision 6): R-064
 * records Limen's fixed judgments for every review it spawns and lists them after its candidate, so a reviewer of an
 * older record, or one spawned with no candidate, whose task lists none, hears the verdict alone (D-121).
 */
const JUDGMENTS_ASK = "write your verdict and the judgments now.";
/**
 * What the deadline steer asks of each role, only what is true at this commit (D-121): a reviewer's verdict, the
 * judgment of a research question's judge (D-251 (1)), the final report of a researcher, a commit of every role that
 * writes, a group's team (`team`, R-208) and its workers included; a writing role on a ticket hears `CHECKS_ASK`
 * instead, since only its end starts a run, and a reviewer asked judgments `JUDGMENTS_ASK`.
 */
const DEADLINE_ASKS: ReadonlyMap<string, string> = new Map([
	["reviewer", "write your verdict now."],
	["judge", "write your judgment now."],
	["researcher", "give your report in your final message now."],
	["worker", COMMIT_ASK],
	["quality", COMMIT_ASK],
	["team", COMMIT_ASK],
]);

/**
 * The deadline steer's text for the job whose record is `record`, by its role, a worker's for a record that names none,
 * with `minutes` left before its timeout; a reviewer's by the judgments its task lists, those its record holds
 * (`askedJudgments`) when it reviews a candidate (src/job/spawning.ts, `reviewTail`).
 */
export function deadlineSteerText(
	record: Partial<Pick<JobRecord, "role" | "ticket" | "criteria" | "candidate">> | undefined,
	minutes: number,
): string {
	const role = record?.role ?? "worker";
	let ask = DEADLINE_ASKS.get(role);
	if (record?.ticket !== undefined && jobRole(role)?.readOnly === false) {
		ask = CHECKS_ASK;
	} else if (role === "reviewer" && record?.candidate && askedJudgments(record.criteria).length > 0) {
		ask = JUDGMENTS_ASK;
	}
	return `${minutes} min left before the timeout: ${ask ?? COMMIT_ASK}`;
}

/**
 * When the deadline steer of a job with the time limit `timeoutMs` comes, in milliseconds after its engine's start, at
 * `percent` of the limit, the registry's share that each caller reads (the wrapper's job, a research run of
 * src/research/engine-run.ts), and the whole minutes it says are left, at least one.
 */
export function deadlineSteer(timeoutMs: number, percent: number): { readonly at: number; readonly minutes: number } {
	const at = Math.round((timeoutMs * percent) / 100);
	return { at, minutes: Math.max(1, Math.round((timeoutMs - at) / 60_000)) };
}
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: split pending: internal job runner
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: same split as the line above
export async function runInternalJob(): Promise<void> {
	const jobDir = requiredEnvironment("LIMEN_JOB_DIR");
	const worktree = requiredEnvironment("LIMEN_WORKTREE");
	const taskFile = requiredEnvironment("LIMEN_TASK_FILE");
	const jobId = requiredEnvironment("LIMEN_JOB_ID");
	const label = transport("LIMEN_LABEL") || jobId;
	const membership = await jobMembership(jobDir);
	if (
		membership &&
		(membership.run.stopped || Date.now() >= (membership.member?.deadline ?? membership.run.deadline))
	) {
		// A group's deadline is the job's time limit, so its end before the engine starts is a timeout (D-095).
		const detail = "group deadline or stop before engine launch";
		await finalizeJob(jobDir, { state: "failed", failure: { kind: "timeout", detail } });
		return;
	}
	// The spawner started this process in the job's own scope (A-029); outside it, the job's end could not reach what
	// the engine leaves behind, so the job fails before it runs anything.
	const unit = jobScope(jobId);
	const cgroup = platform.ownCgroup();
	if (!cgroup?.endsWith(`/${unit}`)) {
		const detail = `not in its scope: the wrapper runs in cgroup ${cgroup ?? "unknown"}, not ${unit}`;
		await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		return;
	}
	const failLog = (error: unknown) =>
		appendLimenLog(jobDir, `log write failed: ${error instanceof Error ? error.message : String(error)}`).catch(
			() => {},
		);
	// The wrapper got a TERM from outside: a stop's, a manual `kill`'s or systemd's. Only the stop request in the record
	// tells a stop from the others (A-052).
	let termed = false;
	// The wrapper has sent its own process group a TERM, forwarded or at its own end of the engine; that TERM comes back
	// to it.
	let groupTermed = false;
	// Why the wrapper ended the engine itself: a limit that ran out, or a worker's question (`endEngine`).
	let ownEnd: string | undefined;
	let tools = 0;
	let pending = Promise.resolve();
	const note = (line: string) => {
		pending = pending.then(() => appendLimenLog(jobDir, line)).catch(failLog);
	};
	let engineProcess: ChildProcess | undefined;
	const stop = new AbortController();
	// A-020: the first TERM from outside goes on to the whole group once, the engine and its children that did not leave
	// it, and the engine gets the grace before its KILL. The KILL goes to the engine's pid, not to the group, so the
	// wrapper lives on to record the end (R-026, Deviation 1). No TERM disarms a limit: one that runs out in the grace
	// ends the job with its own failure, as the first finisher (A-019).
	process.on("SIGTERM", () => {
		if (groupTermed) {
			return;
		}
		groupTermed = true;
		termed = true;
		stop.abort();
		const group = `process group ${process.pid}`;
		note(signalLine("SIGTERM received", "TERM", group, platform.signalProcessGroup(process.pid, "SIGTERM")));
		// An engine that has not started never starts after the TERM (`endBeforeEngine`). The engine's handle keeps this
		// process alive while it runs, so the timer needs no hold of its own.
		const current = engineProcess;
		if (current?.pid) {
			const pid = current.pid;
			setTimeout(() => {
				// Until Node has reaped the engine, its pid is not free for another process.
				if (current.exitCode === null && current.signalCode === null) {
					note(signalLine("TERM grace elapsed", "KILL", `engine ${pid}`, platform.signalProcess(pid, "SIGKILL")));
				}
			}, stopGraceMs()).unref();
		}
	});
	/**
	 * Ends the job before its engine started, after a TERM or with a stop request in the record; `stage` says where it
	 * stood. The record is read after the TERM, and `limen stop` writes its request before its TERM.
	 */
	const endBeforeEngine = async (stage: string) => {
		await pending;
		await finalizeJob(jobDir, signalledEnding(await readRecord(jobDir), "SIGTERM", stage));
	};
	const record = await readRecord(jobDir);
	const profile = jobProfile(record);
	// A group member runs on its group's deadline, so it starts at once.
	const queued = membership ? undefined : await enterStartQueue(jobDir);
	// The handshake is the one transition to running, with this process's identity (A-056), its scope (A-029) and, for a
	// queued job, its place in the queue. Spawn waits for it, not for the queue or setup, so it returns before prune and
	// --prepare run.
	// A job stopped or ended before it ran is no longer starting: the transition does not apply, and no engine starts.
	// The peak CPU share stays null until this wrapper ends the job, so a job another process ends keeps null (M-09).
	const scope = { unit, cgroup, memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null, cpuPeakPercent: null };
	const running = await transition(jobDir, {
		from: ["starting"],
		to: "running",
		set: { identity: await processIdentity(), queued: queued ?? null, scope },
	});
	if (!running) {
		return;
	}
	const queueEnd = queued ? await waitForStart(jobDir, stop.signal) : "started";
	// A job whose folder went while it was queued has no record to end and no engine to start (D-063 (3)).
	if (queueEnd === "gone") {
		return;
	}
	// Only the TERM handler ends the queue's wait.
	if (queueEnd === "stopped") {
		await endBeforeEngine(" while queued");
		return;
	}
	// A wait past the gate file's failAfter ends the job failed, kind `queue`, unless a stop asked for its end first
	// (A-036, A-052); no engine starts after it.
	if (typeof queueEnd === "object") {
		await pending;
		const queueFailure: JobEnd = { state: "failed", failure: { kind: "queue", detail: queueEnd.failed } };
		await finalizeJob(jobDir, signalledEnding(await readRecord(jobDir), null) ?? queueFailure);
		return;
	}
	// The engine's environment, which --prepare gets too: it is the project's code, as the engine's tools are (R-087 (c)).
	const childEnvironment = engineEnvironment(process.env, { LIMEN_JOB: "1", LIMEN_JOB_ID: jobId });
	// The forwarded TERM reaches --prepare, which runs in this process group; the check before the spawn ends the job.
	if (transport("LIMEN_SETUP") === "1") {
		await setUpJob(jobDir, worktree, childEnvironment);
	}
	const launch = await launchable(jobDir, worktree, record);
	if (typeof launch === "string") {
		await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail: launch } });
		return;
	}
	// The timeout and a group deadline count from engine start, so time in the start queue never counts against them.
	// Only spawn and continue set it, for the route's time limit or a group deadline: a spawner's own variable never
	// reaches here.
	const configured = transport("LIMEN_TIMEOUT_MS");
	const configuredTimeout = configured ? Number(configured) : DEFAULT_TIMEOUT_MS;
	const timeoutMs = membership
		? Math.max(1, Math.min(configuredTimeout, (membership.member?.deadline ?? membership.run.deadline) - Date.now()))
		: configuredTimeout;
	let ownTermination = Promise.resolve();
	// The engine has exited and the last of its stream is in the job's files: what the end of the scope waits for.
	const settled = Promise.withResolvers<void>();
	// The scope's CPU time from the engine's start to its end: the stall rule and the peak CPU share (A-059, M-09).
	const samples = scopeSamples(jobDir, cgroup, failLog);
	// The wrapper ends the engine itself, for `why`, and the job as `end` says: a limit that runs out ends it with its own
	// kind (A-016 (1)), `timeout`, `tool-cap` or `stall`; a worker's question ends it `done`, which the record's question
	// makes `needs-decision` (T-05 (1)). The first of them wins.
	const endEngine = (end: JobEnd, why: string) => {
		if (ownEnd) {
			return;
		}
		ownEnd = why;
		const graceEnd = Date.now() + stopGraceMs();
		ownTermination = (async () => {
			// This TERM comes back to the wrapper too, and its handler leaves it alone: this end has its own grace.
			groupTermed = true;
			const sent = platform.signalProcessGroup(process.pid, "SIGTERM");
			// The line names the TERM's result, as the TERM handler's do (T-01). A failed write of it goes to `failLog`,
			// which writes a `log write failed` line and gives up when that write fails too.
			await appendLimenLog(jobDir, signalLine(why, "TERM", `process group ${process.pid}`, sent)).catch(failLog);
			// The group gets its grace after the TERM; then the end of the job's scope kills what is left, the engine
			// included when it ignored the TERM, and this wrapper with it (A-029). A KILL of this group would end the
			// wrapper before it ends its scope, so it is only the fallback for an end of the scope that failed: then the
			// engine still ends, and this wrapper's wait for it with it.
			await finalizeJob(jobDir, end, {
				beforeScopeEnd: () => settledBy(settled.promise, graceEnd),
				onScopeNotEnded: () => platform.signalProcessGroup(process.pid, "SIGKILL"),
				cpuPeakPercent: samples.peak(),
			});
		})();
	};
	const exhaust = (failure: DetectedFailure) => endEngine({ state: "failed", failure }, failure.detail);
	const provider = transport("LIMEN_PROVIDER");
	const model = transport("LIMEN_MODEL");
	const thinking = transport("LIMEN_THINKING");
	// The engine's program is the Node that runs this wrapper, its first word Pi's CLI file in root's install (R-127).
	const [program, ...args] = argvFor(profile, {
		jobDir,
		label,
		tools: launch.tools,
		skills: launch.skills,
		extensions: [
			...hookSet({ session: "job", member: Boolean(await jobMembership(jobDir)) }).map((hook) => hookEntry(hook)),
			...(await readWorkerExtensions(jobDir, record)),
		],
		...(provider ? { provider } : {}),
		...(model ? { model } : {}),
		...(thinking ? { thinking } : {}),
		...(transport("LIMEN_CONTINUE") === "1"
			? { continueValue: (await readFile(taskFile, "utf8")).trim() }
			: { taskFile }),
	});
	const parser = createStreamParser();
	const seen: Seen = {
		activity: "",
		activityAt: 0,
		assistant: "",
		stop: "",
		stopAt: 0,
		pending: [],
		returned: false,
		lastTool: "",
		toolCalls: 0,
		progress: 0,
	};
	const apply = (events: readonly StreamEvent[]) => {
		pending = pending
			.then(() =>
				recordEvents(
					jobDir,
					events,
					() => {
						tools += 1;
						if (tools >= runningLimit(toolCallCap, exhaust)) {
							exhaust({ kind: "tool-cap", detail: `tool-call cap reached after ${tools} calls` });
						}
						return tools;
					},
					seen,
				),
			)
			.then(async () => {
				const asked = ownEnd === undefined ? await askedQuestion(jobDir, seen) : undefined;
				if (asked !== undefined) {
					endEngine({ state: "done", detail: `the worker asked ${asked} with limen ask` }, `question ${asked} asked`);
				}
			})
			.catch(failLog);
	};
	// A TERM or a stop request before this point ends the job here, during its setup, and no engine starts after it
	// (A-020): `termed` is read after the record's read, and nothing waits between it and the spawn, so no TERM can come
	// between them.
	const requestedInSetup = (await readRecord(jobDir))?.stopRequested;
	if (requestedInSetup || termed) {
		await endBeforeEngine(" during setup");
		return;
	}
	const child = spawn(program, args, {
		cwd: worktree,
		stdio: ["ignore", "pipe", "pipe"],
		env: childEnvironment,
	});
	engineProcess = child;
	// A pipe can cut a multi-byte UTF-8 letter between two chunks; the stream's decoder keeps the cut bytes for the next one.
	child.stdout?.setEncoding("utf8");
	child.stdout?.on("data", (chunk: string) => apply(parser.push(chunk)));
	// The first line of stderr, bounded, beside the whole in the log: Pi's no-login end names its cause there (A-116).
	const stderrLine = stderrFirstLine();
	child.stderr?.on("data", (chunk: Buffer | string) => {
		seen.progress += 1;
		stderrLine.add(chunk);
		pending = pending.then(() => appendFile(`${jobDir}/log`, chunk.toString())).catch(failLog);
	});
	// Whether the wrapper got a TERM is taken once, at the engine's exit: a TERM after it reached no engine and changes
	// nothing (A-019), also while a process the engine left still holds its pipes. The outcome waits for `close`, so the
	// last of the stream is read first (the D-092 note).
	let termedAtExit: boolean | undefined;
	const outcome = new Promise<EngineOutcome>((resolve) => {
		child.once("error", (error) => resolve({ code: null, signal: null, error, termed }));
		child.once("exit", () => {
			termedAtExit = termed;
		});
		child.once("close", (code, signal) => resolve({ code, signal, termed: termedAtExit ?? termed }));
	});
	await appendLimenLog(jobDir, `worker started, time limit ${formatDuration(timeoutMs)}`);
	let engineEnded = false;
	// The stall's tool and its progress key, from the pending calls: the tool count, the pending calls, and the count of
	// stderr chunks and non-JSON stdout lines, so any of them moving is progress (R-036 fact 3, R-108).
	const tickContext: TickContext = {
		pendingTool: () => pendingProgress(seen.pending, tools, seen.progress),
		ended: () => ownEnd !== undefined || engineEnded,
		stall: (detail) => exhaust({ kind: "stall", detail }),
		windowMs: () => runningLimit(toolStallMs, exhaust),
	};
	void samples.tick(tickContext);
	const stallTimer = setInterval(() => {
		void samples.tick(tickContext);
	}, stallTickMs());
	const timeout = setTimeout(() => exhaust({ kind: "timeout", detail: `timeout after ${timeoutMs}ms` }), timeoutMs);
	// A model cannot see the clock; one steer before the timeout lets it leave a commit, a verdict or a report. It is
	// Limen's notice (`limen-deadline`), the one steer a review job's hook delivers (A-028).
	const steer = deadlineSteer(timeoutMs, limitValue("deadline-steer-percent"));
	const steerTimer = setTimeout(() => {
		if (ownEnd) {
			return;
		}
		void enqueueSteer(jobDir, "limen-deadline", deadlineSteerText(record, steer.minutes)).catch(failLog);
	}, steer.at);
	const result = await outcome;
	engineEnded = true;
	clearTimeout(timeout);
	clearTimeout(steerTimer);
	clearInterval(stallTimer);
	apply(parser.flush());
	await pending;
	if (seen.stop) {
		await transition(jobDir, { from: ["running"], set: { stopReason: seen.stop } });
		await appendLimenLog(jobDir, `assistant ${seen.stop}`).catch(() => {});
	}
	settled.resolve();
	if (ownEnd) {
		await ownTermination;
		return;
	}
	// Pi exits 143 on a TERM rather than dying by it (E-17), so a TERM the wrapper got by its engine's end names the end.
	// The record is read after that end, so it holds every stop request written before its TERM (A-052). An exit code
	// alone, as Pi's 143 after a TERM sent to it alone, is no signal and keeps kind `exit`.
	await endGate(jobDir);
	// The last sample, for the rate since the last tick when it lies half a tick or more after it; after the gate, so a
	// test reaches it alone.
	await samples.last();
	const current = await readRecord(jobDir);
	const ending = signalledEnding(current, result.termed ? "SIGTERM" : result.signal);
	const options = { cpuPeakPercent: samples.peak() };
	if (ending) {
		// The detail names the stop, the TERM or the signal, not how the engine ended, so the log keeps that: Pi's exit 143
		// after a TERM (E-17).
		note(engineEndLine(result));
		await pending;
		await finalizeJob(jobDir, ending, options);
		return;
	}
	// A `finish` handoff already in `result` outranks the words the model wrote after it.
	if (!result.error && result.code === 0 && seen.assistant && !(await textFile(`${jobDir}/result`))) {
		await atomicWrite(`${jobDir}/result`, `${seen.assistant}\n`).catch(() => {});
	}
	await finalizeJob(jobDir, engineEnding(result, seen, current, profile.id, stderrLine.line()), options);
}
/**
 * The role table's entry of the job's role when its engine can start, or why it cannot, which ends the job `failed`,
 * kind `launch` (D-095): its worktree is missing or is no Git checkout, its folder holds no context message, its role
 * has no entry in the role table, so it would have no tool list (A-081, E-5), or the start state of a read-only role,
 * which the job's end compares with, cannot be taken, by git or by a read of a path its status lists
 * (src/job/read-only.ts). The start state is taken here, after setup, so a file `--prepare` left is no write of the
 * job (R-045 Decision 7).
 */
async function launchable(jobDir: string, worktree: string, record: JobRecord | undefined): Promise<JobRole | string> {
	const missing = worktreeMissing(worktree) ?? contextMissing(jobDir);
	if (missing) {
		return missing;
	}
	const role = jobRole(record?.role);
	if (!(record && role)) {
		return `the job's role ${record?.role ?? "none"} has no entry in the role table, so the engine did not start`;
	}
	return (await recordStartState(jobDir, record)) ?? role;
}
/**
 * Why the engine cannot start without its context message (A-086): the job's folder holds no `context.md`, as a folder
 * created before R-039 holds none; a session with no standing instructions would end as a false success.
 */
function contextMissing(jobDir: string): string | undefined {
	const file = join(jobDir, CONTEXT_FILE);
	return existsSync(file) ? undefined : `${file} is missing, so the engine did not start without its context message`;
}
export async function failInternalJob(error: unknown): Promise<void> {
	const jobDir = transport("LIMEN_JOB_DIR");
	if (!jobDir) {
		return;
	}
	// An error the wrapper itself throws is Limen's own failure (D-095, the class `internal` of T-02).
	const detail = error instanceof Error ? error.message : String(error);
	await finalizeJob(jobDir, { state: "failed", failure: { kind: "internal", detail } });
}
/**
 * The end of a job whose engine ended by itself, no stop request, TERM or signal deciding it: a spawn error is a
 * `launch` failure, since no engine ran; exit 0 is `done`, or the failure of a failed stop reason; any other exit
 * `exit`, but one with no failed stop reason whose first stderr line, `stderrLine`, is Pi's no-login end, which is
 * `launch` with the provider of the record's route (src/runtime/engine-login.ts, A-116). A hook's refusal the record
 * holds (T-32 (4)) makes `done`, `exit`, that `launch` and an `engine-error` stop reason `failed`, kind `engine-error`,
 * while a `quota` stop reason keeps its kind, since the job's first cause stays (A-019) and R-034 resumes `quota` jobs.
 */
function engineEnding(
	result: EngineOutcome,
	seen: Seen,
	record: JobRecord | undefined,
	engine: string,
	stderrLine: string,
): JobEnd {
	if (result.error) {
		return { state: "failed", failure: { kind: "launch", detail: result.error.message } };
	}
	const detail = `worker exited with code ${result.code ?? "unknown"}`;
	const noLogin = isFailedStopReason(seen.stop)
		? undefined
		: noLoginFailure(stderrLine, record?.route.provider ?? null);
	const exited: JobEnd = { state: "failed", failure: noLogin ?? { kind: "exit", detail } };
	const own =
		result.code === 0 ? (stopFailure(seen, record) ?? { state: "done", detail: `${engine} exited 0` }) : exited;
	if (record?.refusal && !(own.state === "failed" && own.failure.kind === "quota")) {
		return { state: "failed", failure: { kind: "engine-error", detail: refusalDetail(record.refusal) } };
	}
	return own;
}
/**
 * The failure of an engine that stopped on `error` or `aborted` with the provider's text, the one detector of `quota`
 * and an engine's `engine-error` (A-016 (1)); undefined for any other stop reason. The reset time of `quota` is that of
 * the `kendex:rate-limit` event the record holds, else the one the provider's errorMessage names, read at the time the
 * stop reason came (E-9); it stays null when neither gives one (A-016 (4)).
 */
function stopFailure(seen: Seen, record: JobRecord | undefined): JobEnd | undefined {
	if (!isFailedStopReason(seen.stop)) {
		return undefined;
	}
	const kind = engineStopKind(seen.stop);
	if (kind !== "quota") {
		return { state: "failed", failure: { kind, detail: seen.stop } };
	}
	const resetAt = record?.rateLimit?.resetAt ?? limitReset(seen.stop, seen.stopAt);
	return { state: "failed", failure: { kind, detail: seen.stop, resetAt } };
}
/** How the engine ended, and whether the wrapper had got a TERM by then. */
type EngineOutcome = {
	readonly code: number | null;
	readonly signal: NodeJS.Signals | null;
	readonly error?: Error;
	readonly termed: boolean;
};
/**
 * The log line of the engine's own end, which the wrapper writes before the terminal line of an end that a stop
 * request, a TERM or a signal decides (E-17).
 */
function engineEndLine({ code, signal, error }: EngineOutcome): string {
	if (signal) {
		return `engine killed by ${signal}`;
	}
	return error ? `engine error: ${error.message}` : `engine exited with code ${code ?? "unknown"}`;
}
/** The parts of a record that hold a stop request: its reason and who declared the job done with it (R-186). */
type StopRequest = Pick<JobRecord, "stopRequested" | "doneBy">;
/**
 * The end of a job whose engine the wrapper did not end itself, for a limit or a question, decided here for each stage
 * of the wrapper (A-020, A-052): a stop request in the record `record` ends the job as `limen stop` asked, whoever
 * finishes first (A-019), so a stop whose record holds `doneBy` ends `done` (R-186); else `signal`, the TERM the
 * wrapper got or else the signal the engine died by, ends it `failed`, kind `signal`, with the signal's name and
 * `stage`, where the job stood when no engine ran yet. With neither, undefined: the engine's own exit decides.
 */
function signalledEnding(record: StopRequest | undefined, signal: NodeJS.Signals, stage?: string): JobEnd;
function signalledEnding(
	record: StopRequest | undefined,
	signal: NodeJS.Signals | null,
	stage?: string,
): JobEnd | undefined;
function signalledEnding(
	record: StopRequest | undefined,
	signal: NodeJS.Signals | null,
	stage = "",
): JobEnd | undefined {
	if (record?.stopRequested) {
		return requestedEnd(record.stopRequested, record.doneBy);
	}
	return signal ? { state: "failed", failure: { kind: "signal", detail: `killed by ${signal}${stage}` } } : undefined;
}
/**
 * The log line of a signal the TERM handler sent, after `why`, with its result (T-01): a `missing` target had already
 * ended, which is no failure, and a `denied` call is one, named by its signal and its target.
 */
function signalLine(why: string, signal: "TERM" | "KILL", target: string, result: SignalResult): string {
	if (result === "sent") {
		return `${why}; ${signal} sent to ${target}`;
	}
	return result === "missing" ? `${why}; ${target} was gone` : `${why}; ${signal} to ${target} failed: not permitted`;
}
/**
 * The tests' injection point (D-029): with the test knob LIMEN_END_GATE, the wrapper logs that it waits and waits for
 * that file to be created, once its engine ended and before it reads the record and takes its last sample of the scope,
 * so a test can send it a signal or change the scope between the two. The wait has no bound of its own, so the knob is
 * read only in test mode (T-03, R-087): on the seat a spawner's environment that held it holds no job's end.
 */
export async function endGate(jobDir: string): Promise<void> {
	const gate = testKnob("LIMEN_END_GATE");
	if (!gate) {
		return;
	}
	const created = Promise.withResolvers<void>();
	const settle = () => {
		if (existsSync(gate)) {
			created.resolve();
		}
	};
	const watcher = watch(dirname(gate), settle);
	await appendLimenLog(jobDir, `engine ended; waiting for the test gate ${gate}`);
	settle();
	await created.promise;
	watcher.close();
}
/** What the wrapper has seen of the engine's stream so far. */
type Seen = {
	activity: string;
	activityAt: number;
	assistant: string;
	stop: string;
	/** When the last assistant message came, the time a limit's text names its reset after (E-9). */
	stopAt: number;
	/** The tool calls started and not ended, in start order, for the stall rule and its messages (R-108). */
	pending: readonly PendingCall[];
	/**
	 * Whether a tool call ended with no other call pending right after its end, since the wrapper last read the record for
	 * a question (`askedQuestion`). It is set per event, so a later call that started in the same chunk does not hide it.
	 */
	returned: boolean;
	/** The last tool's name and the tool count, as the progress file shows them. */
	lastTool: string;
	toolCalls: number;
	progress: number;
};
async function recordEvents(
	jobDir: string,
	events: readonly StreamEvent[],
	nextCount: () => number,
	seen: Seen,
): Promise<void> {
	for (const event of events) {
		const count = event.kind === "tool" ? nextCount() : seen.toolCalls;
		// Before the event's writes, so a tick between them reads the calls this event leaves pending.
		seen.pending = pendingAfter(seen.pending, event, count);
		if (event.kind === "activity" && event.name === "wait" && seen.pending.length === 0) {
			seen.returned = true;
		}
		if (event.kind === "tool") {
			seen.activity = "tool";
			seen.lastTool = event.name;
			seen.activityAt = Date.now();
			seen.toolCalls = count;
			await writeProgress(jobDir, { activity: "tool", lastTool: seen.lastTool, toolCalls: seen.toolCalls });
			await appendFile(`${jobDir}/log`, `${toolCallText(event)}\n`);
		} else if (event.kind === "activity") {
			// Every streamed delta reports activity; an unchanged one refreshes the file at most once a second.
			if (seen.activity !== event.name || Date.now() - seen.activityAt >= ACTIVITY_REFRESH_MS) {
				await writeProgress(jobDir, { activity: event.name, lastTool: seen.lastTool, toolCalls: seen.toolCalls });
				seen.activityAt = Date.now();
			}
			if (seen.activity !== event.name) {
				seen.activity = event.name;
				await appendFile(`${jobDir}/log`, `${event.name}\n`);
			}
		} else if (event.kind === "assistant") {
			seen.assistant = event.text;
			seen.stop = event.stopReason ?? "";
			seen.stopAt = Date.now();
			if (event.text) {
				await appendFile(`${jobDir}/log`, `${event.text}\n`);
			}
		} else {
			seen.progress += 1;
			await appendFile(`${jobDir}/log`, `${event.line}\n`);
		}
	}
}
/**
 * The number of the question the job's worker asked with `limen ask` once that call has returned (T-05 (1), R-068
 * Decisions (8) 1, (9) 1): after a tool call's end with no other call pending right after it (`Seen.returned`), the
 * record's question, read from the record and never from the call's text (z. 2), also when a later call has started
 * since: how the engine's events are cut into chunks is no part of their order. Undefined until such an end, or when
 * the record holds no question. A call still running at the ask's end, one of the same message, is waited for.
 * Only a running worker's `ask` writes a question, so a record that holds one asked it in this run.
 */
async function askedQuestion(jobDir: string, seen: Seen): Promise<string | undefined> {
	if (!seen.returned) {
		return undefined;
	}
	seen.returned = false;
	return (await readRecord(jobDir))?.question?.id;
}
/**
 * A limit of the project's limits file that the wrapper reads while its job runs: its value; or, when the file cannot be
 * read (LIMITS_UNREADABLE, src/project/limits.ts), or the project's published copy that holds it is gone
 * (NO_PUBLISHED_COPY, R-137), no limit and the job's end through `end`, failed, kind `internal`, with the message that
 * names the file or the copy (D-095, T-01). Any other error goes on. So the event whose limit was read is recorded
 * whole, with the rest of its batch, and no "log write failed" line hides the cause (R-044 Decision 20 G2).
 */
function runningLimit(read: () => number, end: (failure: DetectedFailure) => void): number {
	try {
		return read();
	} catch (error) {
		if (!(error instanceof Error && (hasCode(error, "LIMITS_UNREADABLE") || hasCode(error, "NO_PUBLISHED_COPY")))) {
			throw error;
		}
		end({ kind: "internal", detail: error.message });
		return Number.POSITIVE_INFINITY;
	}
}
/** The stall's note on a failed read of the scope's CPU time, `detail` its reason; undefined for a read that worked. */
function unreadLine(detail: string | undefined): string | undefined {
	return detail === undefined ? undefined : `tool stall observation uncertain: scope CPU unavailable: ${detail}`;
}

/** What a tick of the scope's samples needs of the wrapper, read at the tick. */
type TickContext = {
	/**
	 * The last started of the pending calls, as the stall's detail names it, with the calls' progress key (R-036 fact 3,
	 * R-108); undefined while no call is pending.
	 */
	readonly pendingTool: () => PendingProgress | undefined;
	/** Whether the job's end is decided: the wrapper ended the engine itself, or the engine ended. */
	readonly ended: () => boolean;
	/** Ends the stalled job with the stall's detail. */
	readonly stall: (detail: string) => void;
	/** The stall's window from the project's limits file (`runningLimit`). */
	readonly windowMs: () => number;
};

/**
 * The wrapper's samples of its scope's CPU time from the engine's start to its end (A-059, M-09): at each tick, also
 * while no tool runs, the peak CPU share, and, while a tool is pending, the stall rule of src/runtime/stalled-tool.ts,
 * which reads the whole scope, so no process outside the job is read or signalled. A read that fails, while a tool is
 * pending, sets the record's advisory, source `stall`, once per distinct text, and the log gets each distinct text of
 * every failed read, the last sample's included, once per run (T-01); the note clears once a tick reads the scope with
 * a tool pending, or no tool is pending. A tick that comes while the one before it still runs is skipped; a failure of
 * a tick goes to `failed`.
 */
function scopeSamples(jobDir: string, cgroup: string, failed: (error: unknown) => Promise<void>) {
	const cores = platform.coreTimes().length;
	// A rate counts toward the peak over half a tick or more, so the end's sample just after a tick gives none (G1).
	const minimumMs = stallTickMs() / 2;
	let watch: StallWatch | undefined;
	let previous: CpuSample | undefined;
	let peak: number | null = null;
	let running: Promise<void> | undefined;
	let advised = "";
	const logged = new Set<string>();
	const logOnce = async (line: string) => {
		if (!logged.has(line)) {
			logged.add(line);
			await appendLimenLog(jobDir, line);
		}
	};
	const note = async (line: string) => {
		if (line !== advised) {
			advised = line;
			const advisory = { text: line, at: new Date().toISOString(), source: "stall" } as const;
			await transition(jobDir, { from: ["running"], set: { advisory } });
		}
		await logOnce(line);
	};
	const clear = async () => {
		if (!advised) {
			return;
		}
		advised = "";
		await transition(jobDir, { from: ["running"], set: { advisory: null } });
	};
	/** Reads the scope's CPU time once and takes it into the peak: the sample, or why the read failed. */
	const sample = async (): Promise<{ readonly sample?: CpuSample; readonly unread?: string }> => {
		const read = await platform.cpuTime(cgroup);
		if (read.kind === "unreadable") {
			return { unread: read.detail };
		}
		const current = { at: performance.now(), usage: read.microseconds };
		peak = peakAfter(peak, previous, current, cores, minimumMs);
		previous = current;
		return { sample: current };
	};
	const observe = async (wrapper: TickContext) => {
		const read = await sample();
		if (wrapper.ended()) {
			return;
		}
		const pending = wrapper.pendingTool();
		const windowMs = pending ? wrapper.windowMs() : 0;
		const step = stallStep(watch, pending?.key, read.sample, windowMs);
		watch = step.watch;
		const unread = unreadLine(read.unread);
		if (unread !== undefined && pending) {
			await note(unread);
			return;
		}
		await clear();
		if (unread !== undefined) {
			await logOnce(unread);
		}
		if (step.stalled && pending && !wrapper.ended()) {
			const seconds = Math.round(windowMs / 1000);
			wrapper.stall(`stalled tool ${pending.tool}: scope CPU idle and no tool progress for ${seconds}s`);
		}
	};
	return {
		/** One tick: a sample, and the stall rule while a tool is pending. */
		tick(wrapper: TickContext): Promise<void> {
			running ??= observe(wrapper)
				.catch(failed)
				.finally(() => {
					running = undefined;
				});
			return running;
		},
		/**
		 * The sample at the engine's end, once the tick that still runs has. A read that fails is logged once, as a tick's
		 * is, and sets no note, since the job is ending (T-01, R-036 review round 1, F1).
		 */
		async last(): Promise<void> {
			await running;
			const unread = unreadLine((await sample()).unread);
			if (unread !== undefined) {
				await logOnce(unread);
			}
		},
		/** The largest CPU share between two samples so far, null before a second one. */
		peak: (): number | null => peak,
	};
}

/** Resolves once `done` does, or once `deadline` (epoch milliseconds) passes when that comes first. */
async function settledBy(done: Promise<void>, deadline: number): Promise<void> {
	let timer: NodeJS.Timeout | undefined;
	const passed = new Promise<void>((resolve) => {
		timer = setTimeout(resolve, Math.max(0, deadline - Date.now()));
	});
	await Promise.race([done, passed]);
	clearTimeout(timer);
}
function requiredEnvironment(name: TransportName): string {
	const value = transport(name);
	if (!value) {
		throw new Error(`internal job wrapper is missing ${name}`);
	}
	return value;
}
