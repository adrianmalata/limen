// The one reader of a Markdown text's sections (T-12 (1), R-061 Decision 10): a section starts at a `## NAME` heading,
// blanks after the name aside, and ends at the next heading of level one or two, so a `###` heading stays inside it; a
// heading inside a fenced code block is no heading. The board's readers take it (src/spec/board.ts, src/spec/lanes.ts,
// src/spec/board-jobs.ts), and so do the coordinator's board digest and the context message's other sections
// (`markdownSection`, src/runtime/context-message.ts). It imports nothing.

/** A `## NAME` section of a text's lines: its name, its heading's index, and the index after its last line. */
export type Section = { readonly name: string; readonly start: number; readonly end: number };

/** A heading line: one to six `#`, then its title after a blank, if it has one; blanks around the title are no part of it. */
const HEADING = /^(#{1,6})(?:[ \t]+(.*?))?[ \t\r]*$/;
/** A line that opens a fenced code block: three or more backticks or tildes, indented by at most three spaces. */
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
/** A line that closes one: a run of the opening's character at least as long, and nothing after it but blanks. */
const FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t\r]*$/;

/** Each `## NAME` section of `lines`, in their order. */
export function sections(lines: readonly string[]): Section[] {
	const headings = headingsOf(lines);
	return headings.flatMap((heading, at) => {
		if (heading.level !== 2) {
			return [];
		}
		const next = headings.slice(at + 1).find((later) => later.level <= 2);
		return [{ name: heading.title, start: heading.index, end: next?.index ?? lines.length }];
	});
}

/** The first section of `lines` named `name`; undefined when there is none. */
export function sectionNamed(lines: readonly string[], name: string): Section | undefined {
	return sections(lines).find((section) => section.name === name);
}

/** The headings of `lines` outside fenced code blocks: each one's level, title and index. */
function headingsOf(
	lines: readonly string[],
): { readonly level: number; readonly title: string; readonly index: number }[] {
	const found: { level: number; title: string; index: number }[] = [];
	let fence: string | undefined;
	for (const [index, line] of lines.entries()) {
		if (fence !== undefined) {
			const close = FENCE_CLOSE.exec(line)?.[1];
			if (close !== undefined && close[0] === fence[0] && close.length >= fence.length) {
				fence = undefined;
			}
			continue;
		}
		fence = FENCE_OPEN.exec(line)?.[1];
		const heading = fence === undefined ? HEADING.exec(line) : null;
		if (heading) {
			found.push({ level: heading[1]?.length ?? 1, title: heading[2] ?? "", index });
		}
	}
	return found;
}
