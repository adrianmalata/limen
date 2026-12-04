// templates/: the package texts that the context message, the turn cue, the reminders and a group's packet read, by
// their words (T-14, T-08, T-18, T-21), their source comments (T-09, T-30 (2)) and their sentences (A-085), the
// coordinator manual's sentence on waiting (T-34 (1)), and the reviewer's lines that the verdict parser reads (R-064).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ANSWER_FORM, FINDING_FORM } from "../src/job/verdict.ts";
import { WAKE_SENTENCE } from "../src/runtime/mistake-guard.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
/** The templates that `limen init` copies into a project, which owns its copy: no package text of a message. */
const PROJECT_TEMPLATES: ReadonlySet<string> = new Set(["templates/styleguide.md"]);

/** The text of the file at `path` in the package. */
function packageFile(path: string): string {
	return readFileSync(join(PACKAGE, path), "utf8");
}

/** The paths of the `.md` files directly in the package folder `folder`. */
function markdownIn(folder: string): string[] {
	return readdirSync(join(PACKAGE, folder))
		.filter((name) => name.endsWith(".md"))
		.map((name) => `${folder}/${name}`);
}

/** Every package text these scans read, sorted: `templates/*.md`, `templates/registers/` and `templates/modules/`. */
function packageTexts(): string[] {
	const modules = readdirSync(join(PACKAGE, "templates/modules")).flatMap((module) =>
		markdownIn(`templates/modules/${module}`),
	);
	return [...markdownIn("templates"), ...markdownIn("templates/registers"), ...modules]
		.filter((path) => !PROJECT_TEMPLATES.has(path))
		.sort();
}

/** Each `path:line` of the package texts whose line matches `pattern`, with the match. */
function matches(pattern: RegExp): string[] {
	return packageTexts().flatMap((path) =>
		packageFile(path)
			.split("\n")
			.flatMap((line, index) => {
				const found = pattern.exec(line);
				return found ? [`${path}:${index + 1}: ${found[0]}`] : [];
			}),
	);
}

/**
 * The author's metaphors and slogans (T-14): the five that AU-125 and T-14 name, the ones of the role texts and
 * registers that R-046 rewrote, and those of the coordinator manual that R-114 rewrote.
 */
const METAPHORS = [
	"mortal turn",
	"museum",
	"archaeology",
	"money burned",
	"uncommitted brilliance",
	"leave residue",
	"not a fence",
	"proof lane",
	"native lane",
	"territory to change",
	"fresh eyes",
	"second tour",
	"blast radius",
	"prosecute",
	"decorative green",
	"volley",
	"clock stopped",
	"perform warmth",
	"ceremony",
	"filing cabinet",
	"not a gate",
	"default tax",
	"latches the session",
	"appease a checker",
	"momentum",
	"buy a third round",
];

test("T-14: no package text holds a metaphor or slogan of the author's list", () => {
	const words = METAPHORS.map((phrase) => phrase.replaceAll(" ", "\\s+")).join("|");
	assert.deepEqual(matches(new RegExp(`\\b(?:${words})`, "i")), []);
});

test("T-08: no package text holds the retired certainty words plausible or unverified", () => {
	assert.deepEqual(matches(/\b(?:plausible|unverified)\b/i), []);
});

test("T-18: no package text names the owner human, the project plant or the seat machine", () => {
	assert.deepEqual(matches(/\b(?:humans?|plants?|machines?)\b/i), []);
});

/** A source comment line (T-09), whose capture is its list of sources. */
const SOURCE = /^<!-- source: (.+) -->$/;
/** A Markdown heading line. */
const HEADING = /^#{1,6}\s/;
/** A line that opens or closes a code block. */
const FENCE = /^\s*(?:```|~~~)/;

/** One section of a text: its heading line, "" for the text before the first heading, and its other lines. */
type Section = { readonly heading: string; readonly lines: string[] };

/** The sections of `text`: the text before the first heading, then one per heading outside a code block. */
function sections(text: string): Section[] {
	const all: Section[] = [{ heading: "", lines: [] }];
	let fenced = false;
	for (const line of text.split("\n")) {
		if (FENCE.test(line)) {
			fenced = !fenced;
		}
		if (!fenced && HEADING.test(line)) {
			all.push({ heading: line, lines: [] });
		} else {
			all.at(-1)?.lines.push(line);
		}
	}
	return all;
}

/** What is wrong with the source comments of `section`: none, or more than one, or one that is not its first line. */
function sourceFault(section: Section): string | undefined {
	const comments = section.lines.filter((line) => SOURCE.test(line));
	const text = section.lines.some((line) => line.trim() && !SOURCE.test(line));
	if (comments.length > 1) {
		return `${comments.length} source comments`;
	}
	if (text && comments.length === 0) {
		return "no source comment";
	}
	return comments.length && !SOURCE.test(section.lines[0] ?? "")
		? "its source comment is not its first line"
		: undefined;
}

// T-09 Check: "a script that requires a source comment with an existing reference in every section of templates/".
test("T-09: every section of every package text carries one source comment, on the line right under its heading", () => {
	const faults = packageTexts().flatMap((path) =>
		sections(packageFile(path)).flatMap((section) => {
			const fault = sourceFault(section);
			return fault ? [`${path}: ${section.heading || "(start)"}: ${fault}`] : [];
		}),
	);
	assert.deepEqual(faults, []);
});

/** The index files where a source resolves (T-30 (2)). */
const AUDIT = packageFile("adrian-rebuild/audit.md");
const TASTE = packageFile("adrian-rebuild/taste.md");
const PLAN = packageFile("adrian-rebuild/plan.md");

/**
 * Whether the source `id` resolves: a finding of the audit (A-NNN), a gate 2 feature (G1.N), a rule of Adrian's taste
 * (T-NN), an author's practice item of its Part A (AU-NNN), a decision of the plan (D-NNN).
 */
function resolves(id: string): boolean {
	if (/^A-\d{3}$/.test(id)) {
		return AUDIT.includes(`\n### ${id} `);
	}
	if (/^G1\.\d+$/.test(id)) {
		return AUDIT.includes(`\n| ${id} |`);
	}
	if (/^T-\d{2}$/.test(id)) {
		return TASTE.includes(`\n### ${id} `);
	}
	if (/^AU-\d{3}$/.test(id)) {
		return TASTE.includes(`- **${id} `);
	}
	return /^D-\d{3}$/.test(id) && new RegExp(`^- \\d{4}-\\d{2}-\\d{2} ${id} `, "m").test(PLAN);
}

