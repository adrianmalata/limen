// The one store of the owner's decisions (A-034, T-25 (1), R-072): each an entry `.limen/decisions/D-NNN.json` of the
// project, numbered from D-001 under the folder's lock, written once and atomically, and never changed, as R-068's
// questions are; an entry lies in the account-writable `.limen/`, under G2's accepted risk for Limen's own files. A
// decision has the owner's words that it rests on, the coordinator's text of it in plain technical English (T-13), a
// scope, the project or one ticket, and an end: a day, through which it holds on the seat's local calendar, its
// ticket's close, or a later revoke. A change is a new entry: one that supersedes an active decision, with its own
// words, or one that revokes it, with words and no decision. An entry's state is derived, never stored: `revoked by` or
// `superseded by` the later entry that names it, `expired` once its day has passed or its ticket is in `done/` or
// `dropped/`, else `active`. `limen decide` writes an entry only for the registered coordinator, and only when its
// quote stands in an owner message (src/job/usage.ts, `ownerText`, T-16) of the coordinator's current Pi session,
// which Pi's bash tool names in PI_SESSION_FILE, a location hint that the registration's list of sessions and the
// session folder check (gate 2 §2). Every refusal comes before the write (T-38). `limen status` lists the active
// entries and counts the others here.
import { lstat, readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { at, isoTime, matching, object, optional, parseJson, refusedValue, string } from "../boundary.ts";
import { SESSION_ID } from "../job/job.ts";
import { ownerWords, readSessionFile } from "../job/usage.ts";
import { runOperation, type StateView } from "../operation.ts";
import { LimenError, refused, usageError } from "../outcome.ts";
import { WIDTH } from "../parser.ts";
import { limenRoot } from "../project/git.ts";
import { type Registration, registeredCoordinator, registrationFile } from "../runtime/coordinator-registration.ts";
import { coordinatorId, coordinatorSessions } from "../runtime/coordinator-session.ts";
import { closedFeatures, localDay } from "../spec/lanes.ts";
import { TICKET_FORM } from "../spec/ticket-number.ts";
import { laneFolders } from "../spec/tickets.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { oneLine } from "./questions.ts";

/** An entry's file in `.limen/decisions/`, by its id. */
const DECISION_FILE = /^(D-\d{3,})\.json$/;
/** An entry's id, as the entries name each other and `--supersedes` and `--revokes` take it. */
const DECISION_ID = /^D-\d{3,}$/;
const ID_EXPECTED = "an entry id such as D-001";
/** A scope: the whole project, or one ticket by its number. */
const SCOPE = new RegExp(`^(?:project|ticket:(${TICKET_FORM}))$`);
/** A day as `--until` takes it. */
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** The end of a ticket's decision at its ticket's close, which a project's decision has not. */
const TICKET_DONE = "ticket-done";
/** The end of a decision that only a later revoke or supersede gives. */
const REVOKED = "revoked";
/**
 * The ends an entry's file may hold for a project's decision and for a ticket's: their form only, since `limen decide`
 * checked a day against the calendar when it wrote the entry.
 */
const PROJECT_UNTIL = /^(?:\d{4}-\d{2}-\d{2}|revoked)$/;
const TICKET_UNTIL = /^(?:\d{4}-\d{2}-\d{2}|revoked|ticket-done)$/;
/** The fields of a decision's file and of a revoke's. */
const DECISION_FIELDS = ["id", "quote", "decision", "scope", "until", "supersedes", "session", "at"];
const REVOKE_FIELDS = ["id", "quote", "revokes", "session", "at"];
/** The file name Pi gives a session's file, `<time>_<session id>.jsonl` (`core/session-manager.js:714`). */
const SESSION_FILE = /^[^_]+_(.+)\.jsonl$/;

/** What every entry holds: its id, the owner's words it rests on, the Pi session they stand in, and when it was written. */
type Recorded = { readonly id: string; readonly quote: string; readonly session: string; readonly at: string };
/**
 * A decision: its text, its scope (`project` or `ticket:FNNN`), its end (a day, `ticket-done` or `revoked`), and the
 * entry it supersedes, if any.
 */
export type Decision = Recorded & {
	readonly decision: string;
	readonly scope: string;
	readonly until: string;
	readonly supersedes?: string;
};
/** A revoke: the decision it ends, and no decision of its own. */
export type Revoke = Recorded & { readonly revokes: string };
export type DecisionEntry = Decision | Revoke;

/** A decision's state, derived from the entries, the seat's local day and the closed tickets (A-034). */
export type DecisionState =
	| { readonly kind: "active" | "expired" }
	| { readonly kind: "revoked" | "superseded"; readonly by: string };
/** What a state reads besides the entries: the seat's local day, `YYYY-MM-DD`, and the project's closed tickets. */
type Today = { readonly day: string; readonly closed: ReadonlySet<string> };

/** The folder of the project at `root` that holds its owner decisions, and the lock of every write there. */
function decisionsFolder(root: string): string {
	return join(root, ".limen", "decisions");
}

/** Whether `entry` is a revoke, which holds no decision. */
function isRevoke(entry: DecisionEntry): entry is Revoke {
	return "revokes" in entry;
}
/** Whether `entry` is a decision. */
function isDecision(entry: DecisionEntry): entry is Decision {
	return !isRevoke(entry);
}
/** The number of an entry id, D-007 → 7. */
function decisionNumber(id: string): number {
	return Number(id.slice(2));
}
/** The entry that `entry` ends, the one it revokes or supersedes; undefined for a decision that supersedes none. */
function endedBy(entry: DecisionEntry): string | undefined {
	return isRevoke(entry) ? entry.revokes : entry.supersedes;
}

/**
 * An entry's file as a decision or a revoke (src/boundary.ts, T-27 (2)): a field of the other kind, an id, a scope or
 * an end of another form, or a ticket's end in a project's decision, is BAD_DATA.
 */
function entryOf(value: unknown, field: string): DecisionEntry {
	const revoke = object()(value, field).has("revokes");
	const fields = object(revoke ? REVOKE_FIELDS : DECISION_FIELDS)(value, field);
	const id = matching(DECISION_ID, ID_EXPECTED);
	const recorded: Recorded = {
		id: id(fields.get("id"), at(field, "id")),
		quote: string(fields.get("quote"), at(field, "quote")),
		session: matching(SESSION_ID, "a Pi session id")(fields.get("session"), at(field, "session")),
		at: isoTime(fields.get("at"), at(field, "at")),
	};
	if (revoke) {
		return { ...recorded, revokes: id(fields.get("revokes"), at(field, "revokes")) };
	}
	const scope = matching(SCOPE, "project or ticket:FNNN")(fields.get("scope"), at(field, "scope"));
	const ends = scope === "project" ? PROJECT_UNTIL : TICKET_UNTIL;
	const expected = scope === "project" ? "a day YYYY-MM-DD or revoked" : "a day YYYY-MM-DD, ticket-done or revoked";
	const until = matching(ends, expected)(fields.get("until"), at(field, "until"));
	const supersedes = optional(id)(fields.get("supersedes"), at(field, "supersedes"));
	const decision = string(fields.get("decision"), at(field, "decision"));
	return { ...recorded, decision, scope, until, ...(supersedes === undefined ? {} : { supersedes }) };
}

/**
 * Every entry of the project at `root`, by number; none while it has no `.limen/decisions/`. A file there that is no
 * entry, or whose id is not its name's, is BAD_DATA; other names, such as the lock's, are none. It reads only, and
 * waits for no lock (T-04).
 */
export async function projectDecisions(root: string): Promise<DecisionEntry[]> {
	const folder = decisionsFolder(root);
	const names = await readdir(folder).catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return [];
		}
		throw error;
	});
	const entries: DecisionEntry[] = [];
	for (const name of names) {
		const id = DECISION_FILE.exec(name)?.[1];
		if (id === undefined) {
			continue;
		}
		const file = join(folder, name);
		const entry = parseJson(file, await readFile(file, "utf8"), entryOf);
		if (entry instanceof LimenError) {
			throw entry;
		}
		if (entry.id !== id) {
			throw refusedValue(file, { field: "id", expected: `the id of its file's name, ${id}`, got: entry.id });
		}
		entries.push(entry);
	}
	return entries.sort((left, right) => decisionNumber(left.id) - decisionNumber(right.id));
}

