// src/word-cut.ts: the wrap of a generated view's lines at the registry's line width (T-10, R-189), and the slug of a
// folder's name that a ticket's folder and a research question's folder share (R-200 Change 7).
import assert from "node:assert/strict";
import test from "node:test";
import { limitValue } from "../src/limit-registry.ts";
import { slugOf, wrappedView } from "../src/word-cut.ts";

/** The registry's line width, which every generated view keeps (T-10). */
const WIDTH = limitValue("line-width");

test("the view's wrap leaves each line within the line width as it is, its blanks and its empty lines included", () => {
	const text = ["Project /srv/demo", "", "  two  blanks stay  ", "x".repeat(WIDTH), `  ${"y ".repeat(49)}`].join("\n");
	assert.deepEqual([WIDTH, wrappedView(text)], [100, text]);
});

// D-244 (10): a long line of limen status or limen board goes on 4 spaces deeper than its own indent.
test("the view's wrap lays a line past the line width out after its own indent, the rest 4 spaces deeper, its words whole", () => {
	const landed = "  - last job landed: F001 worker (`2026-12-06-f001-worker-1a2b3c4d`, 2h ago); nothing runs. If the";
	const head = "Abandoned work (Limen keeps each branch until a person deletes it), and here a header long enough:";
	const text = [`${landed} ticket is finished: limen ticket done F001`, `${head} to wrap`, "Older: 1 record"].join(
		"\n",
	);
	assert.deepEqual(wrappedView(text).split("\n"), [
		landed,
		"      ticket is finished: limen ticket done F001",
		head,
		"    to wrap",
		"Older: 1 record",
	]);
});

// R-200 Change 7: the transform writeNewTicket made inline, so a ticket's folder keeps its name.
test("the slug of a text is its lower case in ASCII letters and digits, each run of other characters one - and none at its ends", () => {
	assert.deepEqual(
		["Fix the crash in widget.ts", "  Café: déjà vu?  ", "über-größe", "日本語", "R-200 queues a question"].map(
			(text) => slugOf(text),
		),
		["fix-the-crash-in-widget-ts", "cafe-de-ja-vu", "u-ber-gro-e", "", "r-200-queues-a-question"],
	);
});
