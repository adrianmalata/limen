// test/fake-engine.mjs: each Pi 1.11.0 behaviour it reproduces, its model's view, transcript and engine environment.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { at, boolean, object, optionalFields, string } from "../src/boundary.ts";
import { readSessionFile } from "../src/job/usage.ts";
import {
	engineEvents,
	engineLines,
	engineViews,
	registerThisProcess,
	testProject,
	transcriptEntry,
	until,
	writeRecord,
} from "./test-project.ts";

const FAKE_ENGINE = fileURLToPath(new URL("./fake-engine.mjs", import.meta.url));
/** Pi's agent directory of the fake engine in these tests, below each test's own folder. */
const AGENT_DIR = "agent";
const WAKE_HOOK = fileURLToPath(new URL("../hook/wake.ts", import.meta.url));
const SESSION = "coord";

/**
 * Runs the fake engine on the script `task` in a new folder, with one test extension: `body` is its factory's body with
 * `pi`, and its `note(value)` adds a JSON line to seen.jsonl; `files` are written in the folder first, by their paths
 * in it, and `flags` go on the engine's command line before the prompt. Returns the folder, the engine's record dir.
 */
async function fake(
	t: TestContext,
	task: string,
	body: string,
	files: Record<string, string> = {},
	flags: readonly string[] = [],
): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "limen-fake-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	for (const [name, text] of Object.entries(files)) {
		await mkdir(dirname(join(dir, name)), { recursive: true });
		await writeFile(join(dir, name), text);
	}
	const seen = JSON.stringify(join(dir, "seen.jsonl"));
	const source = `import { appendFileSync } from "node:fs";\nconst note = (value) => appendFileSync(${seen}, \`\${JSON.stringify(value ?? null)}\\n\`);\nexport default function test(pi) {\n${body}\n}\n`;
	await writeFile(join(dir, "test.mjs"), source);
	await writeFile(join(dir, "task.md"), task);
	again(dir, ...flags, `@${join(dir, "task.md")}`);
	return dir;
}
/**
 * Runs the fake engine once more in the folder `fake` made, on the session folder there, with `prompt`'s arguments.
 * Its home and Pi's agent directory are in that folder, so no file of the account enters a view. Its stdout, Pi's JSON
 * stream, is added to stdout.jsonl there, and its stderr, where it writes what Pi writes on its extension error
 * channel, to stderr.txt.
 */
function again(dir: string, ...prompt: string[]): void {
	const args = ["--session-dir", join(dir, "session"), "--extension", join(dir, "test.mjs"), ...prompt];
	const [stream, errors] = [openSync(join(dir, "stdout.jsonl"), "a"), openSync(join(dir, "stderr.txt"), "a")];
	try {
		execFileSync(process.execPath, [FAKE_ENGINE, ...args], {
			cwd: dir,
			env: { PATH: process.env.PATH ?? "", HOME: dir, PI_CODING_AGENT_DIR: join(dir, AGENT_DIR) },
			stdio: ["ignore", stream, errors],
			timeout: 30_000,
		});
	} finally {
		closeSync(stream);
		closeSync(errors);
	}
}
/** The last record of each call's view: its prompt, or the result its call brought. */
const lastRecords = (dir: string) => engineViews(dir).map((view) => view.messages.at(-1));
/** A user record of `text`. */
const asked = (text: string) => ({ role: "user", text: [text] });
/** A test extension's lines that send `send` once, at the first agent_settled. */
const afterFirstSettle = (send: string) =>
	`let settled = 0;\npi.on("agent_settled", () => { settled += 1; if (settled === 1) { ${send}; } });`;
const WAKE =
	'pi.sendMessage({ customType: "wake", content: "wake", display: false }, { deliverAs: "followUp", triggerTurn: true })';

test("before_agent_start fires once per run, and its message enters that run's call after the run's trigger", async (t) => {
	const dir = await fake(
		t,
		"say done",
		`let n = 0;\npi.on("before_agent_start", (event) => { n += 1; note(event.messageType); return { message: { customType: "cue", content: \`cue \${n}\`, display: false } }; });\n${afterFirstSettle(WAKE)}`,
	);
	assert.deepEqual(
		{ runs: engineLines(dir, "seen.jsonl"), prompts: lastRecords(dir) },
		{ runs: ["user", "custom"], prompts: [asked("say done\n\ncue 1"), asked("wake\n\ncue 2")] },
	);
});

test("a steer sent while a call runs enters the next call of the same run", async (t) => {
	const dir = await fake(
		t,
		"say done",
		'let sent = false;\npi.on("message_end", (event) => { if (!sent && event.message.role === "assistant") { sent = true; pi.sendUserMessage("steer now", { deliverAs: "steer" }); } });',
	);
	assert.deepEqual(
		engineViews(dir).map((view) => [view.path, view.messages.at(-1)]),
		[
			["fresh", asked("say done")],
			["reuse", asked("steer now")],
		],
	);
});

