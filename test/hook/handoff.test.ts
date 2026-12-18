// hook/handoff.ts: the coordinator's `handoff` tool archives the note in .limen/handoffs/ and nothing else, the turn's
// settle runs the hook's own command once through the adapter's command function, the command opens a new session
// whose one message from the hook is a `limen-handoff` pointer with the command and the hash, and a run past each
// threshold of limits.json's `handoffPercent` gets a reminder.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import limenHandoff from "../../hook/handoff.ts";
import { PROJECT_LIMITS } from "../../src/project/limits.ts";
import {
	type PiCommand,
	type PiCustomMessage,
	type PiSendOptions,
	type PiSlashCommand,
	type PiTool,
	runOwnCommand,
} from "../../src/runtime/pi-api.ts";
import { inTemporaryProject, withEnvironment } from "../environment.ts";
import { republish, testCopyRoot } from "../test-project.ts";

/** The time of every archive the tests write, and its file name. */
const NOW = Date.parse("2026-12-02T09:30:00.000Z");
const ARCHIVE = "2026-12-02T09-30-00-000Z.md";
/** The previous session's file, as Pi's session manager names it (synthetic). */
const PREVIOUS = "/sessions/coordinator/2026-12-02T08-00-00-000Z_previous.jsonl";
const NOTE = "Done: F012 landed. Runs: job a1b2c3d4 on F013. Waits on the owner: Q-007. Next: review F013.";
/** The commands Pi lists when this hook alone registered `limen-handoff`. */
const OWN: readonly PiSlashCommand[] = [
	{ name: "limen", source: "extension" },
	{ name: "limen-handoff", source: "extension" },
];

/**
 * A coordinator's session in a new project of the OS temporary folder, with its published copy, whose limits file the
 * hook reads (R-137), at NOW; the project's root.
 */
async function coordinator(t: TestContext): Promise<string> {
	t.mock.timers.enable({ apis: ["Date"], now: NOW });
	const home = await mkdtemp(join(tmpdir(), "limen-handoff-home-"));
	t.after(() => rm(home, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_GROUP_ID: "", LIMEN_CONTEXT_ROOT: "", LIMEN_HOME: home });
	const root = await inTemporaryProject(t, "limen-handoff-");
	await republish(root, await testCopyRoot(t));
	return root;
}

/** What the hook registered on a fake `pi`, and every send of its command function, as Pi would get it. */
type Loaded = {
	readonly handlers: Map<string, unknown[]>;
	readonly tools: Map<string, PiTool>;
	readonly commands: Map<string, PiCommand>;
	readonly sent: (readonly [string, unknown])[];
};

/** The hook loaded on a fake `pi` whose `getCommands` lists `listed`. */
function loadHook(listed: readonly PiSlashCommand[] = OWN): Loaded {
	const loaded: Loaded = { handlers: new Map(), tools: new Map(), commands: new Map(), sent: [] };
	limenHandoff({
		on: (event: string, handler: unknown) =>
			loaded.handlers.set(event, [...(loaded.handlers.get(event) ?? []), handler]),
		registerTool: (tool: PiTool) => loaded.tools.set(tool.name, tool),
		registerCommand: (name: string, command: PiCommand) => loaded.commands.set(name, command),
		getCommands: () => [...listed],
		sendUserMessage: (content: string, options?: unknown) => loaded.sent.push([content, options]),
	});
	return loaded;
}

/** The owner's notes in the chat, each as its message and level. */
type Notes = (readonly [string, string])[];

/** The context of a handler or a tool in the session at `root`, whose context fills `percent` of the window. */
function session(root: string, notes: Notes = [], percent: number | null = 10) {
	return {
		cwd: root,
		ui: {
			notify: (message: string, level: string) => notes.push([message, level]),
			setStatus() {},
		},
		sessionManager: {
			getSessionId: () => "session-1",
			getSessionFile: () => PREVIOUS,
			buildContextEntries: () => [],
		},
		getContextUsage: () => ({ tokens: null, contextWindow: 1_000_000, percent }),
	};
}

/** Each handler of `event` called once with `payload` and `context`, in order; what each returned. */
async function fire(loaded: Loaded, event: string, payload: object, context: object): Promise<unknown[]> {
	const results: unknown[] = [];
	for (const handler of loaded.handlers.get(event) ?? []) {
		assert.ok(typeof handler === "function", `a handler of ${event}`);
		results.push(await handler({ type: event, ...payload }, context));
	}
	return results;
}

