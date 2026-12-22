// src/runtime/pi-api.ts: each guard returns a Pi value of the right shape as it is and refuses a wrong one with BAD_DATA,
// every hook's handler records a guard's refusal, in a job's record or in a coordinator process's refusal file, and the
// one write of Pi's input, a bash call's timeout, takes effect or throws.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { readRecordSync } from "../../src/job/record.ts";
import { LimenError } from "../../src/outcome.ts";
import {
	isRecorded,
	type PiContext,
	piBashInput,
	piBranchStart,
	piCommandArgs,
	piContext,
	piContextEntries,
	piContextUsage,
	piEvent,
	piExtensionStatuses,
	piFooterParts,
	piFooterUi,
	piModels,
	piRateLimit,
	piToolInput,
	recorded,
	setBashTimeout,
} from "../../src/runtime/pi-api.ts";
import { inTemporaryProject, withEnvironment } from "../environment.ts";
import { knownFilesBelow } from "../known-files.ts";
import { republish, testCopyRoot, testProject, writeRecord } from "../test-project.ts";

/** What a refusal names: the place in Pi, the field, and the message that holds both. */
type Refused = { readonly file: string; readonly field: string; readonly message: string };

/** The BAD_DATA error that `guard` throws, class environment; the test fails when the guard accepts the value. */
function refusal(guard: () => unknown): Refused {
	try {
		guard();
	} catch (error) {
		assert.ok(error instanceof LimenError, `not a LimenError: ${String(error)}`);
		assert.deepEqual([error.class, error.code], ["environment", "BAD_DATA"]);
		assert.ok("file" in error && typeof error.file === "string", "the error names the place");
		assert.ok("field" in error && typeof error.field === "string", "the error names the field");
		return { file: error.file, field: error.field, message: error.message };
	}
	assert.fail("the guard accepted the value");
}

/** The place in Pi and the field a refusal names. */
function where(error: Refused): readonly string[] {
	return [error.file, error.field];
}

const message = { role: "assistant", content: [{ type: "text", text: "done" }], stopReason: "stop" };

test("piEvent returns a before_agent_start of a prompt or of a custom message, and refuses one without systemPrompt", () => {
	const prompted = { type: "before_agent_start", prompt: "Hello.", systemPrompt: "Base." };
	const custom = { type: "before_agent_start", systemPrompt: "Base.", message: { customType: "limen-wake" } };
	assert.equal(piEvent("before_agent_start", prompted), prompted);
	assert.equal(piEvent("before_agent_start", custom), custom);
	const error = refusal(() => piEvent("before_agent_start", { prompt: "Hello." }));
	assert.deepEqual(where(error), ["Pi event before_agent_start", "systemPrompt"]);
	assert.equal(error.message, "Pi event before_agent_start: systemPrompt: expected a string, got nothing");
});

test("piEvent returns a session_start with each of Pi's reasons and refuses another reason", () => {
	for (const reason of ["startup", "reload", "new", "resume", "fork"]) {
		const event = { type: "session_start", reason };
		assert.equal(piEvent("session_start", event), event);
	}
	const error = refusal(() => piEvent("session_start", { type: "session_start", reason: "restart" }));
	assert.deepEqual(where(error), ["Pi event session_start", "reason"]);
	assert.match(error.message, /expected one of "startup", "reload", "new", "resume" or "fork", got "restart"$/);
});

// E-13: what compacted the context and whether Pi retries the turn decide the option of the context message's send.
test("piEvent returns a session_compact with its reason and willRetry, and refuses one without willRetry", () => {
	const event = { type: "session_compact", reason: "overflow", willRetry: true, fromExtension: false };
	assert.equal(piEvent("session_compact", event), event);
	const error = refusal(() => piEvent("session_compact", { type: "session_compact", reason: "manual" }));
	assert.deepEqual(where(error), ["Pi event session_compact", "willRetry"]);
});

test("piEvent refuses a session_compact whose reason is none of Pi's", () => {
	const error = refusal(() => piEvent("session_compact", { reason: "idle", willRetry: false }));
	assert.equal(error.field, "reason");
});

