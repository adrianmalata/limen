// src/picture/frontmatter.ts: the hand-written parser of the front matter of untrusted map files.
import assert from "node:assert/strict";
import test from "node:test";
import { type Frontmatter, parseFrontmatter, parseScalar } from "../../src/picture/frontmatter.ts";

test("malformed lines are reported at their own line and never overwrite the first good value", () => {
	const parsed = parseFrontmatter(
		'\uFEFF---\r\nid: first\r\ntitle: "open\r\nlist: [a, [b]]\r\nid: second\r\nsources:\r\n  - good\r\n   - misplaced\r\nlast: kept\r\n---\r\nBody\r\n',
	);
	assert.deepEqual([parsed.ok, parsed.data], [true, { id: "first", sources: ["good"], last: "kept" }]);
	assert.equal(parsed.errors.map((error) => error.line).join(), "3,4,5,8");
	assert.deepEqual([parsed.body, parsed.bodyLine], ["Body\n", 11]);
});

test("quoted lists keep their commas and quotes; prototype keys are ordinary data", () => {
	const parsed = parseFrontmatter(
		"---\n__proto__: literal\nsources: [\"a, b\", 'it''s a path']\nitems:\n  - __proto__: item\n    title: \"A: B\"\n---\n",
	);
	assert.deepEqual([parsed.errors, parsed.data.sources], [[], ["a, b", "it's a path"]]);
	assert.equal(Object.getPrototypeOf(parsed.data), Object.prototype);
	assert.equal(Object.hasOwn(parsed.data, "__proto__"), true);
	assert.deepEqual(parsed.data.items, [JSON.parse('{"__proto__":"item","title":"A: B"}')]);
});

const TABS = "use spaces, not tabs, for indentation";
const NOT_KEY = 'expected "key: value"';
const EMPTY_ITEM = "empty list item";
const SAME_INDENT = "list items must use the same indentation";
const NESTED_BLOCK = "nested blocks inside list items are not supported";
const NESTED_MAP = 'expected a list item ("- ..."); nested maps are not supported';
const NOT_LISTED = 'expected "," or "]" in inline list';
const INLINE_MAP = "inline maps are not supported; use a block list of maps";

/** An error of the parse at the file line `line`. */
function errorAt(line: number, message: string): { line: number; message: string } {
	return { line, message };
}

/** The whole parse of `text`, with its line map copied onto a plain object so that it compares as one. */
function parsedWhole(text: string): Frontmatter {
	const parsed = parseFrontmatter(text);
	return { ...parsed, lines: { ...parsed.lines } };
}

/** The data, the line map (copied onto a plain object) and the errors of the parse of `text`. */
function fields(text: string): Pick<Frontmatter, "data" | "lines" | "errors"> {
	const parsed = parseFrontmatter(text);
	return { data: parsed.data, lines: { ...parsed.lines }, errors: parsed.errors };
}

test("a file that does not open with a fence fails at line 1 with no data and its whole text, BOM and CRLF removed, as the body", () => {
	const message = 'file does not start with a "---" frontmatter fence';
	const failed = (body: string): Frontmatter => ({
		ok: false,
		data: {},
		lines: {},
		body,
		bodyLine: 1,
		errors: [errorAt(1, message)],
	});
	assert.deepEqual(
		["\uFEFFtitle: x\r\n---\r\n", " ---\nid: a\n---\n", ""].map((text) => parseFrontmatter(text)),
		[failed("title: x\n---\n"), failed(" ---\nid: a\n---\n"), failed("")],
	);
});

test("a fence that is not closed fails at line 1 with no data and the whole text as the body", () => {
	const message = 'the "---" frontmatter fence is not closed';
	const failed = (body: string): Frontmatter => ({
		ok: false,
		data: {},
		lines: {},
		body,
		bodyLine: 1,
		errors: [errorAt(1, message)],
	});
	assert.deepEqual(
		["---\nid: a\n", "---", "---\n---x\n"].map((text) => parseFrontmatter(text)),
		[failed("---\nid: a\n"), failed("---"), failed("---\n---x\n")],
	);
});

