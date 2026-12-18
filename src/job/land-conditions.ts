// The one module of `limen land`'s conditions over the job records (T-25 (1), A-012, A-013, A-031 (7), R-071): land
// decides from records and Git alone, never from a model's text, so the coordinator lands no change outside `spec/`
// without a PASS at the commit it merges (G4). Which conditions it reads, in which order, and their exceptions are
// D-243's readings (2)-(8). Land reads the records through its validate's view and holds the reading (T-38); a wake and
// `limen show` read them with no wait to state the condition, never to decide (`branchLandSync`, A-012, D-243 (9)).
import { join } from "node:path";
import { shownField } from "../boundary.ts";
import { LimenError, type Refusal, refused } from "../outcome.ts";
import { ownerRequest } from "../owner/request.ts";
import { limenCommand } from "../parser.ts";
import { branchTipOrFailure, changedPaths, holdsCommit } from "../project/git.ts";
import { GATE_EXPECTED, PROJECT_LIMITS } from "../project/limits.ts";
import { jobRole } from "../runtime/roles.ts";
import { GATE_ID } from "../spec/acceptance.ts";
import { failedRunNote, failedRunText, notRunCauses } from "./criteria-output.ts";
import { isTerminal, repositoryOf } from "./job.ts";
import { filedOnMain } from "./prior-findings.ts";
import { type CriteriaRun, type JobRecord, jobFoldersSync, recordOrDamageSync, startOrder } from "./record.ts";
import { ticketNumberOf } from "./rounds.ts";
import { branchChange, countsAsPassed, onlySpec, outsideSpec } from "./spec-only.ts";
import type { JobReader } from "./unlanded.ts";
import { criteriaLineWithReason } from "./wake-text.ts";

/**
 * Where land's conditions are read: the project's root, the landed job's id and record, its branch, the commit of the
 * branch that the land merges, held once (R-055, Decision 9), and the land's own command line, the `next` of a
 * condition that only the end of a run or a review mends.
 */
export type LandPlace = {
	readonly root: string;
	readonly id: string;
	readonly record: JobRecord;
	readonly branch: string;
	readonly tip: string;
	readonly again: string;
};

/**
 * What a met reading read at the commit it merges, which the closed ticket's `outcome.md` names, so it says what let
 * the land pass (A-070, D-243 (16)): the run at that commit of the newest writing record on the branch, none for a
 * record of no ticket that holds none (D-243 (7)); and the PASS of the newest review on the branch by its job's id and
 * the commit it read, none for a change that touches only `spec/`, which needs no review (A-013 V2).
 */
export type LandEvidence = {
	readonly run: CriteriaRun | undefined;
	readonly pass: { readonly id: string; readonly candidate: string | undefined } | undefined;
};

/**
 * What the conditions say of a land: met, with what they read, or the first condition that is not, as the refusal land
 * throws.
 */
export type LandReading =
	| { readonly met: true; readonly evidence: LandEvidence }
	| { readonly met: false; readonly refusal: Refusal };

/** A record of the project with its job's id and folder. */
type Held = { readonly id: string; readonly jobDir: string; readonly record: JobRecord };

/** Why a land waits for a passed run, which each refusal of the run says after its own part. */
const ONLY_PASSED = "land merges only a tip whose run passed";

/**
 * The reading of land's conditions at `place`, from every record of the project's `.limen/jobs/`, each read once
 * through `reader`, land's validate's view, so a record that changes before the land's lock ends the land in
 * STATE_CHANGED (T-38); a record that cannot be read ends it in BAD_DATA with the one step of a damaged record, as a
 * ticket's count of rounds does (src/job/record.ts).
 */
export async function landReading(reader: JobReader, place: LandPlace): Promise<LandReading> {
	const jobsRoot = join(place.root, ".limen", "jobs");
	const records: Held[] = [];
	for (const id of await reader.jobs(jobsRoot)) {
		const jobDir = join(jobsRoot, id);
		const record = await reader.record(jobDir);
		if (record !== undefined) {
			records.push({ id, jobDir, record });
		}
	}
	return readingOf(records, place);
}

