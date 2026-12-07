// The spawn of a job (T-26 (2)): `limen spawn`, group start and the GitHub jobs start one through
// `startSpawn`, and continue shares its handshake and versions. A spawn is an operation of T-38 (src/operation.ts):
// its validate makes every check, builds the job's context message (src/runtime/context-message.ts), reads the
// criteria of the ticket its task names from the published copy (src/job/criteria.ts, R-063), or for a review those
// of the job it reviews with Limen's fixed judgments, which its task then lists (R-064), but each `met` it carries over
// from its ticket's previous review, which its task names apart (src/job/carry-over.ts, R-177), once Limen's run of a
// ticket's criteria at the candidate passed (R-162), refuses a review or a worker of a ticket that used its review
// rounds and finds the round of one that did not (src/job/rounds.ts, R-069), builds the job's label from those facts
// and its ticket's title, or its task's first line for a job of no ticket (src/job/label.ts, T-24, R-067), and writes
// nothing, its apply names and creates the job, its context message and criteria with it, under the jobs lock after
// reading again
// what the checks relied on, and only then are the GitHub review's branch and the worktree made and the wrapper
// started, a failure of which ends the created job `failed`, so its record names what happened (T-38 (3)). The text a
// spawn reports goes to `out`, and the shared wrapper prints it when the command ends (D-061 (3)).
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import type { WrapperValues } from "../config.ts";
import { herdrBinary, openWatchTab } from "../integrations/herdr.ts";
import { hunkBinary } from "../integrations/hunk.ts";
import { type Checked, cleanedUp, type Operation, type StateView, stepFailure, validated } from "../operation.ts";
import { type CommandText, environmentError, JOB_STARTED, refused, type Success, usageError } from "../outcome.ts";
import { holdOpenDecisions } from "../owner/questions.ts";
import { BRIDGE, CLAUDE_CODE, engineInstall, installedVersion, PI } from "../platform/engine-install.ts";
import { type ProcessEnd, platform, type ScopedProcess } from "../platform/platform.ts";
import {
	addBranchWorktree,
	addDetachedWorktree,
	addNewWorktree,
	branchCommit,
	branchExists,
	commitHasFile,
	createBranch,
	isBranchName,
	repoRoot,
	resolveCommit,
	spawnBaseCommit,
	workspaceRepository,
	workspaceRoot,
	worktreeForBranch,
} from "../project/git.ts";
import { readOptional } from "../project/inherit.ts";
import { switchPlace } from "../project/modules.ts";
import { inheritedPlanning, ticketPointers } from "../project/planning.ts";
import { jobRoute, type RoleRoute } from "../project/routes.ts";
import { contextMessage } from "../runtime/context-message.ts";
import { COORDINATOR_START } from "../runtime/coordinator-registration.ts";
import { type EngineProfile, engineProfile, preflightEngine } from "../runtime/engine.ts";
import { launchWrapper } from "../runtime/launcher.ts";
import { holdsProcesses, KILL_WAIT_MS, waitForProcessGroup } from "../runtime/reap.ts";
import { jobAudience, requireJobModules, resolvePreamble } from "../runtime/roles.ts";
import { DEFAULT_PRIORITY, parsePriority, queuedLine } from "../runtime/start-queue.ts";
import { normalizeWorkerExtensions } from "../runtime/worker-extensions.ts";
import { codeOf, hasCode } from "../system-error.ts";
import { askedOf, carriedJudgments, carriedLine } from "./carry-over.ts";
import { createJob, spawnerLine } from "./creation.ts";
import { copiedCriteria, copiedTitle, type RecordedCriteria, reviewCriteria, taskTicket } from "./criteria.ts";
import { finalizeJob } from "./finalize.ts";
import type { GroupMember, GroupRun } from "./group-cabinet.ts";
import {
	claimMember,
	groupIdentity,
	groupLock,
	groupPath,
	memberSlotProblem,
	readRun,
	teamRoute,
} from "./group-cabinet.ts";
import { syncLifecycle } from "./group-events.ts";
import { memberPacket } from "./group-packet.ts";
import { holdJobSlots } from "./job-slots.ts";
import { jobLabel } from "./label.ts";
import { readRecord, transition } from "./record.ts";
import { jobsLock, newJobId } from "./reference.ts";
import { requireRoundLeft, ticketNumberOf } from "./rounds.ts";
import { type Takeover, takesOver, unlandedSummary, unlandedWork, type Work } from "./unlanded.ts";
import { ANSWER_FORM } from "./verdict.ts";

/**
 * A spawn as its flags give it, before any check: the handler reads it from the command line, and group start and the
 * GitHub jobs build it themselves (T-26). No caller gives a route: the spawn takes its job's route and time
 * limit from the published routes file, a group's job its team's (`spawnRoute`, A-030). `branchAt`, which no flag
 * gives, is the GitHub review's: `branch` does not exist yet, and the spawn makes it at that commit once the job's
 * record names it, before the worktree (`launchChecked`). `label`, which no flag gives either, is the one that the
 * GitHub module and a group's start build from their own data; every other spawn's label is built here (`spawnLabel`).
 */
export type SpawnRequest = {
	readonly task: readonly string[];
	readonly label?: string | undefined;
	readonly branch?: string | undefined;
	readonly branchAt?: string | undefined;
	readonly repo?: string | undefined;
	readonly role?: string | undefined;
	readonly review?: boolean | undefined;
	readonly base?: string | undefined;
	readonly head?: string | undefined;
	readonly taskFile?: string | undefined;
	readonly prepare?: string | undefined;
	readonly priority?: string | undefined;
	readonly extensions?: readonly string[] | undefined;
};
type SpawnOptions = {
	task: string;
	taskFile?: string;
	branch?: string;
	base?: string;
	head?: string;
	repo?: string;
	prepare?: string;
	priority?: number;
	review: boolean;
	role?: string;
	extensions: string[];
};
/**
 * The route a spawn's job runs on (A-030): its engine, provider, model and reasoning level, and its time limit in
 * milliseconds; none for a group's job, whose time limit its member's deadline gives.
 */
type SpawnRoute = RoleRoute & { readonly engine: string; readonly timeout: number | undefined };
/**
 * The worktree a spawn's validate chose, before the job has an id: the id names the new worktree's folder, and, with
 * no `--branch`, the job's own branch `limen/<id>`, so its apply places it (`worktreePlan`).
 */
type WorktreeChoice =
	| { readonly kind: "detach"; readonly ref: string }
	| { readonly kind: "reuse"; readonly path: string; readonly branch: string }
	| { readonly kind: "add-branch"; readonly branch: string }
	| { readonly kind: "add-new"; readonly branch: string | undefined };