test("the fences may end in whitespace, a lone CR ends a line, and the body starts after the first closing fence", () => {
	const whole = (body: string, bodyLine: number): Frontmatter => ({
		ok: true,
		data: { id: "a" },
		lines: { id: 2 },
		body,
		bodyLine,
		errors: [],
	});
	assert.deepEqual(
		[
			"---  \nid: a\n---\t\nbody",
			"---\rid: a\r---\rbody\r",
			"---\nid: a\n---",
			"---\nid: a\n---\nfirst\n---\nlast\n",
		].map(parsedWhole),
		[whole("body", 4), whole("body\n", 4), whole("", 4), whole("first\n---\nlast\n", 4)],
	);
	assert.deepEqual(parsedWhole("---\n---\n"), { ok: true, data: {}, lines: {}, body: "", bodyLine: 3, errors: [] });
});

test("comment and blank lines are skipped, and a top-level line that is indented or not key: value is an error at its own line", () => {
	const text =
		"---\n# a comment\n\nid: a\n\tid2: b\n  id3: c\nplain text\nkey:value\n- item\ntabbed:\tt\n1.b-c_d: v\n-key: v\nlast: z\n---\n";
	assert.deepEqual(fields(text), {
		data: { id: "a", tabbed: "t", "1.b-c_d": "v", last: "z" },
		lines: { id: 4, tabbed: 10, "1.b-c_d": 11, last: 13 },
		errors: [
			errorAt(5, TABS),
			errorAt(6, "unexpected indentation"),
			errorAt(7, NOT_KEY),
			errorAt(8, NOT_KEY),
			errorAt(9, NOT_KEY),
			errorAt(12, NOT_KEY),
		],
	});
});

test("a repeated key is an error at its line that keeps the first value, and a bad value on the repeat is reported too", () => {
	assert.deepEqual(fields("---\nid: a\nid: [b\nid: c\nother: d\n---\n"), {
		data: { id: "a", other: "d" },
		lines: { id: 2, other: 5 },
		errors: [
			errorAt(3, 'duplicate key "id"; the first value is kept'),
			errorAt(3, NOT_LISTED),
			errorAt(4, 'duplicate key "id"; the first value is kept'),
		],
	});
});

test("a value that does not parse is an error at its line and leaves its key out of the data and the line map", () => {
	assert.deepEqual(fields("---\nbad: {a: 1}\nok: 1\n---\n"), {
		data: { ok: 1 },
		lines: { ok: 3 },
		errors: [errorAt(2, INLINE_MAP)],
	});
});

test("an inline list records the line of its key and no line of its own for each item", () => {
	assert.deepEqual(fields("---\nsources: [a, 'b']\n---\n"), {
		data: { sources: ["a", "b"] },
		lines: { sources: 2 },
		errors: [],
	});
});

test("a key with no value or only a comment takes the lines below it as a block, and with no such line its value is null", () => {
	assert.deepEqual(fields("---\nnone:\nhash: # only a comment\nnext: 1\n---\n"), {
		data: { none: null, hash: null, next: 1 },
		lines: { none: 2, hash: 3, next: 4 },
		errors: [],
	});
});

test("a block runs over blank lines, comment lines and items at column 0, and ends at the first other line at column 0", () => {
	assert.deepEqual(fields("---\nlist:\n- a\n-\n- # none\n- b\n# inside\n\n- c\n-x\nafter: 1\n---\n"), {
		data: { list: ["a", "b", "c"], after: 1 },
		lines: { list: 2, "list.0": 3, "list.1": 6, "list.2": 9, after: 11 },
		errors: [errorAt(4, EMPTY_ITEM), errorAt(5, EMPTY_ITEM), errorAt(10, NOT_KEY)],
	});
});

