// The seat sweep's owner step (D-182 (3), R-135 Change 3): the owner's land-owner decision, done on the agents'
// account. The owner channel's forced command `land-owner` only records the commit beside the published copy
// (src/project/published-copy.ts); this step, once per sweep and project, brings each recorded commit that `main` does
// not hold into the agents' `main`, the oldest record first: `main` moves to the commit when the commit's parent is
// `main`'s tip, and else to a merge of `main` and the commit, built in a temporary index with no hook (Decision 7),
// whose one trailer `Limen-Command: land-owner <sha>` the coverage rule covers by the record (rule (3)); the owner
// channel's next run then publishes it. It runs only when no job of the project runs (§7 D3, Decision 8): the check and
// the moves hold the jobs lock, under which spawn and continue name every new job, so a running job makes it a wait
// line, not a failure, and HEAD is checked again there, since a move takes the branch HEAD names. Every move goes
// through the one mover of `main` (src/project/main-move.ts), which refuses uncommitted or staged work on a path the
// move changes before anything moves (T-22 (1)). A commit the checkout lacks, whose parent `main` does not hold, or
// whose merge conflicts waits with a failure that names it and its remedy, while the later records go on; such a
// record needs nothing more once a newer record's commit on `main` changes every path its commit changes, as the
// coordinator's commit prepared again on the current `main` does. Run again, it does nothing for a commit on `main`,
// nor for one whose change `main` has already, as a second record of one change: a merge of it would change nothing,
// which no rule covers, so it would hold publication; the step says so once and builds none (R-135 Decision 12).
import { realpathSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { liveJobs } from "../job/migration.ts";
import { jobsLock } from "../job/reference.ts";
import { withLock } from "../lock.ts";
import { STATE_CHANGED } from "../operation.ts";
import { type CommandText, environmentError, LimenError } from "../outcome.ts";
import { landOwnerTrailer } from "../project/coverage-rule.ts";
import {
	branchTip,
	changedPaths,
	commitMergeTree,
	commitParents,
	headCommit,
	holdsCommit,
	indexTree,
	isAncestor,
	mergeTreesInto,
} from "../project/git.ts";
import { moveMain, notOnMain } from "../project/main-move.ts";
import { copyLayout, type OwnerRecord, readOwnerRecords } from "../project/published-copy.ts";

/** The branch the step moves: the agents' `main`, which the owner channel publishes. */
const MAIN = "main";
/** The command that runs the step again, the `next` of each of its failures. */
const AGAIN = "limen seat sweep";
/** The digits of a commit the step's lines show. */
const SHORT = 12;
/** What the coordinator does for an owner change that waits, which a failure names. */
const REMEDY =
	"the coordinator prepares the change again as one commit on the current main, on a branch limen/owner/<name>, for the owner's land-owner; once that commit is on main, this record needs nothing more";

/**
 * The owner step of the project at `root`: nothing while every land-owner record's commit is on `main`, its change is
 * there already, or a newer record's commit there replaces it; else HEAD must be `main` with no merge in progress
 * (OWNER_NOT_ON_MAIN), before the jobs lock and again under it; under the lock, a wait line in `out` while a job of the
 * project runs; else each record's commit brought into `main` in turn, or found there already as its change, with its
 * line in `out`. A record that waits is named in the step's
 * failure after the later records went on; any other failure, an environment's or a changed HEAD's (STATE_CHANGED),
 * ends the step at once, for the sweep to name with the project's other failures; the next sweep tries again.
 */
export async function ownerStep(root: string, out: CommandText): Promise<void> {
	const real = realpathSync(root);
	const records = readOwnerRecords(copyLayout(real).state);
	if (due(real, records).length === 0) {
		return;
	}
	refuseOffMain(real);
	await withLock(jobsLock(real), async () => {
		// The checkout may have left main while the step waited for the lock, and a move takes the branch HEAD names.
		refuseOffMain(real);
		// Another sweep may have brought every change in while this one waited for the lock.
		const waiting = due(real, records);
		if (waiting.length === 0) {
			return;
		}
		const running = await liveJobs(real);
		const [first] = running;
		if (first !== undefined) {
			const more = running.length > 1 ? ` and ${running.length - 1} more` : "";
			const changes = `${waiting.length === 1 ? "change" : "changes"} ${waiting.map(({ sha }) => short(sha)).join(", ")}`;
			out.line(`kept the owner ${changes} in ${real} for the next sweep: job ${first.id}${more} runs`);
			return;
		}
		const failures: LimenError[] = [];
		for (const record of waiting) {
			const brought = await bring(real, record);
			if (brought instanceof LimenError) {
				failures.push(brought);
			} else {
				out.line(brought);
			}
		}
		throwWaiting(failures);
	});
}

/**
 * The records of `records`, oldest first, whose commits the project at `root` still has to bring into `main`: not a
 * record whose commit `main` holds, nor one whose change `main` has already (`holdsChange`), nor one that a newer
 * record replaces, whose commit `main` holds and changes every path the older one's commit changes (`ownPaths`), since
 * the owner's newer decision on those files is on `main` then.
 */
function due(root: string, records: readonly OwnerRecord[]): readonly OwnerRecord[] {
	if (records.length === 0) {
		return [];
	}
	const tip = branchTip(root, MAIN);
	const present = records.filter(({ sha }) => holdsCommit(root, sha));
	const onMain = new Set(
		present.filter(({ sha }) => tip !== undefined && isAncestor(root, sha, tip)).map(({ sha }) => sha),
	);
	return records.filter((record) => {
		if (onMain.has(record.sha)) {
			return false;
		}
		const paths = ownPaths(root, record.sha);
		if (paths !== undefined && tip !== undefined && holdsChange(root, { sha: record.sha, paths, tip })) {
			return false;
		}
		const replaced = records.some((newer) => {
			if (newer.at <= record.at || !onMain.has(newer.sha)) {
				return false;
			}
			const changed = new Set(ownPaths(root, newer.sha) ?? []);
			return (paths ?? []).every((path) => changed.has(path));
		});
		return !replaced;
	});
}

/**
 * The paths the commit `sha` changes against its one parent in the checkout at `root`; undefined when the checkout
 * lacks it or it has no single parent, so any newer record on `main` replaces such a record, which never comes into
 * `main`.
 */
function ownPaths(root: string, sha: string): readonly string[] | undefined {
	if (!holdsCommit(root, sha)) {
		return undefined;
	}
	const parents = commitParents(root, sha);
	const [parent] = parents;
	return parent === undefined || parents.length !== 1 ? undefined : changedPaths(root, parent, sha);
}

/**
 * Whether `main`'s tip `tip` in the checkout at `root` has the change of the commit `sha` already: each of `paths`, the
 * paths `sha` changes against its one parent, is on the tip as `sha` has it. Exactly then the three-way merge of the
 * tip and `sha` is the tip's tree (a path `sha` changes and the tip does not takes `sha`'s side; one both change alike
 * takes either), so the merge would change nothing, and no rule covers a merge that changes nothing, which would hold
 * publication (R-135 Decision 12).
 */
function holdsChange(
	root: string,
	change: { readonly sha: string; readonly paths: readonly string[]; readonly tip: string },
): boolean {
	const differ = new Set(changedPaths(root, change.sha, change.tip));
	return change.paths.every((path) => !differ.has(path));
}

/**
 * The commit of `record` brought into `main` of the checkout at `root`: by fast-forward when its one parent is `main`'s
 * tip, else by a merge, and not at all when `main` has its change already, as after an earlier record of the same
 * change; the line that says so, or the failure of a record that waits (OWNER_COMMIT_MISSING, OWNER_OFF_MAIN,
 * OWNER_CONFLICT), which the caller names after the later records went on. A failure of the move itself throws.
 */
async function bring(root: string, record: OwnerRecord): Promise<string | LimenError> {
	const { sha } = record;
	if (!holdsCommit(root, sha)) {
		return waits("OWNER_COMMIT_MISSING", `the owner change ${short(sha)} waits: ${root} holds no commit ${sha}`);
	}
	const tip = headCommit(root);
	const parents = commitParents(root, sha);
	const [parent] = parents;
	if (parent === undefined || parents.length !== 1) {
		return offMain(root, sha, tip, `it has ${parents.length} parents, not one`);
	}
	if (holdsChange(root, { sha, paths: changedPaths(root, parent, sha), tip })) {
		return `main of ${root} has each file the owner change ${short(sha)} changes as it has it already, so nothing moves`;
	}
	if (!isAncestor(root, parent, tip)) {
		return offMain(root, sha, tip, `its parent ${short(parent)} is not on main`);
	}
	const target = parent === tip ? sha : await mergeOf(root, { sha, parent, tip });
	if (target instanceof LimenError) {
		return target;
	}
	await moveMain({
		root,
		from: tip,
		to: target,
		reflog: `limen land-owner: ${short(sha)}`,
		by: "land-owner",
		uncommitted: (files) => uncommitted(root, sha, files),
		headMoved: () =>
			new LimenError({
				class: "transient",
				code: STATE_CHANGED,
				message: `HEAD of ${root} moved from ${short(tip)} while the owner change ${short(sha)} moved main, so main stays; the next sweep tries again`,
				next: AGAIN,
			}),
		next: AGAIN,
	});
	const how = target === sha ? "by fast-forward" : `by its merge ${short(target)}`;
	return `brought the owner change ${short(sha)} into main of ${root} ${how}`;
}

/**
 * The merge of `main`'s tip `tip` and the commit `sha`, whose parent `parent` `main` holds: the three-way read-tree of
 * the parent, the tip and the commit in a temporary index of its own folder in the system's temporary folder, written
 * with `commit-tree` and no hook, so no hook can change its tree or drop its trailer (Decision 7), its message `Land
 * owner change <sha12>` with the one trailer `Limen-Command: land-owner <sha>`; OWNER_CONFLICT naming the files the
 * read-tree leaves unmerged, and nothing but Git objects is written.
 */
async function mergeOf(
	root: string,
	at: { readonly sha: string; readonly parent: string; readonly tip: string },
): Promise<string | LimenError> {
	const { sha, parent, tip } = at;
	const scratch = await mkdtemp(join(tmpdir(), "limen-owner-step-"));
	try {
		const index = join(scratch, "index");
		const unmerged = mergeTreesInto(root, index, { base: parent, ours: tip, theirs: sha });
		if (unmerged.length > 0) {
			return waits(
				"OWNER_CONFLICT",
				`the owner change ${short(sha)} waits: its merge onto main of ${root}, at ${short(tip)}, conflicts in ${unmerged.join(", ")}`,
			);
		}
		const message = `Land owner change ${short(sha)}\n\n${landOwnerTrailer(sha)}\n`;
		return commitMergeTree(root, indexTree(root, index), [tip, sha], message);
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
}

/** OWNER_OFF_MAIN: the commit `sha` would bring more than itself into `main` of `root`, at `tip`, since `which`. */
function offMain(root: string, sha: string, tip: string, which: string): LimenError {
	return waits(
		"OWNER_OFF_MAIN",
		`the owner change ${short(sha)} waits: ${which}, so it would bring more than itself into main of ${root}, at ${short(tip)}`,
	);
}

/** The failure of a record that waits, with `code` and `message`, the coordinator's remedy, and the sweep in `next`. */
function waits(code: string, message: string): LimenError {
	return environmentError(code, `${message}; ${REMEDY}`, AGAIN);
}

/**
 * The step's failure for the records that wait, `waiting`, after the later ones went on: none for none; the one for
 * one; for more, the first one's class and code with every message, one per line.
 */
function throwWaiting(waiting: readonly LimenError[]): void {
	const [first] = waiting;
	if (first === undefined) {
		return;
	}
	if (waiting.length === 1) {
		throw first;
	}
	throw new LimenError({
		class: first.class,
		code: first.code,
		message: waiting.map((each) => each.message).join("\n"),
		next: first.next,
		cause: new AggregateError(waiting),
	});
}

/**
 * OWNER_NOT_ON_MAIN: HEAD of the checkout at `root` is not `refs/heads/main`, or a merge is in progress there, and a
 * move of `main` moves the branch HEAD names, so the step fails before anything moves (R-134 Decision 7).
 */
function refuseOffMain(root: string): void {
	const off = notOnMain(root);
	if (off !== undefined) {
		throw environmentError(
			"OWNER_NOT_ON_MAIN",
			`the owner changes wait: ${off}, and the owner step moves main in this checkout; check out main and end the merge there`,
			AGAIN,
		);
	}
}

/**
 * OWNER_UNCOMMITTED: `files` of the checkout at `root`, on paths the move of the owner change `sha` changes, that the
 * worktree changes, that Git does not track, or that the index changes against `main`'s tip (undefined when git cannot
 * list them), which the move would take; the step fails before anything moves (T-22 (1)).
 */
function uncommitted(root: string, sha: string, files: readonly string[] | undefined): LimenError {
	const named = files === undefined ? "git could not list them" : files.join(", ");
	return environmentError(
		"OWNER_UNCOMMITTED",
		`the owner change ${short(sha)} waits: the checkout ${root} holds uncommitted work on paths the move changes: ${named}; commit nothing to main, move those files aside or restore them, and unstage a staged one (git restore --staged)`,
		AGAIN,
	);
}

const short = (sha: string) => sha.slice(0, SHORT);
