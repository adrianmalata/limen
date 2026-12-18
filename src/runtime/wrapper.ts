import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, watch } from "node:fs";
import { appendFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { atomicWrite } from "../atomic-write.ts";
import { type Clock, processClock } from "../clock.ts";
import { engineEnvironment, type TransportName, testKnob, transport } from "../config.ts";
import { finalizeJob, isFailedStopReason, type JobEnd, requestedEnd } from "../job/finalize.ts";
import { type GroupIdentity, jobMembership } from "../job/group-registry.ts";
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
	type SideFailure,
	textFile,
	transition,
	writeProgress,
} from "../job/record.ts";
import { enqueueSteer } from "../job/steer-inbox.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { platform, type SignalResult } from "../platform/platform.ts";
import { limitCount } from "../project/limits.ts";
import { bestEffort, listSink, type SideFailureSink, sideFailure } from "../side.ts";
import { askedJudgments } from "../spec/acceptance.ts";
import { hasCode } from "../system-error.ts";
import { CONTEXT_FILE } from "./context-message.ts";
import { argvFor, type EngineProfile, jobProfile } from "./engine.ts";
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
/**
 * The job's wrapper, in named steps (R-235): the checks before it runs anything (`scopeChecked`), its one transition to
 * running and its wait in the start queue (`startedRunning`), its setup and the check that its engine can start
 * (`launchable`), and the engine's run (`runEngine`). The steps and the wrapper's handlers share one `WrapperRun`.
 */
export async function runInternalJob(): Promise<void> {
	const jobDir = requiredEnvironment("LIMEN_JOB_DIR");
	const worktree = requiredEnvironment("LIMEN_WORKTREE");
	const taskFile = requiredEnvironment("LIMEN_TASK_FILE");
	const jobId = requiredEnvironment("LIMEN_JOB_ID");
	const label = transport("LIMEN_LABEL") || jobId;
	const membership = await jobMembership(jobDir);
	// The wrapper's limits and graces run on this one clock: the machine's, or a test project's file (R-264).
	const clock = processClock();
	const scope = await scopeChecked(jobDir, jobId, membership, clock);
	if (scope === undefined) {
		return;
	}
	const run = wrapperRun(jobDir, clock);
	forwardTerm(run);
	const record = await readRecord(jobDir);
	const profile = jobProfile(record);
	if (!(await startedRunning(run, membership, scope))) {
		return;
	}
	// The engine's environment, which --prepare gets too: it is the project's code, as the engine's tools are (R-087 (c)).
	const environment = engineEnvironment(process.env, { LIMEN_JOB: "1", LIMEN_JOB_ID: jobId });
	// The forwarded TERM reaches --prepare, which runs in this process group; the check before the spawn ends the job.
	if (transport("LIMEN_SETUP") === "1") {
		await setUpJob(jobDir, worktree, environment, run.clock);
	}
	const launch = await launchable(jobDir, worktree, record);
	if (typeof launch === "string") {
		const failure = { kind: "launch", detail: launch } as const;
		await finalizeJob(jobDir, { state: "failed", failure }, { sideFailures: run.sideFailures });
		return;
	}
	const { cgroup } = scope;
	await runEngine(run, { worktree, taskFile, label, record, profile, launch, membership, cgroup, environment });
}

/** The unit and the cgroup of a job's systemd user scope (A-029). */
type JobScope = { readonly unit: string; readonly cgroup: string };

/**
 * The checks before the wrapper runs anything: a group member whose group stopped or passed its deadline on `clock` ends
 * `failed`, kind `timeout`, and a wrapper outside its job's scope ends the job `failed`, kind `launch`; else the scope it
 * runs in.
 */