test("the block of a repeated key is still parsed for its errors, and the first value and its lines are kept", () => {
	assert.deepEqual(fields("---\nlist:\n  - a\nlist:\n  - b\n  - [c\nend: 1\n---\n"), {
		data: { list: ["a"], end: 1 },
		lines: { list: 2, "list.0": 3, end: 7 },
		errors: [errorAt(4, 'duplicate key "list"; the first value is kept'), errorAt(6, NOT_LISTED)],
	});
});

test("the line map has no prototype, so a key named like a member of Object is a line like any other and an absent name is undefined", () => {
	const parsed = parseFrontmatter("---\n__proto__: 1\nconstructor:\n  - toString: 2\n---\n");
	assert.equal(Object.getPrototypeOf(parsed.lines), null);
	assert.deepEqual(
		{ ...parsed.lines },
		JSON.parse('{"__proto__":2,"constructor":3,"constructor.0":4,"constructor.0.toString":4}'),
	);
	assert.deepEqual(
		["toString", "valueOf", "hasOwnProperty", "isPrototypeOf"].map((name) => parsed.lines[name]),
		[undefined, undefined, undefined, undefined],
	);
	assert.deepEqual(parsed.data, JSON.parse('{"__proto__":1,"constructor":[{"toString":2}]}'));
});

test("a block list of maps keeps each item's keys at the column of its first key and records the line of each item and key", () => {
	const text = "---\nitems:\n  - id: a\n    title: A\n  -   id: b\n      title: B\n  - id:\n---\n";
	assert.deepEqual(fields(text), {
		data: { items: [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: null }] },
		lines: {
			items: 2,
			"items.0": 3,
			"items.0.id": 3,
			"items.0.title": 4,
			"items.1": 5,
			"items.1.id": 5,
			"items.1.title": 6,
			"items.2": 7,
			"items.2.id": 7,
		},
		errors: [],
	});
});

test("inside a map item a repeated key, a bad value, a line with no key, a deeper line and a nested item are errors at their lines", () => {
	const text =
		"---\nitems:\n  - id: a\n    id: again\n    bad: [x\n    no key\n      deep: 1\n    - nested\n  - id: b\n---\n";
	assert.deepEqual(fields(text), {
		data: { items: [{ id: "a" }, { id: "b" }] },
		lines: { items: 2, "items.0": 3, "items.0.id": 3, "items.1": 9, "items.1.id": 9 },
		errors: [
			errorAt(4, 'duplicate key "id" in list item; the first value is kept'),
			errorAt(5, NOT_LISTED),
			errorAt(6, 'expected "key: value" inside the list item'),
			errorAt(7, NESTED_BLOCK),
			errorAt(8, NESTED_BLOCK),
		],
	});
});

test("a map item whose first value does not parse stays an item and takes the keys below it", () => {
	assert.deepEqual(fields("---\nitems:\n  - id: {x}\n    title: t\n---\n"), {
		data: { items: [{ title: "t" }] },
		lines: { items: 2, "items.0": 3, "items.0.title": 4 },
		errors: [errorAt(3, INLINE_MAP)],
	});
});

test("a scalar item or an empty item closes the map item before it, so a key line below it is misplaced", () => {
	const text = "---\nitems:\n  - a: 1\n  - b\n    c: 2\n  - e: 5\n  -\n    d: 3\n---\n";
	assert.deepEqual(fields(text), {
		data: { items: [{ a: 1 }, "b", { e: 5 }] },
		lines: { items: 2, "items.0": 3, "items.0.a": 3, "items.1": 4, "items.2": 6, "items.2.e": 6 },
		errors: [errorAt(5, SAME_INDENT), errorAt(7, EMPTY_ITEM), errorAt(8, SAME_INDENT)],
	});
});

