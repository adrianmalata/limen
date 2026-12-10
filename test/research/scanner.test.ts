// src/research/scanner.ts: the first refusal of a research question, or none: a question too long, one that holds a
// credential's form or a word of a random key's form, and one that names no source (D-251 (4), (11); R-200 Decisions
// 3, 4 and 9). The keys below are random-looking fixtures, no credential of any account.
import assert from "node:assert/strict";
import test from "node:test";
import { limitValue } from "../../src/limit-registry.ts";
import { scanQuestion } from "../../src/research/scanner.ts";

/** A source the questions name, so a question refuses only by the rule a test is about. */
const SOURCE = "https://nodejs.org/api/url.html";

/** The code, message and next of the refusal of `question`, or undefined when it passes. */
function scanned(question: string) {
	const refusal = scanQuestion(question);
	return refusal === undefined ? undefined : { code: refusal.code, message: refusal.message, next: refusal.next };
}

/** A question whose sixth word is `word`, after its source as the second word. */
const withWord = (word: string) => `Read ${SOURCE} with the word ${word} in mind.`;

/** Whether `word`, as the sixth word of a question, makes it refuse as a random key, naming the word's place only. */
function refusesAsKey(word: string): boolean {
	const found = scanned(withWord(word));
	if (found === undefined) {
		return false;
	}
	assert.equal(found.code, "RESEARCH_SECRET", word);
	assert.ok(found.message.includes("word 6 of the question"), found.message);
	assert.ok(!found.message.includes(word), found.message);
	return true;
}

test("a question that names a source and holds no secret passes", () => {
	const question = [
		"Does URL.parse return null where new URL throws?",
		`Read ${SOURCE} and https://github.com/nodejs/node@0123abcd.`,
	].join("\n");
	assert.equal(scanQuestion(question), undefined);
});

test("the registry's values: 2,000 characters a question, 20 characters and 3.5 bits a random key", () => {
	assert.deepEqual(
		[
			limitValue("research-question-characters"),
			limitValue("research-random-characters"),
			limitValue("research-random-bits"),
		],
		[2000, 20, 3.5],
	);
});

test("a question longer than research-question-characters refuses as too long, naming its length and the limit", () => {
	const fitting = `Read ${SOURCE} ${"a".repeat(2000 - SOURCE.length - 6)}`;
	assert.deepEqual(
		[[...fitting].length, scanQuestion(fitting), scanned(`${fitting}b`)],
		[
			2000,
			undefined,
			{
				code: "RESEARCH_TOO_LONG",
				message:
					"the question has 2,001 characters, more than the 2,000 a research question may have; shorten it and submit it again",
				next: null,
			},
		],
	);
});

test("a question that holds a credential's form refuses as a secret, naming the form and never the text", () => {
	const token = `ghp_${"a1B2".repeat(9)}`;
	const found = scanned(`Why does ${token} fail at ${SOURCE}?`);
	assert.deepEqual(
		[found?.code, found?.message.includes("a GitHub token"), found?.message.includes(token), found?.next],
		["RESEARCH_SECRET", true, false, null],
	);
});

// R-200 Decision 9: base62, base64 (with its +, / and = and its URL form) and hexadecimal with other letters.
test("random keys of 20 characters or more in base62, base64 and hexadecimal-with-letters forms refuse, naming the word's place and never the word", () => {
	const keys = [
		"Kq7Zp2Xv9Lm4Tb8Rw1Ns",
		"f8Gk2LmQ9zXr4TbW7vNp1HsYc6DjE3uA",
		"q9F/2kR+Lm7xTb4Wv1Np8sYc",
		"Zr8+Qp3/Lx6mTk1wBv9nHc4s/Ty2fGd7=",
		"u5Rk-Ny8_Wq2Zc7mLp4tXb9v",
		"tok_9f3a7c1e5b8d2046af",
		"key-7d1e9a4c2f8b6e30",
		["shpat", "4e9a1f7c3b8d2e6a0c5f9b1d7e3a8c4f"].join("_"),
	];
	assert.deepEqual(
		keys.filter((key) => !refusesAsKey(key)),
		[],
	);
});

