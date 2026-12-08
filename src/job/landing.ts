// The land of a done job (A-021, T-26 (2)): an operation of the runner (T-38) whose apply takes three steps, each
// recorded in the job's record once it holds (R-103): `merged`, the merge onto the checked-out branch of the branch's
// commit that land's conditions over the records (src/job/land-conditions.ts, R-071), the refusal of owner files
// (R-054) and of a change of the board (R-165), the board check of main, the ticket check, the test-line cap and the
// refusals of its ticket close read (R-055, Decision 9), with the `landed` marker (A-002) and where the target was when
// it merged (R-055);
// `closed`, the close of the job's active ticket that `limen ticket done` makes, the one its record names (R-071),
// under the same lock (R-037), with the trailer `Limen-Command: land <id>` and each ticket's generated `outcome.md`,
// which holds the merge, what land's conditions read, the ticket's review rounds, the job's commits and the
// coordinator's `--note` (src/spec/ticket-outcome.ts, R-065 Change 6, A-070); and `cleaned`, the delete of the branch
// it merged with its worktree, and the close of the job's Herdr tabs. A job whose record names a ticket outside
// `active/` refuses before the merge, since its close could not close it (A-070, R-065 Change 7).
// A land run again goes on from the first step its record does not hold and never merges twice. Land asks nothing, in a
// terminal or out of it: code decides it from its conditions (A-012, G3). The module also writes the `landed` marker
// that `limen ticket done` writes on the finished jobs of the tickets it closed. Its text goes to `out`.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { shownField } from "../boundary.ts";
import { transport } from "../config.ts";
import { closeJobTabs } from "../integrations/herdr.ts";
import { limitValue } from "../limit-registry.ts";
import { type Checked, type Operation, STATE_CHANGED, type StateView, validated } from "../operation.ts";
import { type CommandText, failureOf, isRefusal, LimenError, type Refusal, refused } from "../outcome.ts";
import { type OwnerRequest, ownerRequest } from "../owner/request.ts";
import { limenCommand } from "../parser.ts";
import { commandTrailer, heldAmong } from "../project/coverage-rule.ts";
import {
	abortMerge,
	branchTip,
	changedPaths,
	commitList,
	commitParents,
	commitsNotIn,
	currentBranch,
	dirtyPaths,
	firstParent,
	followCommit,
	gitText,
	headCommit,
	headHistory,
	holdsCommit,
	isAncestor,
	isGitRepository,
	limenRoot,
	mergeCommit,
	mergePaths,
	shortCommit,
	stagedAgainst,
	unlandedBranches,
	workspaceRepository,
} from "../project/git.ts";
import { limitsFile, PLANT_LIMITS, plantLimits } from "../project/limits.ts";
import { isOwnerPath } from "../project/owner-files.ts";
import { heldBranch, heldNames } from "../project/replaying.ts";
import { deleteLandedBranches, keptLine } from "../runtime/pruning.ts";
import { BOARD } from "../spec/board.ts";
import {
	checkoutBehind,
	closeOperation,
	closingCodes,
	isClosingSubject,
	landClosingCommitOf,
	landReason,
	planTicketClose,
	stayedLine,
	type TicketClose,
	type TicketsClosed,
} from "../spec/lanes.ts";
import { checkBoard, landTicketCheck } from "../spec/ticket-check.ts";
import { type LandFacts, landedOutcome } from "../spec/ticket-outcome.ts";
import { laneFolders } from "../spec/tickets.ts";
import { isTerminal, jobFeatures, recordedBranch } from "./job.ts";
import { type LandEvidence, type LandPlace, landReading } from "./land-conditions.ts";
import { dayOnlyTime, type JobRecord, type LandClosed, type Landed, textFile, writeMarker } from "./record.ts";
import { type JobArgument, resolveJob } from "./reference.ts";
import { ticketNumberOf, ticketRounds } from "./rounds.ts";
import { hasWork, type JobReader, jobStandings } from "./unlanded.ts";

/**
 * What `limen land` was asked: the job, the tickets kept open, the branch, the coordinator's note for the closed
 * tickets' `outcome.md`, and the call's own command line, the `next` of every refusal that a run again mends and of
 * every failed step, and that line without the note (`withoutNote`), the `next` of a note that no close would write.
 */
export type LandRequest = {
	readonly query: JobArgument;
	readonly keepOpen: boolean;
	readonly onto: string | undefined;
	readonly note: string | undefined;
	readonly again: string;
	readonly withoutNote: string;
};

/** The most words of a coordinator's note in an outcome, as of a spawn's note (T-07). */
const NOTE_WORDS = limitValue("note-words");

/**
 * The tests' injection point (D-029), as `StopSteps` is for stop: `checked` runs after land's checks and before its
 * lock, where a process still writing in the job's worktree, or a review's end, can change what the checks read.
 * Limen's own callers never pass it, and no setting does (T-03).
 */
export type LandInjection = { readonly checked?: () => Promise<void> };

/**
 * The steps of a land that a job's record holds (R-103): `merged` is the `landed` marker, and `older` says that the
 * record holds it with no `land`, as an older land, `limen ticket done` or the migration wrote it, whose later steps are
 * found from Git (D-096 (3) (g)); `closed` and `cleaned` are the fields of `land`.
 */
type Steps = {
	readonly merged: Landed | undefined;
	readonly older: boolean;
	readonly closed: LandClosed | undefined;
	readonly cleaned: boolean;
};

/** The steps the record `record` holds. */
function stepsOf(record: JobRecord | undefined): Steps {
	return {
		merged: record?.landed,
		older: record?.landed !== undefined && record.land === undefined,
		closed: record?.land?.closed,
		cleaned: record?.land?.cleaned !== undefined,
	};
}

