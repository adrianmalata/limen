import {
	appendFileSync,
	existsSync,
	type FSWatcher,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	watch,
} from "node:fs";
import { join } from "node:path";
import { atomicRenameSync, atomicWriteSync } from "../src/atomic-write.ts";
import { transport } from "../src/config.ts";
import { readRecordSync, recordSideFailure, type SideFailure, TEAM_ROLE } from "../src/job/record.ts";
import { ORIGIN_PREFIX, type SteerEnvelope, steerEnvelope } from "../src/job/steer-inbox.ts";
import { limitValue } from "../src/limit-registry.ts";
import { LimenError } from "../src/outcome.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import {
	type PiApi,
	type PiPart,
	type PiToolResultEvent,
	type PiToolResultPatch,
	piEvent,
	recorded,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";
import { bestEffortSync, type SideError, type SyncSideFailureSink, sideFailure } from "../src/side.ts";
import { codeOf, hasCode, missingPath } from "../src/system-error.ts";

const CLAIM_STALE_MS = 30_000;

/** An inbox entry as the hook reads it: its envelope, or why it is not delivered. */
type Entry = { readonly envelope: SteerEnvelope } | { readonly rejected: string };
/**
 * The tool whose call ends the job (hook/finish.ts): a correction in its result would reach a session that ends after
 * that turn, so an entry stays in the inbox, which the job's wake counts as never delivered (R-149 Decision 3).
 */
const FINISH_TOOL = "finish";
/**
 * The stop reasons of a turn after which Pi's loop ends the run and polls no steering queue
 * (pi-agent-core@1.11.0/dist/agent-loop.js#L148-L158), so a steer sent then would never reach the model (R-149
 * Decision 4 (2)).
 */
const ENDING_STOPS: readonly string[] = ["error", "aborted"];
/**
 * The hand-over of an entry that ends a tool result: the handler returns it with the result's content, which Pi takes
 * as it is, so nothing is sent.
 */
const inToolResult = (): void => {};

/**
 * Steering delivers a job's steers to its model, each with its origin first and in the inbox's order, at one of three
 * points (R-149, D-207 (1), R-213). While a query runs, the bridge 5.0.3 hands it only the tool results after the
 * model's last message, and holds a user message, a steer included, until the query ends, while a tool result's content
 * reaches the model at once: so an entry pending when a tool result comes ends that result, after the tool's own parts,
 * as hook/group-peer.ts adds a group's progress. A turn whose message made no tool call has no tool result to carry
 * one, and Pi's loop takes its steering queue after that turn's end, before the run would end, and the bridge, whose
 * query ended with that message, starts a new one with it: so an entry pending then goes as a steer. A team's job
 * whose completed run the group hook holds open at its end (hook/group-peer.ts, R-207) gets neither while it waits, so
 * from this hook's `agent_before_settle`, which Pi awaits before the group hook's, until Pi goes on (`agent_start`) or
 * settles, each entry pending then, and each the watcher or the timer finds, goes as a steer: Pi queues it while the
 * run is active, and the hold gives way to it (D-258 (1)). Outside such an end the watcher and the timer deliver
 * nothing: they move the entries that are not delivered and recover stale claims, and an entry that arrives after the
 * last turn's end stays in the inbox, which the job's wake counts as never delivered. An inbox entry without a valid
 * envelope (src/job/steer-inbox.ts), and in a review job any entry but Limen's notice, is not delivered: it moves to
 * `steer/rejected/` with a line in the job's log, and the entries after it still go (A-028). Only a job's session holds
 * it (src/runtime/hook-set.ts, A-082), whatever the switches say, so in a coordinator's the factory returns before it
 * reads any switch or registers a handler (R-044 Decision 19 F3). A side channel that fails, such as an entry's move to
 * `steer/rejected/` or a step after its hand-over, is the job's side failure: the walk keeps it in memory and goes on,
 * and the handler of the job's next event writes it into the job's record and log, once per session, before its walk
 * hands anything over, and so does the session's end (T-01, R-234 Decisions 1, 3 and 4). So a write that fails throws
 * before a hand-over, never after one, whose text would be lost with the handler's patch, and the entries wait in the
 * inbox until the write succeeds.
 */
