// The one cut of a text to a width at a word, with a visible `…` (T-25 (1), R-067): the board's lines
// (src/spec/board.ts) and a job's label (src/job/label.ts) both cut with it, so a title reads the same in both. The one
// layout of a text in lines of a width (`wrapped`), which the owner parts, the questions, the signals of `limen stats`
// and the communication hook's chat entries take, and the one wrap of a generated view's lines at the registry's line
// width (`wrappedView`), which `limen status` and `limen board` take (T-10, R-189). The one slug of a folder's name from
// a text's words (`slugOf`), which a ticket's folder (src/spec/ticket-folders.ts) and a research question's folder
// (src/research/requests.ts) take (R-200 Change 7). Pure functions with no I/O, in a module of their own, since several
// domains need them (T-25 (2)).
import { limitValue } from "./limit-registry.ts";

/** The widest line of a view Limen generates (T-10): the registry's line width. */
const VIEW_WIDTH = limitValue("line-width");

/**
 * `text` when it is at most `room` characters; else cut at the last blank within `room` less one, or there when it
 * holds none, with `…` added, so the whole is at most `room` characters.
 */
export function fitted(text: string, room: number): string {
	const points = [...text];
	if (points.length <= room) {
		return text;
	}
	const head = points.slice(0, Math.max(room - 1, 0));
	const blank = points[head.length] === " " ? head.length : head.lastIndexOf(" ");
	return `${(blank > 0 ? head.slice(0, blank) : head).join("").trimEnd()}…`;
}

/**
 * The slug of `text` for a folder's name: its lower case, decomposed (NFKD), each run of characters other than the
 * ASCII letters and digits one `-`, and no `-` at either end; empty when it holds no such letter or digit.
 */
export function slugOf(text: string): string {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

/** The characters of `text`, each code point one, as a width of T-10 counts them. */
export function width(text: string): number {
	return [...text].length;
}

/**
 * `text` laid out in lines of at most `room`, the registry's line width when none is given (T-10), each after `indent`,
 * the later ones after `indent` and four spaces, or after none when that leaves no room in a line. A word longer than a
 * line, such as a URL or a path, goes on in the next line, cut between two letters.
 */
export function wrapped(text: string, indent: string, room: number = VIEW_WIDTH): string[] {
	const deeper = `${indent}    `;
	const later = deeper.length < room - 1 ? deeper : "";
	const lines: string[] = [];
	let line = "";
	for (const word of text.split(" ")) {
		if (line === "") {
			line = `${indent}${word}`;
		} else if (line.length + 1 + word.length > room) {
			lines.push(line);
			line = `${later}${word}`;
		} else {
			line = `${line} ${word}`;
		}
		while (line.length > room) {
			// A letter of two UTF-16 units (a high surrogate before its pair) stays whole, unless it is the line's first.
			const unit = line.charCodeAt(room - 1);
			const cut = unit >= 0xd800 && unit <= 0xdbff && room > 1 ? room - 1 : room;
			lines.push(line.slice(0, cut));
			line = `${later}${line.slice(cut)}`;
		}
	}
	return [...lines, line];
}

/**
 * The view `text` with each of its lines within the registry's line width (T-10, D-244 (10)): a line within it as it
 * is, a longer one laid out by `wrapped` after its own indent, the rest 4 spaces deeper, so a part of the view that
 * bounds its own lines, such as an owner decision cut with `…`, keeps its form, and every other part fits too.
 */
export function wrappedView(text: string): string {
	return text
		.split("\n")
		.flatMap((line) => {
			if (width(line) <= VIEW_WIDTH) {
				return [line];
			}
			const indent = /^ */.exec(line)?.[0] ?? "";
			return wrapped(line.slice(indent.length), indent);
		})
		.join("\n");
}
