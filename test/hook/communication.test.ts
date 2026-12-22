// hook/communication.ts: the context message, start times, turn cue, decision list, reminders and timer guard it gives.
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { appendFile, cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import limenCommunication from "../../hook/communication.ts";
import { LimenError } from "../../src/outcome.ts";
import { ownerParts, ticketPart } from "../../src/project/owner-view.ts";
import { contextMessage, markdownSection } from "../../src/runtime/context-message.ts";
import { timerRefusal } from "../../src/runtime/mistake-guard.ts";
import type { PiEntryRenderer } from "../../src/runtime/pi-api.ts";
import { resolvePreamble } from "../../src/runtime/roles.ts";
import { startTimes } from "../../src/runtime/start-times.ts";
import { inTemporaryProject } from "../environment.ts";
import {
	commitGuidance,
	engineViews,
	firstView,
	GUIDANCE,
	jobDir,
	jobFile,
	occurrences,
	repository,
	republish,
	runCoordinator,
	spawnJob,
	type TestProject,
	testProject,
	waitJob,
	writeRecord,
} from "../test-project.ts";

const JOB_ID = "2026-11-19-context-tools-1a2b3c4d";
const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));

/**
 * The package file at `path` as the model gets it: without the lines that hold only a source comment (T-09) and
 * without an inline comment, such as a limit mark (T-10).
 */
async function packageText(path: string): Promise<string> {
	return (await readFile(join(PACKAGE, path), "utf8"))
		.replace(/^[ \t]*<!--.*-->[ \t]*\n/gm, "")
		.replace(/<!--.*?-->/g, "");
}

type Env = Readonly<Record<string, string | undefined>>;

/** Sets each variable, or removes it when its value is undefined. */
function assign(values: Env): void {
	for (const [name, value] of Object.entries(values)) {
		if (value === undefined) {
			delete process.env[name];
		} else {
			process.env[name] = value;
		}
	}
}

/** Sets or removes each variable of `values` for the test `t`, and gives each its earlier value after it. */
function environment(t: TestContext, values: Env): void {
	const old: Env = Object.fromEntries(Object.keys(values).map((name) => [name, process.env[name]]));
	t.after(() => assign(old));
	assign(values);
}

/**
 * The folder of the published copies of this file's projects, which both kinds of session name: one folder serves every
 * project, each by its own id (src/project/published-copy.ts). Removed after the file.
 */
const COPIES = mkdtempSync(join(tmpdir(), "limen-context-tools-copies-"));
after(() => rm(COPIES, { recursive: true, force: true }));

/**
 * The variables of a coordinator's session: no job, in test mode, with the seat folder at `home` and the copies at
 * `COPIES`, its bridge not run isolated, as in a coordinator started by hand.
 */
const coordinatorSession = (home: string): Env => ({
	LIMEN_JOB: undefined,
	LIMEN_JOB_ID: undefined,
	LIMEN_CONTEXT_ROOT: undefined,
	LIMEN_TEST_MODE: "1",
	LIMEN_HOME: home,
	LIMEN_COPY_ROOT: COPIES,
	CLAUDE_BRIDGE_ISOLATED: undefined,
});

/** The variables of the session of the job `JOB_ID` of the project `project`. */
const jobSession = (project: string, home: string): Env => ({
	LIMEN_JOB: "1",
	LIMEN_JOB_ID: JOB_ID,
	LIMEN_CONTEXT_ROOT: project,
	LIMEN_TEST_MODE: "1",
	LIMEN_HOME: home,
	LIMEN_COPY_ROOT: COPIES,
});

/** Publishes the project `project` as its checkout holds it now, into `COPIES`, as the owner channel would (R-133). */
const publish = (project: string): Promise<string> => republish(project, COPIES);

/**
 * A temporary project with one job folder, published (`publish`), an empty home, and a folder that holds a `jg` which
 * names itself Jevgrep, exits 0 and writes a marker file each time it runs.
 */
async function fixture(t: TestContext) {
	const dir = await mkdtemp(join(tmpdir(), "limen-context-tools-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const project = join(dir, "project");
	const bin = join(dir, "bin");
	const home = join(dir, "home");
	const marker = join(dir, "jg-ran");
	const job = join(project, ".limen/jobs", JOB_ID);
	await Promise.all([mkdir(job, { recursive: true }), mkdir(bin), mkdir(home)]);
	await writeFile(join(job, "task.md"), "Implement the ticket.\n");
	const jg = `#!/bin/sh\n: > ${JSON.stringify(marker)}\necho "Jevgrep: search source by question"\nexit 0\n`;
	await writeFile(join(bin, "jg"), jg, { mode: 0o755 });
	await publish(project);
	return { project, bin, home, marker, job };
}

/** A custom message the hook sent or a handler returned: its type, its content and whether the chat shows it. */
type Message = { readonly customType: string; readonly content: string; readonly display: boolean };
/** One message the hook sent, with the options of its send. */
type Sent = Message & { readonly options: unknown };
/** One custom entry the hook appended to the session, which Pi keeps out of the model's context (E-11). */
type Entry = { readonly customType: string; readonly data: unknown };
/** Pi's `appendEntry` as the fake `pi` gives it to the hook. */
type AppendEntry = (customType: string, data?: unknown) => void;

/** The payload of a run's start from a prompt, as Pi gives it to `before_agent_start`. */
const PROMPT = { type: "before_agent_start", prompt: "Hello.", systemPrompt: "Base prompt." };

/**
 * A fresh copy of the hook on a fake `pi`: the messages it sent, the entries it appended, both kinds of call in their
 * order as `message <type>` and `entry <type>`, the entry renderer it registered for each custom type, its handlers of
 * each event in the order it registered them, a call of the one handler of an event, and a run's start, which calls
 * every `before_agent_start` handler in that order and gives what each returned, as Pi 1.11.0 collects them
 * (core/extensions/runner.js:1144-1160). `append`, when given, is the fake's `appendEntry` instead of the one that
 * keeps each entry.
 */
function loadHook(append?: AppendEntry) {
	const handlers = new Map<string, unknown[]>();
	const sent: Sent[] = [];
	const entries: Entry[] = [];
	const calls: string[] = [];
	const renderers = new Map<string, PiEntryRenderer>();
	limenCommunication({
		on: (name: string, handler: unknown) => handlers.set(name, [...(handlers.get(name) ?? []), handler]),
		sendMessage: (message, options) => {
			calls.push(`message ${message.customType}`);
			sent.push({ ...message, options });
		},
		appendEntry:
			append ??
			((customType, data) => {
				calls.push(`entry ${customType}`);
				entries.push({ customType, data });
			}),
		registerEntryRenderer: (customType, renderer) => {
			renderers.set(customType, renderer);
		},
	});
	const fire = (name: string, event: unknown, context: unknown): unknown => {
		const [handler, ...more] = handlers.get(name) ?? [];
		assert.ok(typeof handler === "function", `the hook handles ${name}`);
		assert.equal(more.length, 0, `the hook handles ${name} once`);
		return handler(event, context);
	};
	const fireEach = (name: string, event: unknown, context: unknown): Promise<unknown[]> =>
		Promise.all(
			(handlers.get(name) ?? []).map((handler) => {
				assert.ok(typeof handler === "function", `a handler of ${name}`);
				return handler(event, context);
			}),
		);
	const start = (context: unknown, event: unknown = PROMPT): Promise<unknown[]> =>
		fireEach("before_agent_start", event, context);
	return { handlers, sent, entries, calls, renderers, fire, fireEach, start };
}

/** The messages a run's `before_agent_start` handlers returned, in their order: each result's `message`. */
function messagesOf(results: readonly unknown[]): Message[] {
	return results.flatMap((result) => {
		const message = typeof result === "object" && result !== null ? Reflect.get(result, "message") : undefined;
		if (typeof message !== "object" || message === null) {
			return [];
		}
		const [customType, content, display] = ["customType", "content", "display"].map((name) =>
			Reflect.get(message, name),
		);
		return [{ customType: String(customType), content: String(content), display: display === true }];
	});
}

/**
 * A session's context in `cwd` whose compaction-aware entries are those `entries` holds when Pi asks, whose model
 * registry gives `models`, no model by default, and whose branch holds the entries `branch` gives, none by default.
 */
function sessionContext(
	cwd: string,
	entries: () => readonly object[],
	models: () => readonly object[] = () => [],
	branch: () => readonly object[] = () => [],
) {
	return {
		cwd,
		sessionManager: { getSessionId: () => "session-1", buildContextEntries: entries, getBranch: branch },
		modelRegistry: { getAll: models },
	};
}

/** The entry of a context message as Pi's session holds it (E-16). */
const held = (content: string) => ({ type: "custom_message", customType: "limen-context", content, display: false });
/** The entry that replaced the summarised part of a session in its compaction-aware context. */
const COMPACTION = { type: "compaction", summary: "The summary.", firstKeptEntryId: "a1", tokensBefore: 0 };
const START = { type: "session_start", reason: "startup" };
/** A compaction's payload; `willRetry` true only for an overflow whose turn Pi retries. */
const compact = (reason: string, willRetry = false) => ({
	type: "session_compact",
	compactionEntry: COMPACTION,
	fromExtension: false,
	reason,
	willRetry,
});

// D-114 (1): appended while the session is idle, before its first prompt, the message starts no turn.
test("D-114 (1): a coordinator's session_start sends one hidden limen-context message, its context message, with no options", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	assert.deepEqual(hook.sent, [
		{
			customType: "limen-context",
			content: contextMessage(project, { session: "coordinator", bridgeIsolated: false }),
			display: false,
			options: undefined,
		},
	]);
});

// D-179 (2), E-15: the start tool runs the coordinator's bridge isolated, and the one variable the bridge reads decides
// the AGENTS.md part, so the file reaches the coordinator once.
test("a coordinator's session whose bridge runs isolated (CLAUDE_BRIDGE_ISOLATED=1) starts with the project's AGENTS.md in its message", async (t) => {
	const { project, home } = await fixture(t);
	await writeFile(join(project, "AGENTS.md"), "# Project rules\n\nproject-agents-marker\n");
	await publish(project);
	environment(t, { ...coordinatorSession(home), CLAUDE_BRIDGE_ISOLATED: "1" });
	const hook = loadHook();
	hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	const isolated = contextMessage(project, { session: "coordinator", bridgeIsolated: true });
	assert.deepEqual(
		[hook.sent.map((message) => message.content), isolated.includes("project-agents-marker")],
		[[isolated], true],
	);
});

// R-052 OP 1, R-062 Change 4: an entry of the limits file that Limen ignores keeps its caller's default, and before
// R-062 only a job's log named it, so a handoffPercent of 150 left the coordinator at 30 with no word of it.
test("the coordinator's context message names an ignored handoffPercent of 150 of the published limits file in a part of its own", async (t) => {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/limits.json"), '{ "maxJobs": 1, "handoffPercent": 150 }\n');
	await publish(project);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	const sent = hook.sent[0]?.content ?? "";
	const part = [
		"## Ignored limits (.agents/limen/limits.json)",
		"Limen ignores each entry below of the published limits file; the owner fixes the file through the owner channel's land-owner.",
		"- handoffPercent: expected an integer from 1 to 99, got 150",
	].join("\n");
	assert.equal(sent.includes(`\n\n${part}\n\n`), true, sent);
});

// R-152 Change 1: no start reads an unknown key or field of the routes file, so the coordinator learns of it here.
test("the coordinator's context message names an unknown role and an unknown field of the published routes file in a part of its own", async (t) => {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	const routes = {
		scout: { model: "m" },
		worker: { provider: "p", model: "m", thinking: "high", timeout: "90m", engine: "pi" },
	};
	await writeFile(join(project, ".agents/limen/routes.json"), `${JSON.stringify(routes)}\n`);
	await publish(project);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	const sent = hook.sent[0]?.content ?? "";
	const part = [
		"## Ignored routes (.agents/limen/routes.json)",
		"Limen ignores each entry below of the published routes file; the owner fixes the file through the owner channel's land-owner.",
		'- scout: expected one of the roles coordinator, worker, reviewer, researcher, judge, quality or team, got {"model":"m"}',
		'- worker.engine: expected one of the fields provider, model, thinking or timeout, got "pi"',
	].join("\n");
	assert.equal(sent.includes(`\n\n${part}\n\n`), true, sent);
});

// A-079: a job's message is the one its creation saved, not one built again from files that may have changed.
test("a job's session_start sends the context.md of its folder byte for byte", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeFile(join(job, "context.md"), '<limen-context role="worker">\n\nsaved bytes\n\n</limen-context>');
	const hook = loadHook();
	hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	assert.deepEqual(
		hook.sent.map(({ content, options }) => [content, options]),
		[['<limen-context role="worker">\n\nsaved bytes\n\n</limen-context>', undefined]],
	);
});

