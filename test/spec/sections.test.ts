// src/spec/sections.ts: the one reader of a Markdown text's `## NAME` sections, which the board's readers share.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { boardText, readBoard } from "../../src/spec/board.ts";
import { sectionNamed, sections } from "../../src/spec/sections.ts";
import { ticketRecords } from "../../src/spec/tickets.ts";

test("a section ends at the next heading of level one or two, and runs on past a ### heading", () => {
	const lines = ["# Build", "## NOW", "- a", "### Detail", "- b", "## NEXT", "- c", "# Other", "## PROVEN", "- d"];
	assert.deepEqual(sections(lines), [
		{ name: "NOW", start: 1, end: 5 },
		{ name: "NEXT", start: 5, end: 7 },
		{ name: "PROVEN", start: 8, end: 10 },
	]);
});

test("a heading inside a fenced code block is no heading", () => {
	const lines = ["## NOW", "```md", "## NEXT", "# Title", "```", "- a", "~~~", "## PROVEN", "~~~", "## NEXT", "- b"];
	assert.deepEqual(sections(lines), [
		{ name: "NOW", start: 0, end: 9 },
		{ name: "NEXT", start: 9, end: 11 },
	]);
});

test("trailing blanks after ## NOW leave the section named NOW", () => {
	assert.deepEqual(sectionNamed(["# Build", "## NOW \t", "- a"], "NOW"), { name: "NOW", start: 1, end: 3 });
});

test("a text without the section has none of that name", () => {
	assert.equal(sectionNamed(["## NOWHERE", "## NEXT"], "NOW"), undefined);
});

/** The tickets of the generated board below: one in each lane, the active one with a four-digit number. */
const BOARD_TICKETS = ticketRecords([
	{ path: "spec/features/active/F1234-big/ticket.md", text: "---\nmilestone: docs/plan.md#m2\n---\n# F1234 · Big\n" },
	{ path: "spec/features/planned/F007-later/ticket.md", text: "# F007 · Later (a planned one)\n" },
	{ path: "spec/features/done/2026-12/F003-past/ticket.md", text: "---\nlanded: 2026-12-02\n---\n# F003 · Past\n" },
	{ path: "spec/features/dropped/2026-12/F004-gone/ticket.md", text: "---\ndropped: 2026-12-03\n---\n# F004 · Gone\n" },
]).tickets;

// R-167: before it the reader took only the older board's emoji marks, so on a generated board no ticket had an entry.
test("the board reader takes each ticket's line of the generated board with its section, and no milestone line", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-board-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, "spec"));
	const text = boardText(BOARD_TICKETS, []);
	await writeFile(join(root, "spec", "build.md"), text);
	const line = (code: string) => text.split("\n").findIndex((one) => one.includes(`(${code})`)) + 1;
	assert.deepEqual(
		[...(await readBoard(root))],
		[
			["f1234", { section: "Now", line: line("F1234") }],
			["f007", { section: "Next", line: line("F007") }],
			["f003", { section: "Proven", line: line("F003") }],
			["f004", { section: "Dropped", line: line("F004") }],
		],
	);
});
