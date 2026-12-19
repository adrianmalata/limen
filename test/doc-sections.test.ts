// src/doc-sections.ts: each generated section of the docs and of the ticket template equals the text the code gives, stands
// once under its heading, keeps its lines within the registry's line width, and goes stale when its constant changes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { alertEvents } from "../seat/alerts.ts";
import { EGRESS_HOST_PATTERNS, EGRESS_HOSTS } from "../seat/egress.ts";
import {
	acceptanceText,
	alertText,
	DOC_SECTIONS,
	type DocSection,
	egressText,
	exitCodeText,
	failureKindText,
	HOOK_SESSIONS,
	hookText,
	limitKeyText,
	moduleText,
	ownerFileText,
	refusalText,
	requirementText,
	sectionIn,
	templateCommentText,
	withSection,
} from "../src/doc-sections.ts";
import { FAILURE_KINDS } from "../src/job/record.ts";
import { limitValue } from "../src/limit-registry.ts";
import { EXIT_CODES } from "../src/outcome.ts";
import { REQUIREMENTS } from "../src/platform/requirements.ts";
import { LIMIT_KEY_MEANINGS } from "../src/project/limits.ts";
import { MODULE_SUMMARIES } from "../src/project/modules.ts";
import { ANY_DEPTH, OWNER_FOLDERS, ROOT_FILES } from "../src/project/owner-files.ts";
import { REGISTRY } from "../src/registry.ts";
import { ACCEPTANCE_FORMS, ACCEPTANCE_RULES } from "../src/spec/acceptance.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
/** The widest line of a view Limen generates (T-10). */
const WIDTH = limitValue("line-width");

/** The text of the file at `path` in the package. */
function packageFile(path: string): string {
	return readFileSync(join(PACKAGE, path), "utf8");
}

/** The section of the table whose marker is `marker`. */
function sectionNamed(marker: string): DocSection {
	const section = DOC_SECTIONS.find((each) => each.marker === marker);
	assert.ok(section, `no generated section is named ${marker}`);
	return section;
}

/**
 * Whether the section named `marker` holds the text the code gives now, and whether `text`, its text from a changed
 * constant, differs from it: both hold when a change of that constant makes the section stale.
 */
function staleWith(marker: string, text: string): { readonly current: boolean; readonly stale: boolean } {
	const section = sectionNamed(marker);
	const held = sectionIn(packageFile(section.file), section);
	return { current: held === section.text(), stale: held !== text };
}
/** What `staleWith` gives for a constant whose change makes its section stale. */
const STALE = { current: true, stale: true };

/** The heading a section stands under: the last heading before it in its file, headings in a fenced block skipped. */
function headingAbove(text: string, offset: number): string | undefined {
	let fenced = false;
	let heading: string | undefined;
	for (const line of text.slice(0, offset).split("\n")) {
		if (line.startsWith("```")) {
			fenced = !fenced;
		} else if (!fenced && line.startsWith("#")) {
			heading = line;
		}
	}
	return heading;
}

test("A-084: every generated section equals the text the code gives", () => {
	const stale = DOC_SECTIONS.filter((section) => sectionIn(packageFile(section.file), section) !== section.text());
	assert.deepEqual(
		stale.map(({ file, marker }) => `${file}: ${marker}`),
		[],
		"run node --test test/rewrite-doc-sections.ts, then read the diff",
	);
});

test("A-084: every generated section stands once in its file, under its heading", () => {
	const misplaced = DOC_SECTIONS.flatMap((section) => {
		const text = packageFile(section.file);
		const begin = section.unmarked?.before ?? `<!-- ${section.marker}:begin -->\n`;
		const start = text.indexOf(begin);
		const once = start >= 0 && text.indexOf(begin, start + 1) < 0;
		const heading = headingAbove(text, start + begin.length);
		return once && heading === section.heading ? [] : [`${section.file}: ${section.marker} under ${heading}`];
	});
	assert.deepEqual(misplaced, []);
});

test("T-10: no line of a generated section is wider than 100 characters", () => {
	const wide = DOC_SECTIONS.flatMap((section) =>
		section
			.text()
			.split("\n")
			.filter((line) => [...line].length > WIDTH)
			.map((line) => `${section.marker}: ${line}`),
	);
	assert.deepEqual(wide, []);
});

test("withSection writes a section between its markers and keeps the rest of the file", () => {
	const section: DocSection = { marker: "x", file: "f.md", heading: "## X", text: () => "new\n" };
	const text = "## X\n\n<!-- x:begin -->\nold\n<!-- x:end -->\n\nafter\n";
	assert.deepEqual(
		[withSection(text, section), sectionIn(text, section)],
		["## X\n\n<!-- x:begin -->\nnew\n<!-- x:end -->\n\nafter\n", "old\n"],
	);
});

