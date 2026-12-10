// The board step of `limen migrate` (R-164, T-23, D-224): after the tickets step, an older board written by hand,
// `spec/build.md` with no generated header (src/spec/board.ts), gives way to the generated board. Before that the step
// prints, whole, each `##` section of the older board that the generator does not write as it is, under a line that
// names the commit holding the file, so the owner reads that prose at `## Deployment` 6.4 and `git show` gives it back;
// Now and Proven, which the generator writes from the ticket folders, are not printed. The board goes in one commit of
// its own, made the close's way (`commitOnHead`, src/spec/lanes.ts), with the trailer by which the coverage rule covers
// it (D-182 (2)); a project with no board gets it the same way, with nothing printed, and a generated board stays as it
// is. Where no commit holds the board, in a workspace with no Git or a repository with no commit yet, the step reads
// and writes the file in place, as `limen spec fix` does. The plan only reads, before the migration's first write, and
// an uncommitted board refuses then, for this step and for the tickets step, whose commit carries a generated board
// (`boardEditRefusal`, R-164 Decision (5)). A second run has nothing to do.
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { stateChanged } from "../operation.ts";
import type { Refusal } from "../outcome.ts";
import { commandTrailer } from "../project/coverage-rule.ts";
import { dirtyPaths, fileAtCommit, headCommit, indexTree, storeBlob } from "../project/git.ts";
import { BOARD, checkoutBoard, generateBoard, isGeneratedBoard, treeBoard } from "./board.ts";
import { boardEditRefusal, commitBehind, commitOnHead } from "./lanes.ts";
import { sections } from "./sections.ts";
import type { TicketPlan } from "./ticket-migration.ts";

/** The command that runs the step again: the `next` of its refusal and of a failure that a run again mends. */
const AGAIN = "limen migrate";
/** The subject of the step's commit. */
const SUBJECT = "Board: generated, old prose printed by limen migrate";
/** The digits of the commit that holds the older board, as the printout names it. */
const SHOWN_DIGITS = 12;
/** The sections of an older board that the generator writes from the ticket folders, so the step prints neither. */
const GENERATED_SECTIONS: readonly string[] = ["NOW", "PROVEN"];

/**
 * The step's plan for the project at `root`. `head` is the HEAD that holds the board, the one the tickets step's plan
 * read, or null where the step reads and writes the file in place. `old` is the text of an older board written by
 * hand, undefined when there is none. `board` is the board the step writes, generated from the tickets as the tickets
 * step leaves them, or undefined when the board is generated already. `refusal` is that of an uncommitted board when
 * the migration writes the board.
 */
export type BoardPlan = {
	readonly root: string;
	readonly head: string | null;
	readonly old: string | undefined;
	readonly board: string | undefined;
	readonly refusal: Refusal | undefined;
};

/**
 * The step's plan for the project of `tickets`, the tickets step's plan: what the board is now and the board the step
 * writes. The migration writes the board when the step does, and when the tickets step changes tickets, since its
 * commit carries the board they generate (R-066 Decision (7) (c)); an uncommitted board then refuses (R-164 Decision
 * (5)). It writes nothing.
 */
export async function planBoardMigration(tickets: TicketPlan): Promise<BoardPlan> {
	const { root, head } = tickets;
	const found = head === null ? await checkoutBoard(root) : fileAtCommit(root, head, BOARD);
	const generated = found !== undefined && isGeneratedBoard(found);
	const changed = new Map(tickets.changed.map(({ path, text }): [string, string] => [path, text]));
	const board = generated ? undefined : head === null ? await generateBoard(root) : treeBoard(root, head, changed);
	const writes = !generated || tickets.changed.length > 0;
	return {
		root,
		head,
		old: generated ? undefined : found,
		board,
		refusal: writes ? boardEditRefusal(root, AGAIN) : undefined,
	};
}

/**
 * The run of `plan`, which nothing refuses: the generated board over an older one, or where none is, in one commit or
 * in place. It returns the board the step leaves, or undefined when the board was generated already. Its checks are
 * made again right before it writes, so a board that changed since the plan ends the run in STATE_CHANGED with nothing
 * of the step written (T-38 (2)). The tickets step commits before it (src/job/migration.ts), and where no board was,
 * that commit carries one, which the step then leaves as it is.
 */
export async function migrateBoard(plan: BoardPlan): Promise<string | undefined> {
	if (plan.board === undefined) {
		return undefined;
	}
	return plan.head === null ? writeInPlace(plan) : commitBoard(plan, plan.board);
}

