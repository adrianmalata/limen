type ListItem = { text: string; line: number; children: ListBlock | null };
type ListBlock = { type: "list"; ordered: boolean; items: ListItem[] };
type Block = ListBlock | { type: "para"; text: string; line: number };
// The Markdown of the map's bodies (architecture-map/1) as the model reads it: its prose blocks, paragraphs and list
// items, of which a summary takes the first, and inline Markdown as plain text. The model keeps each body as the file
// holds it and renders no HTML (R-080), so no reader of a body here builds markup.
//
// Read: headings and fenced code, which hold no prose; paragraphs; unordered and ordered lists with nested items;
// inline code, **bold**, *italic*, __bold__, _italic_, backslash escapes, and links with http(s) or relative targets.
// A link to any other target stays as written.

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})[ \t]*[^\s`]*[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const LIST_ITEM = /^( *)([-*+]|\d{1,9}[.)])(?:[ \t]+(.*))?$/;
/** A slot of `inlineText`: a span its emphasis rules must not read, whose plain text goes back in at the end. */
const SLOT = /\u{E000}(\d+)\u{E001}/gu;

export function proseBlocks(md: string, firstLine = 1): { text: string; line: number }[] {
	const out: { text: string; line: number }[] = [];
	const visitList = (list: ListBlock): void => {
		for (const it of list.items) {
			if (it.text.trim()) {
				out.push({ text: it.text, line: it.line + firstLine - 1 });
			}
			if (it.children) {
				visitList(it.children);
			}
		}
	};
	for (const b of parseBlocks(md)) {
		if (b.type === "para") {
			out.push({ text: b.text, line: b.line + firstLine - 1 });
		} else {
			visitList(b);
		}
	}
	return out;
}

/** The paragraphs and lists of `md`; a heading or a fenced code block ends a block and is no block of its own. */
function parseBlocks(md: string): Block[] {
	const lines = String(md).replace(/\r\n?/g, "\n").split("\n");
	const blocks: Block[] = [];
	let i = 0;
	for (let line = lines[i]; line !== undefined; line = lines[i]) {
		if (line.trim() === "") {
			i++;
			continue;
		}
		const [, marker] = FENCE_OPEN.exec(line) ?? [];
		if (marker !== undefined) {
			i = fenceEnd(lines, i, marker);
			continue;
		}
		if (HEADING.test(line)) {
			i++;
			continue;
		}
		const item = listItem(line);
		if (item && item.indent <= 3) {
			i = readList(lines, i, item, blocks);
			continue;
		}
		const start = i;
		const text: string[] = [];
		for (let l = lines[i]; l !== undefined; l = lines[i]) {
			if (l.trim() === "" || FENCE_OPEN.test(l) || HEADING.test(l)) {
				break;
			}
			const m = listItem(l);
			if (m && m.indent <= 3 && i > start) {
				break;
			}
			text.push(l.trim());
			i++;
		}
		blocks.push({ type: "para", text: text.join("\n"), line: start + 1 });
	}
	return blocks;
}

/** The index of the line after the fenced code block that `marker` opens on line `i`, or after the text without a close. */
function fenceEnd(lines: string[], i: number, marker: string): number {
	const close = new RegExp(`^ {0,3}${marker[0] === "`" ? "`" : "~"}{${marker.length},}[ \\t]*$`);
	const rest = lines.slice(i + 1);
	const end = rest.findIndex((line) => close.test(line));
	return i + (end < 0 ? rest.length : end) + 2;
}

type ListMarker = { indent: number; ordered: boolean; text: string };

function listItem(line: string): ListMarker | null {
	const [, indent, marker, text = ""] = LIST_ITEM.exec(line) ?? [];
	if (indent === undefined || marker === undefined) {
		return null;
	}
	return { indent: indent.length, ordered: /\d/.test(marker), text };
}

function readList(lines: string[], i: number, first: ListMarker, blocks: Block[]): number {
	const base = first.indent;
	const list: ListBlock = { type: "list", ordered: first.ordered, items: [] };
	let target: ListItem | null = null; // item that receives continuation lines
	let blank = false;
	for (let line = lines[i]; line !== undefined; line = lines[i]) {
		if (line.trim() === "") {
			blank = true;
			i++;
			continue;
		}
		const ind = line.search(/[^ ]/);
		if (FENCE_OPEN.test(line) || (ind <= base + 1 && HEADING.test(line))) {
			break;
		}
		const m = listItem(line);
		const parent = list.items.at(-1);
		if (m && m.indent <= base + 1) {
			if (m.ordered !== list.ordered) {
				break;
			}
			target = { text: m.text, line: i + 1, children: null };
			list.items.push(target);
		} else if (m && parent) {
			parent.children ??= { type: "list", ordered: m.ordered, items: [] };
			target = { text: m.text, line: i + 1, children: null };
			parent.children.items.push(target);
		} else if (target && (ind > base || !blank)) {
			target.text += `\n${line.trim()}`;
		} else {
			break;
		}
		blank = false;
		i++;
	}
	blocks.push(list);
	return i;
}

/**
 * Inline Markdown as plain text: emphasis marks and code ticks removed, a link as its text when its target is web or
 * relative (`plainTarget`), any other link as written, and each line break a space. An escaped mark, a code span and a
 * link go into a slot first, so the emphasis rules never read inside them. The text is the one R-080's starting commit
 * cut from its rendered HTML (test/picture/markdown.test.ts).
 */
export function inlineText(text: string): string {
	const src = String(text).replace(/[\u{E000}\u{E001}]/gu, "");
	const slots: string[] = [];
	const put = (plain: string) => `\u{E000}${slots.push(plain) - 1}\u{E001}`;
	let out = "";
	let i = 0;
	while (i < src.length) {
		const span = inlineSpan(src, i);
		if (span === undefined) {
			out += src[i];
			i++;
			continue;
		}
		out += put(span.plain);
		i = span.end;
	}
	// An emphasis mark becomes an empty slot, not nothing, so the marks beside it see a boundary, as they saw the tag in
	// its place when this text was cut from rendered HTML: `**a**_b_` stays `ab`.
	const mark = put("");
	out = out
		.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, `${mark}$1${mark}`)
		.replace(/(^|[^A-Za-z0-9_])__(?=\S)([\s\S]*?\S)__(?![A-Za-z0-9_])/g, `$1${mark}$2${mark}`)
		.replace(/\*(?=[^\s*])([\s\S]*?[^\s*])\*/g, `${mark}$1${mark}`)
		.replace(/(^|[^A-Za-z0-9_])_(?=[^\s_])([\s\S]*?[^\s_])_(?![A-Za-z0-9_])/g, `$1${mark}$2${mark}`)
		.replace(/\n/g, " ");
	// `src` lost every U+E000 and U+E001 above, so each marker here was made by `put` and names a slot.
	return out.replace(SLOT, (marker, k) => slots[Number(k)] ?? marker);
}

/**
 * The span of inline Markdown that starts at `i` in `src`, as plain text, and the index after it: an escaped mark, a
 * code span or its lone ticks, or a link; undefined when none starts there.
 */
function inlineSpan(src: string, i: number): { plain: string; end: number } | undefined {
	const c = src[i];
	const next = src[i + 1];
	if (c === "\\" && next !== undefined && /[!-/:-@[-`{-~]/.test(next)) {
		return { plain: next, end: i + 2 };
	}
	if (c === "`") {
		return codeSpan(src, i);
	}
	const link = c === "[" ? matchLink(src, i) : null;
	if (link === null) {
		return undefined;
	}
	return { plain: plainTarget(link.url) ? inlineText(link.text) : src.slice(i, link.end), end: link.end };
}