/** What land's validate decided: the job, its repository, the branch it merges onto, and the steps left to take. */
type LandPlan = {
	readonly id: string;
	readonly jobDir: string;
	readonly root: string;
	readonly repository: string;
	/** The job's branch, empty for a record with none, whose `cleaned` step has no branch to delete. */
	readonly branch: string;
	/**
	 * The commit of `branch` that the merge's checks read and the merge takes, resolved once (R-055, Decision 9); empty
	 * once the record holds the `merged` step, when nothing merges.
	 */
	readonly tip: string;
	readonly target: string;
	readonly steps: Steps;
	/** The uncommitted paths of the checkout beside the merge, whose presence aborts a merge git stops. */
	readonly dirty: readonly string[];
	/** The features whose active tickets the `closed` step closes; undefined with `--keep-open`. */
	readonly features: readonly string[] | undefined;
	/** The job's commits as its record holds them, which each closed ticket's `outcome.md` lists. */
	readonly commits: readonly string[];
	/**
	 * What each closed ticket's `outcome.md` says of the land beside its merge and its commits; undefined with
	 * `--keep-open`, as `features`, and once the record holds the `closed` step.
	 */
	readonly closing: ClosingFacts | undefined;
};

/**
 * What a land's close writes into the `outcome.md` of the one ticket its record names (A-070, D-243 (16)): what land's
 * conditions read at the commit it merged, and the ticket's count of review rounds then; a land run again after its
 * merge reads no condition, and its count may be unknown (`closingAgain`).
 */
type ClosingFacts = Pick<LandFacts, "evidence" | "rounds">;

/**
 * Lands the done job `request.query` names, or goes on with its land from the first step its record does not hold. It
 * asks nothing, in a terminal or out of it (A-012): the lines of its checks, the uncommitted files, the ticket check's
 * warnings and the test-line cap, go to `out` as they come, and a refusal follows them. A land whose record holds every
 * step changes nothing and says so in one line. A step that fails keeps its class and code, and its `next` is the
 * land's own command line, which goes on from there (D-096 (3) (d)). `inject` is the tests' alone.
 */
export async function landJob(
	request: LandRequest,
	cwd: string,
	out: CommandText,
	inject: LandInjection = {},
): Promise<void> {
	const checked = await validated(landOperation(request, cwd, out));
	const { plan } = checked;
	const { steps } = plan;
	if (steps.merged !== undefined && steps.closed !== undefined && steps.cleaned) {
		out.line(stepsLine(plan.id, steps.merged, steps.closed));
		return;
	}
	await inject.checked?.();
	try {
		await checked.apply();
	} catch (error) {
		throw failedStep(error, request.again);
	}
}

/**
 * The operation of `limen land` (T-38): validate reads the record and the steps it holds, and makes the merge's checks
 * while `merged` is not recorded (D-096 (3) (c)); apply runs under the land lock of the job, `<jobDir>/.land`, which it
 * takes before every other lock it takes (R-103, Decision 2), after the runner read the steps again, so a land that
 * another one went on with meanwhile ends in STATE_CHANGED before its first write.
 */
function landOperation(request: LandRequest, cwd: string, out: CommandText): Operation<LandPlan, void> {
	return {
		validate: async (view) => {
			if (transport("LIMEN_GROUP_ID")) {
				throw refused("LAND_IN_GROUP", "group members cannot land; the owner-facing lead owns landing");
			}
			checkNote(request.note);
			const { id, jobDir } = await resolveJob(cwd, request.query, "control");
			const steps = await view.hold(`the recorded steps of the land of job ${id}`, async () =>
				stepsOf(await view.record(jobDir)),
			);
			const record = await view.record(jobDir);
			const root = limenRoot(cwd);
			const repository = record?.repo ? workspaceRepository(root, record.repo) : root;
			const job = { id, jobDir, root, repository, commits: record?.commits ?? [] };
			if (steps.merged === undefined) {
				return { ...job, steps, ...(await mergeChecks(view, job, record, request, out)) };
			}
			const branch = record?.branch ?? "";
			const features = request.keepOpen ? undefined : recordedTickets(record);
			let closing: ClosingFacts | undefined;
			if (steps.closed === undefined) {
				checkNoteClose(request, features);
				closing = features === undefined ? undefined : await closingAgain(root, features, view, out);
			}
			const target = currentBranch(repository);
			return { ...job, branch, tip: "", target, steps, dirty: [], features, closing };
		},
		lock: (plan) => ({ file: join(plan.jobDir, ".land") }),
		apply: async (plan) => {
			const merged = plan.steps.merged ?? (await mergeStep(plan, out));
			if (plan.steps.closed === undefined) {
				await closeStep(plan, merged, request, out);
			}
			if (!plan.steps.cleaned) {
				await cleanStep(plan, out);
			}
		},
		again: request.again,
	};
}

/** The job a land names: its id and folder, the project's root, the job's repository and its commits. */
type LandingJob = Pick<LandPlan, "id" | "jobDir" | "root" | "repository" | "commits">;

/**
 * What the outcome of the tickets `features` says of a land run again after its merge, whose close nothing it reads
 * for the outcome may stop, since the merge is written (R-185 review round 1, F1). It reads no land condition, as it
 * makes no check of the merge (D-096 (3) (c)), so the outcome says the run that merged read them
 * (src/spec/ticket-outcome.ts); after the merge the branch's tip no longer shows them, and a change only in `spec/`
 * reads as none there. Its count of the ticket's rounds that a record or the records' folder stops with a failure of
 * class environment, a record that does not read (BAD_DATA) among them, says the rounds are unknown, and the failure
 * goes beside the land's result with its remedy (T-01).
 */
