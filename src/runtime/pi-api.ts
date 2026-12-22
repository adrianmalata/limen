// The one declaration of the Pi API that Limen's hooks use (T-32 (1)): the members of `pi` they call, the payload of
// each event whose fields they read, the fields of the context, what the status line that a hook sets through Pi's
// `setFooter` reads, what an entry renderer that draws the footer or a question's block reads (R-073), and what a
// handler of a run's end gives Pi to append (R-207). A handler, the status line's factory and an entry renderer get
// Pi's values unchecked and read them only through a guard here, which returns the value itself or throws BAD_DATA
// naming the place and the field (T-27 (2), D-055 (2)). Pi reports a handler's error as an extension error, except at
// `tool_call`, where it rethrows the error and blocks the tool call, and in a tool, whose error becomes an error tool
// result; both reach only the model. So every hook registers each handler, tool and command through `recorded`, which
// writes a guard's refusal where Limen reads it before the error reaches Pi (T-32 (4)): in a job, its record, whose end
// it makes `failed`, kind `engine-error`; in a coordinator's session, the refusal file of its process, which
// `limen status` names. The contract of test/runtime/pi-contract.test.ts compiles these declarations against Pi
// 1.11.0's own types (D-055 (1)), so that they cannot drift from Pi unseen. The source lines the comments name are that
// version's, below `dist/` of its pi-coding-agent package unless the comment names pi-ai or pi-agent-core.
import { join } from "node:path";
import { at, refusedValue } from "../boundary.ts";
import { transport } from "../config.ts";
import { writeCoordinatorRefusal } from "../integrations/coordinator-refusals.ts";
import { type Refusal as RecordedRefusal, recordRefusal } from "../job/record.ts";
import { LimenError } from "../outcome.ts";

/** A text part of a tool result. */
export type PiText = { readonly type: "text"; readonly text: string };
/** An image part of a tool result. */
export type PiImage = { readonly type: "image"; readonly data: string; readonly mimeType: string };
/** A part of a tool result: Pi's tool content is text and images only. */
export type PiPart = PiText | PiImage;
/** A part of a message: text, an image, thinking or a tool call, of which only text carries `text`, always. */
export type PiMessagePart = {
	readonly type: string;
	readonly text?: string;
	/** The id of a tool call, which its tool result names (pi-ai `ToolCall`, `types.d.ts:291-294`). */
	readonly id?: string;
	/** The tool a tool call runs (pi-ai `ToolCall`, `types.d.ts:291-294`). */
	readonly name?: string;
};
/**
 * A message of the session or of a model call: the owner's, the model's, a tool result, a compaction summary, or a
 * custom message such as a wake. src/runtime/bridge-view.ts reads the model call's messages in this form too.
 */
export type PiMessage = {
	readonly role: string;
	/**
	 * The type of a custom message (`CustomMessage`, `core/messages.d.ts`), of role `custom`, which a hook sent, such as
	 * a wake's `limen-wake` (E-16); Pi gives it in a message_start of every such message a run takes in.
	 */
	readonly customType?: string;
	readonly content?: string | readonly PiMessagePart[];
	readonly stopReason?: string;
	readonly errorMessage?: string;
	/**
	 * The text of a compaction or a branch summary (`CompactionSummaryMessage`, `BranchSummaryMessage`,
	 * `core/messages.d.ts:42-53`).
	 */
	readonly summary?: string;
	/** The id of the tool call a tool result answers (pi-ai `ToolResultMessage`, `types.d.ts:453-456`). */
	readonly toolCallId?: string;
	/** The tool whose result a tool result is (pi-ai `ToolResultMessage`, `types.d.ts:453-456`). */
	readonly toolName?: string;
};

/** `before_agent_start`: a run starts from a prompt, which has `prompt`, or from a custom message, which has none. */
export type PiStartEvent = { readonly prompt?: string; readonly systemPrompt: string };
const SESSION_STARTS = ["startup", "reload", "new", "resume", "fork"] as const;
/**
 * `session_start`: why the session started: Pi's start, a continued session's too, `/reload`, `/new`, a resume, a
 * fork.
 */
export type PiSessionStartEvent = { readonly reason: (typeof SESSION_STARTS)[number] };
const COMPACTIONS = ["manual", "threshold", "overflow"] as const;
/** `session_compact`: what compacted the context, and whether Pi retries the turn an overflow ended (E-13). */
export type PiCompactEvent = { readonly reason: (typeof COMPACTIONS)[number]; readonly willRetry: boolean };
/** `message_start` and `message_end`. */
export type PiMessageEvent = { readonly message: PiMessage };
/** `context`: the messages of the next model call. */
export type PiContextEvent = { readonly messages: readonly PiMessage[] };
/** `tool_call`: a tool call before it runs, with its input, whose fields are the tool's own. */
export type PiToolCallEvent = { readonly toolName: string; readonly input: Readonly<Record<string, unknown>> };
/**
 * The input of a call of Pi's bash tool that a hook reads: its command and its optional timeout in seconds, which has
 * no default (`core/tools/bash.d.ts:6-9`). Pi validates both before its `tool_call` handlers run
 * (`pi-agent-core/dist/agent-loop.js:497-503`); the guard here checks only the command, so the timeout is any value,
 * which the coordinator's bound reads as one it may replace (src/runtime/mistake-guard.ts). A hook writes the timeout
 * only through `setBashTimeout`.
 */
export type PiBashInput = { readonly command: string; readonly timeout?: unknown };
/** A JSON value, as Pi's `JsonValue` (pi-ai `types.d.ts:341`): what a tool's structured content may be. */
export type PiJson = null | boolean | number | string | readonly PiJson[] | { readonly [key: string]: PiJson };
/**
 * `tool_result`: a tool call after it ran. A tool that declares an output schema also gives its structured content,
 * which Pi drops when a handler replaces the content without returning it (`core/extensions/types.d.ts:1160-1171`).
 */
export type PiToolResultEvent = {
	readonly toolName: string;
	readonly input: Readonly<Record<string, unknown>>;
	readonly content: readonly PiPart[];
	readonly structuredContent?: PiJson;
	readonly isError: boolean;
};
/**
 * `turn_end`: a turn's model message and the results of its tool calls, none when the message made no tool call
 * (`core/extensions/types.d.ts:879-886`).
 */
export type PiTurnEndEvent = { readonly message: PiMessage; readonly toolResults: readonly PiMessage[] };
const OUTCOMES = ["completed", "aborted", "error"] as const;
/**
 * A draft of an entry that a handler of a run's end gives Pi to append (`SessionBoundaryDraft`,
 * `core/extensions/types.d.ts:804-829`), as a hook reads another handler's: by its type alone.
 */
export type PiBoundaryDraft = { readonly type: string };
/**
 * `agent_before_settle`, which Pi awaits at the end of a run before it settles (`core/extensions/types.d.ts:837-850`,
 * `core/agent-session.js:1707-1729`): how the run's last turn ended, the drafts the handlers before this one gave, and
 * whether one of them asked for one more turn.
 */
