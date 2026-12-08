// The questions to the owner as Limen reads them (T-05, T-15, R-068): a worker's question lives in its job's record, a
// coordinator's in a file of its own in `.limen/questions/`, and src/owner/question-changes.ts writes both. A question
// is open until its answer, or until `limen abandon` gave up on the job that asked it; an escalation, the coordinator's
// question of a ticket that used its review rounds, is open until the owner channel's action resolved it, or until its
// ticket left `planned/` and `active/` (R-178 Decision (4)). `limen status`, `limen show`, the alerts and the spawn limit
// `maxOpenDecisions` read the open ones here, the owner parts their waiting lines (src/project/owner-view.ts) and the
// communication hook the blocks it shows the owner as chat entries (R-073), and a ticket's round limit the escalations
// the owner resolved with one more round (src/job/rounds.ts); `limen stats` reads every question, and names a question
// file that does not parse on its `Not read` line where every other reader refuses it (R-138 Decision (6)). The alerts'
// account lists no lane of `spec/`, so the alerts take the rule without its lane check (Decision (10)). This module
// only reads, so a read command reaches no write through it (T-04), and it renders a question with T-15's labels in
// literal English.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type BadData, parseJson, refusedValue } from "../boundary.ts";
import { type JobRecord, jobFolders, type Question, questionOf, readRecord } from "../job/record.ts";
import type { JobReader } from "../job/unlanded.ts";
import { limitValue } from "../limit-registry.ts";
import type { StateView } from "../operation.ts";
import { LimenError, refused } from "../outcome.ts";
import { WIDTH } from "../parser.ts";
import { limitCount, limitsFile } from "../project/limits.ts";
import { projectName } from "../project/published-copy.ts";
import { laneFolders } from "../spec/tickets.ts";
import { hasCode } from "../system-error.ts";

/**
 * The open questions of kind decision a project holds before a worker spawn refuses, when its limits file sets no
 * `maxOpenDecisions` (T-05 (5), R-068 Change 6); requests do not count.
 */
