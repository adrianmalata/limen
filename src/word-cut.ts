// The one cut of a text to a width at a word, with a visible `…` (T-25 (1), R-067): the board's lines
// (src/spec/board.ts) and a job's label (src/job/label.ts) both cut with it, so a title reads the same in both. A pure
// function with no I/O, in a module of its own, since two domains need it (T-25 (2)).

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

/** The characters of `text`, each code point one, as a width of T-10 counts them. */
export function width(text: string): number {
	return [...text].length;
}
