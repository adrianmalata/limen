// The seat sweep's hold step (T-22 (1), R-134 Change 3): the owner's hold of a commit that holds a project's
// publication, done on the agents' account. The owner channel's forced command only records the hold beside the
// published copy (src/project/published-copy.ts); this step, once per sweep and project, moves the held commit and
// every commit after it onto the held branch `limen/held/<sha12>` and `main` back to the copy's commit, and leaves the
// coordinator the project's wake `hold` (src/project/project-wake.ts), whose header names the branch and `limen
// replay`. It runs only when no job of the project runs (§7 D3, R-134 Decision 8): the check and the move hold the
// jobs lock, under which spawn and continue name every new job, and a running job makes it a wait line, not a failure;
// under that lock the held commit is checked again at `main`'s tip, so two sweeps never both move it (Decision 15), and
// HEAD again, so the move never takes another branch (Decision 16).
// The move is `reset --keep`'s guarantee in the close's proven form (R-134 Decision 7), through the one mover of `main`
// (src/project/main-move.ts): the paths it changes are checked for uncommitted or staged work before anything moves,
// the branch moves by compare-and-swap, so a land that merged between the read and the move is never dropped, and the
// checkout follows by the two-way read-tree that keeps every other uncommitted file. Run again, it moves nothing and
// leaves the wake only when none exists.
import { realpathSync } from "node:fs";
import { liveJobs } from "../job/migration.ts";
import { jobsLock } from "../job/reference.ts";
import { withLock } from "../lock.ts";
import { STATE_CHANGED } from "../operation.ts";
import { type CommandText, environmentError, LimenError } from "../outcome.ts";
import { branchTip, commitsNotIn, createBranchOnce, holdsCommit, isAncestor, moveBranch } from "../project/git.ts";
import { moveMain, notOnMain } from "../project/main-move.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import { copiedCommit, copyLayout, holdRecordPath, readHoldRecord } from "../project/published-copy.ts";
import { heldBranch } from "../project/replaying.ts";

/** The branch the hold step moves: the agents' `main`, which the owner channel publishes. */
const MAIN = "main";
/** The command that runs the step again, the `next` of each of its failures. */
const AGAIN = "limen seat sweep";
/** The digits of a commit the step's lines show. */
const SHORT = 12;

/**
 * The injection points of the tests (D-029): `beforeLock` runs after the checks outside the lock, just before the step
 * takes it, as another sweep that moves the held commit while this one waits for the lock would; `beforeMove` runs
 * under the lock after every check and the held branch, just before `main` moves, as a land that merges in between
 * would. Limen's own callers pass neither.
 */
export type HoldStepOptions = {
	readonly beforeLock?: () => Promise<void>;
	readonly beforeMove?: () => Promise<void>;
};

/**
 * The hold step of the project at `root`: nothing without a hold record, or while the held commit is no longer on
 * `main` but on its held branch, apart from the wake if none exists; under the jobs lock, nothing more when the held
 * commit has left `main`'s tip read there, as when another sweep moved it meanwhile, and HOLD_NOT_ON_MAIN, as before
 * the lock, when HEAD left `main`; a wait line in `out` while a job of the project runs; else the move, its line in
 * `out`, and the wake. A failure throws, an environment's or a changed HEAD's (STATE_CHANGED), for the sweep to name
 * with the project's other failures; the next sweep tries again.
 */
export async function holdStep(root: string, out: CommandText, options: HoldStepOptions = {}): Promise<void> {
	const real = realpathSync(root);
	const record = await readHoldRecord(holdRecordPath(copyLayout(real).state));
	if (record === undefined || !holdsCommit(real, record.sha)) {
		return;
	}
	const held = record.sha;
	const main = branchTip(real, MAIN);
	if (main === undefined || !isAncestor(real, held, main)) {
		const branch = branchTip(real, heldBranch(held));
		if (branch !== undefined && isAncestor(real, held, branch)) {
			await leaveProjectWake(real, "hold", held);
		}
		return;
	}
	const copy = copiedCommit(real);
	if (isAncestor(real, held, copy)) {
		return;
	}
	refuseOffMain(real, held);
	await options.beforeLock?.();
	await withLock(jobsLock(real), async () => {
		// Another sweep may have moved the held commit aside while this one waited for the lock; main's tip read here is
		// the one that counts, so a later commit never goes aside as if it were the held one (R-134 Decision 15).
		const tip = branchTip(real, MAIN);
		if (tip === undefined || !isAncestor(real, held, tip) || isAncestor(real, held, copy)) {
			return;
		}
		// The checkout may have left main meanwhile too, and the move takes the branch HEAD names (Decision 16).
		refuseOffMain(real, held);
		const running = await liveJobs(real);
		const [first] = running;
		if (first !== undefined) {
			const more = running.length > 1 ? ` and ${running.length - 1} more` : "";
			out.line(`kept the hold of ${short(held)} in ${real} for the next sweep: job ${first.id}${more} runs`);
			return;
		}
		await move(real, { held, copy, tip }, options);
		out.line(movedLine(real, held, copy));
	});
}

