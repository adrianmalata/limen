// src/quote.ts: the one test that a quote stands in a text, exactly and not blank (A-034, T-05 (2), T-35 (2)).
import assert from "node:assert/strict";
import test from "node:test";
import { quoteStands } from "../src/quote.ts";

/** A text standing for a fetched page or an owner's message. */
const TEXT = "URL.parse returns null for an input it cannot parse,\nwhere new URL throws a TypeError.";

test("a quote that stands in the text exactly, inside a longer line, stands", () => {
	assert.equal(quoteStands(TEXT, "returns null for an input"), true);
});

test("a quote that runs over a line break of the text stands when it holds the same line break", () => {
	assert.deepEqual([quoteStands(TEXT, "parse,\nwhere new"), quoteStands(TEXT, "parse, where new")], [true, false]);
});

test("a quote with another letter case or other blanks than the text does not stand", () => {
	assert.deepEqual(
		[quoteStands(TEXT, "Returns null"), quoteStands(TEXT, "returns  null"), quoteStands(TEXT, "returns\tnull")],
		[false, false, false],
	);
});

test("a blank quote stands in no text, not even in one that holds blanks", () => {
	assert.deepEqual([quoteStands(TEXT, ""), quoteStands(TEXT, " "), quoteStands(" \n ", " \n")], [false, false, false]);
});
