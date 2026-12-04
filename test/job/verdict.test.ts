// src/job/verdict.ts: the one parser of a reviewer's reply (A-013, A-031 (4), T-08), one test per rule of its form and
// of each reason it gives no verdict for (R-064 Decisions 4 and 5).
import assert from "node:assert/strict";
import test from "node:test";
import { type Review, reviewVerdict } from "../../src/job/verdict.ts";

/** The candidate the review's record names: the tip of the reviewed branch at the review's spawn. */
const CANDIDATE = "0123456789abcdef0123456789abcdef01234567";
/** The IDs the review asks: a ticket's judgment and Limen's fixed judgment on tests. */
const ASKED = ["AC-1", "AC-tests"] as const;
/** The answers of a reply that meets every asked ID. */
const MET = ["AC-1: met: src/job/verdict.ts:40 parses it", "AC-tests: met: git diff shows no test removed"];

/** The review of the reply whose lines are `lines`, for the candidate and the asked IDs above unless given. */
function review(lines: readonly string[], candidate: string | null = CANDIDATE, asked = ASKED): Review {
	return reviewVerdict(`${lines.join("\n")}\n`, candidate, asked);
}

/** The verdict, the sha and the reason of `parsed`, the part a test of a reason compares. */
const outcome = (parsed: Review) => [parsed.verdict, parsed.sha, parsed.reason];

// Decision 4: line 1, an answer per asked ID and the finding lines are read; the other lines are free text.
test("a PASS whose asked criteria are all met and whose findings are notes is the verdict PASS, with its answers and findings", () => {
	const parsed = review([
		"PASS 0123456789ab",
		"The change does what the ticket asks.",
		...MET,
		"note · observed · the comment of line 12 says what, not why · src/job/verdict.ts:12",
	]);
	assert.deepEqual(parsed, {
		verdict: "PASS",
		sha: "0123456789ab",
		reason: null,
		answers: [
			{ id: "AC-1", answer: "met", evidence: "src/job/verdict.ts:40 parses it" },
			{ id: "AC-tests", answer: "met", evidence: "git diff shows no test removed" },
		],
		findings: [
			{
				weight: "note",
				certainty: "observed",
				text: "the comment of line 12 says what, not why",
				evidence: "src/job/verdict.ts:12",
			},
		],
	});
});

test("a FAIL with a blocking proven finding is the verdict FAIL, its answers and its findings kept", () => {
	const parsed = review([
		"FAIL 0123456",
		"AC-1: not met: node --test test/job/verdict.test.ts exits 1",
		"AC-tests: met: no test file changed",
		"blocking · proven · the parser takes a heading as line 1 · node --test test/job/verdict.test.ts exits 1",
	]);
	assert.deepEqual(
		[outcome(parsed), parsed.answers.map(({ id, answer }) => `${id}: ${answer}`), parsed.findings.length],
		[["FAIL", "0123456", null], ["AC-1: not met", "AC-tests: met"], 1],
	);
});

// Decision 4: an ID the review did not ask is not an answer, so a line in that form changes nothing.
test("a line in the answer's form for an ID not asked is ignored as free text", () => {
	const parsed = review(["PASS 0123456789ab", ...MET, "AC-9: not met: an ID nobody asked"]);
	assert.deepEqual(
		[outcome(parsed), parsed.answers.map(({ id }) => id)],
		[
			["PASS", "0123456789ab", null],
			["AC-1", "AC-tests"],
		],
	);
});

// Decision 4: an answer's evidence is not empty, so a bare answer leaves its ID unanswered.
test("an answer with no evidence is no answer, so a PASS has that ID unanswered", () => {
	const parsed = review(["PASS 0123456789ab", "AC-1: met:", "AC-1: met", MET[1] ?? ""]);
	assert.deepEqual(outcome(parsed), [null, null, "PASS with AC-1 unanswered"]);
});

// Decision 4: the evidence is what follows the finding's last separator, so a text may hold one.
test("a finding's text may hold the separator, and its evidence is what follows the last one", () => {
	const parsed = review(["PASS 0123456789ab", ...MET, "note · guessed · a race · or a slow disk · log line 4"]);
	assert.deepEqual(parsed.findings, [
		{ weight: "note", certainty: "guessed", text: "a race · or a slow disk", evidence: "log line 4" },
	]);
});

// Decision 6: a reviewer that ends done with no result file has no verdict, and the reason says so.
test("a reply that is missing gives no verdict, with the reason its reader gives", () => {
	assert.deepEqual(reviewVerdict({ missing: "no result" }, CANDIDATE, ASKED), {
		verdict: null,
		sha: null,
		reason: "no result",
		answers: [],
		findings: [],
	});
});

