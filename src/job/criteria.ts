// The criteria a job records (A-031 (2), R-063): those of its one ticket, which a worker's spawn names by its number
// (R-181) and any other's task names, read from the project's
// published copy of main, never from its checkout or the job's worktree, so the job's branch cannot change what the
// job is checked against, with the commit of that copy beside them (Decisions 4, 6 and 13); and what changed since a
// parent's, which a continuation names (Decision 7). A continuation finds its parent's ticket by its folder's name
// when a commit on main moved it between the open lanes; a reviewer's continuation reads none and keeps its parent's
// criteria, since it resumes the same review (R-177 Decision 1). Spawn and continue call this in their validate, so
// each refusal here comes before any write (T-38): a task that names more than one ticket, a ticket the copy lacks,
// and an `## Acceptance` the grammar refuses (src/spec/acceptance.ts), each line with its rule. A spawn also refuses a
// ticket whose last commit on main the copy does not hold yet, and runs the one check of a ticket on the copy's text
// (T-22 (2), R-065 Change 8 and Decision 8), without T-22's rules of the body, since a spawn changes no ticket (R-155
// Decision 5 (1)). A review's criteria come from the record of the job it reviews instead, with Limen's fixed
// judgments after them (R-064 Decisions 1–3), and a review of a ticket's job refuses until Limen's run of its criteria
// at the candidate passed, or skipped only the gate of a change of `spec/` alone, as land takes it (A-031 (7), (8),
// R-162, R-071). The ticket's title, which the job's label shows, and the sections its task carries come from the same
// text of the copy as the criteria, read once at the job's creation (T-24, R-067, T-07, R-182).
import { basename, dirname } from "node:path";
import { refused } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { changedPaths, headRef, holdsCommit, isAncestor, lastCommitOf } from "../project/git.ts";
import { ticketPointers } from "../project/planning.ts";
import { type CopiedTree, copiedText, copiedTree } from "../project/published-copy.ts";
import {
	acceptanceMessage,
	type Criterion,
	criterionLine,
	DOCS_JUDGMENT,
	TESTS_JUDGMENT,
	ticketAcceptance,
} from "../spec/acceptance.ts";
import { checkTicketText } from "../spec/ticket-check.ts";
import { TICKET_FOLDER_NAME } from "../spec/ticket-number.ts";
import { laneFolders, ticketTitle } from "../spec/tickets.ts";
import { failedRunNote, failedRunText } from "./criteria-output.ts";
import { isTerminal } from "./job.ts";
import { failedRunFix, repairCommand } from "./land-conditions.ts";
import { type JobRecord, newestRun } from "./record.ts";
import { countsAsPassed } from "./spec-only.ts";
import { type JobReader, newestOnBranch } from "./unlanded.ts";
import { criteriaLineWithReason } from "./wake-text.ts";

/** A job's ticket, its criteria and the commit of the copy they came from, as its record keeps them (Decision 13). */
export type TicketCriteria = {
	readonly ticket: string;
	readonly criteria: readonly Criterion[];
	readonly criteriaCommit: string;
};
/**
 * A ticket's criteria as a job's record keeps them, the ticket's title, which the job's label shows (T-24, R-067), and
 * that text itself, whose sections a spawn's task carries (T-07, R-182), all from one text of the published copy; the
 * title is no field of the record but of its label.
 */
export type CopiedTicket = { readonly criteria: TicketCriteria; readonly title: string; readonly text: string };
/** A ticket's title and its text as the published copy holds them now (`ticketInCopy`); no text when it holds none. */
export type TicketInCopy = { readonly title: string; readonly text: string | undefined };
/**
 * The criteria a job's creation records: a ticket's (`TicketCriteria`), or a review's, whose ticket and commit are the
 * reviewed job's and stand only when that job recorded criteria (R-064 Decision 1), with the `met` answers it carries
 * over from its ticket's previous review when it carries one (src/job/carry-over.ts, R-177).
 */
export type RecordedCriteria = Pick<JobRecord, "ticket" | "criteriaCommit" | "carried"> & {
	readonly criteria: readonly Criterion[];
};
/** The criteria a review records, and the id of the job it reviews, none for a branch no record names. */
export type ReviewCriteria = { readonly reviewed: string | null; readonly criteria: RecordedCriteria };
/** The folder of a repository whose change a review asks the fixed judgment on `docs/` of (A-031 (5)). */
const DOCS = "docs/";
/** The names of a ticket folder's review files, which hold no criterion (R-070 Change 8). */
const REVIEW_FILES = "review-*.md";

