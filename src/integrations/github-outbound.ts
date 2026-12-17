// What the App posts on a claim's thread about the claim's job and the coordinator's no-job answer (A-026): Limen's own
// fields always; the job's result only in a repository GitHub says is private, and only when the secret scan
// (src/integrations/secret-scan.ts) finds no credential in it; the coordinator's answer in any repository, after the
// same scan (R-058 Decisions 2 and 7). A hit posts the Limen fields and "content withheld". One module for that
// guarantee (T-25 (1)): the poller (src/integrations/github-poller.ts) posts these bodies and builds none of them. Its
// refusal reply and its pending notice carry only its own text and GitHub's logins, so they stay its own (Decision 7).
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { type GithubClaim, githubBranch, githubSubject } from "./github-review.ts";
import { secretIn } from "./secret-scan.ts";

/** The words a comment carries in place of a text the scan keeps back. */
const WITHHELD = "content withheld";
/** The most characters of a job's result, or of its log's last lines, a terminal comment carries (T-10). */
const FRAGMENT = limitValue("github-fragment-characters");
/** The last lines of the log a terminal comment carries for a job that wrote no result (T-10). */
const LOG_LINES = limitValue("github-log-lines");

/** A repository's visibility for one pass: private only when GitHub said so; `unread` names a read that failed. */
export type Visibility = { readonly private: boolean; readonly unread?: string };

/** GitHub's answer for the repository as a pass reads it, through the poller's validator (T-27 (2)): whether it is private. */
export type RepositoryAnswer = { readonly private: boolean };

/**
 * The visibility of the repository whose answer `read` gives, read once per pass: private only when GitHub says so. A
 * failure of the read, Limen's typed error of the network, a credential, a status or an answer whose `private` is no
 * boolean (BAD_DATA), counts as public (A-026), with its reason in `unread`, which the poll reports, so it never passes
 * unseen (T-01); any other failure is a defect of the code and goes on (T-02).
 */
export async function readVisibility(read: () => Promise<RepositoryAnswer>): Promise<Visibility> {
	try {
		return { private: (await read()).private };
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		return { private: false, unread: error.message };
	}
}

/** The claim's job as the poller found it: its id, state and branch, whether it is the pinned review, its folder. */
type ClaimJob = {
	readonly id: string;
	readonly state: string;
	readonly branch: string;
	readonly review: boolean;
	readonly archived?: string;
};

/**
 * Where a person inspects the claim's job on its seat: `limen show`, or for a job in the job archive, which `limen
 * show` refuses, its folder there, so no reply names a command that refuses (T-37; R-031, review round 2, G1).
 */
function inspection(job: ClaimJob): string {
	return job.archived === undefined ? `\`limen show ${job.id}\`` : `its folder in the job archive, \`${job.archived}\``;
}

/**
 * The start comment: the kind of job, the claim's pinned head and base for a review, the job's id and where to inspect
 * it. The branch comes from the job's record, which a job of the coordinator's account can write, so the comment names
 * it only when it is the branch every job of the claim is spawned with, `githubBranch(claim)`, which Limen builds from
 * the poller's claim (A-026; R-058 Decision 10 (a)); a record with any other branch gets none.
 */
export function startComment(claim: GithubClaim, job: ClaimJob): string {
	const pinned = job.review
		? ` at pinned head \`${claim.head}\` against base \`${claim.base}\``
		: " from the registered repository";
	const branch = job.branch === githubBranch(claim) ? `; branch: \`${job.branch}\`` : "";
	return `Limen started a ${job.review ? "review" : "task"} for ${githubSubject(claim)}${pinned}. Job: \`${job.id}\`${branch}. On its owning seat: ${inspection(job)}. This is not an approval.`;
}

/** The text a terminal comment's fragment is cut from: the job's result, else its log's last lines, whole. */
function evidenceOf(result: string, log: string): string {
	return result.trim() || log.trim().split("\n").slice(-LOG_LINES).join("\n");
}

/**
 * The terminal comment: the job's id, the head it reviewed when its record pins one (a review's candidate is the
 * claim's head, `matchedGithubJob`), its state, the link of the request on GitHub and where to inspect the job. In a
 * private repository it also carries the fragment of the job's result, or of its log's last lines, as before R-058,
 * unless the scan finds a credential's form in the text the fragment is cut from, which a cut could leave half in it;
 * then it says "content withheld". A repository that is public, or whose visibility is unknown, gets no word the job
 * wrote (A-026).
 */
export function terminalComment(
	claim: GithubClaim,
	job: ClaimJob,
	output: { readonly result: string; readonly log: string },
	visibility: Visibility,
): string {
	const head = job.review ? ` at pinned head \`${claim.head}\`` : "";
	const fields = `Limen ${job.review ? "review" : "task"} job \`${job.id}\`${head} ended with state **${job.state}**. This is job termination, not review approval or a merge.\nRequest: ${claim.url}`;
	const inspect = `Inspect on the owning seat: ${inspection(job)}.`;
	if (!visibility.private) {
		return `${fields}\n\n${inspect}`;
	}
	const evidence = evidenceOf(output.result, output.log);
	if (secretIn(evidence) !== undefined) {
		return `${fields}\n\nRecorded evidence/result: ${WITHHELD}.\n\n${inspect}`;
	}
	const fragment = evidence.slice(0, FRAGMENT) || "No result or check evidence recorded.";
	return `${fields}\n\nRecorded evidence/result:\n\n\`\`\`text\n${fragment.replaceAll("```", "''' ")}\n\`\`\`\n\n${inspect}`;
}

/**
 * The reply with the coordinator's no-job answer, in any repository, since it is the coordinator's own reply to the
 * request and not a job's output (R-058 Decision 7): whose words it carries and that it approves nothing; an answer in
 * which the scan finds a credential's form is "content withheld" (Decision 2).
 */
export function answerComment(claim: GithubClaim, answer: string): string {
	const shown = secretIn(answer) === undefined ? answer : WITHHELD;
	return `A seat-recorded answer for ${githubSubject(claim)} without starting a job (shared worker/coordinator account; answer text is not independently authenticated):\n\n${shown}\n\nNo review approval or merge occurred.`;
}