export default function limenSteering(pi: Pick<PiApi, "on" | "sendUserMessage">): void {
	markHookStart("steering");
	if (transport("LIMEN_JOB") !== "1" || !ownHooks().includes("steering")) {
		return;
	}
	let watcher: FSWatcher | undefined;
	let sweepTimer: NodeJS.Timeout | undefined;
	let changeTimer: NodeJS.Timeout | undefined;
	const state: SteeringSession = {
		jobDir: undefined,
		role: null,
		held: false,
		finished: false,
		failures: new Map<string, SideFailure>(),
		named: new Set<string>(),
		writing: undefined,
	};
	const steer = steerTo(pi);
	const stop = () => {
		watcher?.close();
		watcher = undefined;
		if (sweepTimer) {
			clearInterval(sweepTimer);
		}
		sweepTimer = undefined;
		if (changeTimer) {
			clearTimeout(changeTimer);
		}
		changeTimer = undefined;
		Object.assign(state, { jobDir: undefined, held: false, finished: false, writing: undefined });
		state.failures.clear();
		state.named.clear();
	};
	// A timer's walk has no caller to throw to, so its own failure is kept with the walk's side failures.
	const sweep = () => {
		const job = state.jobDir;
		if (job) {
			bestEffortSync(kept(state), "steer walk", () => walkInbox(job, state, state.held ? steer : undefined));
		}
	};
	const scheduleSweep = () => {
		if (!state.jobDir || changeTimer) {
			return;
		}
		changeTimer = setTimeout(() => {
			changeTimer = undefined;
			sweep();
		}, 50);
		changeTimer.unref();
	};
	pi.on(
		"session_start",
		recorded(async () => {
			stop();
			const root = transport("LIMEN_CONTEXT_ROOT");
			const id = transport("LIMEN_JOB_ID");
			if (!root || !id) {
				return;
			}
			const job = join(root, ".limen", "jobs", id);
			if (!existsSync(job)) {
				return;
			}
			readyInbox(job, state);
			// Without the watcher the timer still moves the entries that are not delivered.
			const watched = bestEffortSync(kept(state), "steer watcher", () =>
				watch(join(job, "steer"), { recursive: true }, scheduleSweep),
			);
			watched?.unref();
			watched?.on("error", (error: unknown) => {
				kept(state).add({ channel: "steer watcher", error });
				watcher?.close();
				watcher = undefined;
			});
			watcher = watched;
			sweepTimer = setInterval(sweep, 500);
			sweepTimer.unref();
			sweep();
			await keepFailures(state);
		}),
	);
	steerInToolResults(pi, state);
	steerAtTurnEndsAndStop(pi, state, steer, stop);
	// Only the group hook holds a run open at its end, and it loads only in a member's session, so in any other session
	// Pi ends a run as before, with no handler of this hook at that end.
	if (ownHooks().includes("group-peer")) {
		steerWhileHeld(pi, state, steer);
	}
}

/**
 * What the hook keeps of its session: the job's folder once its inbox is ready, the role its record names, whether the
 * group hook holds the job's run open at its end now, and whether the job called `finish`, which ends it, so that no
 * end of a run is held for a steer after it (R-149 Decision 3); the side failures its walks kept that no write took
 * yet, one entry per failure by its channel and message, each one written in this session by the same key, so a
 * failure each walk meets again is kept and written once (T-01), and the write of them a handler runs now.
 */
type SteeringSession = {
	jobDir: string | undefined;
	role: string | null;
	held: boolean;
	finished: boolean;
	readonly failures: Map<string, SideFailure>;
	readonly named: Set<string>;
	writing: Promise<void> | undefined;
};

/** The key that tells one side failure from another: its channel and its message, as the job's log names it. */
function failureKey(failure: SideFailure): string {
	return `${failure.channel}: ${failure.message}`;
}

/**
 * The sink of the session `state`'s side failures: it keeps each one until a handler writes it (`keepFailures`), once,
 * so a failure that a timer's walk meets every 500 ms while no Pi event comes neither grows the list nor is written
 * twice (R-234 review round 2, note 1).
 */
