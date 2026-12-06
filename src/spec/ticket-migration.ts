// The tickets step of `limen migrate` (R-140, D-198, T-12 (1)): it brings every ticket file that HEAD tracks in the
// four lanes to the narrow front matter of src/spec/front-matter.ts, in one commit of those files and of the board they
// generate, which an older board written by hand does not take (R-066 Decision (7) (c), R-164). A planned
// ticket with no front matter gets one, written by the one writer, with `opened:` the committer day of the oldest
// commit that changed the file at its path, so it keeps the age it has (R-140 Decision 1); a done or dropped one stays
// without, as history (R-061 Decision 4, z. 10). In every lane a byte-order mark at the start goes, every CRLF or CR
// becomes LF, a value or item in matching quotes that the parser reads the same with none loses them, and an inline
// list of such items becomes a block list; any other shape the parser refuses cannot be converted. The plan only reads.
// A run with a ticket it cannot convert, or with a ticket file the checkout changes, refuses before the migration
// writes anything, so no project is half migrated (T-01, R-140 Decision 1); the commit goes the close's way
// (`commitOnHead`, src/spec/lanes.ts, T-25 (1)), with the trailer by which the coverage rule covers it (D-182 (2)),
// before the job steps' first write (R-140 Decision 3).
import { stateChanged } from "../operation.ts";
import { type Refusal, refused } from "../outcome.ts";
import { commandTrailer } from "../project/coverage-rule.ts";
import {
	blobText,
	dirtyPaths,
	firstCommitDay,
	hasCommit,
	headCommit,
	isGitRepository,
	storeBlob,
	treeFiles,
} from "../project/git.ts";
import { type FrontMatter, frontMatterLine, frontMatterText, isTicketKey, parseFrontMatter } from "./front-matter.ts";
import { commitBehind, commitOnHead } from "./lanes.ts";
import { type Lane, ticketFileLane } from "./tickets.ts";

/** A line the step cannot convert: its number from 1 in the text with LF line endings, what is wrong, and the fix. */
export type TicketFault = { readonly line: number; readonly problem: string; readonly fix: string };

/** What the step makes of one ticket's text: nothing, a new text with each change, or the lines it cannot convert. */
export type TicketConversion =
	| { readonly kind: "same" }
	| { readonly kind: "changed"; readonly text: string; readonly changes: readonly string[] }
	| { readonly kind: "unconvertible"; readonly faults: readonly TicketFault[] };

/** A ticket file the step changes: its path from the root, its mode in HEAD, its new text, and each change. */
export type ChangedTicket = {
	readonly path: string;
	readonly mode: string;
	readonly text: string;
	readonly changes: readonly string[];
};

/**
 * The step's plan for the project at `root`. `tracked` is whether `root` is a Git repository, whose HEAD tracks the
 * ticket files; in any other the step does nothing. `head` is the HEAD the plan read, the parent of the step's commit,
 * null while the repository has no commit. `uncommitted` lists the ticket files of the lanes in which the checkout
 * differs from HEAD: changed, staged, deleted or untracked.
 */
export type TicketPlan = {
	readonly root: string;
	readonly tracked: boolean;
	readonly head: string | null;
	readonly changed: readonly ChangedTicket[];
	readonly unconvertible: ReadonlyArray<TicketFault & { readonly path: string }>;
	readonly uncommitted: readonly string[];
};

