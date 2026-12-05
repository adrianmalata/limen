// The one reader of a Markdown text's sections (T-12 (1), R-061 Decision 10): a section starts at a `## NAME` heading,
// blanks after the name aside, and ends at the next heading of level one or two, so a `###` heading stays inside it; a
// heading inside a fenced code block is no heading. The board's readers take it (src/spec/board.ts, src/spec/lanes.ts,
// src/spec/board-jobs.ts), and so do the coordinator's board digest and the context message's other sections
// (`markdownSection`, src/runtime/context-message.ts). Its reading of the fenced code blocks and of the headings is the
// one T-22's rules of a ticket's body skip code and find the title by (src/spec/ticket-rules.ts). It imports nothing.

/** A `## NAME` section of a text's lines: its name, its heading's index, and the index after its last line. */
export type Section = { readonly name: string; readonly start: number; readonly end: number };
/** A heading of a text's lines outside fenced code blocks: its level, its title, and its line's index. */
export type Heading = { readonly level: number; readonly title: string; readonly index: number };

/** A heading line: one to six `#`, then its title after a blank, if it has one; blanks around the title are no part of it. */
const HEADING = /^(#{1,6})(?:[ \t]+(.*?))?[ \t\r]*$/;
/** A line that opens a fenced code block: three or more backticks or tildes, indented by at most three spaces. */
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
/** A line that closes one: a run of the opening's character at least as long, and nothing after it but blanks. */
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t\r]*$/;

/** Each `## NAME` section of `lines`, in their order. */
export function sections(lines: readonly string[]): Section[] {
	const found = headings(lines);
	return found.flatMap((heading, at) => {
		if (heading.level !== 2) {
			return [];
		}
		const next = found.slice(at + 1).find((later) => later.level <= 2);
		return [{ name: heading.title, start: heading.index, end: next?.index ?? lines.length }];
	});
}

/** The first section of `lines` named `name`; undefined when there is none. */
export function sectionNamed(lines: readonly string[], name: string): Section | undefined {
	return sections(lines).find((section) => section.name === name);
}

/** The headings of `lines` outside fenced code blocks, in their order. */
export function headings(lines: readonly string[]): Heading[] {
	const fenced = fencedLines(lines);
	return lines.flatMap((line, index) => {
		const heading = fenced[index] ? null : HEADING.exec(line);
		return heading ? [{ level: heading[1]?.length ?? 1, title: heading[2] ?? "", index }] : [];
	});
}

/**
 * Whether each line of `lines` belongs to a fenced code block, its opening and closing fences included; a block that
 * is never closed runs to the last line.
 */
export function fencedLines(lines: readonly string[]): boolean[] {
	const fenced: boolean[] = [];
	let fence: string | undefined;
	for (const line of lines) {
		if (fence === undefined) {
			fence = FENCE_OPEN.exec(line)?.[1];
			fenced.push(fence !== undefined);
			continue;
		}
		fenced.push(true);
		const close = FENCE_CLOSE.exec(line)?.[1];
		if (close !== undefined && close[0] === fence[0] && close.length >= fence.length) {
			fence = undefined;
		}
	}
	return fenced;
}
