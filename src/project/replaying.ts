// `limen replay <branch>` (T-22 (1), (2); R-134 Change 5): the coordinator's way back from a hold. When the owner holds
// a commit that holds publication, the seat sweep's hold step moves it and every commit after it onto the held branch
// `limen/held/<sha12>` and `main` back to the published copy (src/runtime/hold-step.ts); `replay` then recreates on
// `main` each covered commit of that branch's first-parent chain, as one new commit of its diff against its first
// parent (R-134 Decision 10), so a merge brings back nothing the held commit brought, and skips and names each commit
// the coverage rule does not cover, a land that brought a held commit back among them (R-134 Decision 14), whose change
// becomes a ticket or is dropped; an owner change of a land-owner record is left too, since the seat sweep's owner step
// brings it back by its record (R-135). A recreated commit carries the one trailer `Limen-Command: replay <original>`
// and its original's patch-id, which the coverage rule takes as its cover (T-22 (2), src/project/coverage-rule.ts).
// Every commit is built in a temporary index with no hook, so validate writes only objects and every refusal leaves
// `main`, the checkout and `.limen/` as they were (T-38); apply moves `main` once, through the one mover of `main`
// (src/project/main-move.ts), by compare-and-swap, and the checkout follows by the two-way read-tree that keeps every
// other uncommitted file (R-134 Decision 7). It moves `main`, so only the registered coordinator runs it (D-184 (4),
// R-131), and the branch stays until a person deletes it (A-002), so a run again recreates nothing.
import { existsSync, realpathSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { landedMarkers } from "../job/record.ts";
import { runOperation, stateChanged } from "../operation.ts";
import { environmentError, LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import {
	type CommitJudgment,
	commitDiff,
	HELD_DIGITS,
	judgeCommits,
	patchId,
	replayedFrom,
	replayTrailer,
	withoutCommandTrailers,
} from "./coverage-rule.ts";
import {
	applyToIndex,
	authorOf,
	branchesBelow,
	branchTip,
	changedPaths,
	commitsNotIn,
	commitTreeAs,
	firstParentCommits,
	headCommit,
	indexTree,
	limenRoot,
	messageOf,
	readTreeInto,
	repositoryReader,
	withTrailer,
} from "./git.ts";
import { moveMain, notOnMain, uncommittedOnMove } from "./main-move.ts";
import { copiedCommit, copyLayout, readOwnerRecords } from "./published-copy.ts";

/** The folder of the held branches, which Limen makes and never deletes (A-002, T-22 (3)). */
const HELD = "limen/held/";
/** A held branch's name: the folder and the first `HELD_DIGITS` hex digits of the held commit, as the alert names it. */
const HELD_NAME = new RegExp(`^${HELD}[0-9a-f]{${HELD_DIGITS}}$`);

/** The held branch of the held commit `sha`: `limen/held/<sha12>`. */
export function heldBranch(sha: string): string {
	return `${HELD}${sha.slice(0, HELD_DIGITS)}`;
}

/** The held branches of the repository at `repository`, each by its name with its short commit, in one Git process. */
export function heldBranches(repository: string): ReadonlyMap<string, string> {
	return branchesBelow(repository, HELD);
}

/**
 * The names of the held branches of the repository at `repository` after their folder, each the first `HELD_DIGITS`
 * hex digits of a held commit: the coverage rule covers no land that brought one back, and `limen land` refuses a
 * branch that reaches one (R-134 Decision 14).
 */
export function heldNames(repository: string): readonly string[] {
	return [...heldBranches(repository).keys()].map((name) => name.slice(HELD.length));
}

/** One commit of the held branch that `replay` recreates: the original and its new commit on `main`. */
type Recreated = { readonly original: string; readonly commit: string };
/** One commit of the held branch that `replay` leaves: the commit and why. */
type Left = { readonly commit: string; readonly why: string };
/**
 * What validate decided: the project, the branch, `main`'s tip and the tip it moves to (the same when nothing is new),
 * and what it recreated and left.
 */
type ReplayPlan = {
	readonly root: string;
	readonly branch: string;
	readonly tip: string;
	readonly made: string;
	readonly recreated: readonly Recreated[];
	readonly left: readonly Left[];
};

/**
 * `limen replay <branch>` in the project of `cwd`: the covered commits of the held branch `branch` recreated on
 * `main`, the rest named; returns the text that says what it did. `again` is its command line.
 */
export async function replayHeld(branch: string, cwd: string, again: string | null): Promise<string> {
	const plan = await runOperation<ReplayPlan, ReplayPlan>({
		again,
		validate: async () => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			return planReplay(root, branch);
		},
		apply: async (plan) => applyReplay(plan, again),
	});
	return report(plan);
}

/**
 * The plan of the replay of `branch` in the checkout at `root`, or the refusal: a branch of another form, a missing
 * branch, as in a workspace with no `.git`, where git is not asked, HEAD off `main`, a diff that does not apply, a
 * recreated commit of another patch-id, or an uncommitted or staged file on a path the move changes; a git that fails
 * throws GIT_FAILED, never a missing branch (R-255). It writes only objects.
 */
async function planReplay(root: string, branch: string): Promise<ReplayPlan> {
	if (!HELD_NAME.test(branch)) {
		throw usageError(
			"BAD_HELD_BRANCH",
			`${JSON.stringify(branch)} is no held branch: limen replay takes a branch limen/held/<12 hex digits>, as limen status lists them`,
			"limen status",
		);
	}
	const held = existsSync(join(root, ".git")) ? branchTip(root, branch) : undefined;
	if (held === undefined) {
		throw refused(
			"HELD_BRANCH_MISSING",
			`${root} has no branch ${branch}; limen status lists the held branches`,
			"limen status",
		);
	}
	const off = notOnMain(root);
	if (off !== undefined) {
		throw refused(
			"MAIN_NOT_CHECKED_OUT",
			`${off}; limen replay moves main in this checkout, so check out main and end the merge, then run it again`,
		);
	}
	const tip = headCommit(root);
	const git = repositoryReader(root);
	const originals = firstParentCommits(root, held, tip);
	const markers = (await landedMarkers(root)).markers;
	const tips = { git, base: copiedCommit(root), markers, held: heldNames(root), ownerChanges: ownerChangesOf(root) };
	const judged = judgeCommits(tips, originals);
	const done = doneOnMain(root, { held, tip });
	const built = await recreate(root, { branch, tip, originals, judged, done });
	if (built.made !== tip) {
		refuseOverlap(root, { branch, tip }, changedPaths(root, tip, built.made));
	}
	return { root, branch, tip, ...built };
}

/**
 * The commits the land-owner records of the project at `root` name, as the owner channel's run reads them beside the
 * published copy (R-135 Change 5), so `replay` judges each commit by the rule the run publishes by.
 */
function ownerChangesOf(root: string): readonly string[] {
	return readOwnerRecords(copyLayout(realpathSync(root)).state).map((record) => record.sha);
}

/**
 * The originals that a commit of `main` not on the held branch recreates already, each with that commit: its trailer
 * names the original and its patch-id is the original's, so a run again recreates none of them.
 */
function doneOnMain(root: string, at: { readonly held: string; readonly tip: string }): ReadonlyMap<string, string> {
	const git = repositoryReader(root);
	const done = new Map<string, string>();
	for (const commit of commitsNotIn(root, at.tip, at.held)) {
		const original = replayedFrom(git, commit);
		if (original !== undefined && !done.has(original) && patchId(git, commit) === patchId(git, original)) {
			done.set(original, commit);
		}
	}
	return done;
}

/** What `recreate` built: the new tip, and what it recreated and left, oldest first. */
type Built = { readonly made: string; readonly recreated: readonly Recreated[]; readonly left: readonly Left[] };

/**
 * Each covered original recreated on top of `main`'s tip, oldest first, in a temporary index of its own folder in the
 * system's temporary folder: its diff applied, its message with its trailers replaced by the replay's, its author
 * kept, written with `commit-tree` and no hook (R-134 Decision 10); one that does not apply, or whose new commit's
 * patch-id differs, refuses. An uncovered original, one that changes no file and one `main` recreates already are left.
 */
async function recreate(
	root: string,
	what: {
		readonly branch: string;
		readonly tip: string;
		readonly originals: readonly string[];
		readonly judged: ReadonlyMap<string, CommitJudgment>;
		readonly done: ReadonlyMap<string, string>;
	},
): Promise<Built> {
	const git = repositoryReader(root);
	const scratch = await mkdtemp(join(tmpdir(), "limen-replay-"));
	const index = join(scratch, "index");
	const recreated: Recreated[] = [];
	const left: Left[] = [];
	let parent = what.tip;
	try {
		readTreeInto(root, index, what.tip);
		for (const original of what.originals) {
			const why = leftBecause(original, what.judged.get(original), what.done);
			if (why !== undefined) {
				left.push({ commit: original, why });
				continue;
			}
			const diff = commitDiff(git, original);
			if (diff === "") {
				left.push({ commit: original, why: "it changes no file" });
				continue;
			}
			const failure = applyToIndex(root, index, diff);
			if (failure !== undefined) {
				throw conflict(original, what.branch, failure);
			}
			const message = withTrailer(root, withoutCommandTrailers(messageOf(root, original)), replayTrailer(original));
			const commit = commitTreeAs(root, indexTree(root, index), parent, message, authorOf(root, original));
			if (patchId(git, commit) !== patchId(git, original)) {
				throw otherContent(original, what.branch);
			}
			recreated.push({ original, commit });
			parent = commit;
		}
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
	return { made: parent, recreated, left };
}

/**
 * Why the original `commit`, judged `judged`, is left: uncovered, an owner file, an owner change of a land-owner record,
 * or recreated already; else undefined. A recreated owner change would be a commit no land-owner record names, which
 * publication stops at, while the record still brings the original back through the seat sweep's owner step.
 */
function leftBecause(
	commit: string,
	judged: CommitJudgment | undefined,
	done: ReadonlyMap<string, string>,
): string | undefined {
	if (judged === "uncovered" || judged === "owner-files" || judged === undefined) {
		return `${judged ?? "uncovered"}: publication would stop at it again, so its change becomes a ticket or is dropped`;
	}
	if (judged === "land-owner") {
		return "land-owner: an owner change, which only the seat sweep's owner step brings into main, by its record";
	}
	const by = done.get(commit);
	return by === undefined ? undefined : `main holds its replay ${by} already`;
}

/** REPLAY_CONFLICT: the diff of `original` does not apply on `main`, as when it changes what a left commit brought. */
function conflict(original: string, branch: string, failure: string): LimenError {
	return refused(
		"REPLAY_CONFLICT",
		`the change of ${original} on ${branch} does not apply on main (git: ${failure}): it builds on a commit replay leaves, so main stays as it was, and its change becomes a ticket`,
		asTicket(original),
	);
}

/** REPLAY_PATCH_ID: the recreated commit of `original` brings another change than it, which no cover takes (T-22 (2)). */
function otherContent(original: string, branch: string): LimenError {
	return refused(
		"REPLAY_PATCH_ID",
		`recreated on main, the change of ${original} on ${branch} differs from the original's (git patch-id --stable): it builds on a commit replay leaves, so main stays as it was, and its change becomes a ticket`,
		asTicket(original),
	);
}

/** The command that writes the ticket that brings the change of `original` back to `main` by a job. */
function asTicket(original: string): string {
	return limenCommand("ticket new", { positionals: [`The change of ${original.slice(0, HELD_DIGITS)} is on main`] });
}

/**
 * UNCOMMITTED_OVERLAP: a file of the checkout at `root` on a path of `paths`, the paths the move from `main`'s tip
 * changes, that the worktree changes, that Git does not track, or that the index changes against the tip, as the one
 * mover of `main` names them (`uncommittedOnMove`), so a change staged alone is refused too, before anything moves;
 * git that cannot list them is the environment's.
 */
function refuseOverlap(
	root: string,
	at: { readonly branch: string; readonly tip: string },
	paths: readonly string[],
): void {
	const changed = uncommittedOnMove(root, at.tip, paths);
	if (changed === undefined) {
		throw environmentError(
			"GIT_FAILED",
			`git cannot list the uncommitted files of ${root} on the paths replay changes`,
		);
	}
	if (changed.length > 0) {
		throw refused(
			"UNCOMMITTED_OVERLAP",
			`these uncommitted files of ${root} are on paths the replay changes: ${changed.join(", ")}; move them aside or restore them, then run it again; a staged change is restored with git restore --staged`,
			`limen replay ${at.branch}`,
		);
	}
}

/**
 * The one move of `plan` through the one mover of `main` (src/project/main-move.ts): `main` from its tip to the new
 * one by compare-and-swap, the overlap checked again just before, then the checkout brought along. A HEAD or a file
 * that changed since validate ends it in STATE_CHANGED before it moves anything (T-38 (2)).
 */
async function applyReplay(plan: ReplayPlan, again: string | null): Promise<ReplayPlan> {
	const { root, tip, made } = plan;
	if (made === tip) {
		return plan;
	}
	await moveMain({
		root,
		from: tip,
		to: made,
		reflog: `limen replay: ${plan.branch}`,
		by: "replay",
		uncommitted: () => stateChanged(`the uncommitted files of ${root} on the paths replay changes`, again),
		headMoved: () => stateChanged(`HEAD of ${root}`, again),
		next: null,
	});
	return plan;
}

/** What the run says: each recreated and each left commit, oldest first, and where `main` is. */
function report(plan: ReplayPlan): string {
	const short = (sha: string) => sha.slice(0, HELD_DIGITS);
	const lines = [
		...plan.recreated.map(({ original, commit }) => `recreated ${short(original)} as ${short(commit)}`),
		...plan.left.map(({ commit, why }) => `left ${short(commit)}: ${why}`),
	];
	const moved =
		plan.made === plan.tip
			? `nothing to recreate: main of ${plan.root} stays at ${short(plan.tip)}`
			: `main of ${plan.root} moved from ${short(plan.tip)} to ${short(plan.made)}`;
	return [...lines, `${moved}; ${plan.branch} stays until a person deletes it`].join("\n");
}