type WorktreePlan =
	| { readonly kind: "detach"; readonly path: string; readonly ref: string }
	| { readonly kind: "reuse"; readonly path: string; readonly branch: string }
	| { readonly kind: "add-branch"; readonly path: string; readonly branch: string }
	| { readonly kind: "add-new"; readonly path: string; readonly branch: string; readonly base: string };
const HANDSHAKE_POLL_MS = 20;
/** How long spawn and continue wait for the wrapper's handshake; a constant, as no setting chooses it (R-015). */
const HANDSHAKE_MS = 10_000;
/** A team's own job, or a worker of a team, with the run it belongs to. */
type SpawnGroup = {
	run: GroupRun;
	team: string;
	role: "coordinator" | "worker";
	/** Members of the team whose jobs never ran, whose slots a start run again takes (`neverRan`). */
	replaces: readonly string[];
};
/** A team's first-round job that group start launches, and the members whose slots it takes back. */
export type TeamLaunch = { readonly run: GroupRun; readonly team: string; readonly replaces?: readonly string[] };
/**
 * The first write of a spawn's apply that its caller adds, after the re-check under the jobs lock and before the job's
 * own writes: the GitHub handoff's gate, so that a changed state ends the handoff before it writes anything.
 */
export type FirstWrite = () => Promise<void>;
/**
 * What a caller adds to a spawn: the team job a group start launches, a first write of its own (`FirstWrite`), and
 * `again`, the command line that runs it again, the `next` of its STATE_CHANGED (T-37).
 */
export type SpawnCall = {
	readonly team?: TeamLaunch;
	readonly firstWrite?: FirstWrite;
	readonly again?: string | null;
};
/**
 * Starts one job; its success names the job in `ids.job` (D-022), and its text goes to `out`. A group's in-process
 * launch ignores the result.
 */
export async function startSpawn(
	request: SpawnRequest,
	cwd: string,
	out: CommandText,
	call: SpawnCall = {},
): Promise<Success> {
	return startChecked(await checkedSpawn(request, cwd, out, call));
}
/**
 * The validate of one spawn (T-38 (1)): every check, and nothing written. A caller that has more to do between the
 * checks and the job, such as group start, which writes its run first, or the GitHub handoff, which takes its gate,
 * calls this, then `startChecked`.
 */
export function checkedSpawn(
	request: SpawnRequest,
	cwd: string,
	out: CommandText,
	call: SpawnCall = {},
): Promise<Checked<SpawnPlan, SpawnedRecord>> {
	return validated(spawnOperation(request, cwd, out, call));
}
/**
 * The writes of a validated spawn: in a group under the group's launch lock, which a group stop waits for, the apply
 * under the jobs lock, then the worktree and the wrapper.
 */
export async function startChecked(checked: Checked<SpawnPlan, SpawnedRecord>): Promise<Success> {
	const { group } = checked.plan;
	let id: string;
	try {
		id = group
			? await groupLock(`${groupPath(group.run)}/launch`, () => launchChecked(checked), "wait")
			: await launchChecked(checked);
	} catch (error) {
		// After validate every failure is a step's (T-38 (3)): the launch lock's file is a write too.
		throw stepFailure(error);
	}
	return { next: null, ids: { job: id }, text: JOB_STARTED };
}
type SpawnTask = { text: string; bytes: Buffer; raw: boolean };
/** Where the job is recorded and which repository its worktree comes from. */
type SpawnPlace = {
	readonly workspace: string | undefined;
	readonly currentRoot: string;
	readonly root: string;
	readonly repository: string;
	readonly repo: string | undefined;
};
/** What spawn's validate decided (T-38 (1)): every input of its apply, checked. */
export type SpawnPlan = {
	readonly cwd: string;
	readonly out: CommandText;
	readonly options: SpawnOptions & { readonly task: string };
	readonly loaded: SpawnTask;
	/** The job's label (`spawnLabel`), which its record keeps, its id's slug and its watch tab show (T-24). */
	readonly label: string;
	readonly group: SpawnGroup | undefined;
	readonly profile: EngineProfile;
	readonly route: SpawnRoute;
	readonly extensions: readonly string[];
	readonly place: SpawnPlace;
	readonly task: string;
	readonly role: string;
	/** The job's context message, which apply saves as `context.md` when it creates the job. */
	readonly context: string;
	/** Who runs the spawn (`spawnerLine`), read here, so a registration that does not read refuses before any write. */
	readonly spawner: string;
	readonly jobsRoot: string;
	readonly worktree: WorktreeChoice;
	/** The commit the job's work starts from, which the ticket check read and a new worktree is made at. */
	readonly baseCommit: string;
	/** The base the record names: `--base` when given, else `baseCommit`. */
	readonly base: string;
	readonly candidate: string | undefined;
	readonly branchAt: string | undefined;
	/**
	 * The ticket the task names with its criteria from the published copy, which apply records; none for no ticket. A
	 * review's are the reviewed job's with the fixed judgments (R-064 Decision 1), which its task lists, and with the
	 * `met` answers it carries over from its ticket's previous review, which its task names after them (R-177).
	 */
	readonly criteria: RecordedCriteria | undefined;
	/** The review round of that ticket the job takes, which apply records (R-069); none for a job of no round. */
	readonly ticketRound: number | undefined;
};
/** What a job spawn's apply created: its id and folder, the branch its record names, the worktree to make, its slot. */
export type SpawnedRecord = {
	readonly id: string;
	readonly jobDir: string;
	readonly branch: string;
	readonly worktree: WorktreePlan;
	readonly member: GroupMember | undefined;
};
type SpawnRecord = {
	readonly jobDir: string;
	readonly id: string;
	readonly taskBody: string | Uint8Array;
	readonly branch: string;
	readonly worktree: string;
	readonly base: string;
	readonly role: string;
	readonly member: GroupMember | undefined;
	readonly candidate: string | undefined;
};
/** A recorded job with its worktree, ready to start as a detached wrapper. */
type SpawnedJob = {
	readonly jobDir: string;
	readonly id: string;
	readonly root: string;
	readonly worktree: string;
	readonly role: string;
	readonly memberDeadline: number | undefined;
	/** The mark that the wrapper sets up after its handshake, which only a spawn gives, and its --prepare (R-101). */
	readonly setup: { readonly LIMEN_SETUP: "1"; readonly LIMEN_SETUP_PREPARE: string };
};
/** The operation of one spawn (T-38): validate decides, and apply names and creates the job under the jobs lock. */
function spawnOperation(
	request: SpawnRequest,
	cwd: string,
	out: CommandText,
	{ team, firstWrite, again = null }: SpawnCall,
): Operation<SpawnPlan, SpawnedRecord> {
	return {
		validate: (view) => validateSpawn(view, request, cwd, out, team, again),
		lock: (plan) => jobsLock(plan.place.root),
		apply: (plan) => (firstWrite ? firstWrite().then(() => createSpawn(plan)) : createSpawn(plan)),
		again,
	};
}
/**
 * Every check of a spawn, in the order the author's spawn made them; it writes nothing (T-38 (1)). `again` is the
 * command line that runs the spawn again, which a ticket the published copy lacks names in its `next`.
 */