const settle = (loaded: Loaded, root: string) => fire(loaded, "agent_settled", { aborted: false }, session(root));

/** The answer of the hook's `handoff` tool to `note` in the session at `root`. */
async function callHandoff(loaded: Loaded, root: string, note: unknown) {
	const tool = loaded.tools.get("handoff");
	assert.ok(tool, "the hook registers the handoff tool");
	return tool.execute("call-1", { note }, undefined, undefined, session(root));
}

/** Every path below `folder`, from it, sorted; none when it does not exist. */
async function pathsBelow(folder: string): Promise<string[]> {
	return existsSync(folder) ? (await readdir(folder, { recursive: true })).sort() : [];
}

/** The SHA-256 of `text` in hex. */
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

test("the handoff tool archives the note in .limen/handoffs/ under its UTC time and writes no other file of .limen/", async (t) => {
	const root = await coordinator(t);
	const output = await callHandoff(loadHook(), root, NOTE);
	const path = join(root, ".limen", "handoffs", ARCHIVE);
	assert.deepEqual(
		[await pathsBelow(join(root, ".limen")), await readFile(path, "utf8")],
		[["handoffs", `handoffs/${ARCHIVE}`], `${NOTE}\n`],
	);
	const [answer] = output.content;
	assert.ok(
		answer?.type === "text" &&
			answer.text.includes(path) &&
			answer.text.includes("when this turn ends") &&
			answer.text.includes("one line"),
		JSON.stringify(output.content),
	);
});

test("an empty note is an error result that names the field note, and nothing is written", async (t) => {
	const root = await coordinator(t);
	await assert.rejects(callHandoff(loadHook(), root, " \n "), /\bnote\b/);
	assert.deepEqual(await pathsBelow(join(root, ".limen")), []);
});

// Decision 8: a job can write .limen/, so the writer never follows a link there out of the project.
test("BAD_DATA: a link at .limen/handoffs is refused, naming it, and nothing is written there or where it points", async (t) => {
	const root = await coordinator(t);
	const elsewhere = await mkdtemp(join(tmpdir(), "limen-handoff-elsewhere-"));
	t.after(() => rm(elsewhere, { recursive: true, force: true }));
	await mkdir(join(root, ".limen"));
	await symlink(elsewhere, join(root, ".limen", "handoffs"));
	await assert.rejects(callHandoff(loadHook(), root, NOTE), {
		code: "BAD_DATA",
		message: `${join(root, ".limen", "handoffs")}: expected a folder, got "a symbolic link"`,
	});
	assert.deepEqual(await readdir(elsewhere), []);
});

// T-16, D-180: Pi runs a command it finds and sends no prompt, so the session gains no user entry.
test("the turn's settle after the tool runs the command limen-handoff once, as a command Pi runs, and a settle before it runs none", async (t) => {
	const root = await coordinator(t);
	const loaded = loadHook();
	await settle(loaded, root);
	await callHandoff(loaded, root, NOTE);
	await settle(loaded, root);
	await settle(loaded, root);
	assert.deepEqual(loaded.sent, [["/limen-handoff", { expandPromptTemplates: true }]]);
});

/** A command context of the session at `root` whose new session `cancelled` or not; what it opened and was sent. */
function commandSession(root: string, cancelled = false) {
	const notes: Notes = [];
	const opened: { readonly parentSession?: string | undefined }[] = [];
	const messages: (readonly [PiCustomMessage, PiSendOptions | undefined])[] = [];
	const fresh = {
		sendMessage: async (message: PiCustomMessage, options?: PiSendOptions) => {
			messages.push([message, options]);
		},
	};
	const context = {
		...session(root, notes),
		waitForIdle: async () => {},
		newSession: async (options?: {
			readonly parentSession?: string;
			readonly withSession?: (context: unknown) => Promise<void>;
		}) => {
			opened.push({ parentSession: options?.parentSession });
			if (!cancelled) {
				await options?.withSession?.(fresh);
			}
			return { cancelled };
		},
	};
	return { context, notes, opened, messages };
}

/** Runs the hook's command `limen-handoff` in `context`. */
async function runCommand(loaded: Loaded, context: object): Promise<void> {
	const command = loaded.commands.get("limen-handoff");
	assert.ok(command, "the hook registers the command limen-handoff");
	await command.handler("", context);
}

