// test/runtime/pi-contract.ts: Pi's types that fit the adapter pass; a wrong member or a missing package fails, named.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { installedVersion, PI } from "../../src/platform/engine-install.ts";
import { PI_PACKAGES, piContract } from "./pi-contract.ts";

/** The vendor copy of Pi 1.11.0 (D-055, R-274): local and untracked, so a fresh clone has none. */
const VENDOR = fileURLToPath(new URL("../../adrian-rebuild/input/vendor/pi-1.11.0", import.meta.url));

/** A package's manifest: an ES module whose types are `types.d.ts`. */
function manifest(name: string): string {
	return `${JSON.stringify({ name: `@earendil-works/${name}`, type: "module", types: "./types.d.ts" })}\n`;
}

const PI_AI = `export interface TextContent { type: "text"; text: string; textSignature?: string }
export interface ImageContent { type: "image"; data: string; mimeType: string }
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | JsonObject;
export type JsonObject = { [key: string]: JsonValue };
export interface ToolCall { type: "toolCall"; id: string; name: string; arguments: JsonObject }
export interface UserMessage { role: "user"; content: string | (TextContent | ImageContent)[] }
export interface AssistantMessage {
	role: "assistant";
	content: (TextContent | ToolCall)[];
	stopReason: "stop" | "error" | "aborted";
	errorMessage?: string;
}
export interface ToolResultMessage {
	role: "toolResult";
	toolCallId: string;
	toolName: string;
	content: (TextContent | ImageContent)[];
	isError: boolean;
}
export type Message = UserMessage | AssistantMessage | ToolResultMessage;
export interface ModelCost {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	tiers?: { input: number; output: number; cacheRead: number; cacheWrite: number; inputTokensAbove: number }[] | undefined;
}
export interface Model { id: string; name: string; provider: string; cost: ModelCost; contextWindow: number }
`;

const PI_AGENT_CORE = `import type { Message } from "@earendil-works/pi-ai";
export interface CustomAgentMessages {}
export type AgentMessage = Message | CustomAgentMessages[keyof CustomAgentMessages];
export type ThinkingLevel = "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
`;

/**
 * Pi's extension API in the shape of Pi 1.11.0, reduced to the members, events and fields that the adapter declares.
 * Its terminal UI comes from @earendil-works/pi-tui, which the fixture holds no more than the vendor copy does.
 */
