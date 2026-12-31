import { execFile } from "node:child_process";
import { appendFileSync, type FSWatcher, mkdirSync, watch } from "node:fs";
import { basename, dirname, join } from "node:path";
import { atomicWriteSync, TEMPORARY_NAME } from "../src/atomic-write.ts";
import { type Clock, systemClock } from "../src/clock.ts";
import { jobTemporaryFolder, transport } from "../src/config.ts";
import { coordinatorProject, writeCoordinatorRefusal } from "../src/integrations/coordinator-refusals.ts";
import { herdrBinary } from "../src/integrations/herdr.ts";
import { closedJobFeatures, deriveActivity, isTerminal, type JobActivity, SESSION_ID } from "../src/job/job.ts";
import { owedWakeDue } from "../src/job/quota.ts";
import {
	advisorySource,
	isLimitEnd,
	isProgressName,
	type JobRecord,
	jobFoldersSync,
	limitReset,
	migrationRefusalSync,
	type Progress,
	readProgressSync,
	readRecordSync,
	recordSideFailure,
	writeOwedWake,
} from "../src/job/record.ts";
import { ticketNumberOf } from "../src/job/rounds.ts";
import { ownerText } from "../src/job/usage.ts";
import {
	advisorySlot,
	appendWakeLog,
	CLAIM_STALE_MS,
	claimDelivery,
	claimedJob,
	claimMarker,
	completionStopped,
	confirmClaim,
	type DeliveryCallbacks,
	deliveryLeft,
	enrollLegacyRunning,
	familyDelivered,
	onlyClaimOf,
	recordUnconfirmed,
	recoverClaims,
	refreshClaim,
	releaseOwedClaim,
	routable,
} from "../src/job/wake-delivery.ts";
import {
	advisoryWake,
	completionWake,
	doneWords,
	heldInQueue,
	type SummaryEntry,
	startNotice,
	summaryWake,
	type WakeLand,
	type WakeReads,
	wakeLand,
} from "../src/job/wake-text.ts";
import { limitValue } from "../src/limit-registry.ts";
import { LimenError } from "../src/outcome.ts";
import { unlandedBranches } from "../src/project/git.ts";
import { type ProjectWake, projectWakeGone, projectWakeHeader, projectWakes } from "../src/project/project-wake.ts";
import { registerProject } from "../src/project/seat.ts";
import { addCoordinatorSession, registeredCoordinator } from "../src/runtime/coordinator-registration.ts";
import { coordinatorTabName } from "../src/runtime/coordinator-session.ts";
import { ownerState } from "../src/runtime/liveness.ts";
import { callTimeout, sleepRefusal } from "../src/runtime/mistake-guard.ts";
import {
	type PiApi,
	type PiContext,
	type PiCustomMessage,
	type PiMessageEvent,
	piBashInput,
	piCommandArgs,
	piContext,
	piEvent,
	recorded,
	setBashTimeout,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";
import {
	bestEffort,
	bestEffortSync,
	type SideError,
	type SideFailureSink,
	type SyncSideFailureSink,
	sideFailure,
} from "../src/side.ts";
import { closedFeatures } from "../src/spec/lanes.ts";
import { missingPath } from "../src/system-error.ts";

const CACHE_REFRESH_MS = 30_000;
// Each heartbeat is a synced write in Pi's process, so a sweep writes them only this often; a beat that comes late still
// comes well before another session reads the claim stale (A-129).
const BEAT_MS = CLAIM_STALE_MS / 3;
const SWEEP_MS = 500;
// A busy job writes many files a second; their watch events start at most one sweep a second, the first at once.
const EVENT_SWEEP_MS = 1_000;
// Each timer tick re-checks this share of settled records, so one refresh cycle takes CACHE_REFRESH_MS without a pause.
const REFRESH_TICKS = CACHE_REFRESH_MS / SWEEP_MS;
// Herdr drops pane metadata after its TTL; an unchanged label is re-sent well before then.
const METADATA_TTL_MS = 180_000;
const METADATA_REFRESH_MS = 60_000;
// The bound of one Herdr call of the hook, on the hook's clock, after which the call is killed (R-185, R-266).
const HERDR_CALL_MS = 2_000;
// The reason in the job's log of a wake counted because it entered no run (`countLostWakes`).
const LOST_WAKE = `wake entered no run while the session stayed idle for ${CLAIM_STALE_MS / 1_000} s`;
// More owed wakes than this at a coordinator's start go as one summary, so one start's context stays bounded and up to
// a few wakes still read as separate messages (A-033, R-132 Decision 1); a mechanic, not a setting (T-03).
const SUMMARY_ABOVE = limitValue("start-wakes");
// What a failure of the registration's read or of the session's add says, in the chat and in `limen status`.
const NOT_REGISTERED = "this session is not in the coordinator's registration";
// What a failure of the start of the coordinator's deliveries says (R-132 Decision 10, F1).
const NOT_STARTED = "wakes did not start in this session";
// What a failure of the session start's write of the seat's registry of projects says (N12, T-01).
const NOT_LISTED = "the seat's registry of projects does not hold this project";
// The event of a failure a sweep meets, in the process's refusal file.
const SWEEP_EVENT = "sweep";
/**
 * The custom type of every wake, start notice and summary (T-16, E-16): a `limen-*` custom message, so the session's
 * user messages stay the owner's own and a quote from a wake is no owner's word (A-034).
 */
const WAKE_TYPE = "limen-wake";
/**
 * How every wake is sent (E-16): a session that is idle starts a run with it, and a busy one takes it after the current
 * turn's tool calls and steers, in the same run.
 */
const WAKE_SEND = { deliverAs: "followUp", triggerTurn: true } as const;
/** A finished job of the status line: its id, its label, the number of the ticket its record names, its state and end. */
type FinishedJob = {
	readonly id: string;
	readonly label: string;
	readonly ticket: string | undefined;
	readonly state: string;
	readonly finishedAt: number;
};
/** A coordinator's turn that ended on the subscription limit (D-097 (5) (h)): when, and the reset its text named. */
type LimitEnd = { readonly at: number; readonly resetAt: string | null };
type HerdrPane = { readonly binary: string; readonly pane: string };
/** A failure of the coordinator's process as its refusal file keeps it: the part it concerns, and what failed and why. */
type KeptFailure = { readonly field: string; readonly message: string };

/**
 * The toast of a job's completion wake: a done job's land as its wake states it, met or the code that blocks it, never
 * a step to take (A-012, `doneWords`); a job that asked the owner names its question's number, never its text (T-05
 * (1), R-068); any other end says to inspect the failure.
 */
function completionToast(
	state: string,
	label: string,
	id: string,
	question: string | undefined,
	land: WakeLand | null,
): string {
	if (state === "done") {
		return `limen: ${label} ${doneWords(land)} (${id})`;
	}
	if (state === "needs-decision") {
		return `limen: ${label} is needs-decision; question ${question ?? "unknown"} (${id})`;
	}
	return `limen: ${label} is ${state}; inspect failure (${id})`;
}

/**
 * A-033: whether the session `session` is the project's registered coordinator's (`holds`), by R-131's function
 * (`registeredCoordinator`): only its sessions hear the project's wakes, whichever session or shell spawned a job.
 * `/new` changes the session, not the process, so the registration collects each of its sessions, in the order they
 * start, once the writes begun before it (`earlier`) settled, under its lock; `added` settles once that write has.
 * The wakes wait for the answer, not for the write. A failure to read the registration or to add the session is kept
 * (`startFailures`); a session whose registration does not read hears no wake. The shutdown awaits the write as it
 * awaits the seat's registry.
 */
function coordinatorSession(
	hook: WakeSession,
	earlier: Promise<void>,
	root: string,
	session: string,
	ui: Pick<PiContext["ui"], "notify">,
): { readonly holds: Promise<boolean>; readonly added: Promise<void> } {
	const failures = startFailures(hook, root, ui, "sessions");
	const holds = earlier.then(async () => {
		const found = await bestEffort(failures, NOT_REGISTERED, () => registeredCoordinator(root));
		return found !== undefined && !(found instanceof LimenError);
	});
	const added = holds.then(async (coordinatorHere) => {
		if (coordinatorHere) {
			await bestEffort(failures, NOT_REGISTERED, () => addCoordinatorSession(root, session));
		}
	});
	return { holds, added };
}

/**
 * The sink of a failure at the session's start (T-01): what failed, the channel, and why, kept by `keepFailure` as the
 * failure of `field`, the part of the start it concerns: the seat's registry of projects (N12), the registration's
 * sessions (R-131 review round 2, note 1) or the jobs the start of deliveries lists (R-132 Decision 10, F1).
 */
function startFailures(
	hook: WakeSession,
	root: string,
	ui: Pick<PiContext["ui"], "notify">,
	field: string,
): SideFailureSink {
	return {
		add: ({ channel, error }) =>
			keepFailure(hook, root, ui, { event: "session_start", field, message: `${channel}: ${reasonOf(error)}` }),
	};
}

/**
 * Keeps a failure of the coordinator's process where `limen status` reads it (T-01, R-234 Decision 1), once in this
 * session: the session's chat shows it, where no one looks after a restart, so it also goes to the refusal file of
 * this process, which `limen status` lists and the seat sweep removes once the process is gone
 * (src/integrations/coordinator-refusals.ts, T-32 (4)). A refusal file that cannot be written is named in the chat,
 * its only sink, so no failure of this step reaches Pi, whose handler of an uncaught error ends the owner's session
 * (R-234 Decision 3 (2)).
 */
async function keepFailure(
	hook: WakeSession,
	root: string,
	ui: Pick<PiContext["ui"], "notify"> | undefined,
	failure: { readonly event: string; readonly field: string; readonly message: string },
): Promise<void> {
	if (hook.named.has(failure.message)) {
		return;
	}
	hook.named.add(failure.message);
	say(hook, ui, `limen: ${failure.message}`, "warning");
	const refusal = { ...failure, at: new Date().toISOString() };
	const chat: SyncSideFailureSink = {
		add: ({ error }) => say(hook, ui, `limen: limen status cannot list this: ${reasonOf(error)}`, "warning"),
	};
	await bestEffort(chat, "the refusal file", () => writeCoordinatorRefusal(root, refusal));
}

/** The sink of a failure of the coordinator's process in the step of `event`, which `keepFailure` keeps (T-01). */
function processFailures(
	hook: WakeSession,
	root: string,
	ui: Pick<PiContext["ui"], "notify"> | undefined,
	event: string,
): SideFailureSink {
	return {
		add: ({ channel, error }) =>
			keepFailure(hook, root, ui, { event, field: channel, message: `${channel}: ${reasonOf(error)}` }),
	};
}

/** The message of `error`, what a chat note and a refusal file name of a failure. */
function reasonOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Shows `text` in the chat `ui` with `level`; a chat that cannot take it turns the status line off (`dropFooter`), the
 * wakes go on, and the failure is kept for the refusal file.
 */
function say(
	hook: WakeSession,
	ui: Pick<PiContext["ui"], "notify"> | undefined,
	text: string,
	level: "info" | "warning",
): void {
	if (ui !== undefined) {
		bestEffortSync(footerLost(hook, "ui.notify failed"), "the chat", () => ui.notify(text, level));
	}
}

/** The sink of a synchronous step's failure of the coordinator's process: kept until the sweep writes it (T-01). */
function keptSink(hook: WakeSession): SyncSideFailureSink {
	return {
		add: ({ channel, error }) => {
			hook.kept.push({ field: channel, message: `${channel}: ${reasonOf(error)}` });
		},
	};
}

/** `keptSink` for a part of the status line or the chat: its failure also turns the status line off for `reason`. */
function footerLost(hook: WakeSession, reason: string): SyncSideFailureSink {
	return {
		add: (failure) => {
			keptSink(hook).add(failure);
			dropFooter(hook, reason);
		},
	};
}

/**
 * The sink of a side failure of the wake whose claim lies in `folder` (R-234 Decision 1): a job's wake keeps it for
 * that job's record and log, a project's wake, which has no record, for the process's refusal file.
 */
function deliveryFailures(hook: WakeSession, owner: PendingDelivery["owner"], folder: string): SyncSideFailureSink {
	if (owner === "project") {
		return keptSink(hook);
	}
	return {
		add: (failure) => {
			hook.jobFailures.push({ job: folder, failure });
		},
	};
}

/**
 * Writes each failure the session's synchronous steps kept: a failure of the coordinator's process once in its chat and
 * its refusal file (`keepFailure`), and a side failure of a job's wake once in that job's record and log
 * (`recordSideFailure`), whose failed write is the process's failure (R-234 Decision 3 (2)). Nothing it meets reaches
 * its caller.
 */
async function keepFailures(
	hook: WakeSession,
	root: string,
	ui: Pick<PiContext["ui"], "notify"> | undefined,
	event: string,
): Promise<void> {
	for (const failure of hook.kept.splice(0)) {
		await keepFailure(hook, root, ui, { event, ...failure });
	}
	const failed = processFailures(hook, root, ui, event);
	for (const { job, failure } of hook.jobFailures.splice(0)) {
		const entry = sideFailure(failure);
		const key = `${job}: ${entry.channel}: ${entry.message}`;
		if (!hook.named.has(key)) {
			hook.named.add(key);
			await bestEffort(failed, "a job's side failure", () => recordSideFailure(job, entry));
		}
	}
}

/** A wake this session sent and has not confirmed yet: its claim and receipt, its text, and what its run did with it. */
type PendingDelivery = {
	readonly claim: string;
	readonly delivered: string;
	/** The text that is sent, asked for at a `message_start`: a completion's is built in its send (A-128). */
	readonly message: () => string;
	readonly blocked: () => void;
	/** Whose wake it is: a job's, owed on its record after a limit end, or a project's, which has no record. */
	readonly owner: "job" | "project";
	/** When the wake was sent, by `Date.now()`. */
	readonly sentAt: number;
	accepted: boolean;
	entered: boolean;
	answered: boolean;
	errored: boolean;
	/**
	 * Set only by the agent_settled after this wake's own `message_start`, the settle of the run it entered: another
	 * run's settle comes first when Pi deferred the send behind that run (E-20, A-089).
	 */
	settled: boolean;
};

/**
 * What the hook keeps of its session, in one object as hook/steering.ts keeps its `SteeringSession`: each handler, the
 * `limen` command and each part they call take this object and read its fields when they run, never a copy made when
 * they were registered, so a value one of them sets is the one the next reads.
 */
type WakeSession = {
	/** The hook's API, through which each wake goes (`injectWake`). */
	readonly pi: Pick<PiApi, "sendMessage">;
	/** The clock of the bound of each Herdr call (`herdrCall`): the machine's, or a test's manual clock (R-266). */
	readonly clock: Clock;
	watcher: FSWatcher | undefined;
	sweepTimer: NodeJS.Timeout | undefined;
	changeTimer: NodeJS.Timeout | undefined;
	eventSweepAt: number;
	statusBody: string;
	active: boolean;
	muted: boolean;
	session: Pick<PiContext, "isIdle" | "ui"> | undefined;
	sessionGeneration: number;
	jobsDir: string | undefined;
	sessionId: string;
	limenDir: string | undefined;
	lastSweepAt: number;
	/** When a sweep last wrote the heartbeats of the claims in flight (`refreshPendingClaims`), 0 before the first. */
	lastBeatAt: number;
	initialSweep: boolean;
	footerAlive: boolean;
	footerNoted: boolean;
	herdr: HerdrPane | undefined;
	herdrSeq: number;
	herdrMetadata: string | undefined;
	herdrMetadataAt: number;
	tabTail: string | undefined;
	ownerTurnAt: number;
	finishedCache: { readonly key: string; readonly until: number; readonly jobs: readonly FinishedJob[] } | undefined;
	/** The job folders whose damaged file this session already named, so each one is reported once. */
	readonly reportedDamage: Set<string>;
	/**
	 * Records with nothing left to deliver here, oldest first. A watch event, the coordinator's start, or the refresh
	 * reopens one.
	 */
	readonly settled: Set<string>;
	refreshTicks: number;
	/** The sorted jobs listing. An event naming a record it lacks, a top-level event, or the cache timer reads it again. */
	listing: { readonly ids: readonly string[]; readonly known: ReadonlySet<string> } | undefined;
	/** Jobs that had left the start queue before this session began; their start is old news here. */
	readonly startedEarlier: Set<string>;
	/**
	 * Whether R-131's function holds for this session (`coordinatorSession`): only then does it hear the project's
	 * wakes (A-033). False until the registration is read, so no wake goes before that read, which follows the context
	 * message (D-156).
	 */
	coordinator: boolean;
	/**
	 * The first sweep that may deliver after the coordinator's start, which sends more than three owed wakes as one
	 * summary (R-132 Decision 1).
	 */
	startOfDeliveries: boolean;
	cacheExpiresAt: number;
	sweeping: boolean;
	/**
	 * The sweep in flight, or the last one (`runSweep`): the shutdown awaits it, so no sweep writes below the project's
	 * `.limen/` once the session has ended (A-118).
	 */
	sweepRun: Promise<void>;
	/** A sweep asked for while one was in flight runs once more after it, so the sweep of a run's start is never lost. */
	sweepAgain: boolean;
	injectedThisSweep: boolean;
	/** When a run of this session last started or settled; the count of a wake that entered no run waits from here. */
	runSeenAt: number;
	/** Settles once every registration of the project in the seat folder that a session start began has settled. */
	registrations: Promise<void>;
	/**
	 * One promise for each Herdr call still running; a call's own end, by exit or by its bound, settles and drops it.
	 * The bound, a timer on `clock`, kills with SIGKILL, which a Herdr child cannot ignore as it can SIGTERM, so each
	 * call ends within it and the shutdown's wait has that bound (R-185 review round 1, F2; R-266).
	 */
	readonly herdrCalls: Set<Promise<void>>;
	readonly pendingDeliveries: Map<string, PendingDelivery>;
	/** The deliveries whose wake entered the run that settles next. */
	readonly activeDeliveries: Set<string>;
	/** The run's last turn ended on the subscription limit; its settle owes the wakes it could not take (A-016 (2)). */
	limitEnd: LimitEnd | undefined;
	/**
	 * The project's root, whose own wakes this session delivers after its jobs' (R-134 Change 4); the folders of those
	 * wakes it heard or left for good, which no tick reads again; the troubles it named once; and until when it sends
	 * none after a limit end.
	 */
	projectRoot: string | undefined;
	readonly settledProjectWakes: Set<string>;
	readonly namedProjectWakes: Set<string>;
	projectWakesHeldUntil: number;
	/**
	 * The failures of the coordinator's process that a synchronous step kept, and the side failures of a job's wake with
	 * the folder of its job, which the end of a sweep, or the shutdown, writes (`keepFailures`, R-234 Decision 3).
	 */
	readonly kept: KeptFailure[];
	readonly jobFailures: Array<{ readonly job: string; readonly failure: SideError }>;
	/** Each failure this session named, so one that every sweep meets again is named once (`keepFailure`). */
	readonly named: Set<string>;
};

/**
 * The coordinator's wake hook (A-033): it makes the session's state, one `WakeSession`, and registers each handler and
 * the `limen` command through a named function that takes it. In a job's session it registers neither the sleep guard,
 * since a job's sleep is a stall the wrapper watches, nor the command. Pi gives it only `pi`, so its Herdr calls run
 * on the machine's clock; an in-process test hands it a manual `clock` (R-266).
 */
export default function limenWake(
	pi: Pick<PiApi, "on" | "sendMessage" | "registerCommand">,
	clock: Clock = systemClock,
): void {
	markHookStart("wake");
	const hook = wakeSession(pi, clock);
	startInSession(pi, hook);
	enterWakes(pi, hook);
	answerWakes(pi, hook);
	sweepAtRunStart(pi, hook);
	settleWakes(pi, hook);
	stopAtShutdown(pi, hook);
	if (transport("LIMEN_JOB") === "1") {
		return;
	}
	refuseLongSleeps(pi);
	registerLimenCommand(pi, hook);
}

/**
 * The state of the hook before any session starts: inactive, with no session, no watcher and no timer, its Herdr calls
 * bounded on `clock`.
 */
function wakeSession(pi: Pick<PiApi, "sendMessage">, clock: Clock): WakeSession {
	return {
		pi,
		clock,
		watcher: undefined,
		sweepTimer: undefined,
		changeTimer: undefined,
		eventSweepAt: 0,
		statusBody: "",
		active: false,
		muted: false,
		session: undefined,
		sessionGeneration: 0,
		jobsDir: undefined,
		sessionId: "",
		limenDir: undefined,
		lastSweepAt: 0,
		lastBeatAt: 0,
		initialSweep: false,
		footerAlive: true,
		footerNoted: false,
		herdr: undefined,
		herdrSeq: Date.now(),
		herdrMetadata: undefined,
		herdrMetadataAt: 0,
		tabTail: undefined,
		ownerTurnAt: 0,
		finishedCache: undefined,
		reportedDamage: new Set<string>(),
		settled: new Set<string>(),
		refreshTicks: 0,
		listing: undefined,
		startedEarlier: new Set<string>(),
		coordinator: false,
		startOfDeliveries: false,
		cacheExpiresAt: 0,
		sweeping: false,
		sweepRun: Promise.resolve(),
		sweepAgain: false,
		injectedThisSweep: false,
		runSeenAt: 0,
		registrations: Promise.resolve(),
		herdrCalls: new Set<Promise<void>>(),
		pendingDeliveries: new Map<string, PendingDelivery>(),
		activeDeliveries: new Set<string>(),
		limitEnd: undefined,
		projectRoot: undefined,
		settledProjectWakes: new Set<string>(),
		namedProjectWakes: new Set<string>(),
		projectWakesHeldUntil: 0,
		kept: [],
		jobFailures: [],
		named: new Set<string>(),
	};
}

/**
 * Starts the hook in a session of a project's coordinator (A-033): a job's session, a folder outside a project, a
 * project an older Limen recorded (`projectToWake`) and a session id of another form start nothing.
 */
function startInSession(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"session_start",
		recorded((_event: unknown, rawContext: unknown) => {
			if (transport("LIMEN_JOB") === "1") {
				return;
			}
			const context = piContext("session_start", rawContext, ["cwd", "isIdle", "sessionManager", "ui"]);
			const root = projectToWake(hook, context);
			if (!root) {
				return;
			}
			const jobs = join(root, ".limen", "jobs");
			stopTimers(hook);
			const id = context.sessionManager.getSessionId();
			if (!SESSION_ID.test(id)) {
				return;
			}
			// A jobs folder the hook cannot make leaves it nothing to watch or sweep: its main path's failure, which Pi
			// names (T-01).
			mkdirSync(jobs, { recursive: true });
			beginSession(hook, context, root, jobs, id);
		}),
	);
}

