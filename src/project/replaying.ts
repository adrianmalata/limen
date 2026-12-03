// `limen replay <branch>` (T-22 (1), (2); R-134 Change 5): the coordinator's way back from a hold. When the owner holds
// a commit that holds publication, the seat sweep's hold step moves it and every commit after it onto the held branch
// `limen/held/<sha12>` and `main` back to the published copy (src/runtime/hold-step.ts); `replay` then recreates on
// `main` each covered commit of that branch's first-parent chain, as one new commit of its diff against its first
// parent (R-134 Decision 10), so a merge brings back nothing the held commit brought, and skips and names each commit
// the coverage rule does not cover, a land that brought a held commit back among them (R-134 Decision 14), whose change
// becomes a ticket or is dropped. A recreated commit carries the one trailer `Limen-Command: replay <original>` and its
// original's patch-id, which the coverage rule takes as its cover (T-22 (2), src/project/coverage-rule.ts). Every
// commit is built in a temporary index with no hook, so validate writes only objects and every refusal leaves `main`,
// the checkout and `.limen/` as they were (T-38); apply moves `main` once, by compare-and-swap, and the checkout
// follows by the two-way read-tree that keeps every other uncommitted file (R-134 Decision 7). It moves `main`, so only
// the registered coordinator runs it (D-184 (4), R-131), and the branch stays until a person deletes it (A-002), so a
// run again recreates nothing.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { landedMarkers } from "../job/record.ts";
import { runOperation, stateChanged } from "../operation.ts";
import { environmentError, failureOf, LimenError, refused, usageError } from "../outcome.ts";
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
	changedInCheckout,
	changedPaths,
	commitsNotIn,
	commitTreeAs,
	firstParentCommits,
	followCommit,
	headCommit,
	headRef,
	indexTree,
	limenRoot,
	mergeInProgress,
	messageOf,
	moveHead,
	readTreeInto,
	repositoryReader,
	withTrailer,
} from "./git.ts";
import { copiedCommit } from "./published-copy.ts";

/** The folder of the held branches, which Limen makes and never deletes (A-002, T-22 (3)). */
const HELD = "limen/held/";
/** A held branch's name: the folder and the first `HELD_DIGITS` hex digits of the held commit, as the alert names it. */
const HELD_NAME = new RegExp(`^${HELD}[0-9a-f]{${HELD_DIGITS}}$`);
/** The branch the owner channel publishes and the hold step and `replay` move (R-055, Decision 12 (8)). */
const MAIN = "refs/heads/main";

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

/**
 * Why the checkout at `root` is no place to move `main` in, or undefined when its HEAD is `refs/heads/main` with no
 * merge in progress: the hold step and `replay` move HEAD, so HEAD must be `main` (R-134 Decision 7).
 */
export function notOnMain(root: string): string | undefined {
	const head = headRef(root);
	if (head !== MAIN) {
		return `HEAD of ${root} is ${head === undefined ? "detached" : head}, not ${MAIN}`;
	}
	return mergeInProgress(root) ? `a merge is in progress in ${root} (MERGE_HEAD)` : undefined;
}

/**
 * CHECKOUT_BEHIND: `main` of the checkout at `root` moved from `from` to `to`, but the two-way read-tree that brings the
 * checkout along refused (`error`), since a file of `paths` changed after the checks: what moved, the files to move
 * aside, and git's two commands that finish the follow, which no Limen command runs; the next is `next`.
 */
export function checkoutNotFollowed(
	root: string,
	step: { readonly from: string; readonly to: string; readonly paths: readonly string[] },
	error: unknown,
	next: string | null,
): LimenError {
	const changed = changedInCheckout(root, step.paths);
	const files = changed?.length ? changed.join(", ") : "git could not name them, so see its words";
	return environmentError(
		"CHECKOUT_BEHIND",
		[
			`main of ${root} moved from ${step.from} to ${step.to}, but the checkout still holds these paths as they were:`,
			`${step.paths.join(", ")}. Git refused to bring them: ${failureOf(error).message}.`,
			`Move the files that changed meanwhile aside, out of the checkout or to another name: ${files}; make no commit`,
			`before the read-tree. Then run in ${root}: git update-index -q --refresh, then git read-tree -m -u ${step.from} ${step.to}`,
		].join(" "),
		next,
	);
}