test("a nextTurn message waits for the next run and enters it after its trigger", async (t) => {
	const dir = await fake(
		t,
		"say done",
		`let ended = 0;\npi.on("turn_end", () => { ended += 1; if (ended === 1) pi.sendMessage({ customType: "later", content: "later", display: false }, { deliverAs: "nextTurn" }); });\n${afterFirstSettle(WAKE)}`,
	);
	assert.deepEqual(lastRecords(dir), [asked("say done"), asked("wake\n\nlater")]);
});

test("a message sent with triggerTurn false while a run is busy is held to the turn's end and starts no run", async (t) => {
	const dir = await fake(
		t,
		"say done",
		`let sent = false;\npi.on("message_start", (event) => { if (!sent && event.message.role === "assistant") { sent = true; pi.sendMessage({ customType: "held", content: "held", display: false }, { deliverAs: "followUp", triggerTurn: false }); } });\n${afterFirstSettle(WAKE)}`,
	);
	assert.deepEqual(lastRecords(dir), [asked("say done"), asked("held\n\nwake")]);
});

test("a message sent with triggerTurn false while idle is appended at once and starts no run", async (t) => {
	const dir = await fake(
		t,
		"say done",
		'pi.on("session_start", () => pi.sendMessage({ customType: "context", content: "context first", display: false }, { triggerTurn: false }));',
	);
	// E-23: the message stands before Pi's `system` entry of the session's first run, so the bridge imports it as
	// history, and Claude Code's reply comes before the run's prompt.
	assert.deepEqual(
		engineViews(dir).map((view) => view.messages),
		[[asked("context first"), { role: "assistant", text: ["No response requested."] }, asked("say done")]],
	);
});

test("a tool_call handler's block stops the call, and its reason is the result in the next call", async (t) => {
	const dir = await fake(
		t,
		"tool rm -rf x\nsay done",
		'pi.on("tool_call", (event) => ({ block: true, reason: "blocked " + event.input.command }));\npi.on("tool_result", () => note("tool_result"));',
	);
	assert.deepEqual(
		{ results: engineLines(dir, "seen.jsonl"), last: lastRecords(dir).at(-1) },
		{ results: [], last: { role: "tool", text: ["blocked rm -rf x"], tools: ["mcp__custom-tools__bash"] } },
	);
});

test("a tool_result handler's content replaces the tool's result in the next call", async (t) => {
	const dir = await fake(
		t,
		"tool ls\nsay done",
		'pi.on("tool_result", () => ({ content: [{ type: "text", text: "patched result" }] }));',
	);
	assert.deepEqual(lastRecords(dir), [
		asked("tool ls\nsay done"),
		{ role: "tool", text: ["patched result"], tools: ["mcp__custom-tools__bash"] },
	]);
});

// R-043: the communication hook's reminders ride the results of Pi's edit and write tools, whose input names `path`.
test("edit and write call Pi's edit and write tools with { path }, through tool_call and tool_result, and write the file", async (t) => {
	const dir = await fake(
		t,
		"write notes/a.md\nedit notes/a.md\nsay done",
		'for (const name of ["tool_call", "tool_result"]) pi.on(name, (event) => note([name, event.toolName, event.input]));',
	);
	const path = { path: "notes/a.md" };
	assert.deepEqual(
		{ seen: engineLines(dir, "seen.jsonl"), file: readFileSync(join(dir, "notes", "a.md"), "utf8") },
		{
			seen: [
				["tool_call", "write", path],
				["tool_result", "write", path],
				["tool_call", "edit", path],
				["tool_result", "edit", path],
			],
			file: "fake write\nfake edit\n",
		},
	);
});

test("a tool_result handler's content replaces an edit's result in the next call, after Pi's write result", async (t) => {
	const dir = await fake(
		t,
		"write notes/a.md\nedit notes/a.md\nsay done",
		'pi.on("tool_result", (event) => (event.toolName === "edit" ? { content: [{ type: "text", text: "patched edit" }] } : undefined));',
	);
	assert.deepEqual(lastRecords(dir).slice(1), [
		{ role: "tool", text: ["Successfully wrote to notes/a.md"], tools: ["mcp__custom-tools__write"] },
		{ role: "tool", text: ["patched edit"], tools: ["mcp__custom-tools__edit"] },
	]);
});

/** A test extension's line that registers a tool of `name`, as a hook registers `finish`. */
const registers = (name: string) =>
	`pi.registerTool({ name: "${name}", label: "${name}", description: "${name}", parameters: { type: "object" }, execute: async () => ({ content: [] }) });`;