/**
 * Begins the session `context`, whose id is `id`, of the project at `root`, whose jobs are in `jobs`: it registers the
 * project and the session, takes the session's state anew, starts the deliveries once the registration holds for this
 * session, and watches and sweeps the jobs.
 */
function beginSession(
	hook: WakeSession,
	context: Pick<PiContext, "isIdle" | "ui">,
	root: string,
	jobs: string,
	id: string,
): void {
	// The start does not wait for the registry's lock; the shutdown returns once this write has settled, and Pi
	// awaits that handler before it ends the session (E-22), so no write in the seat folder outlives the hook
	// (A-092, D-136). A registry that cannot be written stays as it was, and `limen status` names why (N12).
	const registration = bestEffort(startFailures(hook, root, context.ui, "registry"), NOT_LISTED, () =>
		registerProject(root),
	);
	const { holds, added } = coordinatorSession(hook, hook.registrations, root, id, context.ui);
	hook.registrations = hook.registrations.then(() => registration).then(() => added);
	hook.active = true;
	hook.sessionGeneration += 1;
	const generation = hook.sessionGeneration;
	resetSession(hook, context, root, jobs, id);
	// D-156: the registration is read after this handler returns, and Pi awaits each session_start handler in the
	// order the start tool loads the hooks (E-22's runner), so the context hook sends its message before any wake.
	// A failure of the start is kept where `limen status` reads it, and the shutdown awaits that write (F1, A-092).
	const started = holds.then((coordinatorHere) =>
		bestEffort(startFailures(hook, root, context.ui, "jobs"), NOT_STARTED, () => {
			if (coordinatorHere && hook.active && generation === hook.sessionGeneration) {
				startDeliveries(hook, jobs);
			}
		}),
	);
	hook.registrations = hook.registrations.then(() => started);
	watchJobs(hook, jobs);
}