test("piEvent returns a message_start with a string or a list of parts, and refuses a message without a role", () => {
	const user = { message: { role: "user", content: "Hello." } };
	assert.equal(piEvent("message_start", user), user);
	assert.equal(piEvent("message_start", { message }).message, message);
	assert.deepEqual(where(refusal(() => piEvent("message_start", { message: { content: "x" } }))), [
		"Pi event message_start",
		"message.role",
	]);
});

test("piEvent returns a message_end and refuses a part whose text is not a string, naming the part", () => {
	assert.equal(piEvent("message_end", { message }).message, message);
	const broken = {
		message: {
			role: "assistant",
			content: [
				{ type: "text", text: "a" },
				{ type: "text", text: 7 },
			],
		},
	};
	assert.deepEqual(where(refusal(() => piEvent("message_end", broken))), [
		"Pi event message_end",
		"message.content.1.text",
	]);
});

test("piEvent refuses a message whose content is neither a string nor a list", () => {
	const bare = { message: { role: "custom", content: { text: "x" } } };
	assert.equal(refusal(() => piEvent("message_end", bare)).field, "message.content");
});

test("piEvent refuses a message part of type text that carries no text", () => {
	const bare = { message: { role: "assistant", content: [{ type: "thinking" }, { type: "text" }] } };
	assert.equal(refusal(() => piEvent("message_end", bare)).field, "message.content.1.text");
});

// D-146 (1): the bridge view reads a summary's text, a tool result's call and tool, and a tool call's id and name in the
// adapter's form of a message, so the guard checks each of them that is present.
test("piEvent returns a message_end whose summary, toolCallId, toolName and part id and name are strings, and refuses each that is not, naming the field", () => {
	const typed = {
		role: "toolResult",
		content: [{ type: "toolCall", id: "c1", name: "bash" }],
		summary: "s",
		toolCallId: "c1",
		toolName: "bash",
	};
	const broken = [
		{ ...typed, summary: 1 },
		{ ...typed, toolCallId: 1 },
		{ ...typed, toolName: 1 },
		{ ...typed, content: [{ type: "toolCall", id: 1, name: "bash" }] },
		{ ...typed, content: [{ type: "toolCall", id: "c1", name: 1 }] },
	];
	const event = { message: typed };
	assert.deepEqual(
		[
			piEvent("message_end", event) === event,
			broken.map((each) => refusal(() => piEvent("message_end", { message: each })).field),
		],
		[
			true,
			["message.summary", "message.toolCallId", "message.toolName", "message.content.0.id", "message.content.0.name"],
		],
	);
});

test("piEvent returns a context event and refuses one whose messages are not a list", () => {
	const event = { type: "context", messages: [message, { role: "toolResult", content: [] }] };
	assert.equal(piEvent("context", event), event);
	assert.deepEqual(where(refusal(() => piEvent("context", { messages: message }))), ["Pi event context", "messages"]);
});

test("piEvent refuses a context event with a message that has no role, naming the message by its index", () => {
	assert.equal(refusal(() => piEvent("context", { messages: [message, {}] })).field, "messages.1.role");
});

test("piEvent returns a tool_call and refuses one whose toolName is not a string", () => {
	const event = { type: "tool_call", toolCallId: "1", toolName: "bash", input: { command: "ls" } };
	assert.equal(piEvent("tool_call", event), event);
	assert.deepEqual(where(refusal(() => piEvent("tool_call", { toolName: 3 }))), ["Pi event tool_call", "toolName"]);
});

// T-34 (1): the coordinator's hook reads a bash call's command before the call runs (R-047), so the guard checks the
// call's input as Pi 1.11.0 declares it for every tool: an object.
test("piEvent returns a tool_call with its input and refuses one whose input is not an object", () => {
	const event = { type: "tool_call", toolCallId: "1", toolName: "read", input: { path: "a.md" } };
	const error = refusal(() => piEvent("tool_call", { toolName: "bash", input: "sleep 240" }));
	assert.deepEqual([piEvent("tool_call", event).input, where(error)], [event.input, ["Pi event tool_call", "input"]]);
});