/** A model of Pi's catalog in the shape of pi-ai's `Model`, with fields the price file does not keep. */
const catalogModel = (provider: string, id: string, cost: object) => ({
	provider,
	id,
	name: id,
	api: "anthropic-messages",
	contextWindow: 1_000_000,
	cost,
});
const OPUS = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };
const TIER = { inputTokensAbove: 200_000, input: 8, output: 40, cacheRead: 0.4, cacheWrite: 10 };
/** A catalog of two Anthropic models, one with a tier, the bridge's copy of one at cost 0, and another provider's. */
const CATALOG = [
	catalogModel("anthropic", "claude-sonnet-5-5", { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 }),
	catalogModel("anthropic", "claude-opus-5-5", { ...OPUS, tiers: [TIER] }),
	catalogModel("pi-claude", "claude-opus-5-5", { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }),
	catalogModel("openai", "gpt-6", { input: 1, output: 2, cacheRead: 0.1, cacheWrite: 0, tiers: "not read" }),
];

// R-129, D-178 (5): the rates come from Pi's catalog through the extension API, Anthropic's models only.
test("R-129: a session_start writes the catalog's rates of Anthropic's models to the seat's prices.json", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const before = Date.now();
	await loadHook().fire(
		"session_start",
		START,
		sessionContext(
			project,
			() => [],
			() => CATALOG,
		),
	);
	const written = JSON.parse(await readFile(join(home, ".limen", "prices.json"), "utf8"));
	assert.deepEqual(
		[written.version, Date.parse(written.readAt) >= before - 1, written.models],
		[
			1,
			true,
			{
				"claude-opus-5-5": { ...OPUS, tiers: [TIER] },
				"claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
			},
		],
	);
});

test("R-129: a session_start whose catalog's rates equal those of prices.json writes nothing", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeFile(join(job, "context.md"), "saved bytes");
	const context = sessionContext(
		project,
		() => [],
		() => CATALOG,
	);
	await loadHook().fire("session_start", START, context);
	const path = join(home, ".limen", "prices.json");
	const [text, first] = [await readFile(path, "utf8"), await stat(path)];
	await loadHook().fire("session_start", { type: "session_start", reason: "reload" }, context);
	const again = await stat(path);
	assert.deepEqual([await readFile(path, "utf8"), again.ino, again.mtimeMs], [text, first.ino, first.mtimeMs]);
});

/** A registry whose `getAll` throws, as a Pi whose catalog failed to load would. */
const BROKEN = () => {
	throw new Error("the catalog did not load");
};

// T-01: the price file is a side channel; its failure is kept where `limen status` names it and never ends the start.
test("T-01: a coordinator's session_start survives a registry that throws: it sends its message and keeps the failure", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-prices-coordinator-");
	await publish(project);
	const hook = loadHook();
	await hook.fire(
		"session_start",
		START,
		sessionContext(project, () => [], BROKEN),
	);
	const folder = join(project, ".limen", "refusals");
	const [name = ""] = await readdir(folder);
	const kept = JSON.parse(await readFile(join(folder, name), "utf8"));
	assert.deepEqual(
		[hook.sent.map(({ customType }) => customType), kept.field, kept.message, existsSync(join(home, ".limen"))],
		[["limen-context"], "context.modelRegistry", "the model prices were not recorded: the catalog did not load", false],
	);
});

test("T-01: a job's session_start survives a registry that throws: the failure is a side failure of its record and a log line", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeRecord(job, { state: "running" });
	await writeFile(join(job, "context.md"), "saved bytes");
	const hook = loadHook();
	await hook.fire(
		"session_start",
		START,
		sessionContext(project, () => [], BROKEN),
	);
	const record = JSON.parse(await readFile(join(job, "record.json"), "utf8"));
	const message = "the model prices were not recorded: the catalog did not load";
	assert.deepEqual(
		[
			hook.sent.length,
			record.state,
			record.sideFailures.map((failure: { channel: string; message: string }) => [failure.channel, failure.message]),
			(await readFile(join(job, "log"), "utf8")).includes(`prices: ${message}\n`),
		],
		[1, "running", [["prices", message]], true],
	);
});

// T-32 (4): a registry of another shape is refused by the adapter's guard, and that refusal is the kept failure.
test("T-01: a job's session_start survives a catalog whose Anthropic model has no cost, keeping the guard's refusal", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeRecord(job, { state: "running" });
	await writeFile(join(job, "context.md"), "saved bytes");
	const broken = [catalogModel("openai", "gpt-6", {}), { provider: "anthropic", id: "claude-opus-5-5" }];
	await loadHook().fire(
		"session_start",
		START,
		sessionContext(
			project,
			() => [],
			() => broken,
		),
	);
	const record = JSON.parse(await readFile(join(job, "record.json"), "utf8"));
	assert.deepEqual(
		[record.state, record.refusal ?? null, record.sideFailures.map(({ message }: { message: string }) => message)],
		[
			"running",
			null,
			[
				"the model prices were not recorded: Pi event session_start: context.modelRegistry.getAll().1.cost: " +
					"expected an object, got nothing",
			],
		],
	);
});

// A-107 (R-176): the entry's own time stands for the session's start as this hook sees it, so seat step 5.10 reads the
// step to the context message from it; Pi keeps a custom entry out of the model's context (E-11).
test("A-107: a session_start of reason startup appends one limen-start-times entry with startTimes()'s data before it sends the context message", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	await hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	assert.deepEqual(
		[hook.calls, hook.entries],
		[["entry limen-start-times", "message limen-context"], [{ customType: "limen-start-times", data: startTimes() }]],
	);
});

// Only Pi's start runs the factories after a new process began; a reload, a new session, a resume and a fork reuse it,
// so their times would not be the start's (A-107).
test("A-107: a session_start of reason reload, new, resume or fork appends no entry", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const reasons = ["reload", "new", "resume", "fork"];
	const appended = await Promise.all(
		reasons.map(async (reason) => {
			const hook = loadHook();
			await hook.fire(
				"session_start",
				{ type: "session_start", reason },
				sessionContext(project, () => []),
			);
			return [reason, hook.entries.length] as const;
		}),
	);
	assert.deepEqual(Object.fromEntries(appended), { reload: 0, new: 0, resume: 0, fork: 0 });
});

/** Pi's `appendEntry` when the session cannot take the entry. */
const FULL: AppendEntry = () => {
	throw new Error("the session file is full");
};

// A measurement never stops a session's start; its failure is a side channel's, kept where `limen status` names it.
test("T-01: a coordinator's session_start whose appendEntry throws sends its context message as before and keeps the failure", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-start-times-coordinator-");
	await publish(project);
	const hook = loadHook(FULL);
	await hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	const folder = join(project, ".limen", "refusals");
	const [name = ""] = await readdir(folder);
	const kept = JSON.parse(await readFile(join(folder, name), "utf8"));
	assert.deepEqual(
		[hook.sent.map(({ customType }) => customType), kept.field, kept.message],
		[["limen-context"], "pi.appendEntry", "the start times were not recorded: the session file is full"],
	);
});

test("T-01: a job's session_start whose appendEntry throws sends its context.md as before and keeps a side failure", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeRecord(job, { state: "running" });
	await writeFile(join(job, "context.md"), "saved bytes");
	const hook = loadHook(FULL);
	await hook.fire(
		"session_start",
		START,
		sessionContext(project, () => []),
	);
	const record = JSON.parse(await readFile(join(job, "record.json"), "utf8"));
	const message = "the start times were not recorded: the session file is full";
	assert.deepEqual(
		[
			hook.sent.map(({ content }) => content),
			record.state,
			record.sideFailures.map((failure: { channel: string; message: string }) => [failure.channel, failure.message]),
			(await readFile(join(job, "log"), "utf8")).includes(`start-times: ${message}\n`),
		],
		[["saved bytes"], "running", [["start-times", message]], true],
	);
});

/** A payload of each event the hook handles, as Pi gives it. */
const PAYLOADS: Readonly<Record<string, unknown>> = {
	before_agent_start: PROMPT,
	message_end: { type: "message_end", message: { role: "assistant", content: [], stopReason: "stop" } },
	session_start: START,
	session_compact: compact("manual"),
	tool_result: { type: "tool_result", toolName: "read", input: {}, content: [], isError: false },
	tool_call: { type: "tool_call", toolCallId: "call-1", toolName: "bash", input: { command: "ls" } },
	agent_start: { type: "agent_start" },
	agent_end: { type: "agent_end", messages: [] },
	agent_settled: { type: "agent_settled", aborted: false },
};

// A-086, E-1: the bridge drops Pi's system prompt, so a text the hook put there would reach no model.
test("A-086: no handler of the hook returns a systemPrompt", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	const context = sessionContext(project, () => []);
	const results = await Promise.all(
		[...hook.handlers.keys()].map(async (name) => {
			assert.ok(Object.hasOwn(PAYLOADS, name), `a payload of ${name}`);
			return (await hook.fireEach(name, PAYLOADS[name], context)).map((result) => [name, result] as const);
		}),
	);
	assert.deepEqual(
		results.flat().filter(([, result]) => typeof result === "object" && result !== null && "systemPrompt" in result),
		[],
	);
});

// Step 0.3's /reload and a continued job: the session holds its message already, and those are its frozen bytes.
test("a session_start whose context holds a context message sends none, and a compaction later sends that message's bytes", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	let entries: readonly object[] = [held("held bytes"), { type: "message" }];
	const context = sessionContext(project, () => entries);
	hook.fire("session_start", { type: "session_start", reason: "reload" }, context);
	const atStart = hook.sent.length;
	entries = [COMPACTION, { type: "message" }];
	hook.fire("session_compact", compact("manual"), context);
	assert.deepEqual([atStart, hook.sent.map(({ content }) => content)], [0, ["held bytes"]]);
});

/** A coordinator's hook that sent its context message at its start, and whose next compaction summarises it. */
async function startedHook(t: TestContext) {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	let entries: readonly object[] = [];
	const context = sessionContext(project, () => entries);
	hook.fire("session_start", START, context);
	const [sent] = hook.sent.splice(0);
	entries = [COMPACTION, { type: "message" }];
	return { hook, context, bytes: sent?.content, keep: (more: readonly object[]) => (entries = more) };
}

// E-13: after a run's agent_end Pi's default steer starts an extra turn; triggerTurn false holds it to the run's end.
test("E-13: a session_compact between agent_end and agent_settled that summarised the message sends it again with triggerTurn false", async (t) => {
	const { hook, context, bytes } = await startedHook(t);
	hook.fire("agent_start", PAYLOADS.agent_start, context);
	await hook.fireEach("agent_end", PAYLOADS.agent_end, context);
	hook.fire("session_compact", compact("threshold"), context);
	assert.deepEqual(
		hook.sent.map(({ content, options }) => [content, options]),
		[[bytes, { triggerTurn: false }]],
	);
});

// E-13: outside a run's end, the default steer lands in the next request, and while idle Pi appends it at once.
test("E-13: a session_compact after the run settled, as a manual /compact, sends the message again with no options", async (t) => {
	const { hook, context, bytes } = await startedHook(t);
	hook.fire("agent_start", PAYLOADS.agent_start, context);
	await hook.fireEach("agent_end", PAYLOADS.agent_end, context);
	hook.fire("agent_settled", PAYLOADS.agent_settled, context);
	hook.fire("session_compact", compact("manual"), context);
	assert.deepEqual(
		hook.sent.map(({ content, options }) => [content, options]),
		[[bytes, undefined]],
	);
});

// E-13, bridge-5.0.3.md §9: Pi retries the turn an overflow ended, so the default steer joins that retried request.
test("E-13: a session_compact after agent_end that Pi retries sends the message again with no options", async (t) => {
	const { hook, context, bytes } = await startedHook(t);
	hook.fire("agent_start", PAYLOADS.agent_start, context);
	await hook.fireEach("agent_end", PAYLOADS.agent_end, context);
	hook.fire("session_compact", compact("overflow", true), context);
	assert.deepEqual(
		hook.sent.map(({ content, options }) => [content, options]),
		[[bytes, undefined]],
	);
});

// Pi 1.11.0 continues a run with its queued messages in a new agent loop (core/agent-session.js `_startRun`), whose own
// compaction before a turn lands its steer in that turn's request.
test("E-13: a session_compact in a later agent loop of the run, after its agent_start, sends the message again with no options", async (t) => {
	const { hook, context, bytes } = await startedHook(t);
	hook.fire("agent_start", PAYLOADS.agent_start, context);
	await hook.fireEach("agent_end", PAYLOADS.agent_end, context);
	hook.fire("agent_start", PAYLOADS.agent_start, context);
	hook.fire("session_compact", compact("threshold"), context);
	assert.deepEqual(
		hook.sent.map(({ content, options }) => [content, options]),
		[[bytes, undefined]],
	);
});

