// seat/bridge-contract.ts: a Claude Code session file against the view of the Pi session's first call, on synthetic
// files this test writes (no recorded session, T-31).
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { runBridgeContract } from "../../seat/bridge-contract.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import type { Outcome } from "../../src/outcome.ts";
import { readOutcome } from "../final-line.ts";

const TASK = "Do the task.";
const CUE = "<limen-turn-cue>\ncue\n</limen-turn-cue>";
/** The prompt the bridge sends for the Pi session below: the task, then the cue, as one prompt (E-14). */
const PROMPT = `${TASK}\n\n${CUE}`;

/** One entry of a Pi 1.11.0 session file (`session-manager.d.ts`). */
function piEntry(type: string, fields: Record<string, unknown>): string {
	return JSON.stringify({
		type,
		id: type.slice(0, 8),
		parentId: null,
		timestamp: "2026-11-26T10:00:00.000Z",
		...fields,
	});
}

/** The header of a Pi 1.11.0 session file. */
const PI_HEADER = JSON.stringify({
	type: "session",
	version: 3,
	id: "s1",
	timestamp: "2026-11-26T10:00:00.000Z",
	cwd: "/work",
});
/** The cue as the custom message a `before_agent_start` handler returns, which ends the run's prompt. */
const PI_CUE = piEntry("custom_message", { customType: "limen-turn-cue", content: CUE, display: false });
/** The model's reply, which ends the first call. */
const PI_REPLY = piEntry("message", {
	message: { role: "assistant", content: [{ type: "text", text: "ok" }], provider: "p", model: "m", timestamp: 2 },
});

/** A Pi user message whose content is `content`. */
const piUser = (content: readonly unknown[]) =>
	piEntry("message", { message: { role: "user", content, timestamp: 1 } });

/** A new job's Pi session: its header, the task, the cue as a custom message, and the reply. */
const PI_SESSION = [PI_HEADER, piUser([{ type: "text", text: TASK }]), PI_CUE, PI_REPLY];

/** A record of a Claude Code session file: the SDK writes a string prompt as one text block (D-119). */
function codeRecord(type: string, content?: unknown): string {
	const message = content === undefined ? {} : { message: { role: type, content } };
	return JSON.stringify({ type, uuid: `u-${type}`, sessionId: "c1", ...message });
}

/**
 * Writes the two files, the Claude Code lines `code` and the Pi lines `session`, into a folder of the OS temporary
 * folder and runs the contract on them.
 */
async function contract(t: TestContext, code: readonly string[], session: readonly string[] = PI_SESSION) {
	const dir = await mkdtemp(join(tmpdir(), "limen-bridge-contract-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [pi, claude] = [join(dir, "pi.jsonl"), join(dir, "claude.jsonl")];
	await writeFile(pi, `${session.join("\n")}\n`);
	await writeFile(claude, `${code.join("\n")}\n`);
	return { ...(await runBridgeContract({ args: [pi, claude] })), pi, claude };
}

/** The first line of the contract's stderr: its failure, which its step ends, before the final line. */
const failure = (run: { readonly stderr: string }) => run.stderr.split("\n")[0];

/**
 * The final line of the contract's run `run` (T-02), read as every caller of Limen reads it, which checks its class
 * against the exit code; a failure without one fails the test.
 */
const ended = (run: SeatOutcome): Outcome => readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr });

/** The contract's one line on a pass, with the two paths as placeholders. */
const passed = (run: { readonly stdout: string; readonly claude: string }) =>
	run.stdout.replace(run.claude, "<claude>").replace(/\S+pi\.jsonl/, "<pi>");

test("a Claude Code session whose first user record is the view's prompt passes with one line naming the bytes", async (t) => {
	const run = await contract(t, [
		codeRecord("user", [{ type: "text", text: PROMPT }]),
		codeRecord("assistant", [{ type: "text", text: "ok" }]),
	]);
	assert.deepEqual(
		[run.code, run.stderr, passed(run)],
		[
			0,
			"",
			`bridge contract: the first user record of <claude> equals the view of <pi>, ${Buffer.byteLength(PROMPT)} bytes compared; skipped no record\n`,
		],
	);
});

test("a record of a type the contract does not read is skipped and named by its count", async (t) => {
	const run = await contract(t, [
		codeRecord("summary"),
		codeRecord("user", PROMPT),
		codeRecord("file-history-snapshot"),
		codeRecord("summary"),
	]);
	assert.deepEqual(
		[run.code, passed(run).split("; ")[1]],
		[0, "skipped 3 records: 2 summary, 1 file-history-snapshot\n"],
	);
});

test("BRIDGE_MISMATCH: a first user record with text the view lacks fails with exit 1 at the first byte that differs", async (t) => {
	const run = await contract(t, [codeRecord("user", `${TASK}\n\nextra\n\n${CUE}`)]);
	assert.deepEqual(
		[run.code, ended(run), /at byte (\d+):/.exec(run.stderr)?.[1]],
		[1, { class: "refused", code: "BRIDGE_MISMATCH", next: null }, String(Buffer.byteLength(`${TASK}\n\n`))],
	);
});