test("piBashInput returns a bash call's input itself and refuses one whose command is not a string", () => {
	const event = { toolName: "bash", input: { command: "sleep 240", timeout: 5 } };
	const error = refusal(() => piBashInput({ toolName: "bash", input: { command: ["sleep", "240"] } }));
	assert.deepEqual([piBashInput(event) === event.input, where(error)], [true, ["Pi event tool_call", "input.command"]]);
});

// D-153: Pi 1.11.0 runs the input object its tool_call handlers got (`core/extensions/types.d.ts:1029-1034`).
test("setBashTimeout writes the timeout into the bash call's input object itself", () => {
	const input = { command: "npm test", timeout: 300 };
	setBashTimeout(input, 120);
	assert.deepEqual(input, { command: "npm test", timeout: 120 });
});

// T-01: a write that does not take effect would leave the call unbounded, so it throws, and Pi blocks the call.
test("setBashTimeout throws when the input object refuses the write", () => {
	assert.throws(() => setBashTimeout(Object.freeze({ command: "npm test" }), 120), TypeError);
});

/** A tool result with a text and an image part, as Pi gives it to the handlers. */
const toolResult = {
	toolName: "read",
	input: { path: "a.md" },
	content: [
		{ type: "text", text: "a" },
		{ type: "image", data: "aGk=", mimeType: "image/png" },
	],
	isError: false,
};

test("piEvent returns a tool_result of text and image parts and refuses an image without its mime type", () => {
	assert.equal(piEvent("tool_result", toolResult), toolResult);
	const broken = { ...toolResult, content: [{ type: "image", data: "aGk=" }] };
	assert.deepEqual(where(refusal(() => piEvent("tool_result", broken))), [
		"Pi event tool_result",
		"content.0.mimeType",
	]);
});

test("piEvent refuses a tool_result whose isError is not a boolean", () => {
	assert.equal(refusal(() => piEvent("tool_result", { ...toolResult, isError: "no" })).field, "isError");
});

test("piEvent refuses a tool_result part whose type is neither text nor image", () => {
	const audio = { ...toolResult, content: [{ type: "audio" }] };
	assert.equal(refusal(() => piEvent("tool_result", audio)).field, "content.0.type");
});

// R-043, T-32: the communication hook returns a result's structured content with the content it changes, so the guard
// checks it as Pi 1.11.0 declares it, `JsonValue`: bash gives an object, a text read a string.
test("piEvent returns a tool_result with bash's structured object or read's structured string, and refuses structuredContent that is no JSON value", () => {
	const bash = { ...toolResult, toolName: "bash", structuredContent: { output: "", truncated: false, exit_code: 0 } };
	const read = { ...toolResult, structuredContent: "a" };
	const kept = [piEvent("tool_result", bash).structuredContent, piEvent("tool_result", read).structuredContent];
	const error = refusal(() => piEvent("tool_result", { ...toolResult, structuredContent: { output: () => "" } }));
	assert.deepEqual(
		[kept, where(error)],
		[
			[bash.structuredContent, "a"],
			["Pi event tool_result", "structuredContent.output"],
		],
	);
});

test("piEvent refuses a tool_result whose input is not an object", () => {
	assert.equal(refusal(() => piEvent("tool_result", { ...toolResult, input: "a.md" })).field, "input");
});

// R-149: the steering hook sends a steer at the end of a turn only when its message made no tool call and Pi's loop
// goes on after it, so it reads the turn's tool results and its message's stop reason.
test("piEvent returns a turn_end with its message and tool results, and refuses one whose tool results are no list", () => {
	const result = { role: "toolResult", toolCallId: "call-1", toolName: "read", content: toolResult.content };
	const event = { type: "turn_end", turnIndex: 0, message, toolResults: [result] };
	assert.equal(piEvent("turn_end", event), event);
	assert.deepEqual(where(refusal(() => piEvent("turn_end", { ...event, toolResults: "none" }))), [
		"Pi event turn_end",
		"toolResults",
	]);
});