// Pi keeps the entries after the cut, so a message sent again after an earlier compaction can still be in the context.
test("a session_compact whose compacted context still holds the context message sends none", async (t) => {
	const { hook, context, bytes, keep } = await startedHook(t);
	keep([COMPACTION, held(bytes ?? ""), { type: "message" }]);
	hook.fire("session_compact", compact("threshold"), context);
	assert.deepEqual(
		{ startedWith: typeof bytes, afterCompaction: hook.sent },
		{ startedWith: "string", afterCompaction: [] },
	);
});

// T-32 (4): a guard refuses a payload of the wrong shape instead of skipping it, also while the hook has no message to
// send yet. Outside a job the refusal is kept in the working directory's project, so the test runs in one of its own.
test("BAD_DATA: a session_compact without willRetry before any session_start is refused, naming the field", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-context-compact-");
	const hook = loadHook();
	const payload = { type: "session_compact", compactionEntry: COMPACTION, fromExtension: false, reason: "manual" };
	const context = sessionContext(project, () => []);
	await assert.rejects(
		async () => hook.fire("session_compact", payload, context),
		(error) => error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes("willRetry"),
	);
});

/** The `before_agent_start` results of a fresh copy of the hook, whose session holds no entry yet. */
function sessionStart(project: string): Promise<unknown[]> {
	return loadHook().start(sessionContext(project, () => []));
}

/**
 * The session start with PATH unchanged and with the `jg` folder first on PATH, and whether that `jg` ran. Every
 * variable the hook reads for the session's kind is set or cleared, and all of them are restored after the test.
 */
async function startWithAndWithoutJg(t: TestContext, job: boolean) {
	const { project, bin, home, marker } = await fixture(t);
	environment(t, { ...(job ? jobSession(project, home) : coordinatorSession(home)), PATH: process.env.PATH });
	const plain = await sessionStart(project);
	process.env.PATH = `${bin}:${process.env.PATH ?? ""}`;
	const withJg = await sessionStart(project);
	return { plain, withJg, ran: existsSync(marker) };
}

test("T-36: a coordinator session starts with the same context with and without a jg on PATH, and the hook never runs it", async (t) => {
	const { plain, withJg, ran } = await startWithAndWithoutJg(t, false);
	assert.deepEqual([withJg, ran], [plain, false]);
});

test("T-36: a job session starts with the same context with and without a jg on PATH, and the hook never runs it", async (t) => {
	const { plain, withJg, ran } = await startWithAndWithoutJg(t, true);
	assert.deepEqual([withJg, ran], [plain, false]);
});

/** The text of the turn cue among a run's `before_agent_start` results; "" when none returned one. */
function cueText(results: readonly unknown[]): string {
	return messagesOf(results).find(({ customType }) => customType === "limen-turn-cue")?.content ?? "";
}

/** A project register of the kind R-040 stops reading, with its own Specs and cue sections. */
const PROJECT_REGISTER = [
	"# Communication",
	"",
	"## Specs",
	"",
	"project-specs-marker",
	"",
	"## Cue: Shared",
	"",
	"project-cue-marker",
	"",
].join("\n");

// A-042: drift tracking is cut, so a project's copy of a Limen text adds no advisory to any turn.
test("a coordinator's turn cue holds no Guidance drift block when the project holds a changed register", async (t) => {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/communication.md"), PROJECT_REGISTER);
	await publish(project);
	environment(t, coordinatorSession(home));
	const cue = cueText(await sessionStart(project));
	assert.deepEqual([cue.includes("<limen-turn-cue>"), cue.includes("Guidance drift")], [true, false]);
});

// A-039: the cue's lines are the hook's and the package's, which no project file replaces.
test("A-039: a register the project holds leaves the coordinator's turn cue unchanged", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const plain = cueText(await sessionStart(project));
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/communication.md"), PROJECT_REGISTER);
	await publish(project);
	assert.equal(cueText(await sessionStart(project)), plain);
});

/** The capability frame's one-sentence anchor, the turn cue's last line (A-043). */
async function anchor(): Promise<string> {
	const section = markdownSection(await packageText("templates/capability.md"), "Cue");
	return section.split("\n").slice(1).join("\n").trim();
}

/** The coordinator's audience line and a job's, which carry the language of the reply (T-13). */
const OWNER_AUDIENCE = "Audience: owner. Answer in the language of the owner's last message.";
const AGENT_AUDIENCE = "Audience: agent. Plain technical English.";
/** The ticket a job's task names, which its cue repeats. */
const TICKET = "spec/features/active/F001-demo/ticket.md";

/** The turn cue that holds `lines` and then the anchor, in its tag pair, one line each. */
async function expectedCue(lines: readonly string[]): Promise<string> {
	return ["<limen-turn-cue>", ...lines, await anchor(), "</limen-turn-cue>"].join("\n");
}

// A-077: the standing text is in the context message, so a cue with nothing new is the audience line and the anchor.
test("A-077: a coordinator's turn cue with no variable line is its audience line and the frame's anchor", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	assert.equal(cueText(await sessionStart(project)), await expectedCue([OWNER_AUDIENCE]));
});

// R-181: a job's ticket is its record's, which its spawn takes from the ticket's number, so a task that names no
// ticket still gets the line; before R-181 the line read the task's first `Ticket:` pointer.
test("A-077: a job's turn cue is its audience line, the ticket line of its record and the frame's anchor, though its task names no ticket", async (t) => {
	const { project, home, job } = await fixture(t);
	await writeRecord(job, { state: "running", role: "worker", ticket: TICKET });
	environment(t, jobSession(project, home));
	assert.equal(cueText(await sessionStart(project)), await expectedCue([AGENT_AUDIENCE, `Ticket: ${TICKET}`]));
});

// R-181: the record holds no ticket, as a job of a group or of the GitHub module, so a `Ticket:` line of the task's
// text makes none.
test("a job whose record holds no ticket gets no ticket line in its turn cue, though its task names one", async (t) => {
	const { project, home, job } = await fixture(t);
	await writeFile(join(job, "task.md"), `Implement the ticket.\n\nTicket: ${TICKET}\n`);
	await writeRecord(job, { state: "running", role: "worker" });
	environment(t, jobSession(project, home));
	assert.equal(cueText(await sessionStart(project)), await expectedCue([AGENT_AUDIENCE]));
});

// D-134 (2): the line states the fact alone; what to do after a failed turn is the owner register's.
test("D-134: the cue after a turn that ended in error says it failed with its reason, and the cue after that does not", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	const failed = { role: "assistant", content: [], stopReason: "error", errorMessage: "provider overloaded" };
	hook.fire("message_end", { type: "message_end", message: failed }, { cwd: project });
	const context = sessionContext(project, () => []);
	const cues = [cueText(await hook.start(context)), cueText(await hook.start(context))];
	assert.deepEqual(cues, [
		await expectedCue([OWNER_AUDIENCE, "Last turn failed (error: provider overloaded)."]),
		await expectedCue([OWNER_AUDIENCE]),
	]);
});

// A-077: the wake's section of the cue went; a wake is told apart by its own text (R-051), not by the cue.
test("A-077: a wake prompt gets the same turn cue as an owner prompt", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const wake = { type: "before_agent_start", prompt: "Limen job 2026-11-19-x-1a2b3c4d ended.", systemPrompt: "Base." };
	const context = sessionContext(project, () => []);
	assert.equal(cueText(await loadHook().start(context, wake)), cueText(await sessionStart(project)));
});

// T-13: the coordinator answers in the owner's language, so its cue names no fixed language; agents write English.
test('T-13: the coordinator\'s turn cue holds no "English", and a job\'s holds "Plain technical English."', async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const owner = cueText(await sessionStart(project));
	// The job's variables name the same variables as the coordinator's, which the test gives back after it.
	assign(jobSession(project, home));
	const agent = cueText(await sessionStart(project));
	assert.deepEqual([owner.includes("English"), agent.includes("Plain technical English.")], [false, true]);
});

// T-09: the anchor's file carries a source comment for its maintainers, which the cue leaves out.
test("T-09: the turn cue holds no source comment of the capability file it takes its anchor from", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const commented = (await readFile(join(PACKAGE, "templates/capability.md"), "utf8")).includes("<!-- source: ");
	assert.deepEqual(
		{ commented, cue: cueText(await sessionStart(project)).includes("<!--") },
		{ commented: true, cue: false },
	);
});

test("D-134: the turn cue is a hidden custom message of type limen-turn-cue", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const [cue] = messagesOf(await sessionStart(project));
	assert.deepEqual([cue?.customType, cue?.display], ["limen-turn-cue", false]);
});

// D-134 (3): a job's message points at the vision, and every job role's text forbids board edits.
test("D-134: a job's turn cue names neither the vision nor the board of a project that holds both", async (t) => {
	const { project, home } = await fixture(t);
	await vision(project);
	await writeFile(join(project, "spec", "build.md"), "# Build\n");
	await publish(project);
	environment(t, jobSession(project, home));
	const cue = cueText(await sessionStart(project));
	assert.deepEqual([cue.includes("spec/vision.md"), cue.includes("spec/build.md")], [false, false]);
});

/** A tool result as Pi gives it to the handlers: of the tool `toolName` called with `input`, with `fields` over it. */
const toolResult = (toolName: string, input: object, fields: object = {}) => ({
	type: "tool_result",
	toolCallId: "call-1",
	toolName,
	input,
	content: [{ type: "text", text: "Done." }],
	isError: false,
	...fields,
});

/** The text parts of a tool_result handler's result, joined; "" when the hook left the result as it was. */
function resultText(result: unknown): string {
	const content = typeof result === "object" && result !== null ? Reflect.get(result, "content") : undefined;
	const parts: readonly unknown[] = Array.isArray(content) ? content : [];
	return parts
		.map((part) => (typeof part === "object" && part !== null ? Reflect.get(part, "text") : undefined))
		.filter((text) => typeof text === "string")
		.join("\n");
}

/** The package's specs register as the reminder appends it: the `## Specs` section, without its source comment. */
async function specsSection(): Promise<string> {
	return markdownSection(await packageText("templates/registers/specs.md"), "Specs");
}

// A-039: the specs reminder holds the package's specs register, as the coordinator's message does, never a project's.
test("A-039: after a write under spec/ the reminder holds the package's Specs section, not the project register's", async (t) => {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/communication.md"), PROJECT_REGISTER);
	await publish(project);
	environment(t, coordinatorSession(home));
	const write = toolResult("write", { path: "spec/features/planned/F001-demo/ticket.md" });
	const text = resultText(loadHook().fire("tool_result", write, { cwd: project }));
	assert.deepEqual([text.includes(await specsSection()), text.includes("project-specs-marker")], [true, false]);
});

/** A planned ticket, whose edit brings the vision (H-12). */
const PLANNED = "spec/features/planned/F001-x/ticket.md";
const VISION_MARKER = "vision-marker";
/** The vision reminder of the vision `vision` writes: its header line, then the file's text. */
const VISION_REMINDER = `[limen] Vision (spec/vision.md lines 1-3): check this edit against it.\n# Vision\n\n${VISION_MARKER}`;

/** Writes the project's vision: `# Vision`, a blank line, then `lines`, or the marker line alone; then publishes it. */
async function vision(project: string, lines: readonly string[] = [VISION_MARKER]): Promise<void> {
	await mkdir(join(project, "spec"), { recursive: true });
	await writeFile(join(project, "spec", "vision.md"), ["# Vision", "", ...lines, ""].join("\n"));
	await publish(project);
}

/** A coordinator's hook in a project that holds a vision: its tool_result handler on a result of `toolName`. */
async function coordinatorWithVision(t: TestContext) {
	const { project, home } = await fixture(t);
	await vision(project);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	const tool = (toolName: string, input: object, fields: object = {}) =>
		hook.fire("tool_result", toolResult(toolName, input, fields), { cwd: project });
	return { hook, project, tool };
}

// A-041, H-12: the vision comes where a ticket is written, as its text with no read to make, not after the job started.
test("H-12: an edit and a write of a planned ticket in a coordinator each append the vision's text after its header", async (t) => {
	const edited = await coordinatorWithVision(t);
	const written = await coordinatorWithVision(t);
	assert.deepEqual(
		[edited.tool("edit", { path: PLANNED }), written.tool("write", { path: PLANNED })].map((result) =>
			resultText(result).endsWith(`\n\n${VISION_REMINDER}`),
		),
		[true, true],
	);
});

// A-041: both sessions get it; a job reads the vision where its context message reads the project's files, the root.
test("H-12: a job's edit of a planned ticket appends the vision of its project root, not of its worktree", async (t) => {
	const { project, home } = await fixture(t);
	await vision(project);
	const worktree = join(project, ".limen", "worktrees", "job");
	await vision(worktree, ["worktree-vision-marker"]);
	environment(t, jobSession(project, home));
	const text = resultText(loadHook().fire("tool_result", toolResult("edit", { path: PLANNED }), { cwd: worktree }));
	assert.deepEqual([text.endsWith(`\n\n${VISION_REMINDER}`), text.includes("worktree-vision-marker")], [true, false]);
});

