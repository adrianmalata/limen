// A project's wake (R-134 Change 4, D-184 (4)): a wake that belongs to a project, not to a job, such as the seat
// sweep's hold step leaves once it moved a held commit and every commit after it off `main`. Each wake is one folder,
// `.limen/project-wakes/<kind>-<key>/`, made whole by one rename, holding the regular file `wake` with its kind and
// its key, the commit's full id (its first 12 digits in the folder's name) or a question's number, and the
// `notify/claims|delivered` layout of a job folder, so the claims and receipts of src/job/wake-delivery.ts serve it
// under R-132's rules with no lock and no record field (R-134 Decision 9). A job can write `.limen/`, so the writer and
// the reader take the folders only as folders, by the one folder rule of src/job/record.ts (`folderThere`), and the
// file only as a regular file with one name, never through a link (R-052 Decision 8), as src/job/wake-delivery.ts
// appends the folder's log; the file holds no text a model reads: the coordinator's hook computes the header at
// delivery, by the table of kinds, from what Limen itself validated, so a forged file names at most a hold whose branch
// exists, a check whose record is there or an escalation the owner resolved. The kind `check` (R-122 Change 3) is the
// seat sweep's checks step's (src/runtime/checks-step.ts): its header holds only the record's commit, count and run
// ids, validated integers, and the URL and the `gh api` commands Limen builds from them and the repository file beside
// the copy (R-196), never a name, URL or text read from GitHub or from `.limen/` (Decision 5, R-134 Decision 9). The
// kind `escalation` (R-178 Change 8) is the seat sweep's escalation step's (src/runtime/escalation-step.ts), keyed by
// the question's number: its header holds the question's number, its ticket, the owner's resolution, the round and
// limit Limen counts, and job ids and branch names from the records, never a text the coordinator wrote in the
// question. The kind `quality` (R-079 Change 4) is the seat sweep's quality step's (src/runtime/quality-step.ts), keyed
// by the first closing commit of the window since the newest findings file: its header holds the count of the window's
// landings, the findings file's path only in the form the quality role writes, else the commit that added it, since a
// job chose the file's name (R-079 Decision 9), and the limit in force, from main's history and the copy's limits file alone
// (src/project/quality-window.ts), never a commit message. The kind `group` (R-206 Change 1) is the end of a group's
// last round's (src/job/group-rounds.ts), keyed by the run's id: the one message its lead, the registered coordinator,
// hears of the group (A-080), whose header holds the group's id, the path of its final result, which Limen builds from
// the project's root and the run's validated fields, and the count of the final result's open divergences, read only
// for a final job whose record ends done and only up to a bound (R-206 Decisions 6 and 7), and never of Limen's
// placeholder for a job that left no final message (Decision 10), or that the final result is no synthesis, by the line
// that breaks the form or since it holds no divergence line (A-113), never a text a team wrote (A-008, T-35); a run
// file whose fields are not of Limen's form gives no header (Decisions 11 and 12). The kind `research` (R-215 Change 1)
// is the seat sweep's research step's (src/runtime/research-step.ts), keyed by the question's folder and left once when
// the question ends `done`, `refused` or `failed`: its header holds the record's count of open divergences, the line
// that breaks a judgment or that it holds no divergence line (A-113), the research state's refusal, which the research
// account alone writes, or the failure's kind and the names of the files filed, never a reason's or a report's text
// (B14, A-008). No step removes a delivered wake's folder.
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readSync, realpathSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { atomicRename, atomicWrite, TEMPORARY_NAME, temporaryPath } from "../atomic-write.ts";
import {
	finalJob,
	type GroupRun,
	RUN_ID,
	readRunSync,
	roundFolder,
	roundResultText,
	TEAM_NAME,
} from "../job/group-cabinet.ts";
import { SESSION_ID } from "../job/job.ts";
import { noContinuation, takeOver } from "../job/land-conditions.ts";
import { COMMIT, folderThere, type JobRecord, QUESTION_ID, readRecordSync, startOrder } from "../job/record.ts";
import { roundLimit, ticketRecordsSync, ticketRoundsSync } from "../job/rounds.ts";
import { parseSynthesis } from "../job/synthesis.ts";
import { LimenError } from "../outcome.ts";
import { coordinatorQuestion } from "../owner/questions.ts";
import { limenCommand } from "../parser.ts";
import {
	type FiledFile,
	type JudgmentCount,
	FOLDER as QUESTION_FOLDER,
	type QuestionFailureKind,
	questionRecordFile,
	questionRecordIn,
	refusalFile,
	refusalIn,
} from "../research/requests.ts";
import { coordinatorId } from "../runtime/coordinator-session.ts";
import { jobRole } from "../runtime/roles.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { readCheckRecord } from "./check-records.ts";
import { researchPath } from "./coverage-rule.ts";
import { branchTip, commitsNotIn, holdsCommit, isAncestor } from "./git.ts";
import { copyLayout, readRepositoryFile, repositoryFilePath } from "./published-copy.ts";
import { dueWindow, windowStart } from "./quality-window.ts";
import { heldBranch } from "./replaying.ts";