// R-207: the group hook holds a team job's run at its end only after a completed last turn, and only where no handler
// before it gave an entry or asked for a turn, so it reads the event's outcome, entries and continue.
test("piEvent returns an agent_before_settle with its outcome, entries and continue, and refuses one whose outcome is none of Pi's", () => {
	const event = { type: "agent_before_settle", outcome: "completed", entries: [{ type: "custom" }], continue: false };
	assert.equal(piEvent("agent_before_settle", event), event);
	assert.deepEqual(where(refusal(() => piEvent("agent_before_settle", { ...event, outcome: "settled" }))), [
		"Pi event agent_before_settle",
		"outcome",
	]);
});

test("piEvent refuses an event that is not an object", () => {
	const error = refusal(() => piEvent("tool_call", "bash"));
	assert.deepEqual(where(error), ["Pi event tool_call", ""]);
	assert.equal(error.message, 'Pi event tool_call: expected an object, got "bash"');
});

test("piContext returns the context itself, so a method keeps its owner, and checks only the fields it is given", () => {
	class Session {
		readonly id = "s-1";
		getSessionId(): string {
			return this.id;
		}
		buildContextEntries(): readonly object[] {
			return [];
		}
	}
	const context = { cwd: "/project", sessionManager: new Session() };
	const checked = piContext("session_start", context, ["cwd", "sessionManager"]);
	assert.equal(checked, context);
	assert.equal(checked.sessionManager.getSessionId(), "s-1");
	assert.equal(piContext("tool_result", { cwd: "/project" }, ["cwd"]).cwd, "/project");
});

test("piContext refuses a context whose cwd is not a string", () => {
	const error = refusal(() => piContext("before_agent_start", { cwd: 1 }, ["cwd"]));
	assert.deepEqual(where(error), ["Pi event before_agent_start", "context.cwd"]);
});

test("piContext refuses a context whose isIdle is not a function", () => {
	assert.equal(refusal(() => piContext("session_start", { isIdle: true }, ["isIdle"])).field, "context.isIdle");
});

test("piContext refuses a session manager without getSessionId", () => {
	const error = refusal(() => piContext("session_start", { sessionManager: {} }, ["sessionManager"]));
	assert.equal(error.field, "context.sessionManager.getSessionId");
});

test("piContext refuses a session manager without buildContextEntries", () => {
	const error = refusal(() =>
		piContext("session_start", { sessionManager: { getSessionId() {} } }, ["sessionManager"]),
	);
	assert.equal(error.field, "context.sessionManager.buildContextEntries");
});

/**
 * A context whose session manager's compaction-aware entries are `entries` as Pi's runtime hands them over, whatever
 * their declared type says: a copy through JSON, which is `any`.
 */
function holding(entries: unknown): Pick<PiContext, "sessionManager"> {
	const handed = JSON.stringify(entries);
	return { sessionManager: { getSessionId: () => "s-1", buildContextEntries: () => JSON.parse(handed) } };
}

// D-114 (1): the hook sends the context message again only when the compaction-aware context no longer holds it.
test("piContextEntries returns the context's entries, a custom message entry with its custom type and content", () => {
	const custom = { type: "custom_message", customType: "limen-context", content: "bytes", display: false, id: "a" };
	const parts = { type: "custom_message", customType: "limen-cue", content: [{ type: "text", text: "cue" }] };
	const entries = [{ type: "compaction", summary: "s" }, custom, parts, { type: "message", message: {} }];
	assert.deepEqual(piContextEntries("session_compact", holding(entries)), entries);
});

test("piContextEntries refuses a custom message entry without its custom type, naming the entry by its index", () => {
	const error = refusal(() =>
		piContextEntries("session_start", holding([{ type: "message" }, { type: "custom_message", content: "x" }])),
	);
	assert.deepEqual(where(error), [
		"Pi event session_start",
		"context.sessionManager.buildContextEntries().1.customType",
	]);
});

test("piContextEntries refuses entries that are not a list", () => {
	const error = refusal(() => piContextEntries("session_compact", holding({})));
	assert.equal(error.field, "context.sessionManager.buildContextEntries()");
});

