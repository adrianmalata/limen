// The one mover of the agents' `main` (T-22 (1), T-25 (1), R-135 Change 4): the seat sweep's hold step
// (src/runtime/hold-step.ts), `limen replay` (src/project/replaying.ts), the seat sweep's owner step
// (src/runtime/owner-step.ts) and the merge of `limen land` (src/job/landing.ts, R-187) move `main` only through it.
// HEAD must be `main` with no merge in progress, since the move takes the branch HEAD names (`notOnMain`, R-134
// Decision 7); land moves the checked-out branch its checks read, its target. Before anything moves, it names every
// path the move changes that holds work the move would take: a file the worktree changes, one Git does not track, or
// one the index changes against the tip, so a change staged alone is refused before the move too, as `git reset
// --keep` refuses it (R-134 Open point 6, R-135 Decision 9). Then `main` moves by compare-and-swap, so a commit made on
// it meanwhile is never dropped, and the checkout follows by the two-way read-tree that keeps every other uncommitted
// file.
import type { MainMover } from "../config.ts";
import { MAIN_REF } from "../git-names.ts";
import { environmentError, failureOf, type LimenError } from "../outcome.ts";
import {
	changedInCheckout,
	changedPaths,
	followCommit,
	headRef,
	mergeInProgress,
	moveHead,
	stagedAgainst,
} from "./git.ts";

/**
 * Why the checkout at `root` is no place to move `main` in, or undefined when its HEAD is `refs/heads/main` with no
 * merge in progress: a move of `main` moves HEAD, so HEAD must be `main` (R-134 Decision 7). `main` is the branch the
 * owner channel publishes and the hold step, `replay` and the owner step move (R-055, Decision 12 (8)).
 */
export function notOnMain(root: string): string | undefined {
	const head = headRef(root);
	if (head !== MAIN_REF) {
		return `HEAD of ${root} is ${head === undefined ? "detached" : head}, not ${MAIN_REF}`;
	}
	return mergeInProgress(root) ? `a merge is in progress in ${root} (MERGE_HEAD)` : undefined;
}

/**
 * The files of `paths`, the paths a move of `main` of the checkout at `root` from the commit `from` changes, that hold
 * work the move would take or that the two-way read-tree would refuse: a file the worktree changes against the index,
 * one the index lacks, or one the index changes against `from` (`stagedAgainst`), sorted, each once. Undefined when git
 * cannot list the worktree's; none for no path.
 */
export function uncommittedOnMove(root: string, from: string, paths: readonly string[]): readonly string[] | undefined {
	const changed = changedInCheckout(root, paths);
	if (changed === undefined) {
		return undefined;
	}
	return [...new Set([...changed, ...stagedAgainst(root, from, paths)])].sort();
}

/**
 * CHECKOUT_BEHIND: the branch `branch` of the checkout at `root`, `main` or the checked-out branch a land moved (R-085
 * Change 5), moved from `from` to `to`, but the two-way read-tree that brings the checkout along refused (`error`),
 * since a file of `paths` changed after the checks: what moved, the files to move aside, and git's two commands that
 * finish the follow, which no Limen command runs; the next is `next`.
 */
export function checkoutNotFollowed(
	root: string,
	step: { readonly branch: string; readonly from: string; readonly to: string; readonly paths: readonly string[] },
	error: unknown,
	next: string | null,
): LimenError {
	const changed = changedInCheckout(root, step.paths);
	const files = changed?.length ? changed.join(", ") : "git could not name them, so see its words";
	return environmentError(
		"CHECKOUT_BEHIND",
		[
			`${step.branch} of ${root} moved from ${step.from} to ${step.to},`,
			"but the checkout still holds these paths as they were:",
			`${step.paths.join(", ")}. Git refused to bring them: ${failureOf(error).message}.`,
			`Move the files that changed meanwhile aside, out of the checkout or to another name: ${files}; make no commit`,
			`before the read-tree. Then run in ${root}: git update-index -q --refresh, then git read-tree -m -u ${step.from} ${step.to}`,
		].join(" "),
		next,
	);
}

/**
 * One move of `main` of the checkout at `root`, from the commit `from` to `to`, as its caller words its failures: the
 * failure of work on a path the move changes (`uncommitted`, given the files, or undefined when git cannot list them),
 * that of a HEAD that left `from` before the compare-and-swap (`headMoved`), and the `next` of CHECKOUT_BEHIND, whose
 * message names `branch`, the branch HEAD names: land's target, which a land may check out beside `main`, else `main`
 * (R-085 Change 5). `beforeMove` runs after the check and before the move, as the hold step's held branch;
 * `afterMove` right after the move, also when the checkout could not follow, as the hold step's wake. `reflog` is what
 * the reflogs say of it, and `by` the Limen command that moves `main`, which the move names to the hook on `main`
 * (src/project/main-guard.ts): only `hold` may move it back.
 */
export type MainMove = {
	readonly root: string;
	readonly branch?: string;
	readonly from: string;
	readonly to: string;
	readonly reflog: string;
	readonly by: MainMover;
	readonly uncommitted: (files: readonly string[] | undefined) => LimenError;
	readonly headMoved: () => LimenError;
	readonly next: string | null;
	readonly beforeMove?: () => Promise<void>;
	readonly afterMove?: () => Promise<void>;
};

/**
 * Moves `main` as `move` says: the paths the move changes, their uncommitted work refused before anything moves
 * (`uncommittedOnMove`), then HEAD from `from` to `to` by compare-and-swap (`moveHead`), then the checkout brought
 * along (`followCommit`); CHECKOUT_BEHIND when it cannot follow, after `afterMove`. It returns the paths it changed.
 */
export async function moveMain(move: MainMove): Promise<readonly string[]> {
	const { root, from, to } = move;
	const paths = changedPaths(root, from, to);
	const files = uncommittedOnMove(root, from, paths);
	if (files === undefined || files.length > 0) {
		throw move.uncommitted(files);
	}
	await move.beforeMove?.();
	if (!moveHead(root, from, to, move.reflog, move.by)) {
		throw move.headMoved();
	}
	try {
		followCommit(root, from, to);
	} catch (error) {
		// `afterMove` runs once `main` moved, also when the checkout could not follow, as the hold step's wake.
		await move.afterMove?.();
		throw checkoutNotFollowed(root, { branch: move.branch ?? "main", from, to, paths }, error, move.next);
	}
	await move.afterMove?.();
	return paths;
}