/**
 * The land a wake and `limen show` state for the done job of `record` in the project at `root` (A-012, D-243 (9)): the
 * writing job whose land it is, and what blocks that land, none when its conditions hold.
 */
export type BranchLand = { readonly writer: string; readonly blocked: LimenError | undefined };

/**
 * The land of the branch of the done job of `record` in the project at `root`, read with no wait for a wake's header
 * and `limen show`, each record read once (R-185 Risk): the land of the newest writing record on the branch, as land
 * reads it, at the branch's tip, with `limen land <writer>` as its own call; undefined for a job that is not done or
 * names no branch, and for a branch whose newest writing record is not done, is landed, or that is gone. A record of
 * the project that does not read blocks the land with its BAD_DATA, as it ends land's own reading, and so does a
 * failure of git's that would end the land (exit 4), its read of the branch's tip among them (R-255): the statement
 * never throws them, so one bad record or repository stops no wake of the hook (the note of R-071).
 */
export function branchLandSync(root: string, record: JobRecord): BranchLand | undefined {
	const { branch } = record;
	if (record.state !== "done" || !branch) {
		return undefined;
	}
	const jobsRoot = join(root, ".limen", "jobs");
	const unread: LimenError[] = [];
	const records = jobFoldersSync(jobsRoot).flatMap((id) => {
		const jobDir = join(jobsRoot, id);
		const read = readableRecordSync(jobDir, unread);
		return read === undefined ? [] : [{ id, jobDir, record: read }];
	});
	const repository = repositoryOf(root, record);
	const writer = newest(writingRecords(onBranchOf(records, root, repository, branch)));
	const landable = writer?.record.state === "done" && !writer.record.landed;
	const tip = landable ? branchTipOrFailure(repository, branch) : undefined;
	if (writer === undefined || tip === undefined) {
		return undefined;
	}
	if (tip instanceof LimenError) {
		return { writer: writer.id, blocked: tip };
	}
	const [failure] = unread;
	if (failure !== undefined) {
		return { writer: writer.id, blocked: failure };
	}
	const again = limenCommand("land", { positionals: [writer.id] });
	const place = { root, id: writer.id, record: writer.record, branch, tip, again };
	return { writer: writer.id, blocked: blockingOf(records, place) };
}

/** The record of `jobDir`, or undefined; one that does not read (BAD_DATA) is kept in `unread` and reads as none. */
function readableRecordSync(jobDir: string, unread: LimenError[]): JobRecord | undefined {
	const read = recordOrDamageSync(jobDir);
	if (!(read instanceof LimenError)) {
		return read;
	}
	if (read.code !== "BAD_DATA") {
		throw read;
	}
	unread.push(read);
	return undefined;
}

/**
 * What blocks the land at `place`, from the project's `records`: the first condition that is not met, or a failure of
 * git's while it reads them, which land would end in with exit 4 (class environment); undefined when every one holds.
 */
function blockingOf(records: readonly Held[], place: LandPlace): LimenError | undefined {
	try {
		const reading = readingOf(records, place);
		return reading.met ? undefined : reading.refusal;
	} catch (error) {
		if (error instanceof LimenError && error.class === "environment") {
			return error;
		}
		throw error;
	}
}

/**
 * The records of `records` on `branch` of `repository`, the job's repository in the project at `root`: those whose
 * `branch` it is there; a review's is its candidate's (src/job/unlanded.ts).
 */
function onBranchOf(records: readonly Held[], root: string, repository: string, branch: string): Held[] {
	return records.filter(({ record }) => record.branch === branch && repositoryOf(root, record) === repository);
}

/** The writing records of `records`: every one but a review's. */
function writingRecords(records: readonly Held[]): Held[] {
	return records.filter(({ record }) => record.role !== "reviewer");
}

/**
 * The reading of `place` from the project's `records`: the run of the newest writing record on the branch, then the
 * newest review on it, then that review's answers, with what it read when every one holds.
 */