/**
 * Points the state at the session `context`, whose id is `id`, of the project at `root`, whose jobs are in `jobs`, and
 * clears what an earlier session of this process left in it.
 */
function resetSession(
	hook: WakeSession,
	context: Pick<PiContext, "isIdle" | "ui">,
	root: string,
	jobs: string,
	id: string,
): void {
	hook.session = context;
	hook.jobsDir = jobs;
	hook.limenDir = join(root, ".limen");
	hook.projectRoot = root;
	hook.settledProjectWakes.clear();
	hook.namedProjectWakes.clear();
	hook.projectWakesHeldUntil = 0;
	hook.sessionId = id;
	hook.lastSweepAt = 0;
	hook.lastBeatAt = 0;
	hook.initialSweep = true;
	hook.footerAlive = true;
	hook.footerNoted = false;
	hook.tabTail = undefined;
	hook.ownerTurnAt = 0;
	hook.finishedCache = undefined;
	hook.pendingDeliveries.clear();
	hook.activeDeliveries.clear();
	hook.runSeenAt = 0;
	// A limit end belongs to its own session's run, so no run of this session owes a wake on it.
	hook.limitEnd = undefined;
	hook.reportedDamage.clear();
	hook.named.clear();
	damaged.clear();
	reopenAll(hook);
	hook.refreshTicks = 0;
	hook.listing = undefined;
	hook.startedEarlier.clear();
	hook.coordinator = false;
	hook.startOfDeliveries = false;
	hook.cacheExpiresAt = 0;
	hook.herdr = herdrTarget();
}

/**
 * The options of the jobs folder's watch. It skips each job's temporary folder: nothing the hook reads lies there, and a
 * job's tests fill it with Node's compile cache, each file of which gave the coordinator's process events, whose CPU cost
 * grew with the files already there (D-310). `ignore` gets a path relative to the jobs folder and has an effect from Node
 * 24.14.0 and 25.5.0; an older Node 24 passes over it and watches the temporary folders too. It stands in a constant
 * because Node 24's types do not declare it, which an object written in the call may not add.
 */
const JOBS_WATCH = {
	recursive: true,
	ignore: (path: string): boolean => {
		const [job = ""] = path.split("/");
		return path === jobTemporaryFolder(job);
	},
};

/**
 * Watches the jobs folder `jobs`, sweeps it on the timer, and sweeps it once now. A watch that fails, such as Node's
 * recursive watch at a folder below `jobs` the account cannot read (N9), is named, and the timer sweeps without it.
 */
function watchJobs(hook: WakeSession, jobs: string): void {
	const channel = "the jobs folder's watcher";
	hook.watcher = bestEffortSync(keptSink(hook), channel, () =>
		watch(jobs, JOBS_WATCH, (_event, filename) => jobsChanged(hook, filename)),
	);
	hook.watcher?.unref();
	hook.watcher?.on("error", (error: unknown) => {
		keptSink(hook).add({ channel, error });
		hook.watcher?.close();
		// Without events the listing is read on every sweep again.
		hook.watcher = undefined;
		hook.cacheExpiresAt = 0;
		clearStatus(hook);
	});
	hook.sweepTimer = setInterval(() => {
		hook.refreshTicks += 1;
		sweep(hook);
	}, SWEEP_MS);
	hook.sweepTimer.unref();
	sweep(hook);
}

/** Marks the owner's turn when the owner's message starts, and each sent wake entered when its message starts. */
function enterWakes(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"message_start",
		recorded((raw: unknown) => {
			const event = piEvent("message_start", raw);
			// An owner message, by the one rule of T-16 (`ownerText`), is the owner's turn and resets the title's finished
			// count: Limen sends the session none, so no text in one makes it a wake (R-051 Decision 4).
			if (ownerText(event.message) !== undefined) {
				hook.ownerTurnAt = Date.now();
				return;
			}
			const message = eventMessage(event);
			// Pi emits message_start for every message a run takes in, a queued follow-up too (E-16), and a wake is a custom
			// message of its own type (Pi 1.11.0's `core/agent-session.js:2042`); any other custom message, such as the turn
			// cue, is none.
			if (message.role !== "custom" || message.customType !== WAKE_TYPE) {
				return;
			}
			// A summary is one message for the claims of all its jobs, so it enters for each of them.
			for (const pending of hook.pendingDeliveries.values()) {
				if (!pending.entered && pending.message() === message.content) {
					pending.entered = true;
					hook.activeDeliveries.add(pending.claim);
				}
			}
		}),
	);
}

/**
 * Marks each wake of the run answered or errored when the model's message ends, and keeps a turn that ended on the
 * subscription limit with the reset its text named.
 */
function answerWakes(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"message_end",
		recorded((raw: unknown) => {
			const message = eventMessage(piEvent("message_end", raw));
			if (message.role !== "assistant") {
				return;
			}
			const failed = message.stopReason === "error" || message.stopReason === "aborted";
			// The one definition of a limit end (T-25), read from the provider's errorMessage, never from model text.
			const error = message.errorMessage ?? "";
			if (failed && isLimitEnd(error)) {
				const at = Date.now();
				hook.limitEnd = { at, resetAt: limitReset(error, at) };
			}
			for (const claim of hook.activeDeliveries) {
				const pending = hook.pendingDeliveries.get(claim);
				if (!pending) {
					continue;
				}
				if (failed) {
					pending.errored = true;
				} else {
					pending.answered = true;
				}
			}
		}),
	);
}

/** Sweeps when a run starts in a busy session, so the wakes a starter held back go into that run. */
function sweepAtRunStart(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"before_agent_start",
		recorded((): undefined => {
			hook.runSeenAt = Date.now();
			// Pi marks a run busy before it emits this event (Pi 1.11.0's `core/agent-session.js:1565`, `:1629`), so this
			// sweep sends the wakes a starter held back as follow-ups into the run. A session that reads idle here has no run
			// to follow, and a wake sent then would start a run of its own.
			if (hook.session?.isIdle() !== true) {
				sweep(hook);
			}
			return undefined;
		}),
	);
}

/** Confirms, owes or counts the wakes of the run that settles, then sweeps again. */
function settleWakes(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"agent_settled",
		recorded(() => {
			hook.runSeenAt = Date.now();
			// A settle counts only the wakes that entered the run it ends; a wake still waiting for its run is settled
			// by that run's own settle (A-089).
			for (const claim of hook.activeDeliveries) {
				const pending = hook.pendingDeliveries.get(claim);
				if (pending) {
					pending.settled = true;
				}
			}
			confirmDeliveries(hook);
			hook.limitEnd = undefined;
			hook.activeDeliveries.clear();
			hook.finishedCache = undefined;
			sweep(hook);
		}),
	);
}

/**
 * Ends the hook with its session: it closes the watcher and the claims in flight, stops the timers, releases the pane,
 * and returns what Pi awaits before the session ends (`hookSettled`).
 */
function stopAtShutdown(pi: Pick<PiApi, "on">, hook: WakeSession): void {
	pi.on(
		"session_shutdown",
		recorded((): Promise<void> => {
			if (!hook.active && !hook.sweepTimer) {
				return hookSettled(hook);
			}
			const { projectRoot } = hook;
			const ui = hook.session?.ui;
			hook.watcher?.close();
			hook.watcher = undefined;
			for (const pending of hook.pendingDeliveries.values()) {
				const failures = deliveryFailures(hook, pending.owner, claimedJob(pending.claim));
				bestEffortSync(failures, "a wake's claim", () => closeClaim(pending.claim));
			}
			hook.pendingDeliveries.clear();
			hook.activeDeliveries.clear();
			hook.limitEnd = undefined;
			retire(hook, false);
			releaseHerdr(hook);
			const written =
				projectRoot === undefined ? Promise.resolve() : keepFailures(hook, projectRoot, ui, "session_shutdown");
			return written.then(() => hookSettled(hook));
		}),
	);
}

/**
 * T-34 (1): Limen wakes the coordinator when a job ends, so a long sleep in its Bash only holds the conversation. Pi
 * runs no blocked call and gives its reason to the model as the call's error result in the same run, which a
 * `terminate` would end first (z. 12). D-153: a loop of short sleeps passes that refusal, so every call that passes
 * it runs with the guard's timeout, at which Pi's bash tool ends it; a call that is one limen command keeps its own,
 * none included, and a refused call is not also rewritten (R-121 Decision 3). A job registers no such handler: its
 * sleep is a stall the wrapper watches.
 */