const PI_CODING_AGENT = `import type { AgentMessage, ThinkingLevel } from "@earendil-works/pi-agent-core";
import type { ImageContent, JsonValue, Model, TextContent, ToolResultMessage } from "@earendil-works/pi-ai";
import type { Component, TUI } from "@earendil-works/pi-tui";
export declare class Theme {
	fg(color: "accent" | "dim" | "muted", text: string): string;
	bold(text: string): string;
}
export interface ReadonlyFooterDataProvider {
	getGitBranch(): string | null;
	getExtensionStatuses(): ReadonlyMap<string, string>;
}
export interface ContextUsage { tokens: number | null; contextWindow: number; percent: number | null }
export declare class ModelRegistry {
	getAll(): Model[];
	find(provider: string, modelId: string): Model | undefined;
}
export interface CompactionSummaryMessage { role: "compactionSummary"; summary: string; tokensBefore: number }
export interface CustomMessage {
	role: "custom";
	customType: string;
	content: string | (TextContent | ImageContent)[];
	display: boolean;
	details?: unknown;
	timestamp: number;
}
declare module "@earendil-works/pi-agent-core" {
	interface CustomAgentMessages { compactionSummary: CompactionSummaryMessage; custom: CustomMessage }
}
export interface SessionStartEvent { type: "session_start"; reason: "startup" | "reload" | "new" | "resume" | "fork" }
export interface SessionShutdownEvent { type: "session_shutdown"; reason: "quit" | "reload" }
export interface SessionCompactEvent { type: "session_compact"; reason: "manual" | "threshold" | "overflow"; willRetry: boolean }
export interface AgentStartEvent { type: "agent_start" }
export interface AgentEndEvent { type: "agent_end"; messages: AgentMessage[] }
export interface BeforeAgentStartUserEvent { type: "before_agent_start"; systemPrompt: string; prompt: string }
export interface BeforeAgentStartCustomEvent { type: "before_agent_start"; systemPrompt: string; message: { customType: string } }
export interface MessageStartEvent { type: "message_start"; message: AgentMessage }
export interface MessageEndEvent { type: "message_end"; message: AgentMessage }
export interface ContextEvent { type: "context"; messages: AgentMessage[] }
export interface ToolCallEvent { type: "tool_call"; toolCallId: string; toolName: string; input: Record<string, unknown> }
export interface ToolResultEvent {
	type: "tool_result";
	toolCallId: string;
	toolName: string;
	input: Record<string, unknown>;
	content: (TextContent | ImageContent)[];
	structuredContent?: JsonValue;
	isError: boolean;
}
export interface ToolResultEventResult {
	content?: (TextContent | ImageContent)[];
	structuredContent?: JsonValue;
	isError?: boolean;
}
export interface AgentSettledEvent { type: "agent_settled"; aborted: boolean }
export interface TurnEndEvent { type: "turn_end"; turnIndex: number; message: AgentMessage; toolResults: ToolResultMessage[] }
export interface CustomEntryDraft { type: "custom"; customType: string; data?: unknown }
export interface CustomMessageEntryDraft {
	type: "custom_message";
	customType: string;
	content: string | (TextContent | ImageContent)[];
	display: boolean;
	details?: unknown;
}
export type SessionBoundaryDraft = CustomEntryDraft | CustomMessageEntryDraft;
export interface BoundaryResult { entries?: SessionBoundaryDraft[]; continue?: boolean }
export interface AgentBeforeSettleEvent {
	type: "agent_before_settle";
	entries: SessionBoundaryDraft[];
	continue: boolean;
	outcome: "completed" | "aborted" | "error";
}
export type ExtensionEvent = SessionStartEvent | SessionShutdownEvent | SessionCompactEvent | BeforeAgentStartUserEvent
	| BeforeAgentStartCustomEvent | MessageStartEvent | MessageEndEvent | ContextEvent | ToolCallEvent | ToolResultEvent
	| AgentStartEvent | AgentEndEvent | AgentSettledEvent | TurnEndEvent | AgentBeforeSettleEvent;
export interface SessionMessageEntry { type: "message"; id: string; timestamp: string; message: AgentMessage }
export interface CustomMessageEntry {
	type: "custom_message";
	id: string;
	customType: string;
	content: string | (TextContent | ImageContent)[];
	display: boolean;
	timestamp: string;
}
export interface CustomEntry<T = unknown> { type: "custom"; id: string; timestamp: string; customType: string; data?: T }
export type SessionEntry = SessionMessageEntry | CustomMessageEntry | CustomEntry;
export type EntryRenderer<T = unknown> = (entry: CustomEntry<T>, options: { expanded: boolean }, theme: Theme) => Component | undefined;
export interface ExtensionUIContext {
	notify(message: string, type?: "info" | "warning" | "error"): void;
	setStatus(key: string, text: string | undefined): void;
	setFooter(factory: ((tui: TUI, theme: Theme, footerData: ReadonlyFooterDataProvider) => Component & { dispose?(): void }) | undefined): void;
}
export interface ExtensionContext {
	ui: ExtensionUIContext;
	cwd: string;
	sessionManager: { getSessionId(): string; getSessionFile(): string | undefined; buildContextEntries(): SessionEntry[]; getBranch(fromId?: string): SessionEntry[] };
	isIdle(): boolean;
	signal: AbortSignal | undefined;
	hasPendingMessages(): boolean;
	shutdown(): void;
	abort(): void;
	modelRegistry: ModelRegistry;
	model: Model | undefined;
	thinkingLevel?: ThinkingLevel;
	getContextUsage(): ContextUsage | undefined;
}
export interface ExtensionCommandContext extends ExtensionContext {
	waitForIdle(): Promise<void>;
	newSession(options?: { parentSession?: string; withSession?: (ctx: ReplacedSessionContext) => Promise<void> }): Promise<{ cancelled: boolean }>;
}
interface ReplacedSessionContext extends ExtensionCommandContext {
	sendMessage(message: Pick<CustomMessage, "customType" | "content" | "display" | "details">, options?: { triggerTurn?: boolean; deliverAs?: "steer" | "followUp" | "nextTurn" }): Promise<void>;
}
export interface SlashCommandInfo { name: string; description?: string; source: "extension" | "prompt" | "skill" }
export type ExtensionHandler<E, R = undefined> = (event: E, ctx: ExtensionContext) => Promise<R | void> | R | void;
export interface EventBus {
	emit(channel: string, data: unknown): void;
	on(channel: string, handler: (data: unknown) => void): () => void;
}
export interface ExtensionAPI {
	on(event: "session_start", handler: ExtensionHandler<SessionStartEvent>): () => void;
	on(event: "session_shutdown", handler: ExtensionHandler<SessionShutdownEvent>): () => void;
	on(event: "session_compact", handler: ExtensionHandler<SessionCompactEvent>): () => void;
	on(event: "before_agent_start", handler: ExtensionHandler<BeforeAgentStartUserEvent | BeforeAgentStartCustomEvent, { message?: Pick<CustomMessage, "customType" | "content" | "display" | "details">; systemPrompt?: string }>): () => void;
	on(event: "message_start", handler: ExtensionHandler<MessageStartEvent>): () => void;
	on(event: "message_end", handler: ExtensionHandler<MessageEndEvent, { message?: AgentMessage }>): () => void;
	on(event: "context", handler: ExtensionHandler<ContextEvent, { messages?: AgentMessage[] }>): () => void;
	on(event: "tool_call", handler: ExtensionHandler<ToolCallEvent, { block?: boolean; reason?: string }>): () => void;
	on(event: "tool_result", handler: ExtensionHandler<ToolResultEvent, ToolResultEventResult>): () => void;
	on(event: "agent_start", handler: ExtensionHandler<AgentStartEvent>): () => void;
	on(event: "agent_end", handler: ExtensionHandler<AgentEndEvent>): () => void;
	on(event: "agent_settled", handler: ExtensionHandler<AgentSettledEvent>): () => void;
	on(event: "turn_end", handler: ExtensionHandler<TurnEndEvent, { continue?: boolean }>): () => void;
	on(event: "agent_before_settle", handler: ExtensionHandler<AgentBeforeSettleEvent, BoundaryResult>): () => void;
	registerTool(tool: {
		name: string;
		label: string;
		description: string;
		parameters: object;
		execute(toolCallId: string, params: unknown, signal: unknown, onUpdate: unknown, ctx: ExtensionContext): Promise<{ content: (TextContent | ImageContent)[]; details: unknown }>;
	}): void;
	registerCommand(name: string, options: {
		description?: string;
		getArgumentCompletions?: (prefix: string) => { value: string; label: string }[] | null;
		handler: (args: string, ctx: ExtensionCommandContext) => Promise<void>;
	}): void;
	sendMessage(message: Pick<CustomMessage, "customType" | "content" | "display" | "details">, options?: { triggerTurn?: boolean; deliverAs?: "steer" | "followUp" | "nextTurn" }): void;
	sendUserMessage(content: string | (TextContent | ImageContent)[], options?: { deliverAs?: "steer" | "followUp"; expandPromptTemplates?: boolean }): void;
	appendEntry<T = unknown>(customType: string, data?: T): void;
	registerEntryRenderer<T = unknown>(customType: string, renderer: EntryRenderer<T>): void;
	getCommands(): SlashCommandInfo[];
	events: EventBus;
}
`;