// H-12: a job that writes a planned ticket whole gets the vision as one that edits it does.
test("H-12: a job's write of a planned ticket appends the vision's text after its header", async (t) => {
	const { project, home } = await fixture(t);
	await vision(project);
	environment(t, jobSession(project, home));
	const text = resultText(loadHook().fire("tool_result", toolResult("write", { path: PLANNED }), { cwd: project }));
	assert.equal(text.endsWith(`\n\n${VISION_REMINDER}`), true, text);
});

// H-12: `limen ticket new` writes spec/features/planned/FNNN-…/ticket.md; since R-065 a call with `--lane active` is
// refused as a removed flag, so it writes none.
test("H-12: a Bash limen ticket new appends the vision, and one with --lane active appends none", async (t) => {
	const planned = await coordinatorWithVision(t);
	const active = await coordinatorWithVision(t);
	const command = (lane: string) => ({ command: `limen ticket new "Spawn names every missing route"${lane}` });
	assert.deepEqual(
		[resultText(planned.tool("bash", command(""))), active.tool("bash", command(" --lane active"))],
		[`Done.\n\n${VISION_REMINDER}`, undefined],
	);
});

// H-12: after a spawn the job has its task already, so the vision came too late to shape it.
test("H-12: the results of a Bash limen spawn and of a git merge in a coordinator get no vision", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	assert.deepEqual(
		[tool("bash", { command: "limen spawn worker F001" }), tool("bash", { command: "git merge --ff-only main" })],
		[undefined, undefined],
	);
});

// AC-13: a limen command brings the vision only when it writes a ticket, whatever words its arguments hold.
test("H-12: a Bash limen spawn whose note names touch and a planned path gets no vision", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const command = 'limen spawn worker F001 --note "touch spec/features/planned/F001-x/ticket.md first"';
	assert.equal(tool("bash", { command }), undefined);
});

// H-12: only `limen` in command position runs Limen, so a path that ends in a folder named limen is no limen command.
test("H-12: a Bash git mv into a planned ticket with a -C path ending in limen appends the vision", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const command = "git -C /home/u/limen mv a.md spec/features/planned/F1-x/ticket.md";
	assert.equal(resultText(tool("bash", { command })), `Done.\n\n${VISION_REMINDER}`);
});

// R-043 Open point 6: a line end ends a call as `;` does, so the limen call on the next line is read as one.
test("H-12: in a multi-line Bash call a limen spawn on the second line gets no vision, and a limen ticket new there appends it", async (t) => {
	const spawned = await coordinatorWithVision(t);
	const created = await coordinatorWithVision(t);
	const spawn = 'cd /repo\nlimen spawn worker F001 --note "touch spec/features/planned/F001-x/ticket.md first"';
	const create = 'cd /repo\nlimen ticket new "x"';
	assert.deepEqual(
		[spawned.tool("bash", { command: spawn }), resultText(created.tool("bash", { command: create }))],
		[undefined, `Done.\n\n${VISION_REMINDER}`],
	);
});

// R-043 Open point 7: `ticket new` is read from the limen call's own words, so a spawn's note that names it is no call.
test("H-12: a Bash limen spawn whose note names limen ticket new gets no vision", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const command = 'limen spawn worker F001 --note "then run limen ticket new Y; done"';
	assert.equal(tool("bash", { command }), undefined);
});

// R-115 OP 1, T-19: the reminder reads the call as the registry's parser reads it, so a call that writes no ticket gets
// none: one the parser refuses, as a ticket new with no title, and one that asks for the help.
test("H-12: a Bash limen ticket new with no title, or with --help, writes no ticket and appends no vision", async (t) => {
	const bare = await coordinatorWithVision(t);
	const help = await coordinatorWithVision(t);
	assert.deepEqual(
		[bare.tool("bash", { command: "limen ticket new" }), help.tool("bash", { command: "limen ticket new --help" })],
		[undefined, undefined],
	);
});

// R-043 Open point 7: each limen call is read alone, so another call's refused `--lane` leaves this one.
test("H-12: a Bash limen ticket new followed by one with --lane active appends the vision", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const command = 'limen ticket new "a" && limen ticket new "b" --lane active';
	assert.equal(resultText(tool("bash", { command })), `Done.\n\n${VISION_REMINDER}`);
});

// A-041, z. 4: the appended text stays in the context until a compaction summarises it, so it comes once until then.
test("A-041: the vision comes once per context: a second planned ticket gets none until a compaction, then it comes again", async (t) => {
	const { hook, tool } = await coordinatorWithVision(t);
	const first = resultText(tool("edit", { path: PLANNED }));
	const second = tool("edit", { path: "spec/features/planned/F002-y/ticket.md" });
	hook.fire("session_compact", compact("manual"), {});
	const again = resultText(tool("edit", { path: "spec/features/planned/F002-y/ticket.md" }));
	assert.deepEqual([first.endsWith(VISION_REMINDER), second, again.endsWith(VISION_REMINDER)], [true, undefined, true]);
});

/** A styleguide with sections scoped by two folders and a language, under one that applies to every file. */
const STYLEGUIDE = "# S\n\n## `core/`\n\n1\n\n## `web/`\n\n2\n\n## Rust\n\n3\n";

/** A coordinator's hook in a project that holds `STYLEGUIDE`: the text its tool_result handler appends to an edit. */
async function styledEdits(t: TestContext) {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/styleguide.md"), STYLEGUIDE);
	await publish(project);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	return (path: string) => resultText(hook.fire("tool_result", toolResult("edit", { path }), { cwd: project }));
}

// A-041: the rules come as their text, so the model checks the edit against them with no read of its own.
test("A-041: a code edit appends the text of the styleguide sections that apply to its path and language, and asks for no read", async (t) => {
	const edit = await styledEdits(t);
	const header =
		"[limen] Styleguide (.agents/limen/styleguide.md lines 1-6, 11-13): check this edit against these rules.";
	assert.equal(edit("core/a.rs"), `Done.\n\n${header}\n# S\n\n## \`core/\`\n\n1\n\n## Rust\n\n3`);
});

// A-041: once per area is once per section, since a section's text stays in the context after it came once.
test("A-041: a later edit appends only the styleguide sections not yet appended, and none when every one was", async (t) => {
	const edit = await styledEdits(t);
	edit("core/a.rs");
	const header = "[limen] Styleguide (.agents/limen/styleguide.md lines 7-10): check this edit against these rules.";
	assert.deepEqual([edit("core/b.rs"), edit("web/x.ts")], ["", `Done.\n\n${header}\n## \`web/\`\n\n2`]);
});

// A-011 (a), R-133: a reminder reads its guidance where the context message reads it, the published copy; only the
// edited path is matched against the worktree.
test("A-011: the styleguide and vision reminders hold the published texts while the checkout holds others", async (t) => {
	const { project, home } = await fixture(t);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/styleguide.md"), "# S\n\npublished-style\n");
	await vision(project);
	await writeFile(join(project, ".agents/limen/styleguide.md"), "# S\n\ncheckout-style\n");
	await writeFile(join(project, "spec", "vision.md"), "# Vision\n\ncheckout-vision\n");
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	const style = resultText(hook.fire("tool_result", toolResult("edit", { path: "core/a.ts" }), { cwd: project }));
	const planned = resultText(hook.fire("tool_result", toolResult("edit", { path: PLANNED }), { cwd: project }));
	assert.deepEqual(
		[style.includes("published-style"), planned.endsWith(`\n\n${VISION_REMINDER}`), /checkout-/.test(style + planned)],
		[true, true, false],
	);
});

/** The text a fresh hook appends to a write under spec/ in the project `project`, in the session the variables name. */
function specsWrite(project: string): string {
	const write = toolResult("write", { path: "spec/notes.md" });
	return resultText(loadHook().fire("tool_result", write, { cwd: project }));
}

// A-041: the register comes as its text, named as the context message names it (T-18).
test("A-041: the specs reminder holds the package's Specs section after its header line", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const text = specsWrite(project);
	const header = "Done.\n\n[limen] Specs (limen/templates/registers/specs.md lines 1-";
	const end = `): check this edit against these rules.\n${await specsSection()}`;
	assert.deepEqual([text.startsWith(header), text.endsWith(end)], [true, true], text);
});

// T-09: the register carries a source comment for its maintainers, which the reminder leaves out.
test("T-09: the specs reminder holds no source comment of the specs register", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const commented = (await readFile(join(PACKAGE, "templates/registers/specs.md"), "utf8")).includes("<!-- source: ");
	assert.deepEqual({ commented, reminder: specsWrite(project).includes("<!--") }, { commented: true, reminder: false });
});

/**
 * The reminder of the picture module's specs file (R-044 Decision 19 F2): its header line, which counts the file's own
 * lines, then its text without its source comment.
 */
async function pictureSpecsReminder(): Promise<string> {
	const lines = (await readFile(join(PACKAGE, "templates/modules/picture/specs.md"), "utf8")).trim().split("\n");
	const header = `[limen] Picture module (limen/templates/modules/picture/specs.md lines 1-${lines.length})`;
	return `${header}: check this edit against these rules.\n${(await packageText("templates/modules/picture/specs.md")).trim()}`;
}

// A-040, A-041: the context message holds an enabled module's specs file right after the register, so the reminder
// does too, once per context like the section; with the module off, as limen init leaves it, none.
test("A-041: with the picture module on the specs reminder appends its specs file after the Specs section, once per context, and with it off none", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const off = specsWrite(project);
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/limits.json"), '{ "modules": { "picture": true } }\n');
	await publish(project);
	const hook = loadHook();
	const write = (path: string) => resultText(hook.fire("tool_result", toolResult("write", { path }), { cwd: project }));
	const [first, second] = [write("spec/notes.md"), write("spec/other.md")];
	const reminder = await pictureSpecsReminder();
	assert.deepEqual(
		[off.includes(reminder), first.endsWith(`${await specsSection()}\n\n${reminder}`), second.includes(reminder)],
		[false, true, false],
		first,
	);
});

// R-046 Open point 8: a packaged guide is judged empty on its text without source comments, as the context message
// leaves out such a module part, so a module specs file that holds only its source comment adds no header.
test("A-041: with the picture module on, a picture specs file that holds only its source comment adds no header to the specs reminder", async (t) => {
	const { project, home } = await fixture(t);
	const pkg = await mkdtemp(join(tmpdir(), "limen-context-package-"));
	t.after(() => rm(pkg, { recursive: true, force: true }));
	await cp(join(PACKAGE, "templates"), join(pkg, "templates"), { recursive: true });
	await writeFile(join(pkg, "templates/modules/picture/specs.md"), "<!-- source: G1.4 -->\n");
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, ".agents/limen/limits.json"), '{ "modules": { "picture": true } }\n');
	await publish(project);
	environment(t, { ...coordinatorSession(home), LIMEN_PACKAGE_ROOT: pkg });
	const edit = toolResult("edit", { path: "spec/notes.md" });
	const text = resultText(loadHook().fire("tool_result", edit, { cwd: project }));
	const end = `): check this edit against these rules.\n${await specsSection()}`;
	assert.deepEqual([text.endsWith(end), text.includes("Picture module")], [true, false], text);
});

/** The role an older Limen gave the spec role that R-165 cut, which a record of that time names. */
const CUT_ROLE = "keeper";

// A-038: only the coordinator, the one role that writes tickets since R-165 cut the spec role, holds the specs register
// in its message, so only it gets it again; a job gets none, whatever role its record names, the role an older Limen
// gave the cut spec role included.
test("A-038: the specs reminder reaches a coordinator, whose context message holds the register, and no job, a record of the cut spec role included", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, coordinatorSession(home));
	const coordinator = specsWrite(project);
	// The job's variables name the same variables as the coordinator's, which the test gives back after it.
	assign(jobSession(project, home));
	await writeRecord(job, { role: CUT_ROLE });
	const cut = specsWrite(project);
	await writeRecord(job, { role: "worker" });
	const worker = specsWrite(project);
	assert.deepEqual([coordinator.includes("[limen] Specs"), cut, worker], [true, "", ""]);
});

// An error result changed nothing in the file, so the hook appends nothing, and the rules have not come yet.
test("an isError result gets nothing and leaves the vision to come, so the next successful edit gets it", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const failed = tool("edit", { path: PLANNED }, { isError: true });
	assert.deepEqual([failed, resultText(tool("edit", { path: PLANNED })).endsWith(VISION_REMINDER)], [undefined, true]);
});

// T-10: the appended text is bounded where it is made; its notice says how much was left out and where the whole is.
test("T-10: a vision over 1000 lines comes cut to 1000 lines, with the notice that names the file and its length", async (t) => {
	const { project, home } = await fixture(t);
	await vision(
		project,
		Array.from({ length: 1003 }, (_, index) => `line-${index + 3}`),
	);
	environment(t, coordinatorSession(home));
	const text = resultText(loadHook().fire("tool_result", toolResult("edit", { path: PLANNED }), { cwd: project }));
	const notice = "[spec/vision.md truncated to 1000 of 1005 lines; read the file for remaining context.]";
	assert.deepEqual(
		[text.includes("lines 1-1005): check"), text.endsWith(`line-1000\n\n${notice}`), text.includes("line-1001")],
		[true, true, false],
	);
});

