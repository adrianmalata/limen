// The continuation of a finished job in its own session and worktree (T-26 (2)): `limen continue`, the group round
// driver and the seat sweep's resume after the subscription limit (src/runtime/resuming.ts) start one through
// `startContinue`. It is an operation of T-38 (src/operation.ts), as a spawn is: its validate makes every check, its
// apply names and creates the job under the jobs lock after the re-check, and the restored worktree and the wrapper
// follow. A continuation runs on its parent's recorded route (A-030), so no flag gives it one, and records the criteria
// of its parent's ticket read from the published copy again (R-063), or a reviewer's its parent's own with its
// candidate, since it resumes the same review (R-177), with the ticket's review round, refused once the ticket used
// its rounds unless it is the resume after the subscription limit, which keeps its parent's round (src/job/rounds.ts,
// R-069); a reviewer that gave its verdict is not continued (R-178), nor is a job no engine runs, a group's land job,
// whose refusals name the worker of its ticket that takes over its branch (R-205 Decision 6), nor an older record of a
// researcher or a judge, which the research runner alone starts (D-251 (13), R-215). Its task is the
// coordinator's instruction, and for a ticket's writing job after a filed FAIL the line that names the filed review on
// main comes first (src/job/prior-findings.ts, R-183); it carries its parent's context message and fixed text (A-079,
// R-220), but a group round's continuation is created with the fixed text of its own round. Its label is built from its
// own record as a spawn's, its ticket's title, its role and its round, or is its parent's when the parent names no
// ticket (src/job/label.ts, T-24, R-067); the resume is such a continuation too. Its text goes to `out`, which the
// shared wrapper prints at the end.
import { existsSync, readFileSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type { WrapperValues } from "../config.ts";
import { openWatchTab } from "../integrations/herdr.ts";
import { type Checked, cleanedUp, type StateView, stepFailure, validated } from "../operation.ts";
import { type CommandText, JOB_STARTED, type Refusal, refused, type Success, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import type { ScopedProcess } from "../platform/platform.ts";
import {
	addBranchWorktree,
	branchCommit,
	branchExists,
	headCommit,
	repoRoot,
	workspaceRepository,
	workspaceRoot,
} from "../project/git.ts";
import { inheritedPlanning } from "../project/planning.ts";
import { promptRoot } from "../project/published-copy.ts";
import { jobRoute, type RoleRoute } from "../project/routes.ts";
import { FIXED_FILE } from "../runtime/compaction.ts";
import { CONTEXT_FILE, type ContextAudience, contextMessage } from "../runtime/context-message.ts";
import { type EngineId, type EngineProfile, engineProfile, preflightEngine } from "../runtime/engine.ts";
import { launchWrapper } from "../runtime/launcher.ts";
import {
	jobAudience,
	requireJobModules,
	resolvePreamble,
	runnerRoleRefusal,
	startedByRunner,
} from "../runtime/roles.ts";
import { jobPriority, parsePriority, queuedLine } from "../runtime/start-queue.ts";
import { normalizeWorkerExtensions, readWorkerExtensions } from "../runtime/worker-extensions.ts";
import { missingPath } from "../system-error.ts";
import { createJob, spawnerLine } from "./creation.ts";
import { continuedCriteria, copiedTitle, criteriaChange, type RecordedCriteria, recordedCriteria } from "./criteria.ts";
import { finalizeJob } from "./finalize.ts";
import { syncLifecycle } from "./group-events.ts";
import {
	claimMember,
	commandRoot,
	type GroupIdentity,
	type GroupRun,
	groupIdentity,
	groupLock,
	groupPath,
	jobMembership,
	memberSlotProblem,
	readRun,
	teamRoute,
} from "./group-registry.ts";
import { isTerminal } from "./job.ts";
import { holdJobSlots } from "./job-slots.ts";
import { jobLabel } from "./label.ts";
import { noContinuation, takenOverRefusal, takeOver } from "./land-conditions.ts";
import { filedOnMain, findingsLine } from "./prior-findings.ts";
import { carriedStartState } from "./read-only.ts";
import { type JobRecord, readRecord, TEAM_ROLE } from "./record.ts";
import { type JobReference, jobsLock, newJobId, referenceWord, resolveJob } from "./reference.ts";
import { requireRoundLeft, ticketNumberOf } from "./rounds.ts";
import { recordVersions, waitForHandshake } from "./spawning.ts";
import { newestOnBranch, worktreeJobs } from "./unlanded.ts";

/**
 * A continuation as its flags give it, before any check: the handler reads it from the command line, and the group
 * round driver and the seat sweep's resume build it themselves (T-26). No caller gives a route: a continuation runs on
 * its parent's recorded route and time limit (`continuationRoute`, A-030). `label`, which no flag gives, is the one
 * the group round driver builds for a team's job from its run; every other continuation's is built here
 * (`continuationLabel`).
 */
export type ContinueRequest = {
	readonly query: JobReference;
	readonly instruction: readonly string[];
	readonly label?: string | undefined;
	readonly priority?: string | undefined;
	readonly extensions?: readonly string[] | undefined;
	/** The number of a resume after the subscription limit, which only the seat sweep's resume gives (A-016 (5)). */
	readonly quotaAttempt?: number | undefined;
	/**
	 * The fixed text of a group round's continuation, its member's place and its round's whole instruction, which only
	 * the group round driver gives (src/job/group-rounds.ts, R-220 Decision 1); every other continuation carries its
	 * parent's (`carriedFixed`).
	 */
	readonly fixed?: string | undefined;
	/**
	 * A continuation only of the newest record on the parent's worktree: the sweep's resume gives it, since the sweep
	 * chose the parent as the newest outside the jobs lock (D-097 (5) (d)); `limen continue` may continue an older job.
	 */
	readonly onlyNewest?: boolean | undefined;
};
/**
 * Resume a finished job's own engine session; restore a pruned checkout from its branch. `round` is set only by the
 * group round driver, which holds the launch lock and continues a team's own job.
 */
export async function startContinue(
	request: ContinueRequest,
	cwd: string,
	out: CommandText,
	round?: number,
	again: string | null = null,
): Promise<Success> {
	return continueChecked(await checkContinue(request, cwd, out, round, again));
}
/** A continuation that its checks passed and that has written nothing yet: the first half of `startContinue`. */
export type CheckedContinuation = Checked<ContinuePlan, ContinuedRecord>;
/**
 * The checks of a continuation (T-38 (1)), which write nothing; `continueChecked` makes its writes. `startContinue`
 * runs both; a test runs two checks before either write, the window that the newest record held under the jobs lock
 * closes (D-097 (5) (d)).
 */
export function checkContinue(
	request: ContinueRequest,
	cwd: string,
	out: CommandText,
	round?: number,
	again: string | null = null,
): Promise<CheckedContinuation> {
	return validated({
		validate: (view: StateView) => validateContinue(view, request, cwd, out, round, again),
		lock: (plan: ContinuePlan) => jobsLock(plan.root),
		apply: createContinue,
		again,
	});
}
/**
 * The writes of a checked continuation: its record under the jobs lock after the held facts were read again, then the
 * restored worktree and the wrapper; returns the new job's id.
 */
export async function continueChecked(checked: CheckedContinuation): Promise<Success> {
	const { membership, round } = checked.plan;
	// A worker's continuation takes the group's launch lock, which a group stop waits for; the round driver holds it.
	let id: string;
	try {
		id =
			membership && round === undefined
				? await groupLock(`${groupPath(membership.run)}/launch`, () => launchContinued(checked), "wait")
				: await launchContinued(checked);
	} catch (error) {
		// After validate every failure is a step's (T-38 (3)): the launch lock's file is a write too.
		throw stepFailure(error);
	}
	return { next: null, ids: { job: id }, text: JOB_STARTED };
}
type ContinueOptions = {
	readonly label: string | undefined;
	readonly priority: number | undefined;
	readonly selected: readonly string[];
	readonly query: JobReference;
	readonly instruction: string;
	readonly quotaAttempt: number | undefined;
	readonly onlyNewest: boolean;
	readonly fixed: string | undefined;
};
/** The checked options of a continuation; a value that does not hold refuses before any job record exists. */
function continueOptions(request: ContinueRequest): ContinueOptions {
	const instruction = request.instruction.join(" ").trim();
	if (!referenceWord(request.query) || !instruction) {
		throw usageError("NO_INSTRUCTION", 'continue requires <id|token> "follow-up instruction"');
	}
	return {
		label: request.label,
		priority: parsePriority(request.priority),
		selected: request.extensions ?? [],
		query: request.query,
		instruction,
		quotaAttempt: request.quotaAttempt,
		onlyNewest: request.onlyNewest === true,
		fixed: request.fixed,
	};
}
type ParentJob = {
	readonly id: string;
	readonly dir: string;
	readonly record: JobRecord;
	readonly worktree: string;
	readonly branch: string;
	readonly repo: string;
	readonly session: string | undefined;
	readonly engine: string;
};
type ContinuationGroup = { readonly id: string; readonly team: string; readonly deadline: number };
type ContinuationRecord = {
	readonly jobDir: string;
	readonly parent: ParentJob;
	readonly repository: string;
	readonly task: string;
	readonly context: string | Uint8Array;
	/** The fixed text the continuation is created with (`ContinuePlan`), none with none. */
	readonly fixed: string | Uint8Array | undefined;
	/** Who runs the continue, as its validate read it (`spawnerLine`). */
	readonly spawner: string;
	readonly label: string;
	readonly role: string;
	readonly engine: EngineId;
	readonly route: RoleRoute;
	/** The time limit the record keeps: the route's, or what a group member's deadline leaves of it now. */
	readonly timeout: number | undefined;
	readonly extensions: readonly string[];
	readonly priority: number;
	readonly group: ContinuationGroup | undefined;
	readonly quotaAttempt: number | undefined;
	readonly startState: Uint8Array | undefined;
	readonly continued: ContinuedTicket;
	readonly ticketRound: number | undefined;
};
/**
 * What a continuation takes of its parent's ticket (`continuedTicket`): the criteria it records, a reviewer's with the
 * judgments it carries over, none for a parent that names no ticket and holds none; the ticket's title, which its label
 * shows; the line naming the criteria that changed since the parent's, printed once the continuation is created; and a
 * reviewer's candidate.
 */
type ContinuedTicket = {
	readonly criteria: RecordedCriteria | undefined;
	readonly title: string | undefined;
	readonly line: string | undefined;
	readonly candidate: string | undefined;
};
/**
 * The route a continuation runs on (A-030): its provider, model and reasoning level, and its time limit in
 * milliseconds; none for a group member's, whose time limit its deadline gives.
 */
type ContinuationRoute = RoleRoute & { readonly timeout: number | undefined };
/** A created continuation, ready to start as a detached wrapper. */
type Continuation = {
	readonly id: string;
	readonly jobDir: string;
	readonly root: string;
	readonly worktree: string;
	readonly label: string;
	readonly role: string;
	readonly parentId: string;
	readonly route: ContinuationRoute;
	readonly versions: Promise<void>;
	readonly group: ContinuationGroup | undefined;
};
/** What continue's validate decided (T-38 (1)): every input of its apply, checked. */
type ContinuePlan = {
	readonly root: string;
	readonly out: CommandText;
	readonly options: ContinueOptions;
	readonly parent: ParentJob;
	readonly membership: GroupIdentity | undefined;
	readonly round: number | undefined;
	readonly profile: EngineProfile;
	readonly route: ContinuationRoute;
	readonly extensions: readonly string[];
	readonly label: string;
	readonly role: string;
	/** The context message the continuation is created with: its parent's, or one built for a parent that has none. */
	readonly context: string | Uint8Array;
	/**
	 * The fixed text the continuation is created with (R-220): a group round's own, else its parent's; none for a parent
	 * that holds none.
	 */
	readonly fixed: string | Uint8Array | undefined;
	/** Who runs the continue (`spawnerLine`), read here, so a registration that does not read refuses before any write. */
	readonly spawner: string;
	/**
	 * The start state of a read-only parent, which the continuation is created with byte for byte, so a write in an
	 * earlier run, a quota resume's included, is still a difference at the last run's end (R-045 Decision 14); none for
	 * a parent that holds none, whose continuation's wrapper takes its own.
	 */
	readonly startState: Uint8Array | undefined;
	readonly repository: string;
	/**
	 * What the continuation takes of its parent's ticket: its criteria, read from the published copy again (R-063
	 * Decision 7) or a reviewer's parent's own with its carried judgments (R-177 Decision 1), which the continuation
	 * records with a reviewer's candidate, and the line naming a change of the criteria.
	 */
	readonly continued: ContinuedTicket;
	/** The review round of the parent's ticket the continuation takes, which apply records (R-069); none for no ticket. */
	readonly ticketRound: number | undefined;
	/** The continuation's task: the coordinator's instruction, after a filed FAIL with its findings' line first (R-183). */
	readonly task: string;
};
/** What continue's apply created: the job's id and folder, and its place in a group. */
type ContinuedRecord = { readonly id: string; readonly jobDir: string; readonly group: ContinuationGroup | undefined };
/**
 * Every check of a continuation, in the order the author's continue made them; it writes nothing (T-38 (1)). `again` is
 * the command line that runs it again, which a ticket the published copy lacks names in its `next`.
 */
async function validateContinue(
	view: StateView,
	request: ContinueRequest,
	cwd: string,
	out: CommandText,
	round: number | undefined,
	again: string | null,
): Promise<ContinuePlan> {
	const options = continueOptions(request);
	// A job that continues from its own worktree resolves jobs in its canonical root.
	const inherited = workspaceRoot(cwd) ? undefined : inheritedPlanning(repoRoot(cwd));
	const root = inherited?.root ?? (await commandRoot(cwd));
	const { id: parentId, jobDir: parentDir } = await resolveJob(root, options.query, "control");
	const membership = await jobMembership(parentDir);
	if (membership) {
		await checkGroupContinuation(membership, cwd, round);
	}
	const parent = await readParentJob(view, root, parentId, parentDir, options);
	const profile = engineProfile(parent.engine);
	const extensions = await continuationExtensions(parent, membership, options.selected, cwd);
	const role = parent.record.role || "worker";
	// An older record of a role the research runner alone starts reads, and no command starts its job again, so its
	// continuation refuses before its module's switch and any route are read (D-251 (13), R-215 B15).
	if (startedByRunner(role)) {
		throw runnerRoleRefusal(role, "record");
	}
	// A module's role, and a job in a workspace repository, continue only while the module is on, as they spawn (G1.10,
	// R-044 Decisions 6 and 20 G1).
	requireJobModules(root, { role, repo: parent.repo });
	// The continued session's hooks read the project's files from its published copy at every run, so a continuation
	// refuses without one here, before any write, as a spawn's message does, also for a parent whose message it carries
	// (A-011 (a), D-181 (3)).
	promptRoot(root);
	const continued = continuedTicket(root, parent.record, role, again);
	const { criteria } = continued;
	const ticketRound = await continuationRound(view, root, criteria?.ticket, options.quotaAttempt, parent.record);
	const task = await continuationTask(view, root, parent, role, options);
	const label = options.label ?? continuationLabel(parent, role, continued, ticketRound);
	// A role a cut removed refuses here with its line, also for a parent whose context message the continuation carries,
	// before the routes file is read for it.
	resolvePreamble(root, role, "record");
	// A part of the route the parent's record lacks comes from the copy's routes file, which refuses here (T-03).
	const route = continuationRoute(root, parent.record, role, membership);
	preflightEngine(profile, route.model, route.provider);
	const audience = jobAudience(root, { role, provider: route.provider, model: route.model }, "record");
	const context = carriedContext(parentDir, root, audience);
	const fixed = options.fixed ?? carriedFixed(parentDir);
	const repository = parent.repo ? workspaceRepository(root, parent.repo) : root;
	await view.hold(`the worktree ${parent.worktree} or branch ${parent.branch} of job ${parentId}`, () => {
		if (!existsSync(parent.worktree) && !branchExists(repository, parent.branch)) {
			throw refused(
				"JOB_TREE_GONE",
				`parent worktree ${parent.worktree} is gone and branch ${parent.branch} is missing in ${repository}; restore that branch before continuing`,
			);
		}
		return "present";
	});
	if (membership?.member) {
		const { run, member } = membership;
		const slot = round === undefined ? "worker" : TEAM_ROLE;
		await view.hold(`the launch slots of group ${run.feature} (${run.id})`, async () => {
			const problem = memberSlotProblem(await readRun(run.root, run.id), member.team, slot, round);
			if (problem) {
				throw problem;
			}
			return "free";
		});
	}
	// A continuation is a job, so it takes a slot of the project's job limit, a resume of the seat sweep's too (A-014).
	await holdJobSlots(view, root);
	return {
		root,
		out,
		options,
		parent,
		membership,
		round,
		profile,
		route,
		extensions,
		label,
		role,
		context,
		fixed,
		spawner: await spawnerLine(root),
		startState: carriedStartState(parentDir),
		repository,
		continued,
		ticketRound,
		task,
	};
}
/**
 * The task of a continuation of `parent`, of `role`, with `options`: the coordinator's instruction, before which a
 * continuation of a ticket's writing job whose branch's newest review with a verdict is a filed FAIL holds the line that
 * names that review's file on main (`findingsLine`), so the job goes on with the reviewer's findings as its brief (T-05
 * 3a, D-242 (3), R-183), held, so a review that ends or is filed before apply ends it in STATE_CHANGED (T-38 (2)). A
 * reviewer's continuation resumes its own review, and the seat sweep's resume after the subscription limit goes on with
 * the run the limit cut, whose session holds its brief, so neither holds the line; nor does a job of no ticket.
 */
async function continuationTask(
	view: StateView,
	root: string,
	parent: ParentJob,
	role: string,
	{ instruction, quotaAttempt }: Pick<ContinueOptions, "instruction" | "quotaAttempt">,
): Promise<string> {
	const { ticket } = parent.record;
	const code = ticket === undefined ? undefined : ticketNumberOf(ticket);
	if (role === "reviewer" || quotaAttempt !== undefined || code === undefined) {
		return instruction;
	}
	const at = { root, code, repo: parent.record.repo ?? undefined, branch: parent.branch };
	const read = () => findingsLine(view, at);
	const line = await view.hold(`the filed findings of the newest review of ${parent.branch}`, read);
	return line === undefined ? instruction : `${line}\n\n${instruction}`;
}
/**
 * What a continuation of the job whose record is `record`, of `role`, takes of its ticket. A reviewer's resumes the
 * same review (R-177 Decision 1): its parent's candidate and criteria with the judgments they carry over, from its
 * record, so it reads no criteria and names no change of them; only its ticket's title, which its label shows, comes
 * from the published copy, as a review spawn's does (`copiedTitle`, R-067). Every other role reads its ticket's
 * criteria from the published copy again, in the open lane a commit on main moved it to, so a change of them on main
 * since its parent's spawn reaches the continuation, which names it, and a section left untyped refuses as at a spawn
 * (R-063 Decision 7).
 */
function continuedTicket(root: string, record: JobRecord, role: string, again: string | null): ContinuedTicket {
	const { ticket } = record;
	if (role === "reviewer") {
		const title = ticket === undefined ? undefined : copiedTitle(root, ticket);
		return { criteria: recordedCriteria(record), title, line: undefined, candidate: record.candidate ?? undefined };
	}
	const copied = ticket === undefined ? undefined : continuedCriteria(root, ticket, again);
	const line = criteriaChange(record, copied?.criteria);
	return { criteria: copied?.criteria, title: copied?.title, line, candidate: undefined };
}
/**
 * The review round a continuation of the job whose record is `parent`, a job of the ticket at `ticket`, takes. The seat
 * sweep's resume after the subscription limit (`quotaAttempt`) goes on in its parent's round and reads no other
 * record, since a limit is no round (L2): neither a round that another job of the ticket counted while it waited nor
 * a record that does not read moves or stops it (R-069). Any other continue takes `requireRoundLeft`, which refuses
 * once the ticket used its rounds (A-015 L3), held, so a round that another job counts before apply ends it in
 * STATE_CHANGED (T-38 (2)); a job of no ticket takes none.
 */
async function continuationRound(
	view: StateView,
	root: string,
	ticket: string | undefined,
	quotaAttempt: number | undefined,
	parent: JobRecord,
): Promise<number | undefined> {
	if (quotaAttempt !== undefined) {
		return parent.round;
	}
	const number = ticket === undefined ? undefined : ticketNumberOf(ticket);
	if (number === undefined) {
		return undefined;
	}
	return view.hold(`the review rounds of ${number} in ${root}`, () => requireRoundLeft(root, number, view));
}
/**
 * The label of a continuation of `parent` whose caller built none (T-24, R-067), from its own record as a spawn's
 * (`jobLabel`): the number and title of its ticket as `continued` holds them, the role `role` and the round `round` it
 * records. A parent that names no ticket has no title to build from, so the continuation keeps its label, and a label
 * an older Limen wrote keeps the number its readers parse (R-067 Decision (6)); a parent with none gives its id.
 */
function continuationLabel(
	parent: ParentJob,
	role: string,
	{ criteria, title }: ContinuedTicket,
	round: number | undefined,
): string {
	const number = criteria?.ticket === undefined ? undefined : ticketNumberOf(criteria.ticket);
	if (title === undefined || number === undefined) {
		return parent.record.label || parent.id;
	}
	return jobLabel({ role, round, ticket: number, title });
}
/**
 * The context message a continuation carries: its parent's `context.md` byte for byte, beside the transcript it copies,
 * so the continued session holds one message and its hook sends no second one (A-079); a parent folder created
 * before the file existed holds none, so the continuation builds one for its own audience (R-039's migration).
 */
function carriedContext(parentDir: string, root: string, audience: ContextAudience): string | Uint8Array {
	const saved = join(parentDir, CONTEXT_FILE);
	return existsSync(saved) ? readFileSync(saved) : contextMessage(root, audience);
}
/**
 * The fixed text a continuation carries (R-220): its parent's `fixed.md` byte for byte, as it carries the context
 * message, since the transcript it copies holds the parent's task, so a continued group worker's session gets its
 * packet again after a compaction; none for a parent that holds none, as every job's but a group member's.
 */
function carriedFixed(parentDir: string): Uint8Array | undefined {
	const saved = join(parentDir, FIXED_FILE);
	return existsSync(saved) ? readFileSync(saved) : undefined;
}
/**
 * The route a continuation of the job `record` of `role` runs on (A-030, R-152 Change 3): its parent's recorded route,
 * its provider and reasoning level included, and its recorded time limit, so a later change of the routes file never
 * changes a job half way. A record that lacks a part, as one from before D-043 lacks its model and one from before
 * R-152 its time limit, takes that part from where its parent's comes now: for a group member its team's route, with
 * the time limit its deadline gives (R-152 Decision 3), else its role's entry in the project's published routes file,
 * whose refusal names the file, the role and the field (src/project/routes.ts); never a default (T-03). The provider,
 * the model and the reasoning level go together, so a recorded provider never runs with a model of the file.
 */
function continuationRoute(
	root: string,
	record: JobRecord,
	role: string,
	membership: GroupIdentity | undefined,
): ContinuationRoute {
	const { provider, model, thinking } = record.route;
	const recorded = provider && model && thinking ? { provider, model, thinking } : undefined;
	if (membership) {
		const team = recorded ?? teamRoute(membership.run, membership.member?.team ?? "");
		return { provider: team.provider, model: team.model, thinking: team.thinking, timeout: undefined };
	}
	const timeout = record.route.timeout ?? undefined;
	if (recorded && timeout !== undefined) {
		return { ...recorded, timeout };
	}
	const file = jobRoute(root, role);
	const route = recorded ?? { provider: file.provider, model: file.model, thinking: file.thinking };
	return { ...route, timeout: timeout ?? file.timeout };
}
/**
 * The apply of a continuation, under the jobs lock after the re-check (T-38 (2)): the job's id, its member slot in a
 * group, then the created record.
 */
async function createContinue(plan: ContinuePlan): Promise<ContinuedRecord> {
	const { root, parent, membership, round } = plan;
	// The new token stays unique while the jobs lock is held, until the job's creation has made its folder (T-20 (1)).
	const id = await newJobId(root, plan.label);
	const jobDir = `${root}/.limen/jobs/${id}`;
	const slot = round === undefined ? "worker" : TEAM_ROLE;
	const member = membership?.member
		? await claimMember(membership.run, membership.member.team, slot, id, parent.id, round)
		: undefined;
	const group =
		membership && member ? { id: membership.run.id, team: member.team, deadline: member.deadline } : undefined;
	const { timeout, ...route } = plan.route;
	await createContinuation({
		jobDir,
		parent,
		repository: plan.repository,
		task: plan.task,
		context: plan.context,
		fixed: plan.fixed,
		spawner: plan.spawner,
		label: plan.label,
		role: plan.role,
		engine: plan.profile.id,
		route,
		// A group member's time limit is what its deadline leaves, as its wrapper gets it (`startDetachedContinuation`).
		timeout: group ? Math.max(1, group.deadline - Date.now()) : timeout,
		extensions: plan.extensions,
		// A continuation keeps its parent's place in the start-queue order unless it names its own.
		priority: plan.options.priority ?? jobPriority(parent.record),
		group,
		quotaAttempt: plan.options.quotaAttempt,
		startState: plan.startState,
		continued: plan.continued,
		ticketRound: plan.ticketRound,
	});
	return { id, jobDir, group };
}
/**
 * The steps after continue's apply: the line naming the criteria that changed since the parent's, the parent's worktree
 * restored when a prune took it, then the wrapper.
 */
async function launchContinued(checked: CheckedContinuation): Promise<string> {
	const { plan } = checked;
	const record = await checked.apply();
	if (plan.continued.line !== undefined) {
		plan.out.line(plan.continued.line);
	}
	try {
		return await startContinued(plan, record);
	} catch (error) {
		throw stepFailure(error);
	}
}
/** The restored worktree and the wrapper of a created continuation; returns its job id. */
async function startContinued(plan: ContinuePlan, { id, jobDir, group }: ContinuedRecord): Promise<string> {
	await restoreParentWorktree(jobDir, plan.repository, plan.parent.worktree, plan.parent.branch, plan.out);
	const continuation = {
		id,
		jobDir,
		root: plan.root,
		worktree: plan.parent.worktree,
		label: plan.label,
		role: plan.role,
		parentId: plan.parent.id,
		route: plan.route,
		group,
	};
	await launchContinuation(continuation, plan.membership?.run, plan.out);
	return id;
}
/** Starts the created job as a detached wrapper, which moves it to running (src/runtime/wrapper.ts). */
async function launchContinuation(
	continuation: Omit<Continuation, "versions">,
	run: GroupRun | undefined,
	out: CommandText,
): Promise<void> {
	const versions = recordVersions(continuation.jobDir);
	await startDetachedContinuation({ ...continuation, versions }, run, out);
}
/**
 * A group worker continues only from its team's own job or the group's coordinator; a team's own job only through the
 * round driver.
 */
async function checkGroupContinuation(
	membership: GroupIdentity,
	cwd: string,
	round: number | undefined,
): Promise<void> {
	if ((membership.member?.role === TEAM_ROLE) !== (round !== undefined)) {
		throw refused(
			"GROUP_TEAM_JOB",
			"a team's own job continues only into its next group round, which Limen starts; continue a worker instead",
		);
	}
	if (round === undefined) {
		// The caller is known by its group variables (`groupIdentity`), a mistake guard, not a boundary (A-029). The state
		// condition that refuses without them is the project's registered coordinator, the group's, whose check refuses a
		// process in a job's scope (A-033, R-206 Change 3).
		const caller = await groupIdentity(cwd, membership.run.id);
		if (
			!caller ||
			(caller.member && (caller.member.role !== TEAM_ROLE || caller.member.team !== membership.member?.team))
		) {
			throw refused(
				"GROUP_NOT_ALLOWED",
				"only this team's own job or the group's coordinator, the project's registered one, may continue its worker",
			);
		}
	}
}
/** The finished parent job: worktree, the jobs on it, branch, repo, engine and newest session transcript, in that order. */
async function readParentJob(
	view: StateView,
	root: string,
	parentId: string,
	parentDir: string,
	{ onlyNewest }: Pick<ContinueOptions, "onlyNewest">,
): Promise<ParentJob> {
	// A terminal state is final (nothing writes after it), so the parent's state needs no re-check.
	const record = await view.record(parentDir);
	if (!(record && isTerminal(record.state))) {
		throw refused(
			"JOB_NOT_FINISHED",
			`job ${parentId} is ${record?.state ?? "stateless"}; continue needs a finished job`,
		);
	}
	if (record.role === "reviewer" && record.review?.verdict) {
		throw await reviewGiven(view, root, parentId, record);
	}
	const worktree = record.worktree;
	if (!worktree) {
		throw noWorktree(parentId, record);
	}
	await view.hold(`the jobs on worktree ${worktree}`, () =>
		assertNoLiveContinuation(view, root, parentId, worktree, onlyNewest),
	);
	const branch = record.branch;
	if (!branch) {
		throw refused("JOB_NO_BRANCH", `parent record ${parentId} has no branch`);
	}
	const repo = record.repo ?? "";
	// Checked before the transcript: a record of a removed engine may hold none, and it refuses with its own line.
	const parentEngine = engineProfile(record.route.engine || "pi").id;
	// A parent with no session folder has no transcript to continue; any other failure of the listing goes on (T-01).
	const listed = await readdir(`${parentDir}/session`).catch((error: unknown) => {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	});
	const sessions = listed.filter((name) => name.endsWith(".jsonl"));
	if (sessions.length === 0) {
		throw refused("JOB_NO_SESSION", `parent record ${parentId} has no session transcript to continue`);
	}
	const session = sessions.sort().at(-1);
	return { id: parentId, dir: parentDir, record, worktree, branch, repo, session, engine: parentEngine };
}
/**
 * JOB_NO_WORKTREE for the parent `id`, whose record `record` names no worktree, so no session of it continues. A job no
 * engine runs, a group's land job, holds none by design, so its `next` is the new worker of its ticket that takes over
 * its branch (`takeOver`, R-205 Decision 6), and a refusal that names its continuation still ends in a step; any other
 * has none to give.
 */
function noWorktree(id: string, record: JobRecord): Refusal {
	const none = `parent record ${id} has no worktree path`;
	const worker = takeOver(record);
	if (worker === undefined) {
		return refused("JOB_NO_WORKTREE", none);
	}
	const branch = record.branch ? ` ${record.branch}` : "";
	const instead = `a new worker of ticket ${worker.code} takes over its branch${branch} in its place`;
	return refused("JOB_NO_WORKTREE", `${none}: ${noContinuation(id)} starts, and ${instead}`, worker.spawn);
}
/**
 * REVIEW_GIVEN (R-178 Decision (5)): a continue of the reviewer `id`, whose record `record` holds a verdict, would
 * review the same candidate again and count one more round, a re-roll of a verdict that A-013 and z. 17 rule out; a
 * reviewer that ended with no verdict continues. Its `next` is built from identifiers (D-046 (1)) for the job it
 * reviewed, the newest record on its branch (`newestOnBranch`): after a FAIL, the continue of that job with an
 * instruction that names the reviewer's id, and, before the filing, the command that prints its result, or for a job no
 * engine runs, which no continue resumes, the new worker of its ticket that takes over its branch, as land's
 * REVIEW_FAILED names it (`takenOverRefusal`, R-205 Decision 6); after a PASS, which holds no blocking finding
 * (src/job/verdict.ts), the land of that job, the PASS's successor (review round 1 (2)); null when no record names that
 * branch.
 */
async function reviewGiven(view: StateView, root: string, id: string, record: JobRecord): Promise<Refusal> {
	const { branch, filing, review } = record;
	const reviewed = branch ? await newestOnBranch(root, record.repo ?? undefined, branch, view) : undefined;
	const given = `job ${id} is a reviewer that gave its verdict ${review?.verdict ?? ""} on ${review?.sha ?? ""}, and a continue would review the same candidate again and re-roll that verdict`;
	const unnamed = `no record names its branch ${branch ?? "(none)"}`;
	if (review?.verdict === "PASS") {
		const passed = `${given}; the review passed and names no blocking findings`;
		return reviewed === undefined
			? refused("REVIEW_GIVEN", `${passed}, and ${unnamed}, so no job of it is left to land`, null)
			: refused(
					"REVIEW_GIVEN",
					`${passed}, so land job ${reviewed.id}, which it reviewed`,
					limenCommand("land", { positionals: [reviewed.id] }),
				);
	}
	const worker = reviewed === undefined ? undefined : takeOver(reviewed.record);
	if (reviewed !== undefined && branch && worker !== undefined) {
		return takenOverRefusal("REVIEW_GIVEN", given, { id, record }, { writer: reviewed.id, branch, worker });
	}
	// A filed review is named in the continuation's task on a line of its own (R-183), so the instruction names the
	// review alone (R-185 Decision (4)).
	const findings = filedOnMain(filing) === undefined ? ` that limen show ${id} --result prints` : "";
	const instruction = `Address the blocking findings of review ${id}${findings}.`;
	return reviewed === undefined
		? refused("REVIEW_GIVEN", `${given}; ${unnamed}, so spawn the repair of its findings`, null)
		: refused(
				"REVIEW_GIVEN",
				`${given}; continue job ${reviewed.id}, which it reviewed, with its findings`,
				limenCommand("continue", { positionals: [reviewed.id, instruction] }),
			);
}
/**
 * LIVE_CONTINUATION (D-097 (5) (d), z. 14): one worktree runs one job at a time, so a continuation of any job, a group
 * member's, an ordinary job's or the sweep's resume after the subscription limit, refuses while another record on the
 * parent's worktree has not finished. The answer it holds is the newest record on the worktree: a continuation that another
 * process created between this validate and its apply ends this one in STATE_CHANGED, also once that one has ended,
 * so two resumes of one parent never both start. A later continuation of the same parent, once the first has ended, is
 * a choice of its caller and starts, unless `onlyNewest` asks for the newest record, as the sweep's resume does: one
 * that another path continued since the sweep read it is refused too, a race the sweep names in a line.
 */
async function assertNoLiveContinuation(
	view: StateView,
	root: string,
	parentId: string,
	worktree: string,
	onlyNewest: boolean,
): Promise<string> {
	const { newest, live } = await worktreeJobs(root, worktree, view);
	const other = live.find((id) => id !== parentId);
	if (other !== undefined) {
		throw refused(
			"LIVE_CONTINUATION",
			`job ${other} has not finished on the worktree ${worktree} of job ${parentId}, and one worktree runs one job at a time; continue once its wake comes`,
			`limen show ${other}`,
		);
	}
	if (onlyNewest && newest !== undefined && newest !== parentId) {
		throw refused(
			"LIVE_CONTINUATION",
			`job ${newest} took over the worktree ${worktree} of job ${parentId} after it, so a resume of ${parentId} would run on work that ${newest} holds now`,
			`limen show ${newest}`,
		);
	}
	return newest ?? parentId;
}
/** A group worker keeps its team's recorded extensions; any other job takes --extension or inherits its parent's. */
async function continuationExtensions(
	parent: ParentJob,
	membership: GroupIdentity | undefined,
	selected: readonly string[],
	cwd: string,
): Promise<string[]> {
	const recorded = membership?.run.teamExtensions?.[membership.member?.team ?? ""];
	const extensions = recorded
		? await normalizeWorkerExtensions(recorded, cwd, "record")
		: selected.length
			? await normalizeWorkerExtensions(selected, cwd)
			: await readWorkerExtensions(parent.dir, parent.record);
	if (recorded) {
		if (JSON.stringify(await readWorkerExtensions(parent.dir, parent.record)) !== JSON.stringify(extensions)) {
			throw refused("GROUP_EXTENSIONS_PARENT", "group continuation parent does not match the recorded team extensions");
		}
		if (
			selected.length &&
			JSON.stringify(await normalizeWorkerExtensions(selected, cwd)) !== JSON.stringify(extensions)
		) {
			throw usageError(
				"GROUP_EXTENSIONS",
				"group continuation requires the recorded team extensions; omit --extension to inherit them",
			);
		}
	}
	return extensions;
}
/**
 * Writes the starting record: the parent's session, branch and worktree, and what it takes of its parent's ticket, a
 * reviewer's candidate among it; its finish is the project's coordinator's.
 */
async function createContinuation(record: ContinuationRecord): Promise<void> {
	const { jobDir, parent, repository } = record;
	const { criteria, candidate } = record.continued;
	await createJob(jobDir, {
		task: `${record.task}\n`,
		spawner: record.spawner,
		context: record.context,
		...(record.fixed === undefined ? {} : { fixed: record.fixed }),
		label: record.label,
		branch: parent.branch,
		worktree: parent.worktree,
		base: existsSync(parent.worktree) ? headCommit(parent.worktree) : branchCommit(repository, parent.branch),
		role: record.role,
		engine: record.engine,
		priority: record.priority,
		extensions: record.extensions,
		model: record.route.model,
		provider: record.route.provider,
		thinking: record.route.thinking,
		...(record.timeout === undefined ? {} : { timeout: record.timeout }),
		parent: parent.id,
		session: { source: `${parent.dir}/session/${parent.session}`, name: parent.session ?? "" },
		...(parent.repo ? { repo: parent.repo } : {}),
		...(record.group ? { group: { id: record.group.id, team: record.group.team } } : {}),
		...(record.quotaAttempt === undefined ? {} : { quotaAttempt: record.quotaAttempt }),
		...(record.startState === undefined ? {} : { startState: record.startState }),
		...(criteria === undefined ? {} : { criteria }),
		...(candidate === undefined ? {} : { candidate }),
		...(record.ticketRound === undefined ? {} : { round: record.ticketRound }),
	});
}
async function restoreParentWorktree(
	jobDir: string,
	repository: string,
	worktree: string,
	branch: string,
	out: CommandText,
): Promise<void> {
	try {
		// The job's creation protects the checkout before restoration. Prune during hidden writes may remove an old
		// finished checkout; restore it only after the complete starting record is visible.
		if (!existsSync(worktree)) {
			addBranchWorktree(repository, worktree, branch);
			out.line(`restored ${worktree} from ${branch}; only committed branch contents were recovered`);
		}
	} catch (error) {
		throw await cleanedUp(error, () => rm(jobDir, { recursive: true, force: true }));
	}
}
async function startDetachedContinuation(
	continuation: Continuation,
	run: GroupRun | undefined,
	out: CommandText,
): Promise<void> {
	const { jobDir, id, label, root, parentId, versions, group, route } = continuation;
	await openWatchTab({ jobDir, label, cwd: root, logPath: `${jobDir}/log`, role: continuation.role });
	const environment: WrapperValues = {
		LIMEN_JOB_DIR: jobDir,
		LIMEN_WORKTREE: continuation.worktree,
		LIMEN_TASK_FILE: `${jobDir}/task.md`,
		LIMEN_JOB_ID: id,
		LIMEN_LABEL: label,
		LIMEN_CONTEXT_ROOT: root,
		LIMEN_CONTINUE: "1",
		LIMEN_PROVIDER: route.provider,
		LIMEN_MODEL: route.model,
		LIMEN_THINKING: route.thinking,
	};
	if (group) {
		environment.LIMEN_GROUP_ID = group.id;
		environment.LIMEN_TEAM_ID = group.team;
		environment.LIMEN_TIMEOUT_MS = String(Math.max(1, group.deadline - Date.now()));
	}
	if (route.timeout !== undefined) {
		environment.LIMEN_TIMEOUT_MS = String(route.timeout);
	}
	let wrapper: ScopedProcess;
	try {
		wrapper = await launchWrapper(id, environment);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw await cleanedUp(error, async () => {
			await versions;
			await finalizeJob(jobDir, {
				state: "failed",
				failure: { kind: "launch", detail: `failed to launch wrapper: ${message}` },
			});
		});
	}
	await waitForHandshake(jobDir, wrapper);
	if (run) {
		await syncLifecycle(run, "skip");
	}
	const queued = await queuedLine(jobDir, label);
	const state = (await readRecord(jobDir))?.state;
	if (state !== "running") {
		out.line(`${state} ${label}`);
		out.line(id);
		return;
	}
	await versions;
	if (queued) {
		out.line(queued);
	}
	out.line(`continued ${label} in ${parentId}'s session`);
	out.line(id);
}