test("piContext refuses a ui without setStatus, also in the context of a command", () => {
	const error = refusal(() => piContext("command limen", { ui: { notify() {} } }, ["ui"]));
	assert.deepEqual(where(error), ["Pi command limen", "context.ui.setStatus"]);
});

test("piContext refuses a tool context without shutdown", () => {
	const error = refusal(() => piContext("tool finish", {}, ["shutdown"]));
	assert.deepEqual(where(error), ["Pi tool finish", "context.shutdown"]);
	assert.equal(error.message, "Pi tool finish: context.shutdown: expected a function, got nothing");
});

test("piContext refuses a context that is not an object", () => {
	assert.equal(refusal(() => piContext("session_start", undefined, ["cwd"])).field, "context");
});

// R-207 Decision 4: the hold reads the run's abort signal, which Pi gives only while its agent runs a loop.
test("piContext takes a context with no signal or with an abort signal, and refuses a signal without its aborted flag", () => {
	const signal = new AbortController().signal;
	assert.equal(piContext("agent_before_settle", { signal: undefined }, ["signal"]).signal, undefined);
	assert.equal(piContext("agent_before_settle", { signal }, ["signal"]).signal, signal);
	const error = refusal(() => piContext("agent_before_settle", { signal: {} }, ["signal"]));
	assert.deepEqual(where(error), ["Pi event agent_before_settle", "context.signal.aborted"]);
});

// R-207 Decision 4: the hold reads whether a message waits in Pi's queue.
test("piContext refuses a context whose hasPendingMessages is not a function", () => {
	const error = refusal(() => piContext("agent_before_settle", { hasPendingMessages: false }, ["hasPendingMessages"]));
	assert.deepEqual(where(error), ["Pi event agent_before_settle", "context.hasPendingMessages"]);
});

// R-129: the communication hook copies the catalog's rates of one provider through the context's model registry.
test("piContext refuses a model registry without getAll", () => {
	const error = refusal(() => piContext("session_start", { modelRegistry: {} }, ["modelRegistry"]));
	assert.deepEqual(where(error), ["Pi event session_start", "context.modelRegistry.getAll"]);
});

const RATES = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };
/** A context whose model registry gives `models`, as Pi hands a value whose shape a guard has not checked yet. */
function catalog(models: unknown): Pick<PiContext, "modelRegistry"> {
	const handed = JSON.stringify(models);
	return { modelRegistry: { getAll: () => JSON.parse(handed) } };
}

test("piModels returns the models of the provider, a tier included, and none of another provider", () => {
	const opus = { provider: "anthropic", id: "claude-opus-5-5", name: "Opus", cost: { ...RATES, tiers: [] } };
	const sonnet = { provider: "anthropic", id: "claude-sonnet-5-5", cost: RATES };
	const other = { provider: "openai", id: "gpt-6", cost: { input: "free" } };
	assert.deepEqual(piModels("session_start", catalog([opus, other, sonnet]), "anthropic"), [opus, sonnet]);
});

test("piModels refuses a model of the provider whose rate is no number of at least 0, naming it by its index", () => {
	const models = [
		{ provider: "openai", id: "gpt-6", cost: {} },
		{ provider: "anthropic", id: "claude-opus-5-5", cost: { ...RATES, cacheRead: -1 } },
	];
	const error = refusal(() => piModels("session_start", catalog(models), "anthropic"));
	assert.equal(
		error.message,
		"Pi event session_start: context.modelRegistry.getAll().1.cost.cacheRead: expected a number of at least 0, got -1",
	);
});

test("piModels refuses a model of the provider whose tier has no threshold, naming the tier's field", () => {
	const tiered = { provider: "anthropic", id: "claude-opus-5-5", cost: { ...RATES, tiers: [RATES] } };
	assert.equal(
		refusal(() => piModels("session_start", catalog([tiered]), "anthropic")).field,
		"context.modelRegistry.getAll().0.cost.tiers.0.inputTokensAbove",
	);
});