async function scopeChecked(
	jobDir: string,
	jobId: string,
	membership: GroupIdentity | undefined,
	clock: Clock,
): Promise<JobScope | undefined> {
	if (
		membership &&
		(membership.run.stopped || clock.now() >= (membership.member?.deadline ?? membership.run.deadline))
	) {
		// A group's deadline is the job's time limit, so its end before the engine starts is a timeout (D-095).
		const detail = "group deadline or stop before engine launch";
		await finalizeJob(jobDir, { state: "failed", failure: { kind: "timeout", detail } });
		return undefined;
	}
	// The spawner started this process in the job's own scope (A-029); outside it, the job's end could not reach what
	// the engine leaves behind, so the job fails before it runs anything.
	const unit = jobScope(jobId);
	const cgroup = platform.ownCgroup();
	if (!cgroup?.endsWith(`/${unit}`)) {
		const detail = `not in its scope: the wrapper runs in cgroup ${cgroup ?? "unknown"}, not ${unit}`;
		await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		return undefined;
	}
	return { unit, cgroup };
}

/**
 * What the wrapper's steps and its handlers share (R-235 → Risk): each reads a field when it acts, never a copy taken
 * before, so a step sees what a handler changed meanwhile, the TERM's flag or the end the wrapper chose.
 */
type WrapperRun = {
	readonly jobDir: string;
	/** The clock of the wrapper's limits and graces (R-264): the machine's, or a test project's file. */
	readonly clock: Clock;
	/** Where each side write of the wrapper puts its failure (T-01): kept for the job's end, and logged at once. */
	readonly sink: SideFailureSink;
	/** The failures `sink` kept, which the job's end writes into the record's `sideFailures` with its terminal state. */
	readonly sideFailures: readonly SideFailure[];
	/** Aborted by the TERM handler, which ends the start queue's wait. */
	readonly stop: AbortController;
	/**
	 * The wrapper got a TERM from outside: a stop's, a manual `kill`'s or systemd's. Only the stop request in the record
	 * tells a stop from the others (A-052).
	 */
	termed: boolean;
	/**
	 * The wrapper has sent its own process group a TERM, forwarded or at its own end of the engine; that TERM comes back
	 * to it.
	 */
	groupTermed: boolean;
	/** Why the wrapper ended the engine itself: a limit that ran out, or a worker's question (`endEngine`). */
	ownEnd: string | undefined;
	/** The job's end the wrapper chose itself (`endEngine`), which its run waits for once the engine ended. */
	ownTermination: Promise<void>;
	/** The writes to the job's log in their order: Limen's lines, the engine's events and its stderr. */
	pending: Promise<void>;
	/** The engine's process, once it started. */
	engine: ChildProcess | undefined;
	/** The tool calls the engine started, which the tool-call cap counts. */
	tools: number;
};

/**
 * A wrapper's state before its job runs. Its sink keeps each side failure in the list the job's end writes, and queues
 * one line of it in the job's log, so a tick's failure shows while the job runs (T-01); the failure of that line is
 * kept with no line of its own, so a log that takes no line ends the chain there.
 */
function wrapperRun(jobDir: string, clock: Clock): WrapperRun {
	const sideFailures: SideFailure[] = [];
	const kept = listSink(sideFailures);
	const run: WrapperRun = {
		jobDir,
		clock,
		sink: {
			add: (failure) => {
				const entry = sideFailure(failure);
				sideFailures.push(entry);
				const line = `side failure: ${entry.channel}: ${entry.message}`;
				run.pending = run.pending.then(() => appendLine(kept, jobDir, line));
			},
		},
		sideFailures,
		stop: new AbortController(),
		termed: false,
		groupTermed: false,
		ownEnd: undefined,
		ownTermination: Promise.resolve(),
		pending: Promise.resolve(),
		engine: undefined,
		tools: 0,
	};
	return run;
}

/** Appends `line` to the job's log through T-01's best-effort function, so a failed append goes to `sink`. */
async function appendLine(sink: SideFailureSink, jobDir: string, line: string): Promise<void> {
	await bestEffort(sink, "log", () => appendLimenLog(jobDir, line));
}

/** Queues `line` for the job's log after the writes before it (`WrapperRun.pending`). */
function queueLine(run: WrapperRun, line: string): void {
	run.pending = run.pending.then(() => appendLine(run.sink, run.jobDir, line));
}