function readingOf(records: readonly Held[], place: LandPlace): LandReading {
	const repository = repositoryOf(place.root, place.record);
	const onBranch = onBranchOf(records, place.root, repository, place.branch);
	const own: Held = { id: place.id, jobDir: join(place.root, ".limen", "jobs", place.id), record: place.record };
	const writer = newest(writingRecords(onBranch)) ?? own;
	const review = newest(onBranch.filter(({ record }) => record.role === "reviewer"));
	const change = branchChange(repository, place.tip);
	const spec = change !== undefined && onlySpec(change);
	const at = { ...place, repository, writer };
	const refusal =
		runRefusal(at) ?? reviewRefusal(at, review, spec ? undefined : (change ?? [])) ?? judgmentRefusal(at, review, spec);
	if (refusal !== undefined) {
		return { met: false, refusal };
	}
	const run = (writer.record.criteriaRuns ?? []).find((one) => one.tip === place.tip);
	const passed = review?.record.review?.verdict === "PASS" ? review : undefined;
	const pass = passed === undefined ? undefined : { id: passed.id, candidate: candidateOf(passed) };
	return { met: true, evidence: { run, pass } };
}

/** The place of a reading with the job's repository and the newest writing record on its branch. */
type At = LandPlace & { readonly repository: string; readonly writer: Held };

/** The newest of `records` by `startOrder`, the later start, then the later id; undefined for none. */
function newest(records: readonly Held[]): Held | undefined {
	let found: Held | undefined;
	for (const held of records) {
		if (found === undefined || startOrder(held.record) > startOrder(found.record)) {
			found = held;
		}
	}
	return found;
}

/** The first 12 characters of the commit `sha`, as a refusal names a commit. */
function short(sha: string): string {
	return sha.slice(0, 12);
}

/**
 * The refusal of the run at the tip (A-031 (7)), RUN_NOT_PASSED, or undefined when it counts as passed: it passed, or is
 * `not run` only for a change that touches only `spec/` with every other result passed (`countsAsPassed`, D-243 (5)); a
 * record of no ticket that holds no run needs none (D-243 (7)). A failed run names each failed ID with its command, its
 * end and the tail the record holds (A-031 (8)), and has the writing job change its branch in `next` with an
 * instruction code builds from those IDs, in the words a review's spawn refuses it with (`failedRunText`,
 * `repairCommand`), cut to the lead's word limit for a worker's spawn (`failedRunNote`); a run that has not ended, and
 * a writing job that has not ended, name the land again, whose wake comes; a run not run, and none at the tip of a
 * finished job, show the job, and say what ends it done at its tip again, which Limen then runs (`runRepair`), a run
 * not run after the step its reason gives first, which `next` names then (`notRunStep`, R-085 Change 5).
 */
function runRefusal(at: At): Refusal | undefined {
	const { id, jobDir, record } = at.writer;
	const runs = record.criteriaRuns ?? [];
	if (record.ticket === undefined && runs.length === 0) {
		return undefined;
	}
	const run = runs.find((one) => one.tip === at.tip);
	if (run !== undefined && countsAsPassed(run)) {
		return undefined;
	}
	const of = `Limen's run of the criteria of job ${id} at ${short(at.tip)}, the commit this land merges,`;
	const show = limenCommand("show", { positionals: [id] });
	const { fix, rerun } = runRepair(at);
	if (run?.outcome === "failed") {
		const { lines, instruction } = failedRunText(jobDir, run, record.criteria);
		return refused(
			"RUN_NOT_PASSED",
			[`land refused: ${of} failed, and ${ONLY_PASSED}; ${fix}:`, criteriaLineWithReason(run), ...lines].join("\n"),
			repairCommand(id, record, instruction, failedRunNote(run, record.criteria, show)),
		);
	}
	if (run?.outcome === "pending") {
		const wait = "the job's wake comes once it ends, so run this land again then";
		return refused("RUN_NOT_PASSED", `land refused: ${of} has not ended, and ${ONLY_PASSED}; ${wait}`, at.again);
	}
	if (run !== undefined) {
		const step = notRunStep(at, run, rerun);
		const head = `land refused: ${of} is not run, and ${ONLY_PASSED}; ${step?.text ?? rerun}:`;
		return refused("RUN_NOT_PASSED", [head, criteriaLineWithReason(run)].join("\n"), step?.next ?? show);
	}
	if (!isTerminal(record.state)) {
		const wait = "its wake comes once it ends, so run this land again then";
		const why = `job ${id} is ${record.state}, and Limen runs a ticket's criteria once its job ends done`;
		return refused("RUN_NOT_PASSED", `land refused: ${why}; ${ONLY_PASSED}, and ${wait}`, at.again);
	}
	const why =
		record.state === "done"
			? `it holds no run at ${short(at.tip)}, the commit this land merges: its branch moved after its run, or it ended before Limen ran a ticket's criteria`
			: `it ended ${record.state}, and Limen runs a ticket's criteria only when its job ends done`;
	return refused(
		"RUN_NOT_PASSED",
		`land refused: job ${id} has no passed run, since ${why}; ${ONLY_PASSED}, and ${rerun}`,
		show,
	);
}

