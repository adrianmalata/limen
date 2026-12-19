// A ticket's `## Acceptance` (A-031 (1), T-06, T-12 (1)): its line grammar, its one parser, on top of the one section
// reader (src/spec/sections.ts, T-25), and its one writer of a criterion. The grammar is `ACCEPTANCE_FORMS` and
// `ACCEPTANCE_RULES` below, one criterion per line, each a list item with an ID and a type (R-063 Decision 1): its one
// source, from which the ticket template's comment and the section of docs/jobs.md are generated (src/doc-sections.ts,
// A-084). Every other line is refused, the template's comment among them, so no filler stays (Decision 3). A refusal is
// a problem with its rule, `ticket.acceptance-<rule>`, its line in the ticket's text and its fix; the parser goes on
// after a refused line, so each one is named. There is no count limit (T-10: Acceptance excluded). Beside the grammar
// stand the two fixed judgments Limen adds to every review (A-031 (5)), whose IDs no ticket can hold, the criteria a
// review asks, the ID and the default time limit of the project's gate command, which Limen runs after a ticket's
// Checks (A-031 (3), (6), R-159), and a survey ticket's criteria, which `limen ticket new --survey` writes and a job's
// task reads (T-34 (2), R-157, R-182). Its quote of a refused fragment is the one that T-22's rules quote by too
// (src/spec/ticket-rules.ts). It imports only the section reader and the registry of limits.
import { limitValue } from "../limit-registry.ts";
import { sectionNamed } from "./sections.ts";

/** A criterion's ID: `AC-` and a positive integer with no leading zero; the record's reader checks it too. */
export const CRITERION_ID = /^AC-[1-9]\d*$/;

/** One form of a criterion's line and what a criterion of that form means. */
export type AcceptanceForm = { readonly form: string; readonly means: string };
/**
 * The forms of a criterion's line, each with what it means (R-063 Decision 1), and the rules every line keeps: the one
 * text of the grammar, which the template's comment and docs/jobs.md show; `ticketAcceptance` reads the same forms by
 * its patterns below, and a test of each form keeps the two together (test/spec/acceptance.test.ts).
 */
export const ACCEPTANCE_FORMS: readonly AcceptanceForm[] = [
	{ form: "- AC-<n> Check: `<command>`", means: "passes when the command exits 0 within Limen's default time limit" },
	{
		form: "- AC-<n> Check [timeout: <minutes>m]: `<command>`",
		means: "the same, within its own time limit, which has no upper bound",
	},
	{ form: "- AC-<n> Judgment: <criterion>", means: "judged by the reviewer" },
	{
		form: "- AC-<n> Judgment [paths: <path>, …]: <criterion>",
		means: "judged by the reviewer, and again only when a change touches those paths; a folder ends in /, no glob",
	},
];
export const ACCEPTANCE_RULES: readonly string[] = [
	"`<n>` is a positive integer with no leading zero, and each ID stands once.",
	"The command is one backtick span with nothing after it.",
	"Blank lines may stand between the items; `limen ticket check` refuses every other line.",
	"A section holds any number of criteria.",
];

/**
 * One criterion as the job's record keeps it (R-063 Decision 13): a Check's text is its command, and a Judgment's its
 * criterion; a Check may have its time limit in minutes, and a Judgment the paths of its scope, a folder ending in `/`.
 */
export type Criterion =
	| { readonly id: string; readonly kind: "check"; readonly text: string; readonly timeoutMinutes?: number }
	| { readonly id: string; readonly kind: "judgment"; readonly text: string; readonly paths?: readonly string[] };

/**
 * The fixed judgment every review asks (A-031 (5), R-064 Decision 3), with no scope, so it is judged every time
 * (T-06); its ID is no ticket's, since a ticket's IDs are `AC-<n>`.
 */
export const TESTS_JUDGMENT: Criterion = {
	id: "AC-tests",
	kind: "judgment",
	text: "No existing test was removed or weakened unless the ticket requires it.",
};
/** The fixed judgment a review asks when the reviewed diff touches `docs/`, scoped to that folder (T-06). */
export const DOCS_JUDGMENT: Criterion = {
	id: "AC-docs",
	kind: "judgment",
	text: "The `docs/` changes describe what the ticket requires; no requirement was weakened or removed to fit the code unless the ticket requires it.",
	paths: ["docs/"],
};
/** The IDs of the fixed judgments, which a reviewer's record alone may hold (R-064 Decision 12 (8)). */
export const FIXED_IDS: readonly string[] = [TESTS_JUDGMENT.id, DOCS_JUDGMENT.id];

