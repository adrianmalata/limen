// The group hook of a group's member (A-069, A-082): it appends the member's deliveries of its group's events to its
// tool results, marks each accepted, observed and processed by its token, and blocks Pi's `task` tool. Only a member's
// session holds it (src/runtime/hook-set.ts): the lead is the project's registered coordinator, which hears its group
// once, by the project's wake of the wake hook, so no coordinator's session registers a lead, starts a timer or gets a
// delivery (A-080, D-122 (2), R-206 Change 4).
import { transport } from "../src/config.ts";
import type { GroupIdentity } from "../src/job/group-cabinet.ts";
import { groupIdentity } from "../src/job/group-cabinet.ts";
import { acceptBatch, acceptTransport, observeBatch, releaseBatch } from "../src/job/group-events.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import {
	type PiApi,
	type PiContext,
	type PiMessage,
	type PiPart,
	piContext,
	piEvent,
	recorded,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";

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
 * The deliveries of a member's session: those a tool result carries, until an answer of the model follows them; those
 * the model's context showed, by group and token; and every token the context showed once.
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
	onToolCall(pi);
	onToolResult(pi, leases);
	onContext(pi, leases);
	onMessageEnd(pi, leases);
	onShutdown(pi, leases);
}

/**
 * Pi 1.5.1 rethrows an error of a tool_call handler and blocks the call, unlike every other event's handler. Outside a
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
 * content of a result whose content a handler replaced alone (Pi 1.5.1's core/extensions/types.d.ts:1129-1140), so the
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
