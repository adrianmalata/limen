// src/spec/sections.ts: the one reader of a Markdown text's `## NAME` sections, which the board's readers share.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readBoard } from "../../src/spec/board.ts";
import { sectionNamed, sections } from "../../src/spec/sections.ts";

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

test("the board reader takes an entry with a four-digit ticket number", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-board-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, "spec"));
	await writeFile(join(root, "spec", "build.md"), "# Build\n\n## NOW\n\n- `F1234-big-number` (🟠 ACTIVE): Big\n");
	assert.deepEqual([...(await readBoard(root))], [["f1234", { section: "NOW", state: "ACTIVE", line: 5 }]]);
});