async function closingAgain(
	root: string,
	features: readonly string[],
	reader: JobReader,
	out: CommandText,
): Promise<ClosingFacts> {
	try {
		return { evidence: undefined, rounds: await roundsOf(root, features, reader) };
	} catch (error) {
		if (!(error instanceof LimenError && error.class === "environment")) {
			throw error;
		}
		out.diagnostic(`land: the outcome of ${features.join(", ")} says its rounds are unknown: ${error.message}`);
		return { evidence: undefined, rounds: undefined };
	}
}

/**
 * The count of review rounds of the one ticket `features` names, the one the job's record names (`recordedTickets`),
 * through `reader`, as spawn counts it (src/job/rounds.ts); 0 for none, whose land closes no ticket.
 */
async function roundsOf(root: string, features: readonly string[], reader: JobReader): Promise<number> {
	const [code] = features;
	return code === undefined ? 0 : await ticketRounds(root, code, reader);
}

/**
 * Refuses a coordinator's note of no word or of more than `NOTE_WORDS` words (BAD_NOTE), before anything is read: the
 * note is part of the closed tickets' `outcome.md`, and T-07 bounds a note to the same words.
 */
function checkNote(note: string | undefined): void {
	if (note === undefined) {
		return;
	}
	const words = note.trim() === "" ? 0 : note.trim().split(/\s+/).length;
	if (words === 0 || words > NOTE_WORDS) {
		throw refused(
			"BAD_NOTE",
			`land --note takes 1 to ${NOTE_WORDS} words for the closed ticket's outcome.md, and this note has ${words} words; shorten it`,
		);
	}
}

/**
 * Refuses a note that no close would write (NOTE_WITHOUT_CLOSE): with `--keep-open`, or for a job whose record names
 * no ticket, the land closes none, so the note would vanish (T-01); its `next` is the same land without the note.
 */
function checkNoteClose(request: LandRequest, features: readonly string[] | undefined): void {
	if (request.note === undefined || (features !== undefined && features.length > 0)) {
		return;
	}
	const why = features === undefined ? "--keep-open keeps its tickets open" : "the job's record names no ticket";
	throw refused(
		"NOTE_WITHOUT_CLOSE",
		`land --note goes into the outcome.md of the tickets the land closes, and this land closes none: ${why}; land without the note`,
		request.withoutNote,
	);
}

/**
 * The checks that guard the merge, while the record holds no `merged` step (D-096 (3) (c), T-38 (1)): a done job with
 * a branch and a base, the checked-out branch as the target, no staged change, commits to land, no uncommitted file the
 * merge changes, no commit a hold moved off the target, the conditions the records hold of the commit it merges (a
 * passed run, a PASS and every Judgment met, `checkLandConditions`, R-071), no owner file and no board the merge
 * changes, the board of the target's HEAD as its ticket folders generate it (A-072), the strict ticket check, the
 * test-line cap, and, unless `--keep-open`, the close's own refusals. A land run again after its merge makes none of
 * them, so it goes on whatever the records say since (R-184 review note 5). The branch's commit is resolved once, as a
 * held fact, and every check and the merge take that commit, so a process still writing in the done job's worktree
 * cannot add a commit that no check read: one added before the land's lock ends the land in STATE_CHANGED, and one
 * added after it is not merged (R-055, Decision 9). A refusal that a run again mends once the checkout is changed names
 * the land's own call as `next`.
 */
async function mergeChecks(
	view: StateView,
	job: LandingJob,
	record: JobRecord | undefined,
	request: LandRequest,
	out: CommandText,
): Promise<Pick<LandPlan, "branch" | "tip" | "target" | "dirty" | "features" | "closing">> {
	const { id, root, repository } = job;
	if (record?.state !== "done") {
		throw refused("JOB_NOT_DONE", `job ${id} is ${record?.state || "missing"}; land requires a done job`);
	}
	const { branch, base } = recordedBranch(id, record);
	const target = landTarget(repository, request.onto, branch, request.again);
	const tip = await view.hold(`the commit of ${branch}`, () => branchTip(repository, branch));
	await view.hold(`the staged files of ${repository} and the uncommitted files the merge changes`, () =>
		checkCheckoutBeside(repository, target, tip, request.again),
	);
	// The commits between the base and the held commit cannot change, so this read needs no hold of its own.
	if (tip === undefined || !commitList(repository, base, tip)) {
		throw refused("NOTHING_TO_LAND", `job ${id} has no commits to land`);
	}
	await view.hold(`the held commits ${branch} reaches and ${target} does not`, () =>
		checkHeldCommits(repository, { id, branch, tip, target }),
	);
	const place = { root, id, record, branch, tip, again: request.again };
	const held = `the run, the review and the Judgments the records hold for ${branch} at ${tip.slice(0, 12)}`;
	const evidence = await view.hold(held, () => checkLandConditions(view, place));
	await view.hold(`the owner files the merge of ${branch} changes`, () => checkOwnerFiles(repository, branch, tip));
	await view.hold(`the board the merge of ${branch} changes`, () => checkBranchBoard(repository, id, tip));
	const dirty = dirtyPaths(repository).paths;
	if (dirty.length) {
		out.line(
			`land: ${dirty.length} uncommitted file${dirty.length === 1 ? "" : "s"} in ${repository} stay untouched; none is in this merge`,
		);
	}
	await view.hold(`the board of ${root}`, () => checkBoard(root));
	await checkLandGates(repository, root, { branch, tip }, id, out, request.again);
	const features = request.keepOpen ? undefined : await closingTickets(root, id, record, request.again);
	checkNoteClose(request, features);
	const closing = features === undefined ? undefined : { evidence, rounds: await roundsOf(root, features, view) };
	return { branch, tip, target, dirty, features, closing };
}

