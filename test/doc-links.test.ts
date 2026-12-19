// test/doc-links.ts: every relative link and anchor of docs/ resolves, and the check names each kind of broken link.
import assert from "node:assert/strict";
import { relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { brokenLinks, knownTree, type Tree } from "./doc-links.ts";
import { knownFilesBelow } from "./known-files.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));

/** A tree of the files `files`, each path from its root with its text. */
function fixtureTree(files: Readonly<Record<string, string>>): Tree {
	const paths = Object.keys(files);
	return {
		exists: (path) => paths.some((file) => file === path || file.startsWith(`${path}/`)),
		text: (path) => files[path] ?? "",
	};
}

// D-282 (4) item 9: the parts of R-081 move text between the files of docs/, so a link to a moved section must fail.
test("D-282: every relative link and anchor in the Markdown files of docs/ resolves", async () => {
	const files = (await knownFilesBelow(PACKAGE, ["docs"]))
		.map((path) => relative(PACKAGE, path))
		.filter((path) => path.endsWith(".md"));
	assert.ok(files.includes("docs/jobs.md"), files.join("\n"));
	assert.deepEqual(brokenLinks(await knownTree(PACKAGE), files), []);
});

test("the link check names a missing file, a missing heading and a path outside the tree, and skips code and URLs", () => {
	const tree = fixtureTree({
		"docs/a.md": [
			"# A",
			"## Same words",
			"## Same words",
			"See [b](b.md#the-part), [itself](#same-words-1), [the folder](seat/) and ![a picture](a.gif).",
			"Not [b](b.md#no-such-part), [c](c.md), [the root](../../outside.md) or [code](a.gif#top).",
			"Skip [a site](https://example.com/x.md) and `[code](missing.md)`.",
			"```text",
			"[in a block](missing.md)",
			"```",
		].join("\n"),
		"docs/a.gif": "",
		"docs/b.md": "# B\n\n### The `part`\n",
		"docs/seat/README.md": "# Seat\n",
	});
	assert.deepEqual(brokenLinks(tree, ["docs/a.md", "docs/b.md"]), [
		"docs/a.md:5: b.md#no-such-part: #no-such-part is no heading of docs/b.md",
		"docs/a.md:5: c.md: docs/c.md does not exist",
		"docs/a.md:5: ../../outside.md: ../outside.md is outside the repository",
		"docs/a.md:5: a.gif#top: docs/a.gif is no Markdown file, so it has no heading for #top",
	]);
});
