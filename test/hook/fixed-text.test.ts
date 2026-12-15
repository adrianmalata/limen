// hook/fixed-text.ts: the fixed text of a job's task, which a compaction summarised away, sent again from the job
// folder's fixed.md (R-220), with the options of the one function the context message's send takes them from.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import limenFixedText from "../../hook/fixed-text.ts";
import { LimenError } from "../../src/outcome.ts";
import { hookEntry } from "../../src/runtime/hook-set.ts";
import { withEnvironment } from "../environment.ts";
import { importsOf } from "../imports.ts";
import { engineLines, viewedAlone } from "../plant.ts";

const JOB_ID = "2026-12-15-fixed-text-1a2b3c4d";
/** The fixed text of a team's first job, in short: the group contract, its place and its round (R-220 Change 2). */
const FIXED = "# Group contract\n\nThe contract.\n\nGroup: run-1 · team-1\n\nRound 1 of 2: draft. Work alone.";
/** The custom type of the hook's message (T-16): a `limen-*` custom message, never a user message. */
const FIXED_TYPE = "limen-fixed-text";
const FAKE_ENGINE = fileURLToPath(new URL("../fake-engine.mjs", import.meta.url));
const REPO = fileURLToPath(new URL("../..", import.meta.url));

/**
 * A project folder in the OS temporary folder, removed after `t`, with the folder of the job `JOB_ID`, and that job's
 * session as the hook reads it from the environment (src/config.ts).
 */
async function jobFolder(t: TestContext): Promise<{ readonly root: string; readonly job: string }> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-fixed-text-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	const job = join(root, ".limen", "jobs", JOB_ID);
	await mkdir(job, { recursive: true });
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_JOB_ID: JOB_ID, LIMEN_CONTEXT_ROOT: root });
	return { root, job };
}

/** One message the hook sent, with the options of its send. */
type Sent = {
	readonly customType: string;
	readonly content: string;
	readonly display: boolean;
	readonly options: unknown;
};

/** A fresh copy of the hook on a fake `pi`: the messages it sent, its handlers by event, and a call of the one of each. */
function loadHook() {
	const handlers = new Map<string, unknown[]>();
	const sent: Sent[] = [];
	limenFixedText({
		on: (name: string, handler: unknown) => handlers.set(name, [...(handlers.get(name) ?? []), handler]),
		sendMessage: (message, options) => sent.push({ ...message, options }),
	});
	const fire = (name: string, event: unknown, context: unknown = {}): unknown => {
		const [handler, ...more] = handlers.get(name) ?? [];
		assert.ok(typeof handler === "function", `the hook handles ${name}`);
		assert.equal(more.length, 0, `the hook handles ${name} once`);
		return handler(event, context);
	};
	return { handlers, sent, fire };
}

/** An entry of the fake engine's Pi-shaped transcript, with the fields of a custom message. */
type Entry = {
	readonly type: string;
	readonly customType?: string;
	readonly content?: unknown;
	readonly display?: unknown;
};

/**
 * Runs the fake engine on the job `JOB_ID` of `root` with the real hook entry and the task `fixed.md`'s text then
 * `script`, a blank line apart, as the job's task holds its fixed text before its own part; its exit status, its
 * stderr, and the hook's messages in the transcript after its first compaction entry.
 */
async function runFake(root: string, job: string, script: readonly string[]) {
	const task = join(job, "task.md");
	await writeFile(task, `${await readFile(join(job, "fixed.md"), "utf8")}\n\n${script.join("\n")}\n`);
	const args = ["--session-dir", join(job, "session"), "--extension", hookEntry("fixed-text"), `@${task}`];
	const ran = spawnSync(process.execPath, [FAKE_ENGINE, ...args], {
		cwd: root,
		env: {
			PATH: process.env.PATH ?? "",
			HOME: root,
			PI_CODING_AGENT_DIR: join(root, "agent"),
			LIMEN_JOB: "1",
			LIMEN_JOB_ID: JOB_ID,
			LIMEN_CONTEXT_ROOT: root,
		},
		encoding: "utf8",
		timeout: 30_000,
	});
	const entries = engineLines<Entry>(join(job, "session"), "fake.jsonl");
	const after = entries.slice(entries.findIndex((entry) => entry.type === "compaction"));
	const messages = after.flatMap((entry) =>
		entry.customType === FIXED_TYPE ? [{ content: entry.content, display: entry.display }] : [],
	);
	return { status: ran.status, stderr: ran.stderr, messages };
}

/** The entry that replaced the summarised part of a session in its compaction-aware context. */
const COMPACTION = { type: "compaction", summary: "The summary.", firstKeptEntryId: "a1", tokensBefore: 0 };
/** A compaction's payload; `willRetry` true only for an overflow whose turn Pi retries. */
const compact = (reason: string, willRetry = false) => ({
	type: "session_compact",
	compactionEntry: COMPACTION,
	fromExtension: false,
	reason,
	willRetry,
});
/** A session's context whose compaction-aware entries are `entries`, the compaction's entry and one message by default. */
const sessionContext = (entries: readonly object[] = [COMPACTION, { type: "message" }]) => ({
	sessionManager: { getSessionId: () => "session-1", buildContextEntries: () => entries },
});