function refuseLongSleeps(pi: Pick<PiApi, "on">): void {
	pi.on(
		"tool_call",
		recorded((raw: unknown) => {
			const event = piEvent("tool_call", raw);
			if (event.toolName !== "bash") {
				return undefined;
			}
			const input = piBashInput(event);
			const reason = sleepRefusal(input.command);
			if (reason !== undefined) {
				return { block: true, reason };
			}
			// Only a number of seconds is written: a limen call's own timeout that is none, or not a number, stays as given.
			const timeout = callTimeout(input.command, input.timeout);
			if (typeof timeout === "number") {
				setBashTimeout(input, timeout);
			}
			return undefined;
		}),
	);
}

/** Registers `/limen`, which mutes or resumes the job display and the wakes of this session. */
function registerLimenCommand(pi: Pick<PiApi, "registerCommand">, hook: WakeSession): void {
	pi.registerCommand("limen", {
		description: "Mute or resume limen job display and wakes for this session",
		getArgumentCompletions(prefix) {
			const items = ["on", "off"].filter((value) => value.startsWith(prefix)).map((value) => ({ value, label: value }));
			return items.length ? items : null;
		},
		handler: recorded(async (rawArgs: unknown, rawContext: unknown) => {
			const request = piCommandArgs("limen", rawArgs).trim();
			const commandContext = piContext("command limen", rawContext, ["ui"]);
			if (request === "on") {
				hook.muted = false;
			} else if (request === "off") {
				hook.muted = true;
			} else {
				hook.muted = !hook.muted;
			}
			if (hook.active && hook.session && hook.jobsDir) {
				if (hook.muted) {
					setStatus(hook, undefined);
				} else {
					sweep(hook);
				}
			}
			commandContext.ui.notify(
				`limen wake ${hook.muted ? "off" : "on"}${hook.active ? "" : " (inactive here)"}`,
				"info",
			);
		}),
	});
}

/**
 * What the shutdown returns and Pi awaits before the session ends (E-22): the registrations, the sweep in flight with
 * the failures it writes to the refusal file (A-118), and then every Herdr call the hook started, its release of the
 * pane included, read once the sweep has ended, so none outlives the session's end (D-136, R-185's gate).
 */
async function hookSettled(hook: WakeSession): Promise<void> {
	await Promise.all([hook.registrations, hook.sweepRun]);
	await Promise.all(hook.herdrCalls);
}
/**
 * Marks the claim `claim` closed at the session's end, so another session recovers it at once; a claim confirmed or
 * recovered since is gone, no failure.
 */
function closeClaim(claim: string): void {
	try {
		atomicWriteSync(join(claim, "live"), "closed\n");
	} catch (error) {
		if (!missingPath(error)) {
			throw error;
		}
	}
}
/**
 * Runs Herdr with `args`; Herdr reporting is advisory, so a call that cannot start is the process's side failure. The
 * call's bound is an explicit timer on the hook's clock, which sends SIGKILL as Node's own timeout of the call did;
 * Node's timer lay where no clock of Limen's reaches, so a test waited it out (R-266). A clock that fails kills the
 * call at once and is the process's side failure too.
 */
function herdrCall(hook: WakeSession, args: readonly string[]): void {
	const target = hook.herdr;
	if (!target) {
		return;
	}
	const call = Promise.withResolvers<void>();
	let cancel = () => {};
	const child = bestEffortSync(keptSink(hook), "Herdr", () =>
		execFile(target.binary, args, () => {
			cancel();
			hook.herdrCalls.delete(call.promise);
			call.resolve();
		}),
	);
	if (child === undefined) {
		return;
	}
	cancel = hook.clock.after(
		HERDR_CALL_MS,
		() => child.kill("SIGKILL"),
		(error) => {
			child.kill("SIGKILL");
			keptSink(hook).add({ channel: "the bound of a Herdr call", error });
		},
	);
	child.unref();
	hook.herdrCalls.add(call.promise);
}
function herdrReport(hook: WakeSession, body: string, title: string, activities: readonly JobActivity[] = []): void {
	if (!hook.herdr) {
		return;
	}
	const label = `${activities.length} RUNNING · ${body}`;
	const agent = herdrDisplayAgent(activities, hook.session?.isIdle() === true);
	const signature = `${title}\0${label}\0${agent}`;
	if (signature === hook.herdrMetadata && Date.now() - hook.herdrMetadataAt < METADATA_REFRESH_MS) {
		return;
	}
	hook.herdrMetadata = signature;
	hook.herdrMetadataAt = Date.now();
	const change = body
		? [
				"--title",
				title,
				"--display-agent",
				agent,
				"--token",
				`limen=${label}`,
				"--state-label",
				`idle=${label}`,
				"--state-label",
				`done=${label}`,
			]
		: ["--clear-title", "--display-agent", agent, "--clear-token", "limen", "--clear-state-labels"];
	hook.herdrSeq += 1;
	herdrCall(hook, [
		"pane",
		"report-metadata",
		hook.herdr.pane,
		"--source",
		"limen",
		"--seq",
		String(hook.herdrSeq),
		...change,
		"--ttl-ms",
		String(METADATA_TTL_MS),
	]);
}
function releaseHerdr(hook: WakeSession): void {
	if (!hook.herdr) {
		return;
	}
	hook.herdrSeq += 1;
	herdrCall(hook, [
		"pane",
		"report-metadata",
		hook.herdr.pane,
		"--source",
		"limen",
		"--seq",
		String(hook.herdrSeq),
		"--clear-title",
		"--clear-display-agent",
		"--clear-token",
		"limen",
		"--clear-state-labels",
	]);
}
function stopTimers(hook: WakeSession): void {
	if (hook.sweepTimer) {
		clearInterval(hook.sweepTimer);
	}
	hook.sweepTimer = undefined;
	if (hook.changeTimer) {
		clearTimeout(hook.changeTimer);
	}
	hook.changeTimer = undefined;
}
/**
 * Turns the status line off for `reason` and notes it once in the project's `.limen/log`; a note that cannot be written
 * is the process's side failure, and delivery and the liveness stamp go on.
 */
function dropFooter(hook: WakeSession, reason: string): void {
	hook.footerAlive = false;
	hook.statusBody = "";
	const limenDir = hook.limenDir;
	if (hook.footerNoted || !limenDir) {
		return;
	}
	hook.footerNoted = true;
	bestEffortSync(keptSink(hook), "the status line's note", () =>
		appendFileSync(
			join(limenDir, "log"),
			`[limen ${new Date().toISOString()}] coordinator status line disabled: ${reason}; wake delivery remains active\n`,
		),
	);
}
/** Sets the status line to `value`; a status line that cannot be set turns off, and its failure is kept (T-01). */
function setStatus(hook: WakeSession, value: string | undefined): void {
	const session = hook.session;
	if (!session || !hook.footerAlive) {
		return;
	}
	bestEffortSync(footerLost(hook, "setStatus failed"), "the status line", () => session.ui.setStatus("limen", value));
}
function retire(hook: WakeSession, reportHerdr = true): void {
	hook.active = false;
	hook.sessionGeneration += 1;
	hook.session = undefined;
	stopTimers(hook);
	hook.statusBody = "";
	if (reportHerdr) {
		herdrReport(hook, "", "");
	}
}
function clearStatus(hook: WakeSession, reportHerdr = true): void {
	hook.statusBody = "";
	setStatus(hook, undefined);
	if (reportHerdr) {
		herdrReport(hook, "", "");
	}
}
function drawStatus(hook: WakeSession): void {
	if (!hook.active || !hook.footerAlive || hook.muted || !hook.statusBody || !hook.session) {
		return;
	}
	setStatus(hook, hook.statusBody);
}
function reopen(hook: WakeSession, id: string): void {
	hook.settled.delete(id);
}
function reopenAll(hook: WakeSession): void {
	hook.settled.clear();
}
/**
 * What the job still asks of this session; a damaged record asks nothing until it changes again. An owed wake asks
 * nothing of a session that is not the coordinator's, which hears none (A-033).
 */
function leftFor(hook: WakeSession, job: string): ReturnType<typeof deliveryLeft> {
	const left = undamaged(job, () => deliveryLeft(job)) ?? "nothing";
	return left === "owed" && !hook.coordinator ? "nothing" : left;
}
// The oldest share of settled records is checked again; one that still owes nothing moves to the back unobserved.
function refreshSettled(hook: WakeSession, jobs: string): void {
	let share = Math.min(hook.settled.size, hook.refreshTicks * Math.ceil(hook.settled.size / REFRESH_TICKS));
	hook.refreshTicks = 0;
	for (const id of hook.settled) {
		if (share <= 0) {
			break;
		}
		share -= 1;
		reopen(hook, id);
		if (leftFor(hook, join(jobs, id)) === "nothing") {
			hook.settled.add(id);
		}
	}
}
// The resolver's listing holds the one rule of what a job folder is (T-25 (1), R-022 Open point 1): a missing jobs
// folder holds none, a hidden folder of a job still being created is no job, and an older Limen's folder refuses, so
// the hook wakes for no folder that the commands would not take as a job.
function jobIds(hook: WakeSession, jobs: string): readonly string[] {
	if (!hook.listing || !hook.watcher) {
		const ids = jobFoldersSync(jobs);
		hook.listing = { ids, known: new Set(ids) };
	}
	return hook.listing.ids;
}
// Limen owns the whole tab name: the project folder's name, which the start tool gave the tab, and the tail of the
// project's jobs, so the stem is written again with each tail, whatever name the tab held (T-24, D-179 (6), R-067).
// Rewriting only on a tail change keeps this to a spawn, a completion, a land, or an owner turn. The tail counts the
// project's jobs, which are the coordinator's, so only its session writes one (A-033).
function updateTabTail(hook: WakeSession, running: readonly string[], finished: readonly FinishedJob[]): void {
	const tab = process.env.HERDR_TAB_ID?.trim();
	if (!hook.herdr || !tab || !hook.coordinator || hook.projectRoot === undefined) {
		return;
	}
	const count = running.length;
	// The finished count is news since the owner last spoke; the job line keeps naming older finished jobs.
	const fresh = finished.filter(({ finishedAt }) => finishedAt >= hook.ownerTurnAt).length;
	const counts = [count > 0 ? `${count} running` : "", fresh > 0 ? `${fresh} finished` : ""].filter(Boolean);
	const tail = counts.length ? ` · ${counts.join(" · ")}` : "";
	if (tail === hook.tabTail) {
		return;
	}
	hook.tabTail = tail;
	herdrCall(hook, ["tab", "rename", tab, `${coordinatorTabName(hook.projectRoot)}${tail}`]);
}
// Lands and closes happen in Git and spec/, outside the jobs directory: refresh when a job leaves the running set, after each coordinator turn, and on the cache timer.
function finishedNow(hook: WakeSession, jobs: string, running: readonly string[]): readonly FinishedJob[] {
	const key = running.join("\n");
	if (hook.finishedCache && hook.finishedCache.key === key && Date.now() < hook.finishedCache.until) {
		return hook.finishedCache.jobs;
	}
	const found = finishedJobs(jobs, keptSink(hook));
	hook.finishedCache = { key, until: Date.now() + CACHE_REFRESH_MS, jobs: found };
	return found;
}
async function updateStatus(
	hook: WakeSession,
	jobs: string,
	running: readonly string[],
	generation: number,
): Promise<void> {
	const finished = finishedNow(hook, jobs, running);
	const next = await jobDisplay(jobs, running, finished);
	if (!hook.active || generation !== hook.sessionGeneration) {
		return;
	}
	updateTabTail(hook, running, finished);
	if (!next) {
		clearStatus(hook);
		return;
	}
	hook.statusBody = next.status;
	herdrReport(hook, next.summary, next.title, next.activities);
	drawStatus(hook);
}
function notifyHerdr(
	hook: WakeSession,
	job: string,
	id: string,
	state: string,
	label: string,
	branch: string,
	slot: string,
): void {
	if (!claimMarker(job, "herdr", slot)) {
		return;
	}
	// An advisory is a note on a running job, not a state; its title reads as the seat notification's does. A done
	// job's title states its land as its toast does, read here once, as the notification goes once (A-012).
	const headline = state === "done" ? doneWords(statedLand(job)) : state === "advisory" ? "· advisory" : `is ${state}`;
	herdrCall(hook, [
		"notification",
		"show",
		`limen: ${label} ${headline}`,
		"--body",
		`job ${id} · branch ${branch}`,
		"--sound",
		state === "done" ? "done" : "request",
	]);
}
/**
 * Sends `message` after `announce`, its toast, as a custom message of type `limen-wake` (T-16, E-16); `false` sends
 * nothing, which releases the claim with no attempt. A sweep that sent a wake while the session read idle sends no
 * other: a send made while Pi emits agent_settled waits for that event and then starts a run of its own (E-20, A-089),
 * so two such sends would make two runs. The run's before_agent_start sweeps again, and the wakes held back go into
 * it as follow-ups; while busy, every wake is a follow-up.
 */
