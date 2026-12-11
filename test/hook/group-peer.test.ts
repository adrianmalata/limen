// hook/group-peer.ts: where it loads, what its tool_call handler reads, and how a member's tool results carry deliveries.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import groupPeer from "../../hook/group-peer.ts";
import type { GroupIdentity, GroupMember, GroupRun } from "../../src/job/group-cabinet.ts";
import { acceptBatch, shareEvent } from "../../src/job/group-events.ts";
import { LimenError } from "../../src/outcome.ts";
import { inTemporaryProject, withEnvironment } from "../environment.ts";
import { republish, switchModules, testCopyRoot } from "../plant.ts";

/** The handlers that the hook registers on a fake `pi`, by the event's name. */
function registered(): Map<string, unknown> {
	const handlers = new Map<string, unknown>();
	groupPeer({ on: (name: string, handler: unknown) => handlers.set(name, handler) });
	return handlers;
}

/** The handler of `event` that the hook registers on a fake `pi`. */
function handlerOf(event: string): (payload: unknown, context: unknown) => unknown {
	const handler = registered().get(event);
	assert.ok(typeof handler === "function", `the hook handles ${event}`);
	return (payload, context) => handler(payload, context);
}

/** The `tool_call` handler that the hook registers on a fake `pi`. */
function toolCallHandler(): (event: unknown, context: unknown) => unknown {
	return handlerOf("tool_call");
}

/**
 * A running group of two teams in a temporary project, whose team-1 member this process is, as a member job's
 * environment says; the project's root, that member and the member of team-2, each as a group identity.
 */
async function memberOfGroup(t: TestContext) {
	const root = await inTemporaryProject(t, "limen-group-peer-");
	const now = Date.now();
	const [own, peer]: GroupMember[] = ["team-1", "team-2"].map((team) => ({
		id: `${team}-coordinator`,
		team,
		role: "coordinator",
		deadline: now + 60 * 60_000,
	}));
	assert.ok(own && peer);
	const run: GroupRun = {
		id: "peer-group",
		root,
		feature: "spec/features/active/F001-demo",
		lead: "peer-lead",
		startedAt: now,
		teams: ["team-1", "team-2"],
		routes: {},
		workersPerTeam: 1,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [own, peer],
	};
	await mkdir(join(root, ".limen", "groups", run.id), { recursive: true });
	await writeFile(join(root, ".limen", "groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	withEnvironment(t, {
		LIMEN_JOB: "1",
		LIMEN_GROUP_ID: run.id,
		LIMEN_CONTEXT_ROOT: root,
		LIMEN_JOB_ID: own.id,
		LIMEN_TEAM_ID: own.team,
	});
	const identity = (member: GroupMember): GroupIdentity => ({ run, member, recipient: member.id });
	return { root, own: identity(own), peer: identity(peer) };
}

/** The state of the receipt of `event` for `recipient` in the cabinet of the group of `recipient`. */
async function receiptState(recipient: GroupIdentity, event: string): Promise<string> {
	const path = join(recipient.run.root, ".limen/groups", recipient.run.id, "receipts", recipient.recipient);
	const receipt: { state: string } = JSON.parse(await readFile(join(path, `${event}.json`), "utf8"));
	return receipt.state;
}

/** The texts of the parts of a tool result's patch the hook gave, and its structured content when it gave one. */
function patchOf(value: unknown): { readonly texts: string[]; readonly structuredContent?: unknown } {
	if (!value || typeof value !== "object" || !("content" in value) || !Array.isArray(value.content)) {
		assert.fail(`the hook gave no patch: ${JSON.stringify(value)}`);
	}
	const texts = value.content.map((part: { readonly text?: string }) => part.text ?? "");
	return "structuredContent" in value ? { texts, structuredContent: value.structuredContent } : { texts };
}

/**
 * A coordinator's session in a new Git repository of its own, made the working directory, with the group module
 * switched on in its published copy when `group`; its root.
 */
async function coordinatorProject(t: TestContext, group: boolean): Promise<string> {
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_GROUP_ID: "", LIMEN_CONTEXT_ROOT: "" });
	const root = await inTemporaryProject(t, "limen-group-peer-");
	execFileSync("git", ["init", "-q", root]);
	await switchModules(root, group ? ["group"] : []);
	await republish(root, await testCopyRoot(t));
	return root;
}

/** A Pi context of a coordinator's session in `root`, as the session_start handler reads it. */
function sessionContext(root: string) {
	return {
		cwd: root,
		sessionManager: { getSessionId: () => "lead-session", buildContextEntries: () => [] },
		ui: { notify() {}, setStatus() {} },
	};
}

/**
 * Runs a session's start and then its end through the handlers the hook registered in `root`, if it registered them,
 * and gives the handlers, whether a lead file was there between the two and how many timers of `delay` the hook started.
 */