/**
 * The move of the held commit `held` and every commit after it off `main` of the checkout at `root`, from `tip`,
 * `main`'s tip read under the jobs lock, back to `copy`, through the one mover of `main`: `copy` must be an ancestor
 * of `tip`, and no uncommitted or staged file may be on a path the move changes; then the held branch at `tip`, `main`
 * moved by compare-and-swap, the checkout brought along, and the wake left, also when the checkout could not follow, so
 * the coordinator hears what moved.
 */
async function move(
	root: string,
	at: { readonly held: string; readonly copy: string; readonly tip: string },
	options: HoldStepOptions,
): Promise<void> {
	const { held, copy, tip } = at;
	if (!isAncestor(root, copy, tip)) {
		throw environmentError(
			"HOLD_COPY_OFF_MAIN",
			`the hold of ${short(held)} waits: the published commit ${short(copy)} is no ancestor of main's tip ${short(tip)} in ${root}, so main cannot go back to it; check main's history there`,
			AGAIN,
		);
	}
	await moveMain({
		root,
		from: tip,
		to: copy,
		reflog: `limen hold: ${short(held)} and every commit after it to ${heldBranch(held)}`,
		// The one move of main back that the hook on main lets pass (T-22 (1), R-156).
		by: "hold",
		uncommitted: (files) => uncommitted(root, held, files),
		headMoved: () =>
			new LimenError({
				class: "transient",
				code: STATE_CHANGED,
				message: `HEAD of ${root} moved from ${short(tip)} while the hold of ${short(held)} moved main, so main stays; the next sweep moves ${heldBranch(held)} on to main's new tip and tries again`,
				next: AGAIN,
			}),
		next: AGAIN,
		beforeMove: async () => {
			keepOnBranch(root, held, tip);
			await options.beforeMove?.();
		},
		afterMove: async () => {
			await leaveProjectWake(root, "hold", held);
		},
	});
}

/**
 * HOLD_NOT_ON_MAIN: HEAD of the checkout at `root` is not `refs/heads/main`, or a merge is in progress there, and
 * `moveHead` moves the branch HEAD names, so the step fails before anything moves (R-134 Decision 7).
 */
function refuseOffMain(root: string, held: string): void {
	const off = notOnMain(root);
	if (off !== undefined) {
		throw environmentError(
			"HOLD_NOT_ON_MAIN",
			`the hold of ${short(held)} waits: ${off}, and the hold step moves main in this checkout; check out main and end the merge there`,
			AGAIN,
		);
	}
}

/**
 * HOLD_UNCOMMITTED: `files` of the checkout at `root`, on paths the move changes, that the worktree changes, that Git
 * does not track, or that the index changes against `main`'s tip (undefined when git cannot list them), which the move
 * would take; the step fails before anything moves (T-22 Check, R-135 Change 4).
 */
function uncommitted(root: string, held: string, files: readonly string[] | undefined): LimenError {
	const named = files === undefined ? "git could not list them" : files.join(", ");
	return environmentError(
		"HOLD_UNCOMMITTED",
		`the hold of ${short(held)} waits: the checkout ${root} holds uncommitted work on paths the move changes: ${named}; commit nothing to main, move those files aside or restore them, and unstage a staged one (git restore --staged)`,
		AGAIN,
	);
}

/**
 * The held branch of `held` at `tip`, `main`'s tip: made when there is none, kept when it is there already, moved
 * forward by compare-and-swap when its tip is an ancestor of `tip`, as after a land merged between a sweep's branch and
 * its move (R-134 Decision 7); a branch at any other commit fails the step, naming it, since Limen moves no work aside.
 */
function keepOnBranch(root: string, held: string, tip: string): void {
	const branch = heldBranch(held);
	const now = branchTip(root, branch);
	if (now === undefined) {
		createBranchOnce(root, branch, tip);
		return;
	}
	if (now === tip) {
		return;
	}
	if (!isAncestor(root, now, tip) || !moveBranch(root, branch, now, tip, `limen hold: ${branch} to main's tip`)) {
		throw environmentError(
			"HELD_BRANCH_TAKEN",
			`the hold of ${short(held)} waits: ${branch} is at ${short(now)}, which main's tip ${short(tip)} in ${root} does not hold; rename that branch (git branch -m), and the next sweep makes it again`,
			AGAIN,
		);
	}
}

/** The step's line of a move: how many commits went to the held branch, and where `main` is. */
function movedLine(root: string, held: string, copy: string): string {
	const branch = heldBranch(held);
	const count = commitsNotIn(root, `refs/heads/${branch}`, copy).length;
	return `moved ${short(held)} and every commit after it, ${count} in all, onto ${branch}; main of ${root} is back at ${short(copy)}`;
}

const short = (sha: string) => sha.slice(0, SHORT);