// A-009: the new session reads the note only as the result of a command it runs, which checks the hash.
test("the new session's one message from the hook is a limen-handoff custom message with the archive, the command with its SHA-256 and limen status, and no note text", async (t) => {
	const root = await coordinator(t);
	const loaded = loadHook();
	await callHandoff(loaded, root, NOTE);
	await settle(loaded, root);
	const { context, opened, messages } = commandSession(root);
	await runCommand(loaded, context);
	const path = join(root, ".limen", "handoffs", ARCHIVE);
	const [[message, options] = []] = messages;
	assert.deepEqual(
		[opened, messages.length, message?.customType, message?.display, options],
		[[{ parentSession: PREVIOUS }], 1, "limen-handoff", true, { deliverAs: "followUp", triggerTurn: true }],
	);
	const content = message?.content ?? "";
	assert.deepEqual(
		[
			content.includes(PREVIOUS),
			content.includes(path),
			content.includes(`limen handoff show ${ARCHIVE} --sha256 ${sha256(`${NOTE}\n`)}`),
			content.includes("limen status"),
			content.includes("F012"),
		],
		[true, true, true, true, false],
		content,
	);
});

test("a cancelled new session keeps the archive, tells the owner, and sends nothing", async (t) => {
	const root = await coordinator(t);
	const loaded = loadHook();
	await callHandoff(loaded, root, NOTE);
	await settle(loaded, root);
	const { context, notes, messages } = commandSession(root, true);
	await runCommand(loaded, context);
	const path = join(root, ".limen", "handoffs", ARCHIVE);
	assert.deepEqual(
		[existsSync(path), messages, notes.length, notes[0]?.[0].includes(path), notes[0]?.[1]],
		[true, [], 1, true, "warning"],
	);
});

test("the command with no pending handoff tells the owner so and opens no session", async (t) => {
	const root = await coordinator(t);
	const { context, notes, opened } = commandSession(root);
	await runCommand(loadHook(), context);
	assert.deepEqual([opened, notes.length, notes[0]?.[0].includes("no handoff")], [[], 1, true]);
});

/** What the reminder handlers return for one run of the session at `root` at `percent`. */
async function run(loaded: Loaded, root: string, percent: number): Promise<unknown[]> {
	return (await fire(loaded, "before_agent_start", { prompt: "go", systemPrompt: "" }, session(root, [], percent)))
		.filter((result) => result !== undefined)
		.map((result) => (typeof result === "object" && result !== null ? Reflect.get(result, "message") : result));
}

/** The custom types of what `run` returned for each of `percents`, one list per run. */
async function reminders(loaded: Loaded, root: string, percents: readonly number[]): Promise<unknown[][]> {
	const types: unknown[][] = [];
	for (const percent of percents) {
		types.push((await run(loaded, root, percent)).map((message) => Reflect.get(Object(message), "customType")));
	}
	return types;
}

const REMINDED = ["limen-handoff-reminder"];

// A-034: the reminder came once, so a coordinator that went on past it never heard it again.
test("a run gets a limen-handoff-reminder at 30 % and at 40 %, none below 30 % and none a second time at 30 %", async (t) => {
	const root = await coordinator(t);
	assert.deepEqual(await reminders(loadHook(), root, [25, 30, 35, 40, 45]), [[], REMINDED, [], REMINDED, []]);
});

// A-034, R-179 Decision (4): `limen decide` records each owner decision when the owner gives it, so no handoff note
// carries one.
test("the reminder asks for the handoff tool at a clean point and one line to the owner, and names no owner decision", async (t) => {
	const root = await coordinator(t);
	const [message] = await run(loadHook(), root, 33);
	const content = String(Reflect.get(Object(message), "content"));
	assert.deepEqual(
		[
			content.includes("33%"),
			content.includes("handoff tool"),
			content.includes("clean point"),
			/decision/i.test(content),
			content.includes("one line"),
		],
		[true, true, true, false, true],
		content,
	);
});

// A-034, R-179 Decision (4): the model writes the note from the tool's description, so it names no owner decision either.
test("the handoff tool's description and its note's description name no owner decision", async (t) => {
	await coordinator(t);
	const tool = loadHook().tools.get("handoff");
	assert.ok(tool, "the hook registers the handoff tool");
	const described = JSON.stringify([tool.description, tool.parameters]);
	assert.deepEqual([described.includes("What is finished"), /decision/i.test(described)], [true, false], described);
});

