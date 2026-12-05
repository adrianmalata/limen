// src/runtime/stream.ts: what a tool's start in Pi's stream keeps of the call's command for the job's log.
import assert from "node:assert/strict";
import test from "node:test";
import { createStreamParser } from "../../src/runtime/stream.ts";

// T-10: the job's log names each tool call in one line, so a long command keeps its start.
test("a tool's start keeps the first 80 characters of its command, each run of spaces one space", () => {
	const command = `npm   test -- ${"x".repeat(100)}`;
	const start = { type: "tool_execution_start", toolName: "bash", args: { command } };
	assert.deepEqual(createStreamParser().push(`${JSON.stringify(start)}\n`), [
		{ kind: "tool", name: "bash", detail: `npm test -- ${"x".repeat(100)}`.slice(0, 80) },
	]);
});