/**
 * The state of `decision` among `entries` on `today` (A-034): revoked or superseded by the first later entry that names
 * it; else expired once its day is before the seat's local day, a day itself still holding, or once its ticket is
 * closed; else active.
 */
export function decisionState(decision: Decision, entries: readonly DecisionEntry[], today: Today): DecisionState {
	const number = decisionNumber(decision.id);
	const ender = entries.find((entry) => decisionNumber(entry.id) > number && endedBy(entry) === decision.id);
	if (ender !== undefined) {
		return { kind: isRevoke(ender) ? "revoked" : "superseded", by: ender.id };
	}
	const ticket = SCOPE.exec(decision.scope)?.[1];
	const passed = DAY.test(decision.until) && decision.until < today.day;
	return passed || (ticket !== undefined && today.closed.has(ticket)) ? { kind: "expired" } : { kind: "active" };
}

/** A state in words: `active`, `expired`, `revoked by D-003`, `superseded by D-002`. */
function stateWords(state: DecisionState): string {
	return "by" in state ? `${state.kind} by ${state.by}` : state.kind;
}

/** The seat's local day and the closed tickets of the project at `root`, which the states of its decisions read. */
function todayIn(root: string): Today {
	return { day: localDay(), closed: closedFeatures(root) };
}

/**
 * `text` in at most `room` characters: whole, or cut at its last space that leaves room for a visible `…` (T-10, the
 * label's rule of T-24); a word longer than the room is cut inside, never between the two halves of a letter.
 */