/** Whether one entry of a source list resolves: an ID, or `removed by R-NNN (<ID>)`, a ticket of the plan's table. */
function entryResolves(entry: string): boolean {
	const removed = /^removed by (R-\d{3}) \((.+)\)$/.exec(entry);
	if (removed) {
		return PLAN.includes(`\n| ${removed[1]} |`) && resolves(removed[2] ?? "");
	}
	return resolves(entry);
}

test("T-30: every entry of a package text's source comment resolves in audit.md, taste.md or plan.md", () => {
	const unresolved = packageTexts().flatMap((path) =>
		packageFile(path)
			.split("\n")
			.flatMap((line) => (SOURCE.exec(line)?.[1] ?? "").split(", ").filter(Boolean))
			.filter((entry) => !entryResolves(entry))
			.map((entry) => `${path}: ${entry}`),
	);
	assert.deepEqual(unresolved, []);
});

/**
 * The sentences of `text`, each with its spaces collapsed: every line outside code blocks, headings and source comments,
 * without its list mark and its bold lead label, cut after each `.`, `!` or `?` that a space follows. A piece with no
 * letter, such as a table's separator row or the `|` that ends a table row after a full stop, is markup, not a sentence.
 */
function sentences(text: string): string[] {
	let fenced = false;
	return text.split("\n").flatMap((line) => {
		if (FENCE.test(line)) {
			fenced = !fenced;
			return [];
		}
		if (fenced || HEADING.test(line) || SOURCE.test(line)) {
			return [];
		}
		const prose = line.replace(/^\s*(?:[-*]|\d+\.)\s+/, "").replace(/^\*\*[^*]+\*\*\s*/, "");
		return prose
			.split(/(?<=[.!?])\s+/)
			.map((sentence) => sentence.replace(/\s+/g, " ").trim())
			.filter((sentence) => /\p{L}/u.test(sentence));
	});
}

// A-085 Decision: "a sentence-duplicate check over templates/*.md ... joins npm run check".
test("A-085: no sentence stands twice in the package texts", () => {
	const seen = new Map<string, string[]>();
	for (const path of packageTexts()) {
		for (const sentence of sentences(packageFile(path))) {
			seen.set(sentence, [...(seen.get(sentence) ?? []), path]);
		}
	}
	const twice = [...seen].filter(([, paths]) => paths.length > 1).map(([sentence, paths]) => `${paths}: ${sentence}`);
	assert.deepEqual(twice, []);
});

// T-34 (1): the manual keeps one sentence on waiting, the words the mistake guard's refusal ends with, and it stands in
// a section whose source comment names the tickets that remove the rest, so a test keeps it, not a comment (z. 14).
test("T-34: the coordinator manual holds the mistake guard's sentence on waiting word for word", () => {
	assert.ok(packageFile("templates/manual.md").includes(WAKE_SENTENCE), `templates/manual.md lacks: ${WAKE_SENTENCE}`);
});

// A-013, A-031 (4), T-08: Limen parses the reviewer's reply, so the prompt shows each line in the form the parser reads,
// from the parser's own words, and a change of that form fails here until the prompt follows it (R-064 Decision 11).
test("A-031: the reviewer's prompt shows the verdict, answer and finding lines in the forms the verdict parser reads", () => {
	const forms = ["`PASS <sha>`", "`FAIL <sha>`", `\`${ANSWER_FORM}\``, `\`${FINDING_FORM}\``];
	const reviewer = packageFile("templates/reviewer.md");
	assert.deepEqual(
		forms.filter((form) => !reviewer.includes(form)),
		[],
	);
});

/** The glossary, where each line holds a term and its definition (T-14). */
const GLOSSARY = "templates/registers/glossary.md";

test("T-14: every line of the glossary is one term with its definition, each term once, and no definition names another term", () => {
	const lines = packageFile(GLOSSARY)
		.split("\n")
		.filter((line) => line.trim() && !SOURCE.test(line));
	const entries = lines.map((line) => /^- ([a-z]+): (\S.*)$/.exec(line));
	const terms = entries.map((entry) => entry?.[1] ?? "");
	const named = entries.flatMap((entry) =>
		terms
			.filter(
				(term) => term !== entry?.[1] && new RegExp(`\\b${term}(?:s|es|d|ed|ing)?\\b`, "i").test(entry?.[2] ?? ""),
			)
			.map((term) => `${entry?.[1]} names ${term}`),
	);
	assert.deepEqual(
		{ malformed: lines.filter((_, index) => !entries[index]), repeated: terms.length - new Set(terms).size, named },
		{ malformed: [], repeated: 0, named: [] },
	);
});