test("withSection writes an unmarked section between the text before and after it", () => {
	const unmarked = { before: "## A\n\n", after: "\n\n## B" };
	const section: DocSection = { marker: "a", file: "f.md", heading: "## A", text: () => "new", unmarked };
	assert.equal(withSection("# T\n\n## A\n\nold\n\n## B\n", section), "# T\n\n## A\n\nnew\n\n## B\n");
});

test("withSection refuses a file that does not hold the section's markers once", () => {
	const section: DocSection = { marker: "x", file: "f.md", heading: "## X", text: () => "new\n" };
	assert.throws(() => withSection("## X\n\nno markers\n", section), { code: "DOC_SECTION_MISSING" });
});

test("A-084: an exit code changed in a fixture makes the exit-code section of docs/commands.md stale", () => {
	assert.deepEqual(staleWith("exit-codes", exitCodeText({ ...EXIT_CODES, usage: 9 })), STALE);
});

test("A-084: a refusal a command's entry adds in a fixture makes the refusal section of docs/commands.md stale", () => {
	const registry = REGISTRY.map((entry) => (entry.name === "land" ? { ...entry, refuses: ["NEW_CODE"] } : entry));
	assert.deepEqual(staleWith("refusals", refusalText(registry)), STALE);
});

test("A-084: a failure kind dropped in a fixture makes the failure-kind section of docs/jobs.md stale", () => {
	assert.deepEqual(staleWith("failure-kinds", failureKindText(FAILURE_KINDS.slice(1))), STALE);
});

test("A-084: an Acceptance form changed in a fixture makes the grammar section of docs/jobs.md stale", () => {
	const forms = ACCEPTANCE_FORMS.map((form, index) => (index === 0 ? { ...form, means: "passes" } : form));
	assert.deepEqual(staleWith("acceptance", acceptanceText(forms, ACCEPTANCE_RULES)), STALE);
});

// Decision 2 of R-081 (R-261's review note 4): a meaning cut across two lines of a view reads as two.
test("A-084: each Acceptance form's meaning stands whole on one line of the grammar section and the template's comment", () => {
	const views = { "docs/jobs.md": acceptanceText(), "the ticket template": templateCommentText() };
	const split = Object.entries(views).flatMap(([view, text]) => {
		const lines = text.split("\n").map((line) => line.trim());
		return ACCEPTANCE_FORMS.filter(({ means }) => !lines.includes(means)).map(({ means }) => `${view}: ${means}`);
	});
	assert.deepEqual(split, []);
});

test("A-084: an Acceptance rule changed in a fixture makes the ticket template's comment stale", () => {
	assert.deepEqual(staleWith("ticket-template-acceptance", templateCommentText(ACCEPTANCE_FORMS, [])), STALE);
});

test("A-084: a requirement dropped in a fixture makes the requirement section of docs/setup.md stale", () => {
	assert.deepEqual(staleWith("requirements", requirementText(REQUIREMENTS.slice(1))), STALE);
});

test("A-084: a limits-file key's meaning changed in a fixture makes the key section of docs/setup.md stale", () => {
	assert.deepEqual(staleWith("limits-file", limitKeyText({ ...LIMIT_KEY_MEANINGS, maxJobs: "another" })), STALE);
});

test("A-084: a module's summary changed in a fixture makes the module section of docs/setup.md stale", () => {
	assert.deepEqual(staleWith("modules", moduleText({ ...MODULE_SUMMARIES, quality: "another" })), STALE);
});

test("A-084: an owner folder added in a fixture makes the owner-file section of docs/setup.md stale", () => {
	assert.deepEqual(staleWith("owner-files", ownerFileText([...OWNER_FOLDERS, ".other"], ROOT_FILES, ANY_DEPTH)), STALE);
});

test("A-084: a hook added to a session in a fixture makes the hook section of docs/setup.md stale", () => {
	const [first, ...rest] = HOOK_SESSIONS;
	assert.ok(first);
	assert.deepEqual(staleWith("hooks", hookText([{ ...first, hooks: [...first.hooks, "finish"] }, ...rest])), STALE);
});

test("A-084: an alert event dropped in a fixture makes the alert section of docs/seat/README.md stale", () => {
	assert.deepEqual(staleWith("alerts", alertText(alertEvents().slice(1))), STALE);
});

test("A-084: an egress host added in a fixture makes the egress section of docs/seat/README.md stale", () => {
	assert.deepEqual(staleWith("egress", egressText([...EGRESS_HOSTS, "example.com"], EGRESS_HOST_PATTERNS)), STALE);
});