/**
 * Refuses the land of `place`'s tip while a condition the records hold is unmet (src/job/land-conditions.ts, R-071):
 * the run at the tip, the newest review on the branch and its Judgments, each refusal with the step that mends it;
 * returns what they read, which the closed ticket's `outcome.md` names (A-070). It reads through `reader`, the
 * validate's view, and validate holds it, so a record that changes it before the land's lock ends the land in
 * STATE_CHANGED (T-38).
 */
async function checkLandConditions(reader: JobReader, place: LandPlace): Promise<LandEvidence> {
	const reading = await landReading(reader, place);
	if (!reading.met) {
		throw reading.refusal;
	}
	return reading.evidence;
}

/**
 * Step `merged`: the merge of the commit the checks read, then the `landed` marker with an empty `land` in one write,
 * as soon as the merge holds (R-031, Decision 4). The marker holds `from`, where the target was when it merged
 * (`mergedFrom`), so the owner channel covers what this merge brought and no commit the target held before it (R-055,
 * Decision 1). A merge git stops is git's failure (MERGE_FAILED); one beside another session's files is aborted, since
 * its next commit would turn into this merge. Returns the marker.
 */
async function mergeStep(plan: LandPlan, out: CommandText): Promise<Landed> {
	const { repository, branch, tip } = plan;
	const before = headCommit(repository);
	let merged: string;
	try {
		merged = mergeCommit(repository, tip, branch, "land");
	} catch (error) {
		if (plan.dirty.length) {
			abortMerge(repository);
		}
		throw error;
	}
	if (merged) {
		out.line(merged);
	}
	const sha = headCommit(repository);
	const landed = { sha, from: mergedFrom(repository, { before, sha, tip }), at: new Date().toISOString() };
	await writeMarker(plan.jobDir, { merged: landed });
	out.line(`landed ${plan.id} onto ${plan.target}`);
	return landed;
}

/**
 * Where the target was when `git merge` took `tip`, read from the merge's result (R-055, Decision 14, F1), since a
 * commit made on the target between the read of `before`, its HEAD, and `git merge` would otherwise ride on the land:
 * after a fast-forward to `tip`, `before`; after a merge commit, which moved HEAD from `before` and whose second parent
 * is `tip`, its first parent; when the merge made no commit, as for a target that a merge by hand left holding `tip`,
 * `sha` itself, so the marker covers nothing.
 */
function mergedFrom(
	repository: string,
	merge: { readonly before: string; readonly sha: string; readonly tip: string },
): string {
	const { before, sha, tip } = merge;
	if (sha === tip) {
		return before;
	}
	const [first, second, ...more] = commitParents(repository, sha);
	return sha !== before && first !== undefined && second === tip && more.length === 0 ? first : sha;
}

/**
 * Step `closed`: the job's closing commit in the history of the project's HEAD after its merge (`landsOwnClose`, the
 * reading of closing commits the migration shares, narrowed to a commit after the merge, T-25) is recorded as it is,
 * after the checkout is brought to it when a stop past the branch's move left it behind (D-096 (3) (f)); a record an
 * older close marked counts its own `landed` commit when that is a closing commit (D-096 (3) (g)). Otherwise R-037's
 * close of the job's active tickets runs, and its commit is recorded, or none when nothing closed or `--keep-open`
 * keeps them. A refusal of the close's own validate here is a state that changed since the land's checks
 * (STATE_CHANGED, exit 3); any other failure keeps its class, and says whether the closing commit is on the branch,
 * which a run again records (R-037, review round 1, note 6).
 */
async function closeStep(plan: LandPlan, merged: Landed, land: LandRequest, out: CommandText): Promise<void> {
	const { id, root, jobDir } = plan;
	const { again } = land;
	const found = closingCommitOf(plan, merged);
	if (found !== undefined) {
		finishCheckout(plan, found, again);
		await writeMarker(jobDir, { closed: { sha: found.sha, at: new Date().toISOString() } });
		out.line(`land: recorded the closing commit ${shortCommit(root, found.sha)} of job ${id} on ${plan.target}`);
		return;
	}
	const { features, closing } = plan;
	if (features === undefined || closing === undefined) {
		await writeMarker(jobDir, { closed: { sha: null, at: new Date().toISOString() } });
		return;
	}
	// Every command the close names is the land's own call, which goes on from here (R-103, review round 1, F1). A
	// ticket that left active/ since the land's checks is no ticket the close may skip (A-070).
	const facts = { merge: merged.sha, job: id, ...closing, commits: plan.commits, note: land.note };
	const request = {
		root: () => root,
		codes: features,
		reason: landReason(id),
		today: undefined,
		again,
		retry: again,
		by: "land" as const,
		trailer: () => commandTrailer("land", id),
		outcome: (ticket: { readonly code: string; readonly title: string }, day: string) =>
			landedOutcome(ticket, day, facts),
		added: async () => notActiveRefusal(root, id, features, again),
	};
	let checked: Checked<TicketClose & { readonly added: undefined }, TicketsClosed & { readonly added: undefined }>;
	try {
		checked = await validated(closeOperation<undefined>(request));
	} catch (error) {
		throw closeFailure(plan, merged, error);
	}
	if (checked.plan.tickets.length === 0) {
		out.line(`land: no active ticket for ${features.join(", ") || "this job"}; nothing closed`);
		await writeMarker(jobDir, { closed: { sha: null, at: new Date().toISOString() } });
		return;
	}
	let closed: TicketsClosed;
	try {
		closed = await checked.apply();
	} catch (error) {
		throw closeFailure(plan, merged, error);
	}
	for (const path of closed.moved) {
		out.line(`land: closed ${path}${closed.commit ? ` in ${closed.commit}` : ""}; NOW and PROVEN regenerated`);
	}
	for (const folder of closed.stayed) {
		out.line(`land: ${stayedLine(folder)}`);
	}
	await writeMarker(jobDir, { closed: { sha: closed.sha ?? null, at: new Date().toISOString() } });
}