test("piModels refuses a catalog whose model names no provider, naming the model by its index", () => {
	assert.equal(
		refusal(() => piModels("session_start", catalog([{ id: "x", cost: RATES }]), "anthropic")).field,
		"context.modelRegistry.getAll().0.provider",
	);
});

test("piModels refuses a catalog that is not a list", () => {
	assert.equal(
		refusal(() => piModels("session_start", catalog({}), "anthropic")).field,
		"context.modelRegistry.getAll()",
	);
});

// R-125: the status line names the session's model, read again on each of its footer's reads.
test("piContext takes a session with no model and refuses a model without its name, in a footer's place", () => {
	assert.equal(piContext("footer statusline", { model: undefined }, ["model", "thinkingLevel"]).model, undefined);
	const error = refusal(() => piContext("footer statusline", { model: { id: "claude-opus-5-5" } }, ["model"]));
	assert.deepEqual(where(error), ["Pi footer statusline", "context.model.name"]);
});

test("piFooterUi refuses a UI without setFooter", () => {
	const ui = { notify() {}, setStatus() {} };
	assert.deepEqual(where(refusal(() => piFooterUi("session_start", { ui }))), [
		"Pi event session_start",
		"context.ui.setFooter",
	]);
});

test("piFooterParts returns the factory's three values and refuses a theme without fg, naming it", () => {
	const [tui, theme, footerData] = [
		{ requestRender() {} },
		{ fg: () => "" },
		{ getExtensionStatuses: () => new Map() },
	];
	assert.deepEqual(piFooterParts("footer statusline", tui, theme, footerData), { tui, theme, footerData });
	assert.equal(refusal(() => piFooterParts("footer statusline", tui, {}, footerData)).field, "footer.theme.fg");
});

test("piExtensionStatuses refuses a status text that is no string, naming its key", () => {
	// Through JSON, as Pi's runtime hands over a value whatever its declared type says.
	const footerData = { getExtensionStatuses: () => new Map<string, string>(JSON.parse('[["limen",1]]')) };
	assert.equal(
		refusal(() => piExtensionStatuses("footer statusline", footerData)).field,
		"footerData.getExtensionStatuses().limen",
	);
});

test("piContextUsage refuses a percent that is no number", () => {
	const context = { getContextUsage: () => JSON.parse('{"tokens":null,"contextWindow":1,"percent":"33"}') };
	assert.equal(refusal(() => piContextUsage("footer statusline", context)).field, "context.getContextUsage().percent");
});

/** A context whose session manager's branch is `entries`. */
function branch(entries: unknown): Pick<PiContext, "sessionManager"> {
	const sessionManager = { getSessionId: () => "s-1", buildContextEntries: () => [], getBranch: () => entries };
	return { sessionManager };
}

// R-125: the status line counts the session's time from the first entry of its branch.
test("piBranchStart gives the time of the branch's first entry, and none for an empty branch", () => {
	const first = "2026-12-01T09:00:00.000Z";
	const entries = [{ type: "model_change", timestamp: first }, { type: "message" }];
	assert.deepEqual(
		[piBranchStart("footer statusline", branch(entries)), piBranchStart("footer statusline", branch([]))],
		[Date.parse(first), undefined],
	);
});

test("piBranchStart refuses a first entry whose time does not read, and a session manager without getBranch", () => {
	const late = refusal(() => piBranchStart("footer statusline", branch([{ timestamp: "yesterday" }])));
	const manager = { sessionManager: { getSessionId: () => "s-1", buildContextEntries: () => [] } };
	assert.deepEqual(
		[late.field, refusal(() => piBranchStart("footer statusline", manager)).field],
		["context.sessionManager.getBranch().0.timestamp", "context.sessionManager.getBranch"],
	);
});

test("piToolInput returns a tool's parameters and refuses parameters that are not an object", () => {
	const input = { handoff: "Done." };
	assert.equal(piToolInput("finish", input), input);
	assert.deepEqual(where(refusal(() => piToolInput("finish", ["Done."]))), ["Pi tool finish", "params"]);
});