// A-013: exp2's reviewer began `FAIL <sha>… blocking: …`, and its job was a plain done that the coordinator landed.
test("a line 1 with a heading, bold, a label, words after the sha, an upper-case or a 6-digit sha gives no verdict", () => {
	const firsts = [
		"# PASS 0123456789ab",
		"**PASS 0123456789ab**",
		"Verdict: PASS 0123456789ab",
		"FAIL 0123456… blocking: broken acceptance",
		"PASS 0123456789AB",
		"PASS 012345",
		"",
	];
	assert.deepEqual(
		firsts.map((first) => outcome(review([first, ...MET]))),
		firsts.map(() => [null, null, "line 1 is not PASS <sha> or FAIL <sha>"]),
	);
});

test("a sha that is not a prefix of the candidate gives no verdict", () => {
	assert.deepEqual(outcome(review(["PASS 0123456789ac", ...MET])), [
		null,
		null,
		`the sha of line 1 is not a prefix of the candidate ${CANDIDATE}`,
	]);
});

// R-064 Decision 12 (7): a continued reviewer's record names no candidate, so no sha can match it.
test("a record that names no candidate gives no verdict", () => {
	assert.deepEqual(outcome(review(["PASS 0123456789ab", ...MET], null)), [
		null,
		null,
		"the record names no candidate to compare the sha of line 1 with",
	]);
});

test("two answers for one ID give no verdict, also when they agree", () => {
	const parsed = review(["PASS 0123456789ab", ...MET, "AC-1: met: said again"]);
	assert.deepEqual(outcome(parsed), [null, null, "AC-1 is answered twice, on lines 2 and 4"]);
});

// Decision 5: a line that starts as a finding and breaks its form may hide a blocking one.
test("a line that starts as a finding and breaks its form gives no verdict", () => {
	const broken = [
		"blocking · proven · the parser takes a heading as line 1",
		"note · likely · a race · log line 4",
		"blocking · proven ·  · test/job/verdict.test.ts:20",
	];
	assert.deepEqual(
		broken.map((line) => outcome(review(["PASS 0123456789ab", ...MET, line]))),
		broken.map(() => [null, null, "line 4 starts as a finding and breaks its form"]),
	);
});

// T-08: a blocking finding is always proven, so an observed or guessed one is a mismatch, in a FAIL as in a PASS.
test("a blocking finding that is not proven gives no verdict, also in a FAIL", () => {
	const parsed = review(["FAIL 0123456789ab", ...MET, "blocking · observed · a race in the lock · log line 4"]);
	assert.deepEqual(outcome(parsed), [null, null, "the blocking finding on line 4 is observed, not proven"]);
});

// A-031 (4): a missing ID counts as not met.
test("a PASS with an asked ID unanswered gives no verdict", () => {
	assert.deepEqual(outcome(review(["PASS 0123456789ab", MET[0] ?? ""])), [null, null, "PASS with AC-tests unanswered"]);
});

test("a PASS with an asked ID not met gives no verdict", () => {
	const parsed = review(["PASS 0123456789ab", "AC-1: not met: the parser is missing", MET[1] ?? ""]);
	assert.deepEqual(outcome(parsed), [null, null, "PASS with AC-1 not met"]);
});

// A-031 (4): `unknown` blocks as `not met` does.
test("a PASS with an asked ID unknown gives no verdict", () => {
	const parsed = review(["PASS 0123456789ab", "AC-1: unknown: the check could not run", MET[1] ?? ""]);
	assert.deepEqual(outcome(parsed), [null, null, "PASS with AC-1 unknown"]);
});

test("a PASS with a blocking proven finding gives no verdict", () => {
	const parsed = review(["PASS 0123456789ab", ...MET, "blocking · proven · the lock is never taken · log line 7"]);
	assert.deepEqual(outcome(parsed), [null, null, "PASS with the blocking finding on line 4"]);
});

// T-08: a FAIL needs at least one blocking proven finding; a criterion not met is no finding.
test("a FAIL with no blocking finding gives no verdict, also with an asked ID not met", () => {
	const parsed = review(["FAIL 0123456789ab", "AC-1: not met: the parser is missing", MET[1] ?? ""]);
	assert.deepEqual(outcome(parsed), [null, null, "FAIL with no blocking finding"]);
});

// Decision 5: the first rule that applies gives the reason, so a reply that breaks two rules names the earlier one.
test("of two rules a reply breaks, the earlier one gives the reason", () => {
	const parsed = review(["FAIL 0123456789ab", ...MET, "AC-tests: met: said again"]);
	assert.deepEqual(outcome(parsed), [null, null, "AC-tests is answered twice, on lines 3 and 4"]);
});