/** A closing commit of the history of the project's HEAD, with its subject. */
type Closing = { readonly sha: string; readonly subject: string };

/**
 * The closing commit the land of the job made in the history of the project's HEAD, `Close <codes>: landed by <id>`:
 * one that is a strict descendant of the merged commit `merged`, since land commits its close after its merge, while
 * every commit of the job is the merged commit or one of its ancestors, so a job's own commit with that subject is no
 * close (z. 15, T-01; R-103, review round 2, G1); the test runs for the job's own closing commits only. Undefined when
 * there is none, also in a root that is no Git repository, and when Git no longer holds the merged commit, as after a
 * rewrite of the target and a prune: no commit then shows that it comes after the merge, so the close runs again and
 * closes or refuses as it would, where the test would fail on the missing commit at every run again (R-103, open
 * point 6).
 */
function landsOwnClose(plan: LandPlan, merged: Landed): string | undefined {
	if (!(isGitRepository(plan.root) && holdsCommit(plan.root, merged.sha))) {
		return undefined;
	}
	const after = (commit: { readonly sha: string }) =>
		commit.sha !== merged.sha && isAncestor(plan.root, merged.sha, commit.sha);
	return landClosingCommitOf(plan.root, plan.id, after)?.sha;
}

/**
 * The job's closing commit in the history of the project's HEAD: the one its land made (`landsOwnClose`); for a record
 * an older close marked, its own `landed` commit when that one's subject is a closing commit's, as
 * `limen ticket done` and the migration mark the closing commit (D-096 (3) (g)). Undefined in a root that is no Git
 * repository, where a close commits nothing.
 */
function closingCommitOf(plan: LandPlan, merged: Landed): Closing | undefined {
	if (!isGitRepository(plan.root)) {
		return undefined;
	}
	const history = headHistory(plan.root);
	const sha = landsOwnClose(plan, merged);
	const own = history.find((commit) => commit.sha === sha);
	if (own !== undefined) {
		return own;
	}
	const marked = plan.steps.older ? history.find((commit) => commit.sha === merged.sha) : undefined;
	return marked !== undefined && isClosingSubject(marked.subject) ? marked : undefined;
}

/**
 * Brings the checkout of the project to its closing commit `closing` when a close stopped after its branch moved and
 * before the checkout followed (R-037, Risk 3): the commit is HEAD, and the index holds a path the commit changed
 * otherwise than the commit has it. The two-way read-tree from the commit's parent then moves only what is still as the
 * parent had it; a file of the close that changed since then, in the index or the checkout, is another session's work,
 * which it refuses to overwrite (z. 29), so the checkout stays behind (CHECKOUT_BEHIND), whose message names what
 * finishes it and whose `next` is the land's own call (R-103, Decision 6; review round 1, F3).
 */
function finishCheckout(plan: LandPlan, closing: Closing, again: string): void {
	const { root } = plan;
	const parent = firstParent(root, closing.sha);
	if (parent === undefined || headCommit(root) !== closing.sha) {
		return;
	}
	const paths = changedPaths(root, parent, closing.sha);
	if (stagedAgainst(root, closing.sha, paths).length === 0) {
		return;
	}
	try {
		followCommit(root, parent, closing.sha);
	} catch (error) {
		const step = { head: parent, commit: closing.sha, short: shortCommit(root, closing.sha), paths };
		throw checkoutBehind(root, closingCodes(closing.subject), step, error, again);
	}
}

/**
 * The failure of a land's close after the merge (A-021): a refusal of the close's own validate is a state that changed
 * since the land's checks (STATE_CHANGED, exit 3), with the refusal's words; any other keeps its class and code. Its
 * message says whether the job's closing commit is on the branch, which a run again records, or the tickets stay
 * active, which a run again closes.
 */
function closeFailure(plan: LandPlan, merged: Landed, error: unknown): LimenError {
	const failure = failureOf(error);
	const done = `job ${plan.id} merged onto ${plan.target}`;
	const sha = landsOwnClose(plan, merged);
	const where =
		sha === undefined
			? `${done}, but its tickets stay active: ${failure.message}`
			: `${done}, and its closing commit ${shortCommit(plan.root, sha)} is on ${plan.target}, but the land stopped before it recorded the commit: ${failure.message}`;
	if (isRefusal(error)) {
		return new LimenError({ class: "transient", code: STATE_CHANGED, message: where, next: null, cause: error });
	}
	return new LimenError({ class: failure.class, code: failure.code, message: where, next: null, cause: error });
}

/**
 * Step `cleaned`: the branch, deleted with the finished worktree that holds it as prune deletes one, unless it holds
 * commits outside the target (`unlandedBranches`, retire's rule, T-25), which keep it (z. 29, D-097 (4) (d)); then the
 * job's recorded Herdr tabs (`closeJobTabs`). A kept branch or worktree and a tab that does not close are each a line,
 * and the step is recorded, since the seat sweep's daily steps take what is left (T-01, R-101).
 */
async function cleanStep(plan: LandPlan, out: CommandText): Promise<void> {
	const { root, repository, branch } = plan;
	if (branch && branchTip(repository, branch) !== undefined) {
		if (unlandedBranches(repository, [branch]).has(branch)) {
			out.line(`kept branch ${branch}: it holds commits that ${plan.target} does not`);
		} else {
			for (const { branch: name, kept, worktree } of await deleteLandedBranches(root, [{ repository, branch }])) {
				out.line(worktree ? keptLine(worktree) : kept ? `kept branch ${name}: ${kept}` : `deleted branch ${name}`);
			}
		}
	}
	for (const line of await closeJobTabs(plan.jobDir)) {
		out.line(line);
	}
	await writeMarker(plan.jobDir, { cleaned: { at: new Date().toISOString() } });
}