async function validateSpawn(
	view: StateView,
	request: SpawnRequest,
	cwd: string,
	out: CommandText,
	coordinator: TeamLaunch | undefined,
	again: string | null,
): Promise<SpawnPlan> {
	const group = await spawnGroup(cwd, coordinator);
	const parsed = spawnOptions(request);
	await checkLaunchAuthority(parsed, group);
	const loaded = await readSpawnTask(parsed.task, parsed.taskFile, cwd, out);
	const options = { ...parsed, task: loaded.text };
	const extensions = await launchExtensions(group, options.extensions, cwd);
	const place = resolveSpawnPlace(cwd, group, options.repo);
	const { root, repository } = place;
	const role = options.review ? "reviewer" : (group?.role ?? options.role ?? "worker");
	// A module's role, and a workspace repository, are ways into their modules (G1.10, R-044 Decisions 6 and 19 F5).
	requireJobModules(place.root, { role, repo: place.repo });
	// A role outside the role table, a removed one's line included, refuses before the routes file is read for it.
	resolvePreamble(root, role, "argument");
	// The route comes from the copy's routes file, so a role with no route there refuses here, before any write (T-03).
	const route = spawnRoute(root, role, group);
	const profile = engineProfile(route.engine);
	preflightEngine(profile, route.model, route.provider);
	const pinnedBase = options.base ? resolveCommit(repository, options.base, "--base") : undefined;
	const pinnedHead = options.head ? resolveCommit(repository, options.head, "--head") : undefined;
	// The message's project files come from the project's published copy, so a project with none refuses here with
	// NO_PUBLISHED_COPY, before any write (A-011 (a), D-181 (3)).
	const context = contextMessage(
		root,
		jobAudience(root, { role, provider: route.provider, model: route.model }, "argument"),
	);
	const jobsRoot = `${root}/.limen/jobs`;
	// A project an older Limen recorded refuses here, before any write (T-38).
	await view.jobs(jobsRoot);
	const spawner = await spawnerLine(root);
	const branchAt = request.branchAt;
	const worktree = await chooseWorktree(view, {
		root: repository,
		review: options.review,
		jobsRoot,
		branchAt,
		...(place.repo ? { repo: place.repo } : {}),
		...(options.branch ? { requestedBranch: options.branch } : {}),
	});
	const branch = options.branch ?? "";
	// The base the ticket check reads is the one apply records and makes the worktree at; a moved base is a change.
	const baseCommit = await view.hold(
		`the base commit of a new job in ${repository}`,
		() => branchAt ?? (worktree.kind === "add-new" ? spawnBaseCommit(repository) : branchCommit(repository, branch)),
	);
	if (pinnedHead && baseCommit !== pinnedHead) {
		throw refused("REVIEW_HEAD_MOVED", `pinned review head moved before spawn: ${branch} is not at ${pinnedHead}`);
	}
	const task = spawnTaskText(loaded, options.repo, place);
	const ticketInput = { place, role, branch: options.branch, baseCommit, review: options.review, task, again };
	const { criteria, title } = await taskCriteria(view, ticketInput);
	const ticketRound = await spawnRound(view, root, role, criteria);
	if (role === "worker") {
		await checkWorkerSpawn(view, { root, repository, branch: options.branch, worktree, criteria });
	}
	await checkMemberSlot(view, group);
	// A job of any role takes a slot of the project's job limit: a review, a team's job and its members, and a GitHub
	// job too (A-014).
	await holdJobSlots(view, root);
	const facts = { role, round: ticketRound, ticket: criteria?.ticket, title, task: loaded.text };
	return {
		cwd,
		out,
		options,
		loaded,
		label: request.label ?? spawnLabel(facts),
		group,
		profile,
		route,
		extensions,
		place,
		task,
		role,
		context,
		spawner,
		jobsRoot,
		worktree,
		baseCommit,
		base: pinnedBase ?? baseCommit,
		candidate: options.review ? baseCommit : undefined,
		branchAt,
		criteria,
		ticketRound,
	};
}
/**
 * The review round a spawn's job of `role` takes, for a review or a worker whose criteria name a ticket (A-015 L3):
 * `requireRoundLeft` refuses once the ticket used its rounds, before any write, and its answer is held, so a round
 * that another job counts before apply ends the spawn in STATE_CHANGED (T-38 (2)); none for any other spawn.
 */
async function spawnRound(
	view: StateView,
	root: string,
	role: string,
	criteria: RecordedCriteria | undefined,
): Promise<number | undefined> {
	const ticket = criteria?.ticket === undefined ? undefined : ticketNumberOf(criteria.ticket);
	if (ticket === undefined || (role !== "reviewer" && role !== "worker")) {
		return undefined;
	}
	return view.hold(`the review rounds of ${ticket} in ${root}`, () => requireRoundLeft(root, ticket, view));
}
/** What a spawn's label is built from: the job's role and round, the ticket its criteria name with its title, its task. */
type SpawnFacts = {
	readonly role: string;
	readonly round: number | undefined;
	readonly ticket: string | undefined;
	readonly title: string | undefined;
	readonly task: string;
};
/**
 * The label of a spawn's job whose caller built none (T-24, R-067): for a job whose criteria name a ticket, the
 * ticket's number and title, the job's role and the round it takes; for any other job, its task's first line and its
 * role (`jobLabel`).
 */
function spawnLabel({ role, round, ticket, title, task }: SpawnFacts): string {
	const number = ticket === undefined ? undefined : ticketNumberOf(ticket);
	if (number !== undefined && title !== undefined) {
		return jobLabel({ role, round, ticket: number, title });
	}
	return jobLabel({ role, subject: task.trim().split(/\r?\n/, 1)[0] ?? "" });
}
/**
 * The route of a spawn's job of `role` in the project at `root` (A-030): a group's job runs on its team's route, which
 * `--team` gave at group start and its run holds, with the time limit its member's deadline gives (R-152 Decision 3);
 * every other job on its role's route and time limit in the published routes file (src/project/routes.ts), whose
 * refusal names the file, the role and the field. Pi is the one engine.
 */