function kept(state: SteeringSession): SyncSideFailureSink {
	return {
		add: (failure) => {
			const entry = sideFailure(failure);
			const key = failureKey(entry);
			if (!(state.named.has(key) || state.failures.has(key))) {
				state.failures.set(key, entry);
			}
		},
	};
}

/**
 * Writes the side failures the session `state` kept into the job's record and its log (`recordSideFailure`), once per
 * session, in order, in one pass, and awaits each write. A handler that comes while another one writes, as Pi may run
 * the handlers of parallel tool calls at once, awaits that write first, so no failure is written twice and a write that
 * fails is its failure too (R-234 review round 2, note 2). A failed write is the handler's failure, which Pi names, and
 * the failure stays kept with those after it, so the next event writes it again before its walk hands anything over
 * (R-234 Decisions 1 and 4).
 */
async function keepFailures(state: SteeringSession): Promise<void> {
	for (let other = state.writing; other !== undefined; other = state.writing) {
		await other;
	}
	const job = state.jobDir;
	if (job === undefined || state.failures.size === 0) {
		return;
	}
	const writing = writeKept(state, job);
	state.writing = writing;
	try {
		await writing;
	} finally {
		if (state.writing === writing) {
			state.writing = undefined;
		}
	}
}

/**
 * Writes each failure kept in `state` into the job `job`, in order, and marks it written once its write succeeded; it
 * stops when the session that kept them ended meanwhile, whose state the next session starts empty.
 */
async function writeKept(state: SteeringSession, job: string): Promise<void> {
	for (const [key, entry] of [...state.failures]) {
		if (state.jobDir !== job) {
			return;
		}
		await recordSideFailure(job, entry);
		state.failures.delete(key);
		state.named.add(key);
	}
}

/** Writes the inbox's ready mark `path` once; one an earlier session of the job wrote stays as it is. */
function markReady(path: string): void {
	try {
		atomicWriteSync(path, "1\n", { exclusive: true });
	} catch (error) {
		if (!hasCode(error, "EEXIST")) {
			throw error;
		}
	}
}

/**
 * Makes the inbox of `job` ready for the session `state`: the role its record names, its folders and its ready mark.
 * The role is written once when the job is created, so one read serves the session; a record that does not read throws
 * its BAD_DATA to Pi, and so does an inbox the hook cannot make, its main path's failure (T-01), and the hook takes no
 * entry of the inbox in this session.
 */
function readyInbox(job: string, state: SteeringSession): void {
	state.role = readRecordSync(job)?.role ?? null;
	mkdirSync(join(job, "steer", "inbox"), { recursive: true });
	mkdirSync(join(job, "steer", "delivered"), { recursive: true });
	markReady(join(job, "steer", "ready"));
	state.jobDir = job;
}

/**
 * Hands the entries of the session `state` to `steer` at a turn's end (`steerAtTurnEnd`), after the side failures its
 * walks kept are written, and at the session's end writes those left, then stops its watcher and timers (`stop`).
 */
function steerAtTurnEndsAndStop(
	pi: Pick<PiApi, "on">,
	state: SteeringSession,
	steer: (sent: string) => void,
	stop: () => void,
): void {
	pi.on(
		"turn_end",
		recorded(async (raw: unknown) => {
			if (!state.jobDir) {
				return;
			}
			await keepFailures(state);
			// The session may have ended while the write ran, and then no walk goes.
			if (state.jobDir) {
				steerAtTurnEnd(steer, raw, state.jobDir, state);
			}
		}),
	);
	pi.on(
		"session_shutdown",
		recorded(async () => {
			try {
				await keepFailures(state);
			} finally {
				stop();
			}
		}),
	);
}

/** The hand-over of an entry as a steer: Pi queues it while a run is active and takes it at its next poll of the queue. */
function steerTo(pi: Pick<PiApi, "sendUserMessage">): (sent: string) => void {
	return (sent) => pi.sendUserMessage(sent, { deliverAs: "steer" });
}

