// The carry-over of a review's `met` answers (T-06, R-177), in one module (T-25 (1)): the one function that decides, at
// a review's spawn, which scoped judgments its ticket's previous review answered for it, and what the review then
// asks, what its task names as carried, and what its end answers for them. The previous review is the ticket's newest
// reviewer record with a verdict, live or archived, found by the ticket's number as its rounds are (src/job/rounds.ts,
// Decision 3); a FAIL counts too, since its `met` answers are evidence about their scope whatever the verdict. A `met`
// carries over when the judgment declares a scope, its line is the one that review answered, and that review's
// candidate is an ancestor of the new one from which `git diff` touches no path of the scope; a carried `met` carries
// again by the same rule. A judgment with no scope, the fixed one on tests among them, is asked every time (Decision
// 2), and a rebased branch, whose earlier candidate is no ancestor, carries nothing (Risk 2). The spawn records what
// this decides, so the task, the verdict and `limen show` read one decision (Decision 4).
import { changedPaths, holdsCommit, isAncestor } from "../project/git.ts";
import { askedJudgments, type Criterion, criterionLine } from "../spec/acceptance.ts";
import type { RecordedCriteria } from "./criteria.ts";
import { type Carried, type JobRecord, startOrder } from "./record.ts";
import { ticketJobRecords, ticketNumberOf } from "./rounds.ts";
import type { JobReader } from "./unlanded.ts";
import type { Answer } from "./verdict.ts";

/** A judgment with the paths of its scope (T-06). */
type Scoped = { readonly criterion: Criterion; readonly paths: readonly string[] };

/**
 * The `met` answers that the review of the commit `candidate` in the repository `place.repository`, whose criteria are
 * `criteria`, carries over from its ticket's previous review in the project at `place.root`, whose records `reader`
 * reads (R-177 Change 3): one per scoped judgment whose line that review answered met, with that review's job and
 * candidate, when that candidate is an ancestor of `candidate` and no path changed between them lies in the judgment's
 * scope. None for criteria of no ticket or with no scoped judgment, and for a ticket with no previous review.
 */
export async function carriedJudgments(
	reader: JobReader,
	place: { readonly root: string; readonly repository: string },
	criteria: RecordedCriteria | undefined,
	candidate: string,
): Promise<Carried[]> {
	const number = criteria?.ticket === undefined ? undefined : ticketNumberOf(criteria.ticket);
	const scoped = (criteria?.criteria ?? []).flatMap(scopeOf);
	if (number === undefined || scoped.length === 0) {
		return [];
	}
	const previous = newestReview(await ticketJobRecords(place.root, number, reader));
	const from = previous?.candidate ?? null;
	if (previous === undefined || from === null || !descends(place.repository, from, candidate)) {
		return [];
	}
	const delta = changedPaths(place.repository, from, candidate);
	const met = metLines(previous);
	return scoped
		.filter(({ criterion, paths }) => met.get(criterion.id) === criterionLine(criterion) && !touches(delta, paths))
		.map(({ criterion }) => ({ id: criterion.id, job: previous.id, sha: from }));
}

/**
 * The judgments a review whose criteria are `criteria` asks (R-064 Decision 2), but those it carries over, `carried`:
 * what its task lists to answer and what its verdict holds the reviewer to (R-064 Decision 5), so the reviewer's own
 * line for a carried ID is an answer to an ID not asked (R-177 Decision 4).
 */
export function askedOf(
	criteria: readonly Criterion[] | undefined,
	carried: readonly Carried[] | undefined,
): Criterion[] {
	const kept = new Set((carried ?? []).map(({ id }) => id));
	return askedJudgments(criteria).filter(({ id }) => !kept.has(id));
}

/** The line a review's task gives the carried `met` `carried`, after the judgments it asks (R-177 Change 4). */
export function carriedLine(carried: Carried): string {
	return `${carried.id}: not asked: met, ${carriedEvidence(carried)}.`;
}

/** The answer a review's end records for the carried `met` `carried`, beside the reviewer's own (R-177 Change 4). */
export function carriedAnswer(carried: Carried): Answer {
	return { id: carried.id, answer: "met", evidence: carriedEvidence(carried) };
}

/** The evidence of the carried `met` `carried`: the job and the candidate of the review that answered it. */
function carriedEvidence({ job, sha }: Carried): string {
	return `carried from job ${job} at ${sha}; no path of its scope changed since`;
}

/** `criterion` with the paths of its scope when it is a Judgment that declares one (T-06); none otherwise. */
function scopeOf(criterion: Criterion): Scoped[] {
	return criterion.kind === "judgment" && criterion.paths !== undefined && criterion.paths.length > 0
		? [{ criterion, paths: criterion.paths }]
		: [];
}

/**
 * The newest of `records` that is a reviewer's with a verdict, PASS or FAIL (`startOrder`); undefined for none. The prior
 * findings of a repair and a re-review are its filing on a branch's records (src/job/prior-findings.ts, R-183).
 */
export function newestReview(records: readonly JobRecord[]): JobRecord | undefined {
	let newest: JobRecord | undefined;
	for (const record of records) {
		const reviewed = record.role === "reviewer" && (record.review?.verdict ?? null) !== null;
		if (reviewed && (newest === undefined || startOrder(record) > startOrder(newest))) {
			newest = record;
		}
	}
	return newest;
}

/**
 * Whether the repository `repository` holds the commit `from` and it is `to` or one of its ancestors: a commit that a
 * rewrite and a prune took away is none, so its review carries nothing rather than fail the spawn.
 */
function descends(repository: string, from: string, to: string): boolean {
	return holdsCommit(repository, from) && isAncestor(repository, from, to);
}

/** The line of each criterion of the review `review` that it answered met, by its ID; a carried `met` is one too. */
function metLines(review: JobRecord): ReadonlyMap<string, string> {
	const met = new Set((review.review?.answers ?? []).flatMap(({ id, answer }) => (answer === "met" ? [id] : [])));
	return new Map(
		(review.criteria ?? []).flatMap((one) => (met.has(one.id) ? [[one.id, criterionLine(one)] as const] : [])),
	);
}

/**
 * Whether one of the changed paths `delta` lies in the scope `paths`: a folder, which ends in `/`, holds each path
 * below it; any other path names itself and, as a folder of that name, each path below it, so a scope written without
 * its `/` lets no change below it pass.
 */
function touches(delta: readonly string[], paths: readonly string[]): boolean {
	return delta.some((path) =>
		paths.some((scope) => path === scope || path.startsWith(scope.endsWith("/") ? scope : `${scope}/`)),
	);
}