function spawnRoute(root: string, role: string, group: SpawnGroup | undefined): SpawnRoute {
	if (group) {
		const { engine, provider, model, thinking } = teamRoute(group.run, group.team);
		return { engine, provider, model, thinking, timeout: undefined };
	}
	return { engine: "pi", ...jobRoute(root, role) };
}
/** The group a spawn launches in: the team job a group start or round names, or the caller's own membership. */
async function spawnGroup(cwd: string, coordinator: TeamLaunch | undefined): Promise<SpawnGroup | undefined> {
	if (coordinator) {
		return { run: coordinator.run, team: coordinator.team, role: "coordinator", replaces: coordinator.replaces ?? [] };
	}
	const identity = await groupIdentity(cwd);
	if (identity?.member?.role === "worker") {
		throw refused("GROUP_WORKER_SPAWN", "group workers cannot launch jobs; ask their team coordinator");
	}
	return identity?.member ? { run: identity.run, team: identity.member.team, role: "worker", replaces: [] } : undefined;
}
/**
 * The checks of a worker spawn alone: no unlanded work of a finished job (`checkNoUnlandedWork`), for the ticket its
 * criteria name, with the work of the job whose branch `--branch` takes over left out, and fewer open questions of
 * kind decision than `maxOpenDecisions` (T-05 (5), R-068).
 */
async function checkWorkerSpawn(
	view: StateView,
	spawn: {
		readonly root: string;
		readonly repository: string;
		readonly branch: string | undefined;
		readonly worktree: WorktreeChoice;
		readonly criteria: RecordedCriteria | undefined;
	},
): Promise<void> {
	const { root, repository, branch, worktree, criteria } = spawn;
	const reuses = worktree.kind === "reuse" ? worktree.path : undefined;
	await checkNoUnlandedWork(view, root, branch ? { repository, branch, reuses } : undefined, criteria?.ticket);
	await holdOpenDecisions(view, root);
}
/**
 * A worker spawn refuses while a finished job of the project holds unlanded work that nothing resolved (A-001): the
 * refusal names each such job with what it holds and both commands that resolve it, and its `next` lists them all
 * (`limen status`), since only the coordinator or the owner chooses between continuing and abandoning. A spawn with
 * `--branch` on the own branch of such a job, the repair spawn of A-015 and A-035, takes over that job's work, as a
 * continuation does, when it reuses the job's worktree or the job's worktree is gone (`takesOver`): its record is then
 * the newest on both, so only the other jobs make it refuse. A job in `needs-decision` waits for the owner's answer,
 * so it refuses only a spawn for its own ticket, which a continuation with the answer takes on: a spawn whose task
 * names another ticket passes it (T-05 (5), R-068); the job's ticket is its task's `Ticket:` path, as its record
 * holds it (R-063), until R-181. Validate holds the fact, so work that a job leaves before apply ends the spawn in
 * STATE_CHANGED. A reviewer or team coordinator works on a candidate, so its spawn does not refuse.
 */
async function checkNoUnlandedWork(
	view: StateView,
	root: string,
	takeover: Takeover | undefined,
	ticket: string | undefined,
): Promise<void> {
	const waits = (work: Work) =>
		work.state === "needs-decision" && work.ticket !== undefined && ticket !== undefined && work.ticket !== ticket;
	await view.hold(`the unlanded work of the finished jobs of ${root}`, async () => {
		const held = (await unlandedWork(root, view)).filter(
			(work) => !((takeover && takesOver(work, takeover)) || waits(work)),
		);
		if (held.length === 0) {
			return "none";
		}
		const lines = held.flatMap((work) => [
			`  ${work.id} (${work.state}): ${unlandedSummary(work)}`,
			`    limen continue ${work.id} "instruction", or limen abandon ${work.id}`,
		]);
		const jobs = held.length === 1 ? "a finished job holds" : `${held.length} finished jobs hold`;
		throw refused(
			"UNLANDED_WORK",
			[`${jobs} unlanded work; a worker spawn refuses until each is continued or abandoned:`, ...lines].join("\n"),
			"limen status",
		);
	});
}
/**
 * A worker launch needs a free slot of its team (`memberSlotProblem`): validate refuses without one, and holds the
 * fact, so a run.json that a group stop or another launch changed in between ends the spawn in STATE_CHANGED. A team's
 * own job is launched by group start or a round, from a run that its caller holds; its claim reads it under the cabinet
 * lock.
 */
async function checkMemberSlot(view: StateView, group: SpawnGroup | undefined): Promise<void> {
	if (!group) {
		return;
	}
	if (group.role === "coordinator") {
		const problem = memberSlotProblem(group.run, group.team, group.role, 0, Date.now(), group.replaces);
		if (problem) {
			throw problem;
		}
		return;
	}
	await view.hold(`the launch slots of group ${group.run.feature} (${group.run.id})`, async () => {
		const problem = memberSlotProblem(await readRun(group.run.root, group.run.id), group.team, group.role);
		if (problem) {
			throw problem;
		}
		return "free";
	});
}
/**
 * The apply of a spawn, under the jobs lock after the re-check (T-38 (2)): the jobs folder, the job's id, its member
 * slot, the folder of job worktrees, then the created record. It makes no branch, so a crash before the record leaves
 * none that no record names.
 */
async function createSpawn(plan: SpawnPlan): Promise<SpawnedRecord> {
	const { options, group, place, jobsRoot } = plan;
	const { root, repository } = place;
	await mkdir(jobsRoot, { recursive: true });
	// The new token stays unique while the jobs lock is held, until the job's creation has made its folder (T-20 (1)).
	const id = await newJobId(root, plan.label);
	const member = group
		? await claimMember(group.run, group.team, group.role, id, undefined, 0, group.replaces)
		: undefined;
	const branch = options.branch ?? `limen/${id}`;
	const worktreeRoot = `${dirname(repository)}/.${basename(repository)}-limen-worktrees`;
	await mkdir(worktreeRoot, { recursive: true });
	const worktree = worktreePlan(plan.worktree, `${worktreeRoot}/${id}`, branch, plan.baseCommit);
	const jobDir = `${jobsRoot}/${id}`;
	const taskBody = await jobTaskBody(plan, plan.candidate, member);
	await createSpawnedJob(plan, {
		jobDir,
		id,
		taskBody,
		branch,
		worktree: worktree.path,
		base: plan.base,
		role: plan.role,
		member,
		candidate: plan.candidate,
	});
	return { id, jobDir, branch, worktree, member };
}
/**
 * The steps after a spawn's apply: the job's record exists, so a failure to make the GitHub review's branch, the
 * worktree or the wrapper ends it `failed` with the reason (T-38 (3)). Returns the job's id.
 */