function fitted(text: string, room: number): string {
	if (text.length <= room) {
		return text;
	}
	const cut = text.slice(0, room - 1);
	const space = cut.lastIndexOf(" ");
	const kept = space > 0 ? cut.slice(0, space) : cut;
	const last = kept.charCodeAt(kept.length - 1);
	return `${(last >= 0xd800 && last <= 0xdbff ? kept.slice(0, -1) : kept).trimEnd()}…`;
}

/** An active decision's line of `limen status`: `D-NNN <decision> (<scope>, until <until>)`, within `WIDTH` (T-10). */
function activeLine(decision: Decision): string {
	const head = `  ${decision.id} `;
	const tail = ` (${decision.scope}, until ${decision.until})`;
	return `${head}${fitted(oneLine(decision.decision), WIDTH - head.length - tail.length)}${tail}`;
}

/**
 * The lines of `limen status` of the owner decisions of the project at `root` (A-034): a header with the number of
 * active ones and where the whole entries are, one line for each active decision, and one line that counts the
 * decisions no longer active, whose files stay. Empty while the project has none.
 */
export async function decisionLines(root: string): Promise<string[]> {
	const entries = await projectDecisions(root);
	const decisions = entries.filter(isDecision);
	if (decisions.length === 0) {
		return [];
	}
	const today = todayIn(root);
	const active = decisions.filter((decision) => decisionState(decision, entries, today).kind === "active");
	return [
		`Owner decisions (${active.length} active; whole entries in .limen/decisions/):`,
		...active.map(activeLine),
		`  No longer active (expired, revoked or superseded): ${decisions.length - active.length}`,
	];
}