/**
 * Ends each tool result in the session `state` with the entries pending then (`resultWithSteers`), but the result of
 * `finish`, which ends the job, so that result stays as it is and no end of a run is held after it. The side failures
 * the session kept are written first, so a write that fails throws before an entry is handed over, and the patch of
 * one handed over always returns (R-234 Decision 4).
 */
function steerInToolResults(pi: Pick<PiApi, "on">, state: SteeringSession): void {
	pi.on(
		"tool_result",
		recorded(async (raw: unknown) => {
			if (!state.jobDir) {
				return undefined;
			}
			// The guard reads the event before an entry is claimed, so a refused event drops none.
			const event = piEvent("tool_result", raw);
			if (event.toolName === FINISH_TOOL) {
				state.finished = true;
				return undefined;
			}
			await keepFailures(state);
			// The session may have ended while the write ran, and then no walk goes.
			return state.jobDir === undefined ? undefined : resultWithSteers(event, state.jobDir, state);
		}),
	);
}

/**
 * Marks held the end of a team job's completed run in the session `state` and hands each entry pending then to `steer`,
 * until Pi goes on with the run (`agent_start`) or settles it (D-258 (1)): the group hook, whose handler Pi awaits after
 * this one (`core/extensions/runner.js:774-794`), holds that end open while a worker of the job's team runs, and gives
 * way to a steer in Pi's queue (R-207 Decision 4). The end of a worker's run, of a run that failed or was aborted, and
 * of any run after `finish` is not held, so it stays as before. The side failures the session kept are written before
 * the end is held, so a write that fails throws before an entry is handed over (R-234 Decision 4).
 */
function steerWhileHeld(pi: Pick<PiApi, "on">, state: SteeringSession, steer: (sent: string) => void): void {
	pi.on(
		"agent_before_settle",
		recorded(async (raw: unknown): Promise<undefined> => {
			const { outcome } = piEvent("agent_before_settle", raw);
			if (!state.jobDir || state.role !== TEAM_ROLE || outcome !== "completed" || state.finished) {
				return undefined;
			}
			await keepFailures(state);
			// The session may have ended while the write ran, and then no walk goes.
			if (state.jobDir) {
				state.held = true;
				walkInbox(state.jobDir, state, steer);
			}
			return undefined;
		}),
	);
	const goneOn = () => {
		state.held = false;
	};
	pi.on("agent_start", recorded(goneOn));
	pi.on("agent_settled", recorded(goneOn));
}

/**
 * The patch of the tool result `event` of a tool other than `finish` in the session `state` of `job`: its content with
 * each pending entry after the tool's own parts, one text part each; none when no entry was handed over.
 */
function resultWithSteers(
	event: PiToolResultEvent,
	job: string,
	state: SteeringSession,
): PiToolResultPatch | undefined {
	const handed = walkInbox(job, state, inToolResult);
	if (handed.length === 0) {
		return undefined;
	}
	const content = [...event.content, ...handed.map((text): PiPart => ({ type: "text", text }))];
	// Pi drops the structured content of a result whose content a handler replaced alone (Pi 1.11.0's
	// core/extensions/types.d.ts:1160-1171), so the handler returns it beside the new content (R-043 Decision 10).
	const { structuredContent } = event;
	return structuredContent === undefined ? { content } : { content, structuredContent };
}

/**
 * Hands each pending entry of `job` in the session `state` to `steer` at the end of the turn `raw` when its message
 * made no tool call and Pi's loop goes on after it; a turn with tool results goes on to the model, whose next tool
 * result carries the entry.
 */
function steerAtTurnEnd(steer: (sent: string) => void, raw: unknown, job: string, state: SteeringSession): void {
	const { message, toolResults } = piEvent("turn_end", raw);
	if (toolResults.length > 0 || ENDING_STOPS.includes(message.stopReason ?? "")) {
		return;
	}
	walkInbox(job, state, steer);
}