/** The code span whose ticks start at `i` in `src`, as its code; its ticks alone when no run of as many closes it. */
function codeSpan(src: string, i: number): { plain: string; end: number } {
	let n = 1;
	while (src[i + n] === "`") {
		n++;
	}
	const close = findCodeClose(src, i + n, n);
	if (close < 0) {
		return { plain: src.slice(i, i + n), end: i + n };
	}
	let code = src.slice(i + n, close).replace(/\n/g, " ");
	if (code.length > 2 && code.startsWith(" ") && code.endsWith(" ") && code.trim()) {
		code = code.slice(1, -1);
	}
	return { plain: code, end: close + n };
}

function findCodeClose(src: string, from: number, n: number): number {
	let i = from;
	while (i < src.length) {
		if (src[i] !== "`") {
			i++;
			continue;
		}
		let m = 0;
		while (src[i + m] === "`") {
			m++;
		}
		if (m === n) {
			return i;
		}
		i += m;
	}
	return -1;
}

function matchLink(src: string, i: number): { text: string; url: string; end: number } | null {
	let depth = 0;
	let j = i;
	for (; j < src.length; j++) {
		if (src[j] === "\\") {
			j++;
			continue;
		}
		if (src[j] === "[") {
			depth++;
		} else if (src[j] === "]" && --depth === 0) {
			break;
		}
	}
	if (j >= src.length || src[j + 1] !== "(") {
		return null;
	}
	const m = /^\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)(?:[ \t]+"([^"]*)")?\)/.exec(src.slice(j + 1));
	const url = m?.[1];
	if (!m || url === undefined) {
		return null;
	}
	return { text: src.slice(i + 1, j), url, end: j + 1 + m[0].length };
}

/** Whether a link to `url` reads as its text: an http(s) URL or a relative reference; no other scheme, no `//host`. */
function plainTarget(url: string): boolean {
	// biome-ignore lint/suspicious/noControlCharactersInRegex: a target with a control character is no web or relative one, so the link stays as written.
	if (!url || /[\x00-\x20\x7f\\]/.test(url)) {
		return false;
	}
	if (/^https?:\/\/./i.test(url)) {
		return true;
	}
	if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(url)) {
		return false;
	}
	return !url.startsWith("//");
}