/** The files of the fixture, by their path below its root: Pi's three packages in the layout of the vendor copy. */
const FIXTURE: Readonly<Record<string, string>> = {
	"pi-ai/package/package.json": manifest("pi-ai"),
	"pi-ai/package/types.d.ts": PI_AI,
	"pi-agent-core/package/package.json": manifest("pi-agent-core"),
	"pi-agent-core/package/types.d.ts": PI_AGENT_CORE,
	"pi-coding-agent/package/package.json": manifest("pi-coding-agent"),
	"pi-coding-agent/package/types.d.ts": PI_CODING_AGENT,
};

/** The fixture written to a temporary folder, with `change` applied to each file's text and `without` left out. */
async function fixture(
	t: TestContext,
	options: { readonly change?: (text: string) => string; readonly without?: string } = {},
): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-pi-types-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	for (const [path, text] of Object.entries(FIXTURE)) {
		if (options.without === undefined || !path.startsWith(`${options.without}/`)) {
			await mkdir(dirname(join(root, path)), { recursive: true });
			await writeFile(join(root, path), options.change ? options.change(text) : text);
		}
	}
	return root;
}

test("the contract passes Pi types that fit the adapter", async (t) => {
	assert.deepEqual(await piContract(await fixture(t)), []);
});

test("the contract fails Pi types in which a field the adapter reads has another type, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("toolCallId: string; toolName: string;", "toolCallId: string; toolName: number;"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("tool_call") && line.includes("toolName")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types that lack an event the adapter handles, and names the event", async (t) => {
	const types = await fixture(t, { change: (text) => text.replaceAll('"session_compact"', '"session_compacted"') });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes('"session_compact"')),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types that lack a context field the adapter reads, and names the field", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\tshutdown(): void;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionContext.shutdown checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-039: the communication hook tells by these entries whether a compaction removed the context message.
test("the contract fails Pi types whose session manager lacks buildContextEntries, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("; buildContextEntries(): SessionEntry[]", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("buildContextEntries")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose custom message entry lacks its custom type, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace('"custom_message";\n\tid: string;\n\tcustomType: string;', '"custom_message";\n\tid: string;'),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("custom_message.customType checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-051 Decision 4: the wake hook tells a wake entering a run by the custom type of its message_start.
test("the contract fails Pi types whose messages lack the custom message and its custom type, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("; custom: CustomMessage }", " }"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => /(?<!custom_)message\.customType checks nothing/.test(line)),
		diagnostics.join("\n\n"),
	);
});