// A-081, R-045: Pi 1.11.0's active tools are its defaults and every tool an extension registers; `--tools` replaces
// them with the names it lists that are a built-in or a registered tool (`core/sdk.js:140-149`,
// `core/agent-session.js:1265-1271`), and the bridge serves exactly those (E-5).
test("the model view lists Pi's defaults and each registered tool without --tools, and with it only the listed names that are a built-in or a registered tool", async (t) => {
	const body = `${registers("finish")}\n${registers("extra")}`;
	const plain = await fake(t, "say done", body);
	const listed = await fake(t, "say done", body, {}, ["--tools", "read,bash,finish,nonesuch"]);
	const served = (names: readonly string[]) => names.map((name) => `mcp__custom-tools__${name}`);
	assert.deepEqual(
		{ plain: engineViews(plain)[0]?.tools, listed: engineViews(listed)[0]?.tools },
		{ plain: served(["read", "bash", "edit", "write", "finish", "extra"]), listed: served(["read", "bash", "finish"]) },
	);
});

test("a run ends with agent_end, then agent_settled", async (t) => {
	const names = ["agent_start", "agent_end", "agent_settled", "session_shutdown"];
	const dir = await fake(t, "say done", `for (const name of ${JSON.stringify(names)}) pi.on(name, () => note(name));`);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), names);
});

// R-207 Change 2: Pi 1.11.0 awaits each agent_before_settle handler, appends the custom messages it returns with no
// message_end of their own (`core/agent-session.js:680-705`, `:736-742`), and with continue runs one more turn of the
// run (`:1592-1600`, `:1707-1729`), whose call holds the message as a user record (E-11).
test("an agent_before_settle handler's custom message with continue enters one more call of the run as a user record, with no message_end of its own", async (t) => {
	const message = '{ type: "custom_message", customType: "held", content: "held result", display: false }';
	const dir = await fake(
		t,
		"say done",
		`let ends = 0;\npi.on("message_end", (event) => note(event.message.role));\npi.on("agent_before_settle", async (event) => { ends += 1; note({ outcome: event.outcome, entries: event.entries.length, continue: event.continue }); return ends === 1 ? { entries: [${message}], continue: true } : undefined; });`,
	);
	const settle = { outcome: "completed", entries: 0, continue: false };
	assert.deepEqual(
		{ seen: engineLines(dir, "seen.jsonl"), prompts: lastRecords(dir) },
		{
			seen: ["system", "user", "assistant", settle, "assistant", settle],
			prompts: [asked("say done"), asked("held result")],
		},
	);
});

// `core/agent-session.js:723-732`, `:1722-1726`: a continue with no entry after the model's reply leaves no runnable
// context, so Pi reports it on the extension error channel and the run settles.
test("an agent_before_settle handler's continue with no entry after the model's reply runs no call, and Pi reports it", async (t) => {
	const dir = await fake(t, "say done", 'pi.on("agent_before_settle", () => ({ continue: true }));');
	assert.deepEqual(
		{ calls: engineViews(dir).length, errors: readFileSync(join(dir, "stderr.txt"), "utf8") },
		{
			calls: 1,
			errors:
				"Extension error (<boundary>): agent_before_settle requested continuation without runnable model context\n",
		},
	);
});

// R-207 Decision 4: Pi's handler context gives `hasPendingMessages`, whether a steer or a follow-up of the owner waits
// in Pi's queue (`core/agent-session.js:2150-2152`, `:3021`), and `signal`, the agent's (`:3013`), which pi-agent-core
// holds only while a loop runs (`pi-agent-core/dist/agent.js:220-222`, `:389-395`), so none at the run's end; a steer
// queued there makes the run go on with it (`core/agent-session.js:730-733`, `:1719-1725`).
test("an agent_before_settle handler gets no signal, and hasPendingMessages once an owner's steer waits, which the run then takes", async (t) => {
	const dir = await fake(
		t,
		"say done",
		[
			'pi.on("message_end", (event, ctx) => { if (event.message.role === "assistant") note({ signal: typeof ctx.signal?.aborted }); });',
			"let ends = 0;",
			'pi.on("agent_before_settle", async (event, ctx) => { ends += 1; const before = ctx.hasPendingMessages(); if (ends === 1) { pi.sendUserMessage("steer now", { deliverAs: "steer" }); await new Promise((resolve) => setTimeout(resolve, 0)); } note({ signal: ctx.signal === undefined ? "none" : "given", before, after: ctx.hasPendingMessages() }); });',
		].join("\n"),
	);
	const loop = { signal: "boolean" };
	assert.deepEqual(
		{ seen: engineLines(dir, "seen.jsonl"), prompts: lastRecords(dir) },
		{
			seen: [
				loop,
				{ signal: "none", before: false, after: true },
				loop,
				{ signal: "none", before: false, after: false },
			],
			prompts: [asked("say done"), asked("steer now")],
		},
	);
});

