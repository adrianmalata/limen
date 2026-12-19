// Rewrites every generated section of the docs and the ticket template's comment with the text the code gives now
// (src/doc-sections.ts, A-084): `node --test test/rewrite-doc-sections.ts`. Run it after a change of a constant a
// section shows, then read the rewritten sections in `git diff` before they are committed: the run writes whatever the
// code gives, so the diff is the check of the new text. A section whose markers are gone stops the run before it writes
// that file (DOC_SECTION_MISSING). The gate runs only `test/**/*.test.ts`, so it never runs this file (D-146 (3)).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { DOC_SECTIONS, withSection } from "../src/doc-sections.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));

test("every generated section is written from the code", () => {
	for (const file of new Set(DOC_SECTIONS.map((section) => section.file))) {
		const path = join(PACKAGE, file);
		const sections = DOC_SECTIONS.filter((section) => section.file === file);
		writeFileSync(path, sections.reduce(withSection, readFileSync(path, "utf8")));
	}
});
