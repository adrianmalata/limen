// T-22's rules of a ticket that code can check (R-155, D-215), each with its rule ID `ticket.<rule>`: what never goes in
// a ticket's body (a status line; a date, author or tag line, or a badge; a ticket number not written as `(FNNN)`; a
// check box, a phase, a landed or remaining marker; a branch name), its length, its title `# FNNN · <title>` with its
// folder's number and at most the registry's characters, which the board's lines leave a title (T-10, D-224 (4)), the
// list items of its `## Scope` and `## Out of scope`, and its `milestone:`, a heading of a file in `docs/` at the commit
// the ticket is checked for (T-23, R-066). Each pattern reads the body below the
// front matter, outside the fenced code blocks (src/spec/sections.ts) and the inline code spans, so a `Check:` command
// never matches, and each refusal names its line, the fragment, the problem and the fix (z. 12, T-02). The one check of
// a ticket's text runs them (src/spec/ticket-check.ts) on a planned or active ticket that a branch adds, changes or
// moves, that `limen ticket commit` commits, or that `limen ticket start` takes from `active/` after a hand move; never
// on a spawn's ticket, at the start of a ticket in `planned/`, on a done or dropped one, or in the reader of every
// ticket that the board and the views share, so an old ticket holds back no work until it changes (R-155 Decisions 1,
// 5 and 6). Whether the sentence before a `(FNNN)` says what that ticket is, and how many sentences the Outcome holds,
// stay judgments of the specs register (T-09). The bounds are the register's; `## Acceptance` has none, and its words
// do not count (T-10); their values come from the registry of limits (src/limit-registry.ts).
import { posix } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { quoted } from "./acceptance.ts";
import { parseFrontMatter } from "./front-matter.ts";
import { fencedLines, headings, sectionNamed } from "./sections.ts";
import { TICKET_FORM } from "./ticket-number.ts";

/**
 * A rule of T-22 that code checks: the code of its refusals is `ticket.<rule>`. `estimate-fixed` is the one that
 * compares a ticket's text with the one a commit holds already (`keptEstimate`, src/spec/ticket-check.ts, R-145), not a
 * rule of the body alone.
 */
export type TicketRule =
	| "status-line"
	| "meta-line"
	| "bare-number"
	| "progress-marker"
	| "branch-name"
	| "too-long"
	| "title"
	| "item-count"
	| "milestone"
	| "estimate-fixed";

/** The text of a file of the project, by its path from the root, at the commit a ticket is checked for; none for none. */
export type DocsReader = (path: string) => string | undefined;

/** A refusal: its rule's code, its line in the ticket's text from 1, the fragment it quotes, what is wrong, the fix. */
export type RuleProblem = {
	readonly code: `ticket.${TicketRule}`;
	readonly line: number;
	readonly fragment: string;
	readonly problem: string;
	readonly fix: string;
};

/**
 * A line of a ticket's body: its number in the text from 1, its text, and its prose, the text with each character of
 * its inline code spans masked; a line of a fenced code block has no prose.
 */
type BodyLine = { readonly number: number; readonly text: string; readonly prose: string | undefined };
/** What a pattern found on a line breaks: its rule, its problem and its fix. */
type Broken = { readonly rule: TicketRule; readonly problem: string; readonly fix: string };