// `core/agent-session.js:589-591`: the outcome is that of the run's last turn.
test("agent_before_settle carries the outcome error after a run whose last turn failed", async (t) => {
	const dir = await fake(
		t,
		"error the limit\nsay done",
		'pi.on("agent_before_settle", (event) => note(event.outcome));',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), ["error"]);
});

test("compact writes the compaction entry, rebuilds the context and awaits session_compact before the next call", async (t) => {
	const dir = await fake(
		t,
		"compact overflow retry\nsay done",
		`pi.on("context", () => note("context"));\npi.on("session_compact", (event) => note({ entry: event.compactionEntry.type, reason: event.reason, willRetry: event.willRetry, fromExtension: event.fromExtension }));\n${afterFirstSettle(WAKE)}`,
	);
	// The three messages before the compaction: Pi's `system` entry of the session's first run (E-23), the task, the reply.
	const summary =
		"The conversation history before this point was compacted into the following summary:\n\n<summary>\nThe fake engine's summary of 3 messages.\n</summary>";
	assert.deepEqual(
		{ seen: engineLines(dir, "seen.jsonl"), next: engineViews(dir)[1]?.messages[0] },
		{
			seen: ["context", { entry: "compaction", reason: "overflow", willRetry: true, fromExtension: false }, "context"],
			next: asked(summary),
		},
	);
});

test("compact manual aborts an active run first, which settles aborted and does not go on, then compacts", async (t) => {
	const dir = await fake(
		t,
		"tool ls\ncompact manual\ntool pwd\nsay done",
		'pi.on("agent_settled", (event) => note({ aborted: event.aborted }));\npi.on("session_compact", (event) => note({ compact: event.reason }));\npi.on("tool_execution_start", (event) => note({ tool: event.args.command }));',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [{ tool: "ls" }, { aborted: true }, { compact: "manual" }]);
});

test("compact threshold during the task's run compacts in its next call's preparation, before that call's view", async (t) => {
	const task = "tool ls\ncompact threshold\ntool pwd\nsay done";
	const dir = await fake(t, task, "");
	// The four messages before the compaction: Pi's `system` entry (E-23), the task, the tool call and its result.
	const summary =
		"The conversation history before this point was compacted into the following summary:\n\n<summary>\nThe fake engine's summary of 4 messages.\n</summary>";
	const bash = ["mcp__custom-tools__bash"];
	assert.deepEqual(engineViews(dir)[1] && [engineViews(dir)[1]?.path, engineViews(dir)[1]?.messages], [
		"rebuild",
		[
			asked(summary),
			{ role: "assistant", text: [], tools: bash },
			{ role: "tool", text: ["(no output)"], tools: bash },
			asked(task),
			{ role: "user", text: [], notice: "history replaced" },
		],
	]);
});

test("compact threshold outside the task's run compacts when the next run ends, between agent_end and agent_settled", async (t) => {
	const names = ["agent_end", "session_compact", "agent_settled"];
	const dir = await fake(
		t,
		"compact threshold\nsay done",
		`for (const name of ${JSON.stringify(names)}) pi.on(name, () => note(name));`,
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), names);
});

// R-039: a hook reads which messages the model's context still holds through Pi's `buildContextEntries`
// (`core/session-manager.js:201-231`): the latest compaction, the entries it kept, then every entry after it. The run
// after the compaction is the session's first, so its three message entries are Pi's `system` entry (E-23), the task
// and the reply.
test("the context's buildContextEntries gives Pi's compaction-aware entries: a custom message from before a compact is gone after it, one sent after it is there", async (t) => {
	const kinds =
		"const kinds = (context) => context.sessionManager.buildContextEntries().map((entry) => entry.customType ?? entry.type);";
	const dir = await fake(
		t,
		"compact manual\nsay done",
		[
			kinds,
			'pi.on("session_start", (_event, context) => { pi.sendMessage({ customType: "early", content: "early", display: false }); note(kinds(context)); });',
			'pi.on("session_compact", (_event, context) => { note(kinds(context)); pi.sendMessage({ customType: "late", content: "late", display: false }); });',
			'pi.on("agent_settled", (_event, context) => note(kinds(context)));',
		].join("\n"),
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [
		["early"],
		["compaction"],
		["compaction", "late", "message", "message", "message"],
	]);
});

test("the AGENTS* file of Pi's agent directory that the test sets enters the view, and none of the account's", async (t) => {
	const dir = await fake(t, "say done", "", { [`${AGENT_DIR}/AGENTS.md`]: "agent-dir-marker\n" });
	assert.deepEqual(engineViews(dir)[0]?.system.append, ["# CLAUDE.md\n\nagent-dir-marker\n"]);
});

