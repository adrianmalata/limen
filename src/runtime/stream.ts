import { parseJson } from "../boundary.ts";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";

export type Activity = "think" | "tool" | "wait";
/**
 * One event of Pi's `--mode json` stream as the wrapper reads it. A tool's start (`tool`) and its end (`activity`
 * `wait`) carry `id`, the call's `toolCallId`, when Pi sends it as a non-empty string: Pi runs the tools of one message
 * at once (E-19), so only the id tells which call ended (R-108).
 */
export type StreamEvent =
	| { readonly kind: "log"; readonly line: string }
	| { readonly kind: "assistant"; readonly text: string; readonly stopReason?: string }
	| { readonly kind: "tool"; readonly name: string; readonly detail?: string; readonly id?: string }
	| { readonly kind: "activity"; readonly name: Activity; readonly id?: string };
/** The name of Pi's stream in a typed error of its parse, which no reader sees: such a line is a log line. */
const STREAM = "the engine's stream";
/**
 * The parser of Pi's stream, line by line. A line that is no JSON, also one that starts with `{`, is a log line: the
 * parse's typed error is the value that says so (T-27 (2), R-236).
 */
export function createStreamParser(): { push(chunk: string): StreamEvent[]; flush(): StreamEvent[] } {
	let buffer = "";
	const take = (line: string): StreamEvent | undefined => {
		const trimmed = line.trim();
		if (!trimmed) {
			return;
		}
		const event = trimmed.startsWith("{") ? parseJson(STREAM, trimmed, (value) => value) : undefined;
		return event === undefined || event instanceof LimenError ? { kind: "log", line: trimmed } : interpret(event);
	};
	return {
		push(chunk) {
			buffer += chunk;
			const lines = buffer.split(/\r?\n/);
			buffer = lines.pop() ?? "";
			return compact(lines.map(take));
		},
		flush() {
			const event = take(buffer);
			buffer = "";
			return event ? [event] : [];
		},
	};
}
function interpret(event: unknown): StreamEvent | undefined {
	if (!event || typeof event !== "object" || !("type" in event)) {
		return;
	}
	const tool = "toolName" in event && typeof event.toolName === "string" ? event.toolName.trim() : "";
	if (event.type === "tool_execution_start" && tool) {
		const detail = "args" in event ? toolDetail(event.args) : "";
		return { kind: "tool", name: tool, ...(detail ? { detail } : {}), ...callId(event) };
	}
	if (event.type === "tool_execution_end") {
		return { kind: "activity", name: "wait", ...callId(event) };
	}
	if (event.type === "message_end") {
		const message = "message" in event ? event.message : undefined;
		if (!message || typeof message !== "object" || !("role" in message) || message.role !== "assistant") {
			return { kind: "activity", name: "think" };
		}
		const text = assistantText(message),
			stopReason = assistantStopReason(message);
		return { kind: "assistant", text, ...(stopReason ? { stopReason } : {}) };
	}
	if (
		event.type === "agent_start" ||
		event.type === "turn_start" ||
		event.type === "message_start" ||
		event.type === "message_update"
	) {
		return { kind: "activity", name: "think" };
	}
}
export function assistantText(message: unknown): string {
	if (!message || typeof message !== "object" || !("role" in message) || message.role !== "assistant") {
		return "";
	}
	if (!("content" in message) || !Array.isArray(message.content)) {
		return "";
	}
	return message.content
		.flatMap((part) =>
			part &&
			typeof part === "object" &&
			"type" in part &&
			part.type === "text" &&
			"text" in part &&
			typeof part.text === "string"
				? [part.text]
				: [],
		)
		.join("")
		.trim();
}
export function assistantStopReason(message: unknown): string {
	if (!message || typeof message !== "object" || !("role" in message) || message.role !== "assistant") {
		return "";
	}
	const reason =
		"stopReason" in message && (message.stopReason === "error" || message.stopReason === "aborted")
			? message.stopReason
			: "";
	const detail =
		reason && "errorMessage" in message && typeof message.errorMessage === "string"
			? message.errorMessage.replace(/\s+/g, " ").trim()
			: "";
	return detail ? `${reason}: ${detail}` : reason;
}
/**
 * A tool call's text: its name, and its detail after a space when it has one. The job log and the stall's detail name a
 * call by it, so both say the same (R-108, T-25 (2)).
 */
export function toolCallText(event: Extract<StreamEvent, { readonly kind: "tool" }>): string {
	return event.detail ? `${event.name} ${event.detail}` : event.name;
}
/** The `id` of a tool's start or end: the call's `toolCallId` when Pi sends a non-empty string (R-108), else none. */
function callId(event: object): { readonly id?: string } {
	return "toolCallId" in event && typeof event.toolCallId === "string" && event.toolCallId
		? { id: event.toolCallId }
		: {};
}
function toolDetail(args: unknown): string {
	if (!args || typeof args !== "object") {
		return "";
	}
	for (const key of ["command", "path", "file_path"]) {
		const value = (args as Record<string, unknown>)[key];
		if (typeof value === "string") {
			return value.trim().replace(/\s+/g, " ").slice(0, limitValue("tool-detail-characters"));
		}
	}
	return "";
}
function compact(events: Array<StreamEvent | undefined>): StreamEvent[] {
	return events.filter((event): event is StreamEvent => event !== undefined);
}