/** The folder of a project's wakes below its `.limen/`, and the file of each wake. */
const FOLDER = "project-wakes";
const FILE = "wake";
/** The digits of a commit that a wake's folder name keeps; a question's number stays whole. */
const KEY_DIGITS = 12;
/**
 * The largest wake file a read takes: a kind and a commit id, a question's number, a run's id or a research question's
 * folder on one line.
 */
const WAKE_BYTES = 256;
/** A mebibyte, the unit the bound of a final result's read is named in. */
const MIB = 1024 * 1024;
/**
 * The largest final result of a group that its wake's header reads to count its divergences (R-206 Decision 7): far
 * above a synthesis of some pages, and small for the coordinator's session, whose hook reads it with no wait. A team
 * can give the file any size, so a larger one is named and not read.
 */
const FINAL_RESULT_BYTES = MIB;
/**
 * The largest question's record or refusal that a research wake's header reads (R-215): a record holds a question of at
 * most research-question-characters and a failure's detail from a run's end file of at most research-end-bytes, 1 MiB,
 * which JSON writes in at most six bytes a character, so Limen writes none this large; a job can give the record any
 * size, so a larger one is named and not read, as a group's final result past its bound is.
 */
const QUESTION_FILE_BYTES = 8 * MIB;
/** A read that follows no link and does not wait on a pipe, as the job record's guarded read opens a file. */
const READ_FLAGS = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
/**
 * The filter of gh's own jq that prints each job of a run on a line, its id, conclusion and name, so the coordinator
 * takes the failed job's id for the command of its log (R-196).
 */
const JOBS_FILTER = ".jobs[] | [.id, .conclusion, .name] | @tsv";

/**
 * The kinds of a project's wake, each with the form of its key, its header, which the hook computes when it delivers
 * the wake, or undefined when what the wake names is gone, and then the wake is not delivered and its folder's log
 * says why (`gone`).
 */
const KINDS = {
	hold: { key: COMMIT, header: holdHeader, gone: "git no longer holds its branch" },
	check: { key: COMMIT, header: checkHeader, gone: "its check record or the project's repository file does not read" },
	escalation: {
		key: QUESTION_ID,
		header: escalationHeader,
		gone: "its question file does not read or holds no resolution of the owner",
	},
	quality: {
		key: COMMIT,
		header: qualityHeader,
		gone: "the quality module is off, a newer findings file opened another window, its landings are below qualityLandings, or the limits file or main's history does not read",
	},
	group: {
		key: RUN_ID,
		header: groupHeader,
		gone: "its run file is gone, damaged or no regular file, or cannot be read (GROUP_NOT_FOUND, GROUP_RECORD, GROUP_UNREADABLE), or names a final job or team not of Limen's form, or the run has not finished or is closed",
	},
	research: {
		key: QUESTION_FOLDER,
		header: researchHeader,
		gone: "its question's record is gone, damaged, no regular file within its bound, or holds a question that has not ended, or the research state's refusal of a refused question does not read",
	},
} as const satisfies Readonly<
	Record<
		string,
		{
			readonly key: RegExp;
			readonly header: (root: string, key: string) => string | undefined;
			readonly gone: string;
		}
	>
>;

