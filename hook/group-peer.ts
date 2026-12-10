import { mkdir, rm, utimes } from "node:fs/promises";
import { atomicWrite } from "../src/atomic-write.ts";
import { transport } from "../src/config.ts";
import type { GroupIdentity } from "../src/job/group-cabinet.ts";
import { groupIdentity, runs } from "../src/job/group-cabinet.ts";
import { acceptBatch, acceptTransport, observeBatch, releaseBatch } from "../src/job/group-events.ts";
import { SESSION_ID } from "../src/job/job.ts";
import { repoRoot } from "../src/project/git.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import { type PiApi, type PiContext, type PiPart, piContext, piEvent, recorded } from "../src/runtime/pi-api.ts";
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

/**
 * Peer data stays in tool/custom messages. Never use owner steering for group delivery. A session whose set excludes
 * the hook (src/runtime/hook-set.ts: a coordinator with the group module off, a job that is no group's member) gets
 * nothing from it: the factory returns before it registers a handler, so it writes no lead file and starts no timer
 * (A-082, seat step 4.7).
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split pending: hook factory, handlers share its state
export default function groupPeer(pi: Pick<PiApi, "on" | "sendMessage">): void {
	markHookStart("group-peer");
	if (!ownHooks(process.cwd()).includes("group-peer")) {
		return;
	}
	let leadRoot: string | undefined;
	let leadSession: string | undefined;
	let timer: NodeJS.Timeout | undefined;
	let sweeping = false;
	const observed = new Map<string, { identity: GroupIdentity; token: string }>();
	const leased = new Map<string, { identity: GroupIdentity; token: string }>();
	const seenTokens = new Set<string>();
	const identities = async (context: Pick<PiContext, "cwd">): Promise<GroupIdentity[]> => {
		const member = await groupIdentity(context.cwd);
		if (member) {
			return [member];
		}
		if (!leadRoot || !leadSession) {
			return [];
		}
		return (await runs(leadRoot))
			.filter((run) => !run.closed && run.lead === leadSession)
			.map((run) => ({ run, recipient: `lead-${leadSession}` }));
	};
	pi.on(
		"session_start",
		recorded(async (_event: unknown, rawContext: unknown) => {
			if (transport("LIMEN_JOB") === "1") {
				return;
			}
			const context = piContext("session_start", rawContext, ["cwd", "sessionManager", "ui"]);
			try {
				leadRoot = repoRoot(context.cwd);
			} catch {
				return;
			}
			leadSession = context.sessionManager.getSessionId();
			if (!SESSION_ID.test(leadSession)) {
				return;
			}
			const registration = `${leadRoot}/.limen/group-leads/${leadSession}`;
			await mkdir(`${leadRoot}/.limen/group-leads`, { recursive: true });
			await atomicWrite(registration, `${process.pid}\n`);
			const deliver = async () => {
				for (const identity of await identities(context)) {
					if ([...leased.values()].some((entry) => entry.identity.run.id === identity.run.id)) {
						continue;
					}
					const batch = await acceptBatch(identity, Date.now(), "skip");
					if (!batch) {
						continue;
					}
					leased.set(batch.token, { identity, token: batch.token });
					try {
						// nextTurn parks idle Pi messages even with triggerTurn; followUp wakes idle leads without steering busy ones.
						pi.sendMessage(
							{ customType: "limen-group-progress", content: batch.text, display: true },
							{ deliverAs: "followUp", triggerTurn: true },
						);
						await acceptTransport(identity, batch.token);
					} catch (error) {
						await releaseBatch(identity, batch.token);
						leased.delete(batch.token);
						throw error;
					}
				}
			};
			const sweep = () => {
				if (sweeping) {
					return;
				}
				sweeping = true;
				void deliver()
					// The registration's mtime is the heartbeat that `group start` and the finish path read; only a completed sweep refreshes it.
					// A removed registration stays removed: its absence is the signal that this pane is not the lead.
					.then(() => utimes(registration, new Date(), new Date()).catch(() => {}))
					.catch((error: unknown) =>
						context.ui.notify(`group delivery requires inspection: ${String(error)}`, "warning"),
					)
					.finally(() => {
						sweeping = false;
					});
			};
			timer = setInterval(sweep, 1_000);
			timer.unref();
		}),
	);
	// Pi 1.5.1 rethrows an error of a tool_call handler and blocks the call, unlike every other event's handler. Outside a
	// group the handler reads nothing, so it can block nothing; inside a group a payload of the wrong shape makes the
	// guard throw and so blocks every tool call of the member, not only `task`.
	// The block reads the group variable of Pi's process and one tool's name, a mistake guard, not a boundary (A-029): a
	// member can start an agent through Bash, which no tool name shows. No state condition refuses in its place, since
	// one account's processes can reach each other's files and variables, which G2 accepts.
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
			// Pi drops the structured content of a result whose content a handler replaced alone (Pi 1.5.1's
			// core/extensions/types.d.ts:1129-1140), so the handler returns it beside the new content (R-043 Decision 10).
			const { structuredContent } = event;
			return structuredContent === undefined ? { content: patches } : { content: patches, structuredContent };
		}),
	);
	pi.on(
		"context",
		recorded(async (raw: unknown, rawContext: unknown) => {
			const event = piEvent("context", raw);
			const current = await identities(piContext("context", rawContext, ["cwd"]));
			for (const message of event.messages) {
				if (message.role !== "toolResult" && message.role !== "custom") {
					continue;
				}
				const text =
					typeof message.content === "string"
						? message.content
						: (message.content ?? []).map((part) => part.text ?? "").join("\n");
				for (const token of deliveryTokens(text)) {
					if (seenTokens.has(token)) {
						continue;
					}
					for (const identity of current) {
						await observeBatch(identity, token, false);
						observed.set(`${identity.run.id}:${token}`, { identity, token });
					}
					seenTokens.add(token);
				}
			}
		}),
	);
	pi.on(
		"message_end",
		recorded(async (raw: unknown, rawContext: unknown) => {
			const event = piEvent("message_end", raw);
			const context = piContext("message_end", rawContext, ["cwd"]);
			if (event.message.role === "toolResult" || event.message.role === "custom") {
				const text =
					typeof event.message.content === "string"
						? event.message.content
						: (event.message.content ?? []).map((part) => part.text ?? "").join("\n");
				for (const token of deliveryTokens(text)) {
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
	pi.on(
		"session_shutdown",
		recorded(async () => {
			clearInterval(timer);
			for (const entry of leased.values()) {
				await releaseBatch(entry.identity, entry.token);
			}
			leased.clear();
			observed.clear();
			if (leadRoot && leadSession) {
				await rm(`${leadRoot}/.limen/group-leads/${leadSession}`, { force: true });
			}
		}),
	);
}
