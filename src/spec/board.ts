// The board's entries for the Picture module's work items (`work[].board`): each `` - `FNNN-slug` (<mark> STATE): ``
// line in the NOW, NEXT, PARKED, DROPPED and PROVEN sections of spec/build.md, the sections read by the one section
// reader (src/spec/sections.ts) and the number by the one ticket number (src/spec/ticket-number.ts). The board's format
// stays as it is until R-066 generates it (R-061 Decision 9).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hasCode } from "../system-error.ts";
import { sections } from "./sections.ts";
import { TICKET_FORM } from "./ticket-number.ts";

export interface BoardEntry {
	section: string;
	state: string;
	line: number;
}

const SECTIONS: ReadonlySet<string> = new Set(["NOW", "NEXT", "PARKED", "DROPPED", "PROVEN"]);
const ENTRY = new RegExp(
	`^- \`(${TICKET_FORM})-[a-z0-9]+(?:-[a-z0-9]+)*\` \\(\\p{Extended_Pictographic}\\uFE0F? ([A-Z][A-Z0-9_-]*)\\):`,
	"u",
);

/** Each ticket's first entry on the board of the project at `root`, by its lower-case number; none without a board. */
export async function readBoard(root: string): Promise<Map<string, BoardEntry>> {
	const text = await readFile(join(root, "spec", "build.md"), "utf8").catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return "";
		}
		throw error;
	});
	const lines = text.split(/\r?\n/);
	const entries = new Map<string, BoardEntry>();
	for (const { name, start, end } of sections(lines)) {
		if (!SECTIONS.has(name)) {
			continue;
		}
		for (let index = start + 1; index < end; index++) {
			const [, code, state] = ENTRY.exec(lines[index] ?? "") ?? [];
			const id = code?.toLowerCase();
			if (id !== undefined && state !== undefined && !entries.has(id)) {
				entries.set(id, { section: name, state, line: index + 1 });
			}
		}
	}
	return entries;
}
