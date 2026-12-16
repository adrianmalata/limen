// The two changes of the questions to the owner (T-05, T-15, R-068), each an operation of T-38: `limen ask` puts one,
// and `limen answer` closes one with a quote that stands at `path:line` of the published copy, `main` (T-05 (2)). A
// worker asks a decision only, as its last step: the question goes into its record while it runs, its wrapper ends the
// engine once that call has returned (src/runtime/wrapper.ts), and the job's end makes the job `needs-decision` through
// the one transition function (src/job/finalize.ts). Its id and its project's root in the environment only say where
// its record is; the job's own scope proves which job asks (T-03). The registered coordinator asks a decision or a
// request, each a file of its own in `.limen/questions/`, with the number of the open ticket it is about when it names
// one (R-145), and only it answers. Code checks every part of a question's kind, and an `ask` that lacks one refuses
// with QUESTION_PARTS, naming each. Questions are numbered per project from Q-001 under one lock, which both
// operations take after their checks, so a refusal writes nothing. The same writer of a question file serves `limen
// migrate`, which opens a request for the question each open ticket's older front matter held, with that ticket's
// number, no asker to check and no question twice (R-075), and `limen escalate` (src/owner/escalation.ts, R-178). An
// escalation no answer closes: `limen answer` refuses it, and only the seat sweep's escalation step resolves it, on the
// owner channel's record (T-05 3a). `limen decide --answers` closes a question with the owner's decision
// (src/owner/decision-changes.ts, R-180) through the same rule of an answerable question, `openEntry`, and the same
// writer of an answer, `writeAnswer` (T-25). The reads and the rendering are src/owner/questions.ts's.
import { join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { transport } from "../config.ts";
import { isTerminal } from "../job/job.ts";
import {
	ASK_TEXTS,
	archivedJobs,
	jobFolderNames,
	type OwnerAnswer,
	type Question,
	type QuestionAnswer,
	type QuestionKind,
	type QuotedAnswer,
	type Resolution,
	readRecord,
	transition,
	unmigratedFolder,
	writeMarker,
} from "../job/record.ts";
import type { JobReader } from "../job/unlanded.ts";
import { limitValue } from "../limit-registry.ts";
import { withLock } from "../lock.ts";
import { runOperation, type StateView, stateChanged } from "../operation.ts";
import { LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { limenRoot, repoRoot } from "../project/git.ts";
import { inheritedPlanning } from "../project/planning.ts";
import { copiedText, copiedTree } from "../project/published-copy.ts";
import { quoteStands } from "../quote.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { jobOfScope, ownJobScope } from "../runtime/launcher.ts";
import { openTicketRefusal } from "../spec/lanes.ts";
import type { Decision } from "./decisions.ts";
import {
	coordinatorQuestion,
	escalationActions,
	oneLine,
	projectQuestions,
	type QuestionEntry,
	questionNumber,
	questionsFolder,
	RULE_REFERENCE,
} from "./questions.ts";
import type { OwnerRequest } from "./request.ts";

/** A source of `limen answer`: a path and a line number from 1. */
const SOURCE = /^(.+):([1-9]\d*)$/;
/** A question number as `limen answer` takes it. */
const QUESTION_NUMBER = /^Q-\d{3,}$/;
/** The fewest and the most options of a decision (T-05 (1)). */
const FEWEST_OPTIONS = limitValue("ask-fewest-options");
const MOST_OPTIONS = limitValue("ask-most-options");

/** A part of `limen ask` by its flag's name: the question, the options, and the text parts. */
type Part = "question" | "option" | (typeof ASK_TEXTS)[number];
/** Every part, in the order a refusal names them. */
const PARTS: readonly Part[] = ["question", "option", ...ASK_TEXTS];
/**
 * The parts each kind of question needs, by who asks it (T-05 (1), T-15 (2)–(4), R-068 Change 2): a job's decision
 * has what it committed and what blocks it, the coordinator's the rule that makes it the owner's, and a request no
 * options.
 */
const SHAPES = {
	"a job's decision": ["question", "know", "option", "recommend", "because", "committed", "blocked"],
	"the coordinator's decision": ["question", "know", "option", "recommend", "because", "rule"],
	"a request": ["need", "without", "question"],
} as const satisfies Record<string, readonly Part[]>;
type Shape = keyof typeof SHAPES;

/**
 * The parts `limen ask` was given, by its flags; `options` holds each `--option` in its order, and `ticket` the number
 * of the open ticket the coordinator's question is about, if it names one.
 */
export type AskParts = {
	readonly kind: Exclude<QuestionKind, "escalation">;
	readonly options: readonly string[];
	readonly ticket: string | undefined;
} & {
	readonly [K in Exclude<Part, "option">]: string | undefined;
};
/** Who asks: a running worker of the project, by its record, or the project's registered coordinator. */
type Asker = { readonly root: string } & (
	| { readonly kind: "job"; readonly id: string; readonly jobDir: string }
	| { readonly kind: "coordinator" }
);
/** What `limen ask` recorded: the question, and the job that asked it, if a job did. */
export type Asked = { readonly question: Question; readonly job: string | undefined };
/** A closed question: the question, the answer of shape `A` that closed it, and the job that asked it, if a job did. */
type Closed<A extends QuestionAnswer> = {
	readonly question: Question;
	readonly answer: A;
	readonly job: string | undefined;
};
/** What `limen answer` closed, with a quote that stands on main (T-05 (2)). */
export type Answered = Closed<QuotedAnswer>;
/** What `limen decide --answers` closed, with the owner's answer and the decision entry it names (T-05 (3), R-180). */
export type DecidedAnswer = Closed<OwnerAnswer> & { readonly entry: Decision };

/**
 * A request `limen migrate` opens for an older ticket's question (R-075): its parts, when it was asked, and the number
 * of that ticket, whose wait for the owner it is (R-145 Change 6).
 */
export type DatedRequest = OwnerRequest & { readonly asked: string; readonly ticket: string };
/** The request of the project that holds a `DatedRequest`, and whether the call that returned it opened it. */
export type HeldRequest = { readonly question: Question; readonly opened: boolean };

/** A question as its file holds it. */
function questionText(question: Question): string {
	return `${JSON.stringify(question, null, 2)}\n`;
}

/**
 * The reads of the job records the numbering of `limen migrate`'s requests makes: a folder an older Limen wrote is
 * left out, since it holds no question (questions came with `record.json`, R-068) and the migration opens its requests
 * before its job steps move such folders (R-075 Change 2).
 */
const RECORDED: JobReader = {
	jobs: async (jobsRoot) => (await jobFolderNames(jobsRoot)).filter((id) => !unmigratedFolder(join(jobsRoot, id))),
	record: readRecord,
};

/**
 * The next free question number of the project at `root`, from Q-001 (R-068 Change 3): one more than the highest that a
 * question of its records, of its job archive or of the coordinator's files holds, so an archived job's number is
 * never given again; `reader` reads the records of `.limen/jobs/`. It runs under the questions lock, which every writer
 * of a question holds.
 */
async function nextQuestionId(root: string, reader?: JobReader): Promise<string> {
	const numbers = (await projectQuestions(root, reader)).map(({ question }) => questionNumber(question.id));
	for (const { jobDir } of await archivedJobs(root)) {
		const id = unmigratedFolder(jobDir) ? undefined : (await readRecord(jobDir))?.question?.id;
		numbers.push(id === undefined ? 0 : questionNumber(id));
	}
	return `Q-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
}

/**
 * Writes `asked` as the coordinator's question of the project at `root`, a file of its own in `.limen/questions/` with
 * the next free number, and returns it: the one write of a new question file, which `limen ask`, `limen escalate`
 * (src/owner/escalation.ts) and `limen migrate` make under the questions lock. `reader` reads the job records for the
 * number.
 */
export async function writeQuestion(root: string, asked: Omit<Question, "id">, reader?: JobReader): Promise<Question> {
	const question: Question = { id: await nextQuestionId(root, reader), ...asked };
	await atomicWrite(join(questionsFolder(root), `${question.id}.json`), questionText(question), { exclusive: true });
	return question;
}

/**
 * Resolves the coordinator's escalation `id` of the project at `root` with the owner's action `by` (R-178 Change 7):
 * under the questions lock, its file gets `resolved` with the time, unless it holds a resolution already, which stays,
 * so a step run again writes nothing. Only the seat sweep's escalation step calls it, on an owner channel record
 * (src/runtime/escalation-step.ts); no command of the coordinator or of a job does. Returns the question as its file
 * holds it then; undefined when no file holds it.
 */
export async function resolveEscalation(root: string, id: string, by: Resolution): Promise<Question | undefined> {
	return withLock({ folder: questionsFolder(root) }, async () => {
		const question = coordinatorQuestion(root, id);
		if (question === undefined || question.kind !== "escalation" || question.resolved !== undefined) {
			return question;
		}
		const resolved: Question = { ...question, resolved: { by, at: new Date().toISOString() } };
		await atomicWrite(join(questionsFolder(root), `${id}.json`), questionText(resolved));
		return resolved;
	});
}

/**
 * Opens each of `requests` as a request of the coordinator in the project at `root`, for `limen migrate` (R-075
 * Change 2): with no job and no asker to check, since the migration opens them for the questions older tickets held,
 * each with its ticket's number (R-145 Change 6). Under the questions lock each takes the next free number, unless a
 * request of the project with its question, its asked day and its ticket is there already: that request is its own, so
 * a migration cut between its requests and its commit opens none twice when it runs again (R-075 Decision (4)).
 * Returns the request of each, in their order; `opened` gets each request it writes as soon as it is written, so a
 * failure of a later one can name those that stay (T-38 (3), R-232).
 */
export async function openRequests(
	root: string,
	requests: readonly DatedRequest[],
	opened: (question: Question) => void,
): Promise<HeldRequest[]> {
	return withLock({ folder: questionsFolder(root) }, async () => {
		const held: HeldRequest[] = [];
		for (const { question: text, asked, need, without, ticket } of requests) {
			const found = (await projectQuestions(root, RECORDED)).find(
				({ question }) =>
					question.kind === "request" &&
					question.question === text &&
					question.asked.slice(0, 10) === asked.slice(0, 10) &&
					question.ticket === ticket,
			);
			if (found !== undefined) {
				held.push({ question: found.question, opened: false });
				continue;
			}
			const request = { kind: "request", asked, question: text, ticket, need, without } as const;
			const question = await writeQuestion(root, request, RECORDED);
			opened(question);
			held.push({ question, opened: true });
		}
		return held;
	});
}

/**
 * `limen ask` (T-26 (1), T-38): validate finds who asks, checks every part of its question's kind, the open ticket a
 * coordinator's question names in the checkout's `planned/` and `active/` (R-145 Change 6) and the rule a coordinator's
 * decision names; apply numbers the question under the questions lock and writes it, a job's into its running record,
 * the coordinator's into a file of its own. `again` is the command line, the `next` of STATE_CHANGED.
 */
export async function askOwner(parts: AskParts, cwd: string, again: string): Promise<Asked> {
	return runOperation<{ readonly asker: Asker; readonly question: Omit<Question, "id" | "asked"> }, Asked>({
		again,
		validate: async (view) => {
			const asker = await askerOf(view, cwd);
			const question = checkedParts(parts, asker);
			const why =
				"a question about it would wait for the owner on work that is over; ask about an open ticket, or with no --ticket";
			const closed = question.ticket === undefined ? undefined : openTicketRefusal(asker.root, question.ticket, why);
			if (closed !== undefined) {
				throw closed;
			}
			if (question.rule !== undefined) {
				checkRule(asker.root, question.rule);
			}
			return { asker, question };
		},
		lock: ({ asker }) => ({ folder: questionsFolder(asker.root) }),
		apply: async ({ asker, question: asked }) => {
			const { kind, question: text, ...rest } = asked;
			const parts = { kind, asked: new Date().toISOString(), question: text, ...rest };
			if (asker.kind === "coordinator") {
				return { question: await writeQuestion(asker.root, parts), job: undefined };
			}
			const question: Question = { id: await nextQuestionId(asker.root), ...parts };
			const written = await transition(asker.jobDir, {
				from: ["running"],
				set: (record) => (record.question === undefined ? { question } : {}),
			});
			if (written?.question?.id !== question.id) {
				throw stateChanged(`the state of job ${asker.id}`, again);
			}
			return { question, job: asker.id };
		},
	});
}

/**
 * Who runs `limen ask`: outside every job's scope, the registered coordinator of the project at `cwd`, or the refusal
 * NOT_COORDINATOR; inside one, the worker of that scope (`askingJob`).
 */
async function askerOf(view: StateView, cwd: string): Promise<Asker> {
	const scope = ownJobScope();
	if (scope !== undefined) {
		return askingJob(view, cwd, scope);
	}
	const root = limenRoot(cwd);
	const coordinator = await registeredCoordinator(root);
	if (coordinator instanceof LimenError) {
		throw coordinator;
	}
	return { kind: "coordinator", root };
}

/**
 * The job that asks from its scope `scope`: the job's id and its project's root come from the environment as a hint of
 * where its record is (`inheritedPlanning`, which also checks that the record names this worktree, T-03), and the
 * scope must be that job's. The record must be a running worker of no group that has asked no question yet: any other
 * role refuses with ASK_NOT_WORKER, a second question with QUESTION_ASKED. The state is a held fact (T-38 (2)).
 */
async function askingJob(view: StateView, cwd: string, scope: string): Promise<Asker> {
	const id = jobOfScope(scope);
	const planning = inheritedPlanning(repoRoot(cwd));
	if (id === undefined || planning === undefined || transport("LIMEN_JOB_ID") !== id) {
		throw refused(
			"ASK_NOT_WORKER",
			`this process runs in the scope ${scope}, which is no running worker of this project; only a running worker in its own worktree, or the registered coordinator, asks the owner`,
		);
	}
	const jobDir = join(planning.root, ".limen", "jobs", id);
	await view.hold(`the state of job ${id}`, async () => {
		const record = await view.record(jobDir);
		if (record?.state !== "running" || record.role !== "worker" || record.group !== null) {
			const what = record === undefined ? "has no record" : `is a ${record.role ?? "job"} in state ${record.state}`;
			throw refused(
				"ASK_NOT_WORKER",
				`job ${id} ${what}${record?.group ? ` in group ${record.group}` : ""}; only a running worker of no group, or the registered coordinator, asks the owner`,
			);
		}
		if (record.question !== undefined) {
			throw refused(
				"QUESTION_ASKED",
				`job ${id} asked ${record.question.id} already, and a job asks one question as its last step; end your turn, and the coordinator answers it`,
			);
		}
		return "running";
	});
	return { kind: "job", id, jobDir, root: planning.root };
}

/** The value of `part` that `parts` gives, trimmed; undefined when it gives none. */
function given(parts: AskParts, part: Exclude<Part, "option">): string | undefined {
	return parts[part]?.trim();
}

/**
 * The question's kind and parts from `parts`, each trimmed, once they are exactly the parts of its shape (`SHAPES`):
 * a job asks only a decision (ASK_KIND), and names no ticket, since its question belongs to its job's ticket
 * (ASK_TICKET, a usage error, R-145 Decision (4)); a part missing or empty, options outside 2–3 or a part of another
 * shape refuse with QUESTION_PARTS, which names every one (T-05 (1), T-15). The coordinator's ticket is kept in upper
 * case.
 */
function checkedParts(parts: AskParts, asker: Asker): Omit<Question, "id" | "asked"> {
	if (asker.kind === "job" && parts.ticket !== undefined) {
		throw usageError(
			"ASK_TICKET",
			"a job's question belongs to its job's ticket, which its record names, so a worker gives no --ticket; ask again without it",
		);
	}
	if (asker.kind === "job" && parts.kind === "request") {
		throw refused(
			"ASK_KIND",
			"a job asks only --kind decision: a request says what the coordinator does without it, which only the coordinator knows; give your question as a decision with its options",
		);
	}
	const shape: Shape =
		parts.kind === "request" ? "a request" : asker.kind === "job" ? "a job's decision" : "the coordinator's decision";
	const needed: readonly Part[] = SHAPES[shape];
	const options = parts.options.map((option) => option.trim());
	const has = (part: Part) => (part === "option" ? options.length > 0 : given(parts, part) !== undefined);
	const missing = needed.filter((part) => part !== "option" && !given(parts, part));
	const foreign = PARTS.filter((part) => !needed.includes(part) && has(part));
	const counted = options.length < FEWEST_OPTIONS || options.length > MOST_OPTIONS;
	const optionsWrong = needed.includes("option") && (counted || options.some((option) => !option));
	const needs = `${FEWEST_OPTIONS} or ${MOST_OPTIONS}`;
	const problems = [
		...(missing.length ? [`${missing.map((part) => `--${part}`).join(", ")} missing or empty`] : []),
		...(optionsWrong ? [`${options.length} --option given, each non-empty, where it needs ${needs}`] : []),
		...(foreign.length ? [`${foreign.map((part) => `--${part}`).join(", ")} not a part of it`] : []),
	];
	if (problems.length > 0) {
		throw refused(
			"QUESTION_PARTS",
			`${shape} needs ${needed.map((part) => `--${part}`).join(", ")}, and here ${problems.join("; ")}; give every part and ask again`,
		);
	}
	const texts = Object.fromEntries(
		ASK_TEXTS.flatMap((part) => {
			const value = given(parts, part);
			return value === undefined ? [] : [[part, value]];
		}),
	);
	return {
		kind: parts.kind,
		question: given(parts, "question") ?? "",
		...(parts.ticket === undefined ? {} : { ticket: parts.ticket.toUpperCase() }),
		...(options.length ? { options } : {}),
		...texts,
	};
}

/** Whether `path` names a file inside a tree: relative, with no `..` part. */
function insideTree(path: string): boolean {
	return !path.startsWith("/") && !path.split("/").includes("..");
}

/** The anchor of a Markdown heading's text: lower case, its punctuation left out, each space a hyphen. */
function anchorOf(heading: string): string {
	return heading
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, "")
		.replace(/\s/g, "-");
}

/**
 * The rule of a coordinator's decision (T-15 (2)): a reference `path#anchor` must name a file of the published copy and
 * a heading in it whose anchor (`anchorOf`) is `anchor`, else RULE_NOT_FOUND; any other text is the reason in words.
 */
function checkRule(root: string, rule: string): void {
	const reference = RULE_REFERENCE.exec(rule);
	if (reference === null) {
		return;
	}
	const [, path = "", anchor = ""] = reference;
	const tree = copiedTree(root);
	const text = insideTree(path) ? copiedText(tree, path) : undefined;
	const where = `the published copy at ${tree.commit.slice(0, 12)}`;
	if (text === undefined) {
		throw refused(
			"RULE_NOT_FOUND",
			`--rule ${rule}: ${where} holds no file ${path}; name a file of main and a heading of it as path#anchor, or say in words why the owner decides`,
		);
	}
	const anchors = text.split("\n").flatMap((line) => {
		const heading = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line)?.[1];
		return heading === undefined ? [] : [anchorOf(heading)];
	});
	if (!anchors.includes(anchor)) {
		throw refused(
			"RULE_NOT_FOUND",
			`--rule ${rule}: ${path} in ${where} has no heading whose anchor is ${anchor}; a heading's anchor is its text in lower case, punctuation left out and each space a hyphen`,
		);
	}
}

/** What `limen answer` was given: the question's number, the source `path:line` and the quote. */
export type AnswerInput = { readonly id: string; readonly source: string; readonly quote: string };
/** What answer's validate found: the project, the open question, and the answer it writes. */
type AnswerPlan = { readonly root: string; readonly entry: QuestionEntry; readonly answer: Omit<QuotedAnswer, "at"> };

/**
 * `limen answer` (T-05 (2), T-26 (1), T-38): validate checks that the registered coordinator runs it, that the
 * question is open and its job has ended, and that the quote stands verbatim in line `line` of `path` in the published
 * copy; apply writes the answer under the questions lock (`writeAnswer`). It starts nothing: for a job's question the
 * caller's `next` continues the job (`answerNext`).
 */
export async function answerQuestion(input: AnswerInput, cwd: string, again: string): Promise<Answered> {
	return runOperation<AnswerPlan, Answered>({
		again,
		validate: async (view) => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			if (!QUESTION_NUMBER.test(input.id)) {
				throw usageError("BAD_QUESTION_ID", `${JSON.stringify(input.id)} is no question number such as Q-007`);
			}
			const source = sourceOf(input.source);
			const entry = await openEntry(root, input.id, view);
			await view.hold(
				`question ${input.id}`,
				async () => (await openEntry(root, input.id, view)).job?.record.state ?? "the coordinator's",
			);
			const commit = await view.hold(`the quote at ${input.source}`, () =>
				quotedCommit(root, source, input.quote, input.id),
			);
			return { root, entry, answer: { source: input.source, quote: input.quote, commit } };
		},
		lock: ({ root }) => ({ folder: questionsFolder(root) }),
		apply: async ({ entry, answer: quoted }) => {
			const answer: QuotedAnswer = { ...quoted, at: new Date().toISOString() };
			await writeAnswer(entry, answer);
			return { question: entry.question, answer, job: entry.job?.id };
		},
	});
}

/**
 * Writes `answer` into the open question `entry` (T-25 (1)): a job's into its finished record by the marker `answered`
 * (`writeMarker`), a coordinator's into its file. The one writer of an answer, which `limen answer` and `limen decide
 * --answers` call under the questions lock, after `openEntry` found the question open (R-180 Decision (2)).
 */
export async function writeAnswer(entry: QuestionEntry, answer: QuestionAnswer): Promise<void> {
	if (entry.job !== undefined) {
		await writeMarker(entry.job.jobDir, { answered: answer });
	} else if (entry.file !== undefined) {
		await atomicWrite(entry.file, questionText({ ...entry.question, answer }));
	}
}

/** The `path:line` of `source`, or BAD_SOURCE (a usage error) for another form or a path out of the tree. */
function sourceOf(source: string): { readonly path: string; readonly line: number } {
	const found = SOURCE.exec(source);
	const path = found?.[1] ?? "";
	if (found === null || !insideTree(path)) {
		throw usageError(
			"BAD_SOURCE",
			`--source ${JSON.stringify(source)} is no path:line of a file of main, such as docs/decisions.md:12, relative and with no .. part`,
		);
	}
	return { path, line: Number(found[2]) };
}

/**
 * The open question `id` of the project at `root`, as `reader` reads the records, the records as they are when none is
 * given: the one rule of a question that takes an answer, by a quote or by the owner's decision (T-25, R-180 Decision
 * (2)). QUESTION_NOT_FOUND when no record or file holds it, QUESTION_CLOSED once it has an answer, which it names, the
 * owner resolved it or its job was abandoned, QUESTION_ESCALATION for an escalation, which only the owner channel's
 * action closes (T-05 3a, R-178 Decision (9)), and JOB_NOT_FINISHED while the job that asked it still runs, since only
 * its end puts it in `needs-decision`.
 */
export async function openEntry(root: string, id: string, reader?: JobReader): Promise<QuestionEntry> {
	const entry = (await projectQuestions(root, reader)).find(({ question }) => question.id === id);
	if (entry === undefined) {
		throw refused(
			"QUESTION_NOT_FOUND",
			`${id} is no question of ${root}; limen status lists the open ones`,
			"limen status",
		);
	}
	const { answer } = entry.question;
	if (answer !== undefined) {
		const by = "decision" in answer ? `the owner's decision ${answer.decision}` : answer.source;
		throw refused("QUESTION_CLOSED", `${id} is closed: ${by} answered it at ${answer.at}`);
	}
	if (entry.job?.record.abandoned !== undefined) {
		throw refused("QUESTION_CLOSED", `${id} is closed: limen abandon gave up on job ${entry.job.id}, which asked it`);
	}
	const { resolved, kind, ticket } = entry.question;
	if (resolved !== undefined) {
		throw refused("QUESTION_CLOSED", `${id} is closed: the owner's ${resolved.by} resolved it at ${resolved.at}`);
	}
	if (kind === "escalation") {
		const [round, abandon] = escalationActions(root, id);
		throw refused(
			"QUESTION_ESCALATION",
			`${id} is the escalation of ${ticket ?? "a ticket"}, which no quote closes: only the owner closes it, through the owner channel's ${round} for one more round or ${abandon}; tell the owner, and Limen wakes you once the owner chose`,
		);
	}
	if (entry.job !== undefined && !isTerminal(entry.job.record.state)) {
		throw refused(
			"JOB_NOT_FINISHED",
			`job ${entry.job.id}, which asked ${id}, still runs; Limen wakes you when it ends, and then you answer ${id}`,
		);
	}
	return entry;
}

/**
 * The commit of the published copy of the project at `root` whose file `source.path` holds `quote` verbatim in line
 * `source.line`: SOURCE_NOT_FOUND when the copy holds no such file, QUOTE_NOT_FOUND when that line does not hold the
 * quote, or the quote is blank (src/quote.ts). Each names the copy's commit and the step: quote the words that stand
 * there, or leave the question to the owner (T-05 (2)).
 */
function quotedCommit(
	root: string,
	source: { readonly path: string; readonly line: number },
	quote: string,
	id: string,
): string {
	const tree = copiedTree(root);
	const where = `the published copy at ${tree.commit.slice(0, 12)}`;
	const text = copiedText(tree, source.path);
	if (text === undefined) {
		throw refused(
			"SOURCE_NOT_FOUND",
			`${where} holds no file ${source.path}; quote a file of main, or leave ${id} to the owner`,
		);
	}
	const line = text.split("\n")[source.line - 1];
	if (line === undefined || !quoteStands(line, quote)) {
		const holds = line === undefined ? "has no such line" : `holds ${JSON.stringify(line)}`;
		throw refused(
			"QUOTE_NOT_FOUND",
			`the quote does not stand in line ${source.line} of ${source.path} in ${where}, which ${holds}; quote the exact words of one line, or leave ${id} to the owner`,
		);
	}
	return tree.commit;
}

/**
 * The `next` of an answer to a job's question (T-07, R-068 Change 5): `limen continue <id> "<task>"`, its task built by
 * code from the records (D-046 (1)): the question, and the source and the quote of an answer from main, or the id and
 * the text of the owner's decision (R-180 Change 5); null for the coordinator's question, which no job waits for.
 */
export function answerNext(closed: Answered | DecidedAnswer): string | null {
	const { question, job } = closed;
	if (job === undefined) {
		return null;
	}
	const asked = `Your question ${question.id} is answered`;
	const answer =
		"entry" in closed
			? `${asked} by the owner. Question: ${oneLine(question.question)} Answer: decision ${closed.entry.id}: "${oneLine(closed.entry.decision)}".`
			: `${asked} from main. Question: ${oneLine(question.question)} Answer: ${closed.answer.source} says "${oneLine(closed.answer.quote)}".`;
	return limenCommand("continue", { positionals: [job, `${answer} Continue the work with this answer.`] });
}