/** The most words a body holds, its front matter, its fenced code and its `## Acceptance` not counted (T-22). */
const MOST_WORDS = limitValue("ticket-words");
/** The most characters of a title: a board's line of Proven and Dropped leaves this room (T-10, D-224 (4)). */
const TITLE_MOST = limitValue("title-characters");
/** The characters of a title too long that its refusal quotes, then `…`. */
const TITLE_QUOTED = limitValue("title-quote-characters");
/** A milestone's value: a Markdown file of `docs/` and the anchor of one of its headings. */
const MILESTONE = /^(docs\/[^#\s]+\.md)#([^#\s]+)$/;
/** The section that neither the length nor a count reads (T-10). */
const ACCEPTANCE = "Acceptance";
/** The bounds of the list items of `## Scope` and of `## Out of scope`. */
const SCOPE = { least: limitValue("scope-fewest-bullets"), most: limitValue("scope-most-bullets") };
const OUT_OF_SCOPE = {
	least: limitValue("out-of-scope-fewest-bullets"),
	most: limitValue("out-of-scope-most-bullets"),
};
/** The sections whose top-level list items the specs register bounds, each with its bounds and the fix outside them. */
const ITEM_BOUNDS = [
	{
		section: "Scope",
		...SCOPE,
		fix: `write ${SCOPE.least} to ${SCOPE.most} one-line bullets that bound the change and name the seam where the worker starts`,
	},
	{
		section: "Out of scope",
		...OUT_OF_SCOPE,
		fix: `keep ${OUT_OF_SCOPE.least} to ${OUT_OF_SCOPE.most} bullets of nearby work that someone could do by mistake, or remove the section`,
	},
] as const;

const BOM = "\u{FEFF}";
/** What stands for each character of an inline code span, so that no pattern matches in it and the columns stay. */
const MASK = "\u{1}";
/** An inline code span: a run of backticks, text that does not end in one, then a run of the same length. */
const CODE_SPAN = /(?<!`)(`+)(?!`)(.*?[^`])\1(?!`)/g;
/** A label that opens a line, bold or not (`Status:`, `**Status:**`, `**Status**:`), its word in any case. */
const LABEL = /^ {0,3}(?:\*\*|__)?(status|state|date|author|tags|landed|remaining)(?:\*\*|__)?[ \t]*:/i;
/** A line of `#tag` words alone. */
const TAG_LINE = /^ {0,3}#\p{L}[\p{L}\p{N}_-]*(?:[ \t]+#\p{L}[\p{L}\p{N}_-]*)*[ \t]*$/u;
/** A Markdown image, with its address. */
const IMAGE = /!\[[^\]]*\]\([ \t]*<?([^\s)>]*)[^)]*\)/g;
/** An image address that names a badge. */
const BADGE = /badge|shields\.io/i;
/** A check box after a list marker, at any depth of the list. */
const CHECK_BOX = /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[[ xX]\]/;
/** A `Phase <n>` heading, or a `Phase <n>:` label, bold or not. */
const PHASE = /^ {0,3}(?:#{1,6}[ \t]+Phase[ \t]+\d+\b|(?:\*\*|__)?Phase[ \t]+\d+(?:\*\*|__)?[ \t]*:)/i;
/** A branch of a Limen job or a full branch ref, not inside a path or after a package's scope. */
const BRANCH = /(?<![\w./@-])(?:limen|refs\/heads)\/[\w-]+(?:[./][\w-]+)*/g;
/** A ticket number as a word. */
const NUMBER = new RegExp(`\\b${TICKET_FORM}\\b`, "g");
/** The title's form: `# FNNN · ` and a word, with the number. */
const TITLE = new RegExp(`^# (${TICKET_FORM}) · \\S`);
/** The heading marks that the title's number follows: the one place a ticket's own number stands bare. */
const TITLE_MARKS = /^#{1,6}[ \t]+$/;
/** A list item at the start of its line, so no nested one. */
const ITEM = /^(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
/** A word: a run of other characters than blanks that holds a letter or a digit. */
const WORD = /[\p{L}\p{N}]/u;

const STATE_LINE: Broken = {
	rule: "status-line",
	problem: "a status line in the body",
	fix: "remove the line; the ticket's folder and the board hold its state",
};
/** Where the reason for a tag or a badge goes instead. */
const PRINCIPLE = "when a vision principle governs the ticket, say so in one plain clause of the Outcome";
const TAG_LINE_BROKEN: Broken = {
	rule: "meta-line",
	problem: "a tag line outside the front matter",
	fix: `remove the line; ${PRINCIPLE}`,
};
const PROGRESS =
	"remove the marker; commits and the board hold the ticket's progress, and its outcome.md holds the end";
/** What each word of `LABEL` breaks. */
const LABELS: ReadonlyMap<string, Broken> = new Map([
	["status", STATE_LINE],
	["state", STATE_LINE],
	[
		"date",
		{
			rule: "meta-line",
			problem: "a date line outside the front matter",
			fix: "remove the line; Limen's commands write a ticket's dates in its front matter",
		},
	],
	[
		"author",
		{
			rule: "meta-line",
			problem: "an author line outside the front matter",
			fix: "remove the line; Git holds who wrote the ticket",
		},
	],
	["tags", TAG_LINE_BROKEN],
	["landed", { rule: "progress-marker", problem: "a landed marker in the body", fix: PROGRESS }],
	["remaining", { rule: "progress-marker", problem: "a remaining marker in the body", fix: PROGRESS }],
]);

/**
 * Each refusal of T-22's rules in the ticket `text`, whose folder holds the number `code`, in the order of their lines;
 * on one line, the title's first, then the patterns', each by its column. A front matter whose fence is not closed
 * leaves no body to read, and the reader names its fence. `docs` reads the file a `milestone:` names.
 */
export function ticketRules(text: string, code: string, docs: DocsReader): RuleProblem[] {
	const front = parseFrontMatter(text);
	if (front.present && !front.closed) {
		return [];
	}
	const milestone = front.fields.get("milestone");
	const pointer = typeof milestone === "string" && milestone !== "" ? milestoneProblem(milestone, docs) : undefined;
	const milestoneLine = front.keyLines.get("milestone") ?? 1;
	const all = (text.startsWith(BOM) ? text.slice(BOM.length) : text).split("\n");
	const offset = all.length - front.body.split("\n").length;
	const body = all.slice(offset).map((line) => line.replace(/\r$/, ""));
	const fenced = fencedLines(body);
	const lines = body.map(
		(line, index): BodyLine => ({
			number: offset + index + 1,
			text: line,
			prose: fenced[index] ? undefined : line.replace(CODE_SPAN, (span) => MASK.repeat(span.length)),
		}),
	);
	const title = headings(body)[0]?.index;
	const found = [
		...(pointer === undefined ? [] : [{ ...pointer, line: milestoneLine }]),
		...titleProblems(lines, title, code),
		...lines.flatMap((line, index) => lineProblems(line, index === title)),
		...lengthProblems(lines, body),
		...countProblems(lines, body),
	];
	return found.sort((one, other) => one.line - other.line);
}

/** The one text of a refusal after its file and line: its rule's code, the fragment in quotes, the problem, the fix. */
export function ruleMessage(problem: RuleProblem): string {
	return `${problem.code}: ${quoted(problem.fragment)}; ${problem.problem}; fix: ${problem.fix}`;
}

/** The refusal at `line` of the body of the rule that `broken` names, quoting `fragment`. */
function refusal(line: BodyLine, fragment: string, broken: Broken): RuleProblem {
	return { code: `ticket.${broken.rule}`, line: line.number, fragment, problem: broken.problem, fix: broken.fix };
}

/**
 * The refusal of the title: the first heading of the body, at `index` of `lines`, is `# FNNN · <title>` with the
 * folder's number `code`; a body with no heading is refused at its first line that is not blank.
 */
function titleProblems(lines: readonly BodyLine[], index: number | undefined, code: string): RuleProblem[] {
	const form = `# ${code} · <what becomes true>`;
	const heading = index === undefined ? undefined : lines[index];
	if (heading === undefined) {
		const first = lines.find((line) => line.text.trim() !== "") ?? lines[0];
		const broken: Broken = {
			rule: "title",
			problem: "the body has no heading",
			fix: `start the body with the title ${form}`,
		};
		return first === undefined ? [] : [refusal(first, first.text.trim(), broken)];
	}
	const number = TITLE.exec(heading.text)?.[1];
	if (number === code) {
		const long = titleLengthProblem(heading.text.trim().slice(`# ${code} · `.length).trim());
		return long === undefined ? [] : [{ ...long, line: heading.number }];
	}
	const broken: Broken =
		number === undefined
			? {
					rule: "title",
					problem: "the first heading is not the title # FNNN · <what becomes true>",
					fix: `write it as ${form}`,
				}
			: {
					rule: "title",
					problem: `the title holds ${number} and the folder ${code}`,
					fix: `write the folder's number in the title: ${form}`,
				};
	return [refusal(heading, heading.text.trim(), broken)];
}

/**
 * The refusal of a title over `TITLE_MOST` characters, its line aside, quoting its first `TITLE_QUOTED` characters: the
 * one check of `limen ticket new` before it writes anything and of the rules of a ticket a command commits (D-224 (4)).
 * Undefined for a title within it.
 */
export function titleLengthProblem(title: string): Omit<RuleProblem, "line"> | undefined {
	const points = [...title];
	if (points.length <= TITLE_MOST) {
		return undefined;
	}
	return {
		code: "ticket.title",
		fragment: `${points.slice(0, TITLE_QUOTED).join("")}…`,
		problem: `the title is ${points.length} characters, over ${TITLE_MOST}`,
		fix: `say what becomes true in at most ${TITLE_MOST} characters`,
	};
}

/**
 * The refusal of the milestone `value`, its line aside, with the files of `docs` (T-23, R-066 Change 4): a value that is
 * no `docs/<path>.md#<anchor>`, a path that leaves `docs/`, a file `docs` does not hold, and an anchor that no heading of
 * that file has, as GitHub writes a heading's anchor (`headingAnchors`). Undefined for a heading's anchor.
 */
export function milestoneProblem(value: string, docs: DocsReader): Omit<RuleProblem, "line"> | undefined {
	const refusal = (problem: string, fix: string) => ({
		code: "ticket.milestone" as const,
		fragment: value,
		problem,
		fix,
	});
	const [, path = "", anchor = ""] = MILESTONE.exec(value) ?? [];
	if (path === "") {
		const fix = "write the path of a Markdown file of docs/, then # and the anchor of one of its headings";
		return refusal("a milestone is docs/<path>.md#<anchor>", fix);
	}
	if (posix.normalize(path) !== path || !path.startsWith("docs/")) {
		const fix = "name a Markdown file of docs/ by its path from the project's root, with no . or .. in it";
		return refusal(`${path} is outside docs/`, fix);
	}
	const text = docs(path);
	if (text === undefined) {
		const fix = "name a file of docs/ that the commit holds, or commit that file first";
		return refusal(`${path} does not exist at the commit`, fix);
	}
	if (!headingAnchors(text).includes(anchor)) {
		return refusal(
			`#${anchor} is no heading of ${path}`,
			"name one of its headings by its anchor: lower case, a blank as -, every other mark but - and _ left out",
		);
	}
	return undefined;
}

/**
 * The anchors of the headings of the Markdown `text`, outside fenced code, as GitHub writes them: the heading's text in
 * lower case, each blank as `-`, every character but a letter, a digit, `-` and `_` left out; a second heading of the
 * same anchor gets `-1`, a third `-2`.
 */
export function headingAnchors(text: string): string[] {
	const seen = new Map<string, number>();
	return headings(text.split("\n")).map(({ title }) => {
		const anchor = title
			.toLowerCase()
			.replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
			.replace(/\s/g, "-");
		const count = seen.get(anchor) ?? 0;
		seen.set(anchor, count + 1);
		return count === 0 ? anchor : `${anchor}-${count}`;
	});
}

/** The refusals of the patterns on one `line` of the body, `title` when it is the first heading's line. */
function lineProblems(line: BodyLine, title: boolean): RuleProblem[] {
	const prose = line.prose;
	if (prose === undefined) {
		return [];
	}
	const whole = line.text.trim();
	/** The text of the line under the `match` of a pattern in the prose, any code it masked included. */
	const under = (match: RegExpMatchArray) => line.text.slice(match.index, (match.index ?? 0) + match[0].length);
	const found: RuleProblem[] = [];
	const label = LABELS.get(LABEL.exec(prose)?.[1]?.toLowerCase() ?? "");
	if (label !== undefined) {
		found.push(refusal(line, whole, label));
	}
	if (TAG_LINE.test(prose)) {
		found.push(refusal(line, whole, TAG_LINE_BROKEN));
	}
	for (const image of prose.matchAll(IMAGE)) {
		if (BADGE.test(image[1] ?? "")) {
			const broken: Broken = {
				rule: "meta-line",
				problem: "a badge image outside the front matter",
				fix: `remove the image; ${PRINCIPLE}`,
			};
			found.push(refusal(line, under(image), broken));
		}
	}
	for (const number of prose.matchAll(NUMBER)) {
		if (!standing(prose, number, title)) {
			found.push(refusal(line, number[0], bareNumber(number[0])));
		}
	}
	if (CHECK_BOX.test(prose)) {
		found.push(refusal(line, whole, { rule: "progress-marker", problem: "a check box in the body", fix: PROGRESS }));
	}
	if (PHASE.test(prose)) {
		found.push(refusal(line, whole, { rule: "progress-marker", problem: "a phase marker in the body", fix: PROGRESS }));
	}
	for (const branch of prose.matchAll(BRANCH)) {
		const fix = "remove it; Git and the job's record name the branch, and a file path goes in inline code";
		found.push(refusal(line, under(branch), { rule: "branch-name", problem: "a branch name in the body", fix }));
	}
	return found;
}

/** Whether the ticket number `found` in `prose` may stand: written as `(FNNN)`, or the title's own after its marks. */
function standing(prose: string, found: RegExpMatchArray, title: boolean): boolean {
	const at = found.index ?? 0;
	const end = at + found[0].length;
	return (prose[at - 1] === "(" && prose[end] === ")") || (title && TITLE_MARKS.test(prose.slice(0, at)));
}

/** What a ticket number `number` that stands bare breaks, and its fix. */
function bareNumber(number: string): Broken {
	return {
		rule: "bare-number",
		problem: "a ticket number not written as (FNNN)",
		fix: `write it as (${number}) after a sentence that says what that ticket is, or remove it`,
	};
}

/**
 * The refusal of a body of more than `MOST_WORDS` words, at the line of its first word over them; the words of the
 * fenced code blocks and of `## Acceptance` do not count.
 */
function lengthProblems(lines: readonly BodyLine[], body: readonly string[]): RuleProblem[] {
	const skipped = sectionNamed(body, ACCEPTANCE);
	let words = 0;
	let over: BodyLine | undefined;
	for (const [index, line] of lines.entries()) {
		const accepted = skipped !== undefined && index >= skipped.start && index < skipped.end;
		if (line.prose === undefined || accepted) {
			continue;
		}
		words += line.text.split(/\s+/).filter((word) => WORD.test(word)).length;
		over ??= words > MOST_WORDS ? line : undefined;
	}
	if (over === undefined) {
		return [];
	}
	const problem = `the body holds ${words} words, over the limit of ${MOST_WORDS} without its front matter, fenced code and ## ${ACCEPTANCE}`;
	return [
		refusal(over, over.text.trim(), { rule: "too-long", problem, fix: "split into two tickets or a survey ticket" }),
	];
}

/** The refusals of a `## Scope` or a `## Out of scope` whose top-level list items are outside the register's bounds. */
function countProblems(lines: readonly BodyLine[], body: readonly string[]): RuleProblem[] {
	return ITEM_BOUNDS.flatMap(({ section, least, most, fix }) => {
		const found = sectionNamed(body, section);
		const heading = found === undefined ? undefined : lines[found.start];
		if (found === undefined || heading === undefined) {
			return [];
		}
		const inside = lines.slice(found.start + 1, found.end);
		const items = inside.filter((line) => line.prose !== undefined && ITEM.test(line.prose)).length;
		if (items >= least && items <= most) {
			return [];
		}
		const problem = `## ${section} holds ${items} list item${items === 1 ? "" : "s"}, outside the bound of ${least} to ${most}`;
		return [refusal(heading, heading.text.trim(), { rule: "item-count", problem, fix })];
	});
}