test("piCommandArgs returns a command's arguments and refuses arguments that are not a string", () => {
	assert.equal(piCommandArgs("limen", "off"), "off");
	const error = refusal(() => piCommandArgs("limen", ["off"]));
	assert.deepEqual(where(error), ["Pi command limen", "args"]);
	assert.equal(error.message, 'Pi command limen: args: expected a string, got ["off"]');
});

// E-9: the bridge emits the rate-limit event on Pi's event bus, with the limit's type and its reset in epoch ms.
test("piRateLimit returns the bridge's rate-limit event and refuses one whose resetAtMs is not a number", () => {
	const event = {
		rateLimitType: "five_hour",
		resetAt: 1_795_000_000,
		resetAtMs: 1_795_000_000_000,
		status: "rejected",
	};
	assert.equal(piRateLimit(event), event);
	assert.deepEqual(piRateLimit({ status: "rejected" }), { status: "rejected" });
	const error = refusal(() => piRateLimit({ rateLimitType: "five_hour", resetAtMs: "soon" }));
	assert.deepEqual(where(error), ["Pi event kendex:rate-limit", "resetAtMs"]);
});

/** A running job of a project in the OS temporary folder, removed after the test, with the job's transport names set. */
async function runningJob(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-refusal-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const id = "2026-11-24-refusal-1a2b3c4d";
	const job = join(root, ".limen", "jobs", id);
	await writeRecord(job, { state: "running", identity: { pid: 4242, born: "123", bootId: null } });
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_CONTEXT_ROOT: root, LIMEN_JOB_ID: id });
	return job;
}

// T-32 (4): Pi reports a handler's error and goes on, or turns it into an error tool result that only the model sees,
// so the adapter writes a guard's refusal into the job's record before the handler's error reaches Pi.
test("a recorded handler whose guard refuses Pi's payload in a job writes the refusal into the job's record before it rejects", async (t) => {
	const job = await runningJob(t);
	const handler = recorded((raw: unknown) => piEvent("message_end", raw).message.role);
	const rejected = handler({ message: { content: "x" } });
	assert.ok(rejected instanceof Promise, "a refusal gives Pi a promise that rejects once the refusal is written");
	await assert.rejects(rejected, (error) => error instanceof LimenError && error.code === "BAD_DATA");
	const refusal = readRecordSync(job)?.refusal;
	assert.deepEqual(
		[refusal?.event, refusal?.field, refusal?.message],
		["message_end", "message.role", "Pi event message_end: message.role: expected a string, got nothing"],
	);
});