/** A kind of a project's wake. */
export type ProjectWakeKind = keyof typeof KINDS;
/**
 * A project's wake as its folder holds it: the folder, its kind and its key, the full id of its commit for `hold`,
 * `check` and `quality`, the question's number for `escalation` (R-178 Decision (11)), the run's id for `group`, the
 * research question's folder for `research`.
 */
export type ProjectWake = { readonly folder: string; readonly kind: ProjectWakeKind; readonly key: string };

/** The folder of the wakes of the project at `root`. */
export function projectWakesFolder(root: string): string {
	return join(root, ".limen", FOLDER);
}

/**
 * The name of the folder of the wake of `kind` for the key `key`: `<kind>-<sha12>`, `<kind>-<Q-NNN>`, `<kind>-<id>` or
 * `<kind>-<folder>`.
 */
function wakeName(kind: ProjectWakeKind, key: string): string {
	return `${kind}-${KINDS[kind].key === COMMIT ? key.slice(0, KEY_DIGITS) : key}`;
}

/**
 * Leaves the wake of `kind` for the key `key` (a commit's 40 hex, a question's number, a run's id, or a research
 * question's folder) in the project at `root`, unless one is there already, as a folder delivered or not: the folder is
 * made beside its place with its file, then renamed into place in one rename, so a reader finds it whole or not at all.
 * True when it left one. A link or another kind of file at the folder of the wakes or at the wake's place is BAD_DATA,
 * and nothing is written.
 */
