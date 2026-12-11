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
import { readRecordSync, TEAM_ROLE } from "../src/job/record.ts";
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
import { codeOf, missingPath } from "../src/system-error.ts";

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
 * (pi-agent-core@1.5.1/dist/agent-loop.js#L148-L158), so a steer sent then would never reach the model (R-149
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
 * reads any switch or registers a handler (R-044 Decision 19 F3).
 */
export default function limenSteering(pi: Pick<PiApi, "on" | "sendUserMessage">): void {
	markHookStart("steering");
	if (transport("LIMEN_JOB") !== "1" || !ownHooks().includes("steering")) {
		return;
	}
	let watcher: FSWatcher | undefined;
	let sweepTimer: NodeJS.Timeout | undefined;
	let changeTimer: NodeJS.Timeout | undefined;
	const state: SteeringSession = { jobDir: undefined, role: null, held: false, finished: false };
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
		Object.assign(state, { jobDir: undefined, held: false, finished: false });
	};
	const sweep = () => {
		if (state.jobDir) {
			walkInbox(state.jobDir, state.role, state.held ? steer : undefined);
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
		recorded(() => {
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
			// The role is written once when the job is created, so one read serves the session; a record that does not
			// read throws its BAD_DATA to Pi, and the hook takes no entry of the inbox in this session (T-01).
			state.role = readRecordSync(job)?.role ?? null;
			try {
				mkdirSync(join(job, "steer", "inbox"), { recursive: true });
				mkdirSync(join(job, "steer", "delivered"), { recursive: true });
				atomicWriteSync(join(job, "steer", "ready"), "1\n", { exclusive: true });
			} catch {
				if (!existsSync(join(job, "steer", "ready"))) {
					return;
				}
			}
			state.jobDir = job;
			try {
				watcher = watch(join(job, "steer"), { recursive: true }, scheduleSweep);
				watcher.unref();
				watcher.on("error", () => {
					watcher?.close();
					watcher = undefined;
				});
			} catch {
				// Polling still moves the entries that are not delivered.
			}
			sweepTimer = setInterval(sweep, 500);
			sweepTimer.unref();
			sweep();
		}),
	);
	steerInToolResults(pi, state);
	pi.on(
		"turn_end",
		recorded((raw: unknown) => {
			if (state.jobDir) {
				steerAtTurnEnd(steer, raw, state.jobDir, state.role);
			}
		}),
	);
	pi.on("session_shutdown", recorded(stop));
	// Only the group hook holds a run open at its end, and it loads only in a member's session, so in any other session
	// Pi ends a run as before, with no handler of this hook at that end.
	if (ownHooks().includes("group-peer")) {
		steerWhileHeld(pi, state, steer);
	}
}

/**
 * What the hook keeps of its session: the job's folder once its inbox is ready, the role its record names, whether the
 * group hook holds the job's run open at its end now, and whether the job called `finish`, which ends it, so that no
 * end of a run is held for a steer after it (R-149 Decision 3).
 */
type SteeringSession = { jobDir: string | undefined; role: string | null; held: boolean; finished: boolean };

/** The hand-over of an entry as a steer: Pi queues it while a run is active and takes it at its next poll of the queue. */
function steerTo(pi: Pick<PiApi, "sendUserMessage">): (sent: string) => void {
	return (sent) => pi.sendUserMessage(sent, { deliverAs: "steer" });
}

/**
 * Ends each tool result in the session `state` with the entries pending then (`resultWithSteers`), but the result of
 * `finish`, which ends the job, so that result stays as it is and no end of a run is held after it.
 */
function steerInToolResults(pi: Pick<PiApi, "on">, state: SteeringSession): void {
	pi.on(
		"tool_result",
		recorded((raw: unknown) => {
			if (!state.jobDir) {
				return undefined;
			}
			// The guard reads the event before an entry is claimed, so a refused event drops none.
			const event = piEvent("tool_result", raw);
			if (event.toolName === FINISH_TOOL) {
				state.finished = true;
				return undefined;
			}
			return resultWithSteers(event, state.jobDir, state.role);
		}),
	);
}

/**
 * Marks held the end of a team job's completed run in the session `state` and hands each entry pending then to `steer`,
 * until Pi goes on with the run (`agent_start`) or settles it (D-258 (1)): the group hook, whose handler Pi awaits after
 * this one (`core/extensions/runner.js:767-787`), holds that end open while a worker of the job's team runs, and gives
 * way to a steer in Pi's queue (R-207 Decision 4). The end of a worker's run, of a run that failed or was aborted, and
 * of any run after `finish` is not held, so it stays as before.
 */
function steerWhileHeld(pi: Pick<PiApi, "on">, state: SteeringSession, steer: (sent: string) => void): void {
	pi.on(
		"agent_before_settle",
		recorded((raw: unknown): undefined => {
			const { outcome } = piEvent("agent_before_settle", raw);
			if (state.jobDir && state.role === TEAM_ROLE && outcome === "completed" && !state.finished) {
				state.held = true;
				walkInbox(state.jobDir, state.role, steer);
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
 * The patch of the tool result `event` of a tool other than `finish` in the session of `job`, whose record names
 * `role`: its content with each pending entry after the tool's own parts, one text part each; none when no entry was
 * handed over.
 */
function resultWithSteers(event: PiToolResultEvent, job: string, role: string | null): PiToolResultPatch | undefined {
	const handed = walkInbox(job, role, inToolResult);
	if (handed.length === 0) {
		return undefined;
	}
	const content = [...event.content, ...handed.map((text): PiPart => ({ type: "text", text }))];
	// Pi drops the structured content of a result whose content a handler replaced alone (Pi 1.5.1's
	// core/extensions/types.d.ts:1129-1140), so the handler returns it beside the new content (R-043 Decision 10).
	const { structuredContent } = event;
	return structuredContent === undefined ? { content } : { content, structuredContent };
}

/**
 * Hands each pending entry of `job`, whose record names `role`, to `steer` at the end of the turn `raw` when its
 * message made no tool call and Pi's loop goes on after it; a turn with tool results goes on to the model, whose next
 * tool result carries the entry.
 */
function steerAtTurnEnd(steer: (sent: string) => void, raw: unknown, job: string, role: string | null): void {
	const { message, toolResults } = piEvent("turn_end", raw);
	if (toolResults.length > 0 || ENDING_STOPS.includes(message.stopReason ?? "")) {
		return;
	}
	walkInbox(job, role, steer);
}

/**
 * Walks the inbox of `job`, whose record names `role`, in its order, and gives the texts it handed over, in that order:
 * an entry a claim shows delivered leaves the inbox, an entry not to be delivered moves to `steer/rejected/`, and with
 * `handOver` every other entry is claimed, handed over and recorded delivered; without it such an entry stays for the
 * next tool result, turn's end or held end of a run. The walk stops at an entry it could not claim or hand over, so no
 * later entry overtakes it.
 */
function walkInbox(job: string, role: string | null, handOver?: (sent: string) => void): string[] {
	const handed: string[] = [];
	try {
		for (const name of pendingNames(job)) {
			if (!settle(job, name, role, handOver, handed)) {
				break;
			}
		}
	} catch {
		// Delivery is advisory: the entry whose step failed stays for a later point, and each text handed over before it
		// is accepted already, so it stays in `handed`.
	}
	return handed;
}

/**
 * Settles the inbox entry `name` of `job`, whose record names `role`: it leaves the inbox when a claim shows it
 * delivered, moves to `steer/rejected/` when it is not to be delivered, and with `handOver` it is claimed, handed over,
 * accepted, added to `handed` and recorded delivered; whether the walk goes on to the next entry. A rejected entry does
 * not stop it (R-053 Decision 5), a failed claim or hand-over does, and the entry stays for a later point.
 */
function settle(
	job: string,
	name: string,
	role: string | null,
	handOver: ((sent: string) => void) | undefined,
	handed: string[],
): boolean {
	const inbox = join(job, "steer", "inbox", name);
	const claim = join(job, "steer", "claims", name);
	const delivered = join(job, "steer", "delivered", name);
	mkdirSync(join(job, "steer", "claims"), { recursive: true });
	mkdirSync(join(job, "steer", "delivered"), { recursive: true });
	recoverClaim(claim, delivered);
	if (existsSync(delivered)) {
		rmSync(inbox, { force: true });
		return true;
	}
	const entry = inboxEntry(job, name, role);
	if (entry === undefined) {
		return true;
	}
	if ("rejected" in entry) {
		reject(job, name, entry.rejected);
		return true;
	}
	if (handOver === undefined) {
		return true;
	}
	const { from, text } = entry.envelope;
	const sent = `${ORIGIN_PREFIX[from]} ${text}`;
	try {
		mkdirSync(claim);
		atomicWriteSync(join(claim, "owner"), `${process.pid}\n${new Date().toISOString()}\n`);
		atomicWriteSync(join(claim, "text"), `${sent}\n`);
	} catch {
		return false;
	}
	try {
		handOver(sent);
		atomicWriteSync(join(claim, "accepted"), "1\n");
	} catch {
		rmSync(claim, { recursive: true, force: true });
		return false;
	}
	// Handed over and accepted: a claim with `accepted` counts as delivered (`recoverClaim`), so a step below that fails
	// leaves the text handed over and the claim to be recovered, and the entry is delivered once.
	handed.push(sent);
	atomicRenameSync(claim, delivered);
	rmSync(inbox, { force: true });
	logLine(job, `steered: ${preview(text)}`);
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
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		// A read that throws would end the walk and hold every later entry (R-053 Decision 7): the entry is refused,
		// with the read's error in its log line.
		return { rejected: `${shown}: expected a readable file, got ${codeOf(error) ?? String(error)}` };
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

/** Appends `text` to the job's log as one line of Limen's. */
function logLine(job: string, text: string): void {
	appendFileSync(join(job, "log"), `[limen ${new Date().toISOString()}] ${text}\n`);
}

function pendingNames(job: string): string[] {
	try {
		return readdirSync(join(job, "steer", "inbox"))
			.filter((name) => /^\d+$/.test(name))
			.sort((left, right) => Number(left) - Number(right));
	} catch {
		return [];
	}
}

function recoverClaim(claim: string, delivered: string): void {
	try {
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
	} catch {
		// Another sweep recovered it first.
	}
}

/** The first line of a steer's `text` as the job's log names it, cut to its bound with a visible ellipsis (T-10). */
function preview(text: string): string {
	const line = text.split("\n")[0] ?? "";
	const most = limitValue("steer-log-characters");
	return line.length <= most ? line : `${line.slice(0, most - 1)}…`;
}
