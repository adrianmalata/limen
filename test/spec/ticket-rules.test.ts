// src/spec/ticket-rules.ts: T-22's rules of a ticket's body as the one check of a ticket prints each refusal, with its
// line, fragment and fix; the patterns that code, a fenced block or the front matter hold, and a done or dropped
// ticket, pass.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTicketText } from "../../src/spec/ticket-check.ts";
import { headingAnchors } from "../../src/spec/ticket-rules.ts";

const PATH = "spec/features/active/F001-demo/ticket.md";
const TITLE = "# F001 · A ticket keeps to its rules";
/** The criteria `ticket` ends with when a test gives none. */
const JUDGMENT = ["- AC-1 Judgment: It holds."];

/** A ticket's text: a front matter, the title `title`, `lines` below it, then `## Acceptance` with `acceptance`. */
function ticket(lines: readonly string[], title = TITLE, acceptance: readonly string[] = JUDGMENT): string {
	return ["---", "opened: 2026-12-04", "---", "", title, "", ...lines, "", "## Acceptance", "", ...acceptance, ""].join(
		"\n",
	);
}
/** The line of the text `ticket` puts its title at, and the first of its lines at. */
const TITLE_LINE = 5;
const FIRST = 7;

/** The errors of the one check of a ticket on `text`, at the active ticket F001's file or at `path`. */
function errorsOf(text: string, path = PATH): readonly string[] {
	return checkTicketText(path, text).errors;
}

/** The line the check prints for a refusal of a rule at `line` of PATH, `rest` being its rule, fragment, problem and fix. */
function refusal(line: number, rest: string): string {
	return `error ${PATH}:${line}: ${rest}`;
}

const STATE = "a status line in the body; fix: remove the line; the ticket's folder and the board hold its state";
const TAGS = "remove the line; when a vision principle governs the ticket, say so in one plain clause of the Outcome";
const PROGRESS =
	"fix: remove the marker; commits and the board hold the ticket's progress, and its outcome.md holds the end";
const BRANCH =
	"a branch name in the body; fix: remove it; Git and the job's record name the branch, and a file path goes in inline code";
const FORM = "write it as # F001 · <what becomes true>";
const SCOPE = "write 3 to 6 one-line bullets that bound the change and name the seam where the worker starts";
const OUT = "keep 2 to 4 bullets of nearby work that someone could do by mistake, or remove the section";

/** `count` words of one letter each, on one line. */
function words(count: number): string {
	return Array.from({ length: count }, () => "w").join(" ");
}

test("T-22: a ticket that keeps every rule passes the check with no error, its own number in its title and another as (FNNN)", () => {
	const text = [
		"---",
		"touches:",
		"  - demo.place",
		"opened: 2026-12-04",
		"started: 2026-12-05",
		"---",
		"",
		"# F001 · Tickets keep to the rules code can check",
		"",
		"## Outcome",
		"",
		"A coordinator learns at ticket check which line breaks a rule, and why. It builds on the typed criteria that landed earlier (F373).",
		"",
		"## Scope",
		"",
		"- The rules of a ticket's body.",
		"- Their one module beside the check of a ticket.",
		"- The judgment rules of the specs register.",
		"",
		"## Out of scope",
		"",
		"- The grammar of the criteria.",
		"- The hook on main.",
		"",
		"## Acceptance",
		"",
		"- AC-1 Check: `node --test test/spec/ticket-rules.test.ts`",
		"- AC-2 Judgment: The register keeps only rules of judgment.",
		"",
		"## Notes",
		"",
		"The status of each ticket is the board's, which code writes.",
		"",
	].join("\n");
	assert.deepEqual(checkTicketText(PATH, text), { errors: [], warnings: [], acceptance: [] });
});

test("ticket.status-line: a line that starts with a Status: or State: label, bold or not, is refused at its line with its fragment and fix", () => {
	const text = ticket([
		"Status: active",
		"",
		"**State:** in review",
		"",
		"**Status**: planned",
		"",
		"STATUS: DONE",
		"",
		"The status: a sentence that does not start with the label stays prose.",
		"",
		"- Status: a list item stays prose.",
	]);
	assert.deepEqual(errorsOf(text), [
		refusal(FIRST, `ticket.status-line: "Status: active"; ${STATE}`),
		refusal(FIRST + 2, `ticket.status-line: "**State:** in review"; ${STATE}`),
		refusal(FIRST + 4, `ticket.status-line: "**Status**: planned"; ${STATE}`),
		refusal(FIRST + 6, `ticket.status-line: "STATUS: DONE"; ${STATE}`),
	]);
});

