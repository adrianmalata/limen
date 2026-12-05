// src/picture/picture-model.ts: how much of a place's body its summary keeps (T-10).
import assert from "node:assert/strict";
import test from "node:test";
import { buildModel } from "../../src/picture/picture-model.ts";

/** A place of kind module whose body is `body`. */
function place(body: string) {
	const text = ["---", "id: long", "kind: module", "project: p", "title: Long", "status: stub", "---", body, ""];
	return { source: "nodes/long.md", text: text.join("\n") };
}

/** The words word0 to word<count - 1>, one space between each two. */
const words = (count: number) => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

// word0 to word29 take 199 characters, so the cut ends at the space before word29.
test("a place's summary is its body's first sentence, cut at a word to at most 200 characters with an ellipsis", () => {
	const [node] = buildModel({ files: [place(`${words(60)}. A second sentence.`)] }).nodes;
	assert.equal(node?.summary, `${words(29)}…`);
});