async function launchChecked(checked: Checked<SpawnPlan, SpawnedRecord>): Promise<string> {
	const { plan } = checked;
	const { options, group, place } = plan;
	const { jobDir, id, branch, worktree: planned, member } = await checked.apply();
	try {
		if (plan.branchAt) {
			createBranch(place.repository, branch, plan.branchAt);
		}
		const worktree = executeWorktree(place.repository, planned);
		const setup = { LIMEN_SETUP: "1", LIMEN_SETUP_PREPARE: options.prepare ?? "" } as const;
		const memberDeadline = member?.deadline;
		await launchSpawnedJob(plan, {
			jobDir,
			id,
			root: place.root,
			worktree,
			role: plan.role,
			memberDeadline,
			setup,
		});
	} catch (error) {
		throw await cleanedUp(error, async () => {
			const detail = `${group ? "group launch" : "spawn"} failed: ${String(error)}`;
			await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		});
	}
	return id;
}
/**
 * Outside a group no job may claim the owner-facing lead; a group launch keeps its recorded branches and roles, and
 * runs on its team's recorded route (`spawnRoute`), which no flag gives.
 */
async function checkLaunchAuthority(parsed: SpawnOptions, group: SpawnGroup | undefined): Promise<void> {
	if (!group) {
		const roleClaim = claimsOwnerFacingLead(parsed.role);
		if (roleClaim) {
			throw refused("SPAWN_LEAD_ROLE", roleClaim);
		}
		return;
	}
	const run = group.run;
	if (parsed.repo || (parsed.branch && !parsed.review) || (parsed.role && parsed.role !== group.role)) {
		throw usageError(
			"GROUP_LAUNCH_FLAGS",
			"group launches use isolated new branches and recorded roles; omit --repo, an ordinary --branch and --role",
		);
	}
	if (parsed.review) {
		const teamBranches = await Promise.all(
			run.members
				.filter((member) => member.team === group.team)
				.map(async (member) => (await readRecord(`${run.root}/.limen/jobs/${member.id}`))?.branch ?? ""),
		);
		if (!teamBranches.includes(parsed.branch ?? "")) {
			throw refused("GROUP_REVIEW_BRANCH", "group review requires a candidate branch owned by this team");
		}
	}
}
/** A group launch takes its team's recorded extensions; --extension must then name the same ones. */
async function launchExtensions(
	group: SpawnGroup | undefined,
	requested: readonly string[],
	cwd: string,
): Promise<string[]> {
	const recorded = group?.run.teamExtensions?.[group.team];
	const extensions = await (recorded
		? normalizeWorkerExtensions(recorded, cwd, "record")
		: normalizeWorkerExtensions(requested, cwd));
	if (
		recorded &&
		requested.length &&
		JSON.stringify(await normalizeWorkerExtensions(requested, cwd)) !== JSON.stringify(extensions)
	) {
		throw usageError(
			"GROUP_EXTENSIONS",
			"group launches require the recorded team extensions; omit --extension to inherit them",
		);
	}
	return extensions;
}
function resolveSpawnPlace(cwd: string, group: SpawnGroup | undefined, repoFlag: string | undefined): SpawnPlace {
	const workspace = group ? undefined : workspaceRoot(cwd);
	const currentRoot = workspace ?? repoRoot(cwd);
	// A job that spawns from its own worktree keeps its canonical root and repository.
	const inherited = group || workspace ? undefined : inheritedPlanning(currentRoot);
	const root = group?.run.root ?? inherited?.root ?? currentRoot;
	if (workspace && !repoFlag) {
		throw usageError("REPO_REQUIRED", "workspace spawn requires --repo <immediate-child>");
	}
	if (!workspace && repoFlag) {
		throw usageError("REPO_OUTSIDE_WORKSPACE", "--repo is available only from a non-Git workspace coordinator");
	}
	let repository = currentRoot;
	if (workspace) {
		repository = workspaceRepository(root, repoFlag ?? "");
	} else if (group) {
		repository = root;
	}
	return { workspace, currentRoot, root, repository, repo: repoFlag ?? inherited?.repo };
}
function spawnTaskText(loaded: SpawnTask, repoFlag: string | undefined, place: SpawnPlace): string {
	if (!loaded.raw && place.workspace) {
		return workspaceTask(loaded.text, place.root, repoFlag ?? "");
	}
	return loaded.text;
}
/** The worktree `choice` with the job's id: the folder of a new worktree and, with no `--branch`, the job's branch. */
function worktreePlan(choice: WorktreeChoice, path: string, branch: string, base: string): WorktreePlan {
	if (choice.kind === "detach") {
		return { kind: "detach", path, ref: choice.ref };
	}
	if (choice.kind === "reuse") {
		return choice;
	}
	if (choice.kind === "add-branch") {
		return { kind: "add-branch", path, branch: choice.branch };
	}
	return { kind: "add-new", path, branch: choice.branch ?? branch, base };
}
/** What a spawn's criteria come from: its place, its role, its `--branch`, its base commit, its task and its rerun. */
type CriteriaInput = {
	readonly place: SpawnPlace;
	readonly role: string;
	readonly branch: string | undefined;
	readonly baseCommit: string;
	/** Whether the job reviews `baseCommit` as its candidate (`--review`). */
	readonly review: boolean;
	readonly task: string;
	readonly again: string | null;
};
/**
 * The tickets of a spawn's `task`: each pointer under `spec/` must be at the base commit, and the criteria of the one
 * ticket it names come from the published copy, which must hold the ticket's last commit on main, after the one check
 * of a ticket on the copy's text, so the job's branch cannot change them (A-031 (2), R-063, R-065); none for a
 * task that names no ticket (Decision 5). A review's come from the job it reviews instead, its task's own pointers
 * left unread (R-064 Decisions 1 and 12 (2)), and the review of a ticket's job refuses until Limen's run of its
 * criteria at the candidate, `baseCommit`, passed (R-162 Decision 1); validate holds them with that job, so a newer job
 * on the branch before apply, such as a continuation, ends the spawn in STATE_CHANGED. A review of a candidate records
 * with them the `met` answers it carries over from its ticket's previous review (`withCarried`, R-177). With them comes
 * the title of their ticket, which the job's label shows (T-24, R-067): from the same text of the copy as a worker's
 * criteria, and for a review from the copy now (`copiedTitle`), since its criteria come from a record.
 */
async function taskCriteria(view: StateView, input: CriteriaInput): Promise<TaskCriteria> {
	const { place, baseCommit, task } = input;
	assertTicketsAtBase(place.repository, baseCommit, task);
	if (input.role === "reviewer") {
		const { branch } = input;
		const read = () => reviewCriteria(view, place, branch, baseCommit, input.again);
		const { criteria: held } = await view.hold(`the reviewed job of branch ${branch ?? "(none)"}`, read);
		const criteria = input.review ? await withCarried(view, place, held, baseCommit) : held;
		return { criteria, title: criteria.ticket === undefined ? undefined : copiedTitle(place.root, criteria.ticket) };
	}
	const ticket = taskTicket(task);
	return ticket === undefined ? { criteria: undefined, title: undefined } : copiedCriteria(place, ticket, input.again);
}
/**
 * The criteria `criteria` of a review of the commit `candidate`, with the `met` answers it carries over from its
 * ticket's previous review when it carries one at least (`carriedJudgments`, R-177 Change 3), held, so a review that
 * another job ends with a verdict before apply ends the spawn in STATE_CHANGED (T-38 (2)).
 */