test("ticket.meta-line: a Date:, Author: or Tags: line, a line of #tags alone and a badge image are refused, each with its fix", () => {
	const text = ticket([
		"Date: 2026-12-04",
		"",
		"**Author:** the coordinator",
		"",
		"Tags: cli, tickets",
		"",
		"#cli #tickets",
		"",
		"![build](https://img.shields.io/badge/build-passing-green)",
		"",
		"The coverage ![ci](https://ci.example.com/badge.svg) shows.",
		"",
		"The plan is in ![a picture](docs/plan.png), which is no badge.",
		"",
		"A date: a sentence that does not start with the label stays prose.",
	]);
	const outside = "outside the front matter; fix:";
	const badge = `a badge image ${outside} remove the image; when a vision principle governs the ticket, say so in one plain clause of the Outcome`;
	assert.deepEqual(errorsOf(text), [
		refusal(
			FIRST,
			`ticket.meta-line: "Date: 2026-12-04"; a date line ${outside} remove the line; Limen's commands write a ticket's dates in its front matter`,
		),
		refusal(
			FIRST + 2,
			`ticket.meta-line: "**Author:** the coordinator"; an author line ${outside} remove the line; Git holds who wrote the ticket`,
		),
		refusal(FIRST + 4, `ticket.meta-line: "Tags: cli, tickets"; a tag line ${outside} ${TAGS}`),
		refusal(FIRST + 6, `ticket.meta-line: "#cli #tickets"; a tag line ${outside} ${TAGS}`),
		refusal(FIRST + 8, `ticket.meta-line: "![build](https://img.shields.io/badge/build-passing-green)"; ${badge}`),
		refusal(FIRST + 10, `ticket.meta-line: "![ci](https://ci.example.com/badge.svg)"; ${badge}`),
	]);
});

test("ticket.bare-number: a ticket number not written as (FNNN) is refused, the title's own number and (F373) pass", () => {
	const text = ticket(
		[
			"It builds on F373.",
			"",
			"It builds on the typed criteria that landed earlier (F373).",
			"",
			"F001 and F12 and F1234 stand here.",
			"",
			"(F373, F374) are two.",
		],
		"# F001 · A ticket replaces F002",
	);
	const bare = (number: string) =>
		`ticket.bare-number: "${number}"; a ticket number not written as (FNNN); fix: write it as (${number}) after a sentence that says what that ticket is, or remove it`;
	assert.deepEqual(errorsOf(text), [
		refusal(TITLE_LINE, bare("F002")),
		refusal(FIRST, bare("F373")),
		refusal(FIRST + 4, bare("F001")),
		refusal(FIRST + 4, bare("F1234")),
		refusal(FIRST + 6, bare("F373")),
		refusal(FIRST + 6, bare("F374")),
	]);
});

test("ticket.progress-marker: a check box after a list marker, a Phase <n> heading or label, and a Landed: or Remaining: label are refused", () => {
	const text = ticket([
		"- [ ] Write the parser.",
		"- [x] Read the register.",
		"  * [X] A nested box.",
		"1. [ ] An ordered box.",
		"",
		"## Phase 2",
		"",
		"**Phase 1:** read the rules.",
		"",
		"Landed: the parser.",
		"",
		"Remaining: the docs.",
		"",
		"[ ] A box with no list marker, and a phase of the work, stay prose.",
	]);
	const box = `a check box in the body; ${PROGRESS}`;
	assert.deepEqual(errorsOf(text), [
		refusal(FIRST, `ticket.progress-marker: "- [ ] Write the parser."; ${box}`),
		refusal(FIRST + 1, `ticket.progress-marker: "- [x] Read the register."; ${box}`),
		refusal(FIRST + 2, `ticket.progress-marker: "* [X] A nested box."; ${box}`),
		refusal(FIRST + 3, `ticket.progress-marker: "1. [ ] An ordered box."; ${box}`),
		refusal(FIRST + 5, `ticket.progress-marker: "## Phase 2"; a phase marker in the body; ${PROGRESS}`),
		refusal(
			FIRST + 7,
			`ticket.progress-marker: "**Phase 1:** read the rules."; a phase marker in the body; ${PROGRESS}`,
		),
		refusal(FIRST + 9, `ticket.progress-marker: "Landed: the parser."; a landed marker in the body; ${PROGRESS}`),
		refusal(FIRST + 11, `ticket.progress-marker: "Remaining: the docs."; a remaining marker in the body; ${PROGRESS}`),
	]);
});