/**
 * The wrapper's TERM handler (A-020): the first TERM from outside goes on to the whole group once, the engine and its
 * children that did not leave it, and the engine gets the grace before its KILL. The KILL goes to the engine's pid, not
 * to the group, so the wrapper lives on to record the end (R-026, Deviation 1). No TERM disarms a limit: one that runs
 * out in the grace ends the job with its own failure, as the first finisher (A-019). The grace runs on the wrapper's
 * clock (R-264), armed before the TERM's line, so a test that reads the line moves the clock past it, and it ends with
 * the engine's exit; a clock that cannot time it ends it at once, and the job keeps the clock's failure as a side failure
 * (T-01, R-264 Decision 3 (a)).
 */
function forwardTerm(run: WrapperRun): void {
	process.on("SIGTERM", () => {
		if (run.groupTermed) {
			return;
		}
		run.groupTermed = true;
		run.termed = true;
		run.stop.abort();
		// An engine that has not started never starts after the TERM (`endBeforeEngine`).
		const current = run.engine;
		if (current?.pid && current.exitCode === null && current.signalCode === null) {
			const pid = current.pid;
			const kill = (why: string) => {
				// Until Node has reaped the engine, its pid is not free for another process.
				if (current.exitCode === null && current.signalCode === null) {
					queueLine(run, signalLine(why, "KILL", `engine ${pid}`, platform.signalProcess(pid, "SIGKILL")));
				}
			};
			const cancel = run.clock.after(
				stopGraceMs(),
				() => kill("TERM grace elapsed"),
				(error) => {
					void run.sink.add({ channel: "the forwarded TERM's grace", error });
					kill("TERM grace ended: its clock failed");
				},
			);
			current.once("exit", cancel);
		}
		const group = `process group ${process.pid}`;
		queueLine(run, signalLine("SIGTERM received", "TERM", group, platform.signalProcessGroup(process.pid, "SIGTERM")));
	});
}

/**
 * Ends the job before its engine started, after a TERM or with a stop request in the record; `stage` says where it
 * stood. The record is read after the TERM, and `limen stop` writes its request before its TERM.
 */
async function endBeforeEngine(run: WrapperRun, stage: string): Promise<void> {
	await run.pending;
	const ending = signalledEnding(await readRecord(run.jobDir), "SIGTERM", stage);
	await finalizeJob(run.jobDir, ending, { sideFailures: run.sideFailures });
}

/**
 * The job's one transition to running and its wait in the start queue; true when its engine may start. A job that
 * another process ended first, or whose folder went while it waited, ends here with nothing written; a TERM in the
 * queue ends it as `endBeforeEngine` does, and a wait past the gate file's failAfter ends it `failed`, kind `queue`.
 */
async function startedRunning(
	run: WrapperRun,
	membership: GroupIdentity | undefined,
	{ unit, cgroup }: JobScope,
): Promise<boolean> {
	// A group member runs on its group's deadline, so it starts at once.
	// The queue's thresholds and settle count on the wrapper's clock, from the times it writes on it (R-265).
	const queued = membership ? undefined : await enterStartQueue(run.jobDir, run.clock);
	// The handshake is the one transition to running, with this process's identity (A-056), its scope (A-029) and, for a
	// queued job, its place in the queue. Spawn waits for it, not for the queue or setup, so it returns before prune and
	// --prepare run.
	// A job stopped or ended before it ran is no longer starting: the transition does not apply, and no engine starts.
	// The peak CPU share stays null until this wrapper ends the job, so a job another process ends keeps null (M-09).
	const scope = { unit, cgroup, memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null, cpuPeakPercent: null };
	const running = await transition(run.jobDir, {
		from: ["starting"],
		to: "running",
		set: { identity: await processIdentity(), queued: queued ?? null, scope },
	});
	if (!running) {
		return false;
	}
	const queueEnd = queued ? await waitForStart(run.jobDir, run.stop.signal, run.clock) : "started";
	// A job whose folder went while it was queued has no record to end and no engine to start (D-063 (3)).
	if (queueEnd === "gone") {
		return false;
	}
	// Only the TERM handler ends the queue's wait.
	if (queueEnd === "stopped") {
		await endBeforeEngine(run, " while queued");
		return false;
	}
	// A wait past the gate file's failAfter ends the job failed, kind `queue`, unless a stop asked for its end first
	// (A-036, A-052); no engine starts after it.
	if (typeof queueEnd === "object") {
		await run.pending;
		const queueFailure: JobEnd = { state: "failed", failure: { kind: "queue", detail: queueEnd.failed } };
		const ending = signalledEnding(await readRecord(run.jobDir), null) ?? queueFailure;
		await finalizeJob(run.jobDir, ending, { sideFailures: run.sideFailures });
		return false;
	}
	return true;
}

