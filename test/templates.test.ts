// templates/: the package texts that the context message, the turn cue, the reminders, a group's packet and a research
// task read, by their words (T-14, T-08, T-18, T-21, T-24), their source comments (T-09, T-30 (2)) and their sentences
// (A-085), the coordinator manual's sentence on waiting (T-34 (1)), the reviewer's lines that the verdict parser reads
// (R-064), the synthesis rule's lines that the synthesis parser reads (T-35), and the marks of every number of a bound
// in templates/ (T-10).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { OPEN_FORM, RESOLVED_FORM } from "../src/job/synthesis.ts";
import { ANSWER_FORM, FINDING_FORM } from "../src/job/verdict.ts";
import { LIMITS } from "../src/limit-registry.ts";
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
 * without its inline comments, such as a limit mark, which no model gets, its list mark and its bold lead label, cut
 * after each `.`, `!` or `?` that a space follows. A piece with no letter, such as a table's separator row or the `|`
 * that ends a table row after a full stop, is markup, not a sentence.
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
		const prose = line
			.replace(/<!--.*?-->/g, "")
			.replace(/^\s*(?:[-*]|\d+\.)\s+/, "")
			.replace(/^\*\*[^*]+\*\*\s*/, "");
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

// T-24, D-179 (6): code builds a job's label and names the coordinator's tab after its project, so no package text
// passes --label, gives a label rule, or tells the coordinator to rename its tab or its agent (R-067).
test("T-24: no package text passes --label, marks the label's limit, or renames a Herdr tab or agent", () => {
	assert.deepEqual(matches(/--label\b|limit: label-characters|herdr (?:tab|agent) rename/), []);
});