/**
 * Walks the inbox of `job` in the session `state` in its order, and gives the texts it handed over, in that order: an
 * entry a claim shows delivered leaves the inbox, an entry not to be delivered moves to `steer/rejected/`, and with
 * `handOver` every other entry is claimed, handed over and recorded delivered; without it such an entry stays for the
 * next tool result, turn's end or held end of a run. The walk stops at an entry it could not claim or hand over, so no
 * later entry overtakes it. An entry's side channel that fails is kept in `state` and the walk goes on (`settle`). A
 * failure of the walk itself, such as a listing of the inbox that fails, other than a missing inbox, goes to its caller
 * until an entry is handed over; after that it ends the walk and is kept in `state`, so the texts handed over reach
 * the caller (R-234 Decision 4).
 */
function walkInbox(job: string, state: SteeringSession, handOver?: (sent: string) => void): string[] {
	const handed: string[] = [];
	for (const name of pendingNames(job)) {
		const goesOn =
			handed.length === 0
				? settle(job, name, state, handOver, handed)
				: bestEffortSync(kept(state), "steer walk", () => settle(job, name, state, handOver, handed));
		if (goesOn !== true) {
			break;
		}
	}
	return handed;
}

/**
 * Settles the inbox entry `name` of `job` in the session `state`: it leaves the inbox when a claim shows it delivered,
 * moves to `steer/rejected/` when it is not to be delivered, and with `handOver` it is claimed, handed over, accepted,
 * added to `handed` and recorded delivered; whether the walk goes on to the next entry. A rejected entry does not stop
 * it (R-053 Decision 5), and neither does a move to `steer/rejected/` that fails; a claim another walk holds stops it,
 * and so does a failed claim or hand-over, whose entry stays for a later point. Each side channel that fails is the
 * job's side failure (`kept`, T-01).
 */