/** What the engine's run takes from the steps before it. */
type EngineStart = {
	readonly worktree: string;
	readonly taskFile: string;
	readonly label: string;
	readonly record: JobRecord | undefined;
	readonly profile: EngineProfile;
	readonly launch: JobRole;
	readonly membership: GroupIdentity | undefined;
	readonly cgroup: string;
	readonly environment: NodeJS.ProcessEnv;
};

/** What the wrapper's handlers and its end read besides `WrapperRun` once its engine can start. */
type EngineRun = {
	readonly run: WrapperRun;
	readonly seen: Seen;
	/** The scope's CPU time from the engine's start to its end: the stall rule and the peak CPU share (A-059, M-09). */
	readonly samples: ScopeSamples;
	/** The engine has exited and the last of its stream is in the job's files: what the end of the scope waits for. */
	readonly settled: PromiseWithResolvers<void>;
	/** Whether the engine has ended, which a tick of the samples reads. */
	ended: boolean;
};

/**
 * The engine's run: its time limit, its argv, its start unless a TERM or a stop request came during the setup, the
 * wrapper's limits while it runs (`armLimits`), and its end (`endOfEngine`).
 */
async function runEngine(run: WrapperRun, start: EngineStart): Promise<void> {
	const timeoutMs = engineTimeout(start.membership, run.clock);
	const engine: EngineRun = {
		run,
		seen: nothingSeen(),
		samples: scopeSamples(run.jobDir, start.cgroup, run.sink, run.clock),
		settled: Promise.withResolvers<void>(),
		ended: false,
	};
	const [program, ...args] = await engineArgv(run.jobDir, start);
	const decoder = createStdoutDecoder();
	// A TERM or a stop request before this point ends the job here, during its setup, and no engine starts after it
	// (A-020): `termed` is read after the record's read, and nothing waits between it and the spawn, so no TERM can come
	// between them.
	const requestedInSetup = (await readRecord(run.jobDir))?.stopRequested;
	if (requestedInSetup || run.termed) {
		await endBeforeEngine(run, " during setup");
		return;
	}
	const started = startEngine(engine, decoder, { program, args, cwd: start.worktree, env: start.environment });
	// The limits are armed before the line that names the time limit, so a test that reads it moves the clock past them.
	const disarm = armLimits(engine, start.record, timeoutMs);
	await appendLine(run.sink, run.jobDir, `worker started, time limit ${formatDuration(timeoutMs)}`);
	const result = await started.outcome;
	engine.ended = true;
	disarm();
	applyEvents(engine, decoder.flush());
	await run.pending;
	await endOfEngine(engine, result, (current) =>
		engineEnding(result, engine.seen, current, start.profile.id, started.stderrLine()),
	);
}

/**
 * The engine's time limit in milliseconds, counted from its start, so time in the start queue never counts against it,
 * nor against a group's deadline, which is read on `clock`. Only spawn and continue set it, for the route's time limit
 * or a group deadline: a spawner's own variable never reaches here.
 */