/**
 * The ticket that `task` names: its one `Ticket:` path under `spec/`, the pointers whose files the spawn finds at its
 * base commit, a path named twice counted once (Decision 4); undefined when it names none, so its job records no
 * criteria (Decision 5). A task that names more than one refuses with SEVERAL_TICKETS, naming them, since a record
 * holds the criteria of one ticket. Since R-181 a worker's and a reviewer's ticket comes from its number, exactly one
 * (A-073), so this reads only the task of a role that takes one, of a group's member and of an in-process caller.
 */
export function taskTicket(task: string): string | undefined {
	const paths = ticketPointers(task).map(({ path }) => path);
	const tickets = [...new Set(paths.filter((path) => path.startsWith("spec/")))];
	if (tickets.length > 1) {
		throw refused(
			"SEVERAL_TICKETS",
			`the task names ${tickets.length} tickets, ${tickets.join(", ")}, and a job's record holds the criteria of one; name one Ticket: in the task, and spawn a job of its own for each other ticket`,
		);
	}
	return tickets[0];
}

/**
 * The criteria a spawn records for `ticket` from the published copy of the project at `place.root`, with the commit of
 * the copy (A-031 (2), Decision 6). The last commit that changed the ticket's folder on the project's branch, the one
 * HEAD of the project's checkout names (main, which `ticket check` compares with), must be the copy's commit or one of
 * its ancestors, so a ticket committed again after the publication is not read stale (T-22 (2), R-065 Decision 7 (a)).
 * Not the spawn's base: a job's branch commits in its ticket folder, and those reach main only at land (R-065 Decision
 * 8). A commit that changed only the folder's review files (`review-*.md`), as Limen's filing of a review on main
 * (R-070 Change 8), counts as none, since no criterion comes from them, so the repair after a FAIL waits for no
 * publication. In a workspace with no Git that branch is the one of `place.repository`. A commit the copy lacks, and a
 * ticket the copy holds no file of, refuse with TICKET_NOT_PUBLISHED, whose `next` is `again`, the same command, since
 * the owner channel publishes main on its next run. Then the one check of a ticket
 * runs on the copy's text (R-065 Decision 7 (b)), T-22's rules of the body aside (R-155 Decision 5 (1)): a fault of
 * its fields refuses with TICKET_CHECK_FAILED, and an `## Acceptance` that is missing or untyped alone with
 * ACCEPTANCE_INVALID, naming each refused line with its rule (A-031 (1)); either fix is an edit, so neither names a
 * command. With no copy it ends NO_PUBLISHED_COPY (exit code 4), as the job's prompts do. The ticket's title comes from
 * the same text (`copiedTicket`).
 */
