// `limen decide` (A-034, T-42, R-072), the one writer of the owner's decisions that src/owner/decisions.ts reads, an
// operation of T-38: it writes an entry only for the registered coordinator, and only when its quote stands in an owner
// message (src/job/usage.ts, `ownerText`, T-16) of the coordinator's current Pi session, which Pi's bash tool names in
// PI_SESSION_FILE, a location hint that the registration's list of sessions and the session folder check (gate 2 §2).
// With `--answers Q-NNN` the decision is the owner's answer to that question (T-05 (3), R-180): the entry names the
// question, its scope and end default to the question's ticket, and the question closes with an answer that names the
// entry, through the rule of an answerable question and the one writer of an answer of src/owner/question-changes.ts
// (T-25). The entry and the answer are two writes: an active entry that answers an open question is what a run cut
// between them left, and the same command run again completes it (T-38 (3)); one revoked, superseded or expired since
// answers nothing, so the run again writes a new entry (R-074). Every refusal comes before the first write. Once both
// locks are released, the owner's answer opens the ticket that records it in `docs/`, through the writer of `limen
// ticket new` and the operation of `limen ticket commit` (T-05 (4), D-242 (4), R-074), so a failure of either leaves
// the decision recorded and the question closed. The operation has a module of its own, so that `limen status`, which
// reads the entries, reaches no write (T-04, R-180 Decision (7)).
import { lstat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { DECISION_ID, type OwnerAnswer, QUESTION_ID } from "../job/record.ts";
import { questionTicket } from "../job/rounds.ts";
import { ownerWords, readSessionFile } from "../job/usage.ts";
import { withLock } from "../lock.ts";
import { type Operation, runOperation, type StateView, stateChanged, stepFailure } from "../operation.ts";
import { failureOf, isRefusal, LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { limenRoot } from "../project/git.ts";
import { quoteStands } from "../quote.ts";
import { type Registration, registeredCoordinator, registrationFile } from "../runtime/coordinator-registration.ts";
import { coordinatorId, coordinatorSessions } from "../runtime/coordinator-session.ts";
import { localDay, openTicketRefusal } from "../spec/lanes.ts";
import { type WholeTicket, type WrittenTicket, writeNewTicket } from "../spec/ticket-folders.ts";
import { ticketCommitOperation } from "../spec/ticket-moves.ts";
import { missingPath } from "../system-error.ts";
import {
	DAY,
	type Decision,
	type DecisionEntry,
	decisionNumber,
	decisionState,
	decisionsFolder,
	isDecision,
	isRevoke,
	projectDecisions,
	SCOPE,
	stateWords,
	todayIn,
} from "./decisions.ts";
import { type DecidedAnswer, openEntry, writeAnswer } from "./question-changes.ts";
import { oneLine, type QuestionEntry, questionsFolder } from "./questions.ts";

/** The end of a ticket's decision at its ticket's close, which a project's decision has not. */
const TICKET_DONE = "ticket-done";
/** The end of a decision that only a later revoke or supersede gives. */
const REVOKED = "revoked";
/** The file name Pi 1.11.0 gives a session's file, `<time>_<session id>.jsonl` (`core/session-manager.js:737`). */
const SESSION_FILE = /^[^_]+_(.+)\.jsonl$/;

/**
 * What `limen decide` was given: the quote, the decision's text, its scope and end, the entry it ends, if any, and the
 * question it answers, if any.
 */
export type DecideInput = {
	readonly quote: string;
	readonly decision: string | undefined;
	readonly scope: string | undefined;
	readonly until: string | undefined;
	readonly supersedes: string | undefined;
	readonly revokes: string | undefined;
	readonly answers: string | undefined;
};
/** A decision's form: its text, scope and end, the entry it supersedes and the question it answers, if any. */
type DecisionForm = {
	readonly kind: "decision";
	readonly decision: string;
	readonly scope: string;
	readonly until: string;
	readonly supersedes: string | undefined;
	readonly answers: string | undefined;
};
/** The entry `limen decide` writes, once its form is checked: a decision, or a revoke. */
type Form = DecisionForm | { readonly kind: "revoke"; readonly revokes: string };
/** The form the flags alone give: a decision with no scope leaves it to the question it answers (`scoped`). */
type FlagForm = Form | (Omit<DecisionForm, "scope"> & { readonly scope: undefined });
/** What decide's validate found: the project, the entry's form, the quote and the session it stands in. */
type DecidePlan = { readonly root: string; readonly form: Form; readonly quote: string; readonly session: string };
/**
 * What decide's apply wrote: the entry, or the one a cut run wrote, and, with `--answers`, the question that entry
 * closed (R-180).
 */
type Recorded = { readonly entry: DecisionEntry; readonly answered: DecidedAnswer | undefined };
/**
 * The ticket `decide --answers` opened to record the answer in `docs/`: its number, its file, and its commit (R-074),
 * with the line of each source of the picture map that commit rewrote (R-167).
 */
export type OpenedTicket = WrittenTicket & {
	readonly commit: string | undefined;
	readonly rewritten: readonly string[];
};
/**
 * What `limen decide` did: the entry it wrote, or the one a cut run wrote, and, with `--answers`, the question that
 * entry closed (R-180) and the ticket that records the answer in `docs/` (R-074).
 */
export type Decided = {
	readonly entry: DecisionEntry;
	readonly answered: (DecidedAnswer & { readonly ticket: OpenedTicket }) | undefined;
};

/** The decision register that the Check of the ticket of an owner's answer reads (T-05 (4), D-242 (4)). */
const REGISTER = "docs/decisions.md";

/** `value` of `flag` as an entry id, or BAD_DECISION_ID, a usage error. */
function entryId(flag: string, value: string): string {
	if (!DECISION_ID.test(value)) {
		throw usageError(
			"BAD_DECISION_ID",
			`${flag} ${JSON.stringify(value)} is no entry id; give one such as D-001, as limen status lists them`,
		);
	}
	return value;
}

/** `value` of `--answers` as a question number, or BAD_QUESTION_ID, a usage error, as `limen answer` refuses one. */
function questionId(value: string): string {
	if (!QUESTION_ID.test(value)) {
		throw usageError(
			"BAD_QUESTION_ID",
			`--answers ${JSON.stringify(value)} is no question number; give one such as Q-007, as limen status lists them`,
		);
	}
	return value;
}

/** `scope` as a scope, `project` or `ticket:FNNN`, or BAD_SCOPE, a usage error. */
function checkedScope(scope: string): string {
	if (!SCOPE.test(scope)) {
		throw usageError(
			"BAD_SCOPE",
			`--scope ${JSON.stringify(scope)} is no scope; give project, or ticket:FNNN for one ticket, such as ticket:F012`,
		);
	}
	return scope;
}

/** Whether `value` is a day of the calendar as `YYYY-MM-DD`: 2026-02-30 is none. */
function isDay(value: string): boolean {
	const found = DAY.exec(value);
	if (found === null) {
		return false;
	}
	const [, year = "", month = "", day = ""] = found;
	return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toISOString().slice(0, 10) === value;
}

/**
 * `until` as the end of a project's decision, when `project`, or else of a ticket's, on the seat's local day `today`,
 * or BAD_UNTIL, a usage error: `revoked`; `ticket-done` for a ticket's decision alone; or a day of the calendar from
 * `today` on, since one before it would end the decision before it holds.
 */
function checkedUntil(until: string, project: boolean, today: string): string {
	if (until === REVOKED || (until === TICKET_DONE && !project)) {
		return until;
	}
	if (until === TICKET_DONE) {
		throw usageError(
			"BAD_UNTIL",
			"--until ticket-done ends a decision with its ticket, and --scope project names none; give a day such as 2026-12-31, or revoked",
		);
	}
	if (!isDay(until)) {
		throw usageError(
			"BAD_UNTIL",
			`--until ${JSON.stringify(until)} is no end; give a day of the calendar as YYYY-MM-DD, through which the decision holds, ticket-done for a ticket's decision, or revoked`,
		);
	}
	if (until < today) {
		throw usageError(
			"BAD_UNTIL",
			`--until ${until} is before today, ${today}, so the decision would end before it holds; give today or a later day`,
		);
	}
	return until;
}

/**
 * The revoke of `revokes` that `input` records, or DECISION_FORM, a usage error (R-072 Change 4): it has no decision,
 * `--scope`, `--until`, `--supersedes` or `--answers`, since a revoke answers no question (R-180 Decision (5)).
 */
function revokeForm(input: DecideInput, revokes: string): Form {
	const given = [
		...(input.decision === undefined ? [] : ["a decision"]),
		...(input.scope === undefined ? [] : ["--scope"]),
		...(input.until === undefined ? [] : ["--until"]),
		...(input.supersedes === undefined ? [] : ["--supersedes"]),
		...(input.answers === undefined ? [] : ["--answers"]),
	];
	if (given.length > 0) {
		throw usageError(
			"DECISION_FORM",
			`a revoke ends an active entry with the owner's words, and here it has ${given.join(", ")} too; give --quote and --revokes alone, or supersede the entry with a new decision`,
		);
	}
	return { kind: "revoke", revokes: entryId("--revokes", revokes) };
}

/**
 * The form of what `input` records, from its flags alone, or DECISION_FORM, a usage error (R-072 Change 4): a revoke
 * (`revokeForm`), or a decision with its text, not blank, `--scope` and `--until`. With `--answers` both may go (R-180
 * Change 3): the question's ticket is then the scope (`scoped`) and `ticket-done` the end of a ticket's decision, while
 * `--scope project` still needs its `--until`. Then BAD_SCOPE, BAD_UNTIL, BAD_DECISION_ID and BAD_QUESTION_ID check
 * each value.
 */
function checkedForm(input: DecideInput, today: string): FlagForm {
	if (input.revokes !== undefined) {
		return revokeForm(input, input.revokes);
	}
	const decision = input.decision?.trim() ?? "";
	const answering = input.answers !== undefined;
	const until = input.until ?? (answering && input.scope !== "project" ? TICKET_DONE : undefined);
	const missing = [
		...(decision ? [] : ["the decision's text"]),
		...(input.scope === undefined && !answering ? ["--scope"] : []),
		...(until === undefined ? ["--until"] : []),
	];
	if (until === undefined || missing.length > 0) {
		const defaults = answering
			? " (with --answers, the question's ticket and ticket-done, but --until for the project)"
			: "";
		throw usageError(
			"DECISION_FORM",
			`a decision needs its text, --scope and --until${defaults}, and here ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing or empty; or give --quote and --revokes alone to end an entry`,
		);
	}
	const scope = input.scope === undefined ? undefined : checkedScope(input.scope);
	return {
		kind: "decision",
		decision,
		scope,
		until: checkedUntil(until, scope === "project", today),
		supersedes: input.supersedes === undefined ? undefined : entryId("--supersedes", input.supersedes),
		answers: input.answers === undefined ? undefined : questionId(input.answers),
	};
}

/**
 * `form` with its scope: the one `--scope` gave, or else `ticket:<FNNN>` of the ticket of the question `question` that
 * it answers (R-180 Change 3). DECISION_FORM, a refusal, for a question about no ticket, since its record, not the
 * flags, decides that (R-180 Decision (5)).
 */
function scoped(form: FlagForm, question: QuestionEntry | undefined): Form {
	if (form.kind === "revoke") {
		return form;
	}
	if (form.scope !== undefined) {
		return { ...form, scope: form.scope };
	}
	const ticket = question === undefined ? undefined : questionTicket(question);
	if (ticket === undefined) {
		throw refused(
			"DECISION_FORM",
			`${form.answers} is about no ticket, so the decision that answers it has no ticket's scope to take; give --scope project with --until, or --scope ticket:FNNN of the open ticket it is about`,
		);
	}
	return { ...form, scope: `ticket:${ticket}` };
}

/** SESSION_NOT_REGISTERED of the session file `file`, which says `why`. */
function notRegistered(file: string, why: string): LimenError {
	return refused(
		"SESSION_NOT_REGISTERED",
		`PI_SESSION_FILE names ${file}, which is no current session of the registered coordinator: ${why}; run limen decide with the coordinator session's own bash tool`,
	);
}

/**
 * The registered coordinator's current Pi session: the file PI_SESSION_FILE names, which Pi 1.11.0's bash tool sets for
 * every command (`core/tools/bash.js:162-174`), and its id. The variable is a location hint, so the file must lie
 * directly in the coordinator's session folder, be a regular file, and be the file of a session the registration lists:
 * NO_SESSION_FILE without the variable, SESSION_NOT_REGISTERED with why otherwise.
 */
async function currentSession(registration: Registration): Promise<{ readonly file: string; readonly id: string }> {
	const file = process.env.PI_SESSION_FILE?.trim();
	if (!file) {
		throw refused(
			"NO_SESSION_FILE",
			"PI_SESSION_FILE is not set, and limen decide reads the owner's words from the file of the coordinator's current Pi session, which Pi's bash tool names there; run it with the coordinator session's own bash tool",
		);
	}
	const folder = coordinatorSessions(coordinatorId(registration.root));
	if (resolve(dirname(file)) !== resolve(folder)) {
		throw notRegistered(file, `it is not directly in the registered coordinator's session folder ${folder}`);
	}
	const id = SESSION_FILE.exec(basename(file))?.[1];
	if (id === undefined || !registration.sessions?.includes(id)) {
		const named = id === undefined ? "its name is no Pi session file's, <time>_<session id>.jsonl" : `session ${id}`;
		throw notRegistered(
			file,
			`it is the file of ${named}, which the registration ${registrationFile(registration.root)} does not list`,
		);
	}
	const kind = await lstat(file).then(
		(found) => (found.isFile() ? undefined : "it is no regular file"),
		(error: unknown) => {
			if (missingPath(error)) {
				return "it does not exist";
			}
			throw error;
		},
	);
	if (kind !== undefined) {
		throw notRegistered(file, kind);
	}
	return { file, id };
}

/**
 * Checks that `quote` stands in an owner message (`ownerText`) of the session file `file` of session `id`, exactly and
 * not blank, by the one test `limen answer` also takes for its quote in a line (src/quote.ts, T-05 (2)); otherwise
 * QUOTE_NOT_FOUND, which says how many owner messages it read.
 */
function checkQuote(session: { readonly file: string; readonly id: string }, quote: string): void {
	const read = readSessionFile(session.file);
	const words = ownerWords(read);
	if (words.some((text) => quoteStands(text, quote))) {
		return;
	}
	const unread = read.unread.length === 0 ? "" : `, and ${read.unread.length} of its lines did not read`;
	throw refused(
		"QUOTE_NOT_FOUND",
		`the quote stands in none of the ${words.length} owner messages of the current session ${session.id}${unread}; a wake, Limen's context message and cue, a tool's result and the footer are no owner message. Quote the owner's exact words from a message of this session, or put the question to the owner with limen ask`,
	);
}

/**
 * Checks that the ticket a scope `scope` names is open in the checkout at `root` (`openTicketRefusal`): TICKET_CLOSED
 * once it is in `done/` or `dropped/`, since its decisions end with it, NO_TICKET when no lane holds it; a project's
 * scope names none.
 */
function checkTicket(root: string, scope: string): void {
	const code = SCOPE.exec(scope)?.[1];
	const why = "a ticket's decision ends with its ticket; record it for an open ticket, or for the project";
	const refusal = code === undefined ? undefined : openTicketRefusal(root, code, why);
	if (refusal !== undefined) {
		throw refusal;
	}
}

/**
 * Checks that `id` is an active decision of the project at `root`, which a supersede or a revoke ends: DECISION_NOT_FOUND
 * when no entry holds it, or a revoke does, which is no decision; DECISION_NOT_ACTIVE, with its state, once it holds no
 * more. It is a fact decide's apply reads again under the folder's lock (T-38 (2)).
 */
async function activeTarget(root: string, id: string): Promise<string> {
	const entries = await projectDecisions(root);
	const target = entries.find((entry) => entry.id === id);
	if (target === undefined || isRevoke(target)) {
		const what = target === undefined ? "no entry" : `a revoke of ${target.revokes}, no decision`;
		throw refused(
			"DECISION_NOT_FOUND",
			`${id} is ${what} of ${root}; limen status lists the active ones`,
			"limen status",
		);
	}
	const state = decisionState(target, entries, todayIn(root));
	if (state.kind !== "active") {
		const instead = state.kind === "superseded" ? `name ${state.by} instead` : "record a new decision instead";
		throw refused("DECISION_NOT_ACTIVE", `${id} is ${stateWords(state)}, so it holds no more; ${instead}`);
	}
	return state.kind;
}

/**
 * The active decision among `entries` of the project at `root` that answers the question `id`: the one a run cut
 * before the answer wrote. One revoked, superseded or expired since holds no more, so it answers nothing, and the run
 * again writes a new entry (R-074, R-180's review note 1).
 */
function answering(root: string, entries: readonly DecisionEntry[], id: string): Decision | undefined {
	const today = todayIn(root);
	return entries
		.filter(isDecision)
		.find((entry) => entry.answers === id && decisionState(entry, entries, today).kind === "active");
}

/**
 * Holds, for apply's re-check, that the entry `form` revokes or supersedes is active (`activeTarget`); not when an
 * active entry among `entries` answers the question `form` answers already, since that entry, a cut run's, superseded
 * the target and apply takes it as it is (R-180 Decision (6)).
 */
async function holdTarget(view: StateView, root: string, form: Form, entries: readonly DecisionEntry[]): Promise<void> {
	const target = form.kind === "revoke" ? form.revokes : form.supersedes;
	const cut =
		form.kind === "decision" && form.answers !== undefined && answering(root, entries, form.answers) !== undefined;
	if (target !== undefined && !cut) {
		await view.hold(`decision ${target}`, () => activeTarget(root, target));
	}
}

/** The next free entry id of the project at `root`, from D-001: one more than the highest. It runs under the folder's lock. */
async function nextDecisionId(root: string): Promise<string> {
	const numbers = (await projectDecisions(root)).map((entry) => decisionNumber(entry.id));
	return `D-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
}

/**
 * The decision `id` of `form` with the quote and session of `plan`, written now: its fields in the order of R-072
 * Change 3, the question it answers after the entry it supersedes (R-180).
 */
function newDecision(id: string, form: DecisionForm, plan: DecidePlan): Decision {
	const { decision, scope, until, supersedes, answers } = form;
	return {
		id,
		quote: plan.quote,
		decision,
		scope,
		until,
		...(supersedes === undefined ? {} : { supersedes }),
		...(answers === undefined ? {} : { answers }),
		session: plan.session,
		at: new Date().toISOString(),
	};
}

/** The entry of `plan` with the id `id`, written now: a revoke, or a decision (`newDecision`). */
function newEntry(id: string, plan: DecidePlan): DecisionEntry {
	if (plan.form.kind === "decision") {
		return newDecision(id, plan.form, plan);
	}
	return { id, quote: plan.quote, revokes: plan.form.revokes, session: plan.session, at: new Date().toISOString() };
}

/**
 * Writes the entry `made` gives with the next free id of the project at `root`, once, a file that no other write takes
 * (`exclusive`); the caller holds the decisions lock.
 */
async function written<T extends DecisionEntry>(root: string, made: (id: string) => T): Promise<T> {
	const entry = made(await nextDecisionId(root));
	await atomicWrite(join(decisionsFolder(root), `${entry.id}.json`), `${JSON.stringify(entry, null, 2)}\n`, {
		exclusive: true,
	});
	return entry;
}

/**
 * The apply of a decision `form` that answers the question `id` (R-180 Change 4), under the decisions lock that apply
 * holds: it takes the questions lock, before either write (R-180 Decision (6)), and reads the question again, so one
 * that another command closed since validate ends the run in STATE_CHANGED, with `again` in `next`, before its first
 * write. Then the active entry that answers the question already, a cut run's, is taken as it is, or else the new entry
 * is written; then the question takes the owner's answer that names the entry and quotes its words (`writeAnswer`).
 */
async function closeQuestion(plan: DecidePlan, form: DecisionForm, id: string, again: string): Promise<Recorded> {
	return withLock({ folder: questionsFolder(plan.root) }, async () => {
		const question = await openEntry(plan.root, id).catch((error: unknown) => {
			throw isRefusal(error) ? stateChanged(`question ${id}`, again) : error;
		});
		const earlier = answering(plan.root, await projectDecisions(plan.root), id);
		const entry = earlier ?? (await written(plan.root, (next) => newDecision(next, form, plan)));
		const answer: OwnerAnswer = { decision: entry.id, quote: entry.quote, at: new Date().toISOString() };
		await writeAnswer(question, answer);
		return { entry, answered: { question: question.question, answer, job: question.job?.id, entry } };
	});
}

/**
 * `limen decide` (A-034, T-26 (1), T-38): it records the entry (`decideOperation`), and, with `--answers`, once the
 * operation's locks are released, opens the ticket that records the owner's answer in `docs/` (`openRecordingTicket`,
 * T-05 (4), R-074). `again` is the command line.
 */
export async function decideOwner(input: DecideInput, cwd: string, again: string): Promise<Decided> {
	const { entry, answered } = await runOperation(decideOperation(input, cwd, again));
	if (answered === undefined) {
		return { entry, answered };
	}
	return { entry, answered: { ...answered, ticket: await openRecordingTicket(answered, cwd) } };
}

/**
 * The operation of `limen decide` (T-38): validate checks that the registered coordinator runs it, the entry's form and
 * values, the entries of the project, with `--answers` that the question is open and answerable (`openEntry`, R-180
 * Decision (2)) and the scope its ticket gives, that the quote stands in an owner message of the coordinator's current
 * session, that a ticket's scope names an open ticket, and that an entry it supersedes or revokes is active; apply
 * numbers the entry under the folder's lock and writes it once, and with `--answers` closes the question with it
 * (`closeQuestion`). `again` is the command line, the `next` of STATE_CHANGED.
 */
export function decideOperation(input: DecideInput, cwd: string, again: string): Operation<DecidePlan, Recorded> {
	return {
		again,
		validate: async (view: StateView) => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			const given = checkedForm(input, localDay());
			// A file of `.limen/decisions/` that is no entry refuses here, before the lock, rather than in apply.
			const entries = await projectDecisions(root);
			const answers = given.kind === "decision" ? given.answers : undefined;
			const form = scoped(given, answers === undefined ? undefined : await openEntry(root, answers, view));
			const session = await currentSession(coordinator);
			checkQuote(session, input.quote);
			if (form.kind === "decision") {
				checkTicket(root, form.scope);
			}
			await holdTarget(view, root, form, entries);
			return { root, form, quote: input.quote, session: session.id };
		},
		lock: ({ root }) => ({ folder: decisionsFolder(root) }),
		apply: async (plan) => {
			const { form } = plan;
			if (form.kind === "decision" && form.answers !== undefined) {
				return closeQuestion(plan, form, form.answers, again);
			}
			return { entry: await written(plan.root, (id) => newEntry(id, plan)), answered: undefined };
		},
	};
}

/**
 * `text` as one inline code span whose backtick run is longer than any run inside it, padded with a space where it
 * starts or ends with a backtick: the Outcome quotes the record's words as they are, and T-22's patterns, which skip
 * inline code, read none of them, so a ticket number or a branch the owner's words name refuses no commit.
 */
function codeSpan(text: string): string {
	const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
	const fence = "`".repeat(longest + 1);
	const padded = text.startsWith("`") || text.endsWith("`") ? ` ${text} ` : text;
	return `${fence}${padded}${fence}`;
}

/**
 * The sections of the ticket that records the owner's answer `answered` in `docs/` (T-05 (4), D-242 (4), R-074
 * Decision (3)): its Outcome names the entry's id, the question and the decision's text on one line, so the job that
 * works it needs no read of `.limen/`; its criteria are written up front, a Judgment that `docs/` describes the
 * decision and a Check that the decision register names the question.
 */
function recordingTicket(answered: DecidedAnswer): WholeTicket {
	const { question, entry } = answered;
	const asked = codeSpan(oneLine(question.question));
	const outcome = `docs/ describes decision ${entry.id}, the owner's answer to question ${question.id}, and the decision register ${REGISTER} names ${question.id}. Question: ${asked} Decision: ${codeSpan(oneLine(entry.decision))}`;
	const judgment = `docs/ describes decision ${entry.id}, the owner's answer to ${question.id}.`;
	return {
		outcome,
		criteria: () => [
			{ id: "AC-1", kind: "judgment", text: judgment },
			{ id: "AC-2", kind: "check", text: `grep -qw ${question.id} ${REGISTER}` },
		],
	};
}

/**
 * Opens the ticket that records the owner's answer `answered` in `docs/` (T-05 (4), D-242 (4)), once decide's locks
 * are released: the writer of `limen ticket new` writes it in `planned/` with its criteria, and the operation of `limen
 * ticket commit` commits it through the project's hooks, as `Ticket FNNN: Record decision Q-NNN in docs/`. The decision
 * and the answer are written already, so a failure of either step says so (`notOpened`): before the ticket's file
 * exists no command of identifiers opens it with its criteria, so `next` is null; after, the commit's failure keeps its
 * own words and `next`, since only it knows whether its commit was made (N14): a hook's refusal names the ticket's
 * commit again, and a CHECKOUT_BEHIND, whose commit is made, names git's two commands and no Limen command.
 */
async function openRecordingTicket(answered: DecidedAnswer, cwd: string): Promise<OpenedTicket> {
	const title = `Record decision ${answered.question.id} in docs/`;
	const request = { title, touches: [], milestone: undefined, survey: false, estimate: undefined };
	const written = await writeNewTicket(request, cwd, recordingTicket(answered)).catch((error: unknown) => {
		const by = `${limenCommand("ticket new", { positionals: [title] })}, its Outcome and criteria, then limen ticket commit`;
		throw notOpened(answered, `the ticket that records it in docs/ was not opened, so open it with ${by}`, error, null);
	});
	const commit = limenCommand("ticket commit", { positionals: [written.code] });
	const committing = { root: () => limenRoot(cwd), code: written.code, again: commit };
	const committed = await runOperation(ticketCommitOperation(committing)).catch((error: unknown) => {
		const what = `ticket ${written.code}, which records it in docs/, is written in ${written.path}, and its commit did not finish`;
		throw notOpened(answered, what, error, "own");
	});
	return { ...written, commit: committed.commit, rewritten: committed.rewritten };
}

/**
 * The failure `error` of a step of the ticket that records `answered`, which comes after the decision and the answer
 * were written: it keeps its class and code, a refusal's too, since the ticket's own command refused before it wrote
 * anything, and a plain `Error` is the environment's (`stepFailure`, T-38 (3)); its message says first that the
 * decision is recorded and the question closed, then `what` of the ticket, then the failure's own message, and `next`
 * is null or, for `own`, the failure's own (D-046 (1)).
 */
function notOpened(answered: DecidedAnswer, what: string, error: unknown, next: "own" | null): LimenError {
	const failure = failureOf(isRefusal(error) ? error : stepFailure(error));
	const { entry, question } = answered;
	return new LimenError({
		class: failure.class,
		code: failure.code,
		message: `${entry.id} is recorded and ${question.id} is closed by it; ${what}: ${failure.message}`,
		next: next === "own" ? failure.next : null,
		cause: error,
	});
}

/** The line `limen decide` prints of the entry it wrote: its id and the entry, as `limen status` shows a decision. */
export function recordedLine(entry: DecisionEntry): string {
	if (isRevoke(entry)) {
		return `${entry.id} is recorded: it revokes ${entry.revokes}`;
	}
	const supersedes = entry.supersedes === undefined ? "" : `; it supersedes ${entry.supersedes}`;
	return `${entry.id} is recorded: ${oneLine(entry.decision)} (${entry.scope}, until ${entry.until})${supersedes}`;
}

/**
 * The line `limen decide --answers` prints of the ticket `ticket` it opened to record the entry `entry` in `docs/`,
 * then the line of each source of the picture map its commit rewrote.
 */
export function openedLine(entry: DecisionEntry, ticket: OpenedTicket): string {
	const commit = ticket.commit === undefined ? "" : `, committed in ${ticket.commit}`;
	const opened = `${ticket.code} is opened to record ${entry.id} in docs/: ${ticket.path}${commit}.`;
	return [opened, ...ticket.rewritten].join("\n");
}