test("a tab in a block's indentation is an error at its line and leaves the open map item open", () => {
	assert.deepEqual(fields("---\nitems:\n  - a: 1\n\t- b\n  \tc: 2\n    d: 4\n---\n"), {
		data: { items: [{ a: 1, d: 4 }] },
		lines: { items: 2, "items.0": 3, "items.0.a": 3, "items.0.d": 6 },
		errors: [errorAt(4, TABS), errorAt(5, TABS)],
	});
});

test("a line at the items' indentation that is no item, a key line or a dash with no space, is a nested map and an error", () => {
	assert.deepEqual(fields("---\nmeta:\n  sub: v\n  - x\n  -y\n---\n"), {
		data: { meta: ["x"] },
		lines: { meta: 2, "meta.0": 4 },
		errors: [errorAt(3, NESTED_MAP), errorAt(5, NESTED_MAP)],
	});
	assert.deepEqual(fields("---\nmeta:\n  sub: v\n---\n"), {
		data: { meta: [] },
		lines: { meta: 2 },
		errors: [errorAt(3, NESTED_MAP)],
	});
});

test("an item at another indentation than the first item, or a deeper line with no map item open, is an error, and an open map item stays open", () => {
	const text = "---\nitems:\n    - a: 1\n  - b\n      x: 9\n    - c\n      - d\n      more\n---\n";
	assert.deepEqual(fields(text), {
		data: { items: [{ a: 1, x: 9 }, "c"] },
		lines: { items: 2, "items.0": 3, "items.0.a": 3, "items.0.x": 5, "items.1": 6 },
		errors: [errorAt(4, SAME_INDENT), errorAt(7, SAME_INDENT), errorAt(8, SAME_INDENT)],
	});
});

test("a scalar item is a value, a quoted one with a colon included, and one that does not parse is an error that takes no index", () => {
	const text = "---\nitems:\n  - [a\n  - 'ok'\n  - \"a: b\"\n  - http://example.org/a\n---\n";
	assert.deepEqual(fields(text), {
		data: { items: ["ok", "a: b", "http://example.org/a"] },
		lines: { items: 2, "items.0": 4, "items.1": 5, "items.2": 6 },
		errors: [errorAt(3, NOT_LISTED)],
	});
});

/** A case of `parseScalar`: its input, and its value or its error's message. */
type ScalarCase = readonly [string, { readonly value: unknown } | { readonly error: string }];

/** Each case of `cases` with what `parseScalar` gives for its input, to compare with the cases. */
function scalarOutcomes(cases: readonly ScalarCase[]): ScalarCase[] {
	return cases.map(([input]) => {
		const parsed = parseScalar(input);
		return [input, parsed.ok ? { value: parsed.value } : { error: parsed.message }];
	});
}