// T-10: the mismatch names the byte; an excerpt of each side from there shows the difference, not the whole prompt.
test("a mismatch shows the first 60 bytes of the record from the byte that differs", async (t) => {
	const extra = "x".repeat(100);
	const run = await contract(t, [codeRecord("user", `${TASK}\n\n${extra}\n\n${CUE}`)]);
	const record = /: record ("(?:\\.|[^"\\])*"), view /.exec(failure(run) ?? "")?.[1] ?? "";
	assert.deepEqual([run.code, JSON.parse(record)], [1, extra.slice(0, 60)]);
});

test("a first user record that lacks text the view holds fails with exit 1 where it ends", async (t) => {
	const run = await contract(t, [codeRecord("user", [{ type: "text", text: TASK }])]);
	assert.deepEqual([run.code, /at byte (\d+):/.exec(run.stderr)?.[1]], [1, String(Buffer.byteLength(TASK))]);
});

test("BAD_DATA: a line of the Claude Code file that is not JSON ends the contract with exit 4, naming the code and the line", async (t) => {
	const run = await contract(t, [codeRecord("user", PROMPT), "{ not json"]);
	assert.deepEqual(
		[run.code, ended(run).code, failure(run)?.startsWith(`bridge contract: ${run.claude}:2: expected JSON`)],
		[4, "BAD_DATA", true],
		run.stderr,
	);
});

test("BAD_DATA: a line of the Pi session file that is not JSON ends the contract with exit 4, naming the code and the line", async (t) => {
	const run = await contract(t, [codeRecord("user", PROMPT)], [...PI_SESSION, "{ not json"]);
	assert.deepEqual(
		[run.code, ended(run).code, failure(run)?.startsWith(`bridge contract: ${run.pi}:5: expected JSON`)],
		[4, "BAD_DATA", true],
		run.stderr,
	);
});

test("BAD_DATA: a Claude Code user record whose content is neither a string nor a list ends the contract with exit 4, naming the field", async (t) => {
	const run = await contract(t, [codeRecord("user", { text: PROMPT })]);
	assert.deepEqual(
		[
			run.code,
			ended(run).code,
			failure(run)?.startsWith(`bridge contract: ${run.claude}:1: message.content: expected`),
		],
		[4, "BAD_DATA", true],
		run.stderr,
	);
});

// R-038 Open point 5: the view declares no prompt run with an image, so the contract ends on its environment failure;
// the file is whole, so the next step is the finding of D-119, not a check of the file (R-116 Decision 4).
test("BRIDGE_UNMAPPED: a Pi first call whose user message holds an image ends the contract with exit 4, naming the code and the finding to record", async (t) => {
	const image = { type: "image", data: "aGk=", mimeType: "image/png" };
	const session = [PI_HEADER, piUser([{ type: "text", text: TASK }, image]), PI_CUE, PI_REPLY];
	const run = await contract(t, [codeRecord("user", PROMPT)], session);
	const again = `node seat/bridge-contract.ts ${run.pi} ${run.claude}`;
	assert.deepEqual(
		[
			run.code,
			ended(run).code,
			failure(run)?.startsWith("bridge contract: the bridge view: a prompt run with an image"),
			failure(run)?.endsWith(
				`; record the call the view does not declare as a finding (plan.md D-119), then run ${again}`,
			),
		],
		[4, "BRIDGE_UNMAPPED", true, true],
		run.stderr,
	);
});

const CONTEXT = "<limen-context>\nthe coordinator's context\n</limen-context>";
/**
 * A new coordinator session's first turn as step 4.1 met it (D-148): the context message, sent before the run, Pi's
 * empty `system` entry, the owner's prompt, the cue, and the reply.
 */
const COORDINATOR_SESSION = [
	PI_HEADER,
	piEntry("custom_message", { customType: "limen-context", content: CONTEXT, display: false }),
	piEntry("message", { message: { role: "system", content: "", timestamp: 1 } }),
	piUser([{ type: "text", text: TASK }]),
	PI_CUE,
	PI_REPLY,
];

// E-23: Pi's `system` entry ends the bridge's trailing run, so the context message is a history record of its own.
test("a new coordinator session passes when its first user record is the context message alone", async (t) => {
	const run = await contract(
		t,
		[
			codeRecord("user", CONTEXT),
			codeRecord("assistant", [{ type: "text", text: "No response requested." }]),
			codeRecord("user", PROMPT),
		],
		COORDINATOR_SESSION,
	);
	assert.deepEqual(
		[run.code, run.stderr, passed(run).includes(`, ${Buffer.byteLength(CONTEXT)} bytes compared;`)],
		[0, "", true],
	);
});

test("a new coordinator session fails with exit 1 when its first user record joins the context message and the prompt", async (t) => {
	const run = await contract(t, [codeRecord("user", `${CONTEXT}\n\n${PROMPT}`)], COORDINATOR_SESSION);
	assert.deepEqual([run.code, /at byte (\d+):/.exec(run.stderr)?.[1]], [1, String(Buffer.byteLength(CONTEXT))]);
});