async function withCarried(
	view: StateView,
	place: SpawnPlace,
	criteria: RecordedCriteria,
	candidate: string,
): Promise<RecordedCriteria> {
	const read = () => carriedJudgments(view, place, criteria, candidate);
	const carried = await view.hold(`the judgments a review of ${candidate.slice(0, 12)} carries over`, read);
	return carried.length === 0 ? criteria : { ...criteria, carried };
}
/** The criteria a spawn records, none for a job of no ticket, and their ticket's title, none with no ticket. */
type TaskCriteria = { readonly criteria: RecordedCriteria | undefined; readonly title: string | undefined };
function assertTicketsAtBase(repository: string, baseCommit: string, task: string): void {
	for (const { path } of ticketPointers(task)) {
		if (path.startsWith("spec/") && !commitHasFile(repository, baseCommit, path)) {
			throw refused("TICKET_NOT_AT_BASE", `ticket ${path} is missing from the base commit`);
		}
	}
}
async function jobTaskBody(
	plan: SpawnPlan,
	candidate: string | undefined,
	member: GroupMember | undefined,
): Promise<string | Uint8Array> {
	const { task, loaded, group } = plan;
	const review = candidate === undefined ? undefined : reviewTail(candidate, plan.criteria);
	let taskBody: string | Uint8Array = `${task.trim()}\n`;
	if (loaded.raw) {
		// A task file's bytes stay as they are, and a review's tail follows them after a blank line (R-064 Decision 12 (4)).
		const gap = loaded.bytes.at(-1) === NEWLINE ? "\n" : "\n\n";
		taskBody = review === undefined ? loaded.bytes : Buffer.concat([loaded.bytes, Buffer.from(`${gap}${review}`)]);
	} else if (review !== undefined) {
		taskBody = `${task.trim()}\n\n${review}`;
	}
	if (group && member) {
		taskBody = `${await memberPacket(group.run, group.team, member)}\n\n${taskBody}`;
	}
	return taskBody;
}
/** The byte of a line end, which a task file's last byte is when it ends its last line. */
const NEWLINE = 0x0a;
/**
 * What a review's task ends with (R-064 Decision 9): its candidate, then each judgment the review asks, one line
 * `<ID>: <text>` each, under the line that gives the answer's form, and after them one line per judgment it carries
 * over, which names it not asked with the job and the sha it comes from (R-177 Change 4); a Check is Limen's to run,
 * so none is listed.
 */
function reviewTail(candidate: string, criteria: RecordedCriteria | undefined): string {
	const carried = criteria?.carried ?? [];
	const asked = askedOf(criteria?.criteria, carried).map(({ id, text }) => `${id}: ${text}\n`);
	const lines = [...asked, ...carried.map((one) => `${carriedLine(one)}\n`)];
	const answers =
		lines.length === 0 ? "" : `\nAnswer each criterion on a line of its own: ${ANSWER_FORM}.\n${lines.join("")}`;
	return `Candidate commit: ${candidate}.\n${answers}`;
}
/**
 * The time limit of a spawn's job in milliseconds: its route's, or for a group's job what its member's deadline, else
 * the run's, leaves of it now, at least 1 ms, as its wrapper gets it (`startDetachedJob`).
 */
function spawnTimeout(plan: SpawnPlan, member: GroupMember | undefined): number | undefined {
	const deadline = plan.group ? (member?.deadline ?? plan.group.run.deadline) : undefined;
	return deadline === undefined ? plan.route.timeout : Math.max(1, deadline - Date.now());
}
async function createSpawnedJob(plan: SpawnPlan, record: SpawnRecord): Promise<void> {
	const { group, place, route } = plan;
	const { member, candidate } = record;
	const timeout = spawnTimeout(plan, member);
	await createJob(record.jobDir, {
		task: record.taskBody,
		spawner: plan.spawner,
		context: plan.context,
		label: plan.label,
		branch: record.branch,
		worktree: record.worktree,
		base: record.base,
		role: record.role,
		engine: plan.profile.id,
		priority: plan.options.priority ?? DEFAULT_PRIORITY,
		model: route.model,
		provider: route.provider,
		thinking: route.thinking,
		...(timeout === undefined ? {} : { timeout }),
		extensions: plan.extensions,
		...(place.repo ? { repo: place.repo } : {}),
		...(group && member ? { group: { id: group.run.id, team: group.team } } : {}),
		...(candidate ? { candidate } : {}),
		...(plan.criteria ? { criteria: plan.criteria } : {}),
		...(plan.ticketRound === undefined ? {} : { round: plan.ticketRound }),
	});
}
/** Starts the created job as a detached wrapper, which moves it to running (src/runtime/wrapper.ts). */
async function launchSpawnedJob(plan: SpawnPlan, job: SpawnedJob): Promise<void> {
	await startDetachedJob(plan, job, recordVersions(job.jobDir));
}
/**
 * Records the versions of the engine and the tools while the job starts or runs; a job that ended before the probes
 * answered keeps none, since nothing writes after a terminal state.
 */
export async function recordVersions(jobDir: string): Promise<void> {
	const versions = await capturedVersions();
	await transition(jobDir, { from: ["starting", "running"], set: { versions } });
}
async function startDetachedJob(plan: SpawnPlan, job: SpawnedJob, versions: Promise<void>): Promise<void> {
	const { label, route, group, out } = plan;
	const { jobDir, id, root } = job;
	await openWatchTab({ jobDir, label, cwd: root, logPath: `${jobDir}/log`, role: job.role });
	const environment: WrapperValues = {
		LIMEN_JOB_DIR: jobDir,
		LIMEN_WORKTREE: job.worktree,
		LIMEN_TASK_FILE: `${jobDir}/task.md`,
		LIMEN_JOB_ID: id,
		LIMEN_LABEL: label,
		LIMEN_CONTEXT_ROOT: root,
		...job.setup,
	};
	if (group) {
		environment.LIMEN_GROUP_ID = group.run.id;
		environment.LIMEN_TEAM_ID = group.team;
		environment.LIMEN_TIMEOUT_MS = String(Math.max(1, (job.memberDeadline ?? group.run.deadline) - Date.now()));
	}
	environment.LIMEN_PROVIDER = route.provider;
	environment.LIMEN_THINKING = route.thinking;
	environment.LIMEN_MODEL = route.model;
	if (route.timeout !== undefined) {
		environment.LIMEN_TIMEOUT_MS = String(route.timeout);
	}
	let wrapper: ScopedProcess;
	try {
		wrapper = await launchWrapper(id, environment);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw await cleanedUp(error, async () => {
			await versions.catch(() => {});
			await finalizeJob(jobDir, {
				state: "failed",
				failure: { kind: "launch", detail: `failed to launch wrapper: ${message}` },
			});
		});
	}
	await waitForHandshake(jobDir, wrapper);
	if (group) {
		await syncLifecycle(group.run, "skip");
	}
	const queued = await queuedLine(jobDir, label);
	const state = (await readRecord(jobDir))?.state;
	if (state !== "running") {
		const detail = lastLimenDetail(jobDir);
		await versions.catch(() => {});
		out.line(detail ? `${state} ${label}\n${detail}` : `${state} ${label}`);
		out.line(id);
		return;
	}
	await versions.catch(() => {});
	out.line(queued ?? `started ${label}`);
	out.line(id);
}
/**
 * The worktree a spawn takes, chosen before the job has an id. A `--branch`'s choice is held: a branch that gains a
 * live job, a worktree or a commit in between ends the spawn in STATE_CHANGED. Without `--branch` the job makes its own
 * new branch, which needs no fact.
 */
