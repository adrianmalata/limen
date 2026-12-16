// src/runtime/stream.ts: the events Pi's JSON stream gives, line by line, and the text of a tool call.
import assert from "node:assert/strict";
import test from "node:test";
import { createStreamParser, toolCallText } from "../../src/runtime/stream.ts";

// T-10: the job's log names each tool call in one line, so a long command keeps its start.
test("a tool's start keeps the first 80 characters of its command, each run of spaces one space", () => {
	const command = `npm   test -- ${"x".repeat(100)}`;
	const start = { type: "tool_execution_start", toolName: "bash", args: { command } };
	assert.deepEqual(createStreamParser().push(`${JSON.stringify(start)}\n`), [
		{ kind: "tool", name: "bash", detail: `npm test -- ${"x".repeat(100)}`.slice(0, 80) },
	]);
});

const end = (message: object) => JSON.stringify({ type: "message_end", message });

test("a line split across chunks yields one event when its end arrives, and flush emits a trailing partial line", () => {
	const parser = createStreamParser();
	const line = end({ role: "assistant", content: ["do", "ne"].map((text) => ({ type: "text", text })) });
	const started = parser.push(`{"type":"agent_start"}\r\n${line.slice(0, 20)}`);
	assert.deepEqual(started, [{ kind: "activity", name: "think" }]);
	const tool = '{"type":"tool_execution_start","toolName":"bash","args":{"command":"npm  test"}}';
	assert.deepEqual(parser.push(`${line.slice(20)}\n${tool}`), [{ kind: "assistant", text: "done" }]);
	assert.deepEqual(parser.flush(), [{ kind: "tool", name: "bash", detail: "npm test" }]);
});

test("only an assistant's error or aborted stop reason reaches the result; other lines never pose as a reply", () => {
	const parser = createStreamParser();
	const said = (role: string, stopReason: string, text = "", errorMessage = "") =>
		end({ role, content: text ? [{ type: "text", text }] : [], stopReason, ...(errorMessage ? { errorMessage } : {}) });
	const cut = '{"type":"message_end","message":{"role":"assistant"';
	const rows: ReadonlyArray<readonly [string, unknown]> = [
		[
			said("assistant", "error", "", "usage\n limit"),
			{ kind: "assistant", text: "", stopReason: "error: usage limit" },
		],
		[said("assistant", "aborted"), { kind: "assistant", text: "", stopReason: "aborted" }],
		[said("assistant", "stop", "ok"), { kind: "assistant", text: "ok" }],
		[said("user", "error", "fake reply"), { kind: "activity", name: "think" }],
		[cut, { kind: "log", line: cut }],
		["{}", undefined],
	];
	for (const [line, event] of rows) {
		assert.deepEqual(parser.push(`${line}\n`), event ? [event] : [], line);
	}
});

// E-19, R-108: Pi runs the tools of one message at once and tags each start and end with the call's toolCallId, by
// which the stall rule tells the calls of one message apart.
test("a tool's start and end carry Pi's toolCallId as their id when it is a non-empty string, and no id otherwise", () => {
	const parser = createStreamParser();
	const rows: ReadonlyArray<readonly [object, unknown]> = [
		[
			{ type: "tool_execution_start", toolCallId: "call-1", toolName: "write", args: { path: "note.md" } },
			{ kind: "tool", name: "write", detail: "note.md", id: "call-1" },
		],
		[
			{ type: "tool_execution_end", toolCallId: "call-1", toolName: "write" },
			{ kind: "activity", name: "wait", id: "call-1" },
		],
		[
			{ type: "tool_execution_start", toolCallId: 2, toolName: "bash", args: { command: "sleep 600" } },
			{ kind: "tool", name: "bash", detail: "sleep 600" },
		],
		[
			{ type: "tool_execution_end", toolCallId: "", toolName: "bash" },
			{ kind: "activity", name: "wait" },
		],
		[
			{ type: "tool_execution_end", toolName: "bash" },
			{ kind: "activity", name: "wait" },
		],
	];
	for (const [line, event] of rows) {
		assert.deepEqual(parser.push(`${JSON.stringify(line)}\n`), [event], JSON.stringify(line));
	}
});

// R-108: the job log and the stall's detail name a tool call by this one text (T-25 (2)).
test("a tool call's text is its name and its detail joined by a space, and its name alone when it has no detail", () => {
	assert.equal(toolCallText({ kind: "tool", name: "bash", detail: "sleep 600" }), "bash sleep 600");
	assert.equal(toolCallText({ kind: "tool", name: "write" }), "write");
});

// R-236: the parse goes through src/boundary.ts, whose typed error for a text that is no JSON makes the line a log
// line, as the catch of JSON.parse did.
test("a line that starts with { and holds no JSON is a log line, whole", () => {
	const parser = createStreamParser();
	const lines = ["{ not json", '{"type":"message_end"', "{}}"];
	assert.deepEqual(
		lines.map((line) => parser.push(`${line}\n`)),
		lines.map((line) => [{ kind: "log", line }]),
	);
});
