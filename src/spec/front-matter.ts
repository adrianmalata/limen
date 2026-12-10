// A ticket's front matter (T-12 (1), R-061 Decision 1): the narrow grammar, its one parser and its one writer. `---` on
// the first line, then lines `key: value`, whose value is the rest of the line as written and may be empty, or, under a
// key with an empty value, its block list, one `  - value` line per item; then a closing `---`. Every other line is
// refused at its line with a fix, and so are a byte-order mark, a carriage return, a duplicate key, a value that starts
// with a quote, `[` or `{`, and a key outside `TICKET_KEYS`. The parser goes on after a refused line, so each one is
// named and the other keys are still read. Its reading of one line, `frontMatterLine`, is the one the tickets step of
// `limen migrate` reads a refused line by (src/spec/ticket-migration.ts, R-140). The map's front matter is another
// format, with lists of maps and inline lists, so it is Picture's own grammar with its own parser
// (src/picture/frontmatter.ts, R-080 Decision 1). This module imports nothing.

/**
 * The keys a ticket's front matter may hold (R-061 Decisions 6 and 7): the map places it touches, the section of the
 * plan in `docs/` it belongs to, which the board's Milestone section names (T-23), its dates, its estimate and a known
 * problem. The dates are the days Limen's commands write: `ticket new` the opened one, `ticket start` the started one,
 * a close the landed one and `ticket drop` the dropped one (R-065 Change 10). The estimate is set when the ticket is
 * made and stays as its first commit holds it, so estimates can be checked against what happened (D-204 (1)); the
 * reader of src/spec/tickets.ts judges its form. The owner's open question is no key: it is an open request record,
 * and `limen migrate` turns an older ticket's keys for it into one (T-21 (2), R-075). A new key joins here.
 */
export const TICKET_KEYS = [
	"touches",
	"milestone",
	"opened",
	"estimate",
	"started",
	"landed",
	"dropped",
	"wrong",
	"wrong-on",
] as const;
export type TicketKey = (typeof TICKET_KEYS)[number];
/** A key's value: the rest of its line, or the items of its block list. */
export type FrontMatterValue = string | readonly string[];
/** A line the grammar refuses: its number from 1, what is wrong with it, and how to write it. */
export type FrontMatterError = { readonly line: number; readonly problem: string; readonly fix: string };

/** What the parser read of a ticket's text. */
export type FrontMatter = {
	/** Whether the text opens with a front matter: `---` on its first line. */
	readonly present: boolean;
	/** Whether that front matter has its closing `---`; an unclosed one reads no field. */
	readonly closed: boolean;
	/** Each key's value, in the order of the text. */
	readonly fields: ReadonlyMap<TicketKey, FrontMatterValue>;
	/** The line of each key. */
	readonly keyLines: ReadonlyMap<TicketKey, number>;
	/** The lines of each block list's items, in order. */
	readonly itemLines: ReadonlyMap<TicketKey, readonly number[]>;
	/** The text after the closing fence's line; the whole text when the front matter is missing or unclosed. */
	readonly body: string;
	/** Each line the grammar refuses, in order. */
	readonly errors: readonly FrontMatterError[];
};