/**
 * A step's failure with the land's own call as `next`, which goes on from that step; its class, code and message stay
 * (D-096 (3) (d), R-103, Decision 4).
 */
function failedStep(error: unknown, again: string): LimenError {
	const failure = failureOf(error);
	return new LimenError({
		class: failure.class,
		code: failure.code,
		message: failure.message,
		next: again,
		cause: error,
	});
}

/**
 * The line of a land whose record holds every step, in the form of abandon's line for a job it marked: the merge's
 * commit, the closing commit or that the land made none, and that it cleaned up.
 */
function stepsLine(id: string, merged: Landed, closed: LandClosed): string {
	const close = closed.sha === null ? "with no closing commit" : `closed in ${closed.sha}`;
	return `job ${id} is landed: merged in ${merged.sha}, ${close}, cleaned`;
}

/**
 * The tickets the job `id`, whose record is `record`, works on, which its land closes after the merge: the one its
 * record names (`recordedTickets`). Their close refuses here, before the merge, when the board or a ticket folder has
 * uncommitted changes or a file is where a ticket moves, as it would after the merge (T-38 (1)); the refusal names
 * `again`, the land's own call, since nothing has merged and `limen ticket done` would close the tickets with the job's
 * work left out (R-037, review round 1, F1).
 */
async function closingTickets(root: string, id: string, record: JobRecord, again: string): Promise<readonly string[]> {
	const features = recordedTickets(record);
	const inactive = notActiveRefusal(root, id, features, again);
	if (inactive !== undefined) {
		throw inactive;
	}
	await planTicketClose(root, features, landReason(id), undefined, again);
	return features;
}

/**
 * The tickets a land of the job of `record` closes: the number of the one ticket its record names, the `Ticket:` path
 * its task named at its spawn (R-063), never a number its label, its id, its task or its commits name, since a label
 * carries its ticket's title, which may name another ticket (R-067); none for a record that names none, a job from
 * before Limen recorded a ticket among them, whose ticket `limen ticket done` closes (D-243 (7)).
 */
function recordedTickets(record: JobRecord | undefined): readonly string[] {
	const code = record?.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	return code === undefined ? [] : [code];
}

/**
 * The refusal of a land of the job `id` whose tickets `features` hold one that is not in `active/` of the project at
 * `root`, which its close could not close (TICKET_NOT_ACTIVE, A-070, R-065 Change 7): each such ticket with its folder,
 * or with none in the lanes; its `next` is `limen ticket start` of a planned one, and null for one closed or missing,
 * whose work lands with `--keep-open` or under another ticket. A job that names no ticket closes none, as before.
 */
function notActiveRefusal(root: string, id: string, features: readonly string[], again: string): Refusal | undefined {
	const folders = laneFolders(root);
	const where = (code: string) => folders.filter((folder) => folder.code.toUpperCase() === code.toUpperCase());
	const inactive = features
		.map((code) => ({ code, found: where(code) }))
		.filter(({ found }) => !found.some((folder) => folder.lane === "active"));
	if (inactive.length === 0) {
		return undefined;
	}
	const said = inactive.map(({ code, found }) =>
		found.length === 0 ? `${code} has no ticket folder in spec/features/` : `${code} is in ${found[0]?.path}`,
	);
	const planned = inactive.find(({ found }) => found[0]?.lane === "planned");
	const how =
		planned === undefined
			? "land the job with --keep-open to close nothing, or name an active ticket"
			: `start it with limen ticket start ${planned.code}, then run ${again}`;
	return refused(
		"TICKET_NOT_ACTIVE",
		`land refused: job ${id} names tickets that are not in active/, so its close could not close them: ${said.join("; ")}; ${how}`,
		planned === undefined ? null : `limen ticket start ${planned.code}`,
	);
}

/** A finished job of a ticket that `limen ticket done` closes, and whether it holds unlanded work of its own. */
export type TicketJob = { readonly id: string; readonly holdsWork: boolean };

/**
 * The jobs whose record `limen ticket done` marks `landed` (A-002; R-031, Decision 3): every finished job of the
 * project at `root` whose features (`featuresOf`: `jobFeatures`, its recorded commits as the subjects) name one
 * of the tickets `codes`; one that holds unlanded work of its own stays unmarked, so that a marker never hides work
 * (A-001). A job that holds a `landed` marker already keeps it; a review, a member of a group, a continued parent and a
 * job with no commit hold no work of their own on the target, so they get none. It reads through `reader`, the close's
 * validate, so a refusal of the read comes before the commit (R-031, review round 2, G4).
 */
export async function ticketDoneJobs(
	root: string,
	codes: readonly string[],
	reader: JobReader,
): Promise<readonly TicketJob[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const wanted = new Set(codes.map((code) => code.toUpperCase()));
	const named: string[] = [];
	for (const id of await reader.jobs(jobsRoot)) {
		const jobDir = join(jobsRoot, id);
		const record = await reader.record(jobDir);
		if (record && ownsLandedWork(record) && [...(await featuresOf(jobDir, record))].some((code) => wanted.has(code))) {
			named.push(id);
		}
	}
	if (named.length === 0) {
		return [];
	}
	const standings = await jobStandings(root, reader);
	return named.flatMap((id) => {
		const standing = standings.get(id);
		return standing?.kind === "finished" ? [{ id, holdsWork: hasWork(standing.work) }] : [];
	});
}

/**
 * The `landed` marker of `limen ticket done` on each of `jobs` that holds no unlanded work, with the closing commit
 * `sha` and the day `day` it closed their tickets; each job it marks, and each one it leaves for its work, gets a line
 * in `out`.
 */
