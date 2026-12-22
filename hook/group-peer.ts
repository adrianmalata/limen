// The group hook of a group's member (A-069, A-082): it appends the member's deliveries of its group's events to its
// tool results, holds a team job's run open at its end while a worker of its team runs and gives it Limen's lifecycle
// lines and the coordinator's findings as a message, with the count of the findings of teams and workers, whose texts
// it reads in a tool result alone (R-207, D-267 (5)), marks each delivery accepted, observed and processed by its
// token, and blocks Pi's `task` tool. Only a member's session holds it (src/runtime/hook-set.ts): the group's
// coordinator is the project's registered coordinator, which hears its group once, by the project's wake of the wake
// hook, so no coordinator's session registers with a group, starts a timer or gets a delivery (A-080, D-122 (2), R-206
// Change 4).
import { setTimeout as delay } from "node:timers/promises";
import { transport } from "../src/config.ts";
import {
	acceptBatch,
	acceptTransport,
	type EventBatch,
	holdPending,
	observeBatch,
	releaseBatch,
} from "../src/job/group-events.ts";
import type { GroupIdentity, GroupMember, GroupRun } from "../src/job/group-registry.ts";
import { groupIdentity, readRun } from "../src/job/group-registry.ts";
import { isTerminal } from "../src/job/job.ts";
import { readRecord, TEAM_ROLE } from "../src/job/record.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import {
	type PiApi,
	type PiBoundaryResult,
	type PiContext,
	type PiMessage,
	type PiPart,
	piContext,
	piEvent,
	recorded,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";

/** The custom type of the message in which the hold gives a team's job its batch, one of Limen's (T-16). */
const DELIVERY_TYPE = "limen-group-delivery";
/** How often the hold looks for the team job's next batch, as `limen group wait` looked before R-207. */
const HOLD_POLL_MS = 100;

/**
 * A delivery's header alone on its line, as src/job/group-events.ts writes it, with the delivery's token. Anchored to
 * the line (A-069): the delivery's JSON line keeps every text a peer wrote in a string, so a header-shaped string in
 * that text never starts a line and names no other delivery.
 */
const DELIVERY_HEADER = /^\[limen-group-delivery:([a-f0-9-]+)\]$/gm;

/** The tokens of the deliveries whose headers `text` holds, in their order. */
function deliveryTokens(text: string): string[] {
	return [...text.matchAll(DELIVERY_HEADER)].flatMap((match) => (match[1] ? [match[1]] : []));
}

/** A delivery the member's session holds: the member's group identity and the delivery's token. */
type Lease = { readonly identity: GroupIdentity; readonly token: string };

/**
 * The deliveries of a member's session: those a tool result or the hold's message carries, until an answer of the model
 * follows them; those the model's context showed, by group and token; and every token the context showed once.
 */
type Leases = {
	readonly leased: Map<string, Lease>;
	readonly observed: Map<string, Lease>;
	readonly seen: Set<string>;
};

/** The member's group identity in the session whose working directory `context` names; none outside a group. */
async function identities(context: Pick<PiContext, "cwd">): Promise<GroupIdentity[]> {
	const member = await groupIdentity(context.cwd);
	return member ? [member] : [];
}

/** The text of a message's content: a string, or its text parts joined by line breaks. */
function contentText(content: PiMessage["content"]): string {
	return typeof content === "string" ? content : (content ?? []).map((part) => part.text ?? "").join("\n");
}

/**
 * Peer data stays in tool and custom messages; group delivery never uses owner steering. A session whose set excludes
 * the hook (src/runtime/hook-set.ts: every coordinator, a job that is no group's member) gets nothing from it: the
 * factory returns before it registers a handler, so it writes no file and starts no timer (A-082, seat step 4.7).
 */
export default function groupPeer(pi: Pick<PiApi, "on">): void {
	markHookStart("group-peer");
	if (!ownHooks().includes("group-peer")) {
		return;
	}
	const leases: Leases = { leased: new Map(), observed: new Map(), seen: new Set() };
	// The findings of teams and workers that a message of the session's hold counted, kept as its leases are (R-221).
	const counted = new Set<string>();
	onToolCall(pi);
	onToolResult(pi, leases);
	onBeforeSettle(pi, leases, counted);
	onContext(pi, leases);
	onMessageEnd(pi, leases);
	onShutdown(pi, leases);
}

/**
 * Pi 1.11.0 rethrows an error of a tool_call handler and blocks the call, unlike every other event's handler. Outside a
 * group the handler reads nothing, so it can block nothing; inside a group a payload of the wrong shape makes the guard
 * throw and so blocks every tool call of the member, not only `task`. The block reads the group variable of Pi's
 * process and one tool's name, a mistake guard, not a boundary (A-029): a member can start an agent through Bash, which
 * no tool name shows. No state condition refuses in its place, since one account's processes can reach each other's
 * files and variables, which G2 accepts.
 */