function injectWake(hook: WakeSession, message: string, announce: () => void = () => {}): false | Promise<void> {
	if (hook.injectedThisSweep) {
		return false;
	}
	announce();
	if (hook.session?.isIdle() === true) {
		hook.injectedThisSweep = true;
	}
	const wake: PiCustomMessage = { customType: WAKE_TYPE, content: message, display: true };
	return Promise.resolve(hook.pi.sendMessage(wake, WAKE_SEND));
}
/**
 * The callbacks of a delivery whose claim lies in `folder`, a job's or, for `owner` "project", a project's wake folder;
 * its side failures go to `deliveryFailures`. `message` gives the text that is sent, which a `message_start` is matched
 * with; a delivery becomes pending before its send, which builds a completion's text (A-128).
 */
function deliveryCallbacks(
	hook: WakeSession,
	folder: string,
	message: () => string,
	blocked: () => void,
	owner: PendingDelivery["owner"] = "job",
): DeliveryCallbacks {
	const failures = deliveryFailures(hook, owner, folder);
	return {
		failures,
		blocked,
		protected(claim) {
			const pending = hook.pendingDeliveries.get(claim);
			return Boolean(pending && (pending.entered || hook.session?.isIdle() !== true));
		},
		pending(claim, delivered) {
			hook.pendingDeliveries.set(claim, {
				claim,
				delivered,
				message,
				blocked,
				owner,
				sentAt: Date.now(),
				accepted: false,
				entered: false,
				answered: false,
				errored: false,
				settled: false,
			});
			bestEffortSync(failures, "a wake's heartbeat", () => refreshClaim(claim));
		},
		accepted(claim) {
			const pending = hook.pendingDeliveries.get(claim);
			if (pending) {
				pending.accepted = true;
			}
			confirmDeliveries(hook);
		},
		released(claim) {
			hook.pendingDeliveries.delete(claim);
			hook.activeDeliveries.delete(claim);
		},
	};
}
/** Notifies `text` in the session's chat; a chat that cannot take it turns the status line off and the wakes go on. */
function toast(hook: WakeSession, text: string): void {
	say(hook, hook.session?.ui, text, "info");
}
/**
 * Whether the finished job's completion may go out as this session's: the job still owes it (`completionOwed`, by
 * `leftFor`), so it is routable, not held for the subscription limit nor while its criteria run is pending (R-162
 * Decision 4), and no session of the coordinator heard it; and no claim but this session's is in flight (A-033).
 * Claims are read before delivered records: rename moves atomically between them, so one side is always visible.
 */
function completionEligible(hook: WakeSession, jobs: string, id: string): boolean {
	const job = join(jobs, id);
	return leftFor(hook, job) === "owed" && onlyClaimOf(job, hook.sessionId);
}
/** The text of a completion wake, and the land it states, read once for the wake and its toast. */
type CompletionText = { readonly message: string; readonly land: WakeLand | null };
/**
 * The completion wake of the finished job in `job`, as its records are now. The text reads the job's record again:
 * undefined for one damaged since the caller read it. A damaged progress file only leaves out whether the job produced
 * nothing.
 */
function completionText(job: string): CompletionText | undefined {
	let land: WakeLand | null = null;
	const message = completionWake(job, GUARDED_READS, (record) => {
		land = wakeLand(job, record);
		return land;
	});
	return message ? { message, land } : undefined;
}
function sendCompletion(hook: WakeSession, jobs: string, id: string, state: string): boolean {
	if (!hook.session || !hook.coordinator) {
		return false;
	}
	const job = join(jobs, id);
	const record = recordOf(job);
	const label = record?.label || id;
	const branch = record?.branch ?? "";
	const slot = hook.sessionId;
	if (familyDelivered(job, slot) || completionStopped(job)) {
		return false;
	}
	const blocked = () => toast(hook, `limen: ${label} wake was unconfirmed twice; automatic delivery stopped (${id})`);
	const eligible = () => {
		if (recoverClaims(job, deliveryFailures(hook, "job", job), (claim) => hook.pendingDeliveries.has(claim))) {
			blocked();
		}
		return completionEligible(hook, jobs, id);
	};
	let wake: CompletionText | undefined;
	// The text reads every record of the project, and a sent wake is owed until its turn settles, so it is built here, for
	// the one sweep that sends it (A-128). `false`, for a wake the sweep holds back and for a text that fails or is empty,
	// releases the claim with no attempt spent.
	const send = () => {
		wake = hook.injectedThisSweep ? undefined : undamaged(job, () => completionText(job));
		if (wake === undefined) {
			return false;
		}
		const { message, land } = wake;
		// Toast every sent wake — steers alone are easy to miss on a busy coordinator, and workers' steer inbox is not
		// this session.
		return injectWake(hook, message, () => toast(hook, completionToast(state, label, id, record?.question?.id, land)));
	};
	const callbacks = deliveryCallbacks(hook, job, () => wake?.message ?? "", blocked);
	const routed = claimDelivery(job, slot, eligible, send, callbacks);
	if (routed) {
		notifyHerdr(hook, job, id, state, label, branch, slot);
	}
	return routed;
}
/**
 * The owed wakes of the finished jobs `ids`, oldest first, as one summary message (A-033, R-132 Decision 1): each
 * job's completion is claimed as this session's, as its own wake would be, so the summary's settle records each one
 * delivered, and a job a summary claimed sends no wake of its own meanwhile.
 */
function sendSummary(hook: WakeSession, jobs: string, ids: readonly string[]): void {
	const entries: SummaryEntry[] = ids.flatMap((id) => {
		const state = stateOf(jobs, id);
		return isTerminal(state) ? [{ job: join(jobs, id), id, state }] : [];
	});
	if (!hook.session || !hook.coordinator || entries.length === 0) {
		return;
	}
	const message = summaryWake(entries);
	const blocked = () => toast(hook, `limen: the summary wake of ${entries.length} jobs was unconfirmed twice`);
	let sent: false | Promise<void> | undefined;
	const send = () => {
		sent ??= injectWake(hook, message, () =>
			toast(hook, `limen: ${entries.length} jobs finished; one summary wake lists them`),
		);
		return sent;
	};
	for (const { job, id } of entries) {
		const eligible = () => {
			if (recoverClaims(job, deliveryFailures(hook, "job", job), (claim) => hook.pendingDeliveries.has(claim))) {
				blocked();
			}
			return completionEligible(hook, jobs, id);
		};
		// One summary is one wake, so its jobs make no Herdr notification each (`notifyHerdr` takes this mark).
		const callbacks = deliveryCallbacks(hook, job, () => message, blocked);
		undamaged(job, () => {
			if (claimDelivery(job, hook.sessionId, eligible, send, callbacks)) {
				claimMarker(job, "herdr", hook.sessionId);
			}
		});
	}
}
function sendAdvisory(hook: WakeSession, jobs: string, id: string): boolean {
	if (!hook.session || !hook.coordinator) {
		return false;
	}
	const job = join(jobs, id);
	const record = recordOf(job);
	const advisory = record?.advisory;
	if (!advisory) {
		return false;
	}
	// One wake per source (the D-092 note): a coordinator that heard the queue's diagnosis still hears the wrapper's
	// stall note; the receipts and the attempts count per source too, in every session of the coordinator.
	const source = advisorySource(advisory);
	const label = record.label || id;
	const branch = record.branch ?? "";
	const slot = advisorySlot(source, hook.sessionId);
	if (familyDelivered(job, slot)) {
		return false;
	}
	const blocked = () =>
		toast(hook, `limen: ${label} advisory wake was unconfirmed twice; automatic delivery stopped (${id})`);
	const eligible = () => {
		if (recoverClaims(job, deliveryFailures(hook, "job", job), (claim) => hook.pendingDeliveries.has(claim))) {
			blocked();
		}
		const now = recordOf(job);
		// A note of another source since the read is not this wake's: its own claim follows.
		const same = now?.advisory && advisorySource(now.advisory) === source;
		return now?.state === "running" && routable(job) && Boolean(same) && !now.owedWake && onlyClaimOf(job, slot);
	};
	const message = advisoryWake(job, record);
	const routed = claimDelivery(
		job,
		slot,
		eligible,
		() => injectWake(hook, message, () => toast(hook, `limen: ${label} · advisory (${id})`)),
		deliveryCallbacks(hook, job, () => message, blocked),
	);
	if (routed) {
		notifyHerdr(hook, job, id, "advisory", label, branch, slot);
	}
	return routed;
}
// A job that waited in the start queue tells the coordinator once that it started; the slot is its own receipt family.
// Its text comes from the record, never from the job folder's start-notice, which the job can write (R-051 Decision 7).
function sendStart(hook: WakeSession, jobs: string, id: string, record: JobRecord): boolean {
	const job = join(jobs, id);
	const slot = `_start.${hook.sessionId}`;
	const message = startNotice(job, record);
	if (!hook.session || !hook.coordinator || !message || hook.startedEarlier.has(id) || familyDelivered(job, slot)) {
		return false;
	}
	const label = record.label || id;
	const blocked = () => toast(hook, `limen: ${label} start notice was unconfirmed twice; delivery stopped (${id})`);
	const eligible = () => {
		if (recoverClaims(job, deliveryFailures(hook, "job", job), (claim) => hook.pendingDeliveries.has(claim))) {
			blocked();
		}
		const now = recordOf(job);
		return now?.state === "running" && now.queued === null && !now.owedWake && onlyClaimOf(job, slot);
	};
	return claimDelivery(
		job,
		slot,
		eligible,
		() => injectWake(hook, message),
		deliveryCallbacks(hook, job, () => message, blocked),
	);
}
/**
 * What the coordinator hears of the running job `id`: its start once it left the start queue, its start notice, and
 * its advisory. A job in the start queue has not started: the toast waits for its handshake and for it to leave the
 * queue. A wake of the job owed after the subscription limit waits until the seat sweep releases it (A-016 (2)).
 */