export type PiBeforeSettleEvent = {
	readonly outcome: (typeof OUTCOMES)[number];
	readonly entries: readonly PiBoundaryDraft[];
	readonly continue: boolean;
};

/** The payload of each event whose fields a hook reads, by the event's name. */
export type PiEvents = {
	readonly session_start: PiSessionStartEvent;
	readonly session_compact: PiCompactEvent;
	readonly before_agent_start: PiStartEvent;
	readonly message_start: PiMessageEvent;
	readonly message_end: PiMessageEvent;
	readonly context: PiContextEvent;
	readonly tool_call: PiToolCallEvent;
	readonly tool_result: PiToolResultEvent;
	readonly turn_end: PiTurnEndEvent;
	readonly agent_before_settle: PiBeforeSettleEvent;
};

/** The events a hook handles, those whose payload it does not read included. */
export type PiEventName = keyof PiEvents | "session_shutdown" | "agent_start" | "agent_end" | "agent_settled";

/** A custom message that a hook sends or returns: the context message, the turn cue, a group's progress. */
export type PiCustomMessage = { readonly customType: string; readonly content: string; readonly display: boolean };
/**
 * How `sendMessage` delivers a custom message (`core/extensions/types.d.ts:356-359`): with none, Pi appends it at once
 * while the session is idle and steers it into the next request while a run is active; `triggerTurn: false` holds it to
 * the end of the active turn; `triggerTurn: true` starts a run when idle; `deliverAs` picks the queue of an active run.
 */
export type PiSendOptions = {
	readonly triggerTurn?: boolean;
	readonly deliverAs?: "steer" | "followUp" | "nextTurn";
};
/** What a `before_agent_start` handler returns: a message for this run. */
export type PiStartResult = { readonly message: PiCustomMessage };
/**
 * An entry of the session's compaction-aware context (`core/session-manager.d.ts:109-128`): of a custom message entry,
 * a message a hook sent, a hook reads its `customType` and `content`; of any other entry only its `type`.
 */
export type PiContextEntry = {
	readonly type: string;
	readonly customType?: string;
	readonly content?: string | readonly PiMessagePart[];
};
/** What a `tool_call` handler returns to block the call. */
export type PiBlock = { readonly block: boolean; readonly reason: string };
/** What a `tool_result` handler returns to change the result's content, with the structured content it keeps. */
export type PiToolResultPatch = { readonly content: PiPart[]; readonly structuredContent?: PiJson };
/**
 * A custom message that a handler of a run's end adds to the session (`CustomMessageEntryDraft`,
 * `core/extensions/types.d.ts:809-815`). Pi appends it with no message_end of its own (`core/agent-session.js:680-705`,
 * `:736-742`), so a hook sees it first in the next call's `context`, where it stands as `user` (E-11).
 */
export type PiCustomMessageDraft = {
	readonly type: "custom_message";
	readonly customType: string;
	readonly content: string;
	readonly display: boolean;
};
/**
 * What an `agent_before_settle` handler returns (`BoundaryResult`, `core/extensions/types.d.ts:843-846`): the entries
 * Pi appends in place of those the event gave (`core/extensions/runner.js:774-794`), and whether the run takes one more
 * turn, which it does when the context then ends in no model message.
 */
export type PiBoundaryResult = { readonly entries?: PiCustomMessageDraft[]; readonly continue?: boolean };

/** The context's UI. */
export type PiUi = {
	notify(message: string, level: "info" | "warning"): void;
	setStatus(key: string, text: string | undefined): void;
};
/** The terminal UI as the status line uses it (pi-tui `TUI`): a request to draw again. */
export type PiTui = { requestRender(): void };
/** The theme as the status line uses it (`modes/interactive/theme/theme.d.ts:69`): text in Pi's dim colour. */
export type PiTheme = { fg(color: "dim", text: string): string };
/**
 * What only the status line gets from Pi (`core/footer-data-provider.d.ts:38`): the status text that each hook set
 * with `setStatus`, by its key, which Pi's own status line shows on a line of its own.
 */
export type PiFooterData = { getExtensionStatuses(): ReadonlyMap<string, string> };
/** The three values Pi gives the status line's factory, as `piFooterParts` checks them. */
export type PiFooterParts = { readonly tui: PiTui; readonly theme: PiTheme; readonly footerData: PiFooterData };
/**
 * The status line as Pi draws it (pi-tui `Component`, with `dispose`): its lines at a width, a cache reset, its end.
 * From Pi 1.6.0 `Component` gives `readonly string[]`, since Pi's `Container` keeps the array it got (Pi's CHANGELOG),
 * so each render makes a new one.
 */
export type PiFooter = { render(width: number): string[]; invalidate(): void; dispose(): void };
/**
 * What makes the status line: Pi calls it at once, inside `setFooter`, with its terminal UI, its theme and the status
 * line's data (`core/extensions/types.d.ts:128-130`), which arrive unchecked, so the factory reads them only through
 * `piFooterParts`.
 */
export type PiFooterFactory = (tui: unknown, theme: unknown, footerData: unknown) => PiFooter;
/**
 * The context's UI as a hook sets the status line through Pi's `setFooter` (`core/extensions/types.d.ts:128`). Pi's UI
 * has it in every mode, a no-op where no terminal draws, but only the status line sets one, so it stands apart from
 * `PiUi`, and the hooks that only notify or set a status do not check it.
 */
export type PiFooterUi = { setFooter(factory: PiFooterFactory | undefined): void };
/**
 * What an entry renderer gives Pi to draw in the chat (pi-tui `Component`): its lines at a width, in a new array at
 * each render as the status line's (`PiFooter`), and a cache reset.
 */
export type PiComponent = { render(width: number): string[]; invalidate(): void };
/**
 * What draws the custom entries of one type in the chat (`EntryRenderer`, `core/extensions/types.d.ts:1243`): Pi calls
 * it synchronously with the entry, the render options and its theme, which arrive unchecked, so a renderer reads the
 * entry only through `piEntryData`; what it throws, Pi draws in the entry's place
 * (`modes/interactive/components/custom-entry.js:41-48`). Pi draws nothing for an entry whose renderer gives none.
 */
export type PiEntryRenderer = (entry: unknown, options: unknown, theme: unknown) => PiComponent | undefined;
/** A custom entry as an entry renderer gets it (`CustomEntry`, `core/session-manager.d.ts:81-85`). */
export type PiCustomEntry = { readonly customType: string; readonly data?: unknown };
/**
 * The data a hook keeps in a custom entry it draws (R-073): the entry's text, and of a question's block entry the
 * question's number, as `piEntryData` reads it.
 */
export type PiEntryData = { readonly text: string; readonly id?: string };
/**
 * The members of the context's session manager that a hook calls: the session's id, and the active, compaction-aware
 * entries, by which a hook tells whether a message it sent is still in the model's context.
 */