// Pi drops a result's structured content when a handler replaces the content alone (Pi 1.11.0's
// core/extensions/types.d.ts:1160-1171).
test("a Bash result that brings the vision keeps its structuredContent", async (t) => {
	const { tool } = await coordinatorWithVision(t);
	const structured = { output: "", truncated: false, exit_code: 0, wall_time_seconds: 0 };
	const result = tool("bash", { command: "mkdir -p spec/features/planned/F002-y" }, { structuredContent: structured });
	const kept = typeof result === "object" && result !== null ? Reflect.get(result, "structuredContent") : undefined;
	assert.deepEqual(kept, structured);
});

// Change 2: the touch line "Last turn started or merged work." went with the spawn and merge trigger.
test("a Bash command that creates a planned ticket leaves no touch line in the next turn cue", async (t) => {
	const { hook, project } = await coordinatorWithVision(t);
	hook.fire("tool_result", toolResult("bash", { command: "mkdir -p spec/features/planned/F002-y" }), { cwd: project });
	const cue = cueText(await hook.start(sessionContext(project, () => [])));
	assert.deepEqual([cue.includes("<limen-turn-cue>"), cue.includes("Last turn")], [true, false]);
});

// A-010, R-102: a text that any process could set reached every coordinator's turn as an instruction, so the cue reads
// nothing of the seat folder's old `rules/`, which no code writes any more.
test("a coordinator's turn cue holds no seat-rules block when the seat folder holds a rules/ folder", async (t) => {
	const { project, home } = await fixture(t);
	const rule = {
		name: "week",
		text: "seat-rule-marker",
		until: "2999-01-01T00:00:00.000Z",
		setBy: "a job",
		setAt: "2026-11-24T14:10:00.000Z",
		version: "1",
	};
	await mkdir(join(home, ".limen", "rules", rule.name), { recursive: true });
	await writeFile(join(home, ".limen", "rules", rule.name, "rule.json"), JSON.stringify(rule));
	environment(t, coordinatorSession(home));
	const cue = JSON.stringify(messagesOf(await sessionStart(project)));
	assert.deepEqual(
		[cue.includes("<limen-turn-cue>"), cue.includes("Seat-wide rules"), cue.includes(rule.text)],
		[true, false, false],
	);
});

// A-044: a job's first prompt asked it to read or write its task note, which nothing measured.
test("a job's first before_agent_start message is the turn cue alone, the same as its next prompt's", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, jobSession(project, home));
	const hook = loadHook();
	const context = sessionContext(project, () => [held(workerMessage(project))]);
	const [first, next] = [messagesOf(await hook.start(context)), messagesOf(await hook.start(context))];
	assert.deepEqual([first, first.map(({ content }) => content.endsWith("</limen-turn-cue>"))], [next, [true]]);
});

// A-044: the hook kept a job's first note as note.first.md and logged each change of note.md.
test("a job's tool_result after a write of note.md leaves no note.first.md and no note changed line", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeFile(join(job, "log"), "");
	const hook = loadHook();
	await hook.start(sessionContext(project, () => []));
	await writeFile(join(job, "note.md"), "- Done means: tests pass.\n");
	hook.fire("tool_result", PAYLOADS.tool_result, { cwd: project });
	assert.deepEqual([existsSync(join(job, "note.first.md")), await readFile(join(job, "log"), "utf8")], [false, ""]);
});

/** The context message of a worker in `project`, as the spawn of the fixture's job, which has no record, builds it. */
function workerMessage(project: string): string {
	const preamble = resolvePreamble(project, "worker");
	return contextMessage(project, { session: "job", role: "worker", preamble, bridgeIsolated: false });
}

/**
 * One run of `hook` in `project` whose session's compaction-aware context holds `entries`: the messages its handlers
 * returned, in their order, which the context holds after it as custom message entries, as Pi enters them with the
 * run's prompt (E-11, E-16).
 */
async function runIn(hook: ReturnType<typeof loadHook>, project: string, entries: object[]): Promise<Message[]> {
	const messages = messagesOf(await hook.start(sessionContext(project, () => entries)));
	entries.push(...messages.map((message) => ({ type: "custom_message", ...message })));
	return messages;
}

/** The type of each message, in order. */
const typesOf = (messages: readonly Message[]) => messages.map(({ customType }) => customType);

/**
 * Writes the project's board in its checkout as the generator heads it (src/spec/board.ts), with the line `now` under
 * `## Now` and one ticket under `## Next`, then publishes it unless `published` is false, as a change the owner channel
 * has not published yet.
 */
async function board(project: string, now: string, published = true): Promise<void> {
	await mkdir(join(project, "spec"), { recursive: true });
	const sections = ["## Milestone", "", "- none", "", "## Now", "", `- ${now}`, "", "## Next", "", "- Next one (F002)"];
	await writeFile(
		join(project, "spec", "build.md"),
		`# Build\n\n${[...sections, "", "## Proven", "", "- none"].join("\n")}\n`,
	);
	if (published) {
		await publish(project);
	}
}

/** The board digest of the board `board` writes with `now`: its Now and Next under one heading, in its tag pair. */
function digest(now: string): string {
	const sections = ["## Now", "", `- ${now}`, "", "## Next", "", "- Next one (F002)"];
	return ["<limen-board>", "## Board digest (spec/build.md)", ...sections, "</limen-board>"].join("\n");
}

/** The coordinator's context message in `project`. */
const coordinatorMessage = (project: string) =>
	contextMessage(project, { session: "coordinator", bridgeIsolated: false });

/**
 * A coordinator's hook in a project with a board, and its session's context, which holds the context message of the
 * bytes `bytes`, built now.
 */
async function coordinatorWithBoard(t: TestContext) {
	const { project, home } = await fixture(t);
	await board(project, "F001 now");
	environment(t, coordinatorSession(home));
	const bytes = coordinatorMessage(project);
	const entries: object[] = [held(bytes)];
	return { hook: loadHook(), project, bytes, entries };
}

// A-037, D-120: the digest rides the run as the cue does, so it ends the run's prompt and adds no request.
test("A-037: a coordinator's first run returns the board digest as a hidden limen-board message, last, after the cue", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	const messages = await runIn(hook, project, entries);
	assert.deepEqual(
		[messages.map(({ customType, display }) => [customType, display]), messages.at(-1)?.content],
		[
			[
				["limen-turn-cue", false],
				["limen-board", false],
			],
			digest("F001 now"),
		],
	);
});

// T-15, A-037: the digest is compared as text with the last one the context holds, so an unchanged board sends none.
test("A-037: a coordinator's second run with the same board returns no digest", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	const first = await runIn(hook, project, entries);
	const second = await runIn(hook, project, entries);
	assert.deepEqual([first.at(-1)?.content, typesOf(second)], [digest("F001 now"), ["limen-turn-cue"]]);
});

test("A-037: after a change of the board's NOW the coordinator's next run returns the new digest", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	await runIn(hook, project, entries);
	await board(project, "F003 now");
	const messages = await runIn(hook, project, entries);
	assert.deepEqual(
		[typesOf(messages), messages.at(-1)?.content],
		[["limen-turn-cue", "limen-board"], digest("F003 now")],
	);
});

// A-051, z. 4: what a compaction summarised is gone from the context the model holds, so the digest comes again.
test("A-037: after a compaction that summarised the digest the coordinator's next run returns it again", async (t) => {
	const { hook, project, bytes, entries } = await coordinatorWithBoard(t);
	await runIn(hook, project, entries);
	entries.splice(0, entries.length, COMPACTION, held(bytes));
	const again = await runIn(hook, project, entries);
	assert.deepEqual([typesOf(again), again.at(-1)?.content], [["limen-turn-cue", "limen-board"], digest("F001 now")]);
});

// T-23: the board digest is the coordinator's; a job works on one ticket and never edits the board.
test("T-23: a job's run in a project with a board returns no board digest", async (t) => {
	const { project, home } = await fixture(t);
	await board(project, "F001 now");
	environment(t, jobSession(project, home));
	assert.deepEqual(typesOf(await runIn(loadHook(), project, [held(workerMessage(project))])), ["limen-turn-cue"]);
});

// A-011 (a), R-133: the digest reads the published board, so the coordinator's own board edit reaches it once the owner
// channel publishes it, and an edit a job made in the checkout never does.
test("A-011: a board edit in the checkout reaches the coordinator's digest only once it is published", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	const first = await runIn(hook, project, entries);
	await board(project, "F003 now", false);
	const unpublished = await runIn(hook, project, entries);
	await publish(project);
	const published = await runIn(hook, project, entries);
	assert.deepEqual(
		[first.at(-1)?.content, typesOf(unpublished), published.at(-1)?.content],
		[digest("F001 now"), ["limen-turn-cue"], digest("F003 now")],
	);
});

// R-066 Change 7: the generator heads its sections `## Now` and `## Next`, and the digest read the older `## NOW` and
// `## NEXT`, so a generated board's digest held nothing.
test("A-037: a coordinator's digest of a generated board holds its Now and Next and no other section", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	const content = (await runIn(hook, project, entries)).at(-1)?.content ?? "";
	assert.deepEqual(
		[content, ["## Milestone", "## Proven", "- none"].filter((line) => content.split("\n").includes(line))],
		[digest("F001 now"), []],
	);
});

// T-37 (3), D-244 (12): the digest comes from the function of the renderer's module, as the footer does, so the two
// never hold two readings of one board.
test("T-37: a coordinator's board digest is the renderer's ticket part under its heading, in its tag pair", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	const content = (await runIn(hook, project, entries)).at(-1)?.content;
	const heading = "## Board digest (spec/build.md)";
	assert.equal(content, ["<limen-board>", heading, ...ticketPart(project), "</limen-board>"].join("\n"));
});

/** The digest's one line once the published board holds neither Now nor Next after an earlier digest, in its tag pair. */
const NO_DIGEST = [
	"<limen-board>",
	"Board digest: none; the published spec/build.md holds no Now or Next section.",
	"</limen-board>",
].join("\n");

/** Each way a published board loses both sections after a digest: a board without them, and no board at all. */
const LOST_SECTIONS: readonly (readonly [string, (project: string) => Promise<void>])[] = [
	[
		"a board that holds neither Now nor Next",
		(project) => writeFile(join(project, "spec", "build.md"), "# Build\n\n## Proven\n\n- none\n"),
	],
	["no board", (project) => rm(join(project, "spec", "build.md"))],
];

for (const [change, make] of LOST_SECTIONS) {
	// R-191 Decision (3), R-179 Decision (2)'s form: the model does not keep a digest that no longer holds, and the line
	// is compared as text like every digest, so it comes once.
	test(`A-037: after a digest, ${change} in the published copy makes the next run return one line that says so, once`, async (t) => {
		const { hook, project, entries } = await coordinatorWithBoard(t);
		await runIn(hook, project, entries);
		await make(project);
		await publish(project);
		const next = await runIn(hook, project, entries);
		const after = await runIn(hook, project, entries);
		assert.deepEqual(
			[typesOf(next), next.at(-1)?.content, typesOf(after)],
			[["limen-turn-cue", "limen-board"], NO_DIGEST, ["limen-turn-cue"]],
		);
	});
}

// R-191 Decision (3): a project without the two sections pays nothing in a session that never got a digest.
test("A-037: a coordinator whose context holds no digest gets none for a published board that holds neither Now nor Next", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	await mkdir(join(project, "spec"), { recursive: true });
	await writeFile(join(project, "spec", "build.md"), "# Build\n\n## Proven\n\n- none\n");
	await publish(project);
	assert.deepEqual(typesOf(await runIn(loadHook(), project, [held(coordinatorMessage(project))])), ["limen-turn-cue"]);
});

// T-23, R-066 Change 7: the generator bounds the board, so the cue no longer counts its lines.
test("a coordinator's cue holds no line on the board's length, however long the published board is", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const lines = ["# Build", ...Array.from({ length: 200 }, (_, index) => `- line ${index + 2}`)];
	await mkdir(join(project, "spec"), { recursive: true });
	await writeFile(join(project, "spec", "build.md"), `${lines.join("\n")}\n`);
	await publish(project);
	assert.equal(cueText(await sessionStart(project)), await expectedCue([OWNER_AUDIENCE]));
});

/** The Pi session each owner decision of these tests names, as `limen decide` records it (synthetic). */
const DECISION_SESSION = "019af0c2-7b3a-7000-8000-00000000c0de";

/**
 * Writes the owner decision `fields` into `.limen/decisions/` of `project`, as `limen decide` writes one (R-072): a
 * decision with its text, scope and end, or a revoke that names the decision it ends.
 */