/** The file a survey ticket's job writes in the ticket's folder, its answer (T-34 (2), D-215). */
const SURVEY_NOTES = "notes.md";

/**
 * The criteria of the survey ticket numbered `code` (T-34 (2), D-224 (6)): a Check that its folder holds a non-empty
 * notes file, by its number in any lane, since the folder moves from `planned/` to `active/` while a job runs and no
 * variable names it, and `*` reaches no `done/<YYYY-MM>/`; no match, or two, fail in `sh`. Then a Judgment on the
 * answers, with no scope, since a scope path holds no glob (R-063 Decision 1).
 */
export function surveyCriteria(code: string): readonly Criterion[] {
	return [
		{ id: "AC-1", kind: "check", text: `test -s spec/features/*/${code}-*/${SURVEY_NOTES}` },
		{ id: "AC-2", kind: "judgment", text: "The notes answer the ticket's questions." },
	];
}

/**
 * Whether `criteria` are those of a survey ticket numbered `code`: they hold both criteria that `limen ticket new
 * --survey` writes for it, each line as the grammar writes it, since a survey ticket has no other mark (T-34 (2),
 * R-157 Decision (3)).
 */
export function isSurvey(code: string, criteria: readonly Criterion[]): boolean {
	const lines = new Set(criteria.map(criterionLine));
	return surveyCriteria(code).every((criterion) => lines.has(criterionLine(criterion)));
}

/**
 * The ID of the project's gate command in a criteria run, after the ticket's Checks (A-031 (6), R-159 Decision 8): it
 * stands only in the runs, never in a record's `criteria`, so no ticket can hold it.
 */
export const GATE_ID = "AC-gate";
/**
 * The time limit of a Check without `[timeout: <m>m]`, and of the gate (A-031 (3), R-159 Decision 7): a code constant, a
 * mechanic the owner does not set (T-03); a Check's own limit has no upper bound, since tickets come from main.
 */
export const CHECK_TIMEOUT_MINUTES = limitValue("check-minutes");

/**
 * The criteria of `criteria` that a review asks (R-064 Decision 2): its judgments, since Limen runs each Check itself
 * (A-031 (3), T-06: every Judgment ID has an answer); none for a record with no criteria.
 */
export function askedJudgments(criteria: readonly Criterion[] | undefined): Criterion[] {
	return (criteria ?? []).filter((criterion) => criterion.kind === "judgment");
}

/** The rules a section or a line of it can break, each the code `ticket.acceptance-<rule>` (Decision 3). */
export type AcceptanceRule =
	| "missing"
	| "empty"
	| "untyped"
	| "duplicate-id"
	| "bad-command"
	| "bad-timeout"
	| "bad-path";

/** A refusal of the section: its rule's code, its line in the ticket's text from 1, what is wrong, and the fix. */
export type AcceptanceProblem = {
	readonly code: `ticket.acceptance-${AcceptanceRule}`;
	readonly line: number;
	readonly problem: string;
	readonly fix: string;
};

/** What the parser read: every criterion of a section it takes, or every problem of one it refuses. */
export type Acceptance =
	| { readonly valid: true; readonly criteria: readonly Criterion[] }
	| { readonly valid: false; readonly problems: readonly AcceptanceProblem[] };