function settle(
	job: string,
	name: string,
	state: SteeringSession,
	handOver: ((sent: string) => void) | undefined,
	handed: string[],
): boolean {
	const inbox = join(job, "steer", "inbox", name);
	const claim = join(job, "steer", "claims", name);
	const delivered = join(job, "steer", "delivered", name);
	const failures = kept(state);
	mkdirSync(join(job, "steer", "claims"), { recursive: true });
	mkdirSync(join(job, "steer", "delivered"), { recursive: true });
	bestEffortSync(failures, "steer claim recovery", () => recoverClaim(claim, delivered));
	if (existsSync(delivered)) {
		rmSync(inbox, { force: true });
		return true;
	}
	const entry = inboxEntry(job, name, state.role);
	if (entry === undefined) {
		return true;
	}
	if ("rejected" in entry) {
		bestEffortSync(failures, "steer rejection", () => reject(job, name, entry.rejected));
		return true;
	}
	if (handOver === undefined) {
		return true;
	}
	const { from, text } = entry.envelope;
	const sent = `${ORIGIN_PREFIX[from]} ${text}`;
	if (bestEffortSync(failures, "steer claim", () => takeClaim(claim, sent)) !== true) {
		return false;
	}
	const accepted = bestEffortSync(failures, "steer hand-over", () => {
		handOver(sent);
		atomicWriteSync(join(claim, "accepted"), "1\n");
		return true;
	});
	if (accepted !== true) {
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
	// Handed over and accepted: a claim with `accepted` counts as delivered (`recoverClaim`), so a step below that fails
	// leaves the text handed over and the claim to be recovered, and the entry is delivered once.
	handed.push(sent);
	bestEffortSync(failures, "steer receipt", () => {
		atomicRenameSync(claim, delivered);
		rmSync(inbox, { force: true });
		logLine(job, `steered: ${preview(text)}`);
	});
	return true;
}

/**
 * Takes the claim `claim` of an entry whose text is `sent`: its folder, its owner and its text. False when another walk
 * made the folder first; any other failure goes to the caller.
 */
function takeClaim(claim: string, sent: string): boolean {
	try {
		mkdirSync(claim);
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	atomicWriteSync(join(claim, "owner"), `${process.pid}\n${new Date().toISOString()}\n`);
	atomicWriteSync(join(claim, "text"), `${sent}\n`);
	return true;
}

/**
 * The inbox entry `name` of `job` as the hook delivers it: its envelope, or why it is not delivered: no regular file
 * (a folder or a link, which the hook never follows), a file that cannot be read, no valid envelope, or, in a review
 * job, any origin but Limen's notice, since a different focus is a new review (A-028). Undefined once the entry is
 * gone.
 */
function inboxEntry(job: string, name: string, role: string | null): Entry | undefined {
	const path = join(job, "steer", "inbox", name);
	const shown = `steer/inbox/${name}`;
	const found = lstatSync(path, { throwIfNoEntry: false });
	if (found === undefined) {
		return undefined;
	}
	if (!found.isFile()) {
		const kind = found.isDirectory() ? "a folder" : found.isSymbolicLink() ? "a link" : "another kind of file";
		return { rejected: `${shown}: expected a regular file, got ${kind}` };
	}
	// A read that throws would end the walk and hold every later entry (R-053 Decision 7): the entry is refused, with
	// the read's error in its log line, which names the failure (T-01).
	const unread: SideError[] = [];
	const text = bestEffortSync({ add: (failure) => unread.push(failure) }, "steer entry", () => entryText(path));
	const [failure] = unread;
	if (failure !== undefined) {
		return { rejected: `${shown}: expected a readable file, got ${codeOf(failure.error) ?? String(failure.error)}` };
	}
	if (text === undefined) {
		return undefined;
	}
	const envelope = steerEnvelope(shown, text.trim());
	if (envelope instanceof LimenError) {
		return { rejected: envelope.message };
	}
	if (role === "reviewer" && envelope.from !== "limen-deadline") {
		return {
			rejected: `${shown}: a review job takes only a Limen notice, from "limen-deadline", got from ${JSON.stringify(envelope.from)}`,
		};
	}
	return { envelope };
}

/**
 * Moves the inbox entry `name` of `job` unchanged into `steer/rejected/`, under its own name, or with a suffix when an
 * entry of that name is there already, so the log's line points at a file that still shows what was refused (R-053
 * Decision 2), and writes that line with `why`.
 */
function reject(job: string, name: string, why: string): void {
	const folder = join(job, "steer", "rejected");
	mkdirSync(folder, { recursive: true });
	let kept = name;
	for (let copy = 2; existsSync(join(folder, kept)); copy += 1) {
		kept = `${name}-${copy}`;
	}
	atomicRenameSync(join(job, "steer", "inbox", name), join(folder, kept));
	logLine(job, `steer rejected: ${why}; moved to steer/rejected/${kept}`);
}

/** The text of the inbox entry at `path`; undefined once the entry is gone. */
function entryText(path: string): string | undefined {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** Appends `text` to the job's log as one line of Limen's. */
function logLine(job: string, text: string): void {
	appendFileSync(join(job, "log"), `[limen ${new Date().toISOString()}] ${text}\n`);
}

/** The names of the entries in the job's inbox, in their order; none when the inbox is gone. */
function pendingNames(job: string): string[] {
	let names: string[];
	try {
		names = readdirSync(join(job, "steer", "inbox"));
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
	return names.filter((name) => /^\d+$/.test(name)).sort((left, right) => Number(left) - Number(right));
}

/**
 * Recovers the stale claim `claim` of a dead walk: an accepted one counts as delivered at `delivered`, any other is
 * released. A claim another walk recovered first is gone, no failure; any other failure goes to the caller.
 */
function recoverClaim(claim: string, delivered: string): void {
	try {
		staleClaim(claim, delivered);
	} catch (error) {
		if (!missingPath(error)) {
			throw error;
		}
	}
}

function staleClaim(claim: string, delivered: string): void {
	if (!existsSync(claim)) {
		return;
	}
	const age = Date.now() - statSync(claim).mtimeMs;
	if (age < CLAIM_STALE_MS) {
		return;
	}
	if (existsSync(join(claim, "accepted"))) {
		if (!existsSync(delivered)) {
			atomicRenameSync(claim, delivered);
		} else {
			rmSync(claim, { recursive: true, force: true });
		}
		return;
	}
	rmSync(claim, { recursive: true, force: true });
}

/** The first line of a steer's `text` as the job's log names it, cut to its bound with a visible ellipsis (T-10). */
function preview(text: string): string {
	const line = text.split("\n")[0] ?? "";
	const most = limitValue("steer-log-characters");
	return line.length <= most ? line : `${line.slice(0, most - 1)}…`;
}
