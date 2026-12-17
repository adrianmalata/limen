// Frontmatter parser for the strict YAML subset of the dataset schema (architecture-map/1).
// Caller: picture-model.ts. Never throws on bad input: every problem becomes
// { line, message } in `errors`, and parsing resumes at the next line.
//
// Supported: `key: value` scalars (plain, "double", 'single', numbers, booleans,
// null), `#` comments, block lists (`- item`), block lists of maps, and inline
// lists (`[a, "b"]`). Not supported (reported as errors): nested maps, nested
// blocks inside list items, block scalars (`|`, `>`), anchors, tags, inline maps.

const KEY = /^([A-Za-z0-9_][A-Za-z0-9_.-]*):(?:[ \t]+(.*))?$/;
const ITEM = /^( *)-(?: +(.*))?$/;
const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const ESCAPES: Record<string, string> = { '"': '"', "\\": "\\", "/": "/", n: "\n", t: "\t", r: "\r", 0: "\0" };
type ScalarResult = { ok: true; value: unknown } | { ok: false; message: string };
type QuotedResult = { ok: true; value: string; end: number } | { ok: false; message: string };
/** An inline list's item read from its start: its value and the index after it, or why it does not parse. */
type ItemResult = { ok: true; value: unknown; end: number } | { ok: false; message: string };
/** An inline list's items read up to its "]": the items and the index after the "]", or why they do not parse. */
type ListResult = { ok: true; value: unknown[]; end: number } | { ok: false; message: string };
type ParseError = { line: number; message: string };
type LineMap = Record<string, number>;
type ReportError = (index: number, message: string) => void;
type OpenItem = { map: Map<string, unknown>; col: number; idx: number };
/** Where the top-level fields go: their values by key, the line map, and the report of an error at a line. */
type Fields = { readonly data: Map<string, unknown>; readonly lines: LineMap; readonly error: ReportError };
/** A block list being parsed: its key, its items so far, their indentation, and where its lines and errors go. */
type BlockList = {
	readonly key: string;
	readonly items: unknown[];
	readonly itemIndent: number;
	readonly lines: LineMap;
	readonly error: ReportError;
};
export interface Frontmatter {
	ok: boolean;
	data: Record<string, unknown>;
	lines: LineMap;
	body: string;
	bodyLine: number;
	errors: ParseError[];
}

/**
 * @param {string} text whole file
 * @returns {{ ok: boolean, data: Record<string, unknown>, lines: Record<string, number>,
 *   body: string, bodyLine: number, errors: { line: number, message: string }[] }}
 *   `ok` is false when no frontmatter block exists; `data` is then empty.
 *   `lines` maps `key`, `key.<index>` and `key.<index>.<subkey>` to 1-based file lines.
 */
export function parseFrontmatter(text: string): Frontmatter {
	const src = String(text)
		.replace(/^\uFEFF/, "")
		.replace(/\r\n?/g, "\n");
	const all = src.split("\n");
	if (all[0]?.trimEnd() !== "---") {
		return fail(src, 'file does not start with a "---" frontmatter fence');
	}
	const close = all.findIndex((line, i) => i > 0 && line.trimEnd() === "---");
	if (close < 0) {
		return fail(src, 'the "---" frontmatter fence is not closed');
	}

	const fm = all.slice(1, close);
	const errors: ParseError[] = [];
	const fields: Fields = {
		data: new Map<string, unknown>(),
		lines: emptyLineMap(),
		error: (k, message) => {
			errors.push({ line: fileLine(k), message });
		},
	};
	let i = 0;
	for (let raw = fm[i]; raw !== undefined; raw = fm[i]) {
		i = parseField(fm, i, raw, fields);
	}

	return {
		ok: true,
		data: Object.fromEntries(fields.data),
		lines: fields.lines,
		body: all.slice(close + 1).join("\n"),
		bodyLine: close + 2,
		errors,
	};
}

function fail(src: string, message: string): Frontmatter {
	return { ok: false, data: {}, lines: {}, body: src, bodyLine: 1, errors: [{ line: 1, message }] };
}

