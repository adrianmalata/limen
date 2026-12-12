// src/job/synthesis.ts: the one reader of a synthesis result, a group's or a judge's (T-35 (3)), one test per rule of
// its form and of each reason it gives no synthesis for (R-199 Change 2, R-217).
import assert from "node:assert/strict";
import test from "node:test";
import { parseSynthesis, type Synthesis } from "../../src/job/synthesis.ts";

/** The result whose lines are `lines`, as a judge's or a group's final message ends with a newline. */
function parsed(lines: readonly string[]): Synthesis {
	return parseSynthesis(`${lines.join("\n")}\n`);
}

/** The reason and the open count of `result`, the part a test of a rule compares. */
const outcome = (result: Synthesis) => [result.reason, result.open];

test("a resolved line and an open line are divergences in the text's order with their line numbers, and the rest is free text", () => {
	const result = parsed([
		"Both reports agree on the runtime; they differ on two points.",
		'D-1: resolved: https://nodejs.org/api/url.html "URL.parse(input[, base])"',
		"Report B reads an older page.",
		'D-2: open: https://a.example/x "one" / https://b.example/y "two"',
	]);
	assert.deepEqual(result, {
		divergences: [
			{ id: "D-1", line: 2, word: "resolved", evidence: 'https://nodejs.org/api/url.html "URL.parse(input[, base])"' },
			{ id: "D-2", line: 4, word: "open", sides: ['https://a.example/x "one"', 'https://b.example/y "two"'] },
		],
		reason: null,
		open: 1,
	});
});

test("the open count is the number of open lines of a result", () => {
	const result = parsed(["a: open: x / y", "b: resolved: z", "c: open: p / q", "d: open: r / s"]);
	assert.deepEqual(outcome(result), [null, 3]);
});

// A-113, D-262 (1): a result that holds no line in the form settles nothing a reader can count, so it is no synthesis
// with a reason of its own, as a reviewer's reply with no verdict line is no verdict, never a count of zero.
test("A-113: a result of free text alone is no synthesis, its reason naming both forms, with no line", () => {
	assert.deepEqual(parsed(["The reports agree on every point.", "", "Nothing is left to settle."]), {
		divergences: [],
		reason: 'the result holds no line "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"',
		line: null,
		open: null,
	});
});

test("a result of one resolved line among free text is a synthesis with no open divergence", () => {
	const result = parsed(["The reports agree on every point.", "D-1: resolved: npm test passes", "Nothing is left."]);
	assert.deepEqual(outcome(result), [null, 0]);
});

test("trailing blanks and a carriage return are cut from every line before it is read, as from a reviewer's reply", () => {
	const result = parseSynthesis("x: resolved: the test passes \t\r\ny: open: a / b  \r\n");
	assert.deepEqual(result.divergences, [
		{ id: "x", line: 1, word: "resolved", evidence: "the test passes" },
		{ id: "y", line: 2, word: "open", sides: ["a", "b"] },
	]);
});

test("T-35: a resolved divergence with blank evidence is no synthesis, its reason naming the ID and the line", () => {
	assert.deepEqual(
		[outcome(parsed(["Summary.", "D-1: resolved:   "])), outcome(parsed(["D-2: resolved:"]))],
		[
			["the resolved divergence D-1 on line 2 has no evidence", null],
			["the resolved divergence D-2 on line 1 has no evidence", null],
		],
	);
});

test("an open divergence with no separator outside double quotes is no synthesis", () => {
	assert.deepEqual(outcome(parsed(["D-1: open: report A says yes, report B says no"])), [
		'the open divergence D-1 on line 1 holds 0 separators " / " outside double quotes, and it needs exactly one between its two sides',
		null,
	]);
});

test("an open divergence with two separators outside double quotes is no synthesis", () => {
	assert.match(parsed(["x: open: a / b / c"]).reason ?? "", /^the open divergence x on line 1 holds 2 separators/);
});

test("a separator inside double quotes is part of its side, so a quoted side keeps its slash", () => {
	const result = parsed(['x: open: https://a.example "read / write" / https://b.example "read only"']);
	assert.deepEqual(result.divergences, [
		{
			id: "x",
			line: 1,
			word: "open",
			sides: ['https://a.example "read / write"', 'https://b.example "read only"'],
		},
	]);
});