test("--continue opens the session file Pi continues: the most recently changed one, so after new the newer session", async (t) => {
	const dir = await fake(t, "new\nsay first", "");
	again(dir, "--continue", "say again");
	assert.deepEqual(engineViews(dir).at(-1)?.messages, [
		asked("new\nsay first"),
		{ role: "assistant", text: ["first"] },
		asked("say again"),
	]);
});

// R-120: Pi records the entry before a session's first run (`core/agent-session.js#L1460-L1468`); a continuation's
// copied session already holds it, and step 4.2 (c) saw no new one there.
test("E-23: Pi's empty system entry enters the transcript once, after a custom message sent before the session's first run and before its prompt; a later run and a continued session add none", async (t) => {
	const dir = await fake(
		t,
		"say first",
		`pi.on("session_start", () => pi.sendMessage({ customType: "context", content: "context", display: false }, { triggerTurn: false }));\n${afterFirstSettle(WAKE)}`,
	);
	again(dir, "--continue", "say again");
	const entries = engineLines(join(dir, "session"), "fake.jsonl", transcriptEntry).filter(
		(entry) => entry.type !== "session",
	);
	assert.deepEqual(
		{
			kinds: entries.map((entry) => entry.customType ?? entry.message?.role ?? entry.type),
			system: entries.flatMap((entry) => (entry.message?.role === "system" ? [entry.message.content] : [])),
		},
		{
			kinds: [
				...["context", "system", "user", "assistant", "wake", "assistant"],
				...["context", "user", "assistant", "wake", "assistant"],
			],
			system: [""],
		},
	);
});

// E-23: from Pi 1.9.1 the system prompt names its model in a `model` section (`core/system-prompt.js:115-116`), so the
// sections differ from the recorded ones once the model does (`core/agent-session.js:1460-1468`).
test("a continuation on another model starts its first run with one more system entry, and one on the same model with none", async (t) => {
	const dir = await fake(t, "say first", "", {}, ["--provider", "demo", "--model", "one"]);
	again(dir, "--provider", "demo", "--model", "one", "--continue", "say again");
	again(dir, "--provider", "demo", "--model", "two", "--continue", "say more");
	const entries = engineLines(join(dir, "session"), "fake.jsonl", transcriptEntry);
	assert.deepEqual(
		entries.flatMap((entry) => entry.message?.role ?? []),
		[...["system", "user", "assistant"], ...["user", "assistant"], ...["system", "user", "assistant"]],
	);
});

/** The type of an event of Pi's JSON stream; its other fields are not read. */
const eventType = (value: unknown, field: string) => string(object()(value, field).get("type"), at(field, "type"));

// From Pi 1.6.0 print mode subscribes to the session before it runs the session_start handlers
// (`modes/print-mode.js:57-73`), so the stream the wrapper reads starts with what Limen's hooks add there.
test("the JSON stream holds the entry and the message a session_start handler adds, before the run's agent_start", async (t) => {
	const dir = await fake(
		t,
		"say done",
		'pi.on("session_start", () => { pi.appendEntry("times", { at: 1 }); pi.sendMessage({ customType: "context", content: "context", display: false }, { triggerTurn: false }); });',
	);
	const printed = engineLines(dir, "stdout.jsonl", eventType);
	assert.deepEqual(printed.slice(0, 4), ["entry_appended", "message_start", "message_end", "agent_start"]);
});

// From Pi 1.6.0 a listener's error is an extension error (`core/extensions/loader.js:454-471`), which print mode writes
// on stderr as a handler's (`modes/print-mode.js:98-100`).
test("a listener of pi.events that throws is reported on stderr as an extension error, and the run goes on", async (t) => {
	const dir = await fake(
		t,
		"rate-limit five_hour 1\nsay done",
		'pi.events.on("kendex:rate-limit", () => { throw new Error("boom"); });',
	);
	assert.deepEqual(
		{ errors: readFileSync(join(dir, "stderr.txt"), "utf8"), calls: engineViews(dir).length },
		{ errors: `Extension error (${join(dir, "test.mjs")}): boom\n`, calls: 1 },
	);
});

test("a reload while a run is active is refused, as Pi refuses /reload while it streams", async (t) => {
	const dir = await fake(
		t,
		"tool ls\nreload\nsay done",
		'pi.on("session_start", (event) => note({ start: event.reason }));\npi.on("session_shutdown", (event) => note({ shutdown: event.reason }));',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [{ start: "startup" }, { shutdown: "quit" }]);
});