// R-207, D-254 (3): a team's job runs no wait, as Limen holds its run open while a worker of its team runs, so no
// package text names the removed command or marks the limit of its wait.
test("R-207: no package text names limen group wait or marks the limit of its wait", () => {
	assert.deepEqual(matches(/limen group wait|limit: group-wait\b/), []);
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

// A-031's pattern (R-064 Decision 11): Limen parses a synthesis by T-35 (3), so the rule that code appends where a
// synthesis is written shows each divergence line in the parser's own form, and a change of that form fails here.
test("T-35: the synthesis rule shows the divergence lines in the forms the synthesis parser reads", () => {
	const rule = packageFile("templates/synthesis.md");
	assert.deepEqual(
		[`\`${RESOLVED_FORM}\``, `\`${OPEN_FORM}\``].filter((form) => !rule.includes(form)),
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

/** Every Markdown file under `folder` of the package, sorted: the package texts and the project files init copies. */
function templateFiles(folder = "templates"): string[] {
	return readdirSync(join(PACKAGE, folder), { withFileTypes: true })
		.flatMap((entry) => {
			const path = `${folder}/${entry.name}`;
			if (entry.isDirectory()) {
				return templateFiles(path);
			}
			return entry.name.endsWith(".md") ? [path] : [];
		})
		.sort();
}

/**
 * The number words of a bound: one to twenty, the tens and hundred as the ticket names them, and thousand, so that a
 * bound such as "about forty characters" is read too (R-160).
 */
const NUMBER_WORDS: Readonly<Record<string, number>> = {
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	thirteen: 13,
	fourteen: 14,
	fifteen: 15,
	sixteen: 16,
	seventeen: 17,
	eighteen: 18,
	nineteen: 19,
	twenty: 20,
	thirty: 30,
	forty: 40,
	fifty: 50,
	sixty: 60,
	seventy: 70,
	eighty: 80,
	ninety: 90,
	hundred: 100,
	thousand: 1000,
};
const NUMBER_WORD = Object.keys(NUMBER_WORDS).join("|");
const NUMBER = `\\d+(?:,\\d{3})*|(?:${NUMBER_WORD})(?:[ -](?:${NUMBER_WORD}))*`;
/** The words a bound's number follows, and the units it is followed by (T-10, R-160 Change 4; rounds, R-069). */
const BOUND_WORD = "at most|under|over|within|capped at|up to|no more than|first|last|after";
const UNIT_WORD = "characters?|lines?|words?|bullets?|sentences?|seconds?|minutes?|hours?|bytes?|rounds?";
/** A number of a bound: after a bound word, with the unit that may follow it, or before a unit. */
const BOUND_NUMBER = new RegExp(
	`\\b(?:(?:${BOUND_WORD})\\s+(${NUMBER})\\b(?:[ -](${UNIT_WORD})\\b)?|(${NUMBER})[ -](${UNIT_WORD})\\b)`,
	"gi",
);
/** A mark of T-10 on a template line: a limit of the registry by its id, or a rule of judgment. */
const LIMIT_MARK = /<!-- limit: ([a-z0-9-]+) -->/g;
const JUDGMENT_MARK = "<!-- judgment -->";

/** The value of a number of a bound: digits, with commas between thousands, or number words, as "two hundred". */
function numberValue(text: string): number {
	if (/^\d/.test(text)) {
		return Number(text.replaceAll(",", ""));
	}
	let value = 0;
	for (const word of text.toLowerCase().split(/[ -]/)) {
		const part = NUMBER_WORDS[word] ?? 0;
		value = part >= 100 ? Math.max(value, 1) * part : value + part;
	}
	return value;
}

/** A number of a bound on a line: the text that holds it, its value, and its unit in the plural when one follows it. */
type BoundNumber = { readonly text: string; readonly value: number; readonly unit: string | undefined };

/** The numbers of a bound in `prose`, a line with its comments and code spans blanked. */
function boundNumbers(prose: string): BoundNumber[] {
	return [...prose.matchAll(BOUND_NUMBER)].map((found) => {
		const unit = (found[2] ?? found[4])?.toLowerCase();
		return {
			text: found[0],
			value: numberValue(found[1] ?? found[3] ?? ""),
			unit: unit === undefined || unit.endsWith("s") ? unit : `${unit}s`,
		};
	});
}

/** One line of a template as the check reads it: its file and number, its text, its prose, and the marks it carries. */
type MarkedLine = {
	readonly where: string;
	readonly text: string;
	readonly prose: string;
	readonly limits: readonly string[];
	readonly judgment: boolean;
};

/**
 * The lines of `text` of the file `path` outside fenced code, each with its prose, where every HTML comment, which the
 * context message strips (src/runtime/context-message.ts), and every inline code span is blanked, and the marks of T-10
 * that its comments carry.
 */
function markedLines(path: string, text: string): MarkedLine[] {
	const blanked = text.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, " ")).split("\n");
	let fenced = false;
	return text.split("\n").flatMap((line, index) => {
		if (FENCE.test(line)) {
			fenced = !fenced;
			return [];
		}
		if (fenced) {
			return [];
		}
		return [
			{
				where: `${path}:${index + 1}`,
				text: line,
				prose: (blanked[index] ?? "").replace(/(`+).*?\1/g, (span) => " ".repeat(span.length)),
				limits: [...line.matchAll(LIMIT_MARK)].map((found) => found[1] ?? ""),
				judgment: line.includes(JUDGMENT_MARK),
			},
		];
	});
}

/** Whether the limit `id` of the registry has the value and, when the text names one, the unit of `number`. */
function holds(id: string, number: BoundNumber): boolean {
	const limit = LIMITS.find((entry) => entry.id === id);
	return (
		limit !== undefined && limit.value === number.value && (number.unit === undefined || limit.unit === number.unit)
	);
}

/** What is wrong with the marks of `line`: a number no mark covers, a limit mark of no number, a judgment mark of none. */
function markFaults(line: MarkedLine): string[] {
	const numbers = boundNumbers(line.prose);
	const uncovered = numbers.filter((number) => !line.limits.some((id) => holds(id, number)));
	return [
		...(line.judgment ? [] : uncovered.map((number) => `"${number.text}" has no mark`)),
		...line.limits
			.filter((id) => !numbers.some((number) => holds(id, number)))
			.map((id) => `limit: ${id} is ${LIMITS.some((entry) => entry.id === id) ? "no number of the line" : "no limit"}`),
		...(line.judgment && uncovered.length === 0 ? ["judgment marks no number a limit mark leaves"] : []),
	].map((fault) => `${line.where}: ${fault}`);
}

test("the bound-number scan reads digits and number words after a bound word or before a unit, and skips comments, code spans and code blocks", () => {
	const text = [
		"Keep it under 25 words, at most three bullets, about two hundred words, the last ten landed features.",
		"One line each. <!-- capped at 9 lines --> `within 7 seconds` Version 1.5 has no unit.",
		"```",
		"at most 4 bullets",
		"```",
	].join("\n");
	assert.deepEqual(
		markedLines("t.md", text).map(({ prose }) =>
			boundNumbers(prose).map(({ value, unit }) => `${value} ${unit ?? "-"}`),
		),
		[["25 words", "3 bullets", "200 words", "10 -"], ["1 lines"]],
	);
});

/**
 * Whether `limen init` copies the template `path` into a project (src/project/setup.ts): the styleguide and spec/,
 * whose copies are the project's own files, which keep their comments in every role's message (D-142).
 */
function copiedByInit(path: string): boolean {
	return PROJECT_TEMPLATES.has(path) || path.startsWith("templates/spec/");
}

/** A line of a bound in a file init copies: the file, a fragment of the line, and its mark, a limit id or `judgment`. */
type ListedLine = { readonly file: string; readonly fragment: string; readonly mark: string };

/**
 * The marks of the lines of a bound in the files init copies, which carry none, since a mark there would reach every
 * role of every project as tokens (R-160 Decision 6). A line that two entries find carries both marks.
 */
const LISTED_LINES: readonly ListedLine[] = [
	{ file: "templates/styleguide.md", fragment: "The injected copy is capped at 1000 lines.", mark: "context-lines" },
	{ file: "templates/spec/vision.md", fragment: "cut at 1000 lines", mark: "context-lines" },
];

/**
 * What is wrong with the template `path`, whose text is `text`: the marks of its lines; in a file init copies, each
 * mark it carries, each entry of `listed` that finds not exactly one of its lines, and its lines with the marks
 * `listed` gives them, checked as a marked line is.
 */
function templateFaults(path: string, text: string, listed: readonly ListedLine[] = LISTED_LINES): string[] {
	const lines = markedLines(path, text);
	if (!copiedByInit(path)) {
		return lines.flatMap(markFaults);
	}
	const entries = listed.filter(({ file }) => file === path);
	const found = (fragment: string) => lines.filter((line) => line.text.includes(fragment)).length;
	return [
		...lines
			.filter(({ limits, judgment }) => limits.length > 0 || judgment)
			.map(
				({ where }) => `${where}: limen init copies this file, so its mark goes into the list of the templates test`,
			),
		...entries
			.filter(({ fragment }) => found(fragment) !== 1)
			.map(({ fragment }) => `${path}: "${fragment}" is on ${found(fragment)} lines, not one`),
		...lines.flatMap((line) => {
			const marks = entries.filter(({ fragment }) => line.text.includes(fragment)).map(({ mark }) => mark);
			const limits = marks.filter((mark) => mark !== "judgment");
			return markFaults({ ...line, limits, judgment: marks.length > limits.length });
		}),
	];
}

test("T-10: a file that limen init copies fails on a mark, and the test's list marks its lines of a bound instead", () => {
	const path = "templates/spec/vision.md";
	const listed = [{ file: path, fragment: "cut at 1000 lines", mark: "context-lines" }];
	assert.deepEqual(
		[
			templateFaults(path, "Held whole, cut at 1000 lines.\n", listed),
			templateFaults(path, "Held whole, cut at 1000 lines.<!-- limit: context-lines -->\n", listed),
			templateFaults(path, "Held whole, cut at 1000 lines.\nAt most 3 bullets.\n", listed),
			templateFaults(path, "Held whole.\n", listed),
		],
		[
			[],
			[`${path}:1: limen init copies this file, so its mark goes into the list of the templates test`],
			[`${path}:2: "At most 3 bullets" has no mark`],
			[`${path}: "cut at 1000 lines" is on 0 lines, not one`],
		],
	);
});

// R-069 review round 1 (c), finding 4: the manual states the review-round limit as a number of rounds, so the scan
// reads rounds as a unit and holds that number to the registry's review-rounds, as it holds a number of words.
test("T-10: a number of rounds is a number of a bound, which only the mark of the registry's review-rounds covers", () => {
	assert.deepEqual(
		[
			templateFaults("t.md", "Past 3 rounds Limen refuses.\n"),
			templateFaults("t.md", "Past 3 rounds Limen refuses.<!-- limit: review-rounds -->\n"),
			templateFaults("t.md", "Past 4 rounds Limen refuses.<!-- limit: review-rounds -->\n"),
		],
		[
			['t.md:1: "3 rounds" has no mark'],
			[],
			['t.md:1: "4 rounds" has no mark', "t.md:1: limit: review-rounds is no number of the line"],
		],
	);
});

// T-10 Check: "a script that requires every number in templates/ to come from the registry or carry the judgment-rule
// mark"; the marks are HTML comments, which the context message strips from a package text (R-160 Decision 2), and the
// files init copies keep theirs, so the list holds their marks (R-160 Decision 6).
test("T-10: every number of a bound in templates/ sits on a line marked, or in a file init copies listed, with its registry limit or as a rule of judgment", () => {
	const files = templateFiles();
	const strays = LISTED_LINES.filter(({ file }) => !copiedByInit(file) || !files.includes(file)).map(
		({ file, fragment }) => `${file}: "${fragment}" is listed, but init copies no such template`,
	);
	assert.deepEqual([...strays, ...files.flatMap((path) => templateFaults(path, packageFile(path)))], []);
});