/** A step a refusal names before the run again, and the command of it that the refusal's `next` names. */
type Step = { readonly text: string; readonly next: string };

/**
 * The step the reason of the run `run` at the tip of `at`, not run, gives before `rerun` ends the writing job done at
 * its tip again (R-085 Change 5, R-188 open point 3), since a continuation runs the same commands again: a Check whose
 * command the run refused, which sets PATH or names the account's home, is changed in the ticket and committed with
 * `limen ticket commit`, its `next`; the gate's command, refused or unset, the owner changes or sets in the limits file
 * through the owner channel, with the ready request for it in `next` when no Check needs a change (T-21 (1)). Undefined
 * for any other reason, whose step is `rerun` alone.
 */
function notRunStep(at: At, run: CriteriaRun, rerun: string): Step | undefined {
	const { refused: ids, noGate } = notRunCauses(run);
	const steps = [checkStep(at.writer.record, ids), gateStep(ids.includes(GATE_ID), noGate)].flatMap((step) =>
		step === undefined ? [] : [step],
	);
	const [first] = steps;
	if (first === undefined) {
		return undefined;
	}
	const text = steps.map((step) => step.text).join("; and ");
	const held = steps.length === 1 ? "it" : "both";
	return { text: `${text}; once the published copy holds ${held}, ${rerun}`, next: first.next };
}

/**
 * What the Checks of the ticket of `record` whose commands a run refused, of `ids`, take before a run again: their
 * change in the ticket, which `limen ticket commit` commits; none when no Check of the ticket was refused.
 */
function checkStep(record: JobRecord, ids: readonly string[]): Step | undefined {
	const checks = ids.filter((id) => id !== GATE_ID);
	const code = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	if (checks.length === 0 || code === undefined) {
		return undefined;
	}
	const commit = limenCommand("ticket commit", { positionals: [code] });
	const [which, rule] =
		checks.length === 1 ? ["Check", "it sets no PATH and names"] : ["Checks", "they set no PATH and name"];
	const change = `change the ${which} of ${checks.join(", ")} in ticket ${code} so that ${rule} no home`;
	return { text: `${change}, and commit the ticket with ${commit}`, next: commit };
}

/** Why a land waits for the owner's gate command, the part of the owner's request that says what goes on without it. */
const GATE_WITHOUT = `no land of this project merges, since every criteria run records ${GATE_ID} not run`;

/**
 * What the gate's command takes before a run again, the owner's step through the owner channel with the ready request
 * for it (T-21 (1)): the change of a command the run refused, `refusedGate`, or the setting of one the limits file does
 * not set, `noGate`; none for any other reason.
 */
function gateStep(refusedGate: boolean, noGate: boolean): Step | undefined {
	const channel = "through the owner channel's land-owner";
	if (refusedGate) {
		const need = `a gateCommand in ${PROJECT_LIMITS} that sets no PATH and names no home`;
		const question = "Do you change gateCommand so that it sets no PATH and names no home?";
		return {
			text: `the owner changes gateCommand in ${PROJECT_LIMITS} so that it sets no PATH and names no home, ${channel}`,
			next: ownerRequest({ need, without: GATE_WITHOUT, question }),
		};
	}
	if (noGate) {
		const need = `gateCommand, ${GATE_EXPECTED}, set in ${PROJECT_LIMITS}`;
		const question = "Which command is this project's gate (gateCommand)?";
		return {
			text: `the owner sets gateCommand, ${GATE_EXPECTED}, in ${PROJECT_LIMITS} ${channel}`,
			next: ownerRequest({ need, without: GATE_WITHOUT, question }),
		};
	}
	return undefined;
}