async function chooseWorktree(
	view: StateView,
	input: {
		readonly root: string;
		readonly review: boolean;
		readonly requestedBranch?: string;
		readonly branchAt: string | undefined;
		readonly repo?: string;
		readonly jobsRoot: string;
	},
): Promise<WorktreeChoice> {
	const { root, requestedBranch: branch } = input;
	if (input.review && !branch) {
		throw usageError("REVIEW_NEEDS_BRANCH", "--review requires --branch <candidate-branch>");
	}
	if (branch === undefined) {
		return { kind: "add-new", branch: undefined };
	}
	if (!isBranchName(root, branch)) {
		throw usageError("BAD_BRANCH", `--branch ${JSON.stringify(branch)} is no name git takes for a branch`);
	}
	if (input.branchAt !== undefined) {
		// The GitHub review's branch: the spawn makes it once the job's record names it, so it must not exist yet.
		await view.hold(`branch ${branch} in ${root}`, () => {
			if (branchExists(root, branch)) {
				throw refused(
					"BRANCH_EXISTS",
					`branch ${branch} already exists in ${root}, so a review cannot pin a new one there`,
				);
			}
			return "absent";
		});
		return { kind: "detach", ref: branch };
	}
	return view.hold(`branch ${branch} in ${root}`, async () => {
		if (input.review) {
			if (!branchExists(root, branch)) {
				throw refused("BRANCH_MISSING", `candidate branch ${branch} does not exist`);
			}
			return { kind: "detach", ref: branch } as const;
		}
		if (!branchExists(root, branch)) {
			return { kind: "add-new", branch } as const;
		}
		const existing = worktreeForBranch(root, branch);
		if (existing && resolve(existing.path) === resolve(root)) {
			throw refused(
				"BRANCH_IN_PRIMARY",
				`branch ${branch} is checked out in the primary worktree, so the job cannot get its own worktree; switch the primary worktree to another branch, or omit --branch`,
			);
		}
		if (await liveJobUsesBranch(view, input.jobsRoot, branch, input.repo)) {
			throw refused("BRANCH_LIVE_JOB", `branch ${branch} already has a live job`);
		}
		return existing
			? ({ kind: "reuse", path: existing.path, branch } as const)
			: ({ kind: "add-branch", branch } as const);
	});
}
function executeWorktree(root: string, plan: WorktreePlan): string {
	if (plan.kind === "detach") {
		addDetachedWorktree(root, plan.path, plan.ref);
	}
	// A prune that decided before this job's record was created may have taken the reused worktree; restore it.
	if (plan.kind === "add-branch" || (plan.kind === "reuse" && !existsSync(plan.path))) {
		addBranchWorktree(root, plan.path, plan.branch);
	}
	if (plan.kind === "add-new") {
		addNewWorktree(root, plan.path, plan.branch, plan.base);
	}
	return plan.path;
}
function claimsOwnerFacingLead(role: string | undefined): string | undefined {
	if (role === "coordinator" || role === "lead") {
		return `refusing spawn --role coordinator/lead: managed team coordinators come only from limen group start; the owner-facing lead is the coordinator of the project, which ${COORDINATOR_START} <project root> runs in a Herdr pane, with hook/group-peer.ts loaded, which loads only while the group module is on in ${switchPlace("group")}; reload that pane once the switch is published — never limen spawn a substitute lead job`;
	}
}

/** The checked options of a spawn; a value that does not hold is a usage error, in validate. */
function spawnOptions(request: SpawnRequest): SpawnOptions {
	const role = request.role?.trim();
	if (role !== undefined && !/^[a-z][a-z0-9-]*$/.test(role)) {
		throw usageError("BAD_ROLE", "--role must be a lowercase name");
	}
	const priority = parsePriority(request.priority);
	if (request.review && role) {
		throw usageError("REVIEW_WITH_ROLE", "--role and --review cannot be combined");
	}
	// The drop of empty words and lone `--` words happens in the shared parser, on the command line only (`dropsDashes`
	// of the task in src/registry.ts); an in-process caller of `startSpawn` passes a task without them.
	const task = request.task;
	checkTask(request, task);
	const checked: SpawnOptions = {
		task: request.taskFile ? "" : task.join(" "),
		extensions: [...(request.extensions ?? [])],
		review: request.review ?? false,
		...(role ? { role } : {}),
		...(request.taskFile ? { taskFile: request.taskFile } : {}),
		...(priority ? { priority } : {}),
	};
	for (const key of ["prepare", "branch", "base", "head", "repo"] as const) {
		const value = request[key];
		if (value) {
			checked[key] = value;
		}
	}
	return checked;
}
/**
 * Checks the task words `task` against the flags of `values`: a task is the words or the file of `--task-file`, never
 * both, since words beside the file named only the job's label, which Limen builds now (T-24, R-067).
 */
function checkTask(values: SpawnRequest, task: readonly string[]): void {
	if ((values.base || values.head) && !values.review) {
		throw usageError("PIN_WITHOUT_REVIEW", "--base and --head require --review");
	}
	if (values.taskFile && task.length) {
		throw usageError(
			"TASK_TWICE",
			"--task-file gives the job's task, so spawn takes no task words beside it; Limen builds the job's label from its record, so give the file alone",
		);
	}
	if (!values.taskFile && !task.join(" ").trim()) {
		throw usageError("NO_TASK", "spawn requires task text");
	}
}
async function readSpawnTask(
	task: string,
	taskFile: string | undefined,
	cwd: string,
	out: CommandText,
): Promise<{ text: string; bytes: Buffer; raw: boolean }> {
	const source = taskFile ?? (task === "-" ? "-" : undefined);
	if (!source) {
		if (/``| {2}/.test(task)) {
			out.line("warning: empty backticks or doubled spaces in the task; single-quote it or pass --task-file");
		}
		return { text: task, bytes: Buffer.from(task), raw: false };
	}
	const bytes = source === "-" ? readFileSync(0) : await taskFileBytes(resolve(cwd, source));
	const text = bytes.toString("utf8");
	if (!text.trim()) {
		throw usageError("NO_TASK", "spawn requires task text");
	}
	return { text, bytes, raw: true };
}
/**
 * The bytes of `--task-file`: a path that names no file, or a folder, is a usage error (T-02); a file the system does
 * not let Limen read is the environment's failure.
 */