test("new while a run is active aborts that run first, so it settles aborted before the new session starts", async (t) => {
	const dir = await fake(
		t,
		"tool ls\nnew\nsay done",
		'pi.on("session_start", (event) => note({ start: event.reason }));\npi.on("agent_settled", (event) => note({ aborted: event.aborted }));',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [{ start: "startup" }, { aborted: true }, { start: "new" }]);
});

test("session_start carries Pi's reason: startup at the start, then reload, then new with the previous session file", async (t) => {
	const dir = await fake(
		t,
		"reload\nnew\nsay done",
		'pi.on("session_start", (event) => note({ reason: event.reason, previous: event.previousSessionFile }));',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [
		{ reason: "startup" },
		{ reason: "reload" },
		{ reason: "new", previous: join(dir, "session", "fake.jsonl") },
	]);
});

// R-223: Pi's prompt checks the provider's login before its run starts (`core/agent-session.js:1848-1857`), so a word
// before no-login that would make a model call makes none.
test("no-login writes Pi's no-login line and its login help on stderr and exits 1 before the run starts, with no model call", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-fake-login-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const seen = JSON.stringify(join(dir, "seen.jsonl"));
	const events = JSON.stringify(["session_start", "before_agent_start", "agent_start", "session_shutdown"]);
	const source = `import { appendFileSync } from "node:fs";\nexport default function test(pi) {\n\tfor (const name of ${events}) pi.on(name, () => appendFileSync(${seen}, \`\${JSON.stringify(name)}\\n\`));\n}\n`;
	await writeFile(join(dir, "test.mjs"), source);
	await writeFile(join(dir, "task.md"), "tool true\nno-login\n");
	const args = [
		"--session-dir",
		join(dir, "session"),
		"--extension",
		join(dir, "test.mjs"),
		"--provider",
		"openai-codex",
	];
	const run = spawnSync(process.execPath, [FAKE_ENGINE, ...args, `@${join(dir, "task.md")}`], {
		cwd: dir,
		env: { PATH: process.env.PATH ?? "", HOME: dir, PI_CODING_AGENT_DIR: join(dir, AGENT_DIR) },
		encoding: "utf8",
		timeout: 30_000,
	});
	assert.deepEqual(
		{
			status: run.status,
			stderr: run.stderr.split("\n").slice(0, 3),
			seen: engineLines(dir, "seen.jsonl"),
			calls: engineViews(dir).length,
		},
		{
			status: 1,
			stderr: [
				"No API key found for openai-codex.",
				"",
				"Use /login to log into a provider via OAuth or API key. See:",
			],
			seen: ["session_start", "session_shutdown"],
			calls: 0,
		},
	);
});

test("the context event holds every message of the call, those of the earlier turns included", async (t) => {
	const dir = await fake(
		t,
		"say done",
		'let sent = false;\npi.on("context", (event) => note(event.messages.map((message) => message.role)));\npi.on("message_end", (event) => { if (!sent && event.message.role === "assistant") { sent = true; pi.sendUserMessage("steer now", { deliverAs: "steer" }); } });',
	);
	assert.deepEqual(engineLines(dir, "seen.jsonl"), [["user"], ["user", "assistant", "user"]]);
});

// R-096 open point 1: Pi's prompt defers itself while agent_settled is emitted and runs before the settle returns.
test("a message a hook sends during agent_settled gets its run after the first settle, settled once more, before session_shutdown", async (t) => {
	const dir = await fake(
		t,
		"say done",
		`${afterFirstSettle('pi.sendUserMessage("after settle")')}\npi.on("agent_settled", () => note("agent_settled"));\npi.on("session_shutdown", () => note("session_shutdown"));`,
	);
	assert.deepEqual(
		{ seen: engineLines(dir, "seen.jsonl"), prompts: lastRecords(dir) },
		{
			seen: ["agent_settled", "agent_settled", "session_shutdown"],
			prompts: [asked("say done"), asked("after settle")],
		},
	);
});

/**
 * A test extension's lines: a command `race` that sends two user messages in one stretch, the second with `options`,
 * and returns once a run that reached its agent_end has settled; it notes each run's start, each user message that
 * enters, each agent_end and each settle, with whether the session read idle there.
 */
const race = (options: string) => `let race;
let ended = false;
pi.on("before_agent_start", (event) => note({ start: event.prompt }));
pi.on("message_start", (event) => { if (event.message.role === "user") note({ enter: event.message.content[0].text }); });
pi.on("agent_end", (_event, context) => { ended = true; note({ end: true, idle: context.isIdle() }); });
pi.on("agent_settled", (event, context) => { note({ settled: event.aborted, idle: context.isIdle() }); if (ended) race?.(); });
pi.registerCommand("race", { handler: () => { pi.sendUserMessage("first"); pi.sendUserMessage("second"${options}); return new Promise((resolve) => (race = resolve)); } });`;

