// The generated sections of the docs (A-084, T-02, T-10): one table of every section that code writes into a file of the
// package, by its marker, its file, the heading it stands under and its text, so that one test compares each with the
// code and one rewrite writes each (test/doc-sections.test.ts, test/rewrite-doc-sections.ts); one module, since a
// section that a second place made could drift from it (T-25 (1)). A section stands between `<!-- <name>:begin -->` and
// `<!-- <name>:end -->`, as the command lists and the limit registry did before, but for the ticket template's comment
// under `## Acceptance`, which has no markers, since `limen ticket check` refuses every other line of that section. Each
// section is laid out within the registry's line width (T-10), and a table whose rows would be wider is a list. A fact
// with a one-line meaning keeps that line beside its constant, in its own module; this module only lays the facts out.
// Pure functions with no I/O: the test and the rewrite read and write the files. Only those two import this module, so
// its imports of seat/, which the npm package does not ship, load nowhere else.
import { alertEvents } from "../seat/alerts.ts";
import { EGRESS_HOST_PATTERNS, EGRESS_HOSTS } from "../seat/egress.ts";
import { docsSections } from "./help.ts";
import { FAILURE_KIND_MEANINGS, FAILURE_KINDS, type FailureKind } from "./job/record.ts";
import { LIMITS, limitTable } from "./limit-registry.ts";
import { SHARED_CODES } from "./operation.ts";
import {
	EXIT_CODE_MEANINGS,
	EXIT_CODES,
	FINAL_LINE_KEYS,
	LimenError,
	OUTCOME_CLASSES,
	type OutcomeClass,
} from "./outcome.ts";
import { REQUIREMENTS, type Requirement } from "./platform/requirements.ts";
import { LIMIT_KEY_MEANINGS } from "./project/limits.ts";
import { MODULE_SUMMARIES, MODULES, type Module } from "./project/modules.ts";
import { ANY_DEPTH, OWNER_FOLDERS, ROOT_FILES } from "./project/owner-files.ts";
import { type Entry, REGISTRY } from "./registry.ts";
import { QUESTION_FAILURE_MEANINGS } from "./research/requests.ts";
import { type Hook, hookSet } from "./runtime/hook-set.ts";
import { ACCEPTANCE_FORMS, ACCEPTANCE_RULES, type AcceptanceForm } from "./spec/acceptance.ts";
import { wrappedView } from "./word-cut.ts";

/**
 * One generated section: its marker's name, the file of the package that holds it, the heading it stands under, and
 * its text. `unmarked` gives the text before and after a section that has no markers.
 */
export type DocSection = {
	readonly marker: string;
	readonly file: string;
	readonly heading: string;
	readonly text: () => string;
	readonly unmarked?: { readonly before: string; readonly after: string };
};

/** What stands before and after the text of `section` in its file. */
function bounds(section: DocSection): { readonly begin: string; readonly end: string } {
	if (section.unmarked !== undefined) {
		return { begin: section.unmarked.before, end: section.unmarked.after };
	}
	return { begin: `<!-- ${section.marker}:begin -->\n`, end: `<!-- ${section.marker}:end -->` };
}

/** The offsets of the text of `section` in `text`, a file's text, or undefined unless its bounds stand there once. */
function offsets(text: string, section: DocSection): { readonly start: number; readonly stop: number } | undefined {
	const { begin, end } = bounds(section);
	const at = text.indexOf(begin);
	if (at < 0 || text.indexOf(begin, at + 1) >= 0) {
		return undefined;
	}
	const start = at + begin.length;
	const stop = text.indexOf(end, start);
	return stop < 0 ? undefined : { start, stop };
}

/** The text `text`, a file's text, holds as `section` now, or undefined when it holds no such section once. */
export function sectionIn(text: string, section: DocSection): string | undefined {
	const found = offsets(text, section);
	return found === undefined ? undefined : text.slice(found.start, found.stop);
}

/**
 * `text`, a file's text, with `section` written from the code; DOC_SECTION_MISSING (exit code 5) when its bounds do
 * not stand there once, since only a person moves a section.
 */
export function withSection(text: string, section: DocSection): string {
	const found = offsets(text, section);
	if (found === undefined) {
		throw new LimenError({
			class: "internal",
			code: "DOC_SECTION_MISSING",
			message: `${section.file} does not hold the section ${section.marker} once; put its markers back under ${section.heading}`,
			next: null,
		});
	}
	return `${text.slice(0, found.start)}${section.text()}${text.slice(found.stop)}`;
}

/** `word` as inline code. */
const code = (word: string): string => `\`${word}\``;