/** What `limen decide` was given: the quote, the decision's text, its scope and end, and the entry it ends, if any. */
export type DecideInput = {
	readonly quote: string;
	readonly decision: string | undefined;
	readonly scope: string | undefined;
	readonly until: string | undefined;
	readonly supersedes: string | undefined;
	readonly revokes: string | undefined;
};
/** The entry `limen decide` writes, once its form is checked: a decision, or a revoke. */
type Form =
	| {
			readonly kind: "decision";
			readonly decision: string;
			readonly scope: string;
			readonly until: string;
			readonly supersedes: string | undefined;
	  }
	| { readonly kind: "revoke"; readonly revokes: string };
/** What decide's validate found: the project, the entry's form, the quote and the session it stands in. */
type DecidePlan = { readonly root: string; readonly form: Form; readonly quote: string; readonly session: string };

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
 * `until` as the end of a decision of `scope` on the seat's local day `today`, or BAD_UNTIL, a usage error: `revoked`;
 * `ticket-done` for a ticket's decision alone; or a day of the calendar from `today` on, since one before it would
 * end the decision before it holds.
 */
function checkedUntil(until: string, scope: string, today: string): string {
	if (until === REVOKED || (until === TICKET_DONE && scope !== "project")) {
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
 * The form of what `input` records, or DECISION_FORM, a usage error (R-072 Change 4): a revoke has `--revokes` and no
 * decision, `--scope`, `--until` or `--supersedes`; a decision has its text, not blank, `--scope` and `--until`. Then
 * BAD_SCOPE, BAD_UNTIL and BAD_DECISION_ID check each value.
 */
function checkedForm(input: DecideInput, today: string): Form {
	if (input.revokes !== undefined) {
		const given = [
			...(input.decision === undefined ? [] : ["a decision"]),
			...(input.scope === undefined ? [] : ["--scope"]),
			...(input.until === undefined ? [] : ["--until"]),
			...(input.supersedes === undefined ? [] : ["--supersedes"]),
		];
		if (given.length > 0) {
			throw usageError(
				"DECISION_FORM",
				`a revoke ends an active entry with the owner's words, and here it has ${given.join(", ")} too; give --quote and --revokes alone, or supersede the entry with a new decision`,
			);
		}
		return { kind: "revoke", revokes: entryId("--revokes", input.revokes) };
	}
	const decision = input.decision?.trim() ?? "";
	const missing = [
		...(decision ? [] : ["the decision's text"]),
		...(input.scope === undefined ? ["--scope"] : []),
		...(input.until === undefined ? ["--until"] : []),
	];
	if (input.scope === undefined || input.until === undefined || missing.length > 0) {
		throw usageError(
			"DECISION_FORM",
			`a decision needs its text, --scope and --until, and here ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing or empty; or give --quote and --revokes alone to end an entry`,
		);
	}
	const scope = checkedScope(input.scope);
	const until = checkedUntil(input.until, scope, today);
	const supersedes = input.supersedes === undefined ? undefined : entryId("--supersedes", input.supersedes);
	return { kind: "decision", decision, scope, until, supersedes };
}

/** SESSION_NOT_REGISTERED of the session file `file`, which says `why`. */
function notRegistered(file: string, why: string): LimenError {
	return refused(
		"SESSION_NOT_REGISTERED",
		`PI_SESSION_FILE names ${file}, which is no current session of the registered coordinator: ${why}; run limen decide with the coordinator session's own bash tool`,
	);
}

/**
 * The registered coordinator's current Pi session: the file PI_SESSION_FILE names, which Pi's bash tool sets for every
 * command (`core/tools/bash.js:159-171`), and its id. The variable is a location hint, so the file must lie directly
 * in the coordinator's session folder, be a regular file, and be the file of a session the registration lists:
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
 * not blank, as `limen answer` checks its quote in a line (T-05 (2)); otherwise QUOTE_NOT_FOUND, which says how many
 * owner messages it read.
 */
function checkQuote(session: { readonly file: string; readonly id: string }, quote: string): void {
	const read = readSessionFile(session.file);
	const words = ownerWords(read);
	if (quote.trim() !== "" && words.some((text) => text.includes(quote))) {
		return;
	}
	const unread = read.unread.length === 0 ? "" : `, and ${read.unread.length} of its lines did not read`;
	throw refused(
		"QUOTE_NOT_FOUND",
		`the quote stands in none of the ${words.length} owner messages of the current session ${session.id}${unread}; a wake, Limen's context message and cue, a tool's result and the footer are no owner message. Quote the owner's exact words from a message of this session, or put the question to the owner with limen ask`,
	);
}

/**
 * Checks that the ticket a scope `scope` names is open in the checkout at `root`: TICKET_CLOSED once it is in `done/`
 * or `dropped/`, since its decisions end with it, NO_TICKET when no lane holds it; a project's scope names none.
 */
function checkTicket(root: string, scope: string): void {
	const code = SCOPE.exec(scope)?.[1];
	if (code === undefined) {
		return;
	}
	if (closedFeatures(root).has(code)) {
		throw refused(
			"TICKET_CLOSED",
			`ticket ${code} is closed in done/ or dropped/, and a ticket's decision ends with its ticket; record it for an open ticket, or for the project`,
		);
	}
	if (!laneFolders(root).some((folder) => folder.code === code)) {
		throw refused(
			"NO_TICKET",
			`no ticket ${code} in ${root}/spec/features/: no folder ${code}-<slug> in planned/ or active/; name an open ticket`,
		);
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

/** The next free entry id of the project at `root`, from D-001: one more than the highest. It runs under the folder's lock. */
async function nextDecisionId(root: string): Promise<string> {
	const numbers = (await projectDecisions(root)).map((entry) => decisionNumber(entry.id));
	return `D-${String(Math.max(0, ...numbers) + 1).padStart(3, "0")}`;
}

/** The entry `id` of `plan`, written now, its fields in the order of R-072 Change 3. */
function newEntry(id: string, plan: DecidePlan): DecisionEntry {
	const head = { id, quote: plan.quote };
	const tail = { session: plan.session, at: new Date().toISOString() };
	if (plan.form.kind === "revoke") {
		return { ...head, revokes: plan.form.revokes, ...tail };
	}
	const { decision, scope, until, supersedes } = plan.form;
	return { ...head, decision, scope, until, ...(supersedes === undefined ? {} : { supersedes }), ...tail };
}

/**
 * `limen decide` (A-034, T-26 (1), T-38): validate checks that the registered coordinator runs it, the entry's form and
 * values, the entries of the project, that the quote stands in an owner message of the coordinator's current session,
 * that a ticket's scope names an open ticket, and that an entry it supersedes or revokes is active; apply numbers the
 * entry under the folder's lock and writes it once, a file that no other write takes (`exclusive`). `again` is the
 * command line, the `next` of STATE_CHANGED.
 */
export async function decideOwner(input: DecideInput, cwd: string, again: string): Promise<DecisionEntry> {
	return runOperation<DecidePlan, DecisionEntry>({
		again,
		validate: async (view: StateView) => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			const form = checkedForm(input, localDay());
			// A file of `.limen/decisions/` that is no entry refuses here, before the lock, rather than in apply.
			await projectDecisions(root);
			const session = await currentSession(coordinator);
			checkQuote(session, input.quote);
			if (form.kind === "decision") {
				checkTicket(root, form.scope);
			}
			const target = form.kind === "revoke" ? form.revokes : form.supersedes;
			if (target !== undefined) {
				await view.hold(`decision ${target}`, () => activeTarget(root, target));
			}
			return { root, form, quote: input.quote, session: session.id };
		},
		lock: ({ root }) => ({ folder: decisionsFolder(root) }),
		apply: async (plan) => {
			const entry = newEntry(await nextDecisionId(plan.root), plan);
			await atomicWrite(join(decisionsFolder(plan.root), `${entry.id}.json`), `${JSON.stringify(entry, null, 2)}\n`, {
				exclusive: true,
			});
			return entry;
		},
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