export type PiSessionManager = { getSessionId(): string; buildContextEntries(): readonly PiContextEntry[] };
/** An entry of the session's branch as a hook reads it: when Pi wrote it (`core/session-manager.d.ts:17-22`). */
export type PiBranchEntry = { readonly timestamp: string };
/**
 * An entry of the session's branch as the communication hook reads every one (R-073): when Pi wrote it and its type, of
 * a message entry its message, which the rule of an owner message reads (T-16), and of a custom entry its custom type
 * and its data (`core/session-manager.d.ts:17-85`).
 */
export type PiSessionEntry = PiBranchEntry & {
	readonly type: string;
	readonly message?: PiMessage;
	readonly customType?: string;
	readonly data?: unknown;
};
/**
 * The session manager as the status line reads the session's branch, its first entry to the current one
 * (`core/session-manager.d.ts:329`); apart from `PiSessionManager`, so the hooks that read the session's id and its
 * context do not check it.
 */
export type PiSessionBranch = { getBranch(): readonly PiBranchEntry[] };
/** The session's model as the status line names it (pi-ai `Model`, `dist/types.d.ts:671-673`). */
export type PiCurrentModel = { readonly id: string; readonly name: string };
/**
 * The session manager as the handoff names the session's file (`core/session-manager.d.ts:265`), none for a session Pi
 * keeps in memory; apart from `PiSessionManager`, as `PiSessionBranch` is, so the other hooks do not check it.
 */
export type PiSessionFile = { getSessionFile(): string | undefined };
/**
 * How much of the model's window the context uses (`core/extensions/types.d.ts:223-229`): a percent, null while Pi
 * cannot tell, as right after a compaction.
 */
export type PiContextUsage = { readonly percent: number | null };
/** A model's rates in dollars per million tokens (pi-ai `ModelCostRates`, `dist/providers/model-schema.d.ts:24-29`). */
export type PiCostRates = {
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
};
/** Rates that apply to a call of more than `inputTokensAbove` input tokens (pi-ai `ModelCostTier`). */
export type PiCostTier = PiCostRates & { readonly inputTokensAbove: number };
/** A model's cost: its base rates and its tiers, when it has any (pi-ai `ModelCost`, `model-schema.d.ts:37-50`). */
export type PiModelCost = PiCostRates & { readonly tiers?: readonly PiCostTier[] | undefined };
/** A model of Pi's catalog as the price capture reads it (pi-ai `BaseModel`, `dist/types.d.ts:670-690`). */
export type PiModel = { readonly provider: string; readonly id: string; readonly cost: PiModelCost };
/** The context's model registry (`core/model-registry.d.ts:27`): every model Pi knows, its catalog's included. */
export type PiModelRegistry = { getAll(): readonly PiModel[] };
/** An abort signal as a hook reads it: whether the run was aborted. */
export type PiAbortSignal = { readonly aborted: boolean };
/** The fields of the context that a hook reads, in a handler, a command, a tool or the status line. */
export type PiContext = {
	readonly cwd: string;
	isIdle(): boolean;
	/**
	 * The abort signal of the agent's loop that runs now (`core/extensions/types.d.ts:265-266`,
	 * `core/agent-session.js:3013`); none when no loop runs, as at a run's end (`pi-agent-core/dist/agent.js:220-222`).
	 */
	readonly signal: PiAbortSignal | undefined;
	/**
	 * Whether a steer or a follow-up of the owner waits in Pi's queue (`core/extensions/types.d.ts:269-270`,
	 * `core/agent-session.js:2150-2152`, `:3021`); a custom message that a hook queued is not counted.
	 */
	hasPendingMessages(): boolean;
	readonly sessionManager: PiSessionManager;
	readonly ui: PiUi;
	shutdown(): void;
	/** The catalog whose rates the communication hook copies into the seat's price file (R-129). */
	readonly modelRegistry: PiModelRegistry;
	/** The session's model, none before one is chosen, which the status line names (A-047). */
	readonly model: PiCurrentModel | undefined;
	/** The session's thinking level, when the runtime gives one, which the status line shows beside the model. */
	readonly thinkingLevel?: string | undefined;
	/** How much of the model's window the context uses, which the status line shows; none without a model. */
	getContextUsage(): PiContextUsage | undefined;
};

/**
 * Whether a new session opened: a `session_before_switch` handler can cancel it (`core/extensions/types.d.ts:318-324`).
 */
export type PiNewSessionResult = { readonly cancelled: boolean };
/**
 * What a new session starts with (`core/extensions/types.d.ts:318-324`): the file of the session it continues, and the
 * work that runs in it once it started, which gets the new session's context unchecked, as a handler gets its own.
 */
export type PiNewSession = {
	readonly parentSession?: string;
	readonly withSession?: (context: unknown) => Promise<void>;
};
/**
 * The members that only a command's context has (`ExtensionCommandContext`, `core/extensions/types.d.ts:312-349`): a
 * wait until the session is idle, and a new session, which tears this one down, so that a command reads its own
 * context no more once one opened (`core/extensions/runner.js:489-498`).
 */
export type PiCommandContext = {
	waitForIdle(): Promise<void>;
	newSession(options?: PiNewSession): Promise<PiNewSessionResult>;
};
/**
 * The new session's context that `withSession` gets (`ReplacedSessionContext`, `core/extensions/types.d.ts:355-364`),
 * as a hook sends a custom message into the new session through it.
 */
export type PiReplacedContext = { sendMessage(message: PiCustomMessage, options?: PiSendOptions): Promise<void> };
/**
 * A slash command of the session as `pi.getCommands()` lists it (`core/slash-commands.d.ts:2-7`): the name Pi runs it
 * by, which has a suffix when two extensions registered one name (`core/extensions/runner.js:585-596`), and where it
 * comes from: `extension`, `prompt` or `skill`.
 */
export type PiSlashCommand = { readonly name: string; readonly source: string };

/** One completion of a command's argument. */
export type PiCompletion = { readonly value: string; readonly label: string };
/** A command a hook registers; its handler gets the arguments and the context unchecked. */
export type PiCommand = {
	readonly description: string;
	getArgumentCompletions(prefix: string): PiCompletion[] | null;
	handler(args: unknown, context: unknown): Promise<void>;
};
/** What a tool returns. */
export type PiToolOutput = { readonly content: PiPart[]; readonly details: object };
/** A tool a hook registers; `execute` gets its parameters and the context unchecked. */
export type PiTool = {
	readonly name: string;
	readonly label: string;
	readonly description: string;
	readonly parameters: object;
	execute(
		toolCallId: string,
		params: unknown,
		signal: unknown,
		onUpdate: unknown,
		context: unknown,
	): Promise<PiToolOutput>;
};

/** A handler of `pi.on`: Pi's payload and context arrive unchecked, so the handler reads them only through a guard. */
export type PiHandler<Result = void> = (event: unknown, context: unknown) => Result | Promise<Result>;