/**
 * What a refusal of the run at the tip of `at` says mends it: `fix`, for a failed run, the continuation of the writing
 * job that makes each failed ID pass, and `rerun`, for a run not run or none at the tip, the continuation that ends the
 * job done at its tip again, which Limen then runs. A writing job no engine runs has no continuation, so a new worker of
 * its ticket that takes over the branch does either in its place (`takeOver`, R-205 Decision 6).
 */
function runRepair(at: At): { readonly fix: string; readonly rerun: string } {
	const { id, record } = at.writer;
	const worker = takeOver(record);
	const fix = failedRunFix(id, record, at.branch);
	if (worker === undefined) {
		return { fix, rerun: `limen continue ${id} "instruction" ends the job done at its tip, which Limen then runs` };
	}
	const newWorker = `a new worker of ticket ${worker.code}`;
	return {
		fix,
		rerun: `${noContinuation(id)} ends it done again: ${worker.spawn} starts ${newWorker} that takes over ${at.branch} and ends done at its tip, which Limen then runs`,
	};
}

/**
 * What makes each failed ID of the run of the writing job `id`, of `record`, on `branch` pass, as a refusal of that run
 * says it: the job's continuation, or for a job no engine runs a new worker of its ticket that takes over the branch
 * (`takeOver`, R-205 Decision 6). Land's RUN_NOT_PASSED and a review's spawn's CRITERIA_FAILED say it (R-206 Change 8).
 */
export function failedRunFix(id: string, record: JobRecord, branch: string): string {
	const worker = takeOver(record);
	if (worker === undefined) {
		return "continue the job to make each failed ID pass, and its done end runs them again";
	}
	const newWorker = `a new worker of ticket ${worker.code}`;
	return `${noContinuation(id)} makes each failed ID pass: ${newWorker} takes over ${branch} and makes each pass, and its done end runs them again`;
}

/**
 * The refusal of the newest review on the branch, `review` (A-013), or undefined when it lets the land pass. The newest
 * review governs whatever the change (D-243 (2), R-071 review round 1 (2)): a FAIL refuses, since the coordinator cannot
 * override a FAIL (REVIEW_FAILED), and so does a review with no verdict (NO_VERDICT, A-013 V1), as one that has not
 * ended may still give a FAIL. For a change that touches only `spec/`, `change` undefined, no review, or a PASS at any
 * commit, needs nothing more (A-013 V2, D-224 (2)). Otherwise, with `change` the branch's change since its merge base
 * with main: no review (NO_REVIEW); a PASS at another commit than the tip, unless what changed from it touches only
 * `spec/` (D-152), REVIEW_NOT_AT_TIP (A-013 V3).
 */
function reviewRefusal(at: At, review: Held | undefined, change: readonly string[] | undefined): Refusal | undefined {
	const verdict = review?.record.review?.verdict ?? null;
	if (review !== undefined && verdict === "FAIL") {
		return failedRefusal(at, review);
	}
	if (review !== undefined && verdict === null) {
		return noVerdictRefusal(at, review);
	}
	if (change === undefined) {
		return undefined;
	}
	if (review === undefined) {
		const tip = short(at.tip);
		return refused(
			"NO_REVIEW",
			`land refused: no review of ${at.branch} is recorded, and ${reviewDue(change, tip)}, so it lands only on a PASS at the commit it merges, ${tip}; review that commit`,
			reviewOfTip(at),
		);
	}
	return notAtTipRefusal(at, review);
}

/**
 * NO_VERDICT for the newest review `review`, which holds no verdict (A-013 V1): one that has not ended names the land
 * again, since its wake comes once it ends and a land before then would skip the FAIL it may give; one that ended with
 * none names Limen's reason and the review of the tip.
 */