const SECTION = "Acceptance";
/** The two forms of a criterion, which a fix names. */
const GRAMMAR = "- AC-<n> Check: `<command>` or - AC-<n> Judgment: <criterion>";
/** A list item with a word and a type: the ID, the type, its bracket when it has one, and what follows the colon. */
const ITEM = /^- (\S+) (Check|Judgment)( \[[^\]]*\])?:(.*)$/;
/** A bracket's key and value. */
const BRACKET = /^ \[(timeout|paths): (.*)\]$/;
/** A time limit: a positive whole number of minutes with no leading zero, and `m`. */
const MINUTES = /^([1-9]\d*)m$/;
/** A command: one backtick span with no backtick inside it, and nothing after it. */
const SPAN = /^`([^`]+)`$/;
/** The characters of a glob, which a scope path does not hold (Decision 1). */
const GLOB = /[*?[\]{}]/;
/** The longest part of a line a problem quotes. */
const QUOTED = limitValue("ticket-quote-characters");

/** The criteria of the first `## Acceptance` section of a ticket's `text`, or each problem of it (A-031 (1)). */
export function ticketAcceptance(text: string): Acceptance {
	const lines = text.split("\n");
	const section = sectionNamed(lines, SECTION);
	if (section === undefined) {
		const fix = `add a ## Acceptance section with one criterion per line: ${GRAMMAR}`;
		return { valid: false, problems: [problemOf("missing", 1, "the ticket has no ## Acceptance section", fix)] };
	}
	const criteria: Criterion[] = [];
	const problems: AcceptanceProblem[] = [];
	const lineOf = new Map<string, number>();
	for (let index = section.start + 1; index < section.end; index += 1) {
		const line = (lines[index] ?? "").replace(/[ \t\r]+$/, "");
		if (line === "") {
			continue;
		}
		const read = lineCriterion(line, index + 1);
		if (!("id" in read)) {
			problems.push(read);
			continue;
		}
		const first = lineOf.get(read.id);
		if (first !== undefined) {
			const fix = "give this criterion an ID that no other line of the section has";
			problems.push(problemOf("duplicate-id", index + 1, `${read.id} is also the ID of line ${first}`, fix));
			continue;
		}
		lineOf.set(read.id, index + 1);
		criteria.push(read);
	}
	if (problems.length > 0) {
		return { valid: false, problems };
	}
	if (criteria.length === 0) {
		const fix = `write one criterion per line: ${GRAMMAR}`;
		return { valid: false, problems: [problemOf("empty", section.start + 1, "## Acceptance holds no criterion", fix)] };
	}
	return { valid: true, criteria };
}

/** The line of `criterion` in the grammar, without the list's `- `: what a ticket holds and `limen show` prints. */
export function criterionLine(criterion: Criterion): string {
	if (criterion.kind === "check") {
		const timeout = criterion.timeoutMinutes === undefined ? "" : ` [timeout: ${criterion.timeoutMinutes}m]`;
		return `${criterion.id} Check${timeout}: \`${criterion.text}\``;
	}
	const paths = criterion.paths === undefined ? "" : ` [paths: ${criterion.paths.join(", ")}]`;
	return `${criterion.id} Judgment${paths}: ${criterion.text}`;
}

/** The one text of a problem, its rule first, that `ticket check`, spawn and `limen migrate` print after its place. */
export function acceptanceMessage(problem: AcceptanceProblem): string {
	return `${problem.code}: ${problem.problem}; fix: ${problem.fix}`;
}

/** The problem of `rule` at `line`. */
function problemOf(rule: AcceptanceRule, line: number, problem: string, fix: string): AcceptanceProblem {
	return { code: `ticket.acceptance-${rule}`, line, problem, fix };
}

/**
 * `text` in quotes, cut after `QUOTED` characters with a visible `…`: the one form of the fragment a ticket check's
 * refusal quotes, T-22's rules too (src/spec/ticket-rules.ts).
 */
export function quoted(text: string): string {
	const points = [...text];
	return `"${points.length > QUOTED ? `${points.slice(0, QUOTED - 1).join("")}…` : text}"`;
}

/** The criterion of `line`, the line `number` of the section with no trailing blanks, or its problem. */
function lineCriterion(line: string, number: number): Criterion | AcceptanceProblem {
	if (!line.startsWith("- ")) {
		return problemOf("untyped", number, `${quoted(line)} is ${notAnItem(line)}`, notAnItemFix(line));
	}
	const [, id = "", kind = "", bracket, rest = ""] = ITEM.exec(line) ?? [];
	if (kind === "") {
		return problemOf("untyped", number, `${quoted(line)} is no criterion`, `write it as ${GRAMMAR}, or remove it`);
	}
	if (!CRITERION_ID.test(id)) {
		const fix = "number it AC-<n>, with n a positive integer with no leading zero";
		return problemOf("untyped", number, `${quoted(id)} is no criterion ID`, fix);
	}
	const content = rest.trim();
	return kind === "Check" ? checkOf(id, bracket, content, number) : judgmentOf(id, bracket, content, number);
}

