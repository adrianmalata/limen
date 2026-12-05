// The `outcome.md` Limen writes into a ticket's folder in the one commit that closes or drops it (A-070, D-214 65.1
// (a)): fact lines, one fact a line, from what the job's record holds now and what the command was given. A land
// writes the title, its date with its merge and its job, the job's commits and the coordinator's note (`limen land
// --note`); `limen ticket done` the title and its date; `limen ticket drop` the title, its date and why. R-063, R-064
// and R-069 add `Checks:`, `Verdict:` and `Rounds:`. Every line is at most `OUTCOME_WIDTH` characters (T-10): a fact
// that passes it goes on as many lines of its label as it needs, the commits split at a commit's end and the rest at a
// word's, and only a heading or a commit whose subject alone passes the width is cut with "…", since the ticket keeps
// its title and the commit's id keeps its whole subject findable (D-214 (5)). A generated file never takes the place of
// one written by hand: an open folder that holds one refuses the close (`outcomeRefusal`), and `limen migrate` names
// each such file (`openOutcomes`).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { type Refusal, refused } from "../outcome.ts";
import { laneFolders } from "./tickets.ts";

/** The name of the file in a ticket's folder that Limen writes when it closes or drops the ticket. */
export const OUTCOME_FILE = "outcome.md";
/** The widest line of a generated outcome (T-10: a generated view's lines are at most the registry's line width). */
export const OUTCOME_WIDTH = limitValue("line-width");
/** How a cut line ends, so a reader sees that the rest is elsewhere. */
const CUT = "…";

/** The ticket an outcome is of: its number and its title. */
export type OutcomeTicket = { readonly code: string; readonly title: string };

/**
 * What a land adds to the outcome of the tickets it closes: its merge's commit, its job's id, the job's commits as the
 * record holds them, one `git log --oneline` line each, and the coordinator's note, when `--note` gives one.
 */
export type LandFacts = {
	readonly merge: string;
	readonly job: string;
	readonly commits: readonly string[];
	readonly note?: string | undefined;
};

/**
 * The outcome of a ticket that landed on the day `day`: from a land, with `land`'s facts; from `limen ticket done`,
 * which has no job, with none.
 */
export function landedOutcome(ticket: OutcomeTicket, day: string, land?: LandFacts): string {
	if (land === undefined) {
		return outcomeText(ticket, [`Landed: ${day}`]);
	}
	const items = land.commits.map(commitItem);
	return outcomeText(ticket, [
		`Landed: ${day}, merge ${land.merge.slice(0, 12)}, job ${land.job}`,
		...(items.length > 0 ? joinedLines("Commits: ", items.map(fitted("Commits: "))) : []),
		...(land.note === undefined ? [] : wordLines("Note: ", land.note)),
	]);
}

/** The outcome of a ticket that `limen ticket drop` dropped on the day `day`, with why. */
export function droppedOutcome(ticket: OutcomeTicket, day: string, why: string): string {
	return outcomeText(ticket, [`Dropped: ${day}`, ...wordLines("Why: ", why)]);
}

/**
 * The refusal of a close or a drop of the tickets in the open folders `folders` when one of them holds an `outcome.md`
 * in the checkout at `root` (OUTCOME_EXISTS): the generated file would take its place, so the command names it, before
 * it changes anything; its `next` is the commit of that ticket once the file is deleted. Undefined when none holds one.
 */
export function outcomeRefusal(
	root: string,
	folders: readonly { readonly code: string; readonly folder: string }[],
	again: string,
): Refusal | undefined {
	const found = folders.filter(({ folder }) => existsSync(join(root, folder, OUTCOME_FILE)));
	const [first] = found;
	if (first === undefined) {
		return undefined;
	}
	const files = found.map(({ folder }) => `${folder}/${OUTCOME_FILE}`).join(", ");
	return refused(
		"OUTCOME_EXISTS",
		`${files} is already there, and Limen writes a ticket's ${OUTCOME_FILE} when it lands or is dropped; delete it, commit the ticket's folder with limen ticket commit ${first.code}, then run ${again}`,
		`limen ticket commit ${first.code}`,
	);
}

/**
 * Each `outcome.md` in a planned or active ticket folder of the checkout at `root`, with its ticket's number, in the
 * order of the lanes: a close or a drop of that ticket refuses while it is there (`outcomeRefusal`), so `limen migrate`
 * names it (R-065 Change 11).
 */
export function openOutcomes(root: string): readonly { readonly path: string; readonly code: string }[] {
	return laneFolders(root)
		.filter(({ lane, path }) => (lane === "planned" || lane === "active") && existsSync(join(root, path, OUTCOME_FILE)))
		.map(({ path, code }) => ({ path: `${path}/${OUTCOME_FILE}`, code }));
}

/** The whole file: the ticket's heading, a blank line, then the fact lines `facts`, each with its line break. */
function outcomeText(ticket: OutcomeTicket, facts: readonly string[]): string {
	return [clipped(`# ${ticket.code} · ${ticket.title}`, OUTCOME_WIDTH), "", ...facts, ""].join("\n");
}

/** A commit of the record's `commits` as the outcome names it: its 7-character id and its subject. */
function commitItem(line: string): string {
	const space = line.indexOf(" ");
	return space < 0 ? line.slice(0, 7) : `${line.slice(0, 7)}${line.slice(space)}`;
}

/** An item that fits a line after `label` alone, cut with "…" when it would pass the width. */
function fitted(label: string): (item: string) => string {
	return (item) => clipped(item, OUTCOME_WIDTH - label.length);
}

/** The lines of `items` after `label`, joined by "; ", a new line of the label before an item that would pass the width. */
function joinedLines(label: string, items: readonly string[]): string[] {
	const lines: string[] = [];
	let line = "";
	for (const item of items) {
		const next = line === "" ? `${label}${item}` : `${line}; ${item}`;
		if (line !== "" && next.length > OUTCOME_WIDTH) {
			lines.push(line);
			line = `${label}${item}`;
		} else {
			line = next;
		}
	}
	return line === "" ? lines : [...lines, line];
}

/**
 * The lines of the text `text` after `label`, its words in order, a new line of the label before a word that would
 * pass the width; a word longer than a line alone goes on lines of its own, split, never cut.
 */
function wordLines(label: string, text: string): string[] {
	const room = OUTCOME_WIDTH - label.length;
	const pieces = (word: string) =>
		Array.from({ length: Math.ceil(word.length / room) }, (_, at) => word.slice(at * room, (at + 1) * room));
	const words = text.trim().split(/\s+/).flatMap(pieces);
	const lines: string[] = [];
	let line = "";
	for (const word of words) {
		if (line !== "" && line.length + 1 + word.length > room) {
			lines.push(`${label}${line}`);
			line = word;
		} else {
			line = line === "" ? word : `${line} ${word}`;
		}
	}
	return [...lines, `${label}${line}`];
}

/** `text` cut to `width` characters with "…" when it is longer. */
function clipped(text: string, width: number): string {
	return text.length <= width ? text : `${text.slice(0, width - CUT.length)}${CUT}`;
}
