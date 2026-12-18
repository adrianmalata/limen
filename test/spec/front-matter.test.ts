// src/spec/front-matter.ts: the narrow ticket front matter of T-12 (1), what it reads, each line it refuses, and its
// writer; and the value of its key `estimate`, which the reader of src/spec/tickets.ts judges (R-145).
import assert from "node:assert/strict";
import { test } from "node:test";
import { type FrontMatter, frontMatterText, parseFrontMatter } from "../../src/spec/front-matter.ts";
import { ticketRecords, ticketTextDiagnostics } from "../../src/spec/tickets.ts";

/** What `parsed` read, as plain data for one comparison: its fields, the line of each key and of each list item. */
function readOf(parsed: FrontMatter) {
	return {
		fields: Object.fromEntries(parsed.fields),
		keyLines: Object.fromEntries(parsed.keyLines),
		itemLines: Object.fromEntries(parsed.itemLines),
	};
}

/** The lines `parsed` refused, in order. */
const refusedLines = (parsed: FrontMatter) => parsed.errors.map((error) => error.line);

test("T-12: the parser reads each known key's literal value, an empty value and a block list, each with its line", () => {
	const parsed = parseFrontMatter(
		[
			"---",
			"touches:",
			"  - project.viewer",
			"  - project.cli",
			"opened: 2026-10-06",
			"landed:",
			"wrong: It shows the old map #12. Keep it? Yes, or (a) the old one in ~/maps, as before: a: b",
			"wrong-on: 2026-10-04",
			"---",
			"",
			"# F001 · A ticket",
			"",
		].join("\n"),
	);
	assert.deepEqual(
		[parsed.present, parsed.errors, readOf(parsed), parsed.body],
		[
			true,
			[],
			{
				fields: {
					touches: ["project.viewer", "project.cli"],
					opened: "2026-10-06",
					landed: "",
					wrong: "It shows the old map #12. Keep it? Yes, or (a) the old one in ~/maps, as before: a: b",
					"wrong-on": "2026-10-04",
				},
				keyLines: {
					touches: 2,
					opened: 5,
					landed: 6,
					wrong: 7,
					"wrong-on": 8,
				},
				itemLines: { touches: [3, 4] },
			},
			"\n# F001 · A ticket\n",
		],
	);
});

// R-065 Change 10: `limen ticket start` and `limen ticket drop` write the day of each in the front matter.
test("T-12: the parser reads started and dropped, the dates ticket start and ticket drop write, with no refusal", () => {
	const parsed = parseFrontMatter(
		"---\nopened: 2026-12-01\nstarted: 2026-12-02\ndropped: 2026-12-04\n---\n# F001 · A\n",
	);
	assert.deepEqual(
		[parsed.errors, readOf(parsed).fields],
		[[], { opened: "2026-12-01", started: "2026-12-02", dropped: "2026-12-04" }],
	);
});

/** A planned ticket's path, which the reader of tickets reads by its lane and number. */
const PLANNED = "spec/features/planned/F001-a/ticket.md";
/** A planned ticket's text whose third line is `estimate: <value>`. */
const estimated = (value: string) => `---\nopened: 2026-12-01\nestimate: ${value}\n---\n# F001 · A\n`;

// D-204 (1), D-263 (3): the estimate is the expected work time of the ticket, set when the ticket is made.
test("T-12: the parser reads estimate, a ticket key, and the reader keeps 45m, 6h and 3d as written", () => {
	const values = ["45m", "6h", "3d"];
	assert.deepEqual(
		values.map((value) => [
			parseFrontMatter(estimated(value)).errors,
			readOf(parseFrontMatter(estimated(value))).fields,
			ticketTextDiagnostics(PLANNED, estimated(value)),
			ticketRecords([{ path: PLANNED, text: estimated(value) }]).tickets[0]?.estimate,
		]),
		values.map((value) => [[], { opened: "2026-12-01", estimate: value }, [], value]),
	);
});

/** Each estimate the reader refuses: a whole number above 0 directly followed by `m`, `h` or `d` is the one form. */
const BAD_ESTIMATES = ["0h", "0m", "90s", "1.5d", "6 h", "2w"];

for (const value of BAD_ESTIMATES) {
	test(`T-12: the reader refuses the estimate ${JSON.stringify(value)} as ticket.bad-field at its line, with a fix that names the form`, () => {
		const diagnostics = ticketTextDiagnostics(PLANNED, estimated(value));
		assert.deepEqual(
			[
				diagnostics.map(({ level, code, line }) => [level, code, line]),
				diagnostics.every(({ message }) => message.includes("fix: ") && message.includes("<n>m, <n>h or <n>d")),
				ticketRecords([{ path: PLANNED, text: estimated(value) }]).tickets[0]?.estimate,
			],
			[[["error", "ticket.bad-field", 3]], true, null],
		);
	});
}

test("T-12: a text whose first line is no fence has no front matter, and all of it is the body", () => {
	const text = "# F783 Legacy ticket\n\n---\nopened: 2026-10-06\n---\n";
	const parsed = parseFrontMatter(text);
	assert.deepEqual([parsed.present, parsed.errors, readOf(parsed).fields, parsed.body], [false, [], {}, text]);
});

test("T-12: an empty front matter reads no field, and its body starts after the closing fence", () => {
	const parsed = parseFrontMatter("---\n---\n# F001 · Empty\n");
	assert.deepEqual(
		[parsed.present, parsed.errors, readOf(parsed).fields, parsed.body],
		[true, [], {}, "# F001 · Empty\n"],
	);
});

