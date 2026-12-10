// A review's filing (A-035, D-236, R-070): Limen itself files the verdict of a reviewer that ends `done` with PASS or
// FAIL on a round of a ticket, as `review-<round>.md` directly in the ticket's folder on `main`, so the reply no longer
// lives only in the job's result and no coordinator files it by hand. The file is the record's header (the job, the
// candidate, the verdict and each answer) and the reply as the verdict was read from it, so nothing in it is a model's
// choice but the reply itself. The terminal transition writes the filing `pending` with its runner's scope
// (`dueFiling`, src/job/finalize.ts); the end then starts the runner, `limen file-review <id>`, in that scope with the
// environment of a job's end, as a criteria run's (src/job/criteria-runs.ts, R-070 Decision 2), since the finisher may
// be the wrapper, the reaper or `limen stop`, and a project's hook must run in one environment. The runner, under the
// lock of the ticket lanes, finds the ticket's folder by its number at HEAD in any lane and adds the file in one commit
// on `main` through the one builder of such commits (`commitOnHead`, src/spec/lanes.ts), whose trailer `Limen-Command:
// file-review FNNN` the coverage rule covers (src/project/coverage-rule.ts). A second review of one round files as
// `review-<round>-<token>.md`, so no verdict is lost (Decision 1). A try that fails writes its reason on the filing
// and to the job's log and moves nothing it cannot finish (T-38 (3)); a try after one that committed and recorded
// nothing finds the file by the job its header names. The seat sweep starts a lost runner once more, then records the
// filing `not filed` (`recoverFiling`) and never starts it again, since its two starts are its limit (R-198 Decision
// 2); only `limen file-review`, which the refusal of a repair's or a re-review's spawn names in its `next`
// (src/job/prior-findings.ts), tries a `not filed` filing again, and a failed try keeps it `not filed`, so the sweep
// never takes it back (R-198 Decision 1). The completion wake waits for the filing and names the file
// (src/job/wake-delivery.ts, src/job/wake-text.ts). A reviewer's record holds no `landed` or `abandoned` marker, so no
// retire moves it before its filing ends (D-236).
import { lstatSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { endedJobEnvironment } from "../config.ts";
import { cleanedUp, runOperation, stepFailure } from "../operation.ts";
import { type CommandText, environmentError, failureOf, LimenError } from "../outcome.ts";
import { commandTrailer, isReviewFileName } from "../project/coverage-rule.ts";
import { blobText, headCommit, lastCommitOf, storeBlob, treeFiles } from "../project/git.ts";
import { notOnMain } from "../project/main-move.ts";
import { runScope, startLimen } from "../runtime/launcher.ts";
import { commitBehind, commitOnHead, headFolders } from "../spec/lanes.ts";
import { projectOf, RUNNER_STARTS, runnerLost } from "./criteria-runs.ts";
import { tokenOf } from "./id.ts";
import { isTerminal, repositoryOf } from "./job.ts";
import { appendLimenLog, type Filing, type JobRecord, readRecord, writeFiling } from "./record.ts";
import { type JobReference, resolveJob } from "./reference.ts";
import { verdictSource } from "./result.ts";
import { ticketNumberOf } from "./rounds.ts";

/** The lock every command that commits ticket folders on `main` takes, the close and the ticket commands among them. */
const TICKET_LANES = "ticket-lanes";
/** The first digits of a commit that the runner's lines show. */
const SHORT = 12;

/** What the runner's validate found: the reviewer's id, its folder and its project's root. */
type FilingPlan = { readonly id: string; readonly jobDir: string; readonly root: string };
/** What a try did: nothing for a filing that is filed or none, or the file it found committed or committed itself. */
type Tried = { readonly kind: "nothing"; readonly filing: Filing | undefined } | Placed;
/** A review file on `main`: one a try found committed, or one it committed itself, with the commit that added it. */
type Placed =
	| { readonly kind: "found"; readonly path: string; readonly commit: string }
	| { readonly kind: "committed"; readonly path: string; readonly commit: string };
/** What a filing to try files: its ticket's number, its round, its verdict and the answers of its record's review. */
type Filed = {
	readonly code: string;
	readonly round: number;
	readonly verdict: "PASS" | "FAIL";
	readonly answers: NonNullable<JobRecord["review"]>["answers"];
};

/**
 * The filing that the terminal transition of a job whose record, as that transition writes it, is `ended` writes with
 * its terminal state: `pending`, with its runner's scope chosen now, so the seat sweep finds a lost runner, for a `done`
 * reviewer whose review holds PASS or FAIL and whose record holds a ticket and a round; none for any other end. A
 * record from before R-069 holds no round, and its coordinator filed its review by hand, so it is never filed again.
 */
export function dueFiling(ended: JobRecord): Filing | undefined {
	const { review } = ended;
	const verdict = review?.verdict ?? null;
	if (ended.state !== "done" || ended.role !== "reviewer" || verdict === null) {
		return undefined;
	}
	if (ended.ticket === undefined || ended.round === undefined) {
		return undefined;
	}
	return { outcome: "pending", reason: null, runner: { unit: runScope(), starts: 1, at: new Date().toISOString() } };
}

/**
 * Starts the runner of the pending filing of the terminal record `ended` of `jobDir` in the scope the filing names,
 * outside the job's scope (Decision 2); resolves once it runs there. Its caller writes a failure to the job's log, and
 * the seat sweep starts the runner again.
 */
export async function startPendingFiling(jobDir: string, ended: JobRecord): Promise<void> {
	const { filing } = ended;
	if (ended.state !== "done" || filing?.outcome !== "pending") {
		return;
	}
	await startLimen(["file-review", ended.id], {
		cwd: projectOf(jobDir),
		env: endedJobEnvironment(),
		unit: filing.runner.unit,
	});
}

/**
 * `limen file-review <job>`: files the review of the job `reference` names, whose filing is pending or not filed, under
 * the lock of the ticket lanes (`tryFiling`), and says what it did; prints that there is nothing to file for a filing
 * that is filed, as a run again after its runner filed it finds, and for a record that holds none (exit 0). A failure of
 * a try is a step's (T-38 (3)): its reason goes on the filing and to the job's log first.
 */
export async function fileReview(
	cwd: string,
	reference: JobReference,
	out: CommandText,
	again: string | null,
): Promise<void> {
	const { id, tried } = await runOperation<FilingPlan, { readonly id: string; readonly tried: Tried }>({
		again,
		validate: async () => {
			const { id, jobDir } = await resolveJob(cwd, reference, "read");
			return { id, jobDir, root: projectOf(jobDir) };
		},
		lock: (plan) => ({ file: join(plan.root, ".limen", TICKET_LANES) }),
		apply: async (plan) => ({ id: plan.id, tried: await tryFiling(plan, again) }),
	});
	out.line(triedLine(tried, id));
}

/** The line that says what a try did. */
function triedLine(tried: Tried, id: string): string {
	if (tried.kind === "found") {
		return `filed ${tried.path} of job ${id}, which ${tried.commit.slice(0, SHORT)} committed already`;
	}
	if (tried.kind === "committed") {
		return `filed ${tried.path} of job ${id} in ${tried.commit.slice(0, SHORT)}`;
	}
	const { filing } = tried;
	if (filing?.outcome === "filed") {
		return `nothing to file: job ${id} filed ${filing.path} in ${filing.commit.slice(0, SHORT)}`;
	}
	return `nothing to file: job ${id} holds no filing`;
}

/**
 * One try of the filing of `plan` under the lock: nothing for a record whose filing is filed or none; else, for one
 * that is pending or not filed, the file filed on `main` (`fileOnMain`) and its filing recorded `filed`, with the
 * runner it had (R-198 Change 1). A try that fails writes its reason, Limen's message with its code, on the filing and
 * to the job's log, and fails as a step (`cleanedUp`).
 */
async function tryFiling(plan: FilingPlan, again: string | null): Promise<Tried> {
	const record = await readRecord(plan.jobDir);
	const filing = record?.filing;
	if (record === undefined || filing === undefined || filing.outcome === "filed") {
		return { kind: "nothing", filing };
	}
	try {
		const tried = await fileOnMain(plan, record, again);
		const endedAt = new Date().toISOString();
		const { path, commit } = tried;
		await writeFiling(plan.jobDir, (current) =>
			current.outcome === "filed" ? undefined : { outcome: "filed", path, commit, runner: current.runner, endedAt },
		);
		return tried;
	} catch (error) {
		throw await cleanedUp(error, () => recordReason(plan.jobDir, error));
	}
}

/**
 * Writes why a try failed, `<message> (<code>)`, to the job's log and on its filing, which keeps its outcome: a `not
 * filed` one stays so, since `pending` would hand it back to the seat sweep, whose starts already ended it (R-198
 * Decision 1).
 */
async function recordReason(jobDir: string, error: unknown): Promise<void> {
	const failure = failureOf(stepFailure(error));
	const reason = `${failure.message} (${failure.code})`;
	await appendLimenLog(jobDir, `the review was not filed: ${reason}`);
	await writeFiling(jobDir, (current) => (current.outcome === "filed" ? undefined : { ...current, reason }));
}

/**
 * The review of the job of `plan`, whose filing is pending or not filed, on `main` of its checkout (`repositoryOf`), the
 * one in which the spawn of a ticket's job reads the ticket's last commit (`copiedCriteria`, src/job/criteria.ts): a
 * checkout whose HEAD is not `main` moves nothing (`notOnMain`); its ticket's folder at HEAD; then the file of that
 * folder whose header names the job, with the last commit that changed it, or else the file committed now through
 * `commitOnHead`, `review-<round>.md`, or `review-<round>-<token>.md` when HEAD or the working tree holds that path.
 */
async function fileOnMain(plan: FilingPlan, record: JobRecord, again: string | null): Promise<Placed> {
	const filed = filedParts(record);
	const repository = repositoryOf(plan.root, record);
	const off = notOnMain(repository);
	if (off !== undefined) {
		throw environmentError(
			"FILING_NOT_ON_MAIN",
			`the review of job ${record.id} waits: ${off}, and its filing commits on main in this checkout; check out main and end the merge there`,
			again,
		);
	}
	const head = headCommit(repository);
	const folder = ticketFolder(repository, head, filed.code, record.id, again);
	const found = fileOfJob(repository, head, folder, record.id);
	if (found !== undefined) {
		return { kind: "found", path: found, commit: lastChange(repository, head, found) };
	}
	const reply = verdictSource(plan.jobDir);
	if (typeof reply !== "string") {
		throw environmentError("FILING_NO_REPLY", `the review of job ${record.id} has no reply to file: ${reply.missing}`);
	}
	const path = freePath(repository, head, folder, filed.round, record.id, again);
	const step = await commitOnHead({
		root: repository,
		head,
		entries: async () => [{ mode: "100644", oid: storeBlob(repository, reviewText(record, filed, reply)), path }],
		message: `Review ${filed.code}: ${filed.verdict} by ${record.id}\n\n${commandTrailer("file-review", filed.code)}\n`,
		what: `the review ${path} of job ${record.id}`,
		whole: "the filing",
		again,
		by: "file-review",
		// It adds a review file alone and moves no ticket's folder, and a job's end never reaches the Picture seam (R-167).
		mapSources: null,
		behind: (made, error) =>
			commitBehind(
				repository,
				{ commit: `the filing commit ${made.short} of job ${record.id}`, whole: "the filing" },
				made,
				error,
				null,
			),
	});
	return { kind: "committed", path, commit: step.commit };
}

/**
 * What the filing of `record` to try files: its ticket's number, its round and its review's verdict and answers, as
 * `dueFiling` found them; an internal error for a record that lacks one, which no end writes.
 */
function filedParts(record: JobRecord): Filed {
	const code = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	const { review, round } = record;
	if (code === undefined || round === undefined || review === undefined || review.verdict === null) {
		throw new LimenError({
			class: "internal",
			code: "FILING_WITHOUT_REVIEW",
			message: `job ${record.id} holds a filing to try but no ticket number, round or verdict to file`,
			next: null,
		});
	}
	return { code, round, verdict: review.verdict, answers: review.answers };
}

/** The one folder of the ticket `code` at `head` of `repository`, in any lane; a failure for none or several. */
function ticketFolder(repository: string, head: string, code: string, id: string, again: string | null): string {
	const folders = headFolders(repository, head, code);
	const [folder, ...others] = folders;
	if (folder === undefined) {
		throw environmentError(
			"FILING_NO_TICKET",
			`HEAD of ${repository} holds no folder of ticket ${code} in spec/features/planned/, active/, done/<month>/ or dropped/<month>/, so the review of job ${id} has no folder to go to`,
			again,
		);
	}
	if (others.length > 0) {
		throw environmentError(
			"FILING_TICKET_FOLDERS",
			`HEAD of ${repository} holds ${folders.length} folders of ticket ${code}, ${folders.map(({ path }) => path).join(", ")}, so the review of job ${id} has no one folder to go to; keep one folder of the number`,
			again,
		);
	}
	return folder.path;
}

/**
 * The review file directly in `folder` at `head` of `repository` whose header names the job `id`, as a try that
 * committed it and recorded nothing left it; undefined when none does.
 */
function fileOfJob(repository: string, head: string, folder: string, id: string): string | undefined {
	return reviewFiles(repository, head, folder).find(({ oid }) => namesJob(blobText(repository, oid), id))?.path;
}

/** The review files directly in `folder` at `head` of `repository`, each with its blob. */
function reviewFiles(repository: string, head: string, folder: string): ReturnType<typeof treeFiles> {
	return treeFiles(repository, head, folder).filter(
		({ path }) => dirname(path) === folder && isReviewFileName(basename(path)),
	);
}

/** Whether the header of the review file `text`, its lines up to the first blank one after its title, names `id`. */
function namesJob(text: string, id: string): boolean {
	const [title = "", blank, ...rest] = text.split("\n");
	const end = rest.indexOf("");
	const header = end < 0 ? rest : rest.slice(0, end);
	return title.startsWith("# Review ") && blank === "" && header.includes(`- Job: ${id}`);
}

/** The last commit of the history of `head` that changed the file `path`, which `head` holds. */
function lastChange(repository: string, head: string, path: string): string {
	const commit = lastCommitOf(repository, head, path);
	if (commit === undefined) {
		throw environmentError("GIT_FAILED", `git names no commit of ${head} that changed ${path} of ${repository}`);
	}
	return commit;
}

/**
 * The path of the file of the review of round `round` of the job `id` in `folder`: `review-<round>.md`, or, when HEAD
 * or the working tree of `repository` holds it, as a second review of the round filed after the first,
 * `review-<round>-<token>.md` (Decision 1); a failure when both are held, or the job's id has no token.
 */
function freePath(
	repository: string,
	head: string,
	folder: string,
	round: number,
	id: string,
	again: string | null,
): string {
	const atHead = new Set(treeFiles(repository, head, folder).map(({ path }) => path));
	const held = (path: string) =>
		atHead.has(path) || lstatSync(join(repository, path), { throwIfNoEntry: false }) !== undefined;
	const first = `${folder}/review-${round}.md`;
	if (!held(first)) {
		return first;
	}
	const token = tokenOf(id);
	const second = token === undefined ? undefined : `${folder}/review-${round}-${token}.md`;
	if (second !== undefined && !held(second)) {
		return second;
	}
	throw environmentError(
		"FILING_NAME_TAKEN",
		`${folder} of ${repository} holds ${first}${second === undefined ? "" : ` and ${second}`} already, so the review of job ${id} has no name to take; move the file that is no filing of this review aside`,
		again,
	);
}

/**
 * The text of the review file of `record`: the title and the header from the record (its job, its candidate, its
 * verdict and each answer in the record's order), a blank line, then the reply `reply` with each line's trailing white
 * space removed and one line end at its end, as the coordinator's filing stripped it.
 */
function reviewText(record: JobRecord, filed: Filed, reply: string): string {
	const header = [
		`# Review ${filed.round} of ${filed.code}`,
		"",
		`- Job: ${record.id}`,
		`- Candidate: ${record.candidate ?? "none"}`,
		`- Verdict: ${filed.verdict}`,
		...filed.answers.map(({ id, answer }) => `- ${id}: ${answer}`),
		"",
	];
	const body = reply
		.split("\n")
		.map((line) => line.trimEnd())
		.join("\n")
		.trimEnd();
	return `${[...header, body].join("\n")}\n`;
}

/**
 * The seat sweep's step for the job of `jobDir`, whose record is `record`: a pending filing of a finished job whose
 * runner is lost (`runnerLost`, its grace and its starts the criteria run's) gets its runner started once more, in a new
 * scope it names first; after its second start it is `not filed`, with the last reason a try recorded, or that its
 * runner was lost (T-01), so no filing stays pending and its wake goes out. A `not filed` filing it never starts again:
 * its two starts are its limit, and a person or the coordinator decides on a third (R-198 Decision 2).
 */
export async function recoverFiling(jobDir: string, record: JobRecord, out: CommandText): Promise<void> {
	const { filing, id } = record;
	if (!isTerminal(record.state) || filing?.outcome !== "pending" || !runnerLost(filing.runner, "a review's filing")) {
		return;
	}
	const owned = (current: Filing): current is Extract<Filing, { readonly outcome: "pending" }> =>
		current.outcome === "pending" && current.runner.unit === filing.runner.unit;
	if (filing.runner.starts >= RUNNER_STARTS) {
		const lost = `its runner ended twice with no filing: its scope ${filing.runner.unit} is gone`;
		const reason = filing.reason ?? lost;
		const endedAt = new Date().toISOString();
		await writeFiling(jobDir, (current) =>
			owned(current) ? { outcome: "not filed", reason, runner: current.runner, endedAt } : undefined,
		);
		out.line(`the review of ${id} is not filed: ${reason}`);
		return;
	}
	const runner = { unit: runScope(), starts: filing.runner.starts + 1, at: new Date().toISOString() };
	const written = await writeFiling(jobDir, (current) => (owned(current) ? { ...current, runner } : undefined));
	if (written?.filing?.runner.unit !== runner.unit) {
		return;
	}
	await startLimen(["file-review", id], { cwd: projectOf(jobDir), env: endedJobEnvironment(), unit: runner.unit });
	out.line(`restarted the filing of the review of ${id}, start ${runner.starts} of ${RUNNER_STARTS}`);
}