/** The board of `plan` written in place, the board of the folders as they are now, once the file is as planned. */
async function writeInPlace(plan: BoardPlan): Promise<string> {
	const { root } = plan;
	if ((await checkoutBoard(root)) !== plan.old) {
		throw stateChanged(`${BOARD} of ${root}`, AGAIN);
	}
	const board = await generateBoard(root);
	await mkdir(dirname(join(root, BOARD)), { recursive: true });
	await atomicWrite(join(root, BOARD), board);
	return board;
}

/**
 * The commit of the board on the checkout's HEAD, the tickets step's commit when it made one, once that HEAD holds the
 * board as planned and the checkout holds it unchanged: the board its tree generates, with the subject and the one
 * trailer `Limen-Command: migrate board`, made the close's way (`commitOnHead`). It returns the board the commit holds,
 * `planned` when it cannot be read back.
 */
async function commitBoard(plan: BoardPlan, planned: string): Promise<string> {
	const { root } = plan;
	const head = headCommit(root);
	const held = fileAtCommit(root, head, BOARD);
	if (plan.old === undefined && held !== undefined && isGeneratedBoard(held)) {
		return held;
	}
	if (held !== plan.old || dirtyPaths(root).paths.includes(BOARD)) {
		throw stateChanged(`${BOARD} of ${root}`, AGAIN);
	}
	const words = (short: string) => ({ commit: `the commit ${short} of the board step`, whole: "the board step" });
	const made = await commitOnHead({
		root,
		head,
		entries: async (index) => [
			{ mode: "100644", oid: storeBlob(root, treeBoard(root, indexTree(root, index))), path: BOARD },
		],
		message: `${SUBJECT}\n\n${commandTrailer("migrate", "board")}\n`,
		what: "the commit of the board step",
		whole: "the board step",
		again: AGAIN,
		by: "migrate",
		// What finishes it is git's, as for the tickets step: a run again would find the board behind HEAD.
		behind: (step, error) => commitBehind(root, words(step.short), step, error, null),
		// Its commit changes the board alone, so no ticket's folder moves with it (R-167).
		mapSources: null,
	});
	return fileAtCommit(root, made.commit, BOARD) ?? planned;
}

/**
 * The report's lines of the step: each section of an older board that the generator does not write, then the line of
 * the board the run writes, with `written`, the board the run left, or with `dryRun` would write; the line of a board
 * generated already; or, which only a dry run reports, since a run refuses on it, the refusal of an uncommitted board.
 */
export function boardStepLines(plan: BoardPlan, dryRun: boolean, written: string | undefined): string[] {
	if (plan.refusal !== undefined) {
		return [`${BOARD}: refused: ${plan.refusal.message}`];
	}
	if (plan.board === undefined) {
		return [`${BOARD}: already generated`];
	}
	const holder = plan.head === null ? `${BOARD} in place` : plan.head.slice(0, SHOWN_DIGITS);
	const printed = plan.old === undefined ? [] : printedSections(plan.old, holder);
	const place = plan.head === null ? " in place" : "";
	const size = `(${lineCount(written ?? plan.board)} lines)`;
	if (dryRun) {
		return [...printed, `${BOARD}: would be generated${place} ${size}`];
	}
	return [...printed, `${BOARD}: generated${place} ${size}${keptLine(plan, holder)}`];
}

/** Where the old prose the run printed stays: the commit that holds it, or, in place, only the printout. */
function keptLine(plan: BoardPlan, holder: string): string {
	if (plan.old === undefined) {
		return "";
	}
	if (plan.head === null) {
		return "; no commit holds the old prose above, so this output is its only copy";
	}
	return `; the old prose above stays in ${holder}`;
}

/**
 * The lines that print each `##` section of the older board `old` that the generator does not write, whole and in the
 * order of the file: a line that names the section and `holder`, which holds the file, then its heading and its lines,
 * with no blank line at its end.
 */
function printedSections(old: string, holder: string): string[] {
	const lines = old.split(/\r?\n/);
	return sections(lines)
		.filter(({ name }) => !GENERATED_SECTIONS.includes(name.toUpperCase()))
		.flatMap(({ name, start, end }) => {
			const section = lines.slice(start, end);
			const last = section.findLastIndex((line) => line.trim() !== "");
			return [`old section ${name}, as held by ${holder}:`, ...section.slice(0, last + 1)];
		});
}

/** The number of lines of `text`, its final line break ending its last line. */
function lineCount(text: string): number {
	return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}