/** Each line outside the grammar the parser refuses: what it is, the text, and the line the refusal names. */
const REFUSALS: ReadonlyArray<readonly [string, string, number]> = [
	["a byte-order mark", "\u{FEFF}---\nopened: 2026-10-06\n---\n", 1],
	["a carriage return at the end of a line", "---\nopened: 2026-10-06\r\n---\n", 2],
	["a carriage return in the opening fence", "---\r\nopened: 2026-10-06\r\n---\r\n", 1],
	["a duplicate key", "---\nopened: 2026-10-06\nwrong: x\nopened: 2026-10-07\n---\n", 4],
	["a value that starts with a double quote", '---\nwrong: "First line\\nsecond line"\n---\n', 2],
	["a value that starts with a single quote", "---\nwrong: 'quoted'\n---\n", 2],
	["an inline list", "---\nopened: 2026-10-06\ntouches: [project.viewer, project.cli]\n---\n", 3],
	["an inline map", "---\nwrong: {problem: x}\n---\n", 2],
	["a list item that starts with a quote", '---\ntouches:\n  - "project.viewer"\n---\n', 3],
	["a comment line", "---\n# a comment\nopened: 2026-10-06\n---\n", 2],
	["a list item indented by three spaces", "---\ntouches:\n  - project.viewer\n   - project.cli\n---\n", 4],
	["a list item indented by a tab", "---\ntouches:\n\t- project.viewer\n---\n", 3],
	["an indented key", "---\n opened: 2026-10-06\n---\n", 2],
	["a list item under a key with a value", "---\nopened: 2026-10-06\n  - 2026-10-07\n---\n", 3],
	["a blank line", "---\nopened: 2026-10-06\n\nwrong: x\n---\n", 3],
	["a key with no space after its colon", "---\nopened:2026-10-06\n---\n", 2],
	["an unclosed fence", "---\ntouches:\n  - project.viewer\n", 1],
	["a key outside the known list", "---\ntouch: project.viewer\nopened: 2026-10-06\n---\n", 2],
];

for (const [what, text, line] of REFUSALS) {
	test(`T-12: the parser refuses ${what} at its line, with a fix`, () => {
		const parsed = parseFrontMatter(text);
		assert.deepEqual(refusedLines(parsed), [line]);
		for (const error of parsed.errors) {
			assert.ok(error.problem.length > 0 && error.fix.length > 0, JSON.stringify(error));
		}
	});
}

// T-21 (2), R-075 Change 3: a question for the owner is an open request record, so the ticket's keys for it are cut.
test("T-21: the parser refuses needs-adam and needs-adam-on as unknown ticket fields, each at its line, with a fix", () => {
	const parsed = parseFrontMatter(
		"---\nopened: 2026-10-06\nneeds-adam: Keep the atlas?\nneeds-adam-on: 2026-10-05\n---\n",
	);
	assert.deepEqual(
		[parsed.errors.map(({ line, problem }) => [line, problem]), readOf(parsed).fields],
		[
			[
				[3, 'unknown ticket field "needs-adam"'],
				[4, 'unknown ticket field "needs-adam-on"'],
			],
			{ opened: "2026-10-06" },
		],
	);
});

test("T-12: a refused line leaves the keys around it read, and keeps no value of its own", () => {
	const parsed = parseFrontMatter(
		'---\ntouch: project.viewer\nwrong: "quoted"\nwrong-on: 2026-10-06\nopened: 2026-10-05\n---\n',
	);
	assert.deepEqual(
		[refusedLines(parsed), readOf(parsed).fields],
		[[2, 3], { "wrong-on": "2026-10-06", opened: "2026-10-05" }],
	);
});

test("T-12: an unclosed fence reads no field, refuses no line inside it, and leaves the whole text as the body", () => {
	const text = "---\ntouches:\n  - project.viewer\n# F786 · Unclosed\n";
	const parsed = parseFrontMatter(text);
	assert.deepEqual([parsed.present, refusedLines(parsed), readOf(parsed).fields, parsed.body], [true, [1], {}, text]);
});

test("T-12: what the writer renders, the parser reads back equal, with no refusal", () => {
	const fields = [
		["touches", ["project.viewer", "project.cli"]],
		["opened", "2026-10-06"],
		["wrong", "Keep the atlas? Yes, or (a) the old one in ~/maps"],
		["wrong-on", "2026-10-05"],
		["milestone", ""],
		["landed", "2026-11-21"],
	] as const;
	const text = frontMatterText(fields);
	const parsed = parseFrontMatter(`${text}\n# F001 · Written\n`);
	assert.deepEqual(
		[text.startsWith("---\n") && text.endsWith("\n---\n"), parsed.errors, [...parsed.fields], parsed.body],
		[true, [], fields.map(([key, value]) => [key, value]), "\n# F001 · Written\n"],
	);
});

/** Each field the parser would refuse or read back otherwise, which the writer therefore never writes. */
const UNWRITABLE: ReadonlyArray<readonly [string, string, string | readonly string[]]> = [
	["a key outside the known list", "touch", "project.viewer"],
	["the cut key needs-adam", "needs-adam", "Keep the atlas?"],
	["a value that starts with a quote", "wrong", '"quoted"'],
	["a value that starts with a bracket", "touches", "[project.viewer]"],
	["a value with a line break", "wrong", "First line\nsecond line"],
	["a value with a carriage return", "wrong", "x\r"],
	["a list item that starts with a brace", "touches", ["{project.viewer}"]],
	["an empty list, which reads back as an empty value", "touches", []],
];

for (const [what, key, value] of UNWRITABLE) {
	test(`T-12: the writer refuses ${what}, which the parser would not read back`, () => {
		assert.throws(() => frontMatterText([[key, value]]), TypeError);
	});
}

test("T-12: the writer refuses a key it is given twice", () => {
	assert.throws(
		() =>
			frontMatterText([
				["opened", "2026-10-06"],
				["opened", "2026-10-07"],
			]),
		TypeError,
	);
});