function observeRunning(hook: WakeSession, jobs: string, id: string, record: JobRecord): void {
	const job = join(jobs, id);
	const waiting = !record.identity?.pid || record.queued !== null;
	if (!hook.muted && !waiting && claimMarker(job, "started", hook.sessionId)) {
		toast(hook, `limen: ${record.label || id} started (${id})`);
	}
	if (hook.muted || record.owedWake) {
		return;
	}
	if (!waiting && heldInQueue(job)) {
		sendStart(hook, jobs, id, record);
	}
	if (record.advisory) {
		sendAdvisory(hook, jobs, id);
	}
}
/** What the coordinator hears of the job `id` now: its start, a start notice, an advisory, or its end (A-033). */
function observe(hook: WakeSession, jobs: string, id: string): void {
	const job = join(jobs, id);
	const record = recordOf(job);
	// A group member reports through its group; a migrated record is history only (D-057 (4)).
	if (!record || record.group || record.migrated) {
		return;
	}
	if (!hook.session || !hook.coordinator || !routable(job) || !isObservable(record.state)) {
		return;
	}
	if (record.state === "running") {
		observeRunning(hook, jobs, id, record);
		return;
	}
	// A wake of the job owed after the subscription limit waits until the seat sweep releases it (A-016 (2)), and one
	// whose criteria run is pending until the run ends (R-162 Decision 4), its Herdr notification too.
	if (hook.muted || leftFor(hook, job) !== "owed") {
		return;
	}
	if (!familyDelivered(job, hook.sessionId)) {
		notifyHerdr(hook, job, id, record.state, record.label || id, record.branch ?? "", hook.sessionId);
	}
	sendCompletion(hook, jobs, id, record.state);
}
/**
 * A wake that a turn ended on the subscription limit could not take (A-016 (2), D-097 (5) (h)), a completion, an
 * advisory or a start notice: owed on the record of the job whose folder holds its claim, with the reset the turn
 * named, then its claim released with no attempt spent, so the job's wakes wait for the seat sweep, which releases
 * them after the reset. A record that cannot take it spends the attempt as before, with the reason in the job's log
 * (T-01). No one awaits this write, so it ends in `bestEffort` (R-234 Decision 3 (2)).
 */
function oweWake(hook: WakeSession, pending: PendingDelivery, limit: LimitEnd): void {
	const owed = { since: new Date(limit.at).toISOString(), resetAt: limit.resetAt };
	const unowed: SyncSideFailureSink = {
		add: ({ error }) =>
			countUnconfirmed(hook, pending, `wake turn ended on the subscription limit; owing it failed: ${reasonOf(error)}`),
	};
	void bestEffort(unowed, "an owed wake", async () => {
		await writeOwedWake(claimedJob(pending.claim), (earlier) => earlier ?? owed);
		releaseOwedClaim(pending.claim);
	});
}
/**
 * Counts the wake of `pending` unconfirmed for `reason` (`recordUnconfirmed`), and says so when that stops its
 * retries; a count that fails is the wake's side failure.
 */
function countUnconfirmed(hook: WakeSession, pending: PendingDelivery, reason?: string): void {
	const failures = deliveryFailures(hook, pending.owner, claimedJob(pending.claim));
	if (bestEffortSync(failures, "a wake's attempt", () => recordUnconfirmed(pending.claim, failures, reason)) === true) {
		pending.blocked();
	}
}
/**
 * A project's wake that a turn ended on the subscription limit could not take (R-134 Change 4): a project keeps no
 * record, so its claim is released with no attempt spent and no record written, and this session sends no project's
 * wake again until the time the sweep would release a job's wake owed on the same limit (`owedWakeDue`), so a wake
 * does not start a turn after each limit end; a new session sends it at its start.
 */
function holdProjectWakes(hook: WakeSession, pending: PendingDelivery, limit: LimitEnd): void {
	hook.projectWakesHeldUntil = owedWakeDue({ since: new Date(limit.at).toISOString(), resetAt: limit.resetAt });
	releaseOwedClaim(pending.claim);
}
function confirmDeliveries(hook: WakeSession): void {
	for (const pending of hook.pendingDeliveries.values()) {
		if (!pending.accepted || !pending.settled) {
			continue;
		}
		if (!pending.errored && pending.entered && pending.answered) {
			const failures = deliveryFailures(hook, pending.owner, claimedJob(pending.claim));
			bestEffortSync(failures, "a wake's receipt", () => confirmClaim(pending.claim, pending.delivered));
		} else if (hook.limitEnd && pending.owner === "project") {
			holdProjectWakes(hook, pending, hook.limitEnd);
		} else if (hook.limitEnd) {
			oweWake(hook, pending, hook.limitEnd);
		} else {
			countUnconfirmed(hook, pending);
		}
		hook.pendingDeliveries.delete(pending.claim);
	}
}
/**
 * A wake Pi dropped, as one held behind an action that throws, enters no run, so no settle counts it (A-089, E-20).
 * Once the session reads idle and no run has started or settled for a claim's stale age, a wake sent that long ago
 * that has not entered is counted unconfirmed here, and blocked at its second count as a settle's count is, instead of
 * waiting unseen (T-01).
 */
function countLostWakes(hook: WakeSession): void {
	const now = Date.now();
	if (hook.session?.isIdle() !== true || now - hook.runSeenAt < CLAIM_STALE_MS) {
		return;
	}
	for (const pending of hook.pendingDeliveries.values()) {
		if (!pending.accepted || pending.entered || now - pending.sentAt < CLAIM_STALE_MS) {
			continue;
		}
		countUnconfirmed(hook, pending, LOST_WAKE);
		hook.pendingDeliveries.delete(pending.claim);
	}
}
/**
 * Writes the heartbeat of each claim this session holds, once in `BEAT_MS`; one that cannot be written is its wake's
 * side failure.
 */
function refreshPendingClaims(hook: WakeSession): void {
	if (Date.now() - hook.lastBeatAt < BEAT_MS) {
		return;
	}
	hook.lastBeatAt = Date.now();
	for (const pending of hook.pendingDeliveries.values()) {
		const failures = deliveryFailures(hook, pending.owner, claimedJob(pending.claim));
		bestEffortSync(failures, "a wake's heartbeat", () => refreshClaim(pending.claim));
	}
}
/**
 * Stamps the project's `.limen/last-sweep`, which reads an absent or stale stamp as no listener (F043), so a stamp
 * that cannot be written claims no liveness, and its failure is the process's side failure.
 */
function stampSweep(hook: WakeSession): void {
	const limenDir = hook.limenDir;
	if (!limenDir || Date.now() - hook.lastSweepAt < CLAIM_STALE_MS) {
		return;
	}
	hook.lastSweepAt = Date.now();
	const stamp = `${new Date(hook.lastSweepAt).toISOString()}\n${hook.sessionId}\n`;
	bestEffortSync(keptSink(hook), "the sweep's stamp", () => atomicWriteSync(join(limenDir, "last-sweep"), stamp));
}
function sweep(hook: WakeSession): void {
	if (!hook.active || !hook.session || !hook.jobsDir || hook.projectRoot === undefined) {
		return;
	}
	if (hook.sweeping) {
		hook.sweepAgain = true;
		return;
	}
	hook.sweeping = true;
	hook.sweepRun = runSweep(hook, hook.jobsDir, hook.projectRoot, hook.session.ui);
}
/**
 * Runs one sweep of the jobs `jobs` of the project at `root`, then the next one asked for meanwhile. Only the shutdown
 * awaits a sweep, the one in flight (`hookSettled`), so a sweep that reads as the session ends writes what it met before
 * the shutdown settles, and none writes after it (A-118). A failure of it ends in `bestEffort` with the process's sink,
 * the chat `ui` and the refusal file, and so do the failures its steps kept (`keepFailures`): each is named and the
 * next sweep runs, and none reaches Pi (R-234 Decision 3 (2)).
 */
async function runSweep(
	hook: WakeSession,
	jobs: string,
	root: string,
	ui: Pick<PiContext["ui"], "notify">,
): Promise<void> {
	const generation = hook.sessionGeneration;
	const failed = processFailures(hook, root, ui, SWEEP_EVENT);
	try {
		await bestEffort(failed, "the sweep", () => finishSweep(hook, jobs, root, ui));
		await keepFailures(hook, root, ui, SWEEP_EVENT);
	} finally {
		hook.sweeping = false;
		if (hook.active && (generation !== hook.sessionGeneration || hook.sweepAgain)) {
			hook.sweepAgain = false;
			sweep(hook);
		}
	}
}
/** The first tick of a session observes each running job with an advisory, so a note set before it is heard. */
function observeAdvisories(hook: WakeSession, jobs: string, running: readonly string[]): void {
	for (const id of running) {
		// A job's damage is named and the others go on (N8), as in `observeEach`.
		undamaged(join(jobs, id), () => {
			if (recordOf(join(jobs, id))?.advisory) {
				observe(hook, jobs, id);
			}
		});
	}
}
/**
 * Observes each job a tick found, and settles each one with nothing left to deliver in this session. The owed wakes
 * go first, oldest first (A-033); at the coordinator's start more than three of them go as one summary (R-132
 * Decision 1), unless the session is muted, whose first sweep after `/limen on` sends it.
 */
function observeEach(hook: WakeSession, jobs: string, ids: readonly string[]): void {
	const owed: Array<{ readonly id: string; readonly at: number }> = [];
	const running: string[] = [];
	for (const id of ids) {
		const job = join(jobs, id);
		undamaged(job, () => {
			if (hook.coordinator && stateOf(jobs, id) === "running" && !routable(job)) {
				enrollLegacyRunning(job);
			}
		});
		const left = leftFor(hook, job);
		if (left === "nothing") {
			hook.settled.add(id);
		} else if (left === "owed") {
			owed.push({ id, at: Date.parse(recordOf(job)?.finishedAt ?? "") || 0 });
		} else {
			running.push(id);
		}
	}
	const oldestFirst = owed.toSorted((a, b) => a.at - b.at || a.id.localeCompare(b.id)).map(({ id }) => id);
	if (hook.startOfDeliveries && !hook.muted) {
		hook.startOfDeliveries = false;
		// A job another session's claim holds is left to that claim, which delivers it (R-132 Decision 10, F2).
		const free = oldestFirst.filter(
			(id) => undamaged(join(jobs, id), () => onlyClaimOf(join(jobs, id), hook.sessionId)) === true,
		);
		if (free.length > SUMMARY_ABOVE) {
			sendSummary(hook, jobs, free);
		}
	}
	for (const id of [...oldestFirst, ...running]) {
		// Any failure of one job, a receipt folder that does not read among them, is its damage, named once; the other
		// jobs go on (F4, N8).
		undamaged(join(jobs, id), () => observe(hook, jobs, id));
		// Observing can claim or deliver, so the verdict is read again.
		if (leftFor(hook, join(jobs, id)) === "nothing") {
			hook.settled.add(id);
		}
	}
}
/**
 * Names the trouble `line` of the project's wake at `key` once in this session: in its folder's log, which is taken
 * only as a regular file with one name (R-052 Decision 8), else the chat, which also names a log it could not write.
 */
