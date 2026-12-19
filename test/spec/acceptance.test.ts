// src/spec/acceptance.ts: the line grammar of a ticket's `## Acceptance` (A-031 (1), T-06), what its one parser reads,
// each line and section it refuses with its rule and line, its edge cases, and its writer of one criterion.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	ACCEPTANCE_FORMS,
	type Acceptance,
	acceptanceMessage,
	criterionLine,
	quoted,
	ticketAcceptance,
} from "../../src/spec/acceptance.ts";

/** A ticket's text: a front matter, a title, an Outcome, then `## Acceptance` and `lines`, then a Notes section. */
function ticket(lines: readonly string[]): string {
	return [
		"---",
		"opened: 2026-12-04",
		"---",
		"",
		"# F001 · A ticket",
		"",
		"## Outcome",
		"",
		"It works.",
		"",
		"## Acceptance",
		"",
		...lines,
		"",
		"## Notes",
		"",
	].join("\n");
}
/** The line of the text `ticket` puts the first of its acceptance lines at. */
const FIRST = 13;

/** The rule and the line of each problem `read` holds, in order; none for a section the parser takes. */
function refusals(read: Acceptance): string[] {
	return read.valid ? [] : read.problems.map((problem) => `${problem.code} ${problem.line}`);
}

test("T-12: the parser reads each form of a criterion, its ID, kind and text, a Check's time limit and a Judgment's paths", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-1 Check: `npm run check`",
			"",
			"- AC-2 Check [timeout: 45m]: `./mvnw verify`",
			"- AC-3 Judgment: The docs describe the new flag.",
			"- AC-10 Judgment [paths: src/spec/, docs/jobs.md]: The parser stays the one reader of the section.",
		]),
	);
	assert.deepEqual(read, {
		valid: true,
		criteria: [
			{ id: "AC-1", kind: "check", text: "npm run check" },
			{ id: "AC-2", kind: "check", text: "./mvnw verify", timeoutMinutes: 45 },
			{ id: "AC-3", kind: "judgment", text: "The docs describe the new flag." },
			{
				id: "AC-10",
				kind: "judgment",
				text: "The parser stays the one reader of the section.",
				paths: ["src/spec/", "docs/jobs.md"],
			},
		],
	});
});

// A-084: the docs and the ticket template show the grammar from ACCEPTANCE_FORMS, so each form, its placeholders filled,
// must be a line the parser takes.
test("each form of the grammar's text, its placeholders filled, is a criterion the parser reads", () => {
	const filled = ACCEPTANCE_FORMS.map(({ form }, index) =>
		form
			.replace("<n>", String(index + 1))
			.replace("<command>", "npm test")
			.replace("<minutes>", "5")
			.replace("<criterion>", "It holds.")
			.replace("<path>, …", "src/, docs/"),
	);
	const read = ticketAcceptance(ticket(filled));
	assert.deepEqual(read.valid ? read.criteria.map(({ id, kind }) => `${id} ${kind}`) : refusals(read), [
		"AC-1 check",
		"AC-2 check",
		"AC-3 judgment",
		"AC-4 judgment",
	]);
});

test("a command keeps its quotes, pipes and dollar signs as written, since sh runs it whole", () => {
	const read = ticketAcceptance(ticket(["- AC-1 Check: `test \"$(git log -1 --format=%s)\" = 'x' | cat`"]));
	assert.deepEqual(read, {
		valid: true,
		criteria: [{ id: "AC-1", kind: "check", text: "test \"$(git log -1 --format=%s)\" = 'x' | cat" }],
	});
});

test("a ticket with no ## Acceptance section is refused as missing at its first line", () => {
	const read = ticketAcceptance("---\nopened: 2026-12-04\n---\n\n# F001 · A ticket\n\n## Outcome\n\nIt works.\n");
	assert.deepEqual(refusals(read), ["ticket.acceptance-missing 1"]);
});

test("a section of blank lines alone is refused as empty at its heading", () => {
	assert.deepEqual(refusals(ticketAcceptance(ticket(["", "  ", ""]))), [`ticket.acceptance-empty ${FIRST - 2}`]);
});