/**
 * An empty line map with no prototype, so a key of a map file named `__proto__` or `constructor` is a line like any
 * other and a name no key holds reads as undefined. `Object.create` gives no type of its own, and this return type is
 * the one it takes.
 */
function emptyLineMap(): LineMap {
	return Object.create(null);
}

/** The 1-based file line of the front matter's line at `index`, since the opening fence is line 1. */
function fileLine(index: number): number {
	return index + 2;
}

/**
 * Parses the top-level line `raw` at index `i` of `fm` into `fields`, with the block below it when its value is empty,
 * and returns the index of the next line to read.
 */
function parseField(fm: readonly string[], i: number, raw: string, fields: Fields): number {
	const field = topLevelKey(raw, i, fields.error);
	if (field === undefined) {
		return i + 1;
	}
	const duplicate = fields.data.has(field.key);
	if (duplicate) {
		fields.error(i, `duplicate key "${field.key}"; the first value is kept`);
	}
	if (isCommentOrEmpty(field.rest)) {
		const { block, end } = blockBelow(fm, i + 1);
		// A repeated key's block is still parsed for its errors, into a line map that is then dropped.
		const value = parseBlock(block, field.key, duplicate ? emptyLineMap() : fields.lines, fields.error);
		if (!duplicate) {
			keepField(fields, field.key, value, i);
		}
		return end;
	}
	const r = parseScalar(field.rest);
	if (!r.ok) {
		fields.error(i, r.message);
	} else if (!duplicate) {
		keepField(fields, field.key, r.value, i);
	}
	return i + 1;
}

/**
 * The key and the rest of the top-level line `raw` at index `i`; undefined for a blank or comment line, and for a line
 * that is indented or not `key: value`, which it reports.
 */
function topLevelKey(raw: string, i: number, error: ReportError): { key: string; rest: string } | undefined {
	if (isCommentOrEmpty(raw)) {
		return undefined;
	}
	const ind = leading(raw);
	if (ind.includes("\t")) {
		error(i, "use spaces, not tabs, for indentation");
		return undefined;
	}
	if (ind.length > 0) {
		error(i, "unexpected indentation");
		return undefined;
	}
	const [, key, rest = ""] = KEY.exec(raw.trimEnd()) ?? [];
	if (key === undefined) {
		error(i, 'expected "key: value"');
		return undefined;
	}
	return { key, rest };
}

/** Keeps `value` as the value of the top-level key `key`, read at index `i`. */
function keepField(fields: Fields, key: string, value: unknown, i: number): void {
	fields.data.set(key, value);
	fields.lines[key] = fileLine(i);
}

/**
 * The lines of the block that starts at index `start` of `fm`, each with its index, and the index after the block:
 * every indented line and every item at column 0, over blank and comment lines, up to the next other line at column 0.
 */
function blockBelow(fm: readonly string[], start: number): { block: [number, string][]; end: number } {
	const block: [number, string][] = [];
	let j = start;
	for (let r = fm[j]; r !== undefined; r = fm[j]) {
		if (!isCommentOrEmpty(r)) {
			if (leading(r).length === 0 && !/^-(?: |$)/.test(r.trimEnd())) {
				break;
			}
			block.push([j, r]);
		}
		j++;
	}
	return { block, end: j };
}

/**
 * The value of the block `block` below the key `key`: null when it holds no line, else its list, with each map item as
 * an object. Records the line of each item and each item's key in `lines`, and reports each line it cannot place.
 */
function parseBlock(block: readonly [number, string][], key: string, lines: LineMap, error: ReportError): unknown {
	const [first] = block;
	if (first === undefined) {
		return null;
	}
	const list: BlockList = { key, items: [], itemIndent: leading(first[1]).length, lines, error };
	let open: OpenItem | null = null;
	for (const [k, raw] of block) {
		open = parseBlockLine(list, open, k, raw);
	}
	return list.items.map((it) => (it instanceof Map ? Object.fromEntries(it) : it));
}

/**
 * Parses the block line `raw` at index `k` into `list`, where `open` is the map item open before it: an item at the
 * items' indentation, or a key of the open map item at its keys' column. Returns the map item open after the line.
 */