export function copiedCriteria(
	place: { readonly root: string; readonly repository: string; readonly workspace: string | undefined },
	ticket: string,
	again: string | null,
): CopiedTicket {
	const tree = copiedTree(place.root);
	const checkout = place.workspace === undefined ? place.root : place.repository;
	const last = lastCommitOf(checkout, "HEAD", dirname(ticket), REVIEW_FILES);
	const inCopy = last === undefined || (holdsCommit(checkout, tree.commit) && isAncestor(checkout, last, tree.commit));
	if (!inCopy) {
		const branch = headRef(checkout)?.replace(/^refs\/heads\//, "") ?? "HEAD";
		throw refused(
			"TICKET_NOT_PUBLISHED",
			`ticket ${ticket} changed in ${last?.slice(0, 12)} on ${branch}, which the published copy of main at ${tree.commit.slice(0, 12)} does not hold yet, and a job's criteria come from that copy; the owner channel publishes main on its next run, so run this command again once it has`,
			again,
		);
	}
	const text = copiedText(tree, ticket);
	// An active ticket committed before T-22's rules must still start its jobs, as no migration rewrites it (R-155).
	const findings = text === undefined ? undefined : checkTicketText(ticket, text, "unchanged");
	if (findings !== undefined && findings.errors.length > 0) {
		const code = TICKET_FOLDER_NAME.exec(basename(dirname(ticket)))?.[1];
		const commit = code === undefined ? "a ticket commit" : `limen ticket commit ${code}`;
		const head = `ticket ${ticket} in the published copy of main at ${tree.commit} fails the ticket check, so no job of it starts; fix the lines below with ${commit}, then run this command again once the owner channel has published the fix:`;
		throw refused("TICKET_CHECK_FAILED", [head, ...findings.errors, ...findings.acceptance].join("\n"));
	}
	return copiedTicket(tree, ticket, text, again);
}

/**
 * The criteria of a review of `branch` at the commit `candidate` in the project at `root` (R-064 Decisions 1–3): the
 * ticket, criteria and commit of the job it reviews, the newest record that is not a review whose own branch it is in
 * the repository `repo` names (`newestOnBranch`), read through `reader`, then Limen's fixed judgment on tests, and the
 * one on `docs/` when the paths changed between that job's base and the candidate in `repository` hold one there. So a
 * review answers what the worker was held to when the review started; a branch no record names, as a GitHub review's,
 * or a job that recorded none gets the fixed judgments alone, and with no base to compare, the one on tests alone.
 * First the review of a ticket's job refuses unless Limen's run at the candidate passed (`requirePassedRun`), whose
 * CRITERIA_PENDING names `again`, the same spawn, in its `next`; so does a reviewer spawned without `--review`, whose
 * candidate is the branch's tip, since A-031 (7) lets no review of a ticket's job start sooner (R-162 Decision 8 (3)).
 */
export async function reviewCriteria(
	reader: JobReader,
	place: { readonly root: string; readonly repo: string | undefined; readonly repository: string },
	branch: string | undefined,
	candidate: string,
	again: string | null,
): Promise<ReviewCriteria> {
	const reviewed = branch === undefined ? undefined : await newestOnBranch(place.root, place.repo, branch, reader);
	if (reviewed !== undefined) {
		requirePassedRun(reviewed, candidate, again);
	}
	const record = reviewed?.record;
	const base = record?.base;
	const docs = base ? changedPaths(place.repository, base, candidate).some((path) => path.startsWith(DOCS)) : false;
	const fixed = docs ? [TESTS_JUDGMENT, DOCS_JUDGMENT] : [TESTS_JUDGMENT];
	const copied = record?.criteria === undefined ? {} : copiedFields(record);
	return {
		reviewed: reviewed?.id ?? null,
		criteria: { ...copied, criteria: [...(record?.criteria ?? []), ...fixed] },
	};
}

/** The job a review of its branch reviews, as `newestOnBranch` finds it: its id, its folder and its record. */
type Reviewed = { readonly id: string; readonly jobDir: string; readonly record: JobRecord };
/** Why a review waits for Limen's run, which each refusal of `requirePassedRun` says after its own part. */
const ONLY_PASSED = "a review starts only once the run at its candidate passed";

/**
 * Refuses a review of the job `reviewed` at the commit `candidate` unless its record holds no ticket, so no run of its
 * criteria is due (R-063 Decision 5, R-159 Decision 2), or its run at exactly the candidate counts as passed, as A-031
 * (7) ties a run to its tip (R-162 Decisions 1–3): it passed, or skipped only the gate of a change of `spec/` alone, as
 * land takes it, so the review of the tip a land's refusal names can start (`countsAsPassed`, R-071 review round 1
 * (2)). CRITERIA_FAILED for a run that failed, which gives the run's line as `limen show` prints it, names each failed
 * ID with its command, its end and the tail the record holds, a cut one marked (A-031 (8)), and has the job's branch
 * changed in its `next`, with an instruction code builds from those IDs (`failedRunText`, T-37): the job's
 * continuation, or for a job no engine runs, a group's land job, the worker spawn that takes over its branch with the
 * instruction as its note within the note's word limit, in the words land's RUN_NOT_PASSED says it (`repairCommand`,
 * `failedRunFix`, `failedRunNote`; R-205 Decisions 6 and 8, R-206 Change 8); CRITERIA_PENDING for a run that has not
 * ended, whose `next` is `again`; CRITERIA_NOT_RUN for a run that is not run, with its reason, and for none at the
 * candidate (`noRunText`), whose `next` shows the job. Whether a failed run counts as a round is R-069's.
 */
function requirePassedRun(reviewed: Reviewed, candidate: string, again: string | null): void {
	const { id, jobDir, record } = reviewed;
	const run = record.criteriaRuns?.find((one) => one.tip === candidate);
	if (record.ticket === undefined || (run !== undefined && countsAsPassed(run))) {
		return;
	}
	const at = `Limen's run of the criteria of job ${id} at the candidate ${candidate.slice(0, 12)}`;
	const show = limenCommand("show", { positionals: [id] });
	if (run?.outcome === "failed") {
		const { lines, instruction } = failedRunText(jobDir, run, record.criteria);
		const fix = failedRunFix(id, record, record.branch ?? "");
		throw refused(
			"CRITERIA_FAILED",
			[`${at} failed, and ${ONLY_PASSED}; ${fix}:`, criteriaLineWithReason(run), ...lines].join("\n"),
			repairCommand(id, record, instruction, failedRunNote(run, record.criteria, show)),
		);
	}
	if (run?.outcome === "pending") {
		const wait = "the job's wake comes once it ends, so run this command again then";
		throw refused("CRITERIA_PENDING", `${at} has not ended, and ${ONLY_PASSED}; ${wait}`, again);
	}
	const rerun = isTerminal(record.state)
		? `; limen continue ${id} "instruction" ends the job done at its tip, which Limen then runs`
		: "";
	if (run === undefined) {
		throw refused("CRITERIA_NOT_RUN", `${noRunText(reviewed, candidate)}${rerun}`, show);
	}
	throw refused(
		"CRITERIA_NOT_RUN",
		[`${at} is not run, and ${ONLY_PASSED}${rerun}:`, criteriaLineWithReason(run)].join("\n"),
		show,
	);
}

/**
 * Why the job of `reviewed`, whose record holds a ticket, holds no criteria run at the commit `candidate`: Limen runs a
 * ticket's criteria only at the tip of a job whose writing role ended `done` (R-159 Decision 2), so a job that has not
 * ended, one that ended otherwise, one whose branch moved past its run, and one that ended before R-159 hold none there
 * (R-162 Decision 3, Risk 1).
 */
function noRunText(reviewed: Reviewed, candidate: string): string {
	const { id, record } = reviewed;
	const newest = newestRun(record);
	let why = "it ended done with no run, as a job did that ended before Limen ran a ticket's criteria";
	if (!isTerminal(record.state)) {
		why = `it is ${record.state}, and Limen runs a ticket's criteria once its job ends done`;
	} else if (record.state !== "done") {
		why = `it ended ${record.state}, and Limen runs a ticket's criteria only when its job ends done`;
	} else if (newest !== undefined) {
		why = `its run is at ${newest.tip.slice(0, 12)}, and its branch moved after it ended`;
	}
	return `job ${id} holds no run of its criteria at the candidate ${candidate.slice(0, 12)}, since ${why}, and ${ONLY_PASSED}`;
}

/**
 * The criteria `record` holds, with their ticket, commit and carried judgments when it holds them, as a job's creation
 * wrote them: what a reviewer's continuation records, since it resumes its parent's review against its parent's
 * criteria, fixed judgments included, and reads no ticket (R-177 Decision 1); none for a record that holds no criteria.
 */
export function recordedCriteria(record: JobRecord): RecordedCriteria | undefined {
	if (record.criteria === undefined) {
		return undefined;
	}
	const carried = record.carried === undefined ? {} : { carried: record.carried };
	return { ...copiedFields(record), ...carried, criteria: record.criteria };
}

/** The ticket and commit of the criteria `record` holds, each when it holds one. */
function copiedFields(record: JobRecord): Pick<JobRecord, "ticket" | "criteriaCommit"> {
	return {
		...(record.ticket === undefined ? {} : { ticket: record.ticket }),
		...(record.criteriaCommit === undefined ? {} : { criteriaCommit: record.criteriaCommit }),
	};
}

/**
 * The criteria of the ticket that a continued parent's record names (Decision 7): the parent's ticket, not its path, so
 * when the copy no longer holds `ticket`, the ticket folder of the same `FNNN-slug` name in the copy's `planned/` or
 * `active/` lane, where a commit on main moved it since the spawn, and the path found there is the one the continuation
 * records (review round 1, F2). A ticket found in neither place refuses as at a spawn (`copiedCriteria`). The title
 * comes from the same text, which the continuation's label shows (T-24, R-067).
 */
export function continuedCriteria(root: string, ticket: string, again: string | null): CopiedTicket {
	const tree = copiedTree(root);
	const text = copiedText(tree, ticket);
	const moved = text === undefined ? movedTicket(tree, ticket) : undefined;
	return moved === undefined
		? copiedTicket(tree, ticket, text, again)
		: copiedTicket(tree, moved, copiedText(tree, moved), again);
}

/**
 * The title of `ticket` as the published copy of the project at `root` holds it now, which a review's label shows
 * (T-24, R-067): a review's criteria come from the record of the job it reviews, so its title is read here, from the
 * ticket's path or, once a commit on main moved it, from its folder in the copy's open lanes, as a continuation finds
 * it; the words of its folder's slug when the copy holds it in neither place, as for a ticket that landed since.
 */
export function copiedTitle(root: string, ticket: string): string {
	return ticketInCopy(root, ticket).title;
}

/**
 * The title of `ticket` as `copiedTitle` reads it, with the text it comes from: a review's task carries that text's
 * sections, since a review's criteria come from a record (T-07, R-182 Decision (1)); no text when the copy holds the
 * ticket in neither place.
 */
export function ticketInCopy(root: string, ticket: string): TicketInCopy {
	const tree = copiedTree(root);
	const text = copiedText(tree, ticket);
	const moved = text === undefined ? movedTicket(tree, ticket) : undefined;
	const found = text ?? (moved === undefined ? undefined : copiedText(tree, moved));
	return { title: titleOf(ticket, found), text: found };
}

/** The criteria of `ticket`, whose text in the copy's tree `tree` is `text`, with its title and that text. */
function copiedTicket(tree: CopiedTree, ticket: string, text: string | undefined, again: string | null): CopiedTicket {
	const criteria = treeCriteria(tree, ticket, text, again);
	return { criteria, title: titleOf(ticket, text), text: text ?? "" };
}

/** The title of the ticket at `path` whose text is `text` (`ticketTitle`): the words of its folder's slug for none. */
function titleOf(path: string, text: string | undefined): string {
	const folder = basename(dirname(path));
	return ticketTitle(text ?? "", TICKET_FOLDER_NAME.exec(folder)?.[2] ?? folder);
}

/** The path of the ticket folder named as `ticket`'s in the `planned/` or `active/` lane of the copy's tree `tree`. */
function movedTicket(tree: CopiedTree, ticket: string): string | undefined {
	const name = basename(dirname(ticket));
	const open = laneFolders(tree.folder).filter((folder) => folder.lane === "planned" || folder.lane === "active");
	const found = open.find((folder) => basename(folder.path) === name);
	return found === undefined ? undefined : `${found.path}/ticket.md`;
}

/**
 * The criteria of `ticket`, whose text in the copy's tree `tree` is `text`, with the tree's commit:
 * TICKET_NOT_PUBLISHED for no text, ACCEPTANCE_INVALID for a section the grammar refuses (`copiedCriteria`).
 */
function treeCriteria(
	tree: CopiedTree,
	ticket: string,
	text: string | undefined,
	again: string | null,
): TicketCriteria {
	const { commit } = tree;
	if (text === undefined) {
		throw refused(
			"TICKET_NOT_PUBLISHED",
			`ticket ${ticket} is not in the published copy of main at ${commit}, which a job's criteria come from; the owner channel publishes main on its next run, so run this command again once it has`,
			again,
		);
	}
	const read = ticketAcceptance(text);
	if (!read.valid) {
		const lines = read.problems.map((problem) => `error ${ticket}:${problem.line}: ${acceptanceMessage(problem)}`);
		const head = `ticket ${ticket} in the published copy of main at ${commit} has no valid ## Acceptance, so a job of it cannot record its criteria; fix the lines below on main, then run this command again once the owner channel has published the fix:`;
		throw refused("ACCEPTANCE_INVALID", [head, ...lines].join("\n"));
	}
	return { ticket, criteria: read.criteria, criteriaCommit: commit };
}

/**
 * The line a continuation prints when the criteria it read, `read`, differ from those of its parent `parent` (Decision
 * 7): the IDs added, removed and changed, each part only when it holds one; undefined when none differs, or with no
 * criteria read. A criterion has changed when its line in the grammar has (`criterionLine`).
 */
export function criteriaChange(parent: JobRecord, read: TicketCriteria | undefined): string | undefined {
	if (read === undefined) {
		return undefined;
	}
	const before = new Map((parent.criteria ?? []).map((criterion) => [criterion.id, criterionLine(criterion)]));
	const after = new Map(read.criteria.map((criterion) => [criterion.id, criterionLine(criterion)]));
	const parts: string[] = [];
	const added = [...after.keys()].filter((id) => !before.has(id));
	const removed = [...before.keys()].filter((id) => !after.has(id));
	const changed = [...after].filter(([id, line]) => before.has(id) && before.get(id) !== line).map(([id]) => id);
	for (const [word, ids] of [
		["added", added],
		["removed", removed],
		["changed", changed],
	] as const) {
		if (ids.length > 0) {
			parts.push(`${word} ${ids.join(", ")}`);
		}
	}
	return parts.length === 0
		? undefined
		: `criteria of ${read.ticket} changed since job ${parent.id}: ${parts.join("; ")}`;
}