test("a new session reminds again from the limit", async (t) => {
	const root = await coordinator(t);
	const loaded = loadHook();
	const before = await reminders(loaded, root, [30, 40]);
	await fire(loaded, "session_start", { reason: "new" }, session(root));
	assert.deepEqual([before, await reminders(loaded, root, [31])], [[REMINDED, REMINDED], [REMINDED]]);
});

// T-03: the limit is a setting, so it comes from the owner's limits.json, never from the seat's environment.
test("T-03: the limit is handoffPercent of limits.json, and COORDINATOR_HANDOFF_LIMIT_PCT is not read", async (t) => {
	const root = await coordinator(t);
	withEnvironment(t, { COORDINATOR_HANDOFF_LIMIT_PCT: "10" });
	await writeFile(join(root, PROJECT_LIMITS), '{ "handoffPercent": 50 }\n');
	await republish(root, await testCopyRoot(t));
	assert.deepEqual(await reminders(loadHook(), root, [45, 50]), [[], REMINDED]);
});

// Decision 9, T-01: a file that is there and does not read is no unset limit.
test("LIMITS_UNREADABLE: a limits file that does not read ends the reminder's handler with that error and gives no reminder", async (t) => {
	const root = await coordinator(t);
	// The factory reads the module switches of the same file, so the hook loads before the file stops reading.
	const loaded = loadHook();
	await mkdir(join(root, PROJECT_LIMITS));
	await republish(root, await testCopyRoot(t));
	await assert.rejects(run(loaded, root, 45), { code: "LIMITS_UNREADABLE" });
});

// D-180: a name Pi does not find goes on as a user message, and two extensions of one name both get a suffix.
test("the command function sends nothing and throws a refusal naming getCommands when Pi lists no command of the name", () => {
	const sent: unknown[] = [];
	const pi = {
		getCommands: () => [{ name: "limen", source: "extension" }],
		sendUserMessage: (text: string) => sent.push(text),
	};
	assert.throws(() => runOwnCommand(pi, "agent_settled", "limen-handoff"), {
		code: "BAD_DATA",
		place: "agent_settled",
		field: "pi.getCommands()",
	});
	assert.deepEqual(sent, []);
});

test("the command function sends nothing when Pi lists only suffixed commands of the name, or the name from a prompt", () => {
	const sent: unknown[] = [];
	const lists: readonly (readonly PiSlashCommand[])[] = [
		[
			{ name: "limen-handoff:1", source: "extension" },
			{ name: "limen-handoff:2", source: "extension" },
		],
		[{ name: "limen-handoff", source: "prompt" }],
	];
	for (const listed of lists) {
		const pi = { getCommands: () => [...listed], sendUserMessage: (text: string) => sent.push(text) };
		assert.throws(() => runOwnCommand(pi, "agent_settled", "limen-handoff"), { code: "BAD_DATA" });
	}
	assert.deepEqual(sent, []);
});

// Decision 9: the refusal is written where limen status reads it, and the next threshold reminds again.
test("a refusal of the command at the settle lands in .limen/refusals/, clears the pending handoff and keeps the archive", async (t) => {
	const root = await coordinator(t);
	const loaded = loadHook([{ name: "limen-handoff:1", source: "extension" }]);
	await callHandoff(loaded, root, NOTE);
	await assert.rejects(settle(loaded, root), { code: "BAD_DATA" });
	const refusals = await readdir(join(root, ".limen", "refusals"));
	const written: unknown = JSON.parse(await readFile(join(root, ".limen", "refusals", refusals[0] ?? ""), "utf8"));
	await settle(loaded, root);
	assert.deepEqual(
		[
			refusals.length,
			Reflect.get(Object(written), "event"),
			loaded.sent,
			existsSync(join(root, ".limen", "handoffs", ARCHIVE)),
		],
		[1, "agent_settled", [], true],
	);
});

// A-082: a job holds no handoff, so its factory registers nothing.
test("in a job the hook registers no handler, tool or command", (t) => {
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_GROUP_ID: "" });
	const loaded = loadHook();
	assert.deepEqual([loaded.handlers.size, loaded.tools.size, loaded.commands.size], [0, 0, 0]);
});