function onToolCall(pi: Pick<PiApi, "on">): void {
	pi.on(
		"tool_call",
		recorded((raw: unknown) => {
			if (!transport("LIMEN_GROUP_ID")) {
				return undefined;
			}
			return piEvent("tool_call", raw).toolName === "task"
				? { block: true, reason: "group helpers must use the recorded limen worker allowance, not built-in subagents" }
				: undefined;
		}),
	);
}

/**
 * Appends the member's next delivery to each tool result, leased until the model answers it. Pi drops the structured
 * content of a result whose content a handler replaced alone (Pi 1.11.0's core/extensions/types.d.ts:1160-1171), so the
 * handler returns it beside the new content (R-043 Decision 10).
 */
function onToolResult(pi: Pick<PiApi, "on">, { leased }: Leases): void {
	pi.on(
		"tool_result",
		recorded(async (raw: unknown, rawContext: unknown) => {
			const event = piEvent("tool_result", raw);
			const context = piContext("tool_result", rawContext, ["cwd"]);
			const patches: PiPart[] = [...event.content];
			for (const identity of await identities(context)) {
				const batch = await acceptBatch(identity, Date.now(), "skip");
				if (!batch) {
					continue;
				}
				leased.set(batch.token, { identity, token: batch.token });
				patches.push({ type: "text", text: batch.text });
			}
			if (patches.length === event.content.length) {
				return undefined;
			}
			const { structuredContent } = event;
			return structuredContent === undefined ? { content: patches } : { content: patches, structuredContent };
		}),
	);
}

/**
 * Holds a team job's run open at its end while a worker of its team runs or a lifecycle line or a coordinator's finding
 * waits for it (D-042, R-207): a team's job is itself a job whose work ends with its run, so Pi 1.11.0, which awaits
 * this handler before it settles (`core/agent-session.js:1707-1729`), gets the job's next batch of the hold
 * (`heldBatch`) as one hidden message and one more turn, its events leased until the job answers them, as a tool
 * result's are. The batch holds only text Limen or the coordinator wrote and counts the findings of teams and workers,
 * whose texts the job reads in a tool result alone (D-267 (5), A-069); `counted` keeps the findings a message of the
 * session's hold counted. It holds never past the job's deadline, once the group is stopped or closed, after a run
 * whose last turn failed or was aborted, which ends the job with that failure (T-01), where an earlier handler gave
 * entries or asked for a turn, which its result would replace (`core/extensions/runner.js:774-794`), nor while a
 * message waits in Pi's queue (`givesWay`). A worker has no workers, so its run ends with its work.
 */
function onBeforeSettle(pi: Pick<PiApi, "on">, { leased }: Leases, counted: Set<string>): void {
	pi.on(
		"agent_before_settle",
		recorded(async (raw: unknown, rawContext: unknown): Promise<PiBoundaryResult | undefined> => {
			const event = piEvent("agent_before_settle", raw);
			if (event.outcome !== "completed" || event.continue || event.entries.length > 0) {
				return undefined;
			}
			const context = piContext("agent_before_settle", rawContext, ["cwd", "hasPendingMessages", "signal"]);
			const [identity] = await identities(context);
			if (identity?.member?.role !== TEAM_ROLE) {
				return undefined;
			}
			const batch = await heldBatch(identity, identity.member, context, counted);
			if (!batch) {
				return undefined;
			}
			for (const id of batch.waiting) {
				counted.add(id);
			}
			if (batch.events.length > 0) {
				leased.set(batch.token, { identity, token: batch.token });
			}
			return {
				entries: [{ type: "custom_message", customType: DELIVERY_TYPE, content: batch.text, display: false }],
				continue: true,
			};
		}),
	);
}

/**
 * The next batch of the hold for the team's job `member` of the group of `identity`: Limen's lifecycle lines and the
 * coordinator's findings, with the count of the findings of teams and workers that wait; with none of those, the count
 * alone, only when a waiting finding is one `counted` lacks, so a job that calls no tool after a count gets no more
 * turns with that count until its deadline (R-221, trap 1). It is awaited while a worker of its team runs or an event
 * it gives waits; none once the group is stopped or closed, past the job's deadline, or when no worker of its team runs
 * and nothing it gives waits. The workers are read before the batch, so a worker that ended before that read has its
 * end in the batch. Each look reads without the group's lock first and takes it only when an event the hold gives or a
 * finding it has not counted waits; it skips a held lock, as `limen group wait` did, so no LOCK_TIMEOUT leaves the
 * handler, and a look that skipped it reads whether a batch waits behind it (R-207 Decision 5).
 */