// E-13: the option of the context message's send after a compaction depends on whether Pi retries the turn.
test("the contract fails Pi types whose session_compact lacks willRetry, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace('"overflow"; willRetry: boolean }', '"overflow" }'),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("session_compact.willRetry checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-043: the communication hook returns a result's structured content with its new content, or Pi drops it.
test("the contract fails Pi types whose tool_result lacks structuredContent, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace("[];\n\tstructuredContent?: JsonValue;\n\tisError: boolean;", "[];\n\tisError: boolean;"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("tool_result.structuredContent checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose tool_result handler result lacks structuredContent, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace("[];\n\tstructuredContent?: JsonValue;\n\tisError?: boolean;", "[];\n\tisError?: boolean;"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ToolResultEventResult.structuredContent checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-149: the steering hook sends a steer at the end of a turn only when the turn gave no tool result.
test("the contract fails Pi types whose turn_end lacks toolResults, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("; toolResults: ToolResultMessage[] }", " }"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("turn_end.toolResults checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-207: the group hook holds a team job's run only after a run whose last turn completed.
test("the contract fails Pi types whose agent_before_settle lacks outcome, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace('\tcontinue: boolean;\n\toutcome: "completed" | "aborted" | "error";\n', "\tcontinue: boolean;\n"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("agent_before_settle.outcome checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-207: the hold gives the batch with continue, which Pi reads from the handler's result to run one more turn.
test("the contract fails Pi types whose agent_before_settle result lacks continue, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace("{ entries?: SessionBoundaryDraft[]; continue?: boolean }", "{ entries?: SessionBoundaryDraft[] }"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("BoundaryResult.continue checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// T-32 (2), D-146 (1): the bridge view reads a tool call's name from the parts of a message the adapter declares.
test("the contract fails Pi types whose message parts lack name, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("id: string; name: string; arguments", "id: string; arguments"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("message.content.name checks nothing")),
		diagnostics.join("\n\n"),
	);
});

/**
 * A change of the fixture that makes its tool_call payload a union, as Pi 1.11.0 declares it: the call of the bash
 * tool, whose input is `any`, as a typebox type is where typebox is not vendored, and the call of a custom tool, whose
 * input has the type `custom`.
 */
function toolCallUnion(custom: string): (text: string) => string {
	const single =
		'export interface ToolCallEvent { type: "tool_call"; toolCallId: string; toolName: string; input: Record<string, unknown> }';
	const union = [
		'export interface BashToolCallEvent { type: "tool_call"; toolCallId: string; toolName: "bash"; input: any }',
		`export interface CustomToolCallEvent { type: "tool_call"; toolCallId: string; toolName: string; input: ${custom} }`,
		"export type ToolCallEvent = BashToolCallEvent | CustomToolCallEvent;",
	].join("\n");
	return (text) => text.replace(single, union);
}

// R-047 Decision 11: in a union, a member whose field is `any` makes the union's field `any`, so a field of a union
// payload counts as checked when one member gives it a type that checks something, and is named when none does.
test("the contract passes a union payload whose field one member types, and fails one whose every member's field is any, naming it", async (t) => {
	const typed = await piContract(await fixture(t, { change: toolCallUnion("Record<string, unknown>") }));
	const vacuous = await piContract(await fixture(t, { change: toolCallUnion("any") }));
	assert.deepEqual(
		[typed, vacuous.some((line) => line.includes("tool_call.input checks nothing"))],
		[[], true],
		[...typed, ...vacuous].join("\n\n"),
	);
});

// R-047 Open point 3: `eventsFit` assigns every member of a union payload to the adapter's event, so a custom member's
// input of another type fails the contract, although the union's field checks something.
test("the contract fails a union payload whose custom member's input is a string, on eventsFit", async (t) => {
	const diagnostics = await piContract(await fixture(t, { change: toolCallUnion("string") }));
	assert.ok(
		diagnostics.some((line) => line.includes("eventsFit")),
		diagnostics.join("\n\n"),
	);
});

// E-9, T-32 (1): the rate-limit event reaches a hook only on Pi's event bus, so the adapter declares it too.
test("the contract fails Pi types that lack the event bus the adapter declares, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\tevents: EventBus;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionAPI.events checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-129: the communication hook reads the catalog's rates through the context's model registry.
test("the contract fails Pi types whose context lacks the model registry, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\tmodelRegistry: ModelRegistry;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionContext.modelRegistry checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose catalog model lacks its provider, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("name: string; provider: string; ", "name: string; "),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("model.provider checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose catalog model lacks its cost, and names the field", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("cost: ModelCost; ", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("model.cost checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose cost tier lacks its threshold, and names the field", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("; inputTokensAbove: number }[]", " }[]") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("model.cost.tiers.inputTokensAbove checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose cost holds a rate of another type, on contextFits", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("\tcacheRead: number;\n\tcacheWrite", "\tcacheRead: string;\n\tcacheWrite"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("contextFits")),
		diagnostics.join("\n\n"),
	);
});