/** A note of `race` in seen.jsonl, with no field but those it writes. */
function raceNote(value: unknown, field: string) {
	const fields = object(["start", "enter", "end", "settled", "idle"])(value, field);
	return optionalFields(fields, field, { start: string, enter: string, end: boolean, settled: boolean, idle: boolean });
}

/**
 * What the extension of `race` with `options` saw: each run's start, each message that entered, and Pi's reported
 * errors.
 */
async function raced(t: TestContext, options: string) {
	const dir = await fake(t, "/race\nsay done", race(options));
	const seen = engineLines(dir, "seen.jsonl", raceNote);
	return {
		starts: seen.flatMap((one) => (one.start === undefined ? [] : [one.start])),
		entered: seen.flatMap((one) => (one.enter === undefined ? [] : [one.enter])),
		idleAtEnds: seen.flatMap((one) => (one.end ? [one.idle] : [])),
		errors: readFileSync(join(dir, "stderr.txt"), "utf8"),
	};
}

// From Pi 1.8.0 a prompt reads again whether a run is active once its preparation has ended, just before it would start
// one (`core/agent-session.js:1811-1819`); before, both sends started a run and the second was lost (A-090).
test("E-21: of two sends made in one stretch while the session is idle the first starts the run and the second enters it by its deliverAs", async (t) => {
	const task = "/race\nsay done";
	assert.deepEqual(await raced(t, ', { deliverAs: "followUp" }'), {
		starts: [task, "first"],
		entered: ["first", "second", task],
		idleAtEnds: [false, false],
		errors: "",
	});
});

test("E-21: a second send of the stretch with no deliverAs enters no run, and Pi reports its error", async (t) => {
	const task = "/race\nsay done";
	assert.deepEqual(await raced(t, ""), {
		starts: [task, "first"],
		entered: ["first", task],
		idleAtEnds: [false, false],
		errors:
			"Extension error (<runtime>): Agent is already processing. Specify streamingBehavior ('steer' or 'followUp') to queue the message.\n",
	});
});

// R-024 open point 3: a line that is no Pi entry is one that limen stats names under Not read.
test("the fake's transcript is Pi-shaped: src/job/usage.ts reads every line of it", async (t) => {
	const dir = await fake(
		t,
		"tool ls\ncompact threshold\nsay done",
		'pi.on("before_agent_start", () => ({ message: { customType: "cue", content: "cue", display: false } }));',
	);
	const read = readSessionFile(join(dir, "session", "fake.jsonl"));
	assert.deepEqual(
		{ unread: read.unread, kinds: read.entries.map((entry) => entry.kind) },
		{ unread: [], kinds: ["user", "custom_message", "assistant", "assistant"] },
	);
});

// R-087 (e): a test of a job's environment shows a dropped name of any kind, not only a Limen, Herdr or Pi one.
test("the fake engine records the name of every variable of its environment in fake-env.json, and no value", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-fake-env-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	await writeFile(join(dir, "task.md"), "say recorded\n");
	const env = { PATH: process.env.PATH ?? "", DEMO_API_TOKEN: "dummy-not-a-secret", LIMEN_JOB: "1" };
	execFileSync(process.execPath, [FAKE_ENGINE, "--session-dir", join(dir, "session"), `@${join(dir, "task.md")}`], {
		cwd: dir,
		env,
		stdio: "ignore",
	});
	const recorded = readFileSync(join(dir, "fake-env.json"), "utf8");
	assert.deepEqual(
		[JSON.parse(recorded), recorded.includes("dummy-not-a-secret")],
		[["DEMO_API_TOKEN", "LIMEN_JOB", "PATH"], false],
	);
});

// A-124: the wrapper's TERM to the engine's process group after a worker's `limen ask` met block's mkfifo on GitHub's
// runner, and the engine ended on the failed call with no `sigterm`. The mkfifo first on the PATH here sends that TERM
// itself and then makes the FIFO with the system's mkfifo, so the TERM meets block's mkfifo in every run, with no wait.
test("A-124: a TERM to the engine's process group while block makes its FIFO reaches the engine, which records sigterm and exits 143", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-fake-term-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const bin = join(dir, "bin");
	await mkdir(bin);
	// The engine leads a process group of its own, so its pid, this script's parent's, names that group; dropping the
	// PATH's first entry, this folder, leaves the system's mkfifo to make the FIFO.
	const term = `#!/bin/sh\nkill -s TERM -- "-$PPID"\nPATH="\${PATH#*:}" exec mkfifo "$@"\n`;
	await writeFile(join(bin, "mkfifo"), term, { mode: 0o755 });
	await writeFile(join(dir, "task.md"), "block\n");
	const engine = spawn(
		process.execPath,
		[FAKE_ENGINE, "--session-dir", join(dir, "session"), `@${join(dir, "task.md")}`],
		{
			cwd: dir,
			env: { PATH: `${bin}:${process.env.PATH ?? ""}`, HOME: dir, PI_CODING_AGENT_DIR: join(dir, AGENT_DIR) },
			detached: true,
			stdio: ["ignore", "ignore", "pipe"],
			signal: t.signal,
			killSignal: "SIGKILL",
		},
	);
	let errors = "";
	engine.stderr.setEncoding("utf8").on("data", (chunk: string) => {
		errors += chunk;
	});
	// mkfifo holds the engine's stderr, so the stream closes once the engine and the mkfifo here have both ended.
	const [code] = await once(engine, "close");
	const events = engineEvents(dir).map(({ event }) => event);
	assert.deepEqual([code, events.includes("sigterm")], [143, true], errors);
});