test("a word of a digit and a letter at 3.5 bits or more refuses from 20 characters, and one of 19 characters passes", () => {
	assert.deepEqual([refusesAsKey("Kq7Zp2Xv9Lm4Tb8Rw1N"), refusesAsKey("Kq7Zp2Xv9Lm4Tb8Rw1Ns")], [false, true]);
});

// Eight pairs and four single characters give 3.52 bits a character, nine pairs and two singles 3.42.
test("a word of 20 characters with a digit and a letter refuses from 3.5 bits a character, and one just under passes", () => {
	assert.deepEqual([refusesAsKey("g1h2j3k4m5g1h2j3k4m6"), refusesAsKey("g1h2j3k4m5g1h2j3k4np")], [false, true]);
});

// R-200 Decision 9: entropy alone does not tell these from keys (3.3 to 4.2 bits a character), the missing digit does.
test("long words, identifiers and paths with no digit pass at any length and any bits a character", () => {
	const words = [
		"antidisestablishmentarianism",
		"getOwnPropertyDescriptors",
		"AbstractSingletonProxyFactoryBean",
		"CLAUDE_CODE_DISABLE_AUTO_MEMORY",
		"src/integrations/github-outbound.ts",
		"java.util.concurrent.ConcurrentHashMap",
		"com.fasterxml.jackson.databind.ObjectMapper",
	];
	assert.deepEqual(
		words.filter((word) => refusesAsKey(word)),
		[],
	);
});

test("words with a digit pass under 20 characters or under 3.5 bits a character, versions and short paths among them", () => {
	const words = ["v24.11.1", "1.0.0-rc.1+build.5", "libstdc++.so.6.0.33", "lib.es2024.d.ts", "--test-concurrency=4"];
	assert.deepEqual(
		words.filter((word) => refusesAsKey(word)),
		[],
	);
});

// R-200 `## Risk`: an honest word of a key's form refuses too, and its place lets the coordinator rewrite it.
test("an honest word with a digit and a letter, of 20 characters or more at 3.5 bits or more, refuses as a key does", () => {
	assert.deepEqual(
		["CanvasRenderingContext2D", "@biomejs/biome@2.5.8"].map((word) => refusesAsKey(word)),
		[true, true],
	);
});

test("a 40-digit commit id and any word of only hexadecimal digits pass, and the words of a URL are not read", () => {
	const commit = "0123456789abcdef0123456789abcdef01234567";
	const question = [
		`Is ${commit} the fix? Compare 9F3A7C1E5B8D2046AF3C9E1B in`,
		`https://github.com/nodejs/node@${commit} and https://example.com/Kq7Zp2Xv9Lm4Tb8Rw1Ns/f8Gk2LmQ9zXr4TbW7vNp1Hs`,
	].join(" ");
	assert.equal(scanQuestion(question), undefined);
});

test("a question that names no source refuses, naming the two forms a source takes", () => {
	assert.deepEqual(scanned("Does URL.parse return null where new URL throws?"), {
		code: "RESEARCH_NO_SOURCE",
		message:
			"the question names no source; name each as a URL, https://<host>/<path>, or as a repository's URL at a revision, https://<host>/<repository>@<7 to 40 hexadecimal digits>",
		next: null,
	});
});

test("the first refusal wins: a question too long before a secret, and a secret before a missing source", () => {
	const token = `ghp_${"a1B2".repeat(9)}`;
	assert.deepEqual(
		[scanned(`${token} ${"a".repeat(2000)}`)?.code, scanned(`Why does ${token} fail?`)?.code],
		["RESEARCH_TOO_LONG", "RESEARCH_SECRET"],
	);
});