test("every line that is no item of the grammar is refused as untyped at its line: prose, a comment, a nested item, a continuation and another bullet", () => {
	const read = ticketAcceptance(
		ticket([
			"Tests pass.",
			"<!-- One criterion per line. -->",
			"- AC-1 Judgment: The parser stays small.",
			"  - AC-2 Judgment: A nested item.",
			"  and a continuation of the item above.",
			"* AC-3 Judgment: Another bullet.",
		]),
	);
	const lines = [FIRST, FIRST + 1, FIRST + 3, FIRST + 4, FIRST + 5];
	assert.deepEqual(
		refusals(read),
		lines.map((line) => `ticket.acceptance-untyped ${line}`),
	);
});

test("the template's placeholder item and the rebuild's own criterion forms are refused as untyped", () => {
	const read = ticketAcceptance(
		ticket([
			"- <!-- One observable result or check per line. -->",
			"- AC-1: `npm test` → exit 0",
			"- AC-2 (judgment): The texts read well.",
			"- tests pass: proven. `package.json`",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3].map((at) => `ticket.acceptance-untyped ${FIRST + at}`),
	);
});

test("an ID that is no AC- and a positive integer with no leading zero is refused as untyped", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-0 Judgment: Zero.",
			"- AC-01 Judgment: A leading zero.",
			"- F001 Judgment: A ticket number.",
			"- ac-1 Judgment: Lower case.",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3].map((at) => `ticket.acceptance-untyped ${FIRST + at}`),
	);
});

test("a bracket of the other kind or of no kind, and a Judgment with no criterion, are refused as untyped", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-1 Check [paths: src/]: `npm test`",
			"- AC-2 Judgment [timeout: 5m]: It holds.",
			"- AC-3 Judgment [scope: src/]: It holds.",
			"- AC-4 Judgment:",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3].map((at) => `ticket.acceptance-untyped ${FIRST + at}`),
	);
});

test("an ID that stands twice is refused as duplicate-id at its second line, and the first stays read", () => {
	const read = ticketAcceptance(
		ticket(["- AC-1 Check: `true`", "- AC-2 Judgment: It holds.", "- AC-1 Judgment: Again."]),
	);
	assert.deepEqual(refusals(read), [`ticket.acceptance-duplicate-id ${FIRST + 2}`]);
});

test("a Check whose command is not one backtick span with nothing after it is refused as bad-command", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-1 Check: npm test",
			"- AC-2 Check: `npm test` and then `npm run lint`",
			"- AC-3 Check: `npm test` → exit 0",
			"- AC-4 Check: ``",
			"- AC-5 Check: ` `",
			"- AC-6 Check:",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3, 4, 5].map((at) => `ticket.acceptance-bad-command ${FIRST + at}`),
	);
});

test("a time limit that is not a positive whole number of minutes followed by m is refused as bad-timeout", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-1 Check [timeout: 0m]: `true`",
			"- AC-2 Check [timeout: 05m]: `true`",
			"- AC-3 Check [timeout: 5]: `true`",
			"- AC-4 Check [timeout: 5 m]: `true`",
			"- AC-5 Check [timeout: 1.5m]: `true`",
			"- AC-6 Check [timeout: 30s]: `true`",
			"- AC-7 Check [timeout: 99999999999999999999m]: `true`",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3, 4, 5, 6].map((at) => `ticket.acceptance-bad-timeout ${FIRST + at}`),
	);
});

test("a scope path that is empty, absolute, climbs with .., holds a glob, or has an empty or . part is refused as bad-path", () => {
	const read = ticketAcceptance(
		ticket([
			"- AC-1 Judgment [paths: ]: None.",
			"- AC-2 Judgment [paths: src/, , docs/]: An empty one.",
			"- AC-3 Judgment [paths: /etc/]: Absolute.",
			"- AC-4 Judgment [paths: src/../secrets]: Climbs.",
			"- AC-5 Judgment [paths: src/*.ts]: A glob.",
			"- AC-6 Judgment [paths: test/?.ts]: A glob.",
			"- AC-7 Judgment [paths: {src,docs}/]: A glob.",
			"- AC-8 Judgment [paths: src//spec/]: An empty part.",
			"- AC-9 Judgment [paths: ./src/]: A dot part.",
		]),
	);
	assert.deepEqual(
		refusals(read),
		[0, 1, 2, 3, 4, 5, 6, 7, 8].map((at) => `ticket.acceptance-bad-path ${FIRST + at}`),
	);
});