function engineTimeout(membership: GroupIdentity | undefined, clock: Clock): number {
	const configured = transport("LIMEN_TIMEOUT_MS");
	const configuredTimeout = configured ? Number(configured) : DEFAULT_TIMEOUT_MS;
	return membership
		? Math.max(1, Math.min(configuredTimeout, (membership.member?.deadline ?? membership.run.deadline) - clock.now()))
		: configuredTimeout;
}

/** What the wrapper has seen of a stream before its first event. */
function nothingSeen(): Seen {
	return {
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
}

/**
 * The engine's argv for the job of `jobDir`: its role's tools and skills, the hooks of a job's session and the worker's
 * extensions, its route, and its task or, for a continuation, the task's text as the value to continue with.
 */
async function engineArgv(jobDir: string, start: EngineStart): Promise<readonly [string, ...string[]]> {
	const provider = transport("LIMEN_PROVIDER");
	const model = transport("LIMEN_MODEL");
	const thinking = transport("LIMEN_THINKING");
	// The engine's program is the Node that runs this wrapper, its first word Pi's CLI file in root's install (R-127).
	return argvFor(start.profile, {
		jobDir,
		label: start.label,
		tools: start.launch.tools,
		skills: start.launch.skills,
		extensions: [
			...hookSet({ session: "job", member: Boolean(await jobMembership(jobDir)) }).map((hook) => hookEntry(hook)),
			...(await readWorkerExtensions(jobDir, start.record)),
		],
		...(provider ? { provider } : {}),
		...(model ? { model } : {}),
		...(thinking ? { thinking } : {}),
		...(transport("LIMEN_CONTINUE") === "1"
			? { continueValue: (await readFile(start.taskFile, "utf8")).trim() }
			: { taskFile: start.taskFile }),
	});
}

/** The engine's program, its words, its working folder and its environment. */
type EngineCommand = {
	readonly program: string;
	readonly args: readonly string[];
	readonly cwd: string;
	readonly env: NodeJS.ProcessEnv;
};

/** The engine once started: how it ends, and the first line of its stderr. */
type StartedEngine = { readonly outcome: Promise<EngineOutcome>; readonly stderrLine: () => string };

/** The decoder of the engine's stdout: its chunks of bytes in, the events of Pi's stream out (`createStreamParser`). */
type StdoutDecoder = { push(chunk: Buffer): StreamEvent[]; flush(): StreamEvent[] };

/**
 * The decoder of the engine's stdout: `push` takes each chunk as the pipe gives it and returns the events of the lines
 * it completes, and `flush`, at the stream's end, those of the rest. A pipe can cut a multi-byte UTF-8 letter between
 * two chunks; the decoder keeps the cut bytes for the next one, and gives those the end still holds as U+FFFD, as a
 * stream's own decoder of `setEncoding` does.
 */
export function createStdoutDecoder(): StdoutDecoder {
	const decoder = new StringDecoder("utf8");
	const parser = createStreamParser();
	return {
		push: (chunk) => parser.push(decoder.write(chunk)),
		flush: () => [...parser.push(decoder.end()), ...parser.flush()],
	};
}

/**
 * Starts the engine in this process group and sends its stream into the job's files: stdout's chunks through `decoder`
 * and its events through `applyEvents`, stderr whole into the log.
 */
function startEngine(engine: EngineRun, decoder: StdoutDecoder, command: EngineCommand): StartedEngine {
	const { run, seen } = engine;
	const child = spawn(command.program, command.args, {
		cwd: command.cwd,
		stdio: ["ignore", "pipe", "pipe"],
		env: command.env,
	});
	run.engine = child;
	child.stdout?.on("data", (chunk: Buffer) => applyEvents(engine, decoder.push(chunk)));
	// The first line of stderr, bounded, beside the whole in the log: Pi's no-login end names its cause there (A-116).
	const stderrLine = stderrFirstLine();
	child.stderr?.on("data", (chunk: Buffer | string) => {
		seen.progress += 1;
		stderrLine.add(chunk);
		run.pending = run.pending.then(() =>
			bestEffort(run.sink, "log", () => appendFile(`${run.jobDir}/log`, chunk.toString())),
		);
	});
	// Whether the wrapper got a TERM is taken once, at the engine's exit: a TERM after it reached no engine and changes
	// nothing (A-019), also while a process the engine left still holds its pipes. The outcome waits for `close`, so the
	// last of the stream is read first (the D-092 note).
	let termedAtExit: boolean | undefined;
	const outcome = new Promise<EngineOutcome>((resolve) => {
		child.once("error", (error) => resolve({ code: null, signal: null, error, termed: run.termed }));
		child.once("exit", () => {
			termedAtExit = run.termed;
		});
		child.once("close", (code, signal) => resolve({ code, signal, termed: termedAtExit ?? run.termed }));
	});
	return { outcome, stderrLine: () => stderrLine.line() };
}

/**
 * Records a batch of the engine's events in the job's files after the writes before it, then ends the engine when its
 * worker asked a question with `limen ask` (`askedQuestion`); a failure of either is a side failure (T-01).
 */
function applyEvents(engine: EngineRun, events: readonly StreamEvent[]): void {
	const { run, seen } = engine;
	run.pending = run.pending.then(() =>
		bestEffort(run.sink, "engine events", async () => {
			await recordEvents(run.jobDir, events, () => countedTool(engine), seen);
			const asked = run.ownEnd === undefined ? await askedQuestion(run.jobDir, seen) : undefined;
			if (asked !== undefined) {
				endEngine(
					engine,
					{ state: "done", detail: `the worker asked ${asked} with limen ask` },
					`question ${asked} asked`,
				);
			}
		}),
	);
}

/** Counts one tool start; the start that reaches the published copy's tool-call cap ends the job, kind `tool-cap`. */
function countedTool(engine: EngineRun): number {
	const { run } = engine;
	run.tools += 1;
	if (run.tools >= runningLimit(toolCallCap, (failure) => exhaust(engine, failure))) {
		exhaust(engine, { kind: "tool-cap", detail: `tool-call cap reached after ${run.tools} calls` });
	}
	return run.tools;
}

/**
 * The wrapper's limits while its engine runs (A-016 (1), A-059): a sample of the scope at each tick, with the stall
 * rule, the time limit, and one steer before it. The limit and the steer are timers on the wrapper's clock (R-264); a
 * clock that fails ends the job, failed, kind `internal`, with the clock's named failure (R-264 Decision 3 (a)), as a
 * limits file that does not read does (`runningLimit`). Gives what clears them at the engine's end.
 */
function armLimits(engine: EngineRun, record: JobRecord | undefined, timeoutMs: number): () => void {
	const { run, seen } = engine;
	const clockFailed = (error: LimenError) => exhaust(engine, { kind: "internal", detail: error.message });
	// The stall's tool and its progress key, from the pending calls: the tool count, the pending calls, and the count of
	// stderr chunks and non-JSON stdout lines, so any of them moving is progress (R-036 fact 3, R-108).
	const tickContext: TickContext = {
		pendingTool: () => pendingProgress(seen.pending, run.tools, seen.progress),
		ended: () => run.ownEnd !== undefined || engine.ended,
		stall: (detail) => exhaust(engine, { kind: "stall", detail }),
		windowMs: () => runningLimit(toolStallMs, (failure) => exhaust(engine, failure)),
	};
	void engine.samples.tick(tickContext);
	const stallTimer = setInterval(() => {
		void engine.samples.tick(tickContext);
	}, stallTickMs());
	const cancelTimeout = run.clock.after(
		timeoutMs,
		() => exhaust(engine, { kind: "timeout", detail: `timeout after ${timeoutMs}ms` }),
		clockFailed,
	);
	// A model cannot see the clock; one steer before the timeout lets it leave a commit, a verdict or a report. It is
	// Limen's notice (`limen-deadline`), the one steer a review job's hook delivers (A-028). It takes no lock of the job,
	// so a coordinator's steer whose number it takes ends in STATE_CHANGED (src/job/steer-delivery.ts, R-235 Decision 1).
	const steer = deadlineSteer(timeoutMs, limitValue("deadline-steer-percent"));
	const cancelSteer = run.clock.after(
		steer.at,
		() => {
			if (run.ownEnd) {
				return;
			}
			const text = deadlineSteerText(record, steer.minutes);
			void bestEffort(run.sink, "deadline steer", () => enqueueSteer(run.jobDir, "limen-deadline", text));
		},
		clockFailed,
	);
	return () => {
		cancelTimeout();
		cancelSteer();
		clearInterval(stallTimer);
	};
}

/**
 * The wrapper ends the engine itself, for `why`, and the job as `end` says: a limit that runs out ends it with its own
 * kind (A-016 (1)), `timeout`, `tool-cap` or `stall`; a worker's question ends it `done`, which the record's question
 * makes `needs-decision` (T-05 (1)). The first of them wins.
 */
function endEngine(engine: EngineRun, end: JobEnd, why: string): void {
	const { run } = engine;
	if (run.ownEnd) {
		return;
	}
	run.ownEnd = why;
	// The grace is armed here, before the TERM's line, so a test that reads that line moves the clock past it.
	run.ownTermination = terminated(engine, end, why, graceFrom(run));
}

/** A grace of the wrapper's group from now: `passed` once it passes, and `cancel`, which ends its timer. */
type Grace = { readonly passed: Promise<void>; readonly cancel: () => void };

/**
 * The group's grace from now, `stopGraceMs` on the wrapper's clock (R-264). A clock that cannot time it ends it at once,
 * and the job keeps the clock's failure as a side failure, so the scope's end comes now (T-01, R-264 Decision 3 (a)).
 */
function graceFrom(run: WrapperRun): Grace {
	const { promise, resolve } = Promise.withResolvers<void>();
	const cancel = run.clock.after(stopGraceMs(), resolve, (error) => {
		void run.sink.add({ channel: "the exhaustion's grace", error });
		resolve();
	});
	return { passed: promise, cancel };
}

/** Ends the engine and the job for the limit that ran out with `failure` (`endEngine`). */
function exhaust(engine: EngineRun, failure: DetectedFailure): void {
	endEngine(engine, { state: "failed", failure }, failure.detail);
}

/**
 * The wrapper's own end of its engine and its job (`endEngine`): a TERM to its process group, then the job's end, whose
 * end of the scope waits for the engine's until `grace` passes; every way out ends the grace's timer.
 */
async function terminated(engine: EngineRun, end: JobEnd, why: string, grace: Grace): Promise<void> {
	const { run } = engine;
	// This TERM comes back to the wrapper too, and its handler leaves it alone: this end has its own grace.
	run.groupTermed = true;
	const sent = platform.signalProcessGroup(process.pid, "SIGTERM");
	// The line names the TERM's result, as the TERM handler's do (T-01); a failed write of it is a side failure.
	await appendLine(run.sink, run.jobDir, signalLine(why, "TERM", `process group ${process.pid}`, sent));
	// The group gets its grace after the TERM; then the end of the job's scope kills what is left, the engine
	// included when it ignored the TERM, and this wrapper with it (A-029). A KILL of this group would end the
	// wrapper before it ends its scope, so it is only the fallback for an end of the scope that failed: then the
	// engine still ends, and this wrapper's wait for it with it.
	try {
		await finalizeJob(run.jobDir, end, {
			beforeScopeEnd: () => Promise.race([engine.settled.promise, grace.passed]),
			onScopeNotEnded: () => platform.signalProcessGroup(process.pid, "SIGKILL"),
			cpuPeakPercent: engine.samples.peak(),
			sideFailures: run.sideFailures,
		});
	} finally {
		grace.cancel();
	}
}

/**
 * The engine's end, once its stream is in the job's files: the stop reason it gave, then, unless the wrapper ended it
 * itself, the job's end, which a stop request, a TERM or a signal decides, else the engine's own exit (`exited`, which
 * takes the record the end reads).
 */
async function endOfEngine(
	engine: EngineRun,
	result: EngineOutcome,
	exited: (record: JobRecord | undefined) => JobEnd,
): Promise<void> {
	const { run, seen } = engine;
	if (seen.stop) {
		await transition(run.jobDir, { from: ["running"], set: { stopReason: seen.stop } });
		await appendLine(run.sink, run.jobDir, `assistant ${seen.stop}`);
	}
	engine.settled.resolve();
	if (run.ownEnd) {
		await run.ownTermination;
		return;
	}
	// Pi exits 143 on a TERM rather than dying by it (E-17), so a TERM the wrapper got by its engine's end names the end.
	// The record is read after that end, so it holds every stop request written before its TERM (A-052). An exit code
	// alone, as Pi's 143 after a TERM sent to it alone, is no signal and keeps kind `exit`.
	await endGate(run.jobDir);
	// The last sample, for the rate since the last tick when it lies half a tick or more after it; after the gate, so a
	// test reaches it alone.
	await engine.samples.last();
	const current = await readRecord(run.jobDir);
	const ending = signalledEnding(current, result.termed ? "SIGTERM" : result.signal);
	const options = { cpuPeakPercent: engine.samples.peak(), sideFailures: run.sideFailures };
	if (ending) {
		// The detail names the stop, the TERM or the signal, not how the engine ended, so the log keeps that: Pi's exit 143
		// after a TERM (E-17).
		queueLine(run, engineEndLine(result));
		await run.pending;
		await finalizeJob(run.jobDir, ending, options);
		return;
	}
	// A `finish` handoff already in `result` outranks the words the model wrote after it.
	if (!result.error && result.code === 0 && seen.assistant && !(await textFile(`${run.jobDir}/result`))) {
		await bestEffort(run.sink, "result", () => atomicWrite(`${run.jobDir}/result`, `${seen.assistant}\n`));
	}
	// The log's lines of the side failures since the engine's end come before the job's last line.
	await run.pending;
	await finalizeJob(run.jobDir, exited(current), options);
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
 * a tick or of the sample at the engine's end goes to `sink` through T-01's best-effort function, channel `scope
 * samples`, so neither ends the job (R-235, N4). The stall's window passes by `clock`, the wrapper's, while the peak's
 * rate keeps the real interval between two samples (R-264 Decision 1).
 */
function scopeSamples(jobDir: string, cgroup: string, sink: SideFailureSink, clock: Clock) {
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
		// The sample's time for the window is the clock's, read after its CPU time (R-264 Decision 1).
		const timed = pending && read.sample ? { at: clock.now(), usage: read.sample.usage } : undefined;
		const step = stallStep(watch, pending?.key, timed, windowMs);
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
			running ??= bestEffort(sink, "scope samples", () => observe(wrapper)).finally(() => {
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
			await bestEffort(sink, "scope samples", async () => {
				const unread = unreadLine((await sample()).unread);
				if (unread !== undefined) {
					await logOnce(unread);
				}
			});
		},
		/** The largest CPU share between two samples so far, null before a second one. */
		peak: (): number | null => peak,
	};
}
/** The wrapper's samples of its scope (`scopeSamples`). */
type ScopeSamples = ReturnType<typeof scopeSamples>;

/**
 * The value of the transport name `name`, which the launcher sets for every job's wrapper (src/runtime/launcher.ts);
 * TRANSPORT_MISSING, internal (T-02), when the wrapper runs without it, since only Limen's own code starts a wrapper,
 * and the job's end names it (`failInternalJob`).
 */
function requiredEnvironment(name: TransportName): string {
	const value = transport(name);
	if (!value) {
		throw new LimenError({
			class: "internal",
			code: "TRANSPORT_MISSING",
			message: `internal job wrapper is missing ${name}`,
			next: null,
		});
	}
	return value;
}