/** What a line that is no list item of the grammar is. */
function notAnItem(line: string): string {
	if (line.startsWith("<!--")) {
		return "an HTML comment, not a criterion";
	}
	return /^\s/.test(line) ? "an indented line: a nested item or a continuation" : "no criterion";
}

/** The fix of a line that is no list item of the grammar. */
function notAnItemFix(line: string): string {
	if (line.startsWith("<!--")) {
		return `replace it with criteria, one per line: ${GRAMMAR}`;
	}
	return /^\s/.test(line)
		? "write each criterion whole on one line of its own, with no item nested under it"
		: `write it as ${GRAMMAR}, or remove it`;
}

/** The key and value of `bracket`, ` [key: value]`, or undefined for any other bracket. */
function bracketOf(bracket: string): { readonly key: string; readonly value: string } | undefined {
	const [, key, value = ""] = BRACKET.exec(bracket) ?? [];
	return key === undefined ? undefined : { key, value };
}

/** The Check `id` of the line `number`, with its bracket and what follows its colon, or its problem. */
function checkOf(
	id: string,
	bracket: string | undefined,
	content: string,
	number: number,
): Criterion | AcceptanceProblem {
	let timeoutMinutes: number | undefined;
	if (bracket !== undefined) {
		const read = bracketOf(bracket);
		if (read?.key !== "timeout") {
			const fix = "give a Check only [timeout: <minutes>m], or no bracket";
			return problemOf("untyped", number, `${id} Check has the bracket ${quoted(bracket.trim())}`, fix);
		}
		const minutes = Number(MINUTES.exec(read.value)?.[1]);
		if (!Number.isSafeInteger(minutes)) {
			const fix = "write it as [timeout: <minutes>m], with minutes a positive whole number";
			return problemOf("bad-timeout", number, `${id} has the time limit ${quoted(read.value)}`, fix);
		}
		timeoutMinutes = minutes;
	}
	const command = SPAN.exec(content)?.[1];
	if (command === undefined || command.trim() === "") {
		const fix = "write the command as one backtick span with no backtick inside it, and nothing after it";
		return problemOf("bad-command", number, `${id} Check has no command in ${quoted(content)}`, fix);
	}
	return { id, kind: "check", text: command, ...(timeoutMinutes === undefined ? {} : { timeoutMinutes }) };
}

/** The Judgment `id` of the line `number`, with its bracket and what follows its colon, or its problem. */
function judgmentOf(
	id: string,
	bracket: string | undefined,
	content: string,
	number: number,
): Criterion | AcceptanceProblem {
	let paths: string[] | undefined;
	if (bracket !== undefined) {
		const read = bracketOf(bracket);
		if (read?.key !== "paths") {
			const fix = "give a Judgment only [paths: <path>, …], or no bracket";
			return problemOf("untyped", number, `${id} Judgment has the bracket ${quoted(bracket.trim())}`, fix);
		}
		paths = read.value.split(",").map((path) => path.trim());
		const wrong = paths.map(scopePathProblem).find((problem) => problem !== undefined);
		if (wrong !== undefined) {
			const fix =
				"name each path from the repository's root, with no leading /, no .. and no glob; end a folder with /";
			return problemOf("bad-path", number, `${id} names ${wrong}`, fix);
		}
	}
	if (content === "") {
		return problemOf("untyped", number, `${id} Judgment has no criterion`, "write the criterion after Judgment:");
	}
	return { id, kind: "judgment", text: content, ...(paths === undefined ? {} : { paths }) };
}

/**
 * What is wrong with the scope path `path`, or undefined when it is a path of the repository in its own form, as a
 * diff names one: relative, with no `..`, no glob and no empty or `.` part; a trailing `/` makes it a folder.
 */
function scopePathProblem(path: string): string | undefined {
	if (path === "") {
		return "an empty path";
	}
	if (path.startsWith("/")) {
		return `the path ${quoted(path)}, which starts with /`;
	}
	if (GLOB.test(path)) {
		return `the path ${quoted(path)}, which holds a glob`;
	}
	const parts = (path.endsWith("/") ? path.slice(0, -1) : path).split("/");
	if (parts.includes("..")) {
		return `the path ${quoted(path)}, which climbs with ..`;
	}
	return parts.some((part) => part === "" || part === ".")
		? `the path ${quoted(path)}, which has an empty or . part`
		: undefined;
}
