// src/git-names.ts: each form of a Git object id and of a project's name takes what its comment says, and no more.
import assert from "node:assert/strict";
import test from "node:test";
import { OBJECT_ID, PROJECT_NAME, SHA1_ID, SHA1_ID_TEXT, SHORT_ID, SHORT_ID_TEXT } from "../src/git-names.ts";

const SHA1 = "0123456789abcdef0123456789abcdef01234567";
const SHA256 = `${SHA1}${"89abcdef".repeat(3)}`;

/** The runs of hex digits each id form is tried on, by what they are. */
const IDS: Readonly<Record<string, string>> = {
	"6 digits": SHA1.slice(0, 6),
	"7 digits": SHA1.slice(0, 7),
	"12 digits": SHA1.slice(0, 12),
	"40 digits": SHA1,
	"41 digits": `${SHA1}8`,
	"63 digits": SHA256.slice(0, 63),
	"64 digits": SHA256,
	"65 digits": `${SHA256}0`,
	"40 in upper case": SHA1.toUpperCase(),
	"7 in upper case": SHA1.slice(8, 15).toUpperCase(),
	"40 and a newline": `${SHA1}\n`,
	"64 and a newline": `${SHA256}\n`,
	"39 and a g": `${SHA1.slice(0, 39)}g`,
	nothing: "",
};

/** The names of the runs of `IDS` that `pattern` takes, in their order. */
const taken = (pattern: RegExp): string[] =>
	Object.entries(IDS)
		.filter(([, id]) => pattern.test(id))
		.map(([name]) => name);

test("SHA1_ID takes 40 lower-case hex digits alone: no short id, no SHA-256 id, no upper case and no newline after", () => {
	assert.deepEqual(taken(SHA1_ID), ["40 digits"]);
});

test("OBJECT_ID takes 40 or 64 lower-case hex digits: no short id, no other length, no upper case and no newline after", () => {
	assert.deepEqual(taken(OBJECT_ID), ["40 digits", "64 digits"]);
});

test("SHORT_ID takes 7 to 40 lower-case hex digits: no shorter run, no SHA-256 id, no upper case and no newline after", () => {
	assert.deepEqual(taken(SHORT_ID), ["7 digits", "12 digits", "40 digits"]);
});

test("the texts of the SHA-1 id and the short id, held in a longer pattern, take there what their own patterns take", () => {
	const replayed = new RegExp(`^replay (${SHA1_ID_TEXT})$`);
	const verdict = new RegExp(`^PASS (${SHORT_ID_TEXT})$`);
	const embedded = (pattern: RegExp, word: string) =>
		Object.entries(IDS)
			.filter(([, id]) => pattern.test(`${word} ${id}`))
			.map(([name]) => name);
	assert.deepEqual(
		{ sha1: embedded(replayed, "replay"), short: embedded(verdict, "PASS") },
		{ sha1: taken(SHA1_ID), short: taken(SHORT_ID) },
	);
});

test("PROJECT_NAME takes a letter or a digit and up to 63 letters, digits, dots, underscores or dashes, and no other name", () => {
	const names: Readonly<Record<string, string>> = {
		word: "synchronizer",
		marks: "Limen.v2_a-b",
		digit: "9",
		"64 characters": "a".repeat(64),
		"65 characters": "a".repeat(65),
		"a dash first": "-x",
		"a dot first": ".x",
		"an underscore first": "_x",
		"a slash": "a/b",
		"a blank": "a b",
		"a newline after": "a\n",
		nothing: "",
	};
	const kinds = Object.entries(names)
		.filter(([, name]) => PROJECT_NAME.test(name))
		.map(([kind]) => kind);
	assert.deepEqual(kinds, ["word", "marks", "digit", "64 characters"]);
});