// T-31: the hook's message is a custom message, which the bridge gives the model as `user` (E-1, E-11); a compaction in
// the task's run comes before its next call, so that call holds it.
test("R-220: after a compaction in a job's session the model gets the text of the job folder's fixed.md again, in a hidden limen-fixed-text message", async (t) => {
	const { root, job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const ran = await runFake(root, job, ["tool ls", "compact threshold", "tool pwd", "say done"]);
	assert.deepEqual(
		{ status: ran.status, messages: ran.messages, viewed: viewedAlone(job, FIXED) },
		{ status: 0, messages: [{ content: FIXED, display: false }], viewed: true },
		ran.stderr,
	);
});

// R-220 Decision 3: the session's account can write its job folder, so the hook sends the text the file held at the
// session's start, as the communication hook freezes context.md, and text a session wrote never reaches a model as
// Limen's own message (V-5, A-008).
test("R-220: a session that writes its job folder's fixed.md before a compaction gets the text of its start again", async (t) => {
	const { root, job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const write = `write ${join(".limen", "jobs", JOB_ID, "fixed.md")}`;
	const ran = await runFake(root, job, ["tool ls", write, "compact threshold", "tool pwd", "say done"]);
	assert.deepEqual(
		{ status: ran.status, file: await readFile(join(job, "fixed.md"), "utf8"), messages: ran.messages },
		{ status: 0, file: "fake write\n", messages: [{ content: FIXED, display: false }] },
		ran.stderr,
	);
});

// E-13, D-114 (1): after a run's agent_end Pi's default steer starts an extra turn; triggerTurn false holds it to the
// run's end, as for the context message.
test("E-13: a session_compact between agent_end and agent_settled sends the fixed text again with triggerTurn false", async (t) => {
	const { job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const hook = loadHook();
	hook.fire("agent_start", { type: "agent_start" });
	hook.fire("agent_end", { type: "agent_end", messages: [] });
	hook.fire("session_compact", compact("threshold"), sessionContext());
	assert.deepEqual(hook.sent, [
		{ customType: FIXED_TYPE, content: FIXED, display: false, options: { triggerTurn: false } },
	]);
});

// E-13: outside a run's end, the default steer lands in the next request, and while idle Pi appends it at once.
test("E-13: a session_compact after the run settled, as a manual /compact, sends the fixed text again with no options", async (t) => {
	const { job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const hook = loadHook();
	hook.fire("agent_start", { type: "agent_start" });
	hook.fire("agent_end", { type: "agent_end", messages: [] });
	hook.fire("agent_settled", { type: "agent_settled", aborted: false });
	hook.fire("session_compact", compact("manual"), sessionContext());
	assert.deepEqual(hook.sent, [{ customType: FIXED_TYPE, content: FIXED, display: false, options: undefined }]);
});

// E-13, bridge-5.0.3.md §9: Pi retries the turn an overflow ended, so the default steer joins that retried request.
test("E-13: a session_compact after agent_end that Pi retries sends the fixed text again with no options", async (t) => {
	const { job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const hook = loadHook();
	hook.fire("agent_start", { type: "agent_start" });
	hook.fire("agent_end", { type: "agent_end", messages: [] });
	hook.fire("session_compact", compact("overflow", true), sessionContext());
	assert.deepEqual(hook.sent, [{ customType: FIXED_TYPE, content: FIXED, display: false, options: undefined }]);
});

// Pi keeps the entries after the cut, so a fixed text sent after an earlier compaction can still be in the context.
test("a session_compact whose compacted context still holds the fixed text sends none", async (t) => {
	const { job } = await jobFolder(t);
	await writeFile(join(job, "fixed.md"), FIXED);
	const hook = loadHook();
	const kept = { type: "custom_message", customType: FIXED_TYPE, content: FIXED, display: false };
	hook.fire("session_compact", compact("threshold"), sessionContext([COMPACTION, kept, { type: "message" }]));
	assert.deepEqual(hook.sent, []);
});

// R-220 Change 3: only Limen's task builders write the file, for a group's member and a research run, before the
// session starts, so any other job has none then and gets nothing (Decision 3).
test("a job whose folder holds no fixed.md at its session's start gets no handler, so a compaction sends nothing", async (t) => {
	await jobFolder(t);
	assert.deepEqual([...loadHook().handlers.keys()], []);
});

// T-01: a file that is there but does not read is no absence, so the hook's load fails, which Pi reports before the
// session's first run (R-220 Decision 3: the hook reads the file at the start).
test("FIXED_TEXT_UNREADABLE: a fixed.md that is a folder at the session's start fails the hook's load, naming the file", async (t) => {
	const { job } = await jobFolder(t);
	await mkdir(join(job, "fixed.md"));
	assert.throws(
		() => loadHook(),
		(error) =>
			error instanceof LimenError &&
			error.code === "FIXED_TEXT_UNREADABLE" &&
			error.message.includes(join(job, "fixed.md")),
	);
});

// The coordinator's session has no job folder, so no fixed text; it never loads the hook (src/runtime/hook-set.ts).
test("outside a job the hook registers no handler", (t) => {
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_JOB_ID: "", LIMEN_CONTEXT_ROOT: "" });
	assert.deepEqual([...loadHook().handlers.keys()], []);
});

// T-25 (2): the options of a send after a compaction are chosen once, so the fixed text and the context message cannot
// come back with different options.
test("T-25: the fixed-text and the communication hook both send again after a compaction through compactionResend of src/runtime/compaction.ts", async () => {
	const callers = await Promise.all(
		["hook/fixed-text.ts", "hook/communication.ts"].map(async (path) => {
			const imports = importsOf(path, await readFile(join(REPO, path), "utf8"));
			return imports.some(
				(one) => one.module === "../src/runtime/compaction.ts" && one.names.includes("compactionResend"),
			);
		}),
	);
	assert.deepEqual(callers, [true, true]);
});