function nameProjectWake(hook: WakeSession, key: string, line: string, folder?: string): void {
	if (hook.namedProjectWakes.has(key)) {
		return;
	}
	hook.namedProjectWakes.add(key);
	if (folder === undefined) {
		say(hook, hook.session?.ui, `limen: ${line}`, "warning");
		return;
	}
	// A log that cannot be written is the process's failure, named in the chat and the refusal file with the line.
	const unlogged: SyncSideFailureSink = {
		add: ({ error }) => {
			hook.kept.push({ field: "project wakes", message: `${line}; its log could not be written: ${reasonOf(error)}` });
		},
	};
	bestEffortSync(unlogged, "a project's wake log", () => appendWakeLog(folder, line));
}
/**
 * Sends the project's wake `wake` of the project at `root` as this session's (R-134 Change 4), as a job's completion
 * goes: once in all the coordinator's sessions, by the receipts of its folder (R-132), with its header computed from
 * git now, from the check's record (R-122) or from the escalation's question file (R-178), and none while the session
 * is muted or holds the project's wakes after a limit end. A wake whose branch git no longer holds, or whose check
 * record or question file does not read, is not sent and is named once in its folder's log with its kind's reason.
 */
function sendProjectWake(hook: WakeSession, root: string, wake: ProjectWake): boolean {
	const { folder } = wake;
	const slot = hook.sessionId;
	if (!hook.session || !hook.coordinator || hook.muted || Date.now() < hook.projectWakesHeldUntil) {
		return false;
	}
	if (familyDelivered(folder, slot) || completionStopped(folder)) {
		hook.settledProjectWakes.add(folder);
		return false;
	}
	if (hook.pendingDeliveries.has(join(folder, "notify", "claims", slot))) {
		return false;
	}
	const message = projectWakeHeader(root, wake);
	const short = wake.key.slice(0, 12);
	if (message === undefined) {
		hook.settledProjectWakes.add(folder);
		const line = `the ${wake.kind} wake of ${short} is not delivered: ${projectWakeGone(wake.kind)}`;
		nameProjectWake(hook, folder, line, folder);
		return false;
	}
	const blocked = () => toast(hook, `limen: the ${wake.kind} wake of ${short} was unconfirmed twice; delivery stopped`);
	const eligible = () => {
		if (recoverClaims(folder, keptSink(hook), (claim) => hook.pendingDeliveries.has(claim))) {
			blocked();
		}
		return onlyClaimOf(folder, slot);
	};
	const send = () => injectWake(hook, message, () => toast(hook, `limen: the ${wake.kind} wake of ${short}`));
	return claimDelivery(
		folder,
		slot,
		eligible,
		send,
		deliveryCallbacks(hook, folder, () => message, blocked, "project"),
	);
}
/**
 * After a sweep's job wakes, the project's own wakes that no session of the coordinator heard (R-134 Change 4), each
 * read as a folder and a regular file only; a folder of them that is no folder, and an entry that is no wake, are
 * named once in the chat, and a wake folder whose receipts do not read is named once too.
 */
function observeProjectWakes(hook: WakeSession, root: string): void {
	// Any failure of the project's wakes, a folder of them that does not read among them, is named once, and the jobs'
	// wakes go on (T-01).
	const unread: SyncSideFailureSink = {
		add: ({ error }) => {
			const reason = reasonOf(error);
			nameProjectWake(hook, reason, `the project's wakes do not read: ${reason}`);
		},
	};
	const found = bestEffortSync(unread, "the project's wakes", () => projectWakes(root));
	if (found === undefined) {
		return;
	}
	for (const line of found.damaged) {
		nameProjectWake(hook, line, `no project's wake: ${line}`);
	}
	for (const wake of found.wakes.filter(({ folder }) => !hook.settledProjectWakes.has(folder))) {
		// A wake that fails is named once and left for good; the wakes after it go on.
		const failed: SyncSideFailureSink = {
			add: ({ error }) => {
				hook.settledProjectWakes.add(wake.folder);
				const line = `the ${wake.kind} wake in ${wake.folder} does not read: ${reasonOf(error)}`;
				nameProjectWake(hook, wake.folder, line);
			},
		};
		bestEffortSync(failed, "a project's wake", () => sendProjectWake(hook, root, wake));
	}
}
/**
 * Starts the coordinator's deliveries once R-131's function holds for this session (A-033): every running job of the
 * project is attached, one that left the start queue before this session began with its start as old news here, and
 * every job is read again.
 */
function startDeliveries(hook: WakeSession, jobs: string): void {
	for (const jobId of jobFoldersSync(jobs)) {
		const job = join(jobs, jobId);
		// One job's failure is its damage, named once; the others are attached (N8).
		undamaged(job, () => attachRunning(hook, job, jobId));
	}
	hook.coordinator = true;
	hook.startOfDeliveries = true;
	reopenAll(hook);
	sweep(hook);
}
/**
 * Attaches the job `jobId` in `job` to the coordinator's start of deliveries when it runs: a job an older Limen made
 * becomes routable, and one that left the start queue before this session began has its start as old news here.
 */
function attachRunning(hook: WakeSession, job: string, jobId: string): void {
	const record = recordOf(job);
	if (record?.state !== "running") {
		return;
	}
	if (!routable(job)) {
		enrollLegacyRunning(job);
	}
	if (record.identity?.pid && record.queued === null) {
		claimMarker(job, "started", hook.sessionId);
		hook.startedEarlier.add(jobId);
	}
}
/**
 * One sweep of the jobs `jobs` of the project at `root`: it delivers what each job and the project owe this session,
 * one job's failure as that job's damage (`undamaged`), then shows the status line and names each damage found, in
 * the chat `ui` and the process's refusal file, each through `bestEffort`, so neither stops the sweep (N8). Any other
 * failure ends the sweep and goes to its caller (`runSweep`).
 */
async function finishSweep(
	hook: WakeSession,
	jobs: string,
	root: string,
	ui: Pick<PiContext["ui"], "notify">,
): Promise<void> {
	const generation = hook.sessionGeneration;
	hook.injectedThisSweep = false;
	refreshPendingClaims(hook);
	stampSweep(hook);
	// Watch events invalidate individual records; a rolling refresh recovers missed events and manual wake repair.
	if (Date.now() >= hook.cacheExpiresAt) {
		hook.listing = undefined;
		hook.cacheExpiresAt = Date.now() + CACHE_REFRESH_MS;
	}
	refreshSettled(hook, jobs);
	const { observe: ids, running } = collectSweep(jobs, jobIds(hook, jobs), hook.settled);
	if (hook.initialSweep) {
		hook.initialSweep = false;
		observeAdvisories(hook, jobs, running);
	}
	// The tick reaps nothing: only the seat sweep finalizes a dead job (T-04, R-032), from outside every job's scope.
	// It still delivers only once the code that started it has run to its end, as it did while it awaited the reap
	// here: a handler that starts a tick, such as `/limen on` with its notice, finishes before a wake goes out.
	await Promise.resolve();
	if (!hook.active || generation !== hook.sessionGeneration) {
		return;
	}
	// Counted here, at the time the sends below read, so a wake counted now is sent again by this sweep.
	countLostWakes(hook);
	observeEach(hook, jobs, ids);
	observeProjectWakes(hook, root);
	const failed = processFailures(hook, root, ui, SWEEP_EVENT);
	const shown = running.filter((id) => stateOf(jobs, id) === "running");
	await bestEffort(failed, "the status line", () => updateStatus(hook, jobs, shown, generation));
	await bestEffort(failed, "the notice of damaged files", () => nameDamage(hook, root, ui));
}
/** Names each job folder with a damaged file found since the last notice, once, in the chat and the refusal file. */
async function nameDamage(hook: WakeSession, root: string, ui: Pick<PiContext["ui"], "notify">): Promise<void> {
	for (const message of damagedFiles(hook.reportedDamage)) {
		await keepFailure(hook, root, ui, { event: SWEEP_EVENT, field: "jobs", message });
	}
}
function scheduleSweep(hook: WakeSession): void {
	if (!hook.active || hook.changeTimer) {
		return;
	}
	// Events inside the second after the last event sweep fold into one trailing sweep; the timer still sweeps meanwhile.
	hook.changeTimer = setTimeout(
		() => {
			hook.changeTimer = undefined;
			hook.eventSweepAt = Date.now();
			sweep(hook);
		},
		Math.max(50, hook.eventSweepAt + EVENT_SWEEP_MS - Date.now()),
	);
	hook.changeTimer.unref();
}
function jobsChanged(hook: WakeSession, filename: string | null): void {
	if (progressFilename(filename)) {
		return;
	}
	const path = filename?.replaceAll("\\", "/") ?? "";
	const id = path.split("/")[0];
	if (!filename) {
		reopenAll(hook);
	} else if (id) {
		reopen(hook, id);
	}
	if (!(id && path.includes("/") && hook.listing?.known.has(id))) {
		hook.listing = undefined;
	}
	// Claims do not schedule sweeps, but deleting a delivered slot must reopen a cached job on the next timer tick.
	if (notifyBookkeeping(filename)) {
		return;
	}
	scheduleSweep(hook);
}
/**
 * The project of `context`, or undefined outside one. A project an older Limen recorded is migrated first (D-057
 * (6)): the hook does nothing there and says so once.
 */
function projectToWake(hook: WakeSession, context: Pick<PiContext, "cwd" | "ui">): string | undefined {
	const root = coordinatorProject(context.cwd);
	const unmigrated = root && notMigratedReason(join(root, ".limen", "jobs"));
	if (unmigrated) {
		stopTimers(hook);
		context.ui.notify(unmigrated, "warning");
		return undefined;
	}
	return root;
}

function collectSweep(
	jobs: string,
	ids: readonly string[],
	settled: ReadonlySet<string>,
): { readonly observe: string[]; readonly running: string[] } {
	const observe: string[] = [];
	const running: string[] = [];
	for (const id of ids) {
		if (settled.has(id)) {
			continue;
		}
		observe.push(id);
		if (stateOf(jobs, id) === "running") {
			running.push(id);
		}
	}
	return { observe, running };
}
/** Whether a watch event names a job's progress file, which changes per stream event and is no news (D-057 (7.1)). */
export function progressFilename(filename: string | null): boolean {
	if (!filename) {
		return false;
	}
	// atomicWrite renames a temp sibling into place; the temp name is the same progress write.
	const parts = filename.replaceAll("\\", "/").replace(TEMPORARY_NAME, "").split("/");
	return parts.length === 2 && isProgressName(parts[1] ?? "");
}
/**
 * Why the hook does nothing in this project: a job folder of an older Limen (D-057 (6)), whose refusal NOT_MIGRATED the
 * check gives as a value; undefined when it can run. Any other failure of the listing is the session start's own, which
 * goes to Pi (T-01, R-234 Decision 5).
 */