function parseBlockLine(list: BlockList, open: OpenItem | null, k: number, raw: string): OpenItem | null {
	const ind = leading(raw);
	if (ind.includes("\t")) {
		list.error(k, "use spaces, not tabs, for indentation");
		return open;
	}
	const line = raw.trimEnd();
	const im = ITEM.exec(line);
	if (im && ind.length === list.itemIndent) {
		return parseListItem(list, k, line, im[2] ?? "");
	}
	if (open && !im && ind.length === open.col) {
		const [, sub, rest = ""] = KEY.exec(line.slice(open.col)) ?? [];
		if (sub === undefined) {
			list.error(k, 'expected "key: value" inside the list item');
		} else {
			setEntry(list, open, sub, rest, k);
		}
		return open;
	}
	list.error(k, misplacedReason(list, open, ind.length, im !== null));
	return open;
}

/**
 * Parses the list item `line` at index `k`, whose text after the dash is `content`: a map item when it starts with a
 * key, else a scalar. Returns the map item it opens, or null, since any item closes the one before it.
 */
function parseListItem(list: BlockList, k: number, line: string, content: string): OpenItem | null {
	const idx = list.items.length;
	if (isCommentOrEmpty(content)) {
		list.error(k, "empty list item");
		return null;
	}
	const [, sub, rest = ""] = KEY.exec(content) ?? [];
	if (sub !== undefined) {
		const col = list.itemIndent + line.slice(list.itemIndent + 1).search(/\S/) + 1;
		const item: OpenItem = { map: new Map<string, unknown>(), col, idx };
		list.items.push(item.map);
		list.lines[`${list.key}.${idx}`] = fileLine(k);
		setEntry(list, item, sub, rest, k);
		return item;
	}
	const r = parseScalar(content);
	if (!r.ok) {
		list.error(k, r.message);
		return null;
	}
	list.items.push(r.value);
	list.lines[`${list.key}.${idx}`] = fileLine(k);
	return null;
}

/**
 * Why a block line at the indentation `indent` is misplaced, when it is neither an item at the items' indentation
 * (`item` says whether it is an item at all) nor a key of the open map item `open`.
 */
function misplacedReason(list: BlockList, open: OpenItem | null, indent: number, item: boolean): string {
	if (indent > list.itemIndent && open) {
		return "nested blocks inside list items are not supported";
	}
	if (!item && indent === list.itemIndent) {
		return 'expected a list item ("- ..."); nested maps are not supported';
	}
	return "list items must use the same indentation";
}

/** Sets the key `sub` of the map item `item` to the value `rest`, read at index `k`, unless it repeats or is bad. */
function setEntry(list: BlockList, item: OpenItem, sub: string, rest: string, k: number): void {
	if (item.map.has(sub)) {
		list.error(k, `duplicate key "${sub}" in list item; the first value is kept`);
		return;
	}
	const r = parseScalar(rest);
	if (!r.ok) {
		list.error(k, r.message);
		return;
	}
	item.map.set(sub, r.value);
	list.lines[`${list.key}.${item.idx}.${sub}`] = fileLine(k);
}

/** @returns {{ ok: true, value: unknown } | { ok: false, message: string }} */
export function parseScalar(src: string): ScalarResult {
	const s = src.trim();
	const c = s[0];
	if (c === undefined || c === "#") {
		return { ok: true, value: null };
	}
	if (c === '"' || c === "'") {
		const r = readQuoted(s, 0);
		if (!r.ok) {
			return r;
		}
		if (!isCommentOrEmpty(s.slice(r.end))) {
			return bad("unexpected text after the quoted string");
		}
		return { ok: true, value: r.value };
	}
	if (c === "[") {
		return parseInlineList(s);
	}
	if (c === "{") {
		return bad("inline maps are not supported; use a block list of maps");
	}
	if (c === "|" || c === ">") {
		return bad("block scalars are not supported; write the value on one line");
	}
	if ("&*!%@`".includes(c)) {
		return bad(`quote values that start with "${c}"`);
	}
	const plain = stripComment(s);
	if (/^-(?: |$)/.test(plain)) {
		return bad('quote values that start with "- "');
	}
	if (/:(?: |$)/.test(plain)) {
		return bad('quote values that contain ": "');
	}
	return { ok: true, value: typed(plain) };
}