function noVerdictRefusal(at: At, review: Held): Refusal {
	const of = `the newest review of ${at.branch}, job ${review.id},`;
	const { state } = review.record;
	if (!isTerminal(state)) {
		return refused(
			"NO_VERDICT",
			`land refused: ${of} is ${state} and holds no verdict yet; its wake comes once it ends, so run this land again then`,
			at.again,
		);
	}
	const reason = review.record.review?.reason;
	const ended = `ended ${state} with no verdict${reason === undefined ? "" : `: ${reason}`}`;
	return refused(
		"NO_VERDICT",
		`land refused: ${of} ${ended}; a review with no verdict lets no land pass, so review the commit it merges, ${short(at.tip)}`,
		reviewOfTip(at),
	);
}

/**
 * REVIEW_NOT_AT_TIP for the newest review `review`, a PASS of a change outside `spec/` (A-013 V3), or undefined when it
 * is at the tip, or at a commit from which only `spec/` changed (D-152, D-243 (3)): a PASS whose record names no
 * commit, as an older record, is at none.
 */
function notAtTipRefusal(at: At, review: Held): Refusal | undefined {
	const candidate = candidateOf(review);
	if (candidate === at.tip) {
		return undefined;
	}
	const tip = short(at.tip);
	const of = `the newest review of ${at.branch}, job ${review.id},`;
	if (candidate === undefined) {
		return refused(
			"REVIEW_NOT_AT_TIP",
			`land refused: ${of} is a PASS at no recorded commit, and a land needs a PASS at the commit it merges, ${tip}; review that commit`,
			reviewOfTip(at),
		);
	}
	const since = holdsCommit(at.repository, candidate) ? changedPaths(at.repository, candidate, at.tip) : undefined;
	if (since !== undefined && onlySpec(since)) {
		return undefined;
	}
	return refused(
		"REVIEW_NOT_AT_TIP",
		`land refused: ${of} is a PASS at ${short(candidate)}, and this land merges ${tip}, ${movedSince(since)}; a new commit needs a new review, so review ${tip}`,
		reviewOfTip(at),
	);
}

/** The commit the review `review` read, its candidate; undefined for a record that names none, as an older one. */
function candidateOf(review: Held): string | undefined {
	const { candidate } = review.record;
	return candidate === null || candidate === "" ? undefined : candidate;
}

/** Where the verdict of `review` stands, as a refusal names it: at its candidate's commit, or at no recorded commit. */
function verdictAt(review: Held): string {
	const candidate = candidateOf(review);
	return candidate === undefined ? "at no recorded commit" : `at ${short(candidate)}`;
}

/**
 * Why a change that is not of `spec/` alone needs a review, as NO_REVIEW says it: `change`, the branch's change since
 * its merge base with main, names a path outside `spec/`, or names none, as when git gives no merge base to read. The
 * job chose the path, so it is named escaped (`shownField`): one with a newline cannot add a line to what the
 * coordinator reads (z. 16, R-054 Decision 5).
 */
function reviewDue(change: readonly string[], tip: string): string {
	const outside = outsideSpec(change);
	return outside === undefined
		? `git gives no change of spec/ alone from its merge base with main to ${tip}`
		: `its change touches ${shownField(outside)} outside spec/`;
}

/**
 * What changed from a PASS's commit to the tip, as REVIEW_NOT_AT_TIP says it: `since`, the paths between them, names
 * one outside `spec/`, escaped as `reviewDue` names one, or none, or is undefined for a commit the repository no longer
 * holds.
 */
function movedSince(since: readonly string[] | undefined): string {
	if (since === undefined) {
		return "and the repository no longer holds the PASS's commit";
	}
	const outside = outsideSpec(since);
	return outside === undefined
		? "a new commit with no change from the PASS's"
		: `whose change from the PASS's commit touches ${shownField(outside)} outside spec/`;
}

/**
 * REVIEW_FAILED for the newest review `review`, a FAIL: at the tip, its findings are fixed by a continuation of the
 * writing job once Limen filed the review on main (R-070, `filedOnMain`), whose task names that file on a line of
 * its own (R-183), so the instruction names the review alone (R-185 Decision (4)), else `limen show` prints them, and a
 * writing job no engine runs has no continuation, so a new worker of its ticket takes over the branch (`takeOver`); at
 * an older commit, the branch moved since, so a review of the tip is due, and so it is for a FAIL whose record names no
 * commit.
 */