async function decide(project: string, fields: Readonly<Record<string, string>>): Promise<void> {
	const folder = join(project, ".limen", "decisions");
	await mkdir(folder, { recursive: true });
	const entry = { ...fields, quote: "the owner's words", session: DECISION_SESSION, at: "2026-12-01T09:00:00.000Z" };
	await writeFile(join(folder, `${fields.id}.json`), `${JSON.stringify(entry)}\n`);
}

/** The coordinator's `limen-decisions` message that lists the active entries' `lines`, in its tag pair. */
function decisionsMessage(lines: readonly string[]): string {
	const body = lines.length
		? [`Owner decisions (${lines.length} active):`, ...lines]
		: ["Owner decisions: none active."];
	return ["<limen-decisions>", ...body, "</limen-decisions>"].join("\n");
}

/** The line of the decision D-001 that `coordinatorWithDecision` writes, active through 2099-12-31. */
const D001 = "D-001 Export dates in UTC. (project, until 2099-12-31)";

/**
 * A coordinator's hook in a project whose one owner decision is D-001 (`D001`), and its session's context, which holds
 * the context message of the bytes `bytes`, built now.
 */
async function coordinatorWithDecision(t: TestContext) {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	await decide(project, { id: "D-001", decision: "Export dates in UTC.", scope: "project", until: "2099-12-31" });
	const bytes = coordinatorMessage(project);
	const entries: object[] = [held(bytes)];
	return { hook: loadHook(), project, bytes, entries };
}

// A-034, T-42 (2), R-179 Change 2: the coordinator holds the owner's active decisions in its context, never in the system
// prompt, each line whole, since the model reads the decision's text and no view of 100 characters.
test("A-034: a coordinator's run returns a hidden limen-decisions message that lists each active owner decision whole, and no other", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const long =
		"Keep every exported file in the old CSV layout, with the same column order and the same header names, until the partner confirms the new layout.";
	await decide(project, {
		id: "D-001",
		decision: "Export dates in local time.",
		scope: "project",
		until: "2026-01-01",
	});
	await decide(project, { id: "D-002", decision: "Export dates in UTC.", scope: "project", until: "2099-12-31" });
	await decide(project, { id: "D-003", decision: "Review F001 twice.", scope: "ticket:F001", until: "revoked" });
	await decide(project, { id: "D-004", revokes: "D-003" });
	await decide(project, { id: "D-005", decision: long, scope: "ticket:F001", until: "ticket-done" });
	const zone = "Export dates in UTC, with the zone.";
	await decide(project, { id: "D-006", decision: zone, scope: "project", until: "revoked", supersedes: "D-002" });
	const messages = await runIn(loadHook(), project, [held(coordinatorMessage(project))]);
	assert.deepEqual(
		[messages.map(({ customType, display }) => [customType, display]), messages.at(-1)?.content],
		[
			[
				["limen-turn-cue", false],
				["limen-decisions", false],
			],
			[
				"<limen-decisions>",
				"Owner decisions (2 active):",
				`D-005 ${long} (ticket:F001, until ticket-done)`,
				`D-006 ${zone} (project, until revoked)`,
				"</limen-decisions>",
			].join("\n"),
		],
	);
});

// T-15's text comparison, R-179 Decision (1): an unchanged list adds tokens and no information.
test("A-034: a coordinator's next run with the same active decisions returns no limen-decisions message", async (t) => {
	const { hook, project, entries } = await coordinatorWithDecision(t);
	const first = await runIn(hook, project, entries);
	const second = await runIn(hook, project, entries);
	assert.deepEqual([typesOf(first), typesOf(second)], [["limen-turn-cue", "limen-decisions"], ["limen-turn-cue"]]);
});

/** The line of the decision D-002 that `CHANGES` starts from, active until its ticket F005 closes. */
const D002 = "D-002 Review F005 with two reviewers. (ticket:F005, until ticket-done)";
/** The line of D-001 in `CHANGES`, which holds through the last day of 2026 on the seat's local calendar. */
const D001_YEAR = "D-001 Export dates in UTC. (project, until 2026-12-31)";
/**
 * Each change of the active decisions after a first run, with the lines active after it: a new entry, a revoke, the
 * day of D-001 passed on the seat's local calendar, and the ticket of D-002 closed in `done/`.
 */
const CHANGES: readonly (readonly [string, (project: string, t: TestContext) => Promise<void>, readonly string[]])[] = [
	[
		"a new entry",
		(project) => decide(project, { id: "D-003", decision: "Keep the old API.", scope: "project", until: "revoked" }),
		[D001_YEAR, D002, "D-003 Keep the old API. (project, until revoked)"],
	],
	["a revoke", (project) => decide(project, { id: "D-003", revokes: "D-001" }), [D002]],
	[
		"a day passed",
		async (_project, t) => {
			t.mock.timers.setTime(new Date(2027, 0, 1, 9).getTime());
		},
		[D002],
	],
	[
		"a ticket closed",
		async (project) => {
			await mkdir(join(project, "spec", "features", "done", "2026-12", "F005-review"), { recursive: true });
		},
		[D001_YEAR],
	],
];

for (const [change, make, active] of CHANGES) {
	// R-179 Decision (1): every change of the list sends it anew, so the coordinator holds the current list on every turn.
	test(`A-034: after ${change} the coordinator's next run returns the new list of active decisions`, async (t) => {
		const { project, home } = await fixture(t);
		environment(t, coordinatorSession(home));
		t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 31, 9).getTime() });
		await decide(project, { id: "D-001", decision: "Export dates in UTC.", scope: "project", until: "2026-12-31" });
		const review = "Review F005 with two reviewers.";
		await decide(project, { id: "D-002", decision: review, scope: "ticket:F005", until: "ticket-done" });
		const hook = loadHook();
		const entries: object[] = [held(coordinatorMessage(project))];
		const first = await runIn(hook, project, entries);
		await make(project, t);
		const next = await runIn(hook, project, entries);
		assert.deepEqual(
			[first.at(-1)?.content, typesOf(next), next.at(-1)?.content],
			[decisionsMessage([D001_YEAR, D002]), ["limen-turn-cue", "limen-decisions"], decisionsMessage(active)],
		);
	});
}

// R-179 Decision (2): the model learns that the decisions it holds expired, rather than keeping the last list.
test("A-034: once no decision is active, a coordinator whose context holds an earlier list gets Owner decisions: none active.", async (t) => {
	const { hook, project, entries } = await coordinatorWithDecision(t);
	await runIn(hook, project, entries);
	await decide(project, { id: "D-002", revokes: "D-001" });
	const messages = await runIn(hook, project, entries);
	assert.deepEqual(
		[typesOf(messages), messages.at(-1)?.content],
		[["limen-turn-cue", "limen-decisions"], "<limen-decisions>\nOwner decisions: none active.\n</limen-decisions>"],
	);
});

test("a coordinator's run in a project with no owner decision and no list in its context returns no limen-decisions message", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	assert.deepEqual(typesOf(await runIn(loadHook(), project, [held(coordinatorMessage(project))])), ["limen-turn-cue"]);
});

// A-051, z. 4: what a compaction summarised is gone from the context the model holds, so the list comes again.
test("A-034: after a compaction that summarised the list the coordinator's next run returns it again", async (t) => {
	const { hook, project, bytes, entries } = await coordinatorWithDecision(t);
	await runIn(hook, project, entries);
	entries.splice(0, entries.length, COMPACTION, held(bytes));
	const again = await runIn(hook, project, entries);
	assert.deepEqual(
		[typesOf(again), again.at(-1)?.content],
		[["limen-turn-cue", "limen-decisions"], decisionsMessage([D001])],
	);
});

// A-034: a job gets its ticket's decisions in its task, written at its spawn (R-179 Decision (3)), so no run of it gets
// the coordinator's list.
test("A-034: a job's run in a project with active owner decisions returns no limen-decisions message", async (t) => {
	const { project, home } = await fixture(t);
	await decide(project, { id: "D-001", decision: "Export dates in UTC.", scope: "project", until: "2099-12-31" });
	await decide(project, { id: "D-002", decision: "Review F001 twice.", scope: "ticket:F001", until: "ticket-done" });
	environment(t, jobSession(project, home));
	assert.deepEqual(typesOf(await runIn(loadHook(), project, [held(workerMessage(project))])), ["limen-turn-cue"]);
});

// D-120: the handlers' messages end the run's prompt in their order, so the list follows the board digest.
test("A-034: a coordinator's run with a board and an active decision returns the cue, the board digest, then the list", async (t) => {
	const { hook, project, entries } = await coordinatorWithBoard(t);
	await decide(project, { id: "D-001", decision: "Export dates in UTC.", scope: "project", until: "2099-12-31" });
	const messages = await runIn(hook, project, entries);
	assert.deepEqual(
		[typesOf(messages), messages.at(-1)?.content],
		[["limen-turn-cue", "limen-board", "limen-decisions"], decisionsMessage([D001])],
	);
});

/** The project's styleguide, a part of every role's context message. */
const STYLE = ".agents/limen/styleguide.md";
/** The notice of a changed styleguide (T-18's words, D-142 V-7 (a)), in its tag pair. */
const STYLE_NOTICE = `<limen-notice>\nchanged ${STYLE}; the next session gets the new text\n</limen-notice>`;

/** Writes the fixture's styleguide, one rule under its heading, and publishes it. */
async function styleguide(project: string): Promise<void> {
	await mkdir(join(project, ".agents/limen"), { recursive: true });
	await writeFile(join(project, STYLE), "# Styleguide\n\nThe first rule.\n");
	await publish(project);
}

/**
 * Adds a rule to the fixture's styleguide, as an edit during a session does, and publishes it unless `published` is
 * false, as an edit the owner channel has not published yet.
 */
async function editStyleguide(project: string, published = true): Promise<void> {
	await appendFile(join(project, STYLE), "\nA rule added in the session.\n");
	if (published) {
		await publish(project);
	}
}

/**
 * A hook in the session the variables `session` gives name, and its session's context, which holds the context message
 * of the bytes `bytes` that `message` built before the project's styleguide changed.
 */
async function changedStyleguide(
	t: TestContext,
	session: (project: string, home: string) => Env,
	message: (project: string) => string,
) {
	const { project, home } = await fixture(t);
	await styleguide(project);
	environment(t, session(project, home));
	const bytes = message(project);
	const entries: object[] = [held(bytes)];
	await editStyleguide(project);
	return { hook: loadHook(), project, home, bytes, entries };
}

/** The variables of a coordinator's session, in the shape `changedStyleguide` takes. */
const coordinatorOf = (_project: string, home: string) => coordinatorSession(home);

/** The styleguide's notice as a run returns it: a hidden custom message of type limen-notice. */
const NOTICE_MESSAGE: Message = { customType: "limen-notice", content: STYLE_NOTICE, display: false };

// A-037 "(coordinator and jobs)": a change during the session is named, and its text waits for the next session.
test("A-037: in the coordinator a run after the styleguide changed returns one hidden limen-notice that names it, after the cue", async (t) => {
	const { hook, project, entries } = await changedStyleguide(t, coordinatorOf, coordinatorMessage);
	const messages = await runIn(hook, project, entries);
	assert.deepEqual([typesOf(messages), messages.at(-1)], [["limen-turn-cue", "limen-notice"], NOTICE_MESSAGE]);
});

test("A-037: in a job a run after the styleguide changed returns one hidden limen-notice that names it, after the cue", async (t) => {
	const { hook, project, entries } = await changedStyleguide(t, jobSession, workerMessage);
	const messages = await runIn(hook, project, entries);
	assert.deepEqual([typesOf(messages), messages.at(-1)], [["limen-turn-cue", "limen-notice"], NOTICE_MESSAGE]);
});

/** The code `run` fails with, a LimenError's, or "ran" when it returns. */
async function failureCode(run: () => unknown): Promise<string> {
	try {
		await run();
		return "ran";
	} catch (error) {
		return error instanceof LimenError ? error.code : String(error);
	}
}

// D-181 (3): a hook that meets no copy throws, which Pi reports as an extension error, instead of leaving a part out.
// R-066 Change 7: the coordinator's cue read the published board only to count its lines; with that line gone it reads no
// project file, so it runs, and every handler that reads one fails. The list of the owner's decisions reads the records
// of `.limen/`, no file of the copy, so it runs too (R-179).
test("NO_PUBLISHED_COPY: with no published copy a coordinator's session_start and each before_agent_start handler that reads a project file fail with it", async (t) => {
	const { project, home } = await fixture(t);
	const empty = await mkdtemp(join(tmpdir(), "limen-context-tools-no-copies-"));
	t.after(() => rm(empty, { recursive: true, force: true }));
	environment(t, { ...coordinatorSession(home), LIMEN_COPY_ROOT: empty });
	const hook = loadHook();
	const context = sessionContext(project, () => [held('<limen-context role="coordinator">\n\n</limen-context>')]);
	const handlers = hook.handlers.get("before_agent_start") ?? [];
	const codes = [
		await failureCode(() =>
			hook.fire(
				"session_start",
				START,
				sessionContext(project, () => []),
			),
		),
		...(await Promise.all(
			handlers.map((handler) =>
				failureCode(() => (typeof handler === "function" ? handler(PROMPT, context) : undefined)),
			),
		)),
	];
	assert.deepEqual(codes, ["NO_PUBLISHED_COPY", "ran", "NO_PUBLISHED_COPY", "NO_PUBLISHED_COPY", "ran"]);
});