async function heldBatch(
	identity: GroupIdentity,
	member: GroupMember,
	context: Pick<PiContext, "hasPendingMessages" | "signal">,
	counted: ReadonlySet<string>,
): Promise<EventBatch | undefined> {
	const uncounted = (ids: readonly string[]) => ids.some((id) => !counted.has(id));
	for (;;) {
		if (givesWay(context)) {
			return undefined;
		}
		const run = await readRun(identity.run.root, identity.run.id);
		if (run.stopped || run.closed || Date.now() >= member.deadline) {
			return undefined;
		}
		const working = await workerRuns(run, member.team);
		const pending = await holdPending(identity);
		const waits = pending.held || uncounted(pending.findings);
		if (waits) {
			const batch = await acceptBatch(identity, Date.now(), "skip", "hold");
			if (batch && (batch.events.length > 0 || uncounted(batch.waiting))) {
				return batch;
			}
		}
		if (!(working || waits)) {
			return undefined;
		}
		await delay(HOLD_POLL_MS);
	}
}

/**
 * Whether the hold gives way before its next look (R-207 Decision 4): a message waits in Pi's queue, with which Pi
 * goes on when the hold returns nothing (`core/agent-session.js:1719-1725`), so the run's next end holds again; or the
 * run's signal is aborted. Such a message is a steer to the team's job, which hook/steering.ts, whose handler Pi
 * awaits before this one, hands Pi from the job's inbox while this end is held, so the hold reads no inbox (D-258 (1)).
 * Pi 1.11.0 gives a handler at a run's end no signal (`pi-agent-core/dist/agent.js:220-222`), so there an abort still
 * waits for the hold (`core/agent-session.js:2167-2178`).
 */
function givesWay(context: Pick<PiContext, "hasPendingMessages" | "signal">): boolean {
	return context.hasPendingMessages() || context.signal?.aborted === true;
}

/** Whether a worker of `team` in `run` has a job record that is not terminal. */
async function workerRuns(run: GroupRun, team: string): Promise<boolean> {
	for (const worker of run.members.filter((entry) => entry.role === "worker" && entry.team === team)) {
		const record = await readRecord(`${run.root}/.limen/jobs/${worker.id}`);
		if (record && !isTerminal(record.state)) {
			return true;
		}
	}
	return false;
}

/** Marks observed each delivery whose header the model's context shows in a tool result or a custom message, once. */
function onContext(pi: Pick<PiApi, "on">, { observed, seen }: Leases): void {
	pi.on(
		"context",
		recorded(async (raw: unknown, rawContext: unknown) => {
			const event = piEvent("context", raw);
			const current = await identities(piContext("context", rawContext, ["cwd"]));
			for (const message of event.messages) {
				if (message.role !== "toolResult" && message.role !== "custom") {
					continue;
				}
				for (const token of deliveryTokens(contentText(message.content))) {
					if (seen.has(token)) {
						continue;
					}
					for (const identity of current) {
						await observeBatch(identity, token, false);
						observed.set(`${identity.run.id}:${token}`, { identity, token });
					}
					seen.add(token);
				}
			}
		}),
	);
}

/**
 * Marks accepted each delivery a tool result or a custom message that ended holds; at the end of the model's answer,
 * marks processed every delivery its context showed, or releases them when the answer failed or was aborted.
 */
function onMessageEnd(pi: Pick<PiApi, "on">, { leased, observed }: Leases): void {
	pi.on(
		"message_end",
		recorded(async (raw: unknown, rawContext: unknown) => {
			const event = piEvent("message_end", raw);
			const context = piContext("message_end", rawContext, ["cwd"]);
			if (event.message.role === "toolResult" || event.message.role === "custom") {
				for (const token of deliveryTokens(contentText(event.message.content))) {
					for (const identity of await identities(context)) {
						await acceptTransport(identity, token);
					}
				}
				return;
			}
			if (event.message.role !== "assistant") {
				return;
			}
			const failed = event.message.stopReason === "error" || event.message.stopReason === "aborted";
			for (const entry of observed.values()) {
				if (failed) {
					await releaseBatch(entry.identity, entry.token);
				} else {
					await observeBatch(entry.identity, entry.token, true);
				}
				leased.delete(entry.token);
			}
			observed.clear();
		}),
	);
}

/** Releases every delivery the session still leases when it ends, which Pi awaits (E-22). */
function onShutdown(pi: Pick<PiApi, "on">, { leased, observed }: Leases): void {
	pi.on(
		"session_shutdown",
		recorded(async () => {
			for (const entry of leased.values()) {
				await releaseBatch(entry.identity, entry.token);
			}
			leased.clear();
			observed.clear();
		}),
	);
}
