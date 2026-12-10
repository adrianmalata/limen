// `limen spec fix` (A-045, T-23, T-18): the deterministic fix of the board as a script, where a model job fixed it
// after the work before R-165. It writes the board generated from the ticket folders at HEAD (src/spec/board.ts) in
// one commit `Board: from spec/features/` with the trailer `Limen-Command: spec fix`, by which the owner channel covers
// it (D-182 (2)), the way every ticket command commits (`commitOnHead`, src/spec/lanes.ts); in a workspace with no Git
// it writes the board in place. A board that matches already is no work: it says so and makes no commit, so a clean
// check never acts (A-045); its "differs" is the board check of `limen ticket check` and land (`boardDiffers`, A-072).
// With the picture module on it then rewrites each source of the map that names a ticket's old folder to the one HEAD
// holds, even when the board matches, and says what it rewrote (`rewriteMapSources`, R-167 Change 2): what it leaves
// passes the map check of `limen ticket check` and land too (`checkMapSources`, src/spec/ticket-check.ts). A run inside
// a job's scope (`boardCommand`, T-23, R-187), a board with an uncommitted edit, or an older one a person wrote, refuses
// before anything is written (`boardRefusal`, T-01, T-38). It normalises nothing beyond the board and the map's sources
// (R-066 Decision (4)).
import { join } from "node:path";
import { type Operation, runOperation } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import { commandTrailer } from "../project/coverage-rule.ts";
import { hasCommit, headCommit, isGitRepository, limenRoot } from "../project/git.ts";
import { BOARD, boardDiffers } from "./board.ts";
import { boardCommand, boardRefusal, commitBehind, commitOnHead, writeBoardInPlace } from "./lanes.ts";
import { rewriteMapSources } from "./map-check.ts";

/** The command line of `limen spec fix`, the `next` of its refusals and failures. */
const AGAIN = "limen spec fix";
/** The subject of its commit. */
const SUBJECT = "Board: from spec/features/";
/** The digits of the commit its line names. */
const SHOWN_DIGITS = 12;

/**
 * A fix as its validate decided it (T-38 (1)): the project's root, the HEAD its commit builds on, null in a root with
 * no Git or no commit yet, where it writes in place, and whether the board differs from the generated one.
 */
type FixPlan = { readonly root: string; readonly head: string | null; readonly stale: boolean };

/**
 * What a fix did: nothing to the board, a board written in place, or its commit; and the line of each source of the
 * picture map it rewrote.
 */
type Fixed = { readonly written: boolean; readonly commit: string | undefined; readonly rewritten: readonly string[] };

/**
 * The operation of `limen spec fix` for the project of `cwd`: validate holds whether the board HEAD holds differs from
 * the one HEAD's ticket folders generate, under the lock of the ticket lanes that every command that writes the board
 * takes, so a change since then ends it in STATE_CHANGED before its first write (T-38 (2)). Apply writes the board,
 * then rewrites the map's sources under the same lock, which every commit that moves a ticket's folder holds too.
 */
export function specFixOperation(cwd: string): Operation<FixPlan, Fixed> {
	return {
		validate: async (view) => {
			const root = limenRoot(cwd);
			return view.hold(`the board and the ticket folders of ${root}`, () => planFix(root));
		},
		lock: (plan) => ({ file: join(plan.root, ".limen", "ticket-lanes") }),
		apply: async (plan) => {
			const board = await fixBoard(plan);
			return { ...board, rewritten: await rewriteMapSources(plan.root) };
		},
		again: AGAIN,
	};
}

/** The board's part of the fix of `plan`: nothing when it matches, in place with no commit to build on, else a commit. */
async function fixBoard(plan: FixPlan): Promise<Omit<Fixed, "rewritten">> {
	if (!plan.stale) {
		return { written: false, commit: undefined };
	}
	if (plan.head === null) {
		return { written: await writeBoardInPlace(plan.root), commit: undefined };
	}
	const { root } = plan;
	const made = await commitOnHead({
		root,
		head: plan.head,
		entries: async () => [],
		message: `${SUBJECT}\n\n${commandTrailer("spec fix")}\n`,
		what: "the commit of the board",
		whole: "spec fix",
		again: AGAIN,
		by: "spec fix",
		// What finishes it is git's, as for `limen ticket done`: a run again finds the board matching.
		behind: (step, error) =>
			commitBehind(root, { commit: `the commit ${step.short} of the board`, whole: "spec fix" }, step, error, null),
		// Its commit changes the board alone; the fix rewrites the map's sources after it, whatever the board (R-167).
		mapSources: null,
	});
	return { written: true, commit: made.commit };
}

/** The plan of a fix of the project at `root`, after the board's refusals. */
async function planFix(root: string): Promise<FixPlan> {
	const refusal = boardRefusal(root, AGAIN);
	if (refusal !== undefined) {
		throw refusal;
	}
	const committed = isGitRepository(root) && hasCommit(root);
	return { root, head: committed ? headCommit(root) : null, stale: await boardDiffers(root) };
}

/** `limen spec fix`: runs the fix and says what it did, with its commit's first digits, then each source it rewrote. */
export async function fixSpec(cwd: string, out: CommandText): Promise<Success> {
	const fixed = await runOperation(boardCommand("spec fix", specFixOperation(cwd)));
	if (!fixed.written) {
		out.line(`${BOARD}: already matches spec/features/`);
	} else if (fixed.commit === undefined) {
		out.line(`${BOARD}: regenerated from spec/features/ in place, since a folder with no commit commits nothing`);
	} else {
		out.line(`${BOARD}: regenerated from spec/features/ at ${fixed.commit.slice(0, SHOWN_DIGITS)}`);
	}
	for (const line of fixed.rewritten) {
		out.line(line);
	}
	return { next: null };
}
