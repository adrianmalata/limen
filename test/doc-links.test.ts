// test/doc-links.ts: every relative link and anchor of docs/ and the root docs resolves, and the check names each kind
// of broken link.
import assert from "node:assert/strict";
import { relative } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { brokenLinks, knownTree, type Tree } from "./doc-links.ts";
import { knownFilesBelow } from "./known-files.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
/** The Markdown files at the repository's root that the check reads beside docs/ (R-081 Change 7). */
const ROOT_DOCS = ["README.md", "SECURITY.md", "CONTRIBUTING.md"] as const;

/** A tree of the files `files`, each path from its root with its text. */
function fixtureTree(files: Readonly<Record<string, string>>): Tree {
	const paths = Object.keys(files);
	return {
		exists: (path) => paths.some((file) => file === path || file.startsWith(`${path}/`)),
		text: (path) => files[path] ?? "",
	};
}

// D-282 (4) item 9: the parts of R-081 move text between the files of docs/, and the root docs link into them, so a
// link to a moved section must fail.
test("D-282: every relative link and anchor in the Markdown files of docs/ and the root docs resolves", async () => {
	const docs = (await knownFilesBelow(PACKAGE, ["docs"]))
		.map((path) => relative(PACKAGE, path))
		.filter((path) => path.endsWith(".md"));
	assert.ok(docs.includes("docs/jobs.md"), docs.join("\n"));
	assert.deepEqual(brokenLinks(await knownTree(PACKAGE), [...docs, ...ROOT_DOCS]), []);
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

// Decision 3 of R-081 (R-262's review round 2, note 1): a linked image, such as a badge, has two targets, the image's and
// the link's, and the check reads both, in a root doc as in docs/.
test("the link check reads both targets of a linked image", () => {
	const tree = fixtureTree({
		"README.md": "# R\n\n[![a badge](docs/a.gif)](docs/missing.md) and [![a badge](docs/missing.gif)](docs/a.md)\n",
		"docs/a.gif": "",
		"docs/a.md": "# A\n",
	});
	assert.deepEqual(brokenLinks(tree, ["README.md"]), [
		"README.md:3: docs/missing.md: docs/missing.md does not exist",
		"README.md:3: docs/missing.gif: docs/missing.gif does not exist",
	]);
});