/** One commit of the held branch that `replay` recreates: the original and its new commit on `main`. */
type Recreated = { readonly original: string; readonly commit: string };
/** One commit of the held branch that `replay` leaves: the commit and why. */
type Left = { readonly commit: string; readonly why: string };
/**
 * What validate decided: the project, the branch, `main`'s tip and the tip it moves to (the same when nothing is new),
 * what it recreated and left, and the paths the move changes.
 */
type ReplayPlan = {
	readonly root: string;
	readonly branch: string;
	readonly tip: string;
	readonly made: string;
	readonly recreated: readonly Recreated[];
	readonly left: readonly Left[];
	readonly paths: readonly string[];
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
 * branch, HEAD off `main`, a diff that does not apply, a recreated commit of another patch-id, or an uncommitted file
 * on a path the move changes. It writes only objects.
 */
async function planReplay(root: string, branch: string): Promise<ReplayPlan> {
	if (!HELD_NAME.test(branch)) {
		throw usageError(
			"BAD_HELD_BRANCH",
			`${JSON.stringify(branch)} is no held branch: limen replay takes a branch limen/held/<12 hex digits>, as limen status lists them`,
			"limen status",
		);
	}
	const held = branchTip(root, branch);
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
	const judged = judgeCommits({ git, base: copiedCommit(root), markers, held: heldNames(root) }, originals);
	const done = doneOnMain(root, { held, tip });
	const built = await recreate(root, { branch, tip, originals, judged, done });
	if (built.made === tip) {
		return { root, branch, tip, ...built, paths: [] };
	}
	const paths = changedPaths(root, tip, built.made);
	refuseOverlap(root, branch, paths);
	return { root, branch, tip, ...built, paths };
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

/** Why the original `commit`, judged `judged`, is left: uncovered, an owner file, or recreated already; else undefined. */
function leftBecause(
	commit: string,
	judged: CommitJudgment | undefined,
	done: ReadonlyMap<string, string>,
): string | undefined {
	if (judged === "uncovered" || judged === "owner-files" || judged === undefined) {
		return `${judged ?? "uncovered"}: publication would stop at it again, so its change becomes a ticket or is dropped`;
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
 * UNCOMMITTED_OVERLAP: an uncommitted or untracked file of the checkout at `root` on a path of `paths`, the paths the
 * move changes, which the read-tree would refuse after `main` moved; git that cannot list them is the environment's.
 */
function refuseOverlap(root: string, branch: string, paths: readonly string[]): void {
	const changed = changedInCheckout(root, paths);
	if (changed === undefined) {
		throw environmentError(
			"GIT_FAILED",
			`git cannot list the uncommitted files of ${root} on the paths replay changes`,
		);
	}
	if (changed.length > 0) {
		throw refused(
			"UNCOMMITTED_OVERLAP",
			`these uncommitted files of ${root} are on paths the replay changes: ${changed.join(", ")}; move them aside or restore them, then run it again`,
			`limen replay ${branch}`,
		);
	}
}

/**
 * The one move of `plan`: `main` from its tip to the new one by compare-and-swap, the overlap checked again just
 * before, then the checkout brought along. A HEAD or a file that changed since validate ends it in STATE_CHANGED
 * before it moves anything (T-38 (2)).
 */
async function applyReplay(plan: ReplayPlan, again: string | null): Promise<ReplayPlan> {
	const { root, tip, made, paths } = plan;
	if (made === tip) {
		return plan;
	}
	if (changedInCheckout(root, paths)?.length !== 0) {
		throw stateChanged(`the uncommitted files of ${root} on the paths replay changes`, again);
	}
	if (!moveHead(root, tip, made, `limen replay: ${plan.branch}`)) {
		throw stateChanged(`HEAD of ${root}`, again);
	}
	try {
		followCommit(root, tip, made);
	} catch (error) {
		throw checkoutNotFollowed(root, { from: tip, to: made, paths }, error, null);
	}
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
