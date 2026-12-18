// src/runtime/hook-set.ts: the hooks of each kind of session, by its role, a job's group and a research run (A-082,
// G1.10, R-210, R-220), the one root whose switches a coordinator's context message reads, and the start mark of each hook.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import limenCommunication from "../../hook/communication.ts";
import groupPeer from "../../hook/group-peer.ts";
import { hookSet } from "../../src/runtime/hook-set.ts";
import { withEnvironment } from "../environment.ts";
import { importsOf } from "../imports.ts";
import { republish, switchModules } from "../test-project.ts";

// A-082, R-206 Change 4: a coordinator hears a group once, by the project's wake of its wake hook, so it never loads the
// group hook, and steering, which only acts in a job, never either. A-047: the status line loads only in a coordinator;
// R-052: so does the handoff, after the status line.
test("a coordinator's session gets wake, communication, statusline and handoff, and never group-peer", () => {
	assert.deepEqual(hookSet({ session: "coordinator" }), ["wake", "communication", "statusline", "handoff"]);
});

// A group member keeps its hooks whatever the switch says once its group runs (R-044 → Out of scope). R-220: a member's
// task holds its packet, which a compaction summarises away, so it loads the hook that sends it again, after the
// communication hook, whose context message comes back first.
test("a job gets finish, steering, communication and rate-limit, and group-peer and fixed-text only as a group's member", () => {
	assert.deepEqual(
		[hookSet({ session: "job", member: false }), hookSet({ session: "job", member: true })],
		[
			["finish", "steering", "communication", "rate-limit"],
			["finish", "steering", "communication", "rate-limit", "group-peer", "fixed-text"],
		],
	);
});

// R-210 B9 (b): a research run works in a job-shaped folder of its own, in no project, so it loads only its deadline
// steer, the limit's reset time and, since its task holds its role's text and no context message does, the hook that
// sends that text again after a compaction (D-267 (3), (4)); no context message, group or coordinator hook. A-114,
// D-262 (2): no `finish` either, since the runner never reads its handoff, so the run's final message is the one way to
// give its report. Steering asks for its set (`ownHooks`), which in a run is a job's, so it is in a job's set too;
// fixed-text asks for none, since what it sends is its job folder's file.
test("a research run gets steering, rate-limit and fixed-text, each but fixed-text in a job's set too, and nothing else", () => {
	const research = hookSet({ session: "research" });
	assert.deepEqual(research, ["steering", "rate-limit", "fixed-text"]);
	assert.deepEqual(
		research.filter((hook) => !hookSet({ session: "job", member: false }).includes(hook)),
		["fixed-text"],
	);
});

/**
 * A coordinator's session whose working directory is a folder below the top of a Git repository, with the group module
 * on in that folder's limits file and in none of the repository's top; the folder, removed after `t`.
 */
async function sessionBelowTop(t: TestContext): Promise<string> {
	const top = await realpath(await mkdtemp(join(tmpdir(), "limen-hook-root-")));
	const earlier = process.cwd();
	t.after(async () => {
		process.chdir(earlier);
		await rm(top, { recursive: true, force: true });
	});
	execFileSync("git", ["init", "-q", top]);
	const folder = join(top, "session");
	await mkdir(folder);
	await switchModules(folder, ["group"]);
	// The communication hook writes the seat's price file at a session's start (R-129), so the seat is the test's own,
	// and its context message reads the project's files from the folder's published copy (R-133).
	const copies = join(top, "published");
	withEnvironment(t, {
		LIMEN_JOB: "",
		LIMEN_GROUP_ID: "",
		LIMEN_CONTEXT_ROOT: "",
		LIMEN_HOME: top,
		LIMEN_COPY_ROOT: copies,
	});
	await republish(folder, copies);
	process.chdir(folder);
	return folder;
}

// A-082, D-122 (2), R-206 Change 4: with groups on and no run led, the coordinator registers no lead and starts no timer;
// the context message still reads the group switch from the session's folder (R-044 Decision 19 F3).
test("a coordinator whose working directory holds the group module on loads no group-peer and gets the Group module text from that folder", async (t) => {
	const folder = await sessionBelowTop(t);
	const handlers: string[] = [];
	groupPeer({ on: (name: string) => handlers.push(name) });
	const sent: string[] = [];
	const communication = new Map<string, unknown>();
	limenCommunication({
		on: (name: string, handler: unknown) => communication.set(name, handler),
		sendMessage: (message) => sent.push(message.content),
		appendEntry() {},
		registerEntryRenderer() {},
	});
	const start = communication.get("session_start");
	assert.ok(typeof start === "function");
	start(
		{ type: "session_start", reason: "startup" },
		{
			cwd: folder,
			sessionManager: { getSessionId: () => "session-1", buildContextEntries: () => [] },
			modelRegistry: { getAll: () => [] },
		},
	);
	assert.deepEqual(
		[handlers, sent.length, sent[0]?.includes("\n## Group module (limen/templates/modules/group/")],
		[[], 1, true],
	);
});

/** Every hook a session loads: a coordinator's and a group member's hold all the others. */
const EVERY_HOOK = [...new Set([...hookSet({ session: "coordinator" }), ...hookSet({ session: "job", member: true })])];
/** The module whose `markHookStart` a hook's first statement calls, as a hook file imports it. */
const START_TIMES = "../src/runtime/start-times.ts";

/**
 * The first statement of the default export of the hook file `path`, whose code is `text`: `markHookStart("<name>")`
 * when it calls the `markHookStart` it imports from src/runtime/start-times.ts with one string, else the statement's
 * code, or "none" when the default export is no function with a statement.
 */
function firstStatement(path: string, text: string): string {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const exported = source.statements.find(
		(statement): statement is ts.FunctionDeclaration =>
			ts.isFunctionDeclaration(statement) &&
			(statement.modifiers ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword),
	);
	const [first] = exported?.body?.statements ?? [];
	if (first === undefined) {
		return "none";
	}
	const call = ts.isExpressionStatement(first) ? first.expression : undefined;
	const imported = importsOf(path, text).some(
		({ module, names, typeOnly }) => module === START_TIMES && names.includes("markHookStart") && !typeOnly,
	);
	if (
		imported &&
		call !== undefined &&
		ts.isCallExpression(call) &&
		ts.isIdentifier(call.expression) &&
		call.expression.text === "markHookStart" &&
		call.arguments.length === 1 &&
		call.arguments[0] !== undefined &&
		ts.isStringLiteral(call.arguments[0])
	) {
		return `markHookStart(${JSON.stringify(call.arguments[0].text)})`;
	}
	return first.getText(source);
}

// A-107 (R-176): seat step 5.10 names each step of a start by the hook whose factory began it. A mark later in the
// factory would count that hook's own work as the next hook's load, and a hook without one would merge two steps.
test("A-107: every hook of a coordinator's and a job's session, group-peer included, first marks its start with its own name", async () => {
	const firsts = await Promise.all(
		EVERY_HOOK.map(async (hook) => {
			const path = fileURLToPath(new URL(`../../hook/${hook}.ts`, import.meta.url));
			return [hook, firstStatement(path, await readFile(path, "utf8"))] as const;
		}),
	);
	assert.deepEqual(
		Object.fromEntries(firsts),
		Object.fromEntries(EVERY_HOOK.map((hook) => [hook, `markHookStart(${JSON.stringify(hook)})`])),
	);
});