export async function leaveProjectWake(root: string, kind: ProjectWakeKind, key: string): Promise<boolean> {
	const folder = projectWakesFolder(root);
	if (!folderThere(folder)) {
		await mkdir(folder, { recursive: true });
		folderThere(folder);
	}
	const place = join(folder, wakeName(kind, key));
	if (folderThere(place)) {
		return false;
	}
	const made = temporaryPath(place);
	try {
		await mkdir(made);
		await atomicWrite(join(made, FILE), `${kind} ${key}\n`, { exclusive: true });
		await atomicRename(made, place);
	} catch (error) {
		await rm(made, { recursive: true, force: true });
		// Another sweep left the same wake first; its folder is the one that counts.
		if (hasCode(error, "ENOTEMPTY") || hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
	return true;
}

/**
 * The wakes of the project at `root`, oldest name first, and each entry of their folder that is no wake, by its path
 * and why: an entry that is no folder, a wake file that is a link, of another kind or with another kind and key than
 * its folder's name says. None when the folder of the wakes is not there; a link there is BAD_DATA.
 */
export function projectWakes(root: string): {
	readonly wakes: readonly ProjectWake[];
	readonly damaged: readonly string[];
} {
	const folder = projectWakesFolder(root);
	if (!folderThere(folder)) {
		return { wakes: [], damaged: [] };
	}
	const wakes: ProjectWake[] = [];
	const damaged: string[] = [];
	for (const name of readdirSync(folder).sort()) {
		if (TEMPORARY_NAME.test(name)) {
			continue;
		}
		const path = join(folder, name);
		const wake = wakeAt(path, name);
		if (typeof wake === "string") {
			damaged.push(`${path}: ${wake}`);
		} else {
			wakes.push(wake);
		}
	}
	return { wakes, damaged };
}

/** The wake in the folder `path` named `name`, or why it is none. */
function wakeAt(path: string, name: string): ProjectWake | string {
	const info = lstatSync(path, { throwIfNoEntry: false });
	if (!info?.isDirectory()) {
		return info?.isSymbolicLink() ? "a symbolic link, not a folder" : "not a folder";
	}
	const text = wakeText(join(path, FILE));
	if (text === undefined) {
		return `its ${FILE} is no regular file with one name`;
	}
	const [kind = "", key = "", ...rest] = text.trim().split(" ");
	if (!isKind(kind) || !KINDS[kind].key.test(key) || rest.length > 0 || wakeName(kind, key) !== name) {
		return `its ${FILE} names no kind and key of the folder's name`;
	}
	return { folder: path, kind, key };
}

/** Whether `kind` is a kind of the table. */
function isKind(kind: string): kind is ProjectWakeKind {
	return Object.hasOwn(KINDS, kind);
}

/** The text of the wake file `path`, at most `WAKE_BYTES`; undefined for a link, another kind of file or none. */
function wakeText(path: string): string | undefined {
	return regularFile(path, (descriptor) => startText(descriptor, WAKE_BYTES));
}

/**
 * What `read` gives of the file `path`, opened, with the size `fstat` gives before any read, taken only as a regular
 * file with one name, never through a link (R-052 Decision 8); undefined for a link, another kind of file, or none,
 * also when a folder above it is no folder.
 */
function regularFile<T>(path: string, read: (descriptor: number, size: number) => T): T | undefined {
	let descriptor: number;
	try {
		descriptor = openSync(path, READ_FLAGS);
	} catch (error) {
		if (missingPath(error) || hasCode(error, "ELOOP")) {
			return undefined;
		}
		throw error;
	}
	try {
		const info = fstatSync(descriptor);
		return !info.isFile() || info.nlink > 1 ? undefined : read(descriptor, info.size);
	} finally {
		closeSync(descriptor);
	}
}

/** The text of at most the first `bytes` bytes of the open file `descriptor`. */
function startText(descriptor: number, bytes: number): string {
	const buffer = Buffer.alloc(bytes);
	let filled = 0;
	while (filled < bytes) {
		const read = readSync(descriptor, buffer, filled, bytes - filled, filled);
		if (read === 0) {
			break;
		}
		filled += read;
	}
	return buffer.subarray(0, filled).toString("utf8");
}

/**
 * The header of `wake` in the project at `root`, computed by its kind's builder, or undefined when what it names is
 * gone, as when a person deleted its branch.
 */
export function projectWakeHeader(root: string, wake: ProjectWake): string | undefined {
	return KINDS[wake.kind].header(root, wake.key);
}

/** Why a wake of `kind` whose header is undefined is not delivered, for its folder's log. */
export function projectWakeGone(kind: ProjectWakeKind): string {
	return KINDS[kind].gone;
}

/**
 * The header of the hold of `sha` (T-22 (1)): the held commit, its held branch, the number of the branch's commits not
 * on `main`, and the command that puts the covered ones back; undefined while the branch is missing or does not hold
 * the commit. It holds no commit message, diff or file text (R-051's rule of a computed header).
 */
function holdHeader(root: string, sha: string): string | undefined {
	const branch = heldBranch(sha);
	const tip = branchTip(root, branch);
	if (tip === undefined || !holdsCommit(root, sha) || !isAncestor(root, sha, tip)) {
		return undefined;
	}
	const count = commitsNotIn(root, tip, "refs/heads/main").length;
	return [
		`Limen held commit ${sha.slice(0, KEY_DIGITS)}, which held the publication of main: main went back to the published commit, and ${branch} holds ${count === 1 ? "1 commit" : `${count} commits`} that main does not.`,
		`Run limen replay ${branch} to put its covered commits back on main; the uncovered change becomes a ticket or is dropped.`,
	].join("\n");
}

/**
 * The header of the check of `sha` (R-122 Change 3, Decision 5): the published commit, the count of its failed check
 * runs from the record the checks step wrote, and the commit's checks page on GitHub, whose URL Limen builds from the
 * repository file beside the copy, which only root's entry decides; undefined while the record or the repository file
 * is missing or does not read, as for a hold whose branch is gone. With the record's run ids, it also names the
 * command that lists each failed run's jobs and the command of a job's log, since the seat's gh prints no log through
 * `gh run view` (R-196, A-110); the coordinator fills `<job id>` from the first command's output.
 */
function checkHeader(root: string, sha: string): string | undefined {
	const real = realpathSync(root);
	const record = unlessDamaged(() => readCheckRecord(real, sha));
	if (record === undefined) {
		return undefined;
	}
	const file = unlessDamaged(() => readRepositoryFile(repositoryFilePath(copyLayout(real).state)));
	if (file === undefined) {
		return undefined;
	}
	const { repository } = file;
	const logs =
		record.runs === undefined
			? []
			: [
					...record.runs.map(
						(id) =>
							`the jobs of failed run ${id}: gh api repos/${repository}/actions/runs/${id}/jobs --jq '${JOBS_FILTER}'`,
					),
					`a job's log: gh api repos/${repository}/actions/jobs/<job id>/logs`,
				];
	return [
		`check runs failed on the published main ${sha.slice(0, KEY_DIGITS)}: ${record.failed} failed`,
		`https://github.com/${repository}/commit/${sha}/checks`,
		...logs,
		"open a fix ticket",
	].join("; ");
}

/**
 * The header of the escalation `id` (T-05 3a, R-178 Change 8), from its question file, which the seat sweep's
 * escalation step resolved: after the owner's one more round, the ticket's next round and its raised limit, which
 * Limen counts from the records and the question files, and the step that repairs the ticket's newest writing job among
 * the live records with the filed review's findings (`repairStep`); after the owner's abandon, the branches that keep
 * the work of the ticket's abandoned jobs. Undefined while the question file is missing, does not read, is no
 * escalation or holds no resolution. It holds no text the coordinator wrote in the question.
 */
function escalationHeader(root: string, id: string): string | undefined {
	const question = unlessDamaged(() => coordinatorQuestion(root, id));
	const { ticket, resolved } = question ?? {};
	if (question?.kind !== "escalation" || ticket === undefined || resolved === undefined) {
		return undefined;
	}
	const head = `Escalation ${id} of ${ticket}`;
	const { live, archive } = ticketRecordsSync(root, ticket, readRecordSync);
	if (resolved.by === "abandon") {
		const branches = [...live, ...archive].flatMap(({ abandoned }) => (abandoned ? [abandoned.branch] : []));
		const kept =
			branches.length === 0 ? "no job of it held unlanded work" : `its work is kept on ${branches.join(", ")}`;
		return `${head}: the owner abandoned ${ticket}; ${kept}`;
	}
	const round = `${ticketRoundsSync(root, ticket, readRecordSync) + 1} of ${roundLimit(root, ticket)}`;
	const job = newestWritingJob(live);
	const next =
		job === undefined ? `spawn the repair of ${ticket} with the filed review's findings` : repairStep(job, ticket);
	return `${head}: the owner gave one more round, ${round}; ${next}`;
}

/**
 * The step that repairs `job`, the newest writing job of `ticket`, with the filed review's findings: its continuation,
 * or for a job no engine runs, a group's land job, which no continue resumes, the worker spawn of its ticket that takes
 * over its branch, whose task names the filed review (R-205 Decision 6, R-206 Change 8, `takeOver`).
 */
function repairStep(job: JobRecord, ticket: string): string {
	const worker = takeOver(job);
	if (worker === undefined) {
		return `continue job ${job.id} with the filed review's findings`;
	}
	const takes = `starts a new worker of ${ticket} that takes over its branch with the filed review's findings`;
	return `${noContinuation(job.id)}: ${worker.spawn} ${takes}`;
}

/**
 * The header of the wake of the group `id` (R-206 Change 1): one line of the fact, then the command, as the quality
 * wake's (D-254 (2), Q-161 (a)). The fact names the group's id and the path of its final result, which Limen builds from
 * the project's root `root`, the id and the run's validated round and team, and the final result's count of open
 * divergences by the one reader of a synthesis (`parseSynthesis`, T-35), or that it is no synthesis with the number of
 * the line of its reason, never the reason, which names an ID a team wrote (4(b)7, R-199), or since it holds no
 * divergence line (A-113), or that it is larger than the read's bound (Decision 7), or holds no final message
 * (Decision 10), or does not read as a regular file (R-052 Decision 8); the command is the group's land (R-205). A run
 * that ended before its final round, or whose final job did not end done, has no final result, as group land's
 * GROUP_NO_FINAL takes it, so its command is the group's status, and the placeholder Limen saves for a job with no
 * final message is never counted (Decisions 6 and 10), whether that job ended done or not. Undefined while the run's
 * file does not read, the run has not finished, or it is closed (R-206 Decision 2), for a run file whose rounds, round,
 * members, finish or closing are not of Limen's form, which its reader refuses (GROUP_RECORD, Decisions 11 and 12), so
 * every number the header prints is Limen's and no damaged file ends the hook's delivery, and for a final job whose id
 * or team is not of Limen's form. It holds no text a team wrote (A-008).
 */
function groupHeader(root: string, id: string): string | undefined {
	const run = unlessRunUnread(() => readRunSync(root, id));
	if (run === undefined || run.finishedAt === undefined || run.closed) {
		return undefined;
	}
	const final = finalJob(run);
	if (final === undefined) {
		const ended = ` in round ${run.round + 1} of ${run.rounds.length}, before a final round, so it has no final result`;
		return noFinalResult(id, ended);
	}
	if (!(SESSION_ID.test(final.id) && TEAM_NAME.test(final.team))) {
		return undefined;
	}
	const end = finalJobEnd(root, final.id);
	if (end !== undefined) {
		return noFinalResult(id, `: its final job ${end}, so the group has no final result`);
	}
	const path = join(roundFolder({ root, id, rounds: run.rounds }, run.round), `${final.team}.md`);
	const land = limenCommand("group land", { positionals: [id] });
	return [
		`Group ${id} finished: its final result ${path} ${finalResultState(finalResult(path))}.`,
		`Run ${land} to make a job at its final result's tip, which review and limen land take as any job.`,
	].join("\n");
}

/**
 * The header of the group `id` that has no final result: `ended`, which starts with its own separator, says how it
 * finished, and the command is the group's status.
 */
function noFinalResult(id: string, ended: string): string {
	const status = limenCommand("group status", { positionals: [id] });
	return [`Group ${id} finished${ended}.`, `Run ${status} to see how each team ended.`].join("\n");
}

/**
 * How the final job `job` of the project at `root` ended when it did not end done (R-206 Decision 6): its id and the
 * state of its record, or that it has no record that reads, without its id, which only the run's file names, and a job
 * can write it (A-008); undefined for a done final job, whose result is the group's. The record is read with no wait, as
 * the hook reads it; a folder an older Limen wrote (NOT_MIGRATED) holds no record that reads, as a damaged record does
 * (R-206 review round 3 note 2, R-208 Change 6).
 */
function finalJobEnd(root: string, job: string): string | undefined {
	const record = unlessDamaged(() => readRecordSync(join(root, ".limen", "jobs", job)), "NOT_MIGRATED");
	if (record === undefined) {
		return "has no record that reads";
	}
	return record.state === "done" ? undefined : `${job} ended ${record.state}`;
}

/** A final result as a group's wake reads it: its text, or that it is larger than the read's bound. */
type FinalResult = { readonly text: string } | { readonly larger: true };

/**
 * The final result at `path` (R-206 Decision 7): its text while the size `fstat` gives before any read is at most
 * `FINAL_RESULT_BYTES`, read up to that size, else that it is larger, with no byte of it read; undefined when it does
 * not read as a regular file.
 */
function finalResult(path: string): FinalResult | undefined {
	return regularFile(path, (descriptor, size) =>
		size > FINAL_RESULT_BYTES ? { larger: true } : { text: startText(descriptor, size) },
	);
}

/**
 * What a group's wake says of the final result of a final job that ended done, `read`, undefined when it does not read:
 * its count of open divergences, that it is no synthesis, with the line of its reason alone (R-199, 4(b)7) or with none
 * when it holds no divergence line (A-113, `noSynthesis`), that it is too large to count, or that it holds no final
 * message, when it is the placeholder the end of a round saves for a done job that left none, told by the builder that
 * saves it (`roundResultText`, R-206 Decision 10), so the placeholder is never counted as a synthesis.
 */
function finalResultState(read: FinalResult | undefined): string {
	if (read === undefined) {
		return "does not read as a regular file";
	}
	if (!("text" in read)) {
		return `is larger than ${FINAL_RESULT_BYTES / MIB} MiB, so the wake does not count its divergences`;
	}
	if (read.text === roundResultText("", "done", "")) {
		return "holds no final message, so the wake does not count its divergences";
	}
	const synthesis = parseSynthesis(read.text);
	if (synthesis.reason !== null) {
		return noSynthesis(synthesis.line);
	}
	return `holds ${synthesis.open} open ${synthesis.open === 1 ? "divergence" : "divergences"}`;
}

/**
 * What a wake says of a result that is no synthesis, a group's final result or a filed judgment: the number `line` of
 * the line that breaks the form, never its words, which the writer chose (R-199, A-008), or, for null, that it holds no
 * divergence line (A-113, D-262 (1)).
 */
function noSynthesis(line: number | null): string {
	return line === null
		? "is no synthesis, since it holds no divergence line"
		: `is no synthesis, since its line ${line} breaks the form`;
}

/**
 * The run `read` gives, or undefined while its file is gone, holds no run or a field not of Limen's form, is no regular
 * file within its bound, or cannot be read (GROUP_NOT_FOUND, GROUP_RECORD, GROUP_UNREADABLE), as `unlessDamaged` gives
 * for damaged data, so the hook's delivery goes on to the project's other wakes (R-206 review round 3 note 1); any
 * other failure goes on.
 */
function unlessRunUnread(read: () => GroupRun): GroupRun | undefined {
	try {
		return read();
	} catch (error) {
		if (["GROUP_NOT_FOUND", "GROUP_RECORD", "GROUP_UNREADABLE"].some((code) => hasCode(error, code))) {
			return undefined;
		}
		throw error;
	}
}

/** The command of the header of a research question that ended done (T-35 (4)). */
const SETTLE =
	"Read it and settle each open divergence yourself; ask the owner a true tie with limen ask --kind decision.";

/**
 * The header of the wake of the research question `folder` (R-215 Change 1, B13): one line of the fact, then the
 * command, as the group wake's (4(a) 2, Q-161 (a)), from the question's record, read with no wait as a regular file
 * within its bound through its one validator (`questionRecordIn`), since a job can write it. Done: the judgment's path,
 * which Limen builds from the folder, and the record's count of open divergences, which the research step counted when
 * it filed the judgment, or the line that breaks a judgment that is no synthesis, or that it holds no divergence line
 * (T-35 Check, A-113, `doneHeader`); refused: the research state's refusal, which the research account alone writes
 * (`refusedHeader`); failed: the failure's kind and the files filed before it (`failedHeader`). Undefined while the
 * record does not read so, is damaged, or holds a question still queued, and for a refused question while its refusal
 * does not read.
 */
function researchHeader(root: string, folder: string): string | undefined {
	const real = realpathSync(root);
	const file = questionRecordFile(real, folder);
	const record = researchFile(file, (text) => questionRecordIn(file, folder, text));
	if (record?.state === "done" && record.judgment !== undefined) {
		return doneHeader(folder, record.judgment);
	}
	if (record?.state === "refused") {
		return refusedHeader(real, folder);
	}
	if (record?.state === "failed" && record.failure !== undefined) {
		return failedHeader(folder, record.failure.kind, record.filed ?? []);
	}
	return undefined;
}

/**
 * The header of the question `folder` that ended done with the judgment's count `count`: its open divergences, those
 * it holds open and those it resolved with a guessed citation (`unsettled`, R-199 Decision 8), an integer the record's
 * validator took, or the number of the line that breaks a judgment that is no synthesis, never the words there, which
 * the judge wrote (R-199, A-008), or that it holds no divergence line (A-113).
 */
function doneHeader(folder: string, count: JudgmentCount): string {
	const holds =
		count.open === null
			? noSynthesis(count.line)
			: `holds ${count.open} open ${count.open === 1 ? "divergence" : "divergences"}, counting each one resolved with a guessed citation`;
	return [`Research ${folder}: Limen filed ${researchPath(folder, "judgment.md")}, which ${holds}.`, SETTLE].join("\n");
}

/**
 * The header of the question `folder` of the project at the real path `root` that the research account's scan refused:
 * the code and the message of its refusal in the research state, never the copy the record holds, which a job can
 * write; the scanner's message names a form or a word's place, never the question's text (R-200 Decision 1, A-008).
 * Undefined while that refusal does not read, as once the scan pruned it (research-results-days).
 */
function refusedHeader(root: string, folder: string): string | undefined {
	const file = refusalFile(coordinatorId(root), folder);
	const refusal = researchFile(file, (text) => refusalIn(file, text));
	if (refusal === undefined || "why" in refusal) {
		return undefined;
	}
	return [
		`Research ${folder} was refused: ${refusal.code}: ${refusal.message}.`,
		"Fix what the refusal names and run limen research submit again.",
	].join("\n");
}

/**
 * The header of the question `folder` that failed with the failure of `kind`: its kind, one of Limen's, and the names of
 * the files `filed` the research step filed before it, whose paths the record's validator took only as the question's
 * own; never the failure's detail, which can hold an engine's text, but where the record keeps it (B14, A-008).
 */
function failedHeader(folder: string, kind: QuestionFailureKind, filed: readonly FiledFile[]): string {
	const names = filed.map(({ path }) => basename(path));
	const kept = names.length === 0 ? "nothing filed" : `${names.join(", ")} filed in spec/research/${folder}/`;
	return [
		`Research ${folder} failed: ${kind}, with ${kept}.`,
		`Its detail is in .limen/research/${folder}.json; run limen research submit again once its cause is gone.`,
	].join("\n");
}

/**
 * What `parse` gives of the text of the file `path`, read with no wait as a regular file of at most
 * `QUESTION_FILE_BYTES`; undefined when it does not read so, or when `parse` takes it as damaged data (BAD_DATA).
 */
function researchFile<T>(path: string, parse: (text: string) => T): T | undefined {
	return unlessDamaged(() =>
		regularFile(path, (descriptor, size) =>
			size > QUESTION_FILE_BYTES ? undefined : parse(startText(descriptor, size)),
		),
	);
}

/**
 * The header of the quality wake keyed by the closing commit `sha` (R-079 Change 4, Q-161 (a)): the fact, how many
 * landings Limen counted since the newest findings file and the limit in force, then the command that starts the
 * pass, as the hold's header gives its fact, then its command. Undefined while no pass is due (`dueWindow`): the module
 * is off, or the landings are below the limit, and while the window's first closing commit is another, as after a
 * newer findings file landed, so a stale wake is not delivered (Decision 5); undefined too while the copy's limits file
 * or main's history does not read, as the check's and the escalation's headers are for an input that does not read
 * (Decision 11). The findings file is named as `windowStart` names it, by its path only in the form the quality role
 * writes, else by the commit that added it (Decision 9).
 */
function qualityHeader(root: string, sha: string): string | undefined {
	const due = unlessUnread(() => dueWindow(root));
	if (due?.first.sha !== sha) {
		return undefined;
	}
	return [
		`Limen counted ${due.landings.length} landings since ${windowStart(due)}; the limit qualityLandings is ${due.limit}.`,
		"Run limen spawn quality to start a quality pass; it runs beside other work and gates no land.",
	].join("\n");
}

/** The newest of `records` whose role writes (the later start, then the later id), the job a repair continues. */
function newestWritingJob(records: readonly JobRecord[]): JobRecord | undefined {
	const writing = records.filter((record) => jobRole(record.role ?? "worker")?.readOnly === false);
	return writing.reduce<JobRecord | undefined>(
		(newest, record) => (newest === undefined || startOrder(record) > startOrder(newest) ? record : newest),
		undefined,
	);
}

/**
 * What `read` gives, or undefined when the limits file of the project's copy or git does not read (LIMITS_UNREADABLE,
 * GIT_FAILED), as `unlessDamaged` gives for damaged data, so the hook's delivery goes on to the project's other wakes
 * (R-079 Decision 11); any other failure goes on.
 */
function unlessUnread<T>(read: () => T | undefined): T | undefined {
	try {
		return read();
	} catch (error) {
		if (hasCode(error, "LIMITS_UNREADABLE") || hasCode(error, "GIT_FAILED")) {
			return undefined;
		}
		throw error;
	}
}

/**
 * What `read` gives, or undefined when what it reads is damaged data (BAD_DATA), or a typed error of the code `also`
 * takes the same way; any other failure goes on.
 */
function unlessDamaged<T>(read: () => T | undefined, also?: string): T | undefined {
	try {
		return read();
	} catch (error) {
		if (error instanceof LimenError && (error.code === "BAD_DATA" || error.code === also)) {
			return undefined;
		}
		throw error;
	}
}