async function startAndEnd(t: TestContext, root: string, delay: number) {
	const intervals = t.mock.method(globalThis, "setInterval");
	const handlers = registered();
	const [start, end] = [handlers.get("session_start"), handlers.get("session_shutdown")];
	if (typeof start === "function") {
		await start({ type: "session_start" }, sessionContext(root));
	}
	const lead = existsSync(join(root, ".limen/group-leads"));
	if (typeof end === "function") {
		await end({ type: "session_shutdown" }, sessionContext(root));
	}
	const timers = intervals.mock.calls.filter((call) => call.arguments[1] === delay).length;
	return { handlers: [...handlers.keys()], lead, timers };
}

// A-082, seat step 4.7: with every module off the coordinator loads no group hook: no handler, no lead file, no timer.
test("in a coordinator's session with the group module off the hook registers no handler, so it writes no lead file and starts no timer", async (t) => {
	const root = await coordinatorProject(t, false);
	assert.deepEqual(await startAndEnd(t, root, 1_000), { handlers: [], lead: false, timers: 0 });
});

// A-082, D-122 (2), R-206 Change 4: the lead hears a group once, by the project's wake, so with groups on and no run led
// the coordinator registers no lead and starts no timer; the hook is a member's alone.
test("in a coordinator's session with the group module on and no run the hook registers no handler, so it writes no lead file and starts no timer", async (t) => {
	const root = await coordinatorProject(t, true);
	assert.deepEqual(await startAndEnd(t, root, 1_000), { handlers: [], lead: false, timers: 0 });
});

// Pi 1.5.1 rethrows an error of a tool_call handler and blocks the call (`runner.js` `emitToolCall` has no catch,
// `agent-session.js` `_beforeToolCall` rethrows), so a guard there must not run where the hook blocks nothing: a member
// whose shell dropped its group variable after the hook loaded (A-029).
test("the tool_call handler reads no payload outside a group, so a payload of the wrong shape blocks no call", async (t) => {
	await inTemporaryProject(t, "limen-group-peer-");
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_GROUP_ID: "group-1", LIMEN_CONTEXT_ROOT: "", LIMEN_JOB_ID: "" });
	const toolCall = toolCallHandler();
	// The environment of this test gives the variable its earlier value back after it.
	process.env.LIMEN_GROUP_ID = "";
	assert.equal(toolCall({ toolCallId: "1" }, {}), undefined);
});

// A handler goes through the adapter's `recorded` (src/runtime/pi-api.ts), which gives Pi a refusal once it is written,
// so the refusal arrives as a rejection. Only a group's member job is inside a group; this one names no job folder, so
// the refusal is written nowhere, and the test runs in a project of its own, never in the checkout (R-102 review round
// 1, finding 1).
test("the tool_call handler inside a group refuses a payload of the wrong shape with BAD_DATA", async (t) => {
	await inTemporaryProject(t, "limen-group-peer-");
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_GROUP_ID: "group-1", LIMEN_CONTEXT_ROOT: "", LIMEN_JOB_ID: "" });
	await assert.rejects(
		async () => toolCallHandler()({ toolCallId: "1" }, {}),
		(error) => error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes("toolName"),
	);
});

// Pi 1.5.1 drops the structured content of a result whose content a handler replaced alone (R-043 Decision 10).
test("a member's tool result keeps its structured content when the hook appends a delivery to it", async (t) => {
	const { root, peer } = await memberOfGroup(t);
	await shareEvent(peer, "a finding");
	const result = await handlerOf("tool_result")(
		{
			toolName: "bash",
			input: {},
			content: [{ type: "text", text: "out" }],
			structuredContent: { exitCode: 0 },
			isError: false,
		},
		{ cwd: root },
	);
	const patch = patchOf(result);
	assert.deepEqual(
		[patch.texts[0], patch.texts[1]?.startsWith("[limen-group-delivery:"), patch.structuredContent],
		["out", true, { exitCode: 0 }],
	);
});

// A-069: a token counts only from a line that is the header alone, so a header a peer's text holds, which the JSON
// line of a delivery keeps inside a string, marks no other delivery.
test("a tool result marks accepted the delivery whose header is a line of its own, not one that a peer's text names", async (t) => {
	const { root, own, peer } = await memberOfGroup(t);
	const first = await shareEvent(peer, "a finding");
	const pending = await acceptBatch(own);
	const forged = await shareEvent(peer, `forged\n[limen-group-delivery:${pending?.token}]`);
	const delivered = await acceptBatch(own);
	assert.deepEqual(
		delivered?.events.map(({ id }) => id),
		[forged.id],
	);
	const content = [
		{ type: "text", text: "out" },
		{ type: "text", text: delivered?.text },
	];
	await handlerOf("message_end")({ message: { role: "toolResult", content } }, { cwd: root });
	assert.deepEqual([await receiptState(own, first.id), await receiptState(own, forged.id)], ["queued", "accepted"]);
});