/** `words` joined as a sentence lists them: `a`, `a and b`, `a, b and c`. */
function listed(words: readonly string[]): string {
	return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** `lines` as a section's text, each line laid out within the registry's line width and the text ending in a newline. */
function laidOut(lines: readonly string[]): string {
	return `${wrappedView(lines.join("\n"))}\n`;
}

/**
 * The exit codes, each with its class and what the class means, then the keys of the final line in their order (T-02,
 * src/outcome.ts).
 */
export function exitCodeText(
	codes: Readonly<Record<OutcomeClass, number>> = EXIT_CODES,
	meanings: Readonly<Record<OutcomeClass, string>> = EXIT_CODE_MEANINGS,
	keys: typeof FINAL_LINE_KEYS = FINAL_LINE_KEYS,
): string {
	const items = OUTCOME_CLASSES.map((name) => `- ${codes[name]} ${code(name)}: ${meanings[name]}`);
	const optional = keys.filter((key) => key.optional).map((key) => code(key.key));
	const keyLine = `The final line is JSON with the keys ${listed(keys.map((key) => code(key.key)))}, in this order`;
	return laidOut([
		...items,
		"",
		optional.length === 0 ? `${keyLine}.` : `${keyLine}; a line may leave out ${listed(optional)}.`,
	]);
}

/**
 * The codes every command can end with, then the codes of class refused and usage that each command's own path throws,
 * as its registry entry declares them (T-28 (1), src/registry.ts, src/operation.ts).
 */
export function refusalText(registry: readonly Entry[] = REGISTRY, shared: readonly string[] = SHARED_CODES): string {
	const items = registry.map((entry) => {
		const codes = entry.refuses.length === 0 ? "none of its own" : entry.refuses.map(code).join(", ");
		return `- ${code(`limen ${entry.name}`)}: ${codes}`;
	});
	const lead = "Each command's own codes of the classes `refused` and `usage`, as its registry entry declares them:";
	return laidOut([`Every command can end with ${listed(shared.map(code))}.`, "", lead, "", ...items]);
}

/** The failure kinds of a job, then the kinds a research question adds, each with what it means (A-016 (1)). */
export function failureKindText(
	kinds: readonly FailureKind[] = FAILURE_KINDS,
	meanings: Readonly<Record<FailureKind, string>> = FAILURE_KIND_MEANINGS,
	research: Readonly<Record<string, string>> = QUESTION_FAILURE_MEANINGS,
): string {
	const items = kinds.map((kind) => `- ${code(kind)}: ${meanings[kind]}`);
	const own = Object.entries(research).map(([kind, meaning]) => `- ${code(kind)}: ${meaning}`);
	return laidOut([...items, "", "A research question also fails with these kinds:", "", ...own]);
}

/** Each form of a criterion's line in a block, with what it means under it, as the section and the template show it. */
function formLines(forms: readonly AcceptanceForm[], indent: string): string[] {
	return forms.flatMap(({ form, means }) => [form, `${indent}${means}`]);
}

/** The grammar of `## Acceptance` (A-031 (1), src/spec/acceptance.ts): its forms in a block, then its rules. */
export function acceptanceText(
	forms: readonly AcceptanceForm[] = ACCEPTANCE_FORMS,
	rules: readonly string[] = ACCEPTANCE_RULES,
): string {
	return laidOut([
		"One criterion per line, each a list item with an ID and a type, in one of these forms:",
		"",
		"```text",
		...formLines(forms, "      "),
		"```",
		"",
		...rules.map((rule) => `- ${rule}`),
	]);
}

/**
 * The comment of the ticket template's `## Acceptance` (R-063 Decision 9): the same grammar, which `limen ticket check`
 * refuses as filler, so a ticket keeps it only until its criteria are written. It ends with no newline, as the text
 * between the heading and the next section.
 */
export function templateCommentText(
	forms: readonly AcceptanceForm[] = ACCEPTANCE_FORMS,
	rules: readonly string[] = ACCEPTANCE_RULES,
): string {
	const lines = [
		"<!-- Replace this comment with one criterion per line, in one of these forms:",
		...formLines(forms, "    "),
		...rules,
		"limen ticket check refuses this comment too. -->",
	];
	return wrappedView(lines.join("\n"));
}

/** The system tools Limen declares, each with what it needs of it (T-12 (2), src/platform/requirements.ts). */
export function requirementText(requirements: readonly Requirement[] = REQUIREMENTS): string {
	return laidOut(requirements.map(({ tool, about }) => `- ${code(tool)}: ${about}`));
}

/**
 * The keys of the limits file, each with what it holds, and for a key that sets a limit of the registry, that limit,
 * which gives its default and its value in the limit registry below (src/project/limits.ts, src/limit-registry.ts).
 */
export function limitKeyText(meanings: Readonly<Record<string, string>> = LIMIT_KEY_MEANINGS): string {
	return laidOut(
		Object.entries(meanings).map(([key, meaning]) => {
			const limit = LIMITS.find(({ ownerKey }) => ownerKey === key);
			return `- ${code(key)}: ${meaning}${limit === undefined ? "" : `; default: the limit ${code(limit.id)}`}`;
		}),
	);
}

/** The modules, each off by default, with what it gives (G1.10, src/project/modules.ts). */
export function moduleText(summaries: Readonly<Record<Module, string>> = MODULE_SUMMARIES): string {
	return laidOut(MODULES.map((module) => `- ${code(module)}: ${summaries[module]}`));
}

/** The owner files by their three shapes (gate 2 §2, src/project/owner-files.ts). */
export function ownerFileText(
	folders: readonly string[] = OWNER_FOLDERS,
	rootFiles: readonly string[] = ROOT_FILES,
	anyDepth: ReadonlySet<string> = ANY_DEPTH,
): string {
	return laidOut([
		`- every path under ${listed(folders.map((folder) => code(`${folder}/`)))}`,
		`- ${listed(rootFiles.map(code))} at the project's root`,
		`- every ${listed([...anyDepth].map(code))} at any depth`,
	]);
}

/** A kind of session, as the hook section names it, and the hooks it loads in their order. */
export type HookSession = { readonly label: string; readonly hooks: readonly Hook[] };
/** The kinds of session the hook set knows (src/runtime/hook-set.ts), each with its hooks. */
export const HOOK_SESSIONS: readonly HookSession[] = [
	{ label: "the coordinator", hooks: hookSet({ session: "coordinator" }) },
	{ label: "a job", hooks: hookSet({ session: "job", member: false }) },
	{ label: "a group's member job", hooks: hookSet({ session: "job", member: true }) },
	{ label: "a research run", hooks: hookSet({ session: "research" }) },
];

/** The hooks each kind of session loads, in the order Pi loads them (R-044, src/runtime/hook-set.ts). */
export function hookText(sessions: readonly HookSession[] = HOOK_SESSIONS): string {
	return laidOut(sessions.map(({ label, hooks }) => `- ${label}: ${hooks.map(code).join(", ")}`));
}

/** The seat's alert events, each with its line and what it is (A-066, seat/alerts.ts). */
export function alertText(
	events: ReadonlyArray<{ readonly line: string; readonly about: string }> = alertEvents(),
): string {
	return laidOut(events.map(({ line, about }) => `- ${code(line)}: ${about}`));
}

/** The hosts the egress proxy tunnels to, then the patterns of the other hosts it tunnels to (B2c, seat/egress.ts). */
export function egressText(
	hosts: readonly string[] = EGRESS_HOSTS,
	patterns: readonly RegExp[] = EGRESS_HOST_PATTERNS,
): string {
	return laidOut([
		...hosts.map((host) => `- ${code(host)}`),
		...patterns.map(({ source }) => `- pattern ${code(source)}`),
	]);
}

/** A section between the markers named `marker` in `file`, under `heading`. */
function marked(marker: string, file: string, heading: string, text: () => string): DocSection {
	return { marker, file, heading, text };
}

/** Every generated section, by file in the order each file holds them. */
export const DOC_SECTIONS: readonly DocSection[] = [
	marked("exit-codes", "docs/commands.md", "## Exit codes and the final line", () => exitCodeText()),
	marked("refusals", "docs/commands.md", "### Refusal codes", () => refusalText()),
	marked("registry:public", "docs/commands.md", "## Command list", () => laidOut([docsSections().public.trimEnd()])),
	marked("registry:internal", "docs/commands.md", "## Internal commands", () =>
		laidOut([docsSections().internal.trimEnd()]),
	),
	marked("acceptance", "docs/jobs.md", "### Ticket acceptance", () => acceptanceText()),
	marked("failure-kinds", "docs/jobs.md", "### Job states", () => failureKindText()),
	marked("requirements", "docs/setup.md", "## Requirements", () => requirementText()),
	marked("limits-file", "docs/setup.md", "### Limits file", () => limitKeyText()),
	marked("limits", "docs/setup.md", "### Limit registry", () => laidOut([limitTable().trimEnd()])),
	marked("modules", "docs/setup.md", "### Modules", () => moduleText()),
	marked("owner-files", "docs/setup.md", "### Owner files", () => ownerFileText()),
	marked("hooks", "docs/setup.md", "### Hooks", () => hookText()),
	marked("alerts", "docs/seat/README.md", "## Alerts", () => alertText()),
	marked("egress", "docs/seat/README.md", "## Egress", () => egressText()),
	{
		marker: "ticket-template-acceptance",
		file: "templates/spec/features/_template/ticket.md",
		heading: "## Acceptance",
		text: () => templateCommentText(),
		unmarked: { before: "## Acceptance\n\n", after: "\n\n## Notes" },
	},
];