/** The channel of Pi's event bus on which the bridge reports a rate limit that rejected a request (E-9). */
export const RATE_LIMIT_EVENT = "kendex:rate-limit";
/** The fields of the bridge's rate-limit event that a hook reads: the limit's type and its reset in epoch milliseconds. */
export type PiRateLimit = { readonly rateLimitType?: string; readonly resetAtMs?: number };
/** Pi's event bus between extensions; a listener gets the payload unchecked, so it reads it only through a guard. */
export type PiEventBus = { on(channel: string, handler: (data: unknown) => void): () => void };

/** The members of Pi's extension API that Limen's hooks use, each event its own overload, as Pi declares them. */
export interface PiApi {
	on(event: "session_start", handler: PiHandler): void;
	on(event: "session_shutdown", handler: PiHandler): void;
	on(event: "session_compact", handler: PiHandler): void;
	on(event: "before_agent_start", handler: PiHandler<PiStartResult | undefined>): void;
	on(event: "message_start", handler: PiHandler): void;
	on(event: "message_end", handler: PiHandler): void;
	on(event: "context", handler: PiHandler): void;
	on(event: "tool_call", handler: PiHandler<PiBlock | undefined>): void;
	on(event: "tool_result", handler: PiHandler<PiToolResultPatch | undefined>): void;
	on(event: "turn_end", handler: PiHandler): void;
	on(event: "agent_start", handler: PiHandler): void;
	on(event: "agent_end", handler: PiHandler): void;
	on(event: "agent_settled", handler: PiHandler): void;
	on(event: "agent_before_settle", handler: PiHandler<PiBoundaryResult | undefined>): void;
	sendMessage(message: PiCustomMessage, options?: PiSendOptions): void;
	sendUserMessage(
		content: string,
		options?: { readonly deliverAs?: "steer" | "followUp"; readonly expandPromptTemplates?: boolean },
	): void;
	/**
	 * Appends a custom entry of `customType` with `data` to the session, which Pi keeps out of the model's context
	 * (`core/extensions/types.d.ts:1347-1348`, E-11) and writes once the session holds a conversation: a start's times
	 * (A-107).
	 */
	appendEntry(customType: string, data?: unknown): void;
	/**
	 * Registers `renderer` to draw the custom entries of `customType` in the chat, which stay out of the model's context
	 * (`core/extensions/types.d.ts:1329-1330`, E-24): the footer and the question blocks (R-073).
	 */
	registerEntryRenderer(customType: string, renderer: PiEntryRenderer): void;
	registerTool(tool: PiTool): void;
	registerCommand(name: string, command: PiCommand): void;
	getCommands(): readonly PiSlashCommand[];
	readonly events: PiEventBus;
}

/** The members of Pi's API that `runOwnCommand` calls, so a hook names neither of them itself (T-16's Check). */
export type PiCommandRunner = Pick<PiApi, "getCommands" | "sendUserMessage">;

/**
 * Where a guarded value comes from: an event, a channel of the event bus, the call of a command or a tool that a hook
 * registered, the status line that a hook set through Pi's `setFooter`, or the entries of a type that a hook's renderer
 * draws.
 */
export type PiPlace =
	| PiEventName
	| typeof RATE_LIMIT_EVENT
	| `command ${string}`
	| `tool ${string}`
	| `footer ${string}`
	| `entry ${string}`;

/** The first part of a value that is wrong: where it is, what was expected there, and what was found. */
type Refusal = { readonly field: string; readonly expected: string; readonly got: unknown };
/** A check of the value at `field`: its first wrong part, or `undefined` when it has the shape. */
type Check = (value: unknown, field: string) => Refusal | undefined;

function refusal(field: string, expected: string, got: unknown): Refusal {
	return { field, expected, got };
}

