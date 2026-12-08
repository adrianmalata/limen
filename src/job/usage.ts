// The one reader of Pi's session files (T-25 (1)): a job's transcripts, the `*.jsonl` files Pi writes below the job's
// `session/` (`--session-dir`), and the coordinator's sessions, the files of the folder `limen stats --sessions` names
// (D-098 (3)). It reads each entry a count needs, in the file's order: the assistant messages, with the commands of
// their bash tool calls, the owner's messages, with their words, and Limen's custom messages, which start a run (E-16),
// and every entry that carries a Pi usage, a compaction included (E-13), with the model that priced it, which the
// session's model changes name too (R-129). A job's tokens are those of the entries written at or after its own start,
// so that a continuation does not count the parent turns it copied (src/job/creation.ts); which entries count is this
// module's policy alone, so it takes the start as the record holds it. Each line goes through
// the validators of src/boundary.ts (T-27 (2)); a line that does not parse is kept as its typed error, which names the
// file and the line, and the other lines still count (z. 10). `limen show` and `limen stats` read it, and so does the
// bridge contract on the seat, which takes the messages of a session's first model call (seat/bridge-contract.ts).
// It holds the one rule of an owner message, `ownerText` (T-16, A-034 revision 4), which the wake hook, this reader
// and the quote check of `limen decide` (src/owner/decision-changes.ts) call.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
	arrayOf,
	at,
	type BadData,
	either,
	isoTime,
	numberIn,
	object,
	optional,
	parseJson,
	shownField,
	string,
} from "../boundary.ts";
import { LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";

/**
 * What session entries recorded, a job's own or the coordinator's: the routes that answered, the assistant turns and
 * the tokens by class.
 */
export type SessionUsage = {
	readonly served: readonly string[];
	readonly turns: number;
	readonly input: number;
	readonly output: number;
	readonly cacheRead: number;
	readonly cacheWrite: number;
};
/** A job's usage, undefined until one of its entries carries one, and each line of its transcripts that did not parse. */
export type TranscriptUsage = { readonly usage: SessionUsage | undefined; readonly unread: readonly BadData[] };

const CLASSES = ["input", "output", "cacheRead", "cacheWrite"] as const;
/** The tokens of a Pi usage by class. */
export type Tokens = Readonly<Record<(typeof CLASSES)[number], number>>;
/**
 * One entry of a session file that a count reads: when Pi wrote it, in milliseconds; its kind, `assistant` for an
 * assistant message, `user` for an owner message (`ownerText`), else the entry's own type, such as `custom_message` or
 * `compaction`; its tokens when it carries a usage, as an assistant message always does; for an assistant message the
 * route that answered and the command of each of its bash tool calls, in order; for an entry with a usage the model
 * whose rates price it (R-129), its id without the provider, undefined when the session named none before it; and for
 * an owner message its words, which no other entry has.
 */
export type SessionEntry = {
	readonly at: number;
	readonly kind: string;
	readonly usage: Tokens | undefined;
	readonly served: string | undefined;
	readonly commands: readonly string[];
	readonly model: string | undefined;
	readonly text?: string;
};
/** The entries of one session file that a count reads, in the file's order, and each of its lines that did not parse. */
export type SessionFile = { readonly entries: readonly SessionEntry[]; readonly unread: readonly BadData[] };

/**
 * A Pi message as the rule of an owner message reads it: its role, and its content, a string or parts, of which a text
 * part carries its text, as an owner message has them (pi-ai 1.5.1's `UserMessage`, `dist/types.d.ts:377-381`). A
 * hook's event message (src/runtime/pi-api.ts) and the message of a session file's `message` entry both have this shape.
 */
export type PiWords = { readonly role: string; readonly content?: string | readonly CallPart[] | undefined };

/**
 * The owner's words in `message`, or undefined when it is no owner message (T-16, A-034 revision 4). An owner message
 * is a Pi message of role `user`: every message Limen sends into a session is a custom message (E-16), which Pi stores
 * as a `custom_message` entry, a tool's result has a role of its own, and a footer is a `custom` entry that holds no
 * message, so none of them is the owner's. Its words are its string content as it is, else its text parts joined by a
 * line break, as the wake hook reads a message's text; an owner message of images only has the words "". This is the
 * one rule: the wake hook's owner turn, the run starts of `limen stats` and the quote check of `limen decide` call it.
 */
export function ownerText(message: PiWords): string | undefined {
	if (message.role !== OWNER_MESSAGE) {
		return undefined;
	}
	const { content } = message;
	if (typeof content === "string") {
		return content;
	}
	return (content ?? [])
		.flatMap((part) => (part.type === "text" && part.text !== undefined ? [part.text] : []))
		.join("\n");
}

/** The words of each owner message of `file`, in its order: what the quote of `limen decide` must stand in (A-034). */
export function ownerWords(file: SessionFile): string[] {
	return file.entries.flatMap(({ text }) => (text === undefined ? [] : [text]));
}

/** Whether `entry` is a turn: one assistant message, the word `limen show` uses (`docs/commands.md`). */
export function isTurn(entry: SessionEntry): boolean {
	return entry.kind === "assistant";
}
/**
 * Whether `entry` is a message sent into its session, which a count takes as the start of a run: an owner message
 * (`ownerText`), or a `custom_message`, as Pi stores a Limen message (E-16). A Limen message that arrives while
 * a run is active joins that run as a follow-up (E-16), and a session file does not tell such a follow-up from the
 * start of a new run, so it is taken as a start too (R-098's outcome, open point 5). A compaction adds tokens and
 * sends nothing.
 */
export function startsRun(entry: SessionEntry): boolean {
	return entry.kind === OWNER_MESSAGE || entry.kind === CUSTOM_MESSAGE;
}

/**
 * Sums the entries of the job's transcripts that carry a usage and are its own, from `startedAt`, the start its record
 * holds, and keeps each line that did not parse. A job with no `session/` folder has no transcript; any other failure
 * to read one goes on.
 */
export function readSessionUsage(jobDir: string, startedAt: string | null): TranscriptUsage {
	const { entries, unread } = readOwnEntries(jobDir, startedAt);
	return { usage: usageOf(entries), unread };
}

/**
 * The entries of the job's transcripts that are its own, from `startedAt`, the start its record holds, in the order of
 * the files and their lines, and each line that did not parse: what `readSessionUsage` sums, for a count that reads
 * each entry, as a cost does (R-129). An entry keeps the model its file names before it, a copied parent turn's too.
 */
export function readOwnEntries(jobDir: string, startedAt: string | null): SessionFile {
	const session = join(jobDir, "session");
	const since = ownFrom(startedAt);
	const unread: BadData[] = [];
	const own: SessionEntry[] = [];
	for (const file of transcriptFiles(session)) {
		const read = readSessionFile(join(session, file));
		unread.push(...read.unread);
		for (const entry of read.entries) {
			if (entry.at >= since) {
				own.push(entry);
			}
		}
	}
	return { entries: own, unread };
}

/**
 * What `entries` add up to: the tokens by class of each one that carries a usage, its assistant messages as turns and
 * the routes that answered them; undefined when none carries a usage.
 */
export function usageOf(entries: Iterable<SessionEntry>): SessionUsage | undefined {
	const served = new Set<string>();
	const totals = { turns: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
	let counted = 0;
	for (const { usage, served: route } of entries) {
		if (usage === undefined) {
			continue;
		}
		counted += 1;
		for (const key of CLASSES) {
			totals[key] += usage[key];
		}
		if (route !== undefined) {
			totals.turns += 1;
			served.add(route);
		}
	}
	return counted ? { served: [...served], ...totals } : undefined;
}

/** The entries of the session file at `path` that a count reads, in the file's order, and each line that did not parse. */
export function readSessionFile(path: string): SessionFile {
	const { values, unread } = sessionLines(path, readFileSync(path, "utf8"), lineOf);
	return { entries: withModels(values), unread };
}

/** A model change of the session (`ModelChangeEntry`, `core/session-manager.d.ts:31-35`): the id of its new model. */
type ModelChange = { readonly modelChange: string };

/**
 * The entries of `lines`, each with a usage given the model that priced it: its own, as an assistant message and a
 * usage entry name it, else the session's model at it, the one the last model change or assistant message before it
 * named, since Pi makes a compaction's call with the session's model (`core/agent-session.js`, `_runDefaultCompaction`).
 */
function withModels(lines: readonly (SessionEntry | ModelChange)[]): SessionEntry[] {
	const entries: SessionEntry[] = [];
	let current: string | undefined;
	for (const line of lines) {
		if ("modelChange" in line) {
			current = line.modelChange;
			continue;
		}
		if (line.kind === "assistant") {
			current = line.model;
		}
		const model = line.usage === undefined ? undefined : (line.model ?? current);
		entries.push(model === line.model ? line : { ...line, model });
	}
	return entries;
}

/** A part of a message's content: its type, and its text when it is a text part. */
export type CallPart = { readonly type: string; readonly text?: string };
/**
 * One message of a session's first model call, as Pi sends it to the provider: Pi's `system` entry, the owner's or the
 * task's `user` message, each with its content as the entry holds it, and a custom message as `user` with a string
 * content as one text block (`pi-coding-agent@1.5.1/dist/core/messages.js:89-96`).
 */
export type CallMessage = { readonly role: "user" | "system"; readonly content: string | readonly CallPart[] };
/** The messages of a session's first model call, in the file's order, and each line of the file that did not parse. */
export type FirstCall = { readonly messages: readonly CallMessage[]; readonly unread: readonly BadData[] };

/**
 * What the bridge contract needs of the session file `file` whose text is `text` (seat/bridge-contract.ts, D-119): the
 * messages of its first run up to its first model call, the entries before its first assistant message. Every line is
 * read, so a line that does not parse is kept as its typed error, after the first call too.
 */
export function firstCallOf(file: string, text: string): FirstCall {
	const { values, unread } = sessionLines(file, text, callEntryOf);
	const answered = values.indexOf(ANSWERED);
	const messages = (answered < 0 ? values : values.slice(0, answered)).filter((value) => value !== ANSWERED);
	return { messages, unread };
}

/** Each non-empty line of the session file `file`, whose text is `text`, through `validator`, and each that did not parse. */
function sessionLines<T>(
	file: string,
	text: string,
	validator: (value: unknown, field: string) => T | undefined,
): { readonly values: T[]; readonly unread: BadData[] } {
	const values: T[] = [];
	const unread: BadData[] = [];
	for (const [index, line] of text.split("\n").entries()) {
		const value = line.trim() ? parseJson(`${file}:${index + 1}`, line, validator) : undefined;
		if (value instanceof LimenError) {
			unread.push(value);
		} else if (value !== undefined) {
			values.push(value);
		}
	}
	return { values, unread };
}

/**
 * The time from which a job's entries are its own: its recorded start. A record with no start, or with one that names
 * no real time, cannot tell a copied turn from its own, so every entry counts.
 */
function ownFrom(startedAt: string | null): number {
	const start = Date.parse(startedAt ?? "");
	return Number.isNaN(start) ? Number.NEGATIVE_INFINITY : start;
}

/**
 * The transcripts of a job's session folder `session`, by name; none when the job has no such folder (ENOENT), the one
 * expected absence, so that any other failure to list it, as a `session` that is a file, goes on (T-01).
 */
function transcriptFiles(session: string): string[] {
	return jsonlFiles(session, ["ENOENT"]) ?? [];
}
/**
 * The session files directly in the folder `dir` that `limen stats --sessions` names, by name; undefined when no
 * folder is there: nothing at the path (ENOENT), or a file (ENOTDIR), which the command refuses alike.
 */
export function sessionFiles(dir: string): string[] | undefined {
	return jsonlFiles(dir, ["ENOENT", "ENOTDIR"]);
}
/** The `*.jsonl` files directly in the folder `dir`, by name; undefined when listing it fails with a code of `absent`. */
function jsonlFiles(dir: string, absent: readonly string[]): string[] | undefined {
	try {
		return readdirSync(dir)
			.filter((name) => name.endsWith(".jsonl"))
			.sort();
	} catch (error) {
		if (absent.some((code) => hasCode(error, code))) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The served route, with the requested model beside it when a turn ran another one. A bare requested id matches any
 * provider prefix. While no assistant turn served a model, only the requested one is known: a compaction or another
 * entry with a usage counts tokens but names no model. This informs; it never blocks. A served route comes from a
 * session file, which a job can write, so the line names each route and the requested model escaped (`shownField`):
 * one with a newline cannot add a line to what the coordinator reads (z. 16, R-129 Decision 5).
 */
export function modelLine(requested: string, usage: SessionUsage | undefined): string {
	if (usage === undefined || usage.served.length === 0) {
		return requested ? `requested ${shownField(requested)}; no turn yet` : "";
	}
	const served = usage.served.map(shownField).join(" + ");
	if (!requested || usage.served.every((route) => route === requested || route.endsWith(`/${requested}`))) {
		return served;
	}
	return `served ${served} · requested ${shownField(requested)}`;
}

export function tokenLine(usage: SessionUsage): string {
	const count = (value: number) => value.toLocaleString("en-US");
	return [
		`${usage.turns} turns`,
		`input ${count(usage.input)}`,
		`output ${count(usage.output)}`,
		`cache read ${count(usage.cacheRead)}`,
		`cache write ${count(usage.cacheWrite)}`,
	].join(" · ");
}

// The validators of a session line, after Pi 1.5.1's `SessionEntry` (`core/session-manager.d.ts`), `Usage` and
// `ToolCall` (pi-ai). They read only what the counts need; the other fields and the other entry types stay unread.

/** The entry type of a Limen message in the coordinator's session (`pi.sendMessage`, E-16), which starts a run. */
const CUSTOM_MESSAGE = "custom_message";
/** The role of an owner message (T-16), which the kind of its entry keeps. */
const OWNER_MESSAGE = "user";

/** The entry type of Pi's record of the session's model, which it writes at the start and at each change. */
const MODEL_CHANGE = "model_change";
/** The entry type of a usage Pi records outside the context, such as a cache warm, which names its own model. */
const USAGE_ENTRY = "usage";

/**
 * One line as a session entry: what a count reads of it, the model a model change names, or undefined for an entry no
 * count reads. An assistant message carries its usage in its message; a compaction, a branch summary and a usage
 * entry carry it at the top, a compaction only when its summary came from a model call. A Limen custom message carries
 * none.
 */
function lineOf(value: unknown, field: string): SessionEntry | ModelChange | undefined {
	const fields = object()(value, field);
	const kind = string(fields.get("type"), at(field, "type"));
	if (kind === "message") {
		return messageOf(fields, field);
	}
	if (kind === MODEL_CHANGE) {
		return { modelChange: string(fields.get("modelId"), at(field, "modelId")) };
	}
	if (!(fields.has("usage") || kind === CUSTOM_MESSAGE)) {
		return undefined;
	}
	const usage = fields.has("usage") ? tokensOf(fields.get("usage"), at(field, "usage")) : undefined;
	const model = kind === USAGE_ENTRY ? string(fields.get("model"), at(field, "model")) : undefined;
	return { at: writtenAt(fields, field), kind, usage, served: undefined, commands: [], model };
}

/**
 * A message entry: an owner message (`ownerText`), with its words, and an assistant message, with its usage, the
 * provider and model that answered and its bash commands; any other message, such as a tool's result, is no entry a
 * count reads.
 */
function messageOf(fields: ReadonlyMap<string, unknown>, field: string): SessionEntry | undefined {
	const place = at(field, "message");
	const message = object()(fields.get("message"), place);
	const role = string(message.get("role"), at(place, "role"));
	const text = ownerText({ role, content: optional(contentOf)(message.get("content"), at(place, "content")) });
	if (text !== undefined) {
		return {
			at: writtenAt(fields, field),
			kind: OWNER_MESSAGE,
			usage: undefined,
			served: undefined,
			commands: [],
			model: undefined,
			text,
		};
	}
	if (role !== "assistant") {
		return undefined;
	}
	const provider = string(message.get("provider"), at(place, "provider"));
	const model = string(message.get("model"), at(place, "model"));
	return {
		at: writtenAt(fields, field),
		kind: role,
		usage: tokensOf(message.get("usage"), at(place, "usage")),
		served: provider ? `${provider}/${model}` : model,
		commands: (optional(arrayOf(bashCommandOf))(message.get("content"), at(place, "content")) ?? []).flat(),
		model,
	};
}

/**
 * One part of an assistant message's content: the command of a bash tool call, a part of type `toolCall` named `bash`
 * whose arguments hold a command as text; none for any other part.
 * Pi checks a call's arguments against its tool's schema before it runs it (pi-agent-core's `prepareToolCall`), so a
 * bash call whose arguments hold no command as text ran nothing.
 */
function bashCommandOf(value: unknown, field: string): string[] {
	const part = object()(value, field);
	if (part.get("type") !== "toolCall" || part.get("name") !== "bash") {
		return [];
	}
	const command = object()(part.get("arguments"), at(field, "arguments")).get("command");
	return typeof command === "string" ? [command] : [];
}

/** The time of a session entry, which Pi writes with `toISOString`. */
function writtenAt(fields: ReadonlyMap<string, unknown>, field: string): number {
	return Date.parse(isoTime(fields.get("timestamp"), at(field, "timestamp")));
}

/** The mark of the session's first assistant message, which ends its first model call. */
const ANSWERED = "answered";

/**
 * One line as an entry of a first call: a message of role `user` or `system`, a custom message as `user`, the mark of
 * an assistant message, or undefined for any other entry, which the call does not hold.
 */
function callEntryOf(value: unknown, field: string): CallMessage | typeof ANSWERED | undefined {
	const fields = object()(value, field);
	const kind = string(fields.get("type"), at(field, "type"));
	if (kind === CUSTOM_MESSAGE) {
		const content = contentOf(fields.get("content"), at(field, "content"));
		return { role: "user", content: typeof content === "string" ? [{ type: "text", text: content }] : content };
	}
	if (kind !== "message") {
		return undefined;
	}
	const place = at(field, "message");
	const message = object()(fields.get("message"), place);
	const role = string(message.get("role"), at(place, "role"));
	if (role === "assistant") {
		return ANSWERED;
	}
	if (role !== "user" && role !== "system") {
		return undefined;
	}
	return { role, content: contentOf(message.get("content"), at(place, "content")) };
}

/** A message's content: a string, or its parts, of which a count reads the type and a text part's text. */
const contentOf = either(string, arrayOf(partOf));

function partOf(value: unknown, field: string): CallPart {
	const fields = object()(value, field);
	const type = string(fields.get("type"), at(field, "type"));
	const text = optional(string)(fields.get("text"), at(field, "text"));
	return text === undefined ? { type } : { type, text };
}

/** A Pi `Usage`: its four classes, each a count of tokens. */
function tokensOf(value: unknown, field: string): Tokens {
	const fields = object()(value, field);
	const count = (key: (typeof CLASSES)[number]) => numberIn({ integer: true, min: 0 })(fields.get(key), at(field, key));
	return {
		input: count("input"),
		output: count("output"),
		cacheRead: count("cacheRead"),
		cacheWrite: count("cacheWrite"),
	};
}