test("the parser goes on after a refused line, so every refused line of the section is named in its order", () => {
	const read = ticketAcceptance(
		ticket(["Prose.", "- AC-1 Check: npm test", "- AC-2 Judgment: Fine.", "- AC-2 Judgment: Again."]),
	);
	assert.deepEqual(refusals(read), [
		`ticket.acceptance-untyped ${FIRST}`,
		`ticket.acceptance-bad-command ${FIRST + 1}`,
		`ticket.acceptance-duplicate-id ${FIRST + 3}`,
	]);
});

test("trailing blanks and a carriage return after a criterion are no part of it", () => {
	const read = ticketAcceptance(ticket(["- AC-1 Check: `true` \t\r", "- AC-2 Judgment: It holds.  \r"]));
	assert.deepEqual(read, {
		valid: true,
		criteria: [
			{ id: "AC-1", kind: "check", text: "true" },
			{ id: "AC-2", kind: "judgment", text: "It holds." },
		],
	});
});

test("the section ends at the next ## heading, while a ### heading or a fence inside it is a refused line", () => {
	const outside = ticketAcceptance(
		ticket(["- AC-1 Judgment: Inside."]).replace("## Notes\n", "## Notes\n\nProse after the section.\n"),
	);
	const inside = ticketAcceptance(ticket(["- AC-1 Judgment: Inside.", "### Detail", "```", "## Not a heading", "```"]));
	assert.deepEqual(
		[outside.valid, refusals(inside)],
		[true, [1, 2, 3, 4].map((at) => `ticket.acceptance-untyped ${FIRST + at}`)],
	);
});

test("the first ## Acceptance section is the one read", () => {
	const text = `${ticket(["- AC-1 Judgment: The first."])}\n## Acceptance\n\nProse in a second one.\n`;
	assert.deepEqual(ticketAcceptance(text), {
		valid: true,
		criteria: [{ id: "AC-1", kind: "judgment", text: "The first." }],
	});
});

// T-10: a refusal quotes the line it names, so a longer line keeps its start and a visible cut.
test("a problem quotes the first 60 characters of a longer line, the last of them an ellipsis", () => {
	const line = "q".repeat(70);
	assert.equal(quoted(line), `"${"q".repeat(59)}…"`);
});

test("a problem's message names its rule, what is wrong with the quoted line, and the fix", () => {
	const read = ticketAcceptance(ticket(["Tests pass."]));
	assert.deepEqual(read.valid ? [] : read.problems.map(acceptanceMessage), [
		'ticket.acceptance-untyped: "Tests pass." is no criterion; fix: write it as - AC-<n> Check: `<command>` or - AC-<n> Judgment: <criterion>, or remove it',
	]);
});

test("criterionLine writes each criterion in the grammar, so the parser reads the written lines back as the same criteria", () => {
	const criteria = [
		{ id: "AC-1", kind: "check", text: "npm run check" },
		{ id: "AC-2", kind: "check", text: "./mvnw verify", timeoutMinutes: 45 },
		{ id: "AC-3", kind: "judgment", text: "The docs describe it." },
		{ id: "AC-4", kind: "judgment", text: "It stays one reader.", paths: ["src/spec/", "docs/jobs.md"] },
	] as const;
	const lines = criteria.map(criterionLine);
	assert.deepEqual(
		[lines, ticketAcceptance(ticket(lines.map((line) => `- ${line}`)))],
		[
			[
				"AC-1 Check: `npm run check`",
				"AC-2 Check [timeout: 45m]: `./mvnw verify`",
				"AC-3 Judgment: The docs describe it.",
				"AC-4 Judgment [paths: src/spec/, docs/jobs.md]: It stays one reader.",
			],
			{ valid: true, criteria },
		],
	);
});