export const MAX_OPEN_DECISIONS = limitValue("open-decisions");
/** The file of a coordinator's question in `.limen/questions/`, by its number. */
const QUESTION_FILE = /^(Q-\d{3,})\.json$/;
/** A rule reference of a coordinator's decision, `path#anchor` (T-15 (2)); any other `--rule` is a reason in words. */
export const RULE_REFERENCE = /^([^\s#]+)#([^\s#]+)$/;
/** The reads of the records this module makes: a validate's view, or the records themselves (src/job/unlanded.ts). */
const RECORDS: JobReader = { jobs: jobFolders, record: readRecord };

/** A question and where it lives: the record of the job that asked it, or the coordinator's file. */
export type QuestionEntry = {
	readonly question: Question;
	readonly job?: { readonly id: string; readonly jobDir: string; readonly record: JobRecord };
	readonly file?: string;
};

/** The folder of the project at `root` that holds the coordinator's questions and the lock of every question. */
export function questionsFolder(root: string): string {
	return join(root, ".limen", "questions");
}

/**
 * Whether `entry` is open: it has no answer and no resolution of the owner, the job that asked it, if any, was not
 * abandoned, and, when `tickets` gives the numbers of the tickets in `planned/` and `active/`, an escalation's ticket is
 * among them (R-178 Decision (4)); a caller that gives none, the alerts, takes the rest of the rule (Decision (10)).
 */
export function isOpen(entry: QuestionEntry, tickets?: ReadonlySet<string>): boolean {
	const { question } = entry;
	if (question.answer !== undefined || question.resolved !== undefined || entry.job?.record.abandoned !== undefined) {
		return false;
	}
	return question.kind !== "escalation" || tickets === undefined || tickets.has(question.ticket ?? "");
}

/** The numbers of the tickets the checkout at `root` holds in `planned/` or `active/`, upper-cased. */
export function openTicketNumbers(root: string): ReadonlySet<string> {
	const open = laneFolders(root).filter(({ lane }) => lane === "planned" || lane === "active");
	return new Set(open.map(({ code }) => code.toUpperCase()));
}

/** The number of a question id, Q-007 → 7. */
export function questionNumber(id: string): number {
	return Number(id.slice(2));
}

/**
 * Every question of the project at `root`, by number: each job record's of `.limen/jobs/`, as `reader` reads them, and
 * each of the coordinator's files. A file that is no question, or whose number is not its name's, is BAD_DATA, which
 * `limen status` and every check of open questions refuse on; given `unread`, the read adds such a file's path there
 * and goes on, as `limen stats` counts it on its `Not read` line (R-138 Decision (6)).
 */
export async function projectQuestions(
	root: string,
	reader: JobReader = RECORDS,
	unread?: string[],
): Promise<QuestionEntry[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const entries: QuestionEntry[] = [];
	for (const id of await reader.jobs(jobsRoot)) {
		const jobDir = join(jobsRoot, id);
		const record = await reader.record(jobDir);
		if (record?.question !== undefined) {
			entries.push({ question: record.question, job: { id, jobDir, record } });
		}
	}
	entries.push(...coordinatorQuestions(root, unread));
	return entries.sort((left, right) => questionNumber(left.question.id) - questionNumber(right.question.id));
}

/**
 * The open questions of the project at `root` (`isOpen`), by number. `lanes` "read" checks an escalation's ticket in
 * the checkout's `planned/` and `active/`, which are read only when an escalation is there; the alerts give "skip".
 */
export async function openQuestions(
	root: string,
	reader: JobReader = RECORDS,
	lanes: "read" | "skip" = "read",
): Promise<QuestionEntry[]> {
	const entries = await projectQuestions(root, reader);
	const escalated = lanes === "read" && entries.some(({ question }) => question.kind === "escalation");
	const tickets = escalated ? openTicketNumbers(root) : undefined;
	return entries.filter((entry) => isOpen(entry, tickets));
}

/**
 * The coordinator's questions of the project at `root`, each from its file (`coordinatorQuestion`); none while the
 * folder is missing. A file that is no question is BAD_DATA, or, given `unread`, its path goes there and the read goes
 * on. Synchronous, as a ticket's round limit, which a wake's header reads, counts from them.
 */
export function coordinatorQuestions(root: string, unread?: string[]): QuestionEntry[] {
	const folder = questionsFolder(root);
	let names: string[];
	try {
		names = readdirSync(folder);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	}
	const entries: QuestionEntry[] = [];
	for (const name of names.sort()) {
		const id = QUESTION_FILE.exec(name)?.[1];
		const question = id === undefined ? undefined : questionFile(root, id);
		if (question instanceof LimenError) {
			if (unread === undefined) {
				throw question;
			}
			unread.push(join(folder, name));
		} else if (question !== undefined) {
			entries.push({ question, file: join(folder, name) });
		}
	}
	return entries;
}

/**
 * The coordinator's question `id` of the project at `root`, from its file `.limen/questions/<id>.json` (`questionFile`).
 * Undefined when there is none; BAD_DATA for a file that is no question, or whose number is not its name's; any other
 * failed read is the file system's.
 */
export function coordinatorQuestion(root: string, id: string): Question | undefined {
	const question = questionFile(root, id);
	if (question instanceof LimenError) {
		throw question;
	}
	return question;
}

/**
 * The one reader of a question file: the coordinator's question `id` of the project at `root`, undefined when its file
 * is not there, and the typed error BAD_DATA, returned, for a file that is no question, or whose number is not its
 * name's, so each caller decides whether it ends the read; any other failed read is the file system's.
 */
function questionFile(root: string, id: string): Question | BadData | undefined {
	const file = join(questionsFolder(root), `${id}.json`);
	let text: string;
	try {
		text = readFileSync(file, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
	const question = parseJson(file, text, questionOf);
	if (question instanceof LimenError || question.id === id) {
		return question;
	}
	return refusedValue(file, { field: "id", expected: `the number of its file's name, ${id}`, got: question.id });
}

/** `value` on one line: each run of control characters, a line break among them, a space (z. 15, T-10). */
export function oneLine(value: string): string {
	return value.replace(/\p{Cc}+/gu, " ");
}

/**
 * The owner channel's two actions on the escalation `id` of the project at `root` (R-178 Decision (2)), each with the
 * project's name, as the owner gives them to the forced command: one more round, then abandon.
 */
export function escalationActions(root: string, id: string): readonly [string, string] {
	const project = projectName(root);
	return [`round ${project} ${id}`, `abandon ${project} ${id}`];
}

/**
 * The lines of a question's parts below its first line, with T-15's labels in literal English: a decision's rule or
 * reason, what is known, its options, the recommendation, and a job's commits and block; a request's need and what goes
 * on without it; an escalation's four parts (R-178 Decision (6)).
 */
function partLines(question: Question): string[] {
	const line = (label: string, value: string | undefined) => (value === undefined ? [] : [`${label}${oneLine(value)}`]);
	if (question.kind === "request") {
		return [...line("I need: ", question.need), ...line("Without it I do now: ", question.without)];
	}
	if (question.kind === "escalation") {
		return [
			...line("Problem: ", question.problem),
			...line("Tried: ", question.tried),
			...line("Why it failed: ", question.why),
			...line("Alternatives: ", question.alternatives),
		];
	}
	const { rule, options = [], recommend = "", because = "" } = question;
	const why = rule === undefined ? [] : [RULE_REFERENCE.test(rule) ? `Per ${rule} you decide.` : oneLine(rule)];
	const listed = options.map((option, index) => `${String.fromCharCode(97 + index)}) ${oneLine(option)}`).join("; ");
	return [
		...why,
		...line("What I know: ", question.know),
		`Options: ${listed}`,
		`I recommend ${oneLine(recommend)}, because ${oneLine(because)}`,
		...line("Committed: ", question.committed),
		...line("Blocked: ", question.blocked),
	];
}

/**
 * The rendered block of a question (T-15 (3), (4)), as `limen ask` and `limen escalate` print it for the coordinator
 * and `limen show` with a job's record: `Q-007 (decision): <question>` and its parts, `Q-009 (escalation): <question>`
 * and its four parts, or `Q-008 (request)`, its need, what goes on without it and `Question: <question>`.
 */
export function questionBlock(question: Question): string[] {
	if (question.kind === "request") {
		return [`${question.id} (request)`, ...partLines(question), `Question: ${oneLine(question.question)}`];
	}
	return [`${question.id} (${question.kind}): ${oneLine(question.question)}`, ...partLines(question)];
}

/**
 * What `limen ask` and `limen escalate` print to the coordinator for its question `id` (D-244 (7)): the communication
 * hook shows the block to the owner as a chat entry after the reply, and the coordinator gave its parts in the call, so
 * a retyped block would cost tokens and could change the text (T-15).
 */
export function recordedLine(id: string): string {
	return `Question ${id} is recorded; the owner sees its block after your reply, so do not write it again.`;
}

/** The line of an escalation that names the owner channel's two actions on it, for the project at `root`. */
export function ownerChannelLine(root: string, id: string): string {
	const [round, abandon] = escalationActions(root, id);
	return `Owner channel: ${round} gives one more round; ${abandon} drops the ticket`;
}

/**
 * The line of `limen show` and of an answered question's block entry that says when `question` was asked and whether
 * it is open, or when and by what it was answered: the owner's decision that `limen decide --answers` recorded
 * (R-180), or the quote of `limen answer` with its source (R-068).
 */
export function questionState(question: Question): string {
	const { answer } = question;
	if (answer === undefined) {
		return `Asked at ${question.asked}; open.`;
	}
	const quote = JSON.stringify(answer.quote);
	const by =
		"decision" in answer
			? `the owner's decision ${answer.decision}, quoting ${quote}`
			: `${answer.source} says ${quote}`;
	return `Asked at ${question.asked}; answered at ${answer.at}: ${by}.`;
}

/** A question's block as the communication hook shows it in a chat entry: the question's number and its text. */
export type OwnerBlock = { readonly id: string; readonly text: string };

/**
 * The block of each question of the project at `root` that the owner is to see in a chat entry (T-15 (2)-(4), D-244
 * (8)), by number: of every open question, a worker's and the coordinator's alike, its rendered block, an escalation's
 * with the owner channel's two actions (T-05 3a); of every question answered at `since` or later, its block with the
 * line of its answer (`questionState`). An escalation that the owner resolved gets none, since the owner channel's
 * action was the owner's own.
 */
export async function ownerBlocks(root: string, since: number): Promise<OwnerBlock[]> {
	const entries = await projectQuestions(root);
	const escalated = entries.some(({ question }) => question.kind === "escalation");
	const tickets = escalated ? openTicketNumbers(root) : undefined;
	return entries.flatMap((entry): OwnerBlock[] => {
		const { question } = entry;
		if (isOpen(entry, tickets)) {
			const channel = question.kind === "escalation" ? [ownerChannelLine(root, question.id)] : [];
			return [{ id: question.id, text: [...questionBlock(question), ...channel].join("\n") }];
		}
		const answered = question.answer !== undefined && Date.parse(question.answer.at) >= since;
		return answered
			? [{ id: question.id, text: [...questionBlock(question), questionState(question)].join("\n") }]
			: [];
	});
}

/**
 * `text` laid out in lines of at most `width`, `WIDTH` when none is given (T-10), each after `indent`, the later ones
 * after `indent` and four spaces, or after none when that leaves no room in a line. A word longer than a line, such as
 * a URL or a path, goes on in the next line, cut between two letters.
 */
export function wrapped(text: string, indent: string, width: number = WIDTH): string[] {
	const deeper = `${indent}    `;
	const later = deeper.length < width - 1 ? deeper : "";
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(" ")) {
		if (line === "") {
			line = `${indent}${word}`;
		} else if (line.length + 1 + word.length > width) {
			lines.push(line);
			line = `${later}${word}`;
		} else {
			line = `${line} ${word}`;
		}
		while (line.length > width) {
			// A letter of two UTF-16 units (a high surrogate before its pair) stays whole, unless it is the line's first.
			const unit = line.charCodeAt(width - 1);
			const cut = unit >= 0xd800 && unit <= 0xdbff && width > 1 ? width - 1 : width;
			lines.push(line.slice(0, cut));
			line = `${later}${line.slice(cut)}`;
		}
	}
	return [...lines, line];
}

/**
 * The waiting line of the open question `question` (T-21 (2)): "waiting for owner since <date>: <question> (Q-NNN)",
 * with the ticket it waits on after its number when `ticket` names one (D-244 (14)).
 */
export function waitingLine(question: Question, ticket?: string): string {
	const ids = ticket === undefined ? question.id : `${question.id}, ${ticket}`;
	return `waiting for owner since ${question.asked.slice(0, 10)}: ${oneLine(question.question)} (${ids})`;
}

/**
 * The lines of `limen status` of the open questions of the project at `root` (T-21 (2), T-05 (3)): for each, "waiting
 * for owner since <date>: <question> (Q-NNN)", then its kind and who asked it, and its parts, an escalation's with the
 * owner channel's two actions (T-05 3a), each line within `WIDTH` (T-10). Empty while none is open.
 */
export async function questionLines(root: string): Promise<string[]> {
	const open = await openQuestions(root);
	if (open.length === 0) {
		return [];
	}
	const lines = open.flatMap(({ question, job }) => [
		...wrapped(waitingLine(question), "  "),
		`    ${question.kind} · ${job === undefined ? "the coordinator" : `job ${job.id} · ${job.record.state}`}`,
		...[
			...partLines(question),
			...(question.kind === "escalation" ? [ownerChannelLine(root, question.id)] : []),
		].flatMap((part) => wrapped(part, "    ")),
	]);
	return [`Open questions (${open.length}):`, ...lines];
}

/**
 * Holds the limit of open decisions of the project at `root` for a worker spawn (T-05 (5), R-068 Change 6): while
 * `maxOpenDecisions` of the published limits file, 2 when it sets none, or more questions of kind decision are open, it
 * refuses with MAX_OPEN_DECISIONS, naming each and `limen status` as `next`; requests and escalations do not count. It
 * is a fact the runner reads again under the jobs lock, beside the job slots (src/job/job-slots.ts).
 */
export async function holdOpenDecisions(view: StateView, root: string): Promise<void> {
	await view.hold(`the open decisions of ${root}`, async () => {
		const max = limitCount("maxOpenDecisions", MAX_OPEN_DECISIONS, root);
		const open = (await openQuestions(root, view)).filter(({ question }) => question.kind === "decision");
		if (open.length >= max) {
			const ids = open.map(({ question }) => question.id).join(", ");
			throw refused(
				"MAX_OPEN_DECISIONS",
				`${open.length} questions of kind decision are open (${ids}), and maxOpenDecisions is ${max} in ${limitsFile(root)}; a worker spawn refuses until one is answered with limen answer, or the owner raises maxOpenDecisions through the owner channel's land-owner`,
				"limen status",
			);
		}
		return "below";
	});
}
