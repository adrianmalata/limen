// The one store of the owner's decisions (A-034, T-25 (1), R-072): each an entry `.limen/decisions/D-NNN.json` of the
// project, numbered from D-001 under the folder's lock, written once and atomically, and never changed, as R-068's
// questions are; an entry lies in the account-writable `.limen/`, under G2's accepted risk for Limen's own files. A
// decision has the owner's words that it rests on, the coordinator's text of it in plain technical English (T-13), a
// scope, the project or one ticket, an end: a day, through which it holds on the seat's local calendar, its ticket's
// close, or a later revoke, and, when it is the owner's answer to a question, that question (R-180). A change is a new
// entry: one that supersedes an active decision, with its own words, or one that revokes it, with words and no
// decision. An entry's state is derived, never stored: `revoked by` or `superseded by` the later entry that names it,
// `expired` once its day has passed or its ticket is in `done/` or `dropped/`, else `active`. The one writer of an
// entry, `limen decide`, lives in src/owner/decision-changes.ts, so this module only reads, and a read command reaches
// no write through it (T-04, R-180 Decision (7)); `limen status` lists the active entries and counts the others here,
// and the coordinator's runs and a ticket's job tasks get the active ones through `activeDecisions` (T-25, R-179).
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { at, isoTime, matching, object, optional, parseJson, refusedValue, string } from "../boundary.ts";
import { SESSION_ID } from "../job/job.ts";
import { DECISION_ID, QUESTION_ID } from "../job/record.ts";
import { LimenError } from "../outcome.ts";
import { WIDTH } from "../parser.ts";
import { closedFeatures, localDay } from "../spec/lanes.ts";
import { TICKET_FORM } from "../spec/ticket-number.ts";
import { hasCode } from "../system-error.ts";
import { oneLine } from "./questions.ts";

/** An entry's file in `.limen/decisions/`, by its id. */
const DECISION_FILE = /^(D-\d{3,})\.json$/;
const ID_EXPECTED = "an entry id such as D-001";
/** A scope: the whole project, or one ticket by its number. */
export const SCOPE = new RegExp(`^(?:project|ticket:(${TICKET_FORM}))$`);
/** A day as `--until` takes it. */
export const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/**
 * The ends an entry's file may hold for a project's decision and for a ticket's: their form only, since `limen decide`
 * checked a day against the calendar when it wrote the entry.
 */
const PROJECT_UNTIL = /^(?:\d{4}-\d{2}-\d{2}|revoked)$/;
const TICKET_UNTIL = /^(?:\d{4}-\d{2}-\d{2}|revoked|ticket-done)$/;
/** The fields of a decision's file and of a revoke's. */
const DECISION_FIELDS = ["id", "quote", "decision", "scope", "until", "supersedes", "answers", "session", "at"];
const REVOKE_FIELDS = ["id", "quote", "revokes", "session", "at"];

/** What every entry holds: its id, the owner's words it rests on, the Pi session they stand in, and when it was written. */
type Recorded = { readonly id: string; readonly quote: string; readonly session: string; readonly at: string };
/**
 * A decision: its text, its scope (`project` or `ticket:FNNN`), its end (a day, `ticket-done` or `revoked`), the entry
 * it supersedes, if any, and the question it answers, if it is the owner's answer to one (R-180); an entry written
 * before R-180 answers none.
 */
export type Decision = Recorded & {
	readonly decision: string;
	readonly scope: string;
	readonly until: string;
	readonly supersedes?: string;
	readonly answers?: string;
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
export function decisionsFolder(root: string): string {
	return join(root, ".limen", "decisions");
}

/** Whether `entry` is a revoke, which holds no decision. */
export function isRevoke(entry: DecisionEntry): entry is Revoke {
	return "revokes" in entry;
}
/** Whether `entry` is a decision. */
export function isDecision(entry: DecisionEntry): entry is Decision {
	return !isRevoke(entry);
}
/** The number of an entry id, D-007 → 7. */
export function decisionNumber(id: string): number {
	return Number(id.slice(2));
}
/** The entry that `entry` ends, the one it revokes or supersedes; undefined for a decision that supersedes none. */
function endedBy(entry: DecisionEntry): string | undefined {
	return isRevoke(entry) ? entry.revokes : entry.supersedes;
}

/**
 * An entry's file as a decision or a revoke (src/boundary.ts, T-27 (2)): a field of the other kind, an id, a scope, an
 * end or a question of another form, or a ticket's end in a project's decision, is BAD_DATA.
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
	const question = matching(QUESTION_ID, "a question number such as Q-001");
	const answers = optional(question)(fields.get("answers"), at(field, "answers"));
	const decision = string(fields.get("decision"), at(field, "decision"));
	return {
		...recorded,
		decision,
		scope,
		until,
		...(supersedes === undefined ? {} : { supersedes }),
		...(answers === undefined ? {} : { answers }),
	};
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
export function stateWords(state: DecisionState): string {
	return "by" in state ? `${state.kind} by ${state.by}` : state.kind;
}

/** The seat's local day and the closed tickets of the project at `root`, which the states of its decisions read. */
export function todayIn(root: string): Today {
	return { day: localDay(), closed: closedFeatures(root) };
}

/**
 * The decisions among `entries` that are active on `today` (`decisionState`), by number, with `scope` only those of
 * that scope: the one rule of an active decision, which `activeDecisions` applies to a read of the entries and
 * `decisionLines` to the read whose other decisions it counts, so that its list and its count agree.
 */
function activeAmong(entries: readonly DecisionEntry[], today: Today, scope?: string): Decision[] {
	return entries
		.filter(isDecision)
		.filter((decision) => scope === undefined || decision.scope === scope)
		.filter((decision) => decisionState(decision, entries, today).kind === "active");
}

/**
 * The active decisions of the project at `root`, by number, with `scope`, `project` or `ticket:FNNN`, only those of
 * that scope (A-034): the one reader of them (T-25 (1)), from which the coordinator's runs get their list
 * (hook/communication.ts) and the task of a ticket's job gets that ticket's decisions (src/job/spawning.ts, R-179). It
 * reads only, and waits for no lock, as `projectDecisions` (T-04).
 */
export async function activeDecisions(root: string, scope?: string): Promise<Decision[]> {
	return activeAmong(await projectDecisions(root), todayIn(root), scope);
}

/** A decision's line with `text` as its decision: `D-NNN <text> (<scope>, until <until>)`, the one form of both views. */
function lineWith(decision: Decision, text: string): string {
	return `${decision.id} ${text} (${decision.scope}, until ${decision.until})`;
}

/**
 * A decision's whole line for a model, `D-NNN <decision> (<scope>, until <until>)`, on one line and never cut, since
 * the model reads the decision's text, not a view of 100 characters (R-179 Change 2).
 */
export function decisionLine(decision: Decision): string {
	return lineWith(decision, oneLine(decision.decision));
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

/**
 * An active decision's line of `limen status`: `D-NNN <decision> (<scope>, until <until>)` after two spaces, its
 * decision fitted to the room the rest of the line leaves within `WIDTH` (T-10).
 */
function activeLine(decision: Decision): string {
	const indent = "  ";
	const room = WIDTH - indent.length - lineWith(decision, "").length;
	return `${indent}${lineWith(decision, fitted(oneLine(decision.decision), room))}`;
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
	const active = activeAmong(entries, todayIn(root));
	return [
		`Owner decisions (${active.length} active; whole entries in .limen/decisions/):`,
		...active.map(activeLine),
		`  No longer active (expired, revoked or superseded): ${decisions.length - active.length}`,
	];
}
