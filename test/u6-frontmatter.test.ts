// U6: the hand-written front matter parser and the Markdown reader read untrusted map files. Malformed lines are
// reported at their line without overwriting good values; prototype keys stay plain data; inline Markdown becomes plain
// text, and a link to another scheme stays as written.
import assert from "node:assert/strict";
import test from "node:test";
import { parseFrontmatter } from "../src/picture/frontmatter.ts";
import { inlineText } from "../src/picture/markdown.ts";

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

// R-080: the model keeps no HTML, so the summaries' plain text stays what it was when it was cut from rendered HTML.
test("inlineText gives the plain text of emphasis, code and links, and keeps a link to another scheme as written", () => {
	const markdown =
		'**Strong**, *em*, __under__ and _low_ with `a < b`, [a **link**](https://example.com "t"), [rel](docs/a.md) or [bad](javascript:alert) and [c](data:text/html,evil) \\*kept\\* R&amp;D <img src=x>\nnext **a**_b_ a**b**c snake_case_name `open';
	assert.equal(
		inlineText(markdown),
		"Strong, em, under and low with a < b, a link, rel or [bad](javascript:alert) and [c](data:text/html,evil) *kept* R&amp;D <img src=x> next ab abc snake_case_name `open",
	);
});
