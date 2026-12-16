// The tickets step of `limen migrate` (R-140, D-198, T-12 (1)): it brings every ticket file that HEAD tracks in the
// four lanes to the narrow front matter of src/spec/front-matter.ts, in one commit of those files and of the board they
// generate, which an older board written by hand does not take (R-066 Decision (7) (c), R-164). A planned
// ticket with no front matter gets one, written by the one writer, with `opened:` the committer day of the oldest
// commit that changed the file at its path, so it keeps the age it has (R-140 Decision 1); a done or dropped one stays
// without, as history (R-061 Decision 4, z. 10). In every lane a byte-order mark at the start goes, every CRLF or CR
// becomes LF, a value or item in matching quotes that the parser reads the same with none loses them, and an inline
// list of such items becomes a block list; any other shape the parser refuses cannot be converted. The older pair of a
// ticket's open question to the owner leaves the front matter in every lane; a planned or active ticket's question
// becomes an open request record, since the state "waiting for the owner" has one source, the open questions, and a
// done or dropped ticket's closed with it, which git keeps (T-21 (2), R-075). The plan only reads.
// A run with a ticket it cannot convert, or with a ticket file the checkout changes, refuses before the migration
// writes anything, so no project is half migrated (T-01, R-140 Decision 1); the requests go through the one writer of
// questions (src/owner/question-changes.ts) right before the commit, which goes the close's way (`commitOnHead`,
// src/spec/lanes.ts, T-25 (1)), with the trailer by which the coverage rule covers it (D-182 (2)), before the job
// steps' first write (R-140 Decision 3). A run cut between the two finds its requests when it runs again and opens
// none twice (R-075 Decision (4)).
import { isIsoTime } from "../boundary.ts";
import type { Question } from "../job/record.ts";
import { stateChanged, stepFailure } from "../operation.ts";
import { failureOf, LimenError, type Refusal, refused } from "../outcome.ts";
import { type DatedRequest, type HeldRequest, openRequests } from "../owner/question-changes.ts";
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
import { commitBehind, commitOnHead, type HeadCommitted } from "./lanes.ts";
import { rewriteMapSources } from "./map-check.ts";
import { type Lane, ticketFileLane, ticketFolderOf } from "./tickets.ts";

/** A line the step cannot convert: its number from 1 in the text with LF line endings, what is wrong, and the fix. */
export type TicketFault = { readonly line: number; readonly problem: string; readonly fix: string };

/** The question an older ticket's front matter held for the owner: its text, and the day it was asked (R-075). */
export type OldQuestion = { readonly ask: string; readonly on: string };

/**
 * What the step makes of one ticket's text: nothing, a new text with each change, or the lines it cannot convert. The
 * new text of a planned or active ticket whose older pair held a question carries it, as `waiting` (R-075).
 */
export type TicketConversion =
	| { readonly kind: "same" }
	| {
			readonly kind: "changed";
			readonly text: string;
			readonly changes: readonly string[];
			readonly waiting?: OldQuestion;
	  }
	| { readonly kind: "unconvertible"; readonly faults: readonly TicketFault[] };

/**
 * A ticket file the step changes: its path from the root, its mode in HEAD, its new text, and each change; for an open
 * ticket whose older pair held a question, the request the run opens for it (R-075 Change 2).
 */
export type ChangedTicket = {
	readonly path: string;
	readonly mode: string;
	readonly text: string;
	readonly changes: readonly string[];
	readonly request?: DatedRequest;
};

/**
 * What a run of the step made: its commit, short, the request of each open ticket's question by its path, and the line
 * of each source of the picture map its commit rewrote (R-167).
 */