test("ticket.branch-name: a limen/<name> or refs/heads/<name> in prose is refused, and a path that holds limen/ inside it passes", () => {
	const text = ticket([
		"The job's branch limen/2026-12-04-f001-rules-token holds it.",
		"",
		"It merges refs/heads/main.",
		"",
		"The styleguide .agents/limen/styleguide.md and the package overment/limen stay.",
	]);
	assert.deepEqual(errorsOf(text), [
		refusal(FIRST, `ticket.branch-name: "limen/2026-12-04-f001-rules-token"; ${BRANCH}`),
		refusal(FIRST + 2, `ticket.branch-name: "refs/heads/main"; ${BRANCH}`),
	]);
});

test("ticket.too-long: a body of 500 words passes, its front matter, fenced code and ## Acceptance not counted", () => {
	// The title's words are seven: F001, A, ticket, keeps, to, its, rules; `#` and `·` hold no letter.
	const lines = [words(100), words(100), words(100), words(100), words(93), "", "```text", words(50), "```"];
	assert.deepEqual(errorsOf(ticket(lines, TITLE, [`- AC-1 Judgment: ${words(60)}`])), []);
});

test("ticket.too-long: a body over 500 words is refused at the line of its 501st word, with the fix to split it", () => {
	const lines = [words(100), words(100), words(100), words(100), words(93), "It ends here."];
	assert.deepEqual(errorsOf(ticket(lines)), [
		refusal(
			FIRST + 5,
			`ticket.too-long: "It ends here."; the body holds 503 words, over the limit of 500 without its front matter, fenced code and ## Acceptance; fix: split into two tickets or a survey ticket`,
		),
	]);
});

test("ticket.title: a first heading in another form than # FNNN · <title> is refused at its line", () => {
	const form = "the first heading is not the title # FNNN · <what becomes true>";
	for (const title of ["# F001: A ticket", "# F001 - A ticket", "## F001 · A ticket", "# A ticket"]) {
		assert.deepEqual(errorsOf(ticket(["It works."], title)), [
			refusal(TITLE_LINE, `ticket.title: "${title}"; ${form}; fix: ${FORM}`),
		]);
	}
});

test("ticket.title: a title with another number than its folder's is refused, and its number is no bare number", () => {
	assert.deepEqual(errorsOf(ticket(["It works."], "# F002 · A ticket")), [
		refusal(
			TITLE_LINE,
			`ticket.title: "# F002 · A ticket"; the title holds F002 and the folder F001; fix: write the folder's number in the title: # F001 · <what becomes true>`,
		),
	]);
});

test("ticket.title: a body with no heading is refused at its first line that is not blank", () => {
	const text = "---\nopened: 2026-12-04\n---\n\nIt works with no heading.\n";
	assert.deepEqual(errorsOf(text), [
		refusal(
			TITLE_LINE,
			`ticket.title: "It works with no heading."; the body has no heading; fix: start the body with the title # F001 · <what becomes true>`,
		),
	]);
});

test("ticket.title: a heading inside a fenced code block before the title is no heading", () => {
	const text = ["---", "opened: 2026-12-04", "---", "", "```md", "# F009 · Not the title", "```", "", TITLE, ""].join(
		"\n",
	);
	assert.deepEqual(errorsOf(text), []);
});

test("ticket.item-count: a ## Scope with fewer than 3 list items and a ## Out of scope with more than 4 are refused at their headings", () => {
	const text = ticket([
		"## Scope",
		"",
		"- One.",
		"- Two.",
		"",
		"## Out of scope",
		"",
		"- A.",
		"- B.",
		"- C.",
		"- D.",
		"- E.",
	]);
	assert.deepEqual(errorsOf(text), [
		refusal(
			FIRST,
			`ticket.item-count: "## Scope"; ## Scope holds 2 list items, outside the bound of 3 to 6; fix: ${SCOPE}`,
		),
		refusal(
			FIRST + 5,
			`ticket.item-count: "## Out of scope"; ## Out of scope holds 5 list items, outside the bound of 2 to 4; fix: ${OUT}`,
		),
	]);
});

test("ticket.item-count: a ## Scope with more than 6 list items and a ## Out of scope with fewer than 2 are refused at their headings", () => {
	const scope = ["- 1.", "- 2.", "- 3.", "- 4.", "- 5.", "- 6.", "- 7."];
	const text = ticket(["## Scope", "", ...scope, "", "## Out of scope", "", "- A."]);
	assert.deepEqual(errorsOf(text), [
		refusal(
			FIRST,
			`ticket.item-count: "## Scope"; ## Scope holds 7 list items, outside the bound of 3 to 6; fix: ${SCOPE}`,
		),
		refusal(
			FIRST + 10,
			`ticket.item-count: "## Out of scope"; ## Out of scope holds 1 list item, outside the bound of 2 to 4; fix: ${OUT}`,
		),
	]);
});