export async function markTicketJobs(
	root: string,
	jobs: readonly TicketJob[],
	ticket: { readonly sha: string; readonly commit: string; readonly day: string },
	out: CommandText,
): Promise<void> {
	for (const { id, holdsWork } of jobs) {
		if (holdsWork) {
			out.line(`job ${id} stays without a landed marker: it holds unlanded work (limen status)`);
			continue;
		}
		const jobDir = join(root, ".limen", "jobs", id);
		await writeMarker(jobDir, { landed: { sha: ticket.sha, at: dayOnlyTime(ticket.day) } });
		out.line(`marked job ${id} landed in ${ticket.commit}`);
	}
}
/** Whether a record may hold work of its own that a ticket's close landed: a finished non-review job with commits. */
function ownsLandedWork(record: JobRecord): boolean {
	const own = record.role !== "reviewer" && record.group === null && record.landed === undefined;
	return own && isTerminal(record.state) && (record.commits?.length ?? 0) > 0;
}
/**
 * The tickets a job works on, as `limen ticket done` reads them to mark its jobs: its label, id and task, else the
 * subjects of its recorded commits, which are on the target once the job's work landed. Land reads its record's ticket
 * alone (`recordedTickets`).
 */
async function featuresOf(jobDir: string, record: JobRecord | undefined): Promise<ReadonlySet<string>> {
	const subjects = (record?.commits ?? []).map((line) => line.replace(/^\S+ /, ""));
	return jobFeatures(record?.label ?? "", record?.id ?? "", await textFile(join(jobDir, "task.md")), subjects);
}
/**
 * Land merges onto the checked-out branch, never onto the job's own branch; either refusal names `again`, the land's
 * own call, to run once the target is checked out.
 */
function landTarget(repository: string, onto: string | undefined, branch: string, again: string): string {
	const current = currentBranch(repository);
	const target = onto ?? current;
	if (target !== current) {
		throw refused(
			"TARGET_NOT_CHECKED_OUT",
			`land merges onto the current branch (${current}); checkout ${target} first`,
			again,
		);
	}
	if (target === branch) {
		throw refused("ON_JOB_BRANCH", `already on job branch ${branch}; checkout the branch to land onto first`, again);
	}
	return target;
}
/**
 * Another session may be editing this checkout. Land merges beside its files and never touches them: no staged change,
 * no uncommitted file the merge of `tip`, the branch's held commit, would change (none to check without a branch).
 * Validate holds this read, so a file staged or changed there before the merge ends the land in STATE_CHANGED.
 */
function checkCheckoutBeside(repository: string, target: string, tip: string | undefined, again: string): undefined {
	const dirty = dirtyPaths(repository);
	if (dirty.staged.length) {
		throw refused(
			"TARGET_STAGED",
			`target ${target} has staged changes, and a merge would refuse or sweep them in: ${dirty.staged.join(", ")}; commit or unstage them first`,
			again,
		);
	}
	const merged = dirty.paths.length && tip !== undefined ? mergePaths(repository, tip) : new Set<string>();
	const overlap = dirty.paths.filter((path) => merged.has(path));
	if (overlap.length) {
		throw refused(
			"UNCOMMITTED_OVERLAP",
			`target ${target} has uncommitted changes in files this land would change: ${overlap.join(", ")}; commit or move them first`,
			again,
		);
	}
	return undefined;
}
/**
 * Refuses the merge of `job.tip`, the branch's held commit, while it reaches a commit that a held branch of the
 * repository names and HEAD does not (R-134 Decision 14): the seat sweep's hold moved that commit off `main`, so the job
 * branched after it, and its land would bring it back, which the coverage rule covers no land doing, so publication
 * would stop again with no wake to say why. No change of the branch mends it: the job is abandoned, which keeps its work
 * on a branch (z. 29), and its ticket is done again by a new job on the current target. Validate holds this read, so a
 * hold that moves `main` before the land's lock ends the land in STATE_CHANGED.
 */
function checkHeldCommits(
	repository: string,
	job: { readonly id: string; readonly branch: string; readonly tip: string; readonly target: string },
): undefined {
	const held = heldNames(repository);
	const reached = held.length === 0 ? [] : heldAmong(commitsNotIn(repository, job.tip, "HEAD"), held);
	if (reached.length === 0) {
		return undefined;
	}
	const named = reached.map((commit) => `${commit} (${heldBranch(commit)})`).join(", ");
	throw refused(
		"HELD_COMMIT",
		`land refused: ${job.branch} holds ${named}, which a hold moved off ${job.target}: the job branched after it, and its land would bring it back. Abandon the job, which keeps its work on a branch, then spawn a new job for its ticket, which starts on the current ${job.target}`,
		`limen abandon ${job.id}`,
	);
}
/** How many owner files a refusal names before it counts the rest, so its message stays bounded (R-054, z. 6). */
const NAMED_OWNER_FILES = limitValue("named-files");

/**
 * Refuses the merge of `branch` while it changes an owner file (gate 2 §2, A-011 (b), A-095): any path of the merge
 * (`mergePaths`, without renames, so a rename lists the owner file it takes away), relative to the job's repository,
 * whatever else the branch changes. Owner files change only through the owner channel, so no command of the
 * coordinator mends the refusal, and `next` is the ready request that the coordinator asks the owner with, as
 * `MODULE_OFF`'s (T-21 (1), R-068 Change 10). The job
 * chose the paths, so each is named escaped (`shownField`): one with a newline cannot add a line to what the
 * coordinator reads (z. 16; R-054, Decision 5). It reads the merge of `tip`, the branch's held commit, which the merge
 * takes (R-055, Decision 9).
 */
