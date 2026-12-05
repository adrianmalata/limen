// The questions to the owner as Limen reads them (T-05, T-15, R-068): a worker's question lives in its job's record, a
// coordinator's in a file of its own in `.limen/questions/`, and src/owner/question-changes.ts writes both. A question
// is open until its answer, or until `limen abandon` gave up on the job that asked it: `limen status`, `limen show`, the
// alerts and the spawn limit `maxOpenDecisions` read the open ones here. This module only reads, so a read command
// reaches no write through it (T-04), and it renders a question with T-15's labels in literal English.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseJson, refusedValue } from "../boundary.ts";
import { type JobRecord, jobFolders, type Question, questionOf, readRecord } from "../job/record.ts";
import type { JobReader } from "../job/unlanded.ts";
import { limitValue } from "../limit-registry.ts";
import type { StateView } from "../operation.ts";
import { LimenError, refused } from "../outcome.ts";
import { WIDTH } from "../parser.ts";
import { limitCount, limitsFile } from "../project/limits.ts";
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

/** Whether `entry` is open: it has no answer, and the job that asked it, if any, was not abandoned. */
export function isOpen(entry: QuestionEntry): boolean {
	return entry.question.answer === undefined && entry.job?.record.abandoned === undefined;
}

/** The number of a question id, Q-007 → 7. */
export function questionNumber(id: string): number {
	return Number(id.slice(2));
}

/**
 * Every question of the project at `root`, by number: each job record's of `.limen/jobs/`, as `reader` reads them, and
 * each of the coordinator's files. A file that is no question, or whose number is not its name's, is BAD_DATA.
 */
export async function projectQuestions(root: string, reader: JobReader = RECORDS): Promise<QuestionEntry[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const entries: QuestionEntry[] = [];
	for (const id of await reader.jobs(jobsRoot)) {
		const jobDir = join(jobsRoot, id);
		const record = await reader.record(jobDir);
		if (record?.question !== undefined) {
			entries.push({ question: record.question, job: { id, jobDir, record } });
		}
	}
	entries.push(...(await coordinatorQuestions(root)));
	return entries.sort((left, right) => questionNumber(left.question.id) - questionNumber(right.question.id));
}

/** The open questions of the project at `root` (`isOpen`), by number. */
export async function openQuestions(root: string, reader: JobReader = RECORDS): Promise<QuestionEntry[]> {
	return (await projectQuestions(root, reader)).filter(isOpen);
}

/** The coordinator's questions of the project at `root`, each from its file; none while the folder is missing. */
async function coordinatorQuestions(root: string): Promise<QuestionEntry[]> {
	const folder = questionsFolder(root);
	const names = await readdir(folder).catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	});
	const entries: QuestionEntry[] = [];
	for (const name of names.sort()) {
		const id = QUESTION_FILE.exec(name)?.[1];
		if (id === undefined) {
			continue;
		}
		const file = join(folder, name);
		const question = parseJson(file, await readFile(file, "utf8"), questionOf);
		if (question instanceof LimenError) {
			throw question;
		}
		if (question.id !== id) {
			throw refusedValue(file, { field: "id", expected: `the number of its file's name, ${id}`, got: question.id });
		}
		entries.push({ question, file });
	}
	return entries;
}

/** `value` on one line: each run of control characters, a line break among them, a space (z. 15, T-10). */
export function oneLine(value: string): string {
	return value.replace(/\p{Cc}+/gu, " ");
}

/**
 * The lines of a question's parts below its first line, with T-15's labels in literal English: a decision's rule or
 * reason, what is known, its options, the recommendation, and a job's commits and block; a request's need and what goes
 * on without it.
 */
function partLines(question: Question): string[] {
	const line = (label: string, value: string | undefined) => (value === undefined ? [] : [`${label}${oneLine(value)}`]);
	if (question.kind === "request") {
		return [...line("I need: ", question.need), ...line("Without it I do now: ", question.without)];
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
 * The rendered block of a question (T-15 (3), (4)), as `limen ask` prints it for the coordinator and `limen show` with
 * a job's record: `Q-007 (decision): <question>` and its parts, or `Q-008 (request)`, its need, what goes on without it
 * and `Question: <question>`.
 */
export function questionBlock(question: Question): string[] {
	if (question.kind === "request") {
		return [`${question.id} (request)`, ...partLines(question), `Question: ${oneLine(question.question)}`];
	}
	return [`${question.id} (decision): ${oneLine(question.question)}`, ...partLines(question)];
}

/**
 * `text` laid out in lines of at most `WIDTH` (T-10), each after `indent`, the later ones after `indent` and four
 * spaces. A word longer than a line, such as a URL or a path, goes on in the next line, cut between two letters.
 */
function wrapped(text: string, indent: string): string[] {
	const later = `${indent}    `;
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(" ")) {
		if (line === "") {
			line = `${indent}${word}`;
		} else if (line.length + 1 + word.length > WIDTH) {
			lines.push(line);
			line = `${later}${word}`;
		} else {
			line = `${line} ${word}`;
		}
		while (line.length > WIDTH) {
			// A letter of two UTF-16 units (a high surrogate before its pair) stays whole.
			const unit = line.charCodeAt(WIDTH - 1);
			const cut = unit >= 0xd800 && unit <= 0xdbff ? WIDTH - 1 : WIDTH;
			lines.push(line.slice(0, cut));
			line = `${later}${line.slice(cut)}`;
		}
	}
	return [...lines, line];
}

/**
 * The lines of `limen status` of the open questions of the project at `root` (T-21 (2), T-05 (3)): for each, "waiting
 * for owner since <date>: <question> (Q-NNN)", then its kind and who asked it, and its parts, each line within
 * `WIDTH` (T-10). Empty while none is open.
 */
export async function questionLines(root: string): Promise<string[]> {
	const open = await openQuestions(root);
	if (open.length === 0) {
		return [];
	}
	const lines = open.flatMap(({ question, job }) => [
		...wrapped(
			`waiting for owner since ${question.asked.slice(0, 10)}: ${oneLine(question.question)} (${question.id})`,
			"  ",
		),
		`    ${question.kind} · ${job === undefined ? "the coordinator" : `job ${job.id} · ${job.record.state}`}`,
		...partLines(question).flatMap((part) => wrapped(part, "    ")),
	]);
	return [`Open questions (${open.length}):`, ...lines];
}

/**
 * Holds the limit of open decisions of the project at `root` for a worker spawn (T-05 (5), R-068 Change 6): while
 * `maxOpenDecisions` of the published limits file, 2 when it sets none, or more questions of kind decision are open, it
 * refuses with MAX_OPEN_DECISIONS, naming each and `limen status` as `next`; requests do not count. It is a fact the
 * runner reads again under the jobs lock, beside the job slots (src/job/job-slots.ts).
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
