// src/picture/markdown.ts: the plain text that the inline Markdown of an untrusted map file gives.
import assert from "node:assert/strict";
import test from "node:test";
import { inlineText } from "../../src/picture/markdown.ts";

// R-080: the model keeps no HTML, so the summaries' plain text stays what it was when it was cut from rendered HTML.
test("inlineText gives the plain text of emphasis, code and links, and keeps a link to another scheme as written", () => {
	const markdown =
		'**Strong**, *em*, __under__ and _low_ with `a < b`, [a **link**](https://example.com "t"), [rel](docs/a.md) or [bad](javascript:alert) and [c](data:text/html,evil) \\*kept\\* R&amp;D <img src=x>\nnext **a**_b_ a**b**c snake_case_name `open';
	assert.equal(
		inlineText(markdown),
		"Strong, em, under and low with a < b, a link, rel or [bad](javascript:alert) and [c](data:text/html,evil) *kept* R&amp;D <img src=x> next ab abc snake_case_name `open",
	);
});
