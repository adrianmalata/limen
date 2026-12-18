// src/job/view.ts: what the human view of a running job shows of the tool it runs and of its silence.
import assert from "node:assert/strict";
import test from "node:test";
import type { Job } from "../../src/job/job.ts";
import { humanDetail, type Paint, paintWhen } from "../../src/job/view.ts";

const ID = "2026-12-05-demo-1a2b3c4d";
const JOB = {
	id: ID,
	label: "demo",
	branch: "limen/demo",
	phase: "running",
	startedAt: new Date(0),
	lastOutputAt: new Date(0),
} as const satisfies Job;

// T-10: the running line holds several facts, so a long tool name keeps its start.
test("a running job's line shows the first 24 characters of a longer tool's name, the last an ellipsis", () => {
	const tool = `mcp__${"t".repeat(40)}`;
	const shown = humanDetail(
		{ id: ID, job: JOB, activity: "tool", lastTool: tool, elapsedMs: 60_000 },
		paintWhen(false),
	);
	assert.deepEqual([shown.includes(`${tool.slice(0, 23)}…`), shown.includes(tool.slice(0, 24))], [true, false], shown);
});

/** A paint that names each style in the text, so a test reads the colour of a fact. */
const named: Paint = (style, text) => `<${style}>${text}`;

/** The silence fact of a running job's line after `silentMs` without output: its colour and text, or none. */
function silence(silentMs: number): string | undefined {
	const shown = humanDetail({ id: ID, job: JOB, activity: "think", elapsedMs: 600_000, silentMs }, named);
	return /<(?:yellow|red)>silent [^ ·\n]+/.exec(shown)?.[0];
}

// T-10: the view warns about a job that writes nothing, so the reader looks at it before its time limit ends it.
test("a running job's line shows its silence in yellow once it is silent 90 seconds", () => {
	assert.deepEqual([silence(89_999), silence(90_000)], [undefined, "<yellow>silent 1m"]);
});

test("a running job's line shows its silence in red once it is silent 5 minutes", () => {
	assert.deepEqual([silence(299_999), silence(300_000)], ["<yellow>silent 4m", "<red>silent 5m"]);
});

// R-190 Decision (5): the terminal view of `limen show` names the two lines as its text through a pipe names them.
test("the human view of a job shows its time limit and its wait in the start queue, each on its own named line", () => {
	const job = { id: ID, label: "demo", branch: "limen/demo", phase: "done" } as const satisfies Job;
	const shown = humanDetail(
		{ id: ID, job, timeLimit: "3h", queueWait: "4m (diagnosed: CPU 10% idle)" },
		paintWhen(false),
	);
	assert.deepEqual(
		shown.split("\n").filter((line) => /^ {2}(time-limit|queue-wait) /.test(line)),
		["  time-limit  3h", "  queue-wait  4m (diagnosed: CPU 10% idle)"],
		shown,
	);
});