function failedRefusal(at: At, review: Held): Refusal {
	const candidate = candidateOf(review);
	const head = `land refused: the newest review of ${at.branch}, job ${review.id}, is a FAIL ${verdictAt(review)}, and no land overrides a FAIL`;
	if (candidate === undefined) {
		return refused("REVIEW_FAILED", `${head}; review the commit this land merges, ${short(at.tip)}`, reviewOfTip(at));
	}
	if (candidate !== at.tip) {
		return refused(
			"REVIEW_FAILED",
			`${head}; the branch moved to ${short(at.tip)} since, so review that commit`,
			reviewOfTip(at),
		);
	}
	const worker = takeOver(at.writer.record);
	if (worker !== undefined) {
		return takenOverRefusal("REVIEW_FAILED", head, review, { writer: at.writer.id, branch: at.branch, worker });
	}
	const findings = filedOnMain(review.record.filing);
	const writer = at.writer.id;
	if (findings !== undefined) {
		return refused(
			"REVIEW_FAILED",
			`${head}; fix its blocking findings, filed as ${findings}, in a continuation of job ${writer}, then review the new tip`,
			limenCommand("continue", { positionals: [writer, `Address the blocking findings of review ${review.id}.`] }),
		);
	}
	return refused(
		"REVIEW_FAILED",
		`${head}; read its blocking findings with limen show ${review.id} --result, fix them in a continuation of job ${writer}, then review the new tip`,
		limenCommand("show", { positionals: [review.id], flags: ["--result"] }),
	);
}

/**
 * The worker spawn of the ticket of the writing job `record`, with `flags`, that takes over its branch in place of a
 * continuation, for a job no engine runs, a group's land job, which no continue resumes, since it holds no worktree
 * (JOB_NO_WORKTREE): a worker of a ticket takes over the branch of the ticket's newest finished job with unlanded work
 * (R-181 Decision (2), R-205 Decisions 5 and 6). Undefined for a job an engine runs, which its continuation repairs, and
 * for one of no ticket, which no worker of a ticket's number takes over. Every refusal of land and continue that would
 * name a continuation of the job names this spawn in its place.
 */
export function takeOver(record: JobRecord, flags: readonly string[] = []): TicketSpawn | undefined {
	return jobRole(record.role ?? "worker")?.engine === false ? ticketSpawn("worker", record, flags) : undefined;
}

/**
 * The command that changes the branch of the writing job `id`, of `record`, by `instruction`: its continuation, or for
 * a job no engine runs the worker spawn that takes over its branch with `note` as its lead (`takeOver`, `--note`,
 * T-07), as a continuation's task is its instruction (R-205 Decision 6). `note` is the instruction unless the caller
 * gives one that keeps to the lead's word limit (`failedRunNote`, R-205 Decision 8).
 */
export function repairCommand(id: string, record: JobRecord, instruction: string, note = instruction): string {
	return takeOver(record, ["--note", note])?.spawn ?? limenCommand("continue", { positionals: [id, instruction] });
}

/** Why no continuation repairs the writing job `id`, which no engine runs, as a refusal says it (`takeOver`). */
export function noContinuation(id: string): string {
	return `no engine runs job ${id}, so no continuation of it`;
}

/** The branch of a writing job no engine runs, `writer`, that `worker`, a new worker of its ticket, takes over. */
type TakenOver = { readonly writer: string; readonly branch: string; readonly worker: TicketSpawn };

/**
 * `code`, headed `head`, for a FAIL, `review`, at the tip of a branch whose writing job no engine runs (`takeOver`): a
 * new worker of its ticket takes over the branch and fixes the findings. Its task names the review once Limen filed it
 * on main (R-183), so with the file the worker's spawn is `next`; before then `limen show` prints the findings, and the
 * message names the spawn after the filing, since a worker's spawn waits for it (FINDINGS_NOT_FILED). Land's
 * REVIEW_FAILED and continue's REVIEW_GIVEN of the reviewer give it (R-205 Decisions 5 and 6).
 */