// A-037, A-011 (a): the notice compares the frozen message with the published copy, so a checkout edit is no change.
test("A-011: in the coordinator an unpublished styleguide edit returns no notice, and the next run after its publication names it", async (t) => {
	const { project, home } = await fixture(t);
	await styleguide(project);
	environment(t, coordinatorSession(home));
	const entries: object[] = [held(coordinatorMessage(project))];
	const hook = loadHook();
	await editStyleguide(project, false);
	const unpublished = await runIn(hook, project, entries);
	await publish(project);
	const published = await runIn(hook, project, entries);
	assert.deepEqual([typesOf(unpublished), published.at(-1)], [["limen-turn-cue"], NOTICE_MESSAGE]);
});

// A-037: the notice stays in the context, so a path comes once per context, also when its file changes again.
test("A-037: a path comes in one notice per context: the next run, and one after a second change of the file, return none", async (t) => {
	const { hook, project, entries } = await changedStyleguide(t, jobSession, workerMessage);
	const first = await runIn(hook, project, entries);
	const next = await runIn(hook, project, entries);
	await appendFile(join(project, STYLE), "\nA second rule added in the session.\n");
	await publish(project);
	const after = await runIn(hook, project, entries);
	assert.deepEqual(
		[first.at(-1), typesOf(next), typesOf(after)],
		[NOTICE_MESSAGE, ["limen-turn-cue"], ["limen-turn-cue"]],
	);
});

// A session that started before this release holds notices in A-037's words; read for one release, so no path of such
// a session is named twice (R-085 removes them).
test("A-037: a notice in the words of the release before counts, so a run names its path no more", async (t) => {
	const { hook, project, entries } = await changedStyleguide(t, jobSession, workerMessage);
	const old = `<limen-notice>\nchanged ${STYLE}, new text from the next session\n</limen-notice>`;
	entries.push({ type: "custom_message", customType: "limen-notice", content: old, display: false });
	assert.deepEqual(typesOf(await runIn(hook, project, entries)), ["limen-turn-cue"]);
});

// z. 4: the context the model holds after a compaction lacks the notice the compaction summarised.
test("A-037: after a compaction removed the notice the next run names the changed path again", async (t) => {
	const { hook, project, bytes, entries } = await changedStyleguide(t, jobSession, workerMessage);
	await runIn(hook, project, entries);
	entries.splice(0, entries.length, COMPACTION, held(bytes));
	assert.deepEqual((await runIn(hook, project, entries)).at(-1)?.content, STYLE_NOTICE);
});

// z. 3: the notice and the digest are appended after the history; the frozen message, the session's prefix, stays.
test("D-114 (1): runs that return notices and digests send no context message and leave the limen-context entry's bytes", async (t) => {
	const { hook, project, bytes, entries } = await changedStyleguide(t, coordinatorOf, coordinatorMessage);
	await board(project, "F001 now");
	const first = await runIn(hook, project, entries);
	const returned = [...first, ...(await runIn(hook, project, entries))];
	await board(project, "F003 now");
	returned.push(...(await runIn(hook, project, entries)));
	assert.deepEqual(
		[typesOf(first), hook.sent, typesOf(returned).filter((type) => type === "limen-context"), entries[0]],
		[["limen-turn-cue", "limen-notice", "limen-board"], [], [], held(bytes)],
	);
});

/** The `child_process` functions that start a process, each counting its calls for the test `t`. */
function countedStarts(t: TestContext) {
	const names = ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"] as const;
	const started = names.map((name) => t.mock.method(childProcess, name));
	// The modules that import these names by name see the counting ones only after the named exports are synced.
	syncBuiltinESMExports();
	t.after(() => {
		for (const method of started) {
			method.mock.restore();
		}
		syncBuiltinESMExports();
	});
	return () => started.map((method) => method.mock.callCount());
}

// T-36: the notice rebuilds the parts of the context message on every run, which reads files only.
test("T-36: a coordinator's run that returns a notice and a digest, and a job's that returns a notice, start no process", async (t) => {
	const { project, home } = await fixture(t);
	await styleguide(project);
	await board(project, "F001 now");
	environment(t, coordinatorSession(home));
	const frozen = [coordinatorMessage(project), workerMessage(project)];
	await editStyleguide(project);
	const calls = countedStarts(t);
	const coordinator = typesOf(await runIn(loadHook(), project, [held(frozen[0] ?? "")]));
	// The job's variables name the same variables as the coordinator's, which the test gives back after it.
	assign(jobSession(project, home));
	const job = typesOf(await runIn(loadHook(), project, [held(frozen[1] ?? "")]));
	assert.deepEqual(
		[coordinator, job, calls()],
		[
			["limen-turn-cue", "limen-notice", "limen-board"],
			["limen-turn-cue", "limen-notice"],
			[0, 0, 0, 0, 0, 0, 0],
		],
	);
});

/** The payload of a call of Pi's bash tool with `command`, as Pi gives it to a `tool_call` handler. */
const bashCall = (command: string) => ({
	type: "tool_call",
	toolCallId: "call-1",
	toolName: "bash",
	input: { command },
});

// T-42's Check: `communication` is the one hook both kinds of session load (src/runtime/hook-set.ts), so it holds the
// guard, and it refuses each program T-42 names in both; Pi runs no blocked call and gives the reason to the model as
// the call's error result (z. 12). Each case is a key of the compared objects, so a failure names it. A coordinator's
// variables include every name a job's sets, so the one `environment` gives each back after the test while `assign`
// moves between the two kinds of session.
test("T-42: crontab, at and systemd-run --on-calendar are each blocked with the timer guard's reason in a job's session and in a coordinator's", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const sessions = { job: jobSession(project, home), coordinator: coordinatorSession(home) };
	const commands = ["crontab -e", "at now + 5 minutes", "systemd-run --user --on-calendar=daily make"];
	const cases = Object.entries(sessions).flatMap(([session, values]) =>
		commands.map((command) => ({ name: `${command} in a ${session}'s session`, values, command })),
	);
	const context = sessionContext(project, () => []);
	const blocked = cases.map(({ name, values, command }) => {
		assign(values);
		return [name, loadHook().fire("tool_call", bashCall(command), context)];
	});
	assert.deepEqual(
		Object.fromEntries(blocked),
		Object.fromEntries(cases.map(({ name, command }) => [name, { block: true, reason: timerRefusal(command) }])),
	);
});

test("a tool_call of a Bash command the timer guard passes, or of another tool, is not blocked", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, jobSession(project, home));
	const hook = loadHook();
	const context = sessionContext(project, () => []);
	const read = { type: "tool_call", toolCallId: "call-2", toolName: "read", input: { path: "crontab" } };
	assert.deepEqual(
		[hook.fire("tool_call", bashCall("echo at noon"), context), hook.fire("tool_call", read, context)],
		[undefined, undefined],
	);
});

// T-32 (4): the timer guard reads a bash call's command through the adapter's guard, so a command of the wrong shape
// is refused, not passed over. Outside a job the refusal is kept in the working directory's project.
test("BAD_DATA: a tool_call of bash whose command is no string is refused, naming the field", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-timer-guard-");
	const payload = { type: "tool_call", toolCallId: "call-3", toolName: "bash", input: { command: ["crontab", "-e"] } };
	const context = sessionContext(project, () => []);
	await assert.rejects(
		async () => loadHook().fire("tool_call", payload, context),
		(error) => error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes("input.command"),
	);
});

/** An entry of a session's branch as Pi 1.11.0 keeps it (`core/session-manager.d.ts`), its id from `n`. */
const branchEntry = (n: number, at: string, fields: Readonly<Record<string, unknown>>) => ({
	id: `b${n}`,
	parentId: n === 0 ? null : `b${n - 1}`,
	timestamp: at,
	...fields,
});
/** The owner's message at `at`: an entry of type message whose message is of role user (T-16). */
const ownerAt = (n: number, at: string) =>
	branchEntry(n, at, { type: "message", message: { role: "user", content: "Ship it.", timestamp: Date.parse(at) } });
/** A footer entry the hook appended, with `text`. */
const footerAt = (n: number, text: string) =>
	branchEntry(n, "2026-12-08T09:05:00.000Z", { type: "custom", customType: "limen-footer", data: { text } });
/** A block entry of the question `id` the hook appended, with `text`. */
const blockAt = (n: number, id: string, text: string) =>
	branchEntry(n, "2026-12-08T09:05:00.000Z", { type: "custom", customType: "limen-question", data: { id, text } });
/** The time of the owner's last message in the branches of the footer's tests. */
const OWNER_AT = "2026-12-08T09:00:00.000Z";

/** Writes the coordinator's question file of `question` in the project at `root`. */
async function questionFile(root: string, question: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(join(root, ".limen", "questions"), { recursive: true });
	await writeFile(join(root, ".limen", "questions", `${question.id}.json`), `${JSON.stringify(question)}\n`);
}

/** The coordinator's open request Q-004, whose block the branches of the footer's tests hold already. */
const Q004 = {
	id: "Q-004",
	kind: "request",
	asked: "2026-12-06T08:00:00.000Z",
	question: "Do you give a deploy key?",
	need: "a deploy key",
	without: "the deploy stays manual",
} as const;
const Q004_BLOCK = [
	"Q-004 (request)",
	"I need: a deploy key",
	"Without it I do now: the deploy stays manual",
	"Question: Do you give a deploy key?",
].join("\n");
/** The coordinator's decision Q-003 before the owner's answer, as its block entry holds it. */
const Q003 = {
	id: "Q-003",
	kind: "decision",
	asked: "2026-12-08T08:00:00.000Z",
	question: "Keep the old report?",
	rule: "docs/rules.md#reports",
	know: "two users read it",
	options: ["keep it", "drop it"],
	recommend: "a",
	because: "it costs nothing",
} as const;
const Q003_BLOCK = [
	"Q-003 (decision): Keep the old report?",
	"Per docs/rules.md#reports you decide.",
	"What I know: two users read it",
	"Options: a) keep it; b) drop it",
	"I recommend a, because it costs nothing",
].join("\n");

/**
 * A coordinator's hook in the project of `fixture`, which holds the coordinator's new request Q-001, a worker's open
 * decision Q-002 of F002, the decision Q-003 that the owner answered after his last message, and the open request
 * Q-004; the hook and the project.
 */
async function footerProject(t: TestContext) {
	const { project, home, job } = await fixture(t);
	environment(t, coordinatorSession(home));
	await questionFile(project, {
		id: "Q-001",
		kind: "request",
		asked: "2026-12-08T09:01:00.000Z",
		question: "Do you give a GitHub token?",
		need: "a GitHub token with read access",
		without: "the poller stays off",
	});
	const decision = {
		id: "Q-002",
		kind: "decision",
		asked: "2026-12-08T09:02:00.000Z",
		question: "Export dates in UTC or in local time?",
		know: "the ticket names no time zone",
		options: ["UTC", "local time"],
		recommend: "a",
		because: "the files are compared across machines",
		committed: "the export",
		blocked: "the date format",
	} as const;
	const ticket = "spec/features/active/F002-zone/ticket.md";
	await writeRecord(job, { state: "needs-decision", role: "worker", ticket, question: decision });
	const answer = { decision: "D-001", quote: "keep it", at: "2026-12-08T09:30:00.000Z" };
	await questionFile(project, { ...Q003, answer });
	await questionFile(project, Q004);
	return { hook: loadHook(), project };
}

// T-15 (5), T-16: the footer follows each coordinator run, its Done window from the owner's last message, rendered by
// the function of limen status's head (T-15's check, T-37 (3)).
test("T-15: a coordinator's agent_end appends a limen-footer entry whose text is the owner parts since the owner's last message", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const hook = loadHook();
	const branch = [ownerAt(0, OWNER_AT)];
	await hook.fireEach(
		"agent_end",
		PAYLOADS.agent_end,
		sessionContext(
			project,
			() => [],
			undefined,
			() => branch,
		),
	);
	const text = (await ownerParts(project, { since: Date.parse(OWNER_AT) })).join("\n");
	assert.deepEqual(hook.entries, [{ customType: "limen-footer", data: { text } }]);
});