async function taskFileBytes(path: string): Promise<Buffer> {
	try {
		return await readFile(path);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			throw usageError("BAD_TASK_FILE", `--task-file ${path} does not exist`);
		}
		if (hasCode(error, "EISDIR")) {
			throw usageError("BAD_TASK_FILE", `--task-file ${path} is a folder; name the file that holds the task`);
		}
		const reason = error instanceof Error ? error.message : String(error);
		throw environmentError("TASK_FILE_UNREADABLE", `--task-file ${path} cannot be read: ${reason}`);
	}
}
/** The first line `--version` prints after the words `command`, a program and its first arguments; "" when it fails. */
function probeVersion(command: readonly [string, ...string[]]): Promise<string> {
	return new Promise((resolve) => {
		const [program, ...words] = command;
		const child = spawn(program, [...words, "--version"], { stdio: ["ignore", "pipe", "ignore"] });
		let output = "";
		const timer = setTimeout(() => child.kill("SIGKILL"), 1_000);
		const done = (value: string) => {
			clearTimeout(timer);
			resolve(value);
		};
		child.stdout?.on("data", (chunk: Buffer | string) => (output += chunk));
		child
			.once("error", () => done(""))
			.once("close", (code) => done(code === 0 ? (output.trim().split("\n")[0] ?? "") : ""));
	});
}
/**
 * The versions of Pi, the bridge and Claude Code in root's install, read from their package.json files, so no process
 * starts for them and a job names the Claude Code it ran, which has no declared version (D-178 (4)); then those of
 * Herdr and Hunk when found. The versions are a side channel of the spawn, which starts this before it awaits it, so it
 * never rejects on a package (T-01): a missing package.json is "unavailable", the expected absence of an install not
 * made yet, and a file it cannot read or that names no version is "unreadable" with the code of why, which the record
 * keeps.
 */
export async function capturedVersions(): Promise<string> {
	const install = engineInstall();
	const packages: ReadonlyArray<readonly [string, string]> = [
		[PI.package, install.pi],
		[BRIDGE.package, install.bridge],
		[CLAUDE_CODE.package, install.claudeCode],
	];
	const engine = packages.map(([name, folder]) => `${name} ${versionWord(folder)}\n`);
	const herdr = herdrBinary();
	const hunk = hunkBinary();
	const herdrVersion = herdr && (await probeVersion([herdr]));
	const hunkVersion = hunk && (await probeVersion([hunk]));
	return `${engine.join("")}${herdrVersion ? `herdr ${herdrVersion}\n` : ""}${hunkVersion ? `hunk ${hunkVersion}\n` : ""}`;
}
/**
 * The word for the version of the installed package in `folder`: its version, "unavailable" when its package.json is
 * missing, or "unreadable (<code>)" when the read fails for another reason or the file names no version string.
 */
function versionWord(folder: string): string {
	let version: ReturnType<typeof installedVersion>;
	try {
		version = installedVersion(folder);
	} catch (error) {
		return `unreadable (${codeOf(error) ?? (error instanceof Error ? error.name : "no error code")})`;
	}
	if (version === undefined) {
		return "unavailable";
	}
	return typeof version === "string" ? version : `unreadable (${version.code})`;
}
function workspaceTask(task: string, root: string, repo: string): string {
	let rewritten = task;
	for (const { pointer, path } of ticketPointers(task)) {
		if (path.startsWith("spec/")) {
			rewritten = rewritten.replace(pointer, pointer.replace(path, `${root}/${path}`));
		}
	}
	return `Repository: ${repo}. Work only in this repository.\n\n${rewritten}`;
}
async function liveJobUsesBranch(view: StateView, jobsRoot: string, branch: string, repo?: string): Promise<boolean> {
	for (const id of await view.jobs(jobsRoot)) {
		const record = await view.record(`${jobsRoot}/${id}`);
		if (record?.branch === branch && (!repo || record.repo === repo) && (await holdsProcesses(record))) {
			return true;
		}
	}
	return false;
}
/**
 * The terminal Limen line of the job's log, without its time: the end of a job that ended before its spawn returned.
 * Lines after it, such as the end of its scope or its tab, do not say how it ended.
 */
function lastLimenDetail(jobDir: string): string {
	const log = readOptional(`${jobDir}/log`) ?? "";
	const line = log.split("\n").findLast((entry) => /^\[limen [^\]]*\] (?:done|failed|stopped):/.test(entry)) ?? "";
	const close = line.indexOf("] ");
	return close === -1 ? line : line.slice(close + 2);
}
/**
 * Waits for the wrapper's handshake, its transition from starting (src/runtime/wrapper.ts); ends the job without it: at
 * its bound, `bound` ms, or as soon as the wrapper's process ends with the job still starting, which no later handshake
 * follows. The error and the job's failure name which of the two applied (A-099).
 */
export async function waitForHandshake(jobDir: string, wrapper: ScopedProcess, bound = HANDSHAKE_MS): Promise<void> {
	let end: ProcessEnd | undefined;
	void wrapper.ended.then((value) => {
		end = value;
	});
	const deadline = Date.now() + bound;
	while (Date.now() < deadline && end === undefined) {
		if ((await readRecord(jobDir))?.state !== "starting") {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, HANDSHAKE_POLL_MS));
	}
	// A wrapper that moved the job and then ended at once ran, so the record is read once more after its end.
	if ((await readRecord(jobDir))?.state !== "starting") {
		return;
	}
	// The cause is fixed before Limen's own TERM below, whose end of the wrapper would read as one from outside (A-099).
	const cause =
		end === undefined
			? `it did not leave starting within ${bound / 1000} s`
			: `it ended with ${end.signal ?? `exit code ${end.code ?? "unknown"}`} before its handshake`;
	platform.signalProcessGroup(wrapper.pid, "SIGTERM");
	if (!(await waitForProcessGroup(wrapper.pid, 1_000))) {
		platform.signalProcessGroup(wrapper.pid, "SIGKILL");
		await waitForProcessGroup(wrapper.pid, KILL_WAIT_MS);
	}
	throw await cleanedUp(
		environmentError("WRAPPER_NOT_READY", `detached wrapper did not start (${cause}); inspect the job record`),
		async () => {
			const detail = `detached wrapper did not become ready (${cause})`;
			await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		},
	);
}