function notMigratedReason(jobs: string): string | undefined {
	const refusal = migrationRefusalSync(jobs);
	return refusal === undefined ? undefined : notMigratedNotice(refusal);
}
/**
 * The note of a project an older Limen recorded. It names the refusal's `next` only when there is one, since `next`
 * may be null (D-045 (2)) and the note must never ask to run "null".
 */
export function notMigratedNotice(error: LimenError): string {
	const first = error.next === null ? "" : `${error.next}, then `;
	return `limen: wakes are off in this project: ${error.message}; run ${first}limen migrate, then reload this coordinator session (/reload): the hook checks only at session start`;
}
/**
 * Each job folder whose files the hook found damaged in this session, with the error, so that it reports each one once
 * (T-01): a damaged record or progress file, and any other failure of the job's files, such as EACCES on its result
 * (N8). A session start clears it with the session's reported set, so a file repaired since is not named again, and
 * one still damaged is named once more.
 */
const damaged = new Map<string, string>();
/** The sink of the job folder `job`'s damage: it keeps the failure's message for `damagedFiles`. */
function damageOf(job: string): SyncSideFailureSink {
	return {
		add: ({ error }) => {
			damaged.set(job, reasonOf(error));
		},
	};
}
/**
 * What `read` gives for the job folder `job`; when it fails, for any reason, undefined, so one job's damage does not
 * stop the wakes and the status line of every other job, and `damagedFiles` names it (N8, R-234 Decision 3).
 */
function undamaged<T>(job: string, read: () => T): T | undefined {
	return bestEffortSync(damageOf(job), "job files", read);
}
/** The job's record; a damaged one counts as none here (`undamaged`). */
function recordOf(job: string): JobRecord | undefined {
	return undamaged(job, () => readRecordSync(job));
}
/** The job's progress; a damaged one counts as none here (`undamaged`). */
function progressOf(job: string): Progress | undefined {
	return undamaged(job, () => readProgressSync(job));
}
/** How a wake's text reads a job folder here: through the damage guard, so a damaged file reads as none (T-01). */
const GUARDED_READS: WakeReads = { record: recordOf, progress: progressOf };
/**
 * The land the finished job in `job` states (`wakeLand`), from its record through the damage guard: none for a record
 * that reads as none here. A record of another job that does not read blocks the land it states, never the hook.
 */
function statedLand(job: string): WakeLand | null {
	const record = recordOf(job);
	return record === undefined ? null : wakeLand(job, record);
}
/** The job folders with a damaged file found since the last call and not in `reported`, each reported once. */
function damagedFiles(reported: Set<string>): string[] {
	const fresh = [...damaged].filter(([job]) => !reported.has(job));
	for (const [job] of fresh) {
		reported.add(job);
	}
	return fresh.map(([job, message]) => `a file of job ${basename(job)} is damaged: ${message}`);
}
/**
 * The job line: each running job with its activity, then each finished job with its state, until it lands or closes.
 */
async function jobDisplay(
	jobs: string,
	runningIds: readonly string[],
	finished: readonly FinishedJob[],
): Promise<
	| {
			readonly status: string;
			readonly title: string;
			readonly summary: string;
			readonly activities: readonly JobActivity[];
	  }
	| undefined
> {
	const running = await Promise.all(
		runningIds.map(async (id) => {
			const record = recordOf(join(jobs, id));
			const name = shortLabel(record?.label || id, recordTicket(record));
			const activity = await activityOf(jobs, id);
			const tool = progressOf(join(jobs, id))?.lastTool ?? "";
			return { name, activity, status: `${name} ${activity === "tool" && tool ? `${activity}:${tool}` : activity}` };
		}),
	);
	if (running.length === 0 && finished.length === 0) {
		return undefined;
	}
	// The line and the title stay short however many jobs there are: each names a few and counts the rest (T-10).
	const named = limitValue("tab-jobs");
	const summary = [
		running.map(({ status }) => status),
		finished.map(({ label, ticket, state }) => `${shortLabel(label, ticket)} ${state}`),
	]
		.filter((names) => names.length > 0)
		.map((names) => `${names.slice(0, named).join(" ")}${names.length > named ? ` +${names.length - named}` : ""}`)
		.join(" · ");
	const title =
		running.length === 0
			? `Limen · ${finished.length} finished`
			: running.length === 1
				? `Limen · ${running[0]?.name ?? ""}`
				: `Limen · ${running.length} jobs · ${running
						.slice(0, named)
						.map(({ name }) => name)
						.join(" ")}`;
	return {
		status: `limen ${running.length} · ${summary}`,
		title,
		summary,
		activities: running.map(({ activity }) => activity),
	};
}
/**
 * Whether the project's coordinator answers for the job's end: a terminal record of no group member and no migrated
 * history (D-057 (4)). Every job of the project is its coordinator's, whichever session or shell spawned it (A-033).
 */
function answersFor(record: JobRecord | undefined): record is JobRecord {
	return Boolean(record && isTerminal(record.state) && !record.group && !record.migrated);
}
/**
 * Finished jobs the project's coordinator still answers for: terminal, not landed, and not closed. Git's answer of
 * which branches landed is a side channel: when it fails, its failure goes to `failures` and the jobs stay visible
 * rather than silently dropped.
 */
function finishedJobs(jobs: string, failures: SyncSideFailureSink): FinishedJob[] {
	const root = dirname(dirname(jobs));
	// The seat sweep's daily close of leftover Herdr tabs and this line share one rule: a job leaves once every feature it
	// names is done, dropped or archived (`closedJobFeatures`).
	const closed = closedFeatures(root);
	const candidates: Array<
		FinishedJob & { readonly branch: string; readonly repo: string; readonly landable: boolean }
	> = [];
	for (const id of jobFoldersSync(jobs)) {
		const job = join(jobs, id);
		const record = recordOf(job);
		if (!answersFor(record)) {
			continue;
		}
		const label = record.label || id;
		if (closedJobFeatures(label, id, closed).length > 0) {
			continue;
		}
		candidates.push({
			id,
			label,
			ticket: recordTicket(record),
			state: record.state,
			finishedAt: Date.parse(record.finishedAt ?? "") || 0,
			branch: record.branch ?? "",
			repo: record.repo ?? "",
			landable: (record.commits?.length ?? 0) > 0,
		});
	}
	// Only a job with commits can land. Without commits it stays until its feature closes, or until the seat sweep's daily
	// retire moves its record, which only an `abandoned` marker lets it do for such a job (A-002).
	const landed = new Set<string>();
	for (const [repo, group] of Map.groupBy(
		candidates.filter(({ landable, branch }) => landable && branch),
		({ repo }) => repo,
	)) {
		const unlanded = bestEffortSync(failures, "git's landed branches", () =>
			unlandedBranches(
				repo ? join(root, repo) : root,
				group.map(({ branch }) => branch),
			),
		);
		// Git state unknown: the job stays visible rather than silently dropped.
		const branches = unlanded ?? new Set(group.map(({ branch }) => branch));
		for (const job of group) {
			if (!branches.has(job.branch)) {
				landed.add(job.id);
			}
		}
	}
	return candidates.filter(({ id }) => !landed.has(id));
}
async function activityOf(jobs: string, id: string): Promise<JobActivity> {
	const record = recordOf(join(jobs, id));
	const activity = progressOf(join(jobs, id))?.activity;
	return deriveActivity({
		starting: !record || record.state === "starting",
		owner: await ownerState(record?.identity ?? null),
		queued: (record?.queued ?? null) !== null,
		...(activity ? { activity } : {}),
	});
}
function notifyBookkeeping(filename: string | null): boolean {
	if (!filename) {
		return false;
	}
	return /(?:^|\/)notify\/(claims|delivered|unconfirmed|seat)(?:\/|$)/.test(filename.replaceAll("\\", "/"));
}
/**
 * The role, a custom message's type, the text (a string content as it is, else the text parts, one per line), the stop
 * reason and the provider's error text of an event's message; a wake is a custom message whose string content is the
 * wake's text (R-051 Decision 4), and the error text tells a turn that ended on the subscription limit (D-097 (5) (h)).
 */
function eventMessage(event: PiMessageEvent): {
	readonly role: string;
	readonly customType?: string;
	readonly content: string;
	readonly stopReason?: string;
	readonly errorMessage?: string;
} {
	const { message } = event;
	const textContent =
		typeof message.content === "string"
			? message.content
			: (message.content ?? [])
					.flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
					.join("\n");
	const { customType, stopReason, errorMessage } = message;
	return {
		role: message.role,
		...(customType ? { customType } : {}),
		content: textContent,
		...(stopReason ? { stopReason } : {}),
		...(errorMessage ? { errorMessage } : {}),
	};
}
function herdrTarget(): HerdrPane | undefined {
	const binary = herdrBinary();
	const pane = process.env.HERDR_PANE_ID;
	if (!binary || process.env.HERDR_ENV !== "1" || !pane) {
		return undefined;
	}
	return { binary, pane };
}
// The display agent names the coordinator's pane, so it describes the coordinator: an idle coordinator waits on its
// jobs; a working coordinator only counts them.
function herdrDisplayAgent(activities: readonly JobActivity[], coordinatorIdle: boolean): string {
	if (!activities.length) {
		return "Limen coordinator";
	}
	const dead = activities.filter((activity) => activity === "dead").length;
	if (dead > 0) {
		return `⚠ Limen · ${dead} of ${activities.length} needs attention`;
	}
	const jobs = `${activities.length} ${activities.length === 1 ? "job" : "jobs"}`;
	return coordinatorIdle ? `Limen · waiting on ${jobs}` : `Limen · ${jobs}`;
}
/** The number of the ticket `record` names (R-063); none for no record, or one that names no ticket. */
function recordTicket(record: JobRecord | undefined): string | undefined {
	return record?.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
}
/**
 * A job's name in the status line and the tab title: its label with `ticket`, the number of the ticket its record
 * names, moved to the end, and no other number of the label (T-24, R-189). A label Limen builds ends with its number
 * already, so it passes unchanged (R-067), whatever ticket its title names, and an older record's `F123-slug words`
 * label reads in the same order; a job whose record names no ticket shows its label as it is, since a label's text is
 * no source of a ticket.
 */
function shortLabel(label: string, ticket: string | undefined): string {
	const name = label.trim();
	if (ticket === undefined || new RegExp(`\\b${ticket}$`, "i").test(name)) {
		return name;
	}
	const legacy = new RegExp(`^${ticket}(?:-([^\\s]+))?(?:\\s+(.+))?$`, "i").exec(name);
	const own = new RegExp(`\\b${ticket}\\b`, "i");
	const words = (legacy ? legacy[2] || legacy[1]?.replaceAll("-", " ") || "" : name.replace(own, ""))
		.replace(/^[\s·-]+|[\s·-]+$/g, "")
		.replace(/\s+/g, " ");
	return words ? `${words} · ${ticket}` : ticket;
}
function stateOf(jobs: string, id: string): string {
	return recordOf(join(jobs, id))?.state ?? "";
}
function isObservable(state: string): boolean {
	return state === "running" || isTerminal(state);
}