/** An object that is not an array: a payload, a context, a part. */
function isObject(value: unknown): value is object {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text: Check = (value, field) => (typeof value === "string" ? undefined : refusal(field, "a string", value));
/** The largest distance from the epoch, in milliseconds, of a time that a Date holds. */
const MAX_EPOCH_MS = 8.64e15;
const epochTime: Check = (value, field) =>
	typeof value === "number" && Math.abs(value) <= MAX_EPOCH_MS
		? undefined
		: refusal(field, "a time in milliseconds since the epoch", value);
const flag: Check = (value, field) => (typeof value === "boolean" ? undefined : refusal(field, "a boolean", value));
/** A time as a string that `Date.parse` reads, as Pi writes an entry's ISO time. */
const time: Check = (value, field) =>
	typeof value === "string" && Number.isFinite(Date.parse(value)) ? undefined : refusal(field, "a time", value);
/** A finite number, or null where Pi cannot tell it. */
const numberOrNull: Check = (value, field) =>
	value === null || (typeof value === "number" && Number.isFinite(value))
		? undefined
		: refusal(field, "a number or null", value);
const callable: Check = (value, field) =>
	typeof value === "function" ? undefined : refusal(field, "a function", value);
const record: Check = (value, field) => (isObject(value) ? undefined : refusal(field, "an object", value));

/** One of `values`. */
function literal(values: readonly string[]): Check {
	const listed = values.map((value) => JSON.stringify(value));
	const expected = `one of ${listed.slice(0, -1).join(", ")} or ${listed.at(-1)}`;
	return (value, field) =>
		typeof value === "string" && values.includes(value) ? undefined : refusal(field, expected, value);
}

/** A field that may be absent. */
function maybe(check: Check): Check {
	return (value, field) => (value === undefined ? undefined : check(value, field));
}

/** A list whose every item `check` accepts; a wrong item is named by its index. */
function listOf(check: Check): Check {
	return (value, field) => {
		if (!Array.isArray(value)) {
			return refusal(field, "a list", value);
		}
		const items: readonly unknown[] = value;
		for (const [index, item] of items.entries()) {
			const refused = check(item, at(field, String(index)));
			if (refused) {
				return refused;
			}
		}
		return undefined;
	};
}

/**
 * An object whose fields of `T` each pass their check; other fields are Pi's and stay unchecked. A field is read as
 * a property, so a method on a class instance counts. The checks name every field of `T`.
 */
function shape<T>(fields: { readonly [K in keyof T]-?: Check }): Check {
	const checks = Object.entries<Check>(fields);
	return (value, field) => {
		if (!isObject(value)) {
			return refusal(field, "an object", value);
		}
		for (const [key, check] of checks) {
			const refused = check(Reflect.get(value, key), at(field, key));
			if (refused) {
				return refused;
			}
		}
		return undefined;
	};
}

/** A string, or a list whose every item `check` accepts. */
function textOrList(check: Check): Check {
	const list = listOf(check);
	return (value, field) => {
		if (typeof value === "string") {
			return undefined;
		}
		return Array.isArray(value) ? list(value, field) : refusal(field, "a string or a list", value);
	};
}

/** The `type` of a part or of a session entry, when it is an object. */
function partType(value: unknown): unknown {
	return isObject(value) ? Reflect.get(value, "type") : undefined;
}

const textPart = shape<PiText>({ type: literal(["text"]), text });
const imagePart = shape<PiImage>({ type: literal(["image"]), data: text, mimeType: text });

/** A part of a tool result, by its `type`. */
const part: Check = (value, field) => {
	const kind = partType(value);
	if (kind === "text") {
		return textPart(value, field);
	}
	if (kind === "image") {
		return imagePart(value, field);
	}
	return isObject(value) ? refusal(at(field, "type"), 'one of "text" or "image"', kind) : record(value, field);
};

/** An object whose prototype is Object's or none: what JSON parses to and what a tool's result literal is. */
function isPlainObject(value: unknown): value is object {
	if (!isObject(value)) {
		return false;
	}
	const prototype: unknown = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}

/**
 * A JSON value as Pi's `JsonValue` declares it: null, a boolean, a finite number, a string, or a list or a plain
 * object of JSON values, each item checked. Pi's bash gives an object and a text read a string, so a narrower check
 * would refuse a value Pi gives (R-043 Decision 12).
 */
const json: Check = (value, field) => {
	if (value === null || typeof value === "boolean" || typeof value === "string") {
		return undefined;
	}
	if (typeof value === "number") {
		return Number.isFinite(value) ? undefined : refusal(field, "a JSON value", value);
	}
	if (Array.isArray(value)) {
		return listOf(json)(value, field);
	}
	if (!isPlainObject(value)) {
		return refusal(field, "a JSON value", value);
	}
	for (const [key, item] of Object.entries(value)) {
		const refused = json(item, at(field, key));
		if (refused) {
			return refused;
		}
	}
	return undefined;
};

/** A part of a message that is no text part: its `text`, `id` and `name`, when present, are strings, as a `ToolCall`'s. */
const otherPart = shape<PiMessagePart>({ type: text, text: maybe(text), id: maybe(text), name: maybe(text) });
/** A part of a message: a text part carries its text, as Pi's `TextContent` does; another part may have none. */
const messagePart: Check = (value, field) => (partType(value) === "text" ? textPart : otherPart)(value, field);
const message = shape<PiMessage>({
	role: text,
	customType: maybe(text),
	content: maybe(textOrList(messagePart)),
	stopReason: maybe(text),
	errorMessage: maybe(text),
	summary: maybe(text),
	toolCallId: maybe(text),
	toolName: maybe(text),
});

/** A custom message entry carries its type and content, as Pi stores a hook's message; another entry its type alone. */
const contextEntry: Check = (value, field) =>
	partType(value) === "custom_message"
		? shape<Required<PiContextEntry>>({ type: text, customType: text, content: textOrList(messagePart) })(value, field)
		: shape<Pick<PiContextEntry, "type">>({ type: text })(value, field);

/** The check of each event's payload. */
const EVENTS: { readonly [K in keyof PiEvents]: Check } = {
	session_start: shape<PiSessionStartEvent>({ reason: literal(SESSION_STARTS) }),
	session_compact: shape<PiCompactEvent>({ reason: literal(COMPACTIONS), willRetry: flag }),
	before_agent_start: shape<PiStartEvent>({ prompt: maybe(text), systemPrompt: text }),
	message_start: shape<PiMessageEvent>({ message }),
	message_end: shape<PiMessageEvent>({ message }),
	context: shape<PiContextEvent>({ messages: listOf(message) }),
	tool_call: shape<PiToolCallEvent>({ toolName: text, input: record }),
	tool_result: shape<PiToolResultEvent>({
		toolName: text,
		input: record,
		content: listOf(part),
		structuredContent: maybe(json),
		isError: flag,
	}),
	turn_end: shape<PiTurnEndEvent>({ message, toolResults: listOf(message) }),
	agent_before_settle: shape<PiBeforeSettleEvent>({
		outcome: literal(OUTCOMES),
		entries: listOf(shape<PiBoundaryDraft>({ type: text })),
		continue: flag,
	}),
};

/** The check of each context field. */
const CONTEXT: { readonly [K in keyof PiContext]-?: Check } = {
	cwd: text,
	isIdle: callable,
	signal: maybe(shape<PiAbortSignal>({ aborted: flag })),
	hasPendingMessages: callable,
	sessionManager: shape<PiSessionManager>({ getSessionId: callable, buildContextEntries: callable }),
	ui: shape<PiUi>({ notify: callable, setStatus: callable }),
	shutdown: callable,
	modelRegistry: shape<PiModelRegistry>({ getAll: callable }),
	model: maybe(shape<PiCurrentModel>({ id: text, name: text })),
	thinkingLevel: maybe(text),
	getContextUsage: callable,
};

/**
 * The checks of what the status line reads: the UI's setter, the three values its factory gets, the session's branch.
 */
const FOOTER_UI = shape<PiFooterUi>({ setFooter: callable });
const TUI = shape<PiTui>({ requestRender: callable });
const THEME = shape<PiTheme>({ fg: callable });
const FOOTER_DATA = shape<PiFooterData>({ getExtensionStatuses: callable });
const SESSION_BRANCH = shape<PiSessionBranch>({ getBranch: callable });
const CONTEXT_USAGE = maybe(shape<PiContextUsage>({ percent: numberOrNull }));

/** The checks of what a command that opens a new session reads (R-052). */
const SESSION_FILE = shape<PiSessionFile>({ getSessionFile: callable });
const COMMAND_CONTEXT = shape<PiCommandContext>({ waitForIdle: callable, newSession: callable });
const NEW_SESSION_RESULT = shape<PiNewSessionResult>({ cancelled: flag });
const REPLACED_CONTEXT = shape<PiReplacedContext>({ sendMessage: callable });
const SLASH_COMMANDS = listOf(shape<PiSlashCommand>({ name: text, source: text }));

/** A map whose every key and value is a string, as Pi keeps the statuses; a wrong entry is named by its key. */
const textMap: Check = (value, field) => {
	if (!(value instanceof Map)) {
		return refusal(field, "a map", value);
	}
	for (const [key, item] of value) {
		if (typeof key !== "string") {
			return refusal(field, "a map with string keys", key);
		}
		if (typeof item !== "string") {
			return refusal(at(field, key), "a string", item);
		}
	}
	return undefined;
};

/** A list whose first item, when it has one, `check` accepts; the items after it are not read, so not checked. */
function headOf(check: Check): Check {
	return (value, field) => {
		if (!Array.isArray(value)) {
			return refusal(field, "a list", value);
		}
		const items: readonly unknown[] = value;
		return items.length === 0 ? undefined : check(items[0], at(field, "0"));
	};
}

/** A branch as `piBranchStart` reads it: empty, or a first entry with its time and any entries after it. */
type BranchHead = readonly [] | readonly [PiBranchEntry, ...unknown[]];
const BRANCH_HEAD = headOf(shape<PiBranchEntry>({ timestamp: time }));

/** An entry of the branch as far as every one is read: its time and its type. */
const entryBase = shape<Pick<PiSessionEntry, "timestamp" | "type">>({ timestamp: time, type: text });
const messageEntry = shape<Pick<PiSessionEntry, "message">>({ message });
const customEntry = shape<Pick<PiSessionEntry, "customType">>({ customType: text });
/** An entry of the branch: its time and type, and a message entry's message or a custom entry's custom type. */
const sessionEntry: Check = (value, field) => {
	const kind = partType(value);
	const refused = entryBase(value, field);
	if (refused !== undefined || (kind !== "message" && kind !== "custom")) {
		return refused;
	}
	return (kind === "message" ? messageEntry : customEntry)(value, field);
};
const SESSION_ENTRIES = listOf(sessionEntry);
/** A custom entry a hook draws: its data holds the entry's text, and a question's number when it is a block's. */
const ENTRY_DATA = shape<{ readonly data: PiEntryData }>({ data: shape<PiEntryData>({ text, id: maybe(text) }) });

/** A rate: a finite number of at least 0, in dollars per million tokens. */
const rate: Check = (value, field) =>
	typeof value === "number" && Number.isFinite(value) && value >= 0
		? undefined
		: refusal(field, "a number of at least 0", value);
const costRates = { input: rate, output: rate, cacheRead: rate, cacheWrite: rate } as const;
const costTier = shape<PiCostTier>({ ...costRates, inputTokensAbove: rate });
const catalogModel = shape<PiModel>({
	provider: text,
	id: text,
	cost: shape<PiModelCost>({ ...costRates, tiers: maybe(listOf(costTier)) }),
});
/** A model of the catalog as far as a hook reads every one: the provider it belongs to. */
const anyModel = shape<Pick<PiModel, "provider">>({ provider: text });

/** Whether `value` is a model of `provider` whose fields have their shape. */
function isModelOf(provider: string, value: unknown): value is PiModel {
	return isObject(value) && Reflect.get(value, "provider") === provider && catalogModel(value, "") === undefined;
}

/**
 * The check of a bash call's input: the command a hook reads, a string (`core/tools/bash.d.ts:7-8`). The timeout is
 * declared as any value, so it needs no check.
 */
const BASH_INPUT = shape<Pick<PiBashInput, "command">>({ command: text });

/** The check of the bridge's rate-limit event (E-9): the fields a hook reads, each of them optional. */
const RATE_LIMIT = shape<PiRateLimit>({ rateLimitType: maybe(text), resetAtMs: maybe(epochTime) });

/** What a BAD_DATA error names as its file: "Pi event <name>", "Pi command <name>" or "Pi tool <name>". */
function placeName(place: PiPlace): string {
	return place.includes(" ") ? `Pi ${place}` : `Pi event ${place}`;
}

/**
 * Throws the BAD_DATA error of `refused`, when there is one, through src/boundary.ts, with the place it came from, by
 * which `recorded` tells a guard's refusal from any other error.
 */
function refuse(place: PiPlace, refused: Refusal | undefined): void {
	if (refused) {
		throw Object.assign(refusedValue(placeName(place), refused), { place });
	}
}

function assertEvent<K extends keyof PiEvents>(name: K, value: unknown): asserts value is PiEvents[K] {
	refuse(name, EVENTS[name](value, ""));
}

function assertContext<K extends keyof PiContext>(
	place: PiPlace,
	value: unknown,
	fields: readonly K[],
): asserts value is Pick<PiContext, K> {
	if (!isObject(value)) {
		refuse(place, refusal("context", "an object", value));
		return;
	}
	for (const name of fields) {
		refuse(place, CONTEXT[name](Reflect.get(value, name), at("context", name)));
	}
}

function assertParams(tool: string, value: unknown): asserts value is Readonly<Record<string, unknown>> {
	refuse(`tool ${tool}`, record(value, "params"));
}

function assertArgs(command: string, value: unknown): asserts value is string {
	refuse(`command ${command}`, text(value, "args"));
}

/** The payload of event `name` itself, when it has the shape of `PiEvents`; otherwise BAD_DATA names the field. */
export function piEvent<K extends keyof PiEvents>(name: K, value: unknown): PiEvents[K] {
	assertEvent(name, value);
	return value;
}

/**
 * The context itself, so that its getters and methods keep working, when each field of `fields` has its shape;
 * otherwise BAD_DATA names the field. A hook asks only for the fields it reads.
 */
export function piContext<const K extends keyof PiContext>(
	place: PiPlace,
	value: unknown,
	fields: readonly K[],
): Pick<PiContext, K> {
	assertContext(place, value, fields);
	return value;
}

function assertEntries(place: PiPlace, value: unknown): asserts value is readonly PiContextEntry[] {
	refuse(place, listOf(contextEntry)(value, "context.sessionManager.buildContextEntries()"));
}

/**
 * The entries of the session's compaction-aware context, which `context.sessionManager.buildContextEntries()` gives,
 * when each has its shape; otherwise BAD_DATA names the entry by its index and the field.
 */
export function piContextEntries(
	place: PiPlace,
	context: Pick<PiContext, "sessionManager">,
): readonly PiContextEntry[] {
	const entries: unknown = context.sessionManager.buildContextEntries();
	assertEntries(place, entries);
	return entries;
}

/**
 * The check of the catalog's models: a list whose every item names its provider, and whose items of `provider` have
 * the shape of `PiModel`; a model of another provider may hold a cost a hook never reads, so only its provider is
 * checked. A wrong item is named by its index in the whole list.
 */
function catalogOf(provider: string): Check {
	return listOf((value, field) => {
		const refused = anyModel(value, field);
		if (refused !== undefined || !isObject(value) || Reflect.get(value, "provider") !== provider) {
			return refused;
		}
		return catalogModel(value, field);
	});
}

/**
 * The models of `provider` among those `context.modelRegistry.getAll()` gives, each itself, when every model names its
 * provider and each of `provider` has the shape of `PiModel`; otherwise BAD_DATA names the model by its index and the
 * field. Pi's catalog types a model's cost through a schema package the vendor copy of the type contract does not hold,
 * so this guard is the one check of the cost's fields there (test/runtime/pi-contract.ts).
 */
export function piModels(place: PiPlace, context: Pick<PiContext, "modelRegistry">, provider: string): PiModel[] {
	const models: unknown = context.modelRegistry.getAll();
	refuse(place, catalogOf(provider)(models, "context.modelRegistry.getAll()"));
	return Array.isArray(models) ? models.filter((model): model is PiModel => isModelOf(provider, model)) : [];
}

function assertFooterUi(place: PiPlace, ui: PiUi): asserts ui is PiUi & PiFooterUi {
	refuse(place, FOOTER_UI(ui, "context.ui"));
}

/**
 * The context's UI itself, as a hook sets the status line, when its `setFooter` is a function; else BAD_DATA names it.
 */
export function piFooterUi(place: PiPlace, context: Pick<PiContext, "ui">): PiUi & PiFooterUi {
	const { ui } = context;
	assertFooterUi(place, ui);
	return ui;
}

function assertTui(place: PiPlace, value: unknown): asserts value is PiTui {
	refuse(place, TUI(value, "footer.tui"));
}

function assertTheme(place: PiPlace, value: unknown): asserts value is PiTheme {
	refuse(place, THEME(value, "footer.theme"));
}

function assertFooterData(place: PiPlace, value: unknown): asserts value is PiFooterData {
	refuse(place, FOOTER_DATA(value, "footer.footerData"));
}

/**
 * The three values Pi gives the status line's factory, each itself, when the terminal UI can draw again, the theme
 * colours text and the status line's data gives the statuses; otherwise BAD_DATA names the value and its member.
 */
export function piFooterParts(place: PiPlace, tui: unknown, theme: unknown, footerData: unknown): PiFooterParts {
	assertTui(place, tui);
	assertTheme(place, theme);
	assertFooterData(place, footerData);
	return { tui, theme, footerData };
}

function assertStatuses(place: PiPlace, value: unknown): asserts value is ReadonlyMap<string, string> {
	refuse(place, textMap(value, "footerData.getExtensionStatuses()"));
}

/**
 * The status texts the session's hooks set, by key, which `footerData.getExtensionStatuses()` gives, when each key and
 * text is a string; otherwise BAD_DATA names the entry.
 */
export function piExtensionStatuses(place: PiPlace, footerData: PiFooterData): ReadonlyMap<string, string> {
	const statuses: unknown = footerData.getExtensionStatuses();
	assertStatuses(place, statuses);
	return statuses;
}

function assertContextUsage(place: PiPlace, value: unknown): asserts value is PiContextUsage | undefined {
	refuse(place, CONTEXT_USAGE(value, "context.getContextUsage()"));
}

/**
 * How much of the model's window the context uses, which `context.getContextUsage()` gives: none, or a percent that is
 * a number or null; otherwise BAD_DATA.
 */
export function piContextUsage(
	place: PiPlace,
	context: Pick<PiContext, "getContextUsage">,
): PiContextUsage | undefined {
	const usage: unknown = context.getContextUsage();
	assertContextUsage(place, usage);
	return usage;
}

function assertSessionBranch(
	place: PiPlace,
	manager: PiSessionManager,
): asserts manager is PiSessionManager & PiSessionBranch {
	refuse(place, SESSION_BRANCH(manager, "context.sessionManager"));
}

function assertBranchHead(place: PiPlace, value: unknown): asserts value is BranchHead {
	refuse(place, BRANCH_HEAD(value, "context.sessionManager.getBranch()"));
}

/**
 * When the session's branch began, in milliseconds since the epoch: the time of its first entry, which
 * `context.sessionManager.getBranch()` gives, or undefined while the branch has none. BAD_DATA names a session manager
 * without `getBranch`, a branch that is no list, and a first entry without a time.
 */
export function piBranchStart(place: PiPlace, context: Pick<PiContext, "sessionManager">): number | undefined {
	const manager = context.sessionManager;
	assertSessionBranch(place, manager);
	const branch: unknown = manager.getBranch();
	assertBranchHead(place, branch);
	const [first] = branch;
	return first === undefined ? undefined : Date.parse(first.timestamp);
}

function assertSessionEntries(place: PiPlace, value: unknown): asserts value is readonly PiSessionEntry[] {
	refuse(place, SESSION_ENTRIES(value, "context.sessionManager.getBranch()"));
}

/**
 * Every entry of the session's branch, its first to the current one, which `context.sessionManager.getBranch()` gives,
 * when each has its time and its type, a message entry its message and a custom entry its custom type (R-073);
 * otherwise BAD_DATA names a session manager without `getBranch`, a branch that is no list, or the entry by its index
 * and the field.
 */
export function piSessionEntries(
	place: PiPlace,
	context: Pick<PiContext, "sessionManager">,
): readonly PiSessionEntry[] {
	const manager = context.sessionManager;
	assertSessionBranch(place, manager);
	const branch: unknown = manager.getBranch();
	assertSessionEntries(place, branch);
	return branch;
}

function assertEntryData(
	place: PiPlace,
	value: unknown,
	field: string,
): asserts value is { readonly data: PiEntryData } {
	refuse(place, ENTRY_DATA(value, field));
}

/**
 * The data of `entry`, a custom entry that a hook appended to draw it, found at `field`, itself, when it holds the
 * entry's text and, if any, a question's number as strings; otherwise BAD_DATA names the field (R-073). An entry
 * renderer reads the entry Pi gives it only through this guard, and the communication hook reads its own entries of
 * the session's branch through it.
 */
export function piEntryData(place: PiPlace, entry: unknown, field: string): PiEntryData {
	assertEntryData(place, entry, field);
	return entry.data;
}

function assertSessionFile(
	place: PiPlace,
	manager: PiSessionManager,
): asserts manager is PiSessionManager & PiSessionFile {
	refuse(place, SESSION_FILE(manager, "context.sessionManager"));
}

function assertFileName(place: PiPlace, value: unknown): asserts value is string | undefined {
	refuse(place, maybe(text)(value, "context.sessionManager.getSessionFile()"));
}

/**
 * The file of the session, which `context.sessionManager.getSessionFile()` gives, or undefined for a session Pi keeps
 * in memory; BAD_DATA names a session manager without `getSessionFile` and a file that is no string.
 */
export function piSessionFile(place: PiPlace, context: Pick<PiContext, "sessionManager">): string | undefined {
	const manager = context.sessionManager;
	assertSessionFile(place, manager);
	const file: unknown = manager.getSessionFile();
	assertFileName(place, file);
	return file;
}

function assertCommandContext<T extends object>(place: PiPlace, value: T): asserts value is T & PiCommandContext {
	refuse(place, COMMAND_CONTEXT(value, "context"));
}

/**
 * A command's context itself, when each field of `fields` has its shape and its `waitForIdle` and `newSession` are
 * functions, as only a command's context has them; otherwise BAD_DATA names the field.
 */
export function piCommandContext<const K extends keyof PiContext>(
	place: PiPlace,
	value: unknown,
	fields: readonly K[],
): Pick<PiContext, K> & PiCommandContext {
	const context = piContext(place, value, fields);
	assertCommandContext(place, context);
	return context;
}

function assertNewSessionResult(place: PiPlace, value: unknown): asserts value is PiNewSessionResult {
	refuse(place, NEW_SESSION_RESULT(value, "context.newSession()"));
}

/**
 * Opens a new session from a command's `context` with `options`, and whether a handler cancelled it, when Pi's answer
 * says so as a boolean; otherwise BAD_DATA. Once it opened, `context` belongs to the session it replaced.
 */
export async function piNewSession(
	place: PiPlace,
	context: PiCommandContext,
	options: PiNewSession,
): Promise<PiNewSessionResult> {
	const result: unknown = await context.newSession(options);
	assertNewSessionResult(place, result);
	return result;
}

function assertReplacedContext(place: PiPlace, value: unknown): asserts value is PiReplacedContext {
	refuse(place, REPLACED_CONTEXT(value, "context"));
}

/** The new session's context that `withSession` gets, itself, when its `sendMessage` is a function; else BAD_DATA. */
export function piReplacedContext(place: PiPlace, value: unknown): PiReplacedContext {
	assertReplacedContext(place, value);
	return value;
}

function assertCommands(place: PiPlace, value: unknown): asserts value is readonly PiSlashCommand[] {
	refuse(place, SLASH_COMMANDS(value, "pi.getCommands()"));
}

/** Refuses unless `commands` lists exactly `name` from an extension: not with a suffix, not a template or a skill. */
function assertOwnCommand(place: PiPlace, commands: readonly PiSlashCommand[], name: string): void {
	const own = commands.some((command) => command.name === name && command.source === "extension");
	const listed = commands.map((command) => `${command.name} (${command.source})`);
	refuse(
		place,
		own ? undefined : refusal("pi.getCommands()", `the command ${JSON.stringify(name)} of an extension`, listed),
	);
}

/**
 * Runs the command `name` that the calling hook registered (D-180): Pi gives a new session only to a command's context
 * (`core/extensions/types.d.ts:312-349`), so a hook that opens one sends `/<name>` with `expandPromptTemplates`, and Pi
 * runs the command it finds and sends no prompt (`core/agent-session.js:1782-1788`), so the session gains no user
 * entry. A name Pi does not find would go on to the model as a user message (`:1790-1819`), and two extensions that
 * register one name both get a suffix, so it sends only when `pi.getCommands()` lists exactly `name` from an extension;
 * otherwise it sends nothing and throws a refusal with `place` and its field, which a handler registered through
 * `recorded` writes where `limen status` reads it. Sent while Pi emits `agent_settled`, the command runs after that
 * event (E-20). It is the one call of `sendUserMessage` that a coordinator hook reaches (T-16's Check).
 */
export function runOwnCommand(pi: PiCommandRunner, place: PiPlace, name: string): void {
	const commands: unknown = pi.getCommands();
	assertCommands(place, commands);
	assertOwnCommand(place, commands, name);
	pi.sendUserMessage(`/${name}`, { expandPromptTemplates: true });
}

function assertBashInput(value: unknown): asserts value is PiBashInput {
	refuse("tool_call", BASH_INPUT(value, "input"));
}

/**
 * The input of a call of Pi's bash tool itself, from its `tool_call` payload, when it holds the command as a string;
 * otherwise BAD_DATA names `input.command`. Pi declares each built-in tool's input through typebox, which the vendor
 * copy of the type contract does not hold, so this guard is the one check of the field.
 */
export function piBashInput(event: PiToolCallEvent): PiBashInput {
	const { input } = event;
	assertBashInput(input);
	return input;
}

/**
 * Sets the timeout, in seconds, that the bash call whose input is `input` runs with: the one way a hook writes Pi's
 * input, which it otherwise only reads. Pi runs the object its `tool_call` handlers got and checks it no more
 * (`core/extensions/types.d.ts:1029-1034`), so the call runs with this timeout; a write the object refuses throws, and
 * Pi blocks a call whose `tool_call` handler throws.
 */
export function setBashTimeout(input: PiBashInput, seconds: number): void {
	Object.assign(input, { timeout: seconds });
}

/** The parameters of a call of the tool `tool` itself, when they are an object; otherwise BAD_DATA. */
export function piToolInput(tool: string, value: unknown): Readonly<Record<string, unknown>> {
	assertParams(tool, value);
	return value;
}

/** The arguments of a call of the command `command`, the text after its name, when they are a string; otherwise BAD_DATA. */
export function piCommandArgs(command: string, value: unknown): string {
	assertArgs(command, value);
	return value;
}

function assertRateLimit(value: unknown): asserts value is PiRateLimit {
	refuse(RATE_LIMIT_EVENT, RATE_LIMIT(value, ""));
}

/** The payload of the bridge's rate-limit event itself, when it has the fields a hook reads; otherwise BAD_DATA. */
export function piRateLimit(value: unknown): PiRateLimit {
	assertRateLimit(value);
	return value;
}

/** The functions `recorded` made, so a test can tell that a hook registered each handler through it (T-32 (4)). */
const RECORDED = new WeakSet<object>();

/**
 * `handler` as a hook registers it with Pi (T-32 (4)): what it returns, as it returns it, so a handler that returns at
 * once still does; a guard's refusal it throws or rejects with is written first, in a job's record or in the
 * coordinator session's folder, and only then reaches Pi as a rejection. Any other error passes through unchanged.
 */
export function recorded<A extends unknown[], R>(handler: (...args: A) => Promise<R>): (...args: A) => Promise<R>;
export function recorded<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R | Promise<never>;
export function recorded(handler: (...args: unknown[]) => unknown): (...args: unknown[]) => unknown {
	const wrapped = (...args: unknown[]): unknown => guardedCall(handler, args);
	RECORDED.add(wrapped);
	return wrapped;
}

/**
 * What `handler` returns for `args`, as it returns it; what it throws, or what its promise rejects with, goes through
 * `afterRefusal`, which writes a guard's refusal and rejects with the same error, so Pi gets every failure as a
 * rejection.
 */
function guardedCall(handler: (...args: unknown[]) => unknown, args: readonly unknown[]): unknown {
	let result: unknown;
	try {
		result = handler(...args);
	} catch (error) {
		return afterRefusal(error);
	}
	return result instanceof Promise ? result.catch(afterRefusal) : result;
}

/** Whether `handler` came from `recorded`. */
export function isRecorded(handler: unknown): boolean {
	return typeof handler === "function" && RECORDED.has(handler);
}

/**
 * Writes `error` where Limen reads it when it is a guard's refusal, then throws it on; a refusal that could not be
 * written goes on with the reason in its message, so neither is lost (T-01).
 */
async function afterRefusal(error: unknown): Promise<never> {
	const refusal = thrownRefusal(error);
	if (refusal) {
		await keepRefusal(refusal).catch((cause: unknown) => {
			const reason = cause instanceof Error ? cause.message : String(cause);
			const message = `${refusal.message}; the refusal could not be written: ${reason}`;
			throw new LimenError({ class: "environment", code: "BAD_DATA", message, next: null, cause });
		});
	}
	throw error;
}

/** The refusal `error` holds when a guard here threw it: the place it came from, its field, its message and now. */
function thrownRefusal(error: unknown): RecordedRefusal | undefined {
	if (!(error instanceof Error)) {
		return undefined;
	}
	const [event, field] = [Reflect.get(error, "place"), Reflect.get(error, "field")];
	if (typeof event !== "string" || typeof field !== "string") {
		return undefined;
	}
	return { event, field, message: error.message, at: new Date().toISOString() };
}

/**
 * Writes `refusal` where Limen reads it: in a job, the job's record, whose end it decides (src/runtime/wrapper.ts); in
 * a coordinator's session, the refusal file of this process (src/integrations/coordinator-refusals.ts).
 */
async function keepRefusal(refusal: RecordedRefusal): Promise<void> {
	if (transport("LIMEN_JOB") !== "1") {
		await writeCoordinatorRefusal(process.cwd(), refusal);
		return;
	}
	const [root, id] = [transport("LIMEN_CONTEXT_ROOT"), transport("LIMEN_JOB_ID")];
	if (root && id) {
		await recordRefusal(join(root, ".limen", "jobs", id), refusal);
	}
}