/**
 * The source of an extension that holds the session's first turn at its start until one write to the FIFO
 * `hold-gate` in `dir`, and writes `held` there while it holds; later turns are not held.
 */
function holdExtension(dir: string): string {
	const gate = JSON.stringify(join(dir, "hold-gate"));
	const held = JSON.stringify(join(dir, "held"));
	return `import { createReadStream, writeFileSync } from "node:fs";
let first = true;
export default function hold(pi) {
	pi.on("turn_start", async () => {
		if (!first) {
			return;
		}
		first = false;
		const released = new Promise((resolve) => createReadStream(${gate}).once("data", resolve));
		writeFileSync(${held}, "");
		await released;
	});
}
`;
}

/**
 * A done job of the project, written by hand: its record, then its ready mark, so its done record wakes the project's
 * registered coordinator (A-033).
 */
async function finished(jobs: string, id: string): Promise<void> {
	const job = join(jobs, id);
	await writeRecord(job, { state: "done", label: id, finishedAt: new Date().toISOString() });
	await mkdir(join(job, "notify"), { recursive: true });
	await writeFile(join(job, "notify", "ready"), "1\n");
}

// A run that settled before the follow-up queued during its turn entered made the wake hook count that wake as
// unconfirmed and send it again: the extra wake of test/hook/wake.test.ts (R-096).
test("a wake sent while a coordinator's turn runs enters the same run before the run settles, so the session hears it once", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// The engine below is this process's child, so its hook is the project's registered coordinator's.
	await registerThisProcess(p.root);
	const dir = join(p.parent, SESSION);
	mkdirSync(dir);
	execFileSync("mkfifo", [join(dir, "hold-gate")]);
	writeFileSync(join(dir, "hold.mjs"), holdExtension(dir));
	writeFileSync(join(dir, "task.md"), "block\n");
	const jobs = join(p.root, ".limen", "jobs");
	const [early, late] = ["2026-11-21-early-0001", "2026-11-21-late-0002"];
	await finished(jobs, early);
	const args = ["--session-dir", join(dir, "session"), "--extension", WAKE_HOOK, "--extension", join(dir, "hold.mjs")];
	const options = { cwd: p.root, env: { ...p.env, PI_SESSION_ID: SESSION }, stdio: "ignore" } as const;
	spawn(p.pi, [...args, `@${join(dir, "task.md")}`], options);
	const wakes = (id: string) =>
		engineEvents(dir).filter((event) => event.text?.startsWith("Limen job") && event.text.includes(id));
	// The early job's wake opens a turn, which holds; the late job ends meanwhile, and the hook sends its wake then.
	await until(dir, () => existsSync(join(dir, "held")), t.signal);
	await finished(jobs, late);
	await until(dir, () => wakes(late).length > 0, t.signal);
	// A delivered slot, or a claim blocked after two attempts, means every wake of the late job is recorded.
	const notify = (path: string) => join(jobs, late, "notify", path);
	// R-242, R-246: opened to read and write, the FIFO opens at once, where a write-only open waits for a reader with no
	// bound, so a dead engine fails the wait below instead of holding the test; kept open until the late job's wakes are
	// recorded, it holds the line for a reader that opens it late.
	const gate = await open(join(dir, "hold-gate"), "r+");
	try {
		await gate.write("go\n");
		await until(
			jobs,
			() => existsSync(notify(`delivered/${SESSION}`)) || existsSync(notify(`claims/${SESSION}/blocked`)),
			t.signal,
		);
	} finally {
		await gate.close();
	}
	assert.deepEqual(
		{
			wakes: [early, late].map((id) => wakes(id).map((wake) => wake.event)),
			unconfirmed: existsSync(notify("unconfirmed")),
		},
		// Every wake is a follow-up custom message (E-16): the early one starts the run, and the late one joins it.
		{ wakes: [["followUp"], ["followUp"]], unconfirmed: false },
	);
});