test("ticket.item-count: a nested item and an item inside a fenced block are no items of the section, and an absent section has no count", () => {
	const scope = ["- One.", "  - A nested item.", "- Two.", "1. Three.", "", "```md", "- In a fence.", "```"];
	assert.deepEqual(errorsOf(ticket(["## Scope", "", ...scope, "", "## Out of scope", "", "* A.", "+ B."])), []);
	assert.deepEqual(errorsOf(ticket(["## Outcome", "", "It works."])), []);
});

test("T-22: every rule's pattern inside a fenced code block, inline code and a Check: command passes the check", () => {
	const text = ticket(
		[
			"```text",
			"Status: active",
			"Date: 2026-12-04",
			"#cli",
			"It builds on F373.",
			"- [ ] A box.",
			"## Phase 2",
			"Landed: the parser.",
			"The branch limen/2026-12-04-f001-x.",
			"![b](https://img.shields.io/badge/x)",
			"```",
			"",
			"~~~",
			"Remaining: the docs.",
			"~~~",
			"",
			"`Status: active` opens this line in code, and the label `State:` stays code.",
			"",
			"The branch `limen/2026-12-04-f001-x`, `refs/heads/main`, `F373` and ``a ` F374`` stay code.",
			"",
			"- `[ ]` is how Markdown writes a box.",
		],
		TITLE,
		["- AC-1 Check: `grep -c 'Status: F373 limen/main - [ ] Phase 1:' notes.md`", "- AC-2 Judgment: It holds."],
	);
	const { errors, acceptance } = checkTicketText(PATH, text);
	assert.deepEqual({ errors, acceptance }, { errors: [], acceptance: [] });
});

// R-155 Decision 5 (2): a done or dropped ticket is history, as for its `## Acceptance` (R-063 Decision 3), so closing,
// dropping or editing a ticket written before the rules is not refused for its form.
test("T-22: a ticket in done/ or dropped/ whose body breaks the rules gets no refusal of its form", () => {
	const body = "\n# F001: Old\n\nStatus: done\n\n- [x] Phase 1 landed on limen/old, after F373.\n";
	assert.deepEqual(
		[
			errorsOf(
				`---\nopened: 2026-10-01\nlanded: 2026-10-02\n---\n${body}`,
				"spec/features/done/2026-10/F001-demo/ticket.md",
			),
			errorsOf(
				`---\nopened: 2026-10-01\ndropped: 2026-10-02\n---\n${body}`,
				"spec/features/dropped/2026-10/F001-demo/ticket.md",
			),
		],
		[[], []],
	);
});

// R-066 Change 4: a milestone's anchor is GitHub's, so the link from the board opens the heading.
test("a heading's anchor is GitHub's: lower case, a blank as -, every mark but - and _ left out, and -1 for a repeat", () => {
	const text =
		"# Plan\n\n## M2: Incremental sync\n\n### `limen` 2.0 & the_tool's end\n\n```md\n## In code\n```\n\n## Plan\n";
	assert.deepEqual(headingAnchors(text), ["plan", "m2-incremental-sync", "limen-20--the_tools-end", "plan-1"]);
});

// T-23's Check: "a test that the anchor of milestone: must exist".
test("a changed ticket whose milestone is outside docs/, names a missing file or no heading of its file is refused at its line", () => {
	const docs = (path: string) => (path === "docs/plan.md" ? "# Plan\n\n## M2: Incremental sync\n" : undefined);
	const withMilestone = (value: string) =>
		`---\nmilestone: ${value}\nopened: 2026-12-04\n---\n\n${TITLE}\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n`;
	const problems = [
		"docs/plan.md#m2-incremental-sync",
		"docs/../plan.md#m2",
		"docs/gone.md#m2",
		"docs/plan.md#m3",
		"plan",
	]
		.map((value) => checkTicketText(PATH, withMilestone(value), "changed", docs).errors)
		.map((errors) => errors.map((line) => line.split("; fix:")[0]));
	assert.deepEqual(problems, [
		[],
		[refusal(2, 'ticket.milestone: "docs/../plan.md#m2"; docs/../plan.md is outside docs/')],
		[refusal(2, 'ticket.milestone: "docs/gone.md#m2"; docs/gone.md does not exist at the commit')],
		[refusal(2, 'ticket.milestone: "docs/plan.md#m3"; #m3 is no heading of docs/plan.md')],
		[refusal(2, 'ticket.milestone: "plan"; a milestone is docs/<path>.md#<anchor>')],
	]);
});
