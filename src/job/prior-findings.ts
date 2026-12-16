// The prior findings of a repair and of a re-review (A-035, A-073, D-242 (3), R-183), in one module (T-25 (1)): the
// file Limen filed on `main` for the newest review with a verdict of the branch that a ticket's worker takes over or its
// reviewer reviews (src/job/filing.ts, R-070), which code names in the job's task as `main:<path>`, since the job's
// branch does not hold it and `git show` reads it there; no coordinator writes the path. That review is the ticket's
// newest reviewer record with a verdict whose candidate is on the branch, live or archived, found by the ticket's number
// as its rounds are (src/job/rounds.ts, src/job/carry-over.ts). A filing that is not `filed` refuses the spawn, with
// the command that files it in `next`, the seat sweep for a pending one and `limen file-review` for a `not filed` one
// (R-198), and so does a filed path that `main`'s HEAD no longer holds (A-073), so a task never names a file the job
// cannot read. A continuation of the ticket's writing job after a filed FAIL gets the same reference in a line before
// the coordinator's instruction (T-05 3a), so the instruction in the `next` of land's refusal of a FAIL and of a
// continue of a reviewer that gave its verdict names the review alone, and land's refusal names the filed review in its
// message in the same form (`filedOnMain`, R-185 Decision (4)).
import { resolve } from "node:path";
import { shownField } from "../boundary.ts";
import { MAIN_REF } from "../git-names.ts";
import { refused } from "../outcome.ts";
import { commitHasFile } from "../project/git.ts";
import { newestReview } from "./carry-over.ts";
import { repositoryOf } from "./job.ts";
import type { Filing, JobRecord } from "./record.ts";
import { ticketJobRecords } from "./rounds.ts";
import type { JobReader } from "./unlanded.ts";

/** The words that head the prior findings in a job's task and in a continuation's line (R-183 Decision (1)). */
export const PRIOR_FINDINGS = "Prior findings";
/** Why a review with a verdict holds no filing: only a review of a ticket's round is filed (src/job/filing.ts). */
const NO_FILING = "its record holds no filing, since Limen files only a review whose record holds a round";

/**
 * The branch whose prior findings a job of a ticket takes: the project's root, the ticket's number, the workspace
 * repository its records name, none for the project's own, and the branch.
 */
export type ReviewedBranch = {
	readonly root: string;
	readonly code: string;
	readonly repo: string | undefined;
	readonly branch: string;
};

/** What a spawn of prior findings is: a worker that takes over the branch, or a reviewer of it. */
export type FindingsKind = "repair" | "re-review";

/**
 * The reference to the file of the filed review `filing` on main, `main:<path>`, which `git show` reads; none for a
 * filing that is not filed.
 */
export function filedOnMain(filing: Filing | undefined): string | undefined {
	return filing?.outcome === "filed" ? `main:${filing.path}` : undefined;
}

/**
 * The prior findings of a spawn of `kind` on the branch of `at`, whose records `reader` reads: the reference to the
 * file Limen filed on main for the branch's newest review with a verdict (`filedOnMain`), which its task names; none
 * for a branch that no review with a verdict names, as a first worker's or a first review's. FINDINGS_NOT_FILED, with
 * the reason, for a filing still pending, whose `next` is the seat sweep that starts a lost runner again (R-070); for one
 * that is not filed, whose `next` is `limen file-review <id>`, which tries it again (R-198 Change 2, T-37); and for a
 * record that holds none, with a null `next`, since Limen has nothing to file; FINDINGS_NOT_ON_MAIN for a filed path
 * that `main`'s HEAD of the review's repository does not hold (A-073).
 */
export async function priorFindings(
	reader: JobReader,
	at: ReviewedBranch,
	kind: FindingsKind,
): Promise<string | undefined> {
	const review = await branchReview(reader, at);
	if (review === undefined) {
		return undefined;
	}
	const { filing } = review;
	const of = `the newest review of ${at.branch}, job ${review.id}, a ${review.review?.verdict ?? "verdict"},`;
	const named = `a ${kind}'s task names the filed review`;
	if (filing?.outcome === "pending") {
		const failed = filing.reason === null ? "" : `, after a try that failed: ${shownField(filing.reason)}`;
		throw refused(
			"FINDINGS_NOT_FILED",
			`${of} is not filed on main yet${failed}; ${named}, so the ${kind} starts once its runner files it and the review's wake names the file, and limen seat sweep starts a lost runner again`,
			"limen seat sweep",
		);
	}
	if (filing?.outcome !== "filed") {
		const reason = filing === undefined ? NO_FILING : shownField(filing.reason);
		throw refused(
			"FINDINGS_NOT_FILED",
			`${of} was not filed on main: ${reason}; ${named}, so no ${kind} of ${at.branch} starts: limen show ${review.id} --result prints the findings`,
			filing === undefined ? null : `limen file-review ${review.id}`,
		);
	}
	const repository = repositoryOf(at.root, review);
	// `main`'s HEAD holds the file of a filed review (src/job/filing.ts).
	if (!commitHasFile(repository, MAIN_REF, filing.path)) {
		throw refused(
			"FINDINGS_NOT_ON_MAIN",
			`${of} is filed as ${filing.path}, which main of ${repository} no longer holds, and ${named} as main:${filing.path}, which git show reads there; put the file back on main`,
			null,
		);
	}
	return filedOnMain(filing);
}

/**
 * The line that a continuation of the ticket's writing job on the branch of `at`, whose records `reader` reads, puts
 * before the coordinator's instruction, so the job goes on with the reviewer's findings as its brief (T-05 3a):
 * `Prior findings: main:<path>` after a filed FAIL; none after a PASS, which holds no blocking finding, with no review
 * with a verdict, and after a FAIL that is not filed, whose findings the coordinator's instruction names.
 */
export async function findingsLine(reader: JobReader, at: ReviewedBranch): Promise<string | undefined> {
	const review = await branchReview(reader, at);
	const findings = review?.review?.verdict === "FAIL" ? filedOnMain(review.filing) : undefined;
	return findings === undefined ? undefined : `${PRIOR_FINDINGS}: ${findings}`;
}

/**
 * The ticket's newest reviewer record with a verdict whose candidate is on the branch of `at` (D-242 (3)): a review's
 * record names its candidate's branch, in the repository its `repo` names, among the ticket's records, live and
 * archived (`ticketJobRecords`); undefined for none.
 */
async function branchReview(reader: JobReader, at: ReviewedBranch): Promise<JobRecord | undefined> {
	const repository = at.repo === undefined ? at.root : resolve(at.root, at.repo);
	const records = await ticketJobRecords(at.root, at.code, reader);
	const onBranch = records.filter(
		(record) => record.branch === at.branch && repositoryOf(at.root, record) === repository,
	);
	return newestReview(onBranch);
}