function typed(plain: string): string | number | boolean | null {
	if (plain === "true") {
		return true;
	}
	if (plain === "false") {
		return false;
	}
	if (plain === "null" || plain === "~") {
		return null;
	}
	if (NUMBER.test(plain) && String(Number(plain)) === plain) {
		return Number(plain);
	}
	return plain;
}

function readQuoted(s: string, start: number): QuotedResult {
	const q = s[start];
	let out = "";
	let i = start + 1;
	for (let c = s[i]; c !== undefined; c = s[i]) {
		if (q === "'") {
			if (c === "'") {
				if (s[i + 1] === "'") {
					out += "'";
					i += 2;
					continue;
				}
				return { ok: true, value: out, end: i + 1 };
			}
			out += c;
			i++;
			continue;
		}
		if (c === '"') {
			return { ok: true, value: out, end: i + 1 };
		}
		if (c === "\\") {
			const e = s.slice(i + 1, i + 2);
			if (e === "u" && /^[0-9a-fA-F]{4}$/.test(s.slice(i + 2, i + 6))) {
				out += String.fromCharCode(Number.parseInt(s.slice(i + 2, i + 6), 16));
				i += 6;
				continue;
			}
			// `e` is one character, so it never names an Object.prototype member.
			const escaped = ESCAPES[e];
			if (escaped !== undefined) {
				out += escaped;
				i += 2;
				continue;
			}
			return bad(`unknown escape "\\${e}" in a double-quoted string`);
		}
		out += c;
		i++;
	}
	return bad("unterminated quoted string");
}

/** The inline list `s`, which starts with "[": its items, with nothing after its "]" but blanks or a comment. */
function parseInlineList(s: string): ScalarResult {
	const list = readInlineItems(s, skipBlanks(s, 1));
	if (!list.ok) {
		return list;
	}
	if (!isCommentOrEmpty(s.slice(list.end))) {
		return bad("unexpected text after the inline list");
	}
	return { ok: true, value: list.value };
}

/** The items of the inline list `s` from its first non-blank index `start` up to its "]", and the index after it. */
function readInlineItems(s: string, start: number): ListResult {
	if (s[start] === "]") {
		return { ok: true, value: [], end: start + 1 };
	}
	const items: unknown[] = [];
	let i = start;
	for (;;) {
		i = skipBlanks(s, i);
		if (i >= s.length) {
			return bad('inline list is not closed with "]"');
		}
		const item = readInlineItem(s, i);
		if (!item.ok) {
			return item;
		}
		items.push(item.value);
		i = skipBlanks(s, item.end);
		if (s[i] === "]") {
			return { ok: true, value: items, end: i + 1 };
		}
		if (s[i] !== ",") {
			return bad('expected "," or "]" in inline list');
		}
		i++;
	}
}

/** The inline list's item that starts at index `i` of `s`: a quoted string, or a plain value up to a "," or "]". */
function readInlineItem(s: string, i: number): ItemResult {
	if (s[i] === '"' || s[i] === "'") {
		return readQuoted(s, i);
	}
	let j = i;
	while (j < s.length && s[j] !== "," && s[j] !== "]") {
		j++;
	}
	const plain = s.slice(i, j).trim();
	if (plain === "") {
		return bad("empty item in inline list");
	}
	if (/[[\]{}]/.test(plain)) {
		return bad("nested lists and maps are not supported in inline lists");
	}
	return { ok: true, value: typed(plain), end: j };
}

/** The index of the first character of `s` at or after `i` that is no space or tab. */
function skipBlanks(s: string, i: number): number {
	let j = i;
	while (s[j] === " " || s[j] === "\t") {
		j++;
	}
	return j;
}

function stripComment(s: string): string {
	const m = /(^|[ \t])#/.exec(s);
	return (m ? s.slice(0, m.index) : s).trim();
}

function isCommentOrEmpty(s: string): boolean {
	const t = s.trim();
	return t === "" || t[0] === "#";
}

function leading(line: string): string {
	return line.slice(0, line.search(/[^ \t]|$/));
}

function bad(message: string): { ok: false; message: string } {
	return { ok: false, message };
}