/** The folder of the ticket lanes, from the project's root. */
const FEATURES = "spec/features";
/** The modes of a regular file in a Git tree; any other blob of a ticket's place is a link. */
const REGULAR: readonly string[] = ["100644", "100755"];
/** The subject of the step's commit. */
const SUBJECT = "Migrate tickets to the narrow front matter";
/** The command that runs the step again, the `next` of a failure that a run again mends. */
const AGAIN = "limen migrate";
const BOM = "\u{FEFF}";
/** The character a byte that is not UTF-8 reads as, which writing the text back would keep in the byte's place. */
const NOT_UTF8 = "\u{FFFD}";
/** A value in quotes of one kind, with nothing but spaces after the closing one. */
const QUOTED_VALUE = /^(["'])(.*)\1[ \t]*$/;
/** An inline list, with nothing but spaces after its closing bracket. */
const INLINE_LIST = /^\[(.*)\][ \t]*$/;
/** The first character of a value the step reads as quoted. */
const QUOTE = /^["']/;

/**
 * The step's plan for the project at `root`: each ticket file of the four lanes in HEAD's tree, in its order, with
 * what the step makes of it, and the ticket files the checkout changes. It reads the repository and writes nothing.
 */
export function planTicketMigration(root: string): TicketPlan {
	const none = { root, head: null, changed: [], unconvertible: [], uncommitted: [] };
	if (!isGitRepository(root)) {
		return { ...none, tracked: false };
	}
	const uncommitted = uncommittedTickets(root);
	if (!hasCommit(root)) {
		return { ...none, tracked: true, uncommitted };
	}
	const head = headCommit(root);
	const changed: ChangedTicket[] = [];
	const unconvertible: Array<TicketFault & { readonly path: string }> = [];
	for (const { path, mode, oid } of treeFiles(root, head, FEATURES)) {
		const lane = ticketFileLane(path);
		if (lane === undefined) {
			continue;
		}
		const conversion = REGULAR.includes(mode)
			? narrowTicket(blobText(root, oid), lane, () => firstCommitDay(root, path))
			: faultAt(1, "the ticket file is a symbolic link", "replace the link with the ticket's own text");
		if (conversion.kind === "changed") {
			changed.push({ path, mode, text: conversion.text, changes: conversion.changes });
		} else if (conversion.kind === "unconvertible") {
			unconvertible.push(...conversion.faults.map((fault) => ({ path, ...fault })));
		}
	}
	return { root, tracked: true, head, changed, unconvertible, uncommitted };
}

/** The ticket files of the lanes that `git status` lists in the checkout at `root`, sorted, each once. */
function uncommittedTickets(root: string): string[] {
	return [...new Set(dirtyPaths(root).paths.filter((path) => ticketFileLane(path) !== undefined))].sort();
}

/** A conversion that fails at one line. */
function faultAt(line: number, problem: string, fix: string): TicketConversion {
	return { kind: "unconvertible", faults: [{ line, problem, fix }] };
}

/**
 * What the step makes of the ticket `text` of `lane`. `opened` gives the day of a planned ticket's new front matter,
 * read only for such a ticket. The text it gives the parser reads with no refusal, and gives back unchanged.
 */
export function narrowTicket(text: string, lane: Lane, opened: () => string | undefined): TicketConversion {
	const changes: string[] = [];
	let narrow = text;
	if (narrow.startsWith(BOM)) {
		narrow = narrow.slice(BOM.length);
		changes.push("drop the byte-order mark");
	}
	if (narrow.includes("\r")) {
		narrow = narrow.replace(/\r\n?/g, "\n");
		changes.push("write every line ending as LF");
	}
	const front = parseFrontMatter(narrow);
	if (!front.present && lane === "planned") {
		const day = opened();
		if (day === undefined) {
			const fix = 'add a front matter with "opened: YYYY-MM-DD" before the heading';
			return faultAt(1, "no commit of HEAD's history changed the file at its path", fix);
		}
		narrow = `${frontMatterText([["opened", day]])}\n${narrow}`;
		changes.push(`add a front matter with opened: ${day}`);
	} else if (front.present) {
		const converted = narrowFrontMatter(narrow, front);
		if ("faults" in converted) {
			return { kind: "unconvertible", faults: converted.faults };
		}
		narrow = converted.text;
		changes.push(...converted.changes);
	}
	if (changes.length === 0) {
		return { kind: "same" };
	}
	const lossy = text.indexOf(NOT_UTF8);
	if (lossy >= 0) {
		const line = text.slice(0, lossy).split(/\r\n?|\n/).length;
		const fix = "save the file as UTF-8, and remove U+FFFD where the text means none";
		return faultAt(line, "the file holds U+FFFD, which a byte that is not UTF-8 reads as", fix);
	}
	return { kind: "changed", text: narrow, changes };
}

/** A line of a converted front matter, and the line of the text it comes from. */
type Converted = { readonly line: string; readonly from: number };
/** What the step makes of a front matter's lines: the lines, the changes, and the lines it cannot convert. */
type Conversion = { readonly lines: Converted[]; readonly changes: string[]; readonly faults: TicketFault[] };

/**
 * The text `text`, whose front matter `front` read, with its lines converted: written again by the one writer after
 * any line changed, its body as it was; or each line the step cannot convert. A line the parser still refuses once
 * the lines are converted counts as one it cannot convert, at the line it comes from, so only the shapes the step
 * knows are converted.
 */
function narrowFrontMatter(
	text: string,
	front: FrontMatter,
): { readonly text: string; readonly changes: readonly string[] } | { readonly faults: readonly TicketFault[] } {
	if (!front.closed) {
		return { faults: front.errors };
	}
	// The lines between the fences: the text before the body, less its opening fence and its closing one.
	const head = text.slice(0, text.length - front.body.length).split("\n");
	const converted = convertedLines(head.slice(1, head.at(-1) === "" ? -2 : -1));
	const again = parseFrontMatter(["---", ...converted.lines.map(({ line }) => line), "---", ""].join("\n"));
	const failed = new Set(converted.faults.map(({ line }) => line));
	const faults = [
		...converted.faults,
		...again.errors
			.map((error) => ({ ...error, line: converted.lines[error.line - 2]?.from ?? error.line }))
			.filter(({ line }) => !failed.has(line)),
	].sort((a, b) => a.line - b.line);
	if (faults.length > 0) {
		return { faults };
	}
	if (converted.changes.length === 0) {
		return { text, changes: [] };
	}
	return { text: `${frontMatterText(again.fields)}${front.body}`, changes: converted.changes };
}

/** The `middle` lines of a front matter, the first of them its second line, with each quoted value or list converted. */
function convertedLines(middle: readonly string[]): Conversion {
	const out: Conversion = { lines: [], changes: [], faults: [] };
	let list: string | undefined;
	for (const [index, line] of middle.entries()) {
		const number = index + 2;
		const read = frontMatterLine(line);
		if (read.kind === "pair" && isTicketKey(read.key) && /^["'[]/.test(read.value)) {
			convertPair(out, { key: read.key, value: read.value, line, number }, middle[index + 1]);
		} else if (read.kind === "item" && list !== undefined && QUOTE.test(read.value)) {
			convertItem(out, list, read.value, { line, number });
		} else {
			out.lines.push({ line, from: number });
		}
		if (read.kind === "pair") {
			list = read.value === "" ? read.key : undefined;
		}
	}
	return out;
}

/** A line of a front matter as written, and its number in the text. */
type Line = { readonly line: string; readonly number: number };

/**
 * Converts the pair `pair` of a known key whose value starts with a quote or `[` into `out`, or keeps its line with a
 * fault; `next` is the line after it, an item of which would join the block list that an inline list becomes.
 */
function convertPair(
	out: Conversion,
	pair: Line & { readonly key: string; readonly value: string },
	next: string | undefined,
): void {
	const { key, value, line, number } = pair;
	const listFix = `write the list as "${key}:" and one "  - item" line per item, each item plain`;
	const fail = (problem: string, fix: string) => {
		out.faults.push({ line: number, problem, fix });
		out.lines.push({ line, from: number });
	};
	if (!value.startsWith("[")) {
		const plain = unquoting(value);
		if ("problem" in plain) {
			fail(`the quoted value of "${key}" ${plain.problem}`, `write "${key}" as plain text, or remove the line`);
			return;
		}
		out.lines.push({ line: `${key}: ${plain.text}`, from: number });
		out.changes.push(`unquote ${key} at line ${number}`);
		return;
	}
	const items = inlineItems(value);
	if ("problem" in items) {
		fail(`the inline list of "${key}" ${items.problem}`, listFix);
	} else if (next !== undefined && frontMatterLine(next).kind === "item") {
		fail(`a list item follows the inline list of "${key}"`, listFix);
	} else {
		out.lines.push(
			{ line: `${key}:`, from: number },
			...items.items.map((item) => ({ line: `  - ${item}`, from: number })),
		);
		out.changes.push(`write ${key} at line ${number} as a block list`);
	}
}

/** Converts the quoted item `value` of the block list of `key` into `out`, or keeps its line with a fault. */
function convertItem(out: Conversion, key: string, value: string, at: Line): void {
	const plain = unquoting(value);
	if ("problem" in plain) {
		out.faults.push({
			line: at.number,
			problem: `the quoted item of "${key}" ${plain.problem}`,
			fix: "write the item as plain text",
		});
		out.lines.push({ line: at.line, from: at.number });
		return;
	}
	out.lines.push({ line: `  - ${plain.text}`, from: at.number });
	out.changes.push(`unquote an item of ${key} at line ${at.number}`);
}

/**
 * The text of `value` in matching quotes, when it holds no escape and no quote of its kind and the parser reads it the
 * same with none; else why not. In single quotes a backslash is no escape, and two quotes are one, which is a quote of
 * its kind.
 */
function unquoting(value: string): { readonly text: string } | { readonly problem: string } {
	const [, quote, inner] = QUOTED_VALUE.exec(value) ?? [];
	if (quote === undefined || inner === undefined) {
		return { problem: `has no closing ${value[0]} at its end` };
	}
	if (inner.includes(quote)) {
		return { problem: `holds a ${quote} inside its quotes` };
	}
	if (quote === '"' && inner.includes("\\")) {
		return { problem: "holds an escape" };
	}
	return readsAs(inner) ? { text: inner } : { problem: inner === "" ? "is empty" : "would read otherwise unquoted" };
}

/** The items of the inline list `value`, each plain or unquoted, when the parser reads each the same plain; else why not. */
function inlineItems(value: string): { readonly items: readonly string[] } | { readonly problem: string } {
	const [, inside] = INLINE_LIST.exec(value) ?? [];
	if (inside === undefined) {
		return { problem: "has no closing ] at its end" };
	}
	if (inside.trim() === "") {
		return { problem: "is empty" };
	}
	const items: string[] = [];
	for (const part of inside.split(",").map((each) => each.trim())) {
		const plain = QUOTE.test(part) ? unquoting(part) : { text: part };
		if ("problem" in plain || !readsAs(plain.text)) {
			return { problem: `holds the item ${JSON.stringify(part)}, which no block list holds as it is` };
		}
		items.push(plain.text);
	}
	return { items };
}

/** Whether the parser reads `text`, written plain as a value and as a list item, as `text`, with no refusal. */
function readsAs(text: string): boolean {
	if (text === "") {
		return false;
	}
	const read = parseFrontMatter(`---\nwrong: ${text}\ntouches:\n  - ${text}\n---\n`);
	const items = read.fields.get("touches");
	const item = typeof items === "string" ? undefined : items?.[0];
	return read.errors.length === 0 && read.fields.get("wrong") === text && items?.length === 1 && item === text;
}

/** The lines of each ticket line the plan cannot convert and of each ticket file the checkout changes. */
function stopLines(plan: TicketPlan): string[] {
	return [
		...plan.unconvertible.map(
			({ path, line, problem, fix }) => `ticket ${path}:${line}: cannot convert: ${problem}; fix: ${fix}`,
		),
		...plan.uncommitted.map(
			(path) => `ticket ${path}: differs from HEAD in the checkout; fix: commit it, or restore it from HEAD`,
		),
	];
}

/** How many tickets stop a run of `plan`: those with a line it cannot convert or that the checkout changes. */
function stopping(plan: TicketPlan): number {
	return new Set([...plan.unconvertible.map(({ path }) => path), ...plan.uncommitted]).size;
}

/**
 * The refusal of a run whose plan holds a ticket line it cannot convert or a ticket file the checkout changes, before
 * the migration writes anything (R-140 Decision 1): MIGRATE_TICKETS_BLOCKED with each, and the dry run in `next`, to
 * run once each is fixed in a commit; undefined when nothing stops the run.
 */
export function ticketsRefusal(plan: TicketPlan): Refusal | undefined {
	if (stopping(plan) === 0) {
		return undefined;
	}
	return refused(
		"MIGRATE_TICKETS_BLOCKED",
		[
			"the tickets cannot all be migrated, so the migration wrote nothing:",
			...stopLines(plan),
			"fix each ticket listed above in a commit, then run limen migrate --dry-run",
		].join("\n"),
		"limen migrate --dry-run",
	);
}

/**
 * The run of `plan`, which nothing stops: one commit of its changed ticket files and the board, with the subject and
 * the one trailer `Limen-Command: migrate tickets`, made the close's way (`commitOnHead`); none with nothing to change.
 * HEAD and the ticket files are checked again right before the commit, so a change since the plan ends the run in
 * STATE_CHANGED before it commits (T-38 (2)). It returns the commit, short, or undefined when it made none. Its
 * failures say that the migration wrote nothing, which holds since `migrateProject` runs it before the job steps' first
 * write (src/job/migration.ts, R-140 Decision 3).
 */
export async function migrateTickets(plan: TicketPlan): Promise<string | undefined> {
	const { root, head, changed } = plan;
	if (head === null || changed.length === 0) {
		return undefined;
	}
	if (headCommit(root) !== head || uncommittedTickets(root).length > 0) {
		throw stateChanged(`HEAD or a ticket file of ${root}`, AGAIN);
	}
	const words = (short: string) => ({ commit: `the commit ${short} of the tickets migration`, whole: "the migration" });
	const made = await commitOnHead({
		root,
		head,
		entries: async () => changed.map(({ path, mode, text }) => ({ mode, oid: storeBlob(root, text), path })),
		message: `${SUBJECT}\n\n${commandTrailer("migrate", "tickets")}\n`,
		what: "the commit of the tickets migration",
		whole: "the migration",
		again: AGAIN,
		by: "migrate",
		// What finishes it is git's, as for `limen ticket done`: a run again would find the ticket files behind HEAD.
		behind: (step, error) => commitBehind(root, words(step.short), step, error, null),
	});
	return made.short;
}

/**
 * The report's lines of the step: each ticket it changes, or with `dryRun` would change, with each change; each line
 * it cannot convert and each ticket file the checkout changes, which only a dry run reports, since a run refuses on
 * them; then the counts, with `commit`, the run's commit; or why the step did nothing in a folder that is no Git
 * repository.
 */
export function ticketLines(plan: TicketPlan, dryRun: boolean, commit: string | undefined): string[] {
	if (!plan.tracked) {
		return [`tickets: not migrated, since ${plan.root} is no Git repository, so it tracks no ticket file`];
	}
	const would = dryRun ? "would " : "";
	const count = plan.changed.length;
	const stops = stopping(plan);
	const parts = [
		...(count > 0 ? [dryRun ? `${count} would change in one commit` : `${count} changed in commit ${commit}`] : []),
		...(stops > 0 ? [`${stops} ${stops === 1 ? "stops" : "stop"} the run until each is fixed in a commit`] : []),
	];
	return [
		...plan.changed.map(({ path, changes }) => `ticket ${path}: ${would}${changes.join("; ")}`),
		...stopLines(plan),
		`tickets: ${parts.length > 0 ? parts.join("; ") : "nothing to change"}`,
	];
}