function checkOwnerFiles(repository: string, branch: string, tip: string): undefined {
	const owned = [...mergePaths(repository, tip)].filter(isOwnerPath);
	if (owned.length === 0) {
		return undefined;
	}
	const rest = owned.length - NAMED_OWNER_FILES;
	const shown = owned.slice(0, NAMED_OWNER_FILES).map(shownField).join(", ");
	const named = `${shown}${rest > 0 ? ` and ${rest} more` : ""}`;
	throw refused(
		"OWNER_FILES",
		`land refused: ${branch} changes ${owned.length} owner file${owned.length === 1 ? "" : "s"}, which change only through the owner channel: ${named}; the branch lands once it changes none of them`,
		ownerRequest({
			need: `the change of ${named} landed through the owner channel's land-owner`,
			without: `${branch} stays unlanded until it changes none of them`,
			question: `Do you land the change of ${named} through the owner channel?`,
		}),
	);
}
/**
 * Refuses the merge of `tip`, the branch's held commit, of the job `id` while its change against the merge base touches
 * the board, `spec/build.md` (BRANCH_CHANGES_BOARD; D-181 (5), gate 2 §2, R-165 Change 2): only Limen's commands write
 * the board, generated from the ticket folders, and land's closing commit writes the one its merge generates (T-23). The
 * board is no owner file, so this is no owner request beside `checkOwnerFiles`: the job's continuation undoes its change
 * on its own branch (R-165 Decision (3)).
 */
function checkBranchBoard(repository: string, id: string, tip: string): undefined {
	if (!mergePaths(repository, tip).has(BOARD)) {
		return undefined;
	}
	throw refused(
		"BRANCH_CHANGES_BOARD",
		`the job's branch changes ${BOARD}, which only Limen's commands write`,
		limenCommand("continue", { positionals: [id, `Restore ${BOARD} as it was at your base`] }),
	);
}
/**
 * The strict ticket check and the test/ line cap of the merge of `job.tip`, the branch's held commit; either one
 * refuses the land, and the refusal names the branch: the check with the land's own call as `next`, the cap with the
 * ready request for a higher cap (R-068 Change 10).
 */
async function checkLandGates(
	repository: string,
	root: string,
	job: { readonly branch: string; readonly tip: string },
	id: string,
	out: CommandText,
	again: string,
): Promise<void> {
	const { branch, tip } = job;
	const gate = await landTicketCheck(repository, root, tip, "HEAD", id);
	if (!gate.ok) {
		throw refused(
			"TICKET_CHECK_FAILED",
			`land refused: ${branch} has tickets that fail the strict check\n${gate.lines.join("\n")}`,
			again,
		);
	}
	for (const line of gate.lines) {
		out.line(line);
	}
	const cap = landTestCap(root, repository, tip);
	if (cap) {
		out.line(cap.line);
	}
	if (cap?.refuse) {
		throw refused("TEST_LINE_CAP", `land refused: ${cap.refuse.message}`, ownerRequest(cap.refuse.request));
	}
}

// The cap is `testLineCap` of the limits file of the published copy of the project at `root` (T-11), which no job
// writes, never the target's HEAD's, which a job's commit on main can change and publication then holds back, so no
// branch and no job raises its own cap (A-011 (a), R-137 Decision 6); with no copy the land ends in NO_PUBLISHED_COPY
// (exit code 4) in its validate, and a limits file that cannot be read in LIMITS_UNREADABLE, never in a land with no
// cap. With no `testLineCap` there is no cap: unset by default. It counts the lines of the files below its `path`, read
// as a literal pathspec, so no glob syntax (T-12). Only a branch that adds lines there and leaves the path over the cap
// is refused; deletions always land. `tip` is the branch's held commit, which the merge takes (R-055, Decision 9).
/** What the cap says of a land: its line, and when it refuses, the message and the request for a higher cap. */
type CapReading = {
	readonly line: string;
	readonly refuse?: { readonly message: string; readonly request: OwnerRequest };
};
function landTestCap(root: string, repository: string, tip: string): CapReading | undefined {
	const cap = plantLimits(root).limits.testLineCap;
	if (cap === undefined) {
		return undefined;
	}
	const { path } = cap;
	const pathspec = `:(literal)${path}`;
	let added = 0;
	let removed = 0;
	for (const row of gitText(repository, ["diff", "--numstat", `HEAD...${tip}`, "--", pathspec]).split("\n")) {
		const [plus = "", minus = ""] = row.split("\t");
		added += Number(plus) || 0;
		removed += Number(minus) || 0;
	}
	const counts = spawnSync("git", ["grep", "-c", "", "HEAD", "--", pathspec], {
		cwd: repository,
		encoding: "utf8",
		maxBuffer: 64 * 1024 * 1024,
	}).stdout;
	const lines =
		counts.split("\n").reduce((sum, row) => sum + (Number(row.slice(row.lastIndexOf(":") + 1)) || 0), 0) +
		added -
		removed;
	const line = `land: ${path} holds ${lines} lines after this land (testLineCap ${cap.lines}); this branch +${added} -${removed}`;
	if (lines <= cap.lines || added <= removed) {
		return { line };
	}
	const remove = Math.min(lines - cap.lines, added - removed);
	const removing = `${remove} ${remove === 1 ? "line" : "lines"} below ${path}`;
	// The step that the coordinator takes alone, removing lines, is in the message; `next` asks the owner for the other,
	// a higher cap, which only the owner sets (T-21 (1), R-068 Change 10).
	return {
		line,
		refuse: {
			message: `${path} would hold ${lines} lines, ${lines - cap.lines} over the ${cap.lines} of testLineCap in ${limitsFile(root)}. Remove ${removing} in this branch; only the owner raises the cap, in that file through the owner channel's land-owner.`,
			request: {
				need: `testLineCap.lines in ${PLANT_LIMITS} raised from ${cap.lines} to at least ${lines}`,
				without: `the branch removes ${removing} before it lands`,
				question: `Do you raise testLineCap to ${lines} lines?`,
			},
		},
	};
}