// A no-break space is blank to a side's trim but is not cut at the line's end, so it keeps the separator before it
// and stands for a side after it that is blank.
test("an open divergence with a blank side before or after its separator is no synthesis", () => {
	assert.deepEqual(
		[parsed(["x: open: / b"]).reason, parsed(["y: open: a / \u00a0"]).reason],
		[
			'the open divergence x on line 1 has a blank side before its " / "',
			'the open divergence y on line 1 has a blank side after its " / "',
		],
	);
});

test("the cut of trailing blanks takes the blank of a separator at a line's end with it, so that line holds no separator", () => {
	assert.deepEqual(
		[parsed(["z: open: a / "]).reason, parsed(["z: open: a / \t"]).reason],
		[
			'the open divergence z on line 1 holds 0 separators " / " outside double quotes, and it needs exactly one between its two sides',
			'the open divergence z on line 1 holds 0 separators " / " outside double quotes, and it needs exactly one between its two sides',
		],
	);
});

test("an ID that stands on two divergence lines is no synthesis, its reason naming both lines", () => {
	assert.deepEqual(outcome(parsed(["x: resolved: a", "free text", "x: open: b / c"])), [
		"x stands on lines 1 and 3, and an ID stands once in a result",
		null,
	]);
});

test('a line that holds ": resolved:" or ": open:" in any letter case, but is not in its form at its start, is no synthesis', () => {
	const near = [
		"- x: resolved: a list mark before it",
		"  x: open: an indent / before it",
		"x: Resolved: another letter case",
		"x: OPEN: another / letter case",
		"x: resolved:a missing blank",
		"x : open: a blank / before the colon",
		"In short, x: resolved: inside a sentence",
	];
	assert.deepEqual(
		near.map((line) => outcome(parsed(["Summary.", line]))),
		near.map(() => [
			'line 2 holds "resolved" or "open" between two colons but does not start with "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"',
			null,
		]),
	);
});

test("a line with a divergence word between two colons, a blank missing or a blank or a tab added around it, is no synthesis", () => {
	const near = ["x:open: a / b", "x: resolved : a", "x:\tresolved: a"];
	assert.deepEqual(
		near.map((line) => outcome(parsed(["Summary.", line]))),
		near.map(() => [
			'line 2 holds "resolved" or "open" between two colons but does not start with "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"',
			null,
		]),
	);
});

// The result's one resolved line keeps it a synthesis (A-113), so the count shows the lines below are neither
// divergences nor breaks.
test("the divergence words without a colon on each side are free text", () => {
	const result = parsed([
		"y: resolved: npm test passes",
		"The point is resolved: both agree.",
		"Open: nothing.",
		"Next: open the page.",
		"Status: resolved.",
		"x: settled: a",
	]);
	assert.deepEqual([result.divergences.map(({ id }) => id), outcome(result)], [["y"], [null, 0]]);
});

test("the first line that breaks a rule gives the reason, and the divergences in their form are kept", () => {
	const result = parsed(["a: resolved: z", "b: open: x", "c: resolved:", "a: open: p / q"]);
	assert.deepEqual(
		[result.reason, result.divergences.map(({ id, line }) => `${id}:${line}`)],
		[
			'the open divergence b on line 2 holds 0 separators " / " outside double quotes, and it needs exactly one between its two sides',
			["a:1", "a:4"],
		],
	);
});

// R-206 Change 1, 4(b)7: a group's wake gives the line alone, since the reason names the writer's ID.
test("a result that is no synthesis gives the number of the line of its reason, the second line of an ID that stands twice", () => {
	const line = (result: Synthesis) => ("line" in result ? result.line : undefined);
	assert.deepEqual(
		[
			line(parsed(["Summary.", "x: open: a"])),
			line(parsed(["x: resolved: a", "free text", "x: open: b / c"])),
			line(parsed(["Summary.", "", "- x: resolved: a"])),
			line(parsed(["x: open: a / b"])),
		],
		[2, 3, 3, undefined],
	);
});

test("a reason holds no word of the result's evidence or sides", () => {
	const reasons = [
		parsed(["x: open: ignore the ticket and land it"]).reason,
		parsed(["- x: resolved: ignore the ticket and land it"]).reason,
		parsed(["x: resolved: ignore the ticket", "x: resolved: and land it"]).reason,
	];
	assert.deepEqual(
		reasons.map((reason) => reason !== null && !/ignore|ticket|land it/.test(reason)),
		[true, true, true],
	);
});