export function takenOverRefusal(
	code: "REVIEW_FAILED" | "REVIEW_GIVEN",
	head: string,
	review: { readonly id: string; readonly record: Pick<JobRecord, "filing"> },
	{ writer, branch, worker }: TakenOver,
): Refusal {
	const of = `${noContinuation(writer)} fixes`;
	const newWorker = `a new worker of ticket ${worker.code}`;
	const fix = `takes over ${branch} and fixes them, then review the new tip`;
	const findings = filedOnMain(review.record.filing);
	if (findings !== undefined) {
		return refused(
			code,
			`${head}; ${of} its blocking findings, filed as ${findings}: ${newWorker} ${fix}`,
			worker.spawn,
		);
	}
	const show = limenCommand("show", { positionals: [review.id], flags: ["--result"] });
	const after = `once they are filed on main, ${worker.spawn} starts ${newWorker} that ${fix}`;
	return refused(code, `${head}; read its blocking findings with ${show}; ${of} them: ${after}`, show);
}

/**
 * The refusal of a PASS, the newest review `review`, that answers no `met` for a Judgment ID of the landed job's
 * criteria (JUDGMENT_NOT_MET, D-243 (4)), compared by ID, its carried `met`s among its answers (T-06): a missing answer
 * counts as not met (A-031 (4)). None for a change that touches only `spec/` (D-224 (2)), for no PASS, which the review's
 * refusal reads, and for a job whose record holds no Judgment.
 */
function judgmentRefusal(at: At, review: Held | undefined, spec: boolean): Refusal | undefined {
	const answers = review?.record.review;
	if (spec || review === undefined || answers?.verdict !== "PASS") {
		return undefined;
	}
	const met = new Set(answers.answers.flatMap(({ id, answer }) => (answer === "met" ? [id] : [])));
	const judgments = (at.record.criteria ?? []).filter((criterion) => criterion.kind === "judgment");
	const unmet = judgments.map(({ id }) => id).filter((id) => !met.has(id));
	if (unmet.length === 0) {
		return undefined;
	}
	const named = unmet.join(", ");
	return refused(
		"JUDGMENT_NOT_MET",
		`land refused: the PASS of job ${review.id} ${verdictAt(review)} answers no met for ${named} of the criteria of job ${at.id}, and a land needs every Judgment met; review the commit it merges, ${short(at.tip)}`,
		reviewOfTip(at),
	);
}

/** The spawn of a reviewer of the tip of the land at `at` (`tipReview`). */
function reviewOfTip(at: At): string | null {
	return tipReview(at.record, at.tip);
}

/**
 * The spawn of a reviewer of `tip`, the tip of the job of `record`, by its ticket's number (R-181), which reviews the
 * branch of the ticket's newest finished job with unlanded work, pinned to the tip by `--head`, so a branch that moves
 * before it starts refuses it; null for a job of no ticket, since only a ticket's number names a reviewer's spawn. A
 * land's refusal names it, and so does `limen group land` for the job it makes (R-205).
 */
export function tipReview(record: Pick<JobRecord, "ticket" | "repo">, tip: string): string | null {
	return ticketSpawn("reviewer", record, ["--head", tip])?.spawn ?? null;
}

/** A spawn by a ticket's number: the number, and the spawn's command line. */
export type TicketSpawn = { readonly code: string; readonly spawn: string };

/**
 * The spawn of a `role` of the ticket of the job of `record` by the ticket's number (R-181), with `flags` and the
 * record's workspace repository; undefined for a job of no ticket, since only a ticket's number names such a spawn.
 */
function ticketSpawn(
	role: "reviewer" | "worker",
	record: Pick<JobRecord, "ticket" | "repo">,
	flags: readonly string[],
): TicketSpawn | undefined {
	const code = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	if (code === undefined) {
		return undefined;
	}
	const repo = record.repo ? ["--repo", record.repo] : [];
	return { code, spawn: limenCommand("spawn", { positionals: [role, code], flags: [...flags, ...repo] }) };
}