export type TicketRun = {
	readonly commit: string;
	readonly requests: ReadonlyMap<string, HeldRequest>;
	readonly rewritten: readonly string[];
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
 * The keys of the older pair that held a ticket's open question to the owner and the day it was asked. The step's
 * reading of them is the only code that knows them, as the migration of an older format: the parser refuses both as
 * unknown keys, and an open question lives in a request record (T-21 (2), R-075 Change 3).
 */
const ASK_KEY = "needs-adam";
const ASKED_KEY = "needs-adam-on";
const OLD_KEYS: readonly string[] = [ASK_KEY, ASKED_KEY];
/** The lanes of the tickets whose question still waits for the owner; a done or dropped ticket's closed with it. */
const OPEN_LANES: readonly Lane[] = ["planned", "active"];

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
		const folder = ticketFolderOf(path);
		if (folder === undefined) {
			continue;
		}
		const conversion = REGULAR.includes(mode)
			? narrowTicket(blobText(root, oid), folder.lane, () => firstCommitDay(root, path))
			: faultAt(1, "the ticket file is a symbolic link", "replace the link with the ticket's own text");
		if (conversion.kind === "changed") {
			const { text, changes, waiting } = conversion;
			const request = waiting === undefined ? {} : { request: ticketRequest(folder.code, waiting) };
			changed.push({ path, mode, text, changes, ...request });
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

/**
 * The request that holds the question `waiting` of the open ticket `code` (R-075 Change 2): Limen's fixed plain words
 * around the ticket's own question (T-13), asked on the day its older pair gave, at midnight UTC, with the ticket's
 * number, so its wait for the owner belongs to that ticket (R-145 Change 6).
 */
function ticketRequest(code: string, waiting: OldQuestion): DatedRequest {
	return {
		question: `${code}: ${waiting.ask}`,
		asked: `${waiting.on}T00:00:00.000Z`,
		need: `the owner's answer to the question that ticket ${code} waits for`,
		without: `ticket ${code} waits`,
		ticket: code,
	};
}

/** A conversion that fails at one line. */
function faultAt(line: number, problem: string, fix: string): TicketConversion {
	return { kind: "unconvertible", faults: [{ line, problem, fix }] };
}

/**
 * What the step makes of the ticket `text` of `lane`. `opened` gives the day of a planned ticket's new front matter,
 * read only for such a ticket. The text it gives the parser reads with no refusal, and gives back unchanged. The older
 * pair of an open question leaves the front matter in every lane; a planned or active ticket's question is `waiting`.
 */
export function narrowTicket(text: string, lane: Lane, opened: () => string | undefined): TicketConversion {
	const changes: string[] = [];
	let waiting: { readonly waiting?: OldQuestion } = {};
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
		if (converted.pair !== undefined) {
			const { ask, on, lines } = converted.pair;
			const removed = `remove ${ASK_KEY} and ${ASKED_KEY} at lines ${lines.join(" and ")}`;
			const open = OPEN_LANES.includes(lane);
			changes.push(open ? removed : `${removed}, the question of a closed ticket, which git keeps`);
			waiting = open ? { waiting: { ask, on } } : {};
		}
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
	return { kind: "changed", text: narrow, changes, ...waiting };
}

/** A line of a converted front matter, and the line of the text it comes from. */
type Converted = { readonly line: string; readonly from: number };
/** A line of the older pair the step takes out of a front matter: its key, its value as written, and its number. */
type OldLine = { readonly key: string; readonly value: string; readonly number: number };
/**
 * What the step makes of a front matter's lines: the lines, the changes, the lines it cannot convert, and the lines of
 * the older pair it takes out.
 */
type Conversion = {
	readonly lines: Converted[];
	readonly changes: string[];
	readonly faults: TicketFault[];
	readonly old: OldLine[];
};
/** The older pair as the step read it: the question, its day, and the numbers of the two lines that held them. */
type OldPair = OldQuestion & { readonly lines: readonly number[] };

/**
 * The text `text`, whose front matter `front` read, with its lines converted and the older pair taken out (`pair`):
 * written again by the one writer after any line changed, its body as it was; or each line the step cannot convert. A
 * line the parser still refuses once the lines are converted counts as one it cannot convert, at the line it comes
 * from, so only the shapes the step knows are converted.
 */
function narrowFrontMatter(
	text: string,
	front: FrontMatter,
):
	| { readonly text: string; readonly changes: readonly string[]; readonly pair?: OldPair }
	| { readonly faults: readonly TicketFault[] } {
	if (!front.closed) {
		return { faults: front.errors };
	}
	// The lines between the fences: the text before the body, less its opening fence and its closing one.
	const head = text.slice(0, text.length - front.body.length).split("\n");
	const converted = convertedLines(head.slice(1, head.at(-1) === "" ? -2 : -1));
	const old = oldPair(converted.old);
	const again = parseFrontMatter(["---", ...converted.lines.map(({ line }) => line), "---", ""].join("\n"));
	const failed = new Set(converted.faults.map(({ line }) => line));
	const faults = [
		...converted.faults,
		...old.faults,
		...again.errors
			.map((error) => ({ ...error, line: converted.lines[error.line - 2]?.from ?? error.line }))
			.filter(({ line }) => !failed.has(line)),
	].sort((a, b) => a.line - b.line);
	if (faults.length > 0) {
		return { faults };
	}
	if (converted.changes.length === 0 && old.pair === undefined) {
		return { text, changes: [] };
	}
	const pair = old.pair === undefined ? {} : { pair: old.pair };
	return { text: `${frontMatterText(again.fields)}${front.body}`, changes: converted.changes, ...pair };
}

/** The `middle` lines of a front matter, the first of them its second line, with each quoted value or list converted. */
function convertedLines(middle: readonly string[]): Conversion {
	const out: Conversion = { lines: [], changes: [], faults: [], old: [] };
	let list: string | undefined;
	for (const [index, line] of middle.entries()) {
		const number = index + 2;
		const read = frontMatterLine(line);
		if (read.kind === "pair" && OLD_KEYS.includes(read.key)) {
			out.old.push({ key: read.key, value: read.value, number });
		} else if (read.kind === "pair" && isTicketKey(read.key) && /^["'[]/.test(read.value)) {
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

/** A line of the older pair with its text as the step reads it; undefined when the value is a fault of its own. */
type ReadOld = OldLine & { readonly text: string | undefined };

/**
 * The older pair that the lines `old` of a front matter hold (R-075 Change 2), none when they hold no line of it, or
 * each fault of them, at its line: each key once, the question one nonempty line, its day a real YYYY-MM-DD one.
 */
function oldPair(old: readonly OldLine[]): { readonly pair?: OldPair; readonly faults: readonly TicketFault[] } {
	const faults: TicketFault[] = [];
	const read = new Map<string, ReadOld>();
	for (const line of old) {
		const { key, number } = line;
		if (read.has(key)) {
			faults.push({
				line: number,
				problem: `duplicate key "${key}"`,
				fix: `keep one "${key}" line and remove this one`,
			});
			continue;
		}
		const value = oldValue(line);
		if ("problem" in value) {
			faults.push(value);
		}
		read.set(key, { ...line, text: "text" in value ? value.text.trim() : undefined });
	}
	const ask = read.get(ASK_KEY);
	const on = read.get(ASKED_KEY);
	faults.push(...pairFaults(ask, on));
	if (faults.length > 0 || ask?.text === undefined || on?.text === undefined) {
		return { faults };
	}
	return { pair: { ask: ask.text, on: on.text, lines: [ask.number, on.number].sort((a, b) => a - b) }, faults };
}

/**
 * The text of a value of the older pair: as written, or without matching quotes the step takes off as it takes them
 * off any value (`unquoting`); a fault for a quoted value it cannot take them off, a list or a map.
 */
function oldValue(line: OldLine): { readonly text: string } | TicketFault {
	const { key, value, number } = line;
	if (!/^["'[{]/.test(value)) {
		return { text: value };
	}
	if (!QUOTE.test(value)) {
		const fix = `write "${key}" as one line of plain text`;
		return { line: number, problem: `the value of "${key}" is a list or a map, not one line of text`, fix };
	}
	const plain = unquoting(value);
	const fix = `write "${key}" as plain text, or remove the line`;
	return "problem" in plain ? { line: number, problem: `the quoted value of "${key}" ${plain.problem}`, fix } : plain;
}

/** The faults of the older pair's two lines `ask` and `on`, either missing: a key without the other, or a bad value. */
function pairFaults(ask: ReadOld | undefined, on: ReadOld | undefined): TicketFault[] {
	if (ask === undefined) {
		const fix = `add "${ASK_KEY}" with the question, or remove "${ASKED_KEY}"`;
		return on === undefined ? [] : [{ line: on.number, problem: `"${ASKED_KEY}" has no "${ASK_KEY}" beside it`, fix }];
	}
	if (on === undefined) {
		const fix = `add "${ASKED_KEY}: YYYY-MM-DD", the day the question was asked, or remove "${ASK_KEY}"`;
		return [{ line: ask.number, problem: `"${ASK_KEY}" has no "${ASKED_KEY}" beside it`, fix }];
	}
	const faults: TicketFault[] = [];
	if (ask.text === "") {
		const fix = `write the question after "${ASK_KEY}: ", or remove the pair`;
		faults.push({ line: ask.number, problem: `"${ASK_KEY}" holds no question`, fix });
	}
	if (on.text !== undefined && !isIsoTime(`${on.text}T00:00:00.000Z`)) {
		const fix = `set "${ASKED_KEY}" to the day the question was asked, as YYYY-MM-DD`;
		faults.push({ line: on.number, problem: `"${ASKED_KEY}" is no real YYYY-MM-DD day`, fix });
	}
	return faults;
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
 * The run of `plan`, which nothing stops: the request of each open ticket's question, through the one writer of
 * questions, then one commit of its changed ticket files and the board, with the subject and the one trailer
 * `Limen-Command: migrate tickets`, made the close's way (`commitOnHead`); none with nothing to change. HEAD and the
 * ticket files are checked again right before the first request, so a change since the plan ends the run in
 * STATE_CHANGED before it writes (T-38 (2)). It returns the commit, short, with each request, or undefined when it made
 * none. Its failures say that the migration wrote nothing, which holds since the migration's apply runs it before the
 * job steps' first write (src/job/migration.ts, R-140 Decision 3), but for the requests it opened, which they name:
 * those stay, and a run again finds them (R-075 Decision (4)). A failed write of a later request is wrapped as the
 * commit's failure is, so it too names its class and the requests opened before it (T-38 (3), R-232).
 */
export async function migrateTickets(plan: TicketPlan): Promise<TicketRun | undefined> {
	const { root, head, changed } = plan;
	if (head === null || changed.length === 0) {
		return undefined;
	}
	if (headCommit(root) !== head || uncommittedTickets(root).length > 0) {
		throw stateChanged(`HEAD or a ticket file of ${root}`, AGAIN);
	}
	const opened: string[] = [];
	let requests: ReadonlyMap<string, HeldRequest>;
	try {
		requests = await ticketRequests(root, changed, (question) => opened.push(question.id));
	} catch (error) {
		throw keptRequests(error, opened);
	}
	const whole = opened.length > 0 ? "the migration but its requests to the owner" : "the migration";
	const words = (short: string) => ({ commit: `the commit ${short} of the tickets migration`, whole: "the migration" });
	let made: HeadCommitted;
	try {
		made = await commitOnHead({
			root,
			head,
			entries: async () => changed.map(({ path, mode, text }) => ({ mode, oid: storeBlob(root, text), path })),
			message: `${SUBJECT}\n\n${commandTrailer("migrate", "tickets")}\n`,
			what: "the commit of the tickets migration",
			whole,
			again: AGAIN,
			by: "migrate",
			// What finishes it is git's, as for `limen ticket done`: a run again would find the ticket files behind HEAD.
			behind: (step, error) => commitBehind(root, words(step.short), step, error, null),
			mapSources: rewriteMapSources,
		});
	} catch (error) {
		throw keptRequests(error, opened);
	}
	return { commit: made.short, requests, rewritten: made.rewritten };
}

/**
 * The request of each ticket of `changed` whose question waits for the owner, by the ticket's path, each opened through
 * the one writer of questions, which gives `opened` each request as soon as it is written, or found there from a run
 * before (src/owner/question-changes.ts, R-075 Change 2).
 */
async function ticketRequests(
	root: string,
	changed: readonly ChangedTicket[],
	opened: (question: Question) => void,
): Promise<ReadonlyMap<string, HeldRequest>> {
	const asking = changed.flatMap(({ path, request }) => (request === undefined ? [] : [{ path, request }]));
	if (asking.length === 0) {
		return new Map();
	}
	const held = await openRequests(
		root,
		asking.map(({ request }) => request),
		opened,
	);
	return new Map(
		asking.flatMap(({ path }, index) => {
			const one = held[index];
			return one === undefined ? [] : [[path, one] as const];
		}),
	);
}

/**
 * The failure `error` of a request's write or of the step's commit after the run opened the requests `opened`, which
 * stay: its message says that nothing was written, so a line follows it that names them and says that a run again
 * finds each (R-075 Decision (4), T-01). A failure after the first write is never a refusal (`stepFailure`, T-38 (3)),
 * and its `next` is the run again when the failure names none.
 */
function keptRequests(error: unknown, opened: readonly string[]): unknown {
	if (opened.length === 0) {
		return error;
	}
	const failure = failureOf(stepFailure(error));
	return new LimenError({
		class: failure.class,
		code: failure.code,
		message: `${failure.message}\nthe migration opened the requests ${opened.join(", ")} before its commit; they stay, and a run again finds each and opens none twice`,
		next: failure.next ?? AGAIN,
		cause: error,
	});
}

/**
 * The report's lines of the step: each ticket it changes, or with `dryRun` would change, with each change and the
 * request of its question; each line it cannot convert and each ticket file the checkout changes, which only a dry run
 * reports, since a run refuses on them; then the counts, with the commit and the requests of `run`, and each source of
 * the picture map its commit rewrote; or why the step did nothing in a folder that is no Git repository.
 */
export function ticketLines(plan: TicketPlan, dryRun: boolean, run: TicketRun | undefined): string[] {
	if (!plan.tracked) {
		return [`tickets: not migrated, since ${plan.root} is no Git repository, so it tracks no ticket file`];
	}
	const would = dryRun ? "would " : "";
	const stops = stopping(plan);
	const changed = changedPart(plan, dryRun, run);
	const parts = [
		...(changed === undefined ? [] : [changed]),
		...(stops > 0 ? [`${stops} ${stops === 1 ? "stops" : "stop"} the run until each is fixed in a commit`] : []),
	];
	return [
		...plan.changed.map(
			(ticket) => `ticket ${ticket.path}: ${would}${[...ticket.changes, ...requestChange(ticket, run)].join("; ")}`,
		),
		...stopLines(plan),
		`tickets: ${parts.length > 0 ? parts.join("; ") : "nothing to change"}`,
		...(run?.rewritten ?? []),
	];
}

/**
 * The change that names the request of `ticket`'s question, none when it holds none: the request a dry run would open,
 * or the one `run` opened or found from a run before.
 */
function requestChange(ticket: ChangedTicket, run: TicketRun | undefined): string[] {
	if (ticket.request === undefined) {
		return [];
	}
	const held = run?.requests.get(ticket.path);
	if (held === undefined) {
		return ["open a request to the owner for its question"];
	}
	const { id } = held.question;
	return [
		held.opened
			? `open request ${id} for its question`
			: `find request ${id} for its question, which an earlier run opened`,
	];
}

/** The count of the changed tickets of `plan` with the commit of `run`, and of those with a request; none for none. */
function changedPart(plan: TicketPlan, dryRun: boolean, run: TicketRun | undefined): string | undefined {
	const count = plan.changed.length;
	if (count === 0) {
		return undefined;
	}
	const asking = plan.changed.filter(({ request }) => request !== undefined).length;
	const ids = [...(run?.requests.values() ?? [])].map(({ question }) => question.id);
	const named = ids.length > 0 ? `: ${ids.join(", ")}` : "";
	const requests = asking > 0 ? `, ${asking} of them with a request to the owner${named}` : "";
	return `${dryRun ? `${count} would change in one commit` : `${count} changed in commit ${run?.commit}`}${requests}`;
}