// T-15's footer channel: a text comparison with the newest footer of the session's branch, as the board digest's with
// the context (A-037), so a reload or a resume, whose branch holds the footer, repeats nothing.
test("T-15: an agent_end appends no footer while the branch's newest footer entry holds its text, and one when an older entry alone does", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const text = (await ownerParts(project, { since: Date.parse(OWNER_AT) })).join("\n");
	const appended = async (branch: readonly object[]) => {
		const hook = loadHook();
		await hook.fireEach(
			"agent_end",
			PAYLOADS.agent_end,
			sessionContext(
				project,
				() => [],
				undefined,
				() => branch,
			),
		);
		return hook.entries.length;
	};
	const owner = ownerAt(0, OWNER_AT);
	assert.deepEqual(
		[
			await appended([owner, footerAt(1, "Done: nothing"), footerAt(2, text)]),
			await appended([owner, footerAt(1, text), footerAt(2, "Done: nothing")]),
		],
		[0, 1],
	);
});

/** A wake as the session's branch holds it: a `limen-wake` custom message, as the wake hook sends one (E-16). */
const wakeAt = (n: number, at: string) =>
	branchEntry(n, at, {
		type: "custom_message",
		customType: "limen-wake",
		content: "Job 2026-12-08-f001-worker-1a2b3c4d ended: done.",
		display: true,
	});
/** The time of the close between the owner's message and the wake, and the time of the wake. */
const CLOSED_AT = "2026-12-08T09:10:00.000Z";
const WAKE_AT = "2026-12-08T09:20:00.000Z";

/**
 * Makes the fixture's `project` a Git project whose `main` closes F001 by `limen ticket done` at `CLOSED_AT`, its job
 * records ignored, and publishes it, so its published copy is a commit of that repository.
 */
async function closedTicket(project: string): Promise<void> {
	await writeFile(join(project, ".gitignore"), ".limen/\n");
	await repository(project);
	const folder = join(project, "spec", "features", "done", "2026-12", "F001-export");
	await mkdir(folder, { recursive: true });
	const title = "# F001 · The export writes dates in UTC\n";
	await writeFile(join(folder, "ticket.md"), `---\nopened: 2026-12-01\n---\n\n${title}`);
	await writeFile(join(folder, "outcome.md"), `${title}\nLanded: 2026-12-08\n`);
	const dates = { GIT_AUTHOR_DATE: CLOSED_AT, GIT_COMMITTER_DATE: CLOSED_AT };
	const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", ...dates };
	childProcess.execFileSync("git", ["add", "-A"], { cwd: project, env });
	const message = "Close F001: done by hand\n\nLimen-Command: ticket done F001\n";
	childProcess.execFileSync("git", ["commit", "-q", "-m", message], { cwd: project, env });
	await publish(project);
}

// T-16's check, R-073's review note: a wake is a custom message, no owner message, so it does not move the Done window's
// start, and a close the owner has not seen since his last message stays in Done after the wake that reported it.
test("T-16: a wake in the branch after the owner's message leaves the footer's Done window at that message, so a close before the wake stays in Done", async (t) => {
	const { project, home } = await fixture(t);
	environment(t, coordinatorSession(home));
	await closedTicket(project);
	const hook = loadHook();
	const branch = [ownerAt(0, OWNER_AT), wakeAt(1, WAKE_AT)];
	await hook.fireEach(
		"agent_end",
		PAYLOADS.agent_end,
		sessionContext(
			project,
			() => [],
			undefined,
			() => branch,
		),
	);
	const text = (await ownerParts(project, { since: Date.parse(OWNER_AT) })).join("\n");
	assert.deepEqual(
		[hook.entries, text.split("\n").includes("  The export writes dates in UTC (F001): done")],
		[[{ customType: "limen-footer", data: { text } }], true],
	);
});

// T-15 (2)-(4), D-244 (8): the owner sees each block the hook draws, so the coordinator never retypes one: a new
// question of the coordinator, a worker's, and an answered one with its answer line, each before the footer (T-16).
test("D-244: an agent_end appends the block of a coordinator's new question, a worker's and an answered one's, before the footer, and none the branch holds", async (t) => {
	const { hook, project } = await footerProject(t);
	const branch = [ownerAt(0, OWNER_AT), blockAt(1, "Q-003", Q003_BLOCK), blockAt(2, "Q-004", Q004_BLOCK)];
	await hook.fireEach(
		"agent_end",
		PAYLOADS.agent_end,
		sessionContext(
			project,
			() => [],
			undefined,
			() => branch,
		),
	);
	const footer = (await ownerParts(project, { since: Date.parse(OWNER_AT) })).join("\n");
	assert.deepEqual(hook.entries, [
		{
			customType: "limen-question",
			data: {
				id: "Q-001",
				text: [
					"Q-001 (request)",
					"I need: a GitHub token with read access",
					"Without it I do now: the poller stays off",
					"Question: Do you give a GitHub token?",
				].join("\n"),
			},
		},
		{
			customType: "limen-question",
			data: {
				id: "Q-002",
				text: [
					"Q-002 (decision): Export dates in UTC or in local time?",
					"What I know: the ticket names no time zone",
					"Options: a) UTC; b) local time",
					"I recommend a, because the files are compared across machines",
					"Committed: the export",
					"Blocked: the date format",
				].join("\n"),
			},
		},
		{
			customType: "limen-question",
			data: {
				id: "Q-003",
				text: [
					Q003_BLOCK,
					'Asked at 2026-12-08T08:00:00.000Z; answered at 2026-12-08T09:30:00.000Z: the owner\'s decision D-001, quoting "keep it".',
				].join("\n"),
			},
		},
		{ customType: "limen-footer", data: { text: footer } },
	]);
});

/** A custom entry of `customType` as Pi gives it to an entry renderer, with `data`. */
const customEntry = (customType: string, data: unknown) =>
	branchEntry(0, "2026-12-08T09:05:00.000Z", { type: "custom", customType, data });

// T-15, E-24: Pi draws a custom entry only through a renderer registered for its type, and a custom entry stays out of
// the model's context.
test("T-15: a coordinator's hook registers an entry renderer for limen-footer and limen-question that draws the entry's text, wrapped to the width", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const { renderers } = loadHook();
	const draw = (customType: string, text: string, width: number) =>
		renderers
			.get(customType)?.(customEntry(customType, { id: "Q-001", text }), { expanded: false }, {})
			?.render(width);
	assert.deepEqual(
		[
			[...renderers.keys()].sort(),
			draw("limen-footer", "Done: nothing\nIn progress: nothing", 80),
			draw("limen-question", "Q-001 (request)\nI need: a GitHub token with read access", 24),
		],
		[
			["limen-footer", "limen-question"],
			["Done: nothing", "In progress: nothing"],
			["Q-001 (request)", "I need: a GitHub token", "    with read access"],
		],
	);
});

// T-32 (4): the renderer reads the entry through the adapter's guard, so an entry of another shape is refused, which
// Pi draws in the entry's place.
test("BAD_DATA: the footer's entry renderer refuses an entry whose data holds no text, naming the field", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const render = loadHook().renderers.get("limen-footer");
	assert.throws(
		() => render?.(customEntry("limen-footer", { lines: ["Done: nothing"] }), { expanded: false }, {}),
		(error) => error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes("entry.data.text"),
	);
});

// T-32 (4): the hook reads its own entries of the branch through the adapter's guard, so a footer entry of another
// shape is refused at agent_end and kept where limen status names it. Outside a job the refusal is kept in the
// working directory's project.
test("BAD_DATA: an agent_end whose branch holds a limen-footer entry with no text is refused, naming the entry's field", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-footer-guard-");
	await publish(project);
	const branch = [ownerAt(0, OWNER_AT), footerAt(1, "Done: nothing"), customEntry("limen-footer", {})];
	await assert.rejects(
		async () =>
			loadHook().fireEach(
				"agent_end",
				PAYLOADS.agent_end,
				sessionContext(
					project,
					() => [],
					undefined,
					() => branch,
				),
			),
		(error) =>
			error instanceof LimenError &&
			error.code === "BAD_DATA" &&
			error.message.includes("context.sessionManager.getBranch().2.data.text"),
	);
});

// T-01, D-244 (16): the footer is a side channel of the run, so its failure is kept where limen status names it, in the
// refusal file of the coordinator's process, and never ends the run.
test("T-01: a coordinator's agent_end whose appendEntry throws keeps the failure in the process's refusal file", async (t) => {
	const { home } = await fixture(t);
	environment(t, coordinatorSession(home));
	const project = await inTemporaryProject(t, "limen-footer-coordinator-");
	await publish(project);
	const branch = [ownerAt(0, OWNER_AT)];
	await loadHook(FULL).fireEach(
		"agent_end",
		PAYLOADS.agent_end,
		sessionContext(
			project,
			() => [],
			undefined,
			() => branch,
		),
	);
	const folder = join(project, ".limen", "refusals");
	const [name = ""] = await readdir(folder);
	const kept = JSON.parse(await readFile(join(folder, name), "utf8"));
	assert.deepEqual(
		[kept.event, kept.field, kept.message],
		["agent_end", "pi.appendEntry", "the question blocks and the footer were not appended: the session file is full"],
	);
});

// D-244 (16): the footer and the blocks are the owner's, so a job, which no owner reads, registers no renderer and
// appends nothing after its runs.
test("a job's session registers no entry renderer and appends no entry after agent_end", async (t) => {
	const { project, home, job } = await fixture(t);
	environment(t, jobSession(project, home));
	await writeRecord(job, { state: "running" });
	const hook = loadHook();
	const branch = [ownerAt(0, OWNER_AT)];
	await hook.fireEach(
		"agent_end",
		PAYLOADS.agent_end,
		sessionContext(
			project,
			() => [],
			undefined,
			() => branch,
		),
	);
	assert.deepEqual([hook.renderers.size, hook.entries], [0, []]);
});

/**
 * The folder of a coordinator session run to its end, its hooks the package's coordinator hooks (`runCoordinator`),
 * in a new test project with the project's guidance (`commitGuidance`), which goes after the test `t`.
 */
async function guidedCoordinator(t: TestContext): Promise<string> {
	const p = await testProject();
	t.after(() => p.cleanup());
	await commitGuidance(p);
	return runCoordinator(p);
}

/** The board digest of the board `commitGuidance` commits: its Now under one heading, in its tag pair (A-037). */
const GUIDED_DIGEST = `<limen-board>\n## Board digest (spec/build.md)\n## Now\n\n- ${GUIDANCE.board}\n</limen-board>`;

// D-120: the digest rides the run as the cue does, so it ends the run's prompt and the frozen prefix stays.
test("A-037: a coordinator's first model call ends with the board digest, right after the turn cue", async (t) => {
	const coord = await guidedCoordinator(t);
	const prompt = (engineViews(coord)[0]?.messages.at(-1)?.text ?? []).join("\n");
	assert.equal(prompt.endsWith(`\n</limen-turn-cue>\n\n${GUIDED_DIGEST}`), true, prompt.slice(-300));
});

test("A-086: the system prompt a coordinator's hooks return holds none of the guidance sources", async (t) => {
	const system = await readFile(join(await guidedCoordinator(t), "fake-system.txt"), "utf8");
	assert.deepEqual(
		[GUIDANCE.style, GUIDANCE.register, GUIDANCE.vision, GUIDANCE.board, GUIDANCE.frame].map((marker) =>
			occurrences(system, marker),
		),
		[0, 0, 0, 0, 0],
		"styleguide, register, vision, board, capability frame",
	);
});

/**
 * A worker's job on the fake engine's task `say hi`, ended done, in a new test project with the project's guidance
 * (`commitGuidance`), which goes after the test `t`: the project and the job's id.
 */
async function guidedWorker(t: TestContext): Promise<{ readonly p: TestProject; readonly id: string }> {
	const p = await testProject();
	t.after(() => p.cleanup());
	await commitGuidance(p);
	const id = spawnJob(p, "say hi");
	assert.equal(waitJob(p, id), "done");
	return { p, id };
}

// D-134 (3): the board pointer went with the cut of the job's board line; every job role's text forbids board edits.
test("a worker's first model call carries the package's register, styleguide, frame and cue once, a vision pointer, and no board body", async (t) => {
	const { p, id } = await guidedWorker(t);
	const viewed = firstView(jobDir(p, id));
	const seen = [GUIDANCE.style, GUIDANCE.register, GUIDANCE.packaged, GUIDANCE.frame, GUIDANCE.cue].map((marker) =>
		occurrences(viewed, marker),
	);
	assert.deepEqual(seen, [1, 0, 1, 1, 1], "styleguide, project register, package register, capability frame and cue");
	assert.ok(viewed.includes("`spec/vision.md`"), "vision pointer");
	const absent = [GUIDANCE.vision, GUIDANCE.board].map((marker) => occurrences(viewed, marker));
	assert.deepEqual(absent, [0, 0], "a worker reads the vision itself, never gets the board body");
});

test("A-086: the system prompt a worker's hooks return holds none of its guidance sources", async (t) => {
	const { p, id } = await guidedWorker(t);
	const system = jobFile(p, id, "fake-system.txt");
	assert.deepEqual(
		[GUIDANCE.style, GUIDANCE.register, GUIDANCE.frame].map((marker) => occurrences(system, marker)),
		[0, 0, 0],
		"styleguide, register, capability frame",
	);
});