test("a plain scalar is true, false or null by its word, a number only in its canonical form, and otherwise a string without its comment", () => {
	const cases: ScalarCase[] = [
		["", { value: null }],
		["  # c", { value: null }],
		["  padded  ", { value: "padded" }],
		["plain words", { value: "plain words" }],
		["plain # comment", { value: "plain" }],
		["a#b", { value: "a#b" }],
		["a # b: c", { value: "a" }],
		["http://x # c", { value: "http://x" }],
		["a:b", { value: "a:b" }],
		["-a", { value: "-a" }],
		["0", { value: 0 }],
		["42", { value: 42 }],
		["-7", { value: -7 }],
		["3.25", { value: 3.25 }],
		["007", { value: "007" }],
		["1.50", { value: "1.50" }],
		["-0", { value: "-0" }],
		["1e3", { value: "1e3" }],
		["true", { value: true }],
		["false", { value: false }],
		["True", { value: "True" }],
		["null", { value: null }],
		["~", { value: null }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});

test("a quoted scalar doubles a single quote inside single quotes, takes the listed escapes inside double quotes, and may end in a comment", () => {
	const cases: ScalarCase[] = [
		['"double \\" \\\\ \\/ \\n \\t \\r \\0 \\u00e9 \\u00E9"', { value: 'double " \\ / \n \t \r \u0000 \u00e9 \u00e9' }],
		["'it''s'", { value: "it's" }],
		["'a\\b \"c\"'", { value: 'a\\b "c"' }],
		['""', { value: "" }],
		["''", { value: "" }],
		['"#not a comment"', { value: "#not a comment" }],
		['"a" # c', { value: "a" }],
		['"a"#c', { value: "a" }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});

test("a quoted scalar that is not closed, holds an unknown escape or has text after it is an error", () => {
	const cases: ScalarCase[] = [
		['"open', { error: "unterminated quoted string" }],
		["'open", { error: "unterminated quoted string" }],
		["'it''", { error: "unterminated quoted string" }],
		['"\\q"', { error: 'unknown escape "\\q" in a double-quoted string' }],
		['"\\u12"', { error: 'unknown escape "\\u" in a double-quoted string' }],
		['"a\\', { error: 'unknown escape "\\" in a double-quoted string' }],
		['"a" b', { error: "unexpected text after the quoted string" }],
		['"a"b', { error: "unexpected text after the quoted string" }],
		["'a' b", { error: "unexpected text after the quoted string" }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});

test("a plain scalar that YAML would read as another construct is an error that says to quote it or how to write it", () => {
	const cases: ScalarCase[] = [
		["{a: 1}", { error: INLINE_MAP }],
		["| text", { error: "block scalars are not supported; write the value on one line" }],
		["> text", { error: "block scalars are not supported; write the value on one line" }],
		...["&", "*", "!", "%", "@", "`"].map(
			(c): ScalarCase => [`${c}a`, { error: `quote values that start with "${c}"` }],
		),
		["- a", { error: 'quote values that start with "- "' }],
		["-", { error: 'quote values that start with "- "' }],
		["a: b", { error: 'quote values that contain ": "' }],
		["a:", { error: 'quote values that contain ": "' }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});

test("an inline list types its plain items, keeps the commas and quotes of quoted items, and allows blanks and a comment after it", () => {
	const cases: ScalarCase[] = [
		["[]", { value: [] }],
		["[ ]", { value: [] }],
		["[\t]", { value: [] }],
		["[ ] # c", { value: [] }],
		["[a]#c", { value: ["a"] }],
		["[1, true, null, ~, x, -2]", { value: [1, true, null, null, "x", -2] }],
		["[\"a, b\", 'c''d', e]", { value: ["a, b", "c'd", "e"] }],
		["[\"a\" , 'b']", { value: ["a", "b"] }],
		["[a,\tb ,c]", { value: ["a", "b", "c"] }],
		["[a b, c]", { value: ["a b", "c"] }],
		["[a #b]", { value: ["a #b"] }],
		["[a'b]", { value: ["a'b"] }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});

test("an inline list that is not closed, has an empty, nested or bad quoted item, or has text after it is an error", () => {
	const nested = "nested lists and maps are not supported in inline lists";
	const cases: ScalarCase[] = [
		["[", { error: 'inline list is not closed with "]"' }],
		["[a,", { error: 'inline list is not closed with "]"' }],
		["[a", { error: NOT_LISTED }],
		['["a" x]', { error: NOT_LISTED }],
		["['a' 'b']", { error: NOT_LISTED }],
		['["a]', { error: "unterminated quoted string" }],
		["['a", { error: "unterminated quoted string" }],
		['["\\q"]', { error: 'unknown escape "\\q" in a double-quoted string' }],
		["[a,,b]", { error: "empty item in inline list" }],
		["[,]", { error: "empty item in inline list" }],
		["[a, ]", { error: "empty item in inline list" }],
		["[a, [b]]", { error: nested }],
		["[{a}]", { error: nested }],
		["[a}]", { error: nested }],
		["[a] b", { error: "unexpected text after the inline list" }],
		["[a]]", { error: "unexpected text after the inline list" }],
	];
	assert.deepEqual(scalarOutcomes(cases), cases);
});