test("a recorded handler returns what its handler returns, and records no error that is not a guard's refusal", async (t) => {
	const job = await runningJob(t);
	const role = recorded((raw: unknown) => piEvent("message_end", raw).message.role);
	const failing = recorded(async () => {
		throw new Error("the hook's own failure");
	});
	assert.equal(role({ message }), "assistant");
	await assert.rejects(failing(), /the hook's own failure/);
	assert.equal(readRecordSync(job)?.refusal, undefined);
});

/**
 * The handlers, tools, commands and event-bus listeners that each hook of `files` registers on a fake `pi`, keyed by
 * the hook's file and their place.
 */
async function registeredHandlers(files: readonly string[]): Promise<Map<string, unknown>> {
	const found = new Map<string, unknown>();
	for (const file of files) {
		const name = relative(REPO, file);
		const pi = {
			on: (event: string, handler: unknown) => found.set(`${name} on ${event} ${found.size}`, handler),
			registerTool: (tool: { name: string; execute: unknown }) => found.set(`${name} tool ${tool.name}`, tool.execute),
			registerCommand: (command: string, entry: { handler: unknown }) =>
				found.set(`${name} command ${command}`, entry.handler),
			sendMessage() {},
			sendUserMessage() {},
			registerEntryRenderer() {},
			events: {
				on: (channel: string, listener: unknown) => {
					found.set(`${name} bus ${channel}`, listener);
					return () => {};
				},
			},
		};
		const hook: unknown = (await import(file)).default;
		assert.ok(typeof hook === "function", `${name} exports its factory`);
		hook(pi);
	}
	return found;
}

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const HOOK_FOLDER = join(REPO, "hook");

/** Every hook file of the repository: each TypeScript file git knows in `hook/`, so a new one is checked too. */
async function hookFiles(): Promise<string[]> {
	return (await knownFilesBelow(REPO, ["hook"])).filter((file) => file.endsWith(".ts"));
}

// T-32 (4), z. 14: a handler registered around the adapter would let a refusal pass with no record, so every handler,
// tool and command of every hook goes through `recorded`, in a job and in a coordinator's session.
test("T-32: every handler, tool, command and event-bus listener a hook registers goes through recorded, in a job and in a coordinator", async (t) => {
	const files = await hookFiles();
	const job = await runningJob(t);
	withEnvironment(t, { LIMEN_GROUP_ID: "group-1" });
	const inJob = await registeredHandlers(files);
	// A coordinator's hook factories read the group switch of the project's published copy (R-137).
	await republish(dirname(dirname(dirname(job))), await testCopyRoot(t));
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_GROUP_ID: "" });
	const inCoordinator = await registeredHandlers(files);
	const unrecorded = [...inJob, ...inCoordinator].filter(([, handler]) => !isRecorded(handler)).map(([key]) => key);
	assert.ok(
		inJob.has("hook/rate-limit.ts bus kendex:rate-limit") &&
			inJob.has("hook/finish.ts tool finish") &&
			inCoordinator.has("hook/wake.ts command limen"),
		[...inJob.keys(), ...inCoordinator.keys()].join("\n"),
	);
	assert.deepEqual(unrecorded, []);
});

// A-082: steering delivers a job's steers and does nothing in a coordinator, so there it registers no handler at all.
test("in a coordinator's session hook/steering.ts registers no handler, and in a job it registers its own", async (t) => {
	const steering = [join(HOOK_FOLDER, "steering.ts")];
	await runningJob(t);
	const inJob = [...(await registeredHandlers(steering)).keys()];
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_GROUP_ID: "" });
	await inTemporaryProject(t, "limen-steering-");
	const inCoordinator = [...(await registeredHandlers(steering)).keys()];
	assert.deepEqual([inJob.length > 0, inCoordinator], [true, []], inJob.join(", "));
});

const SESSION = "coord-refusal";

// T-32 (4), D-055 (2): in a coordinator's session Pi shows a hook's error in the chat and writes nothing, so the hook
// writes the newest refusal into the file of its own process, which `limen status` reads. R-102: the session needs no
// registration, which went with the seat rules, so a session with neither LIMEN_COORDINATOR nor a Herdr pane gets it too.
test("a hook's refusal of a malformed Pi event in a coordinator's session lands in .limen/refusals/, with no registration folder", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const dir = join(p.parent, SESSION);
	await mkdir(dir);
	await writeFile(join(dir, "task.md"), "malformed message_end\n");
	const args = ["--session-dir", join(dir, "session"), "--extension", join(HOOK_FOLDER, "wake.ts")];
	const env = { ...p.env, PI_SESSION_ID: SESSION };
	const run = spawnSync(p.pi, [...args, `@${join(dir, "task.md")}`], {
		cwd: p.root,
		env,
		encoding: "utf8",
	});
	assert.equal(run.status, 0, run.stderr);
	const folder = join(p.root, ".limen", "refusals");
	const names = existsSync(folder) ? await readdir(folder) : [];
	// The fake engine runs the hook in its own process, whose pid names the file with the process's start time.
	const ownFile = new RegExp(`^${run.pid}-\\d+\\.json$`);
	const written = names.length === 1 ? JSON.parse(await readFile(join(folder, names[0] ?? ""), "utf8")) : {};
	assert.deepEqual(
		[
			names.map((name) => ownFile.test(name)),
			[written.event, written.field, written.message],
			existsSync(join(p.root, ".limen", "coordinators")),
			run.stderr.includes("Pi event message_end: message:"),
		],
		[[true], ["message_end", "message", "Pi event message_end: message: expected an object, got nothing"], false, true],
	);
});