const FENCE = "---";
const BOM = "\u{FEFF}";
/** A `key: value` line, or `key:` with an empty value. */
const KEY_LINE = /^([a-z][a-z0-9-]*):(?: (.*))?$/;
/** A block list's item, indented by two spaces. */
const ITEM_LINE = /^ {2}- (.*)$/;
/** The first character of a quoted value, an inline list or an inline map, none of which a ticket holds. */
const QUOTED = /^["'[{]/;
const LIST_FIX = "write a list as `key:` and one `  - item` line per item";

/** Whether `key` is one of `TICKET_KEYS`. */
export function isTicketKey(key: string): key is TicketKey {
	return TICKET_KEYS.some((known) => known === key);
}

/** One line between a front matter's fences, as the grammar reads it: `key: value`, a block list's item, or neither. */
export type FrontMatterLine =
	| { readonly kind: "pair"; readonly key: string; readonly value: string }
	| { readonly kind: "item"; readonly value: string }
	| { readonly kind: "other" };

/** What the grammar reads `line`, one line between the fences with no carriage return, as; it judges no value. */
export function frontMatterLine(line: string): FrontMatterLine {
	const item = ITEM_LINE.exec(line);
	if (item) {
		return { kind: "item", value: item[1] ?? "" };
	}
	const pair = KEY_LINE.exec(line);
	return pair ? { kind: "pair", key: pair[1] ?? "", value: pair[2] ?? "" } : { kind: "other" };
}

/** The fields, lines and errors of a front matter as the parser builds them. */
type Reading = {
	readonly fields: Map<TicketKey, FrontMatterValue>;
	readonly keyLines: Map<TicketKey, number>;
	readonly itemLines: Map<TicketKey, number[]>;
	readonly errors: FrontMatterError[];
	/**
	 * The key whose block list the next item extends: a key with an empty value; null after a refused key, whose items
	 * are left out with it; undefined when no list is open.
	 */
	list: TicketKey | null | undefined;
};

/** Reads the front matter of a ticket's `text` by the grammar above; it never throws on the text. */
export function parseFrontMatter(text: string): FrontMatter {
	const errors: FrontMatterError[] = [];
	if (text.startsWith(BOM)) {
		errors.push({
			line: 1,
			problem: "the file starts with a byte-order mark",
			fix: "save the file as UTF-8 without a byte-order mark",
		});
	}
	const lines = (text.startsWith(BOM) ? text.slice(BOM.length) : text).split("\n");
	const none = { fields: new Map(), keyLines: new Map(), itemLines: new Map(), body: text };
	if (withoutReturns(lines[0] ?? "") !== FENCE) {
		return { present: false, closed: false, ...none, errors };
	}
	const close = lines.findIndex((line, index) => index > 0 && withoutReturns(line) === FENCE);
	if (close < 0) {
		errors.push({ line: 1, problem: "the front matter's fence is not closed", fix: 'add a closing "---" fence' });
		return { present: true, closed: false, ...none, errors };
	}
	const returned = lines.slice(0, close + 1).findIndex((line) => line.includes("\r"));
	if (returned >= 0) {
		errors.push({
			line: returned + 1,
			problem: "the front matter holds a carriage return",
			fix: "save the file with LF line endings, with no carriage return",
		});
	}
	const reading: Reading = { fields: new Map(), keyLines: new Map(), itemLines: new Map(), errors, list: undefined };
	for (let index = 1; index < close; index++) {
		readLine(reading, withoutReturns(lines[index] ?? ""), index + 1);
	}
	const { fields, keyLines, itemLines } = reading;
	return { present: true, closed: true, fields, keyLines, itemLines, body: lines.slice(close + 1).join("\n"), errors };
}

/** `line` without its carriage returns, which the parser refuses once and then reads past. */
function withoutReturns(line: string): string {
	return line.replaceAll("\r", "");
}

/** Reads one line between the fences, the `number`th of the text, into `reading`. */
function readLine(reading: Reading, line: string, number: number): void {
	const refuse = (problem: string, fix: string) => reading.errors.push({ line: number, problem, fix });
	const read = frontMatterLine(line);
	if (read.kind === "item") {
		readItem(reading, read.value, number, refuse);
		return;
	}
	if (read.kind === "other") {
		refuse(...otherLine(line));
		return;
	}
	const { key, value } = read;
	reading.list = null;
	if (!isTicketKey(key)) {
		refuse(`unknown ticket field "${key}"`, `remove "${key}"; a ticket's keys are ${TICKET_KEYS.join(", ")}`);
	} else if (reading.fields.has(key)) {
		refuse(`duplicate key "${key}"`, `keep one "${key}" line and remove this one`);
	} else if (QUOTED.test(value)) {
		refuse(`the value of "${key}" starts with ${value[0]}`, `write the value as it reads, with no quotes; ${LIST_FIX}`);
	} else {
		reading.fields.set(key, value);
		reading.keyLines.set(key, number);
		reading.list = value === "" ? key : undefined;
	}
}

/** Reads the item `value` of a block list on the `number`th line into the list open in `reading`. */
function readItem(
	reading: Reading,
	value: string,
	number: number,
	refuse: (problem: string, fix: string) => void,
): void {
	const key = reading.list;
	if (key === null) {
		return;
	}
	if (key === undefined) {
		refuse("a list item under no key with an empty value", `put the item under its key; ${LIST_FIX}`);
	} else if (QUOTED.test(value)) {
		refuse(`an item of "${key}" starts with ${value[0]}`, "write the item as it reads, with no quotes or brackets");
	} else {
		const items = reading.fields.get(key);
		reading.fields.set(key, typeof items === "string" ? [value] : [...(items ?? []), value]);
		reading.itemLines.set(key, [...(reading.itemLines.get(key) ?? []), number]);
	}
}

/** What is wrong with a `line` that is neither `key: value` nor a list item, and its fix. */
function otherLine(line: string): [problem: string, fix: string] {
	if (line.trim() === "") {
		return ["a blank line in the front matter", "remove the blank line"];
	}
	if (line.startsWith("#")) {
		return ["a comment line, which a ticket's front matter does not hold", "remove the comment"];
	}
	if (/^\s/.test(line)) {
		return ["an indented line that is no list item", "indent only a list item, by two spaces: `  - item`"];
	}
	return ["a line that is neither `key: value` nor a list item", `write this line as \`key: value\`, or ${LIST_FIX}`];
}

/**
 * The front matter of `fields`, in their order, from its opening fence to its closing one with its line break: the
 * one writer of a ticket's front matter, which `limen ticket new` and a close's `landed` date take. It writes nothing
 * the parser refuses or reads back otherwise, and throws a TypeError, an internal error, for such a field: a key
 * outside `TICKET_KEYS` or given twice, a value or item with a line break or a carriage return or that starts with a
 * quote, `[` or `{`, and an empty list, which reads back as an empty value.
 */
export function frontMatterText(fields: Iterable<readonly [string, FrontMatterValue]>): string {
	const lines = [FENCE];
	const written = new Set<string>();
	for (const [key, value] of fields) {
		if (!isTicketKey(key) || written.has(key)) {
			throw new TypeError(
				`a ticket's front matter holds the key "${key}" once if it is one of ${TICKET_KEYS.join(", ")}`,
			);
		}
		written.add(key);
		if (typeof value === "string") {
			lines.push(value === "" ? `${key}:` : `${key}: ${writable(key, value)}`);
			continue;
		}
		if (value.length === 0) {
			throw new TypeError(`the list "${key}" is empty, which a ticket's front matter reads back as an empty value`);
		}
		lines.push(`${key}:`, ...value.map((item) => `  - ${writable(key, item)}`));
	}
	lines.push(FENCE);
	return `${lines.join("\n")}\n`;
}

/** `value` of `key` when the parser reads it back as it is; a TypeError otherwise. */
function writable(key: string, value: string): string {
	if (/[\r\n]/.test(value) || QUOTED.test(value)) {
		throw new TypeError(`the value ${JSON.stringify(value)} of "${key}" is no line a ticket's front matter reads back`);
	}
	return value;
}