// The vendor copy lacks @earendil-works/pi-schema, which types a model's cost, so its cost is `any` there.
test("the contract passes a catalog model whose cost is any, as Pi's types give it without the schema package", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("cost: ModelCost; ", "cost: any; ") });
	assert.deepEqual(await piContract(types), []);
});

// R-125: the status line sets its footer through the UI, and draws the statuses that its factory's footer data gives.
test("the contract fails Pi types whose UI lacks setFooter, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace(/\tsetFooter\(.*\n/, "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionUIContext.setFooter checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose footer data lacks getExtensionStatuses, and names it", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("\tgetExtensionStatuses(): ReadonlyMap<string, string>;\n", ""),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ReadonlyFooterDataProvider.getExtensionStatuses checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose theme lacks fg, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace(/\tfg\(.*\n/, "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("Theme.fg checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-125: the status line counts the session's time from the first entry of its branch.
test("the contract fails Pi types whose session manager lacks getBranch, and names it", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("; getBranch(fromId?: string): SessionEntry[]", ""),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("sessionManager.getBranch checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose context lacks getContextUsage, and names it", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("\tgetContextUsage(): ContextUsage | undefined;\n", ""),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionContext.getContextUsage checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-207 Decision 4: the hold of a team's job gives way to a message in Pi's queue and to an aborted run.
test("the contract fails Pi types whose context lacks hasPendingMessages, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\thasPendingMessages(): boolean;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionContext.hasPendingMessages checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose context lacks signal, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\tsignal: AbortSignal | undefined;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionContext.signal checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-052, D-180: the handoff's command opens the new session through its context and sends the pointer through the new
// session's context; the hook's settle runs the command only when Pi lists it.
test("the contract fails Pi types whose command context lacks newSession, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace(/\tnewSession\(.*\n/, "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionCommandContext.newSession checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose command context lacks waitForIdle, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\twaitForIdle(): Promise<void>;\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionCommandContext.waitForIdle checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose new session's context lacks sendMessage, and names it", async (t) => {
	const types = await fixture(t, {
		change: (text) =>
			text.replace(/(interface ReplacedSessionContext extends ExtensionCommandContext \{\n)\tsendMessage\(.*\n/, "$1"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ReplacedSessionContext.sendMessage checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose API lacks getCommands, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("\tgetCommands(): SlashCommandInfo[];\n", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionAPI.getCommands checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-176: the communication hook appends a start's times as a custom entry at Pi's start (A-107).
test("the contract fails Pi types whose API lacks appendEntry, and names it", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("\tappendEntry<T = unknown>(customType: string, data?: T): void;\n", ""),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionAPI.appendEntry checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-073, E-24: the communication hook draws the footer and the question blocks through an entry renderer it registers.
test("the contract fails Pi types whose API lacks registerEntryRenderer, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace(/\tregisterEntryRenderer<.*\n/, "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("ExtensionAPI.registerEntryRenderer checks nothing")),
		diagnostics.join("\n\n"),
	);
});

// R-073: the hook reads the text of its own custom entries from their data, in the renderer and in the session's branch.
test("the contract fails Pi types whose custom entry lacks its data, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace("customType: string; data?: T }", "customType: string }"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("getBranch().data checks nothing")) &&
			diagnostics.some((line) => line.includes("EntryRenderer's entry.data checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose slash command lacks its source, and names the field", async (t) => {
	const types = await fixture(t, {
		change: (text) => text.replace('; source: "extension" | "prompt" | "skill" }', " }"),
	});
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("SlashCommandInfo.source checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types whose session manager lacks getSessionFile, and names it", async (t) => {
	const types = await fixture(t, { change: (text) => text.replace("; getSessionFile(): string | undefined", "") });
	const diagnostics = await piContract(types);
	assert.ok(
		diagnostics.some((line) => line.includes("sessionManager.getSessionFile checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types without the pi-ai package on the assertion that a compared type is not any", async (t) => {
	const diagnostics = await piContract(await fixture(t, { without: "pi-ai" }));
	assert.ok(
		diagnostics.some((line) => line.includes("message_end.message checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract fails Pi types without the pi-agent-core package on the assertion that a compared type is not any", async (t) => {
	const diagnostics = await piContract(await fixture(t, { without: "pi-agent-core" }));
	assert.ok(
		diagnostics.some((line) => line.includes("context.messages checks nothing")),
		diagnostics.join("\n\n"),
	);
});

test("the contract passes the real types of Pi 1.11.0 in the vendor copy", {
	skip: existsSync(VENDOR)
		? false
		: "no vendor copy of Pi at adrian-rebuild/input/vendor/pi-1.11.0; a fresh clone has none",
}, async () => {
	// T-32 (3): the types compared are those of the version Limen declares, so a new declaration fails here first.
	assert.deepEqual(
		PI_PACKAGES.map((name) => installedVersion(join(VENDOR, name, "package"))),
		PI_PACKAGES.map(() => PI.version),
	);
	assert.deepEqual(await piContract(VENDOR), []);
});
