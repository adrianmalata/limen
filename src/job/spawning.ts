// The spawn of a job (T-26 (2)): `limen spawn`, group start and the GitHub jobs start one through `startSpawn`, and
// continue shares its handshake and versions. A spawn is an operation of T-38 (src/operation.ts): its validate makes
// every check, builds the job's context message (src/runtime/context-message.ts), resolves a worker's or a reviewer's
// ticket from the number its command line gives, never from task text, which those roles refuse: a reviewer reviews the
// branch of the ticket's newest finished worker with unlanded work, a worker takes that branch over as a repair, and a
// worker's validate holds the move of a planned ticket to `active/` (`startOperation`), which its apply commits before
// the job exists (A-073, R-181); code alone builds its task from the ticket's sections as the published copy holds them
// and the criteria its record holds (`ticketTask`, T-07, R-182), with the ticket's active owner decisions
// (src/owner/decisions.ts, A-034, R-179) and a repair's or a re-review's prior findings, the file Limen filed on main
// for the branch's newest review, which a spawn waits for (src/job/prior-findings.ts, A-035, R-183), and the
// coordinator adds only a seam, `--seam`, which the commit the job starts from must hold, and a lead, `--note`; code
// alone builds a quality pass's task too, from the landings on main since the newest findings file (`qualityTask`,
// R-079); a role that takes a task, a group's member and an in-process caller give a task instead, which the seam and
// the lead follow too. It reads the criteria of the ticket from the published copy (src/job/criteria.ts, R-063), or for
// a review those of the job it reviews with Limen's fixed judgments, which its task then lists (R-064), but each `met`
// it carries over from its ticket's previous review, which its task names apart (src/job/carry-over.ts, R-177), once
// Limen's run of a ticket's criteria at the candidate passed (R-162), refuses a review or a worker of a ticket that
// used its review rounds and finds the round of one that did not (src/job/rounds.ts, R-069), builds the job's label
// from those facts and its ticket's title, or its task's first line for a job of no ticket (src/job/label.ts, T-24,
// R-067), and writes nothing, its apply names and creates the job, its context message and criteria with it, under the
// jobs lock after reading again what the checks relied on, and only then are the GitHub review's branch and the
// worktree made and the wrapper started, a failure of which ends the created job `failed`, so its record names what
// happened (T-38 (3)). The text a spawn reports goes to `out`, and the shared wrapper prints it when the command ends
// (D-061 (3)).
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { type Clock, heldWithin, processClock, systemClock } from "../clock.ts";
import type { WrapperValues } from "../config.ts";
import { herdrBinary, openWatchTab } from "../integrations/herdr.ts";
import { hunkBinary } from "../integrations/hunk.ts";
import { limitValue } from "../limit-registry.ts";
import { withLock } from "../lock.ts";
import { type Checked, cleanedUp, type Operation, type StateView, stepFailure, validated } from "../operation.ts";
import {
	type CommandText,
	environmentError,
	isRefusal,
	JOB_STARTED,
	type Refusal,
	refused,
	type Success,
	usageError,
} from "../outcome.ts";
import { activeDecisions, decisionLine } from "../owner/decisions.ts";
import { holdOpenDecisions } from "../owner/questions.ts";
import { limenCommand } from "../parser.ts";
import { BRIDGE, CLAUDE_CODE, engineInstall, installedVersion, PI } from "../platform/engine-install.ts";
import { type ProcessEnd, platform, type ScopedProcess } from "../platform/platform.ts";
import {
	addBranchWorktree,
	addDetachedWorktree,
	addNewWorktree,
	branchCommit,
	branchExists,
	commitHasFile,
	commitHasPath,
	createBranch,
	isBranchName,
	repoRoot,
	resolveCommit,
	spawnBaseCommit,
	treeFiles,
	workspaceRepository,
	workspaceRoot,
	worktreeForBranch,
} from "../project/git.ts";
import { readOptional } from "../project/limen-package.ts";
import { inheritedPlanning, ticketPointers } from "../project/planning.ts";
import { qualityWindow, windowStart } from "../project/quality-window.ts";
import { jobRoute, type RoleRoute } from "../project/routes.ts";
import { contextMessage } from "../runtime/context-message.ts";
import { COORDINATOR_START } from "../runtime/coordinator-registration.ts";
import { type EngineProfile, engineProfile, preflightEngine } from "../runtime/engine.ts";
import { launchWrapper } from "../runtime/launcher.ts";
import { holdsProcesses, KILL_WAIT_MS, waitForProcessGroup } from "../runtime/reap.ts";
import {
	jobAudience,
	requireJobModules,
	resolvePreamble,
	runnerRoleRefusal,
	startedByRunner,
} from "../runtime/roles.ts";
import { DEFAULT_PRIORITY, parsePriority, queuedLine } from "../runtime/start-queue.ts";
import { normalizeWorkerExtensions } from "../runtime/worker-extensions.ts";
import { bestEffort, bestEffortSync, type SideError, type SideFailureSink, sideFailure } from "../side.ts";
import { type Criterion, criterionLine, isSurvey } from "../spec/acceptance.ts";
import { sectionNamed } from "../spec/sections.ts";
import { type Moved, type MovePlan, openTicketFolder, startOperation } from "../spec/ticket-moves.ts";
import { TICKET_FORM, ticketNumbersIn } from "../spec/ticket-number.ts";
import { codeOf, hasCode } from "../system-error.ts";
import { askedOf, carriedJudgments, carriedLine } from "./carry-over.ts";
import { createJob, spawnerLine } from "./creation.ts";
import { copiedCriteria, type RecordedCriteria, reviewCriteria, taskTicket, ticketInCopy } from "./criteria.ts";
import { finalizeJob } from "./finalize.ts";
import { syncLifecycle } from "./group-events.ts";
import { memberPacket } from "./group-packet.ts";
import type { GroupMember, GroupRun } from "./group-registry.ts";
import {
	claimMember,
	groupIdentity,
	groupLock,
	groupPath,
	memberSlotProblem,
	readRun,
	teamRoute,
} from "./group-registry.ts";
import { holdJobSlots } from "./job-slots.ts";
import { jobLabel } from "./label.ts";
import { PRIOR_FINDINGS, priorFindings } from "./prior-findings.ts";
import { type JobRecord, readRecord, recordSideFailure, TEAM_ROLE, transition } from "./record.ts";
import { jobsLock, newJobId } from "./reference.ts";
import { requireRoundLeft, ticketNumberOf } from "./rounds.ts";
import { newestWork, type Takeover, takesOver, unlandedSummary, unlandedWork, type Work } from "./unlanded.ts";
import { ANSWER_FORM } from "./verdict.ts";

/**
 * A spawn as its flags give it, before any check: the handler reads it from the command line, and group start and the
 * GitHub jobs build it themselves (T-26). No caller gives a route: the spawn takes its job's route and time
 * limit from the published routes file, a group's job its team's (`spawnRoute`, A-030). `branchAt`, which no flag
 * gives, is the GitHub review's: `branch` does not exist yet, and the spawn makes it at that commit once the job's
 * record names it, before the worktree (`launchChecked`). `label`, which no flag gives either, is the one that the
 * GitHub module and a group's start build from their own data; every other spawn's label is built here (`spawnLabel`).
 * `line` is the command line's: its role and the words after it, which name a worker's or a reviewer's ticket by its
 * number, or a task for any other role and in a group (`askedSubject`, R-181); an in-process caller gives `task`, with
 * `review` for a reviewer, instead, and its role is its group's or else a worker's or a reviewer's. `seam` is the path
 * the coordinator names for the job to start at, which the task holds under `SEAM_HEADING` once its base commit is
 * found to hold it, and `note` the coordinator's lead, which the task holds under `LEAD_HEADING` (T-07).
 */
export type SpawnRequest = {
	readonly task: readonly string[];
	readonly line?: SpawnLine | undefined;
	readonly seam?: string | undefined;
	readonly note?: string | undefined;
	readonly label?: string | undefined;
	readonly branch?: string | undefined;
	readonly branchAt?: string | undefined;
	readonly repo?: string | undefined;
	readonly review?: boolean | undefined;
	readonly base?: string | undefined;
	readonly head?: string | undefined;
	readonly taskFile?: string | undefined;
	readonly prepare?: string | undefined;
	readonly priority?: string | undefined;
	readonly extensions?: readonly string[] | undefined;
};
/** The words of `limen spawn` on the command line: its role, the first word, and the words after it. */
export type SpawnLine = { readonly role: string; readonly words: readonly string[] };
type SpawnOptions = {
	task: string;
	/** The ticket number a worker or a reviewer is spawned by (R-181); none for a spawn that takes a task. */
	code?: string;
	/** A quality pass, whose task Limen builds from main's landings (`qualityTask`, R-079); none for any other spawn. */
	qualityPass?: true;
	/** The path `--seam` names, as given, which validate checks at the job's base commit (`seamSection`, T-07). */
	seam?: string;
	/** The coordinator's lead as its task's section (`leadSection`, T-07); none with no `--note`. */
	lead?: string;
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
/**
 * How long spawn and continue wait for the wrapper's handshake, on the process's clock (src/clock.ts); a constant, as no
 * setting chooses it (R-015).
 */
const HANDSHAKE_MS = 10_000;
/** A team's own job, or a worker of a team, with the run it belongs to. */
type SpawnGroup = {
	run: GroupRun;
	team: string;
	role: GroupMember["role"];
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
	/** The coordinator's seam as its task's section (`seamSection`, T-07), checked at `baseCommit`; none with no `--seam`. */
	readonly seam: string | undefined;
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
	 * The ticket a worker's number names (R-181), or a task names, with its criteria from the published copy, which apply
	 * records; none for no ticket. A
	 * review's are the reviewed job's with the fixed judgments (R-064 Decision 1), which its task lists, and with the
	 * `met` answers it carries over from its ticket's previous review, which its task names after them (R-177).
	 */
	readonly criteria: RecordedCriteria | undefined;
	/** The review round of that ticket the job takes, which apply records (R-069); none for a job of no round. */
	readonly ticketRound: number | undefined;
	/** The move of a worker's planned ticket to `active/`, which apply commits before the job exists (R-181). */
	readonly start: TicketStart | undefined;
};
/** A ticket's start that a worker's spawn holds: the operation of `limen ticket start` and the plan its validate made. */
type TicketStart = { readonly operation: Operation<MovePlan, Moved>; readonly plan: MovePlan };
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
	/** A group member's packet, the fixed text of its task (R-220); none for a job that is no member. */
	readonly fixed: string | undefined;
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
	team: TeamLaunch | undefined,
	again: string | null,
): Promise<SpawnPlan> {
	const group = await spawnGroup(cwd, team);
	// A role the research runner alone starts refuses here, in its words' checks, before its task, its module's switch
	// and any route are read (R-215 B15).
	const parsed = spawnOptions(request, group);
	await checkLaunchAuthority(parsed, group);
	const given = parsed.code === undefined && parsed.qualityPass === undefined;
	const read = given ? await readSpawnTask(parsed.task, parsed.taskFile, cwd, out) : undefined;
	const extensions = await launchExtensions(group, parsed.extensions, cwd);
	const place = resolveSpawnPlace(cwd, group, parsed.repo);
	const { root, repository } = place;
	const role = parsed.review ? "reviewer" : (group?.role ?? parsed.role ?? "worker");
	// A module's role, and a workspace repository, are ways into their modules (G1.10, R-044 Decisions 6 and 19 F5).
	requireJobModules(place.root, { role, repo: place.repo });
	// Once its module is on, the quality pass's task, which Limen builds from main's landings (R-079 Change 5).
	const landed = parsed.qualityPass ? await qualityTask(view, root) : undefined;
	// A role outside the role table, a removed one's line included, refuses before the routes file is read for it.
	resolvePreamble(root, role, "argument");
	// The route comes from the copy's routes file, so a role with no route there refuses here, before any write (T-03).
	const route = spawnRoute(root, role, group);
	const profile = engineProfile(route.engine);
	preflightEngine(profile, route.model, route.provider);
	const pinnedBase = parsed.base ? resolveCommit(repository, parsed.base, "--base") : undefined;
	const pinnedHead = parsed.head ? resolveCommit(repository, parsed.head, "--head") : undefined;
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
	const ticket = parsed.code === undefined ? undefined : await spawnTicket(view, place, role, parsed.code, again);
	const requested = parsed.branch ?? ticket?.branch;
	const based = { place, review: parsed.review, jobsRoot, branchAt, requested, pinnedHead };
	const { worktree, baseCommit } = await spawnBase(view, based);
	// A planned ticket's worker starts from its start's commit, which holds the ticket's folder in active/ (R-182 note 3).
	const start = { commit: baseCommit, move: place.workspace === undefined ? ticket?.start?.plan.move : undefined };
	const seam = parsed.seam === undefined ? undefined : seamSection(place.repository, start, parsed.seam);
	const asked = { place, role, code: parsed.code, branch: requested, baseCommit, review: parsed.review, again, ticket };
	const { loaded, task, criteria, title } = await spawnTask(view, {
		...asked,
		read: read ?? landed,
		repo: parsed.repo,
	});
	const options = { ...parsed, task: loaded.text, ...(requested ? { branch: requested } : {}) };
	const ticketRound = await spawnRound(view, root, role, criteria);
	if (role === "worker") {
		await checkWorkerSpawn(view, { root, repository, branch: requested, worktree, criteria });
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
		seam,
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
		start: ticket?.start,
	};
}
/**
 * The worktree a spawn takes (`chooseWorktree`) on its `requested` branch, a new one with none, and the commit its work
 * starts from: the base the ticket check reads is the one apply records and makes the worktree at, held, so a moved
 * base is a change; a review pinned by `--head` to a commit its branch has left refuses with REVIEW_HEAD_MOVED.
 */
async function spawnBase(
	view: StateView,
	input: {
		readonly place: SpawnPlace;
		readonly review: boolean;
		readonly jobsRoot: string;
		readonly branchAt: string | undefined;
		readonly requested: string | undefined;
		readonly pinnedHead: string | undefined;
	},
): Promise<{ readonly worktree: WorktreeChoice; readonly baseCommit: string }> {
	const { place, branchAt, requested, pinnedHead } = input;
	const { repository } = place;
	const worktree = await chooseWorktree(view, {
		root: repository,
		review: input.review,
		jobsRoot: input.jobsRoot,
		branchAt,
		...(place.repo ? { repo: place.repo } : {}),
		...(requested ? { requestedBranch: requested } : {}),
	});
	const branch = requested ?? "";
	const baseCommit = await view.hold(
		`the base commit of a new job in ${repository}`,
		() => branchAt ?? (worktree.kind === "add-new" ? spawnBaseCommit(repository) : branchCommit(repository, branch)),
	);
	if (pinnedHead && baseCommit !== pinnedHead) {
		throw refused("REVIEW_HEAD_MOVED", `pinned review head moved before spawn: ${branch} is not at ${pinnedHead}`);
	}
	return { worktree, baseCommit };
}
/** A worker's or a reviewer's ticket, resolved from the number its command line gives (`spawnTicket`, R-181). */
type SpawnTicket = {
	/** The ticket's path that its task and its record name: in `active/` for a worker, once its start moved it there. */
	readonly path: string;
	/** Its path as the checkout's HEAD and the published copy hold it now, at which its base and criteria are read. */
	readonly read: string;
	/** The branch of its newest finished worker with unlanded work: a reviewer's candidate, a worker's to take over. */
	readonly branch: string | undefined;
	/** The move of a planned ticket to `active/` that a worker's apply commits first. */
	readonly start: TicketStart | undefined;
};
/**
 * The ticket `code` of a spawn of `role` in the project of `place` (R-181): a worker's is the one `limen ticket start`
 * would start, its start's validate held with the spawn's, so a planned one moves in the start's own commit before the
 * job exists (T-38), and an active one stays; a reviewer's is its open one, which it never moves. With it comes the
 * branch of its newest finished worker whose unlanded work nothing resolved (Decision (2)): the branch and tip a
 * reviewer reviews, NO_CANDIDATE for none, and the branch a worker takes over, as a repair, unless that worker waits
 * for the owner's answer, which a continuation brings (T-05 (5), R-068). `again` runs the spawn again.
 */
async function spawnTicket(
	view: StateView,
	place: SpawnPlace,
	role: string,
	code: string,
	again: string | null,
): Promise<SpawnTicket> {
	const rerun = again ?? limenCommand("spawn", { positionals: [role, code] });
	const folder =
		role === "worker" ? await workerTicket(view, place.root, code, rerun) : reviewedTicket(place.root, code);
	const work = await ticketWork(view, place.root, code);
	if (role === "reviewer" && work?.branch === undefined) {
		throw refused(
			"NO_CANDIDATE",
			`ticket ${code} has no finished worker whose unlanded work a review could read, so no reviewer of it starts; limen spawn worker ${code} starts one`,
			limenCommand("status", { flags: ["--ticket", code] }),
		);
	}
	const branch = role === "reviewer" || work?.state !== "needs-decision" ? work?.branch : undefined;
	return { ...folder, branch };
}
/**
 * The ticket `code` of a worker as `startOperation` validates its start in the checkout at `root`: NO_TICKET for none
 * and TICKET_CLOSED for a closed one, as the start refuses them, and for a planned one the move its apply commits.
 */
async function workerTicket(
	view: StateView,
	root: string,
	code: string,
	again: string,
): Promise<Omit<SpawnTicket, "branch">> {
	const operation = startOperation({ root: () => root, code, again });
	const plan = await operation.validate(view);
	if (isRefusal(plan)) {
		throw plan;
	}
	const { move, folder } = plan;
	const start = move === undefined ? undefined : { operation, plan };
	return { path: `${move?.to ?? folder}/ticket.md`, read: `${move?.from ?? folder}/ticket.md`, start };
}
/** The ticket `code` of a reviewer: its open folder in the checkout at `root` (`openTicketFolder`). */
function reviewedTicket(root: string, code: string): Omit<SpawnTicket, "branch"> {
	const path = `${openTicketFolder(root, code).path}/ticket.md`;
	return { path, read: path, start: undefined };
}
/**
 * The roles whose finished job of a ticket is the ticket's work: its worker's, and the land job of a group's final result
 * on the ticket, which review and land take as any job of the ticket (R-205 Change 3).
 */
const TICKET_WORK_ROLES: readonly string[] = ["worker", "group-land"];
/**
 * The newest finished job of the ticket `code` of the project at `root` whose unlanded work nothing resolved
 * (`newestWork`), of a role of `TICKET_WORK_ROLES`: its id, its own branch and its state, held, so work that another job
 * leaves or resolves before apply ends the spawn in STATE_CHANGED (T-38 (2)). It reads every record of the project, so
 * one that does not read ends it in BAD_DATA with the one step of a damaged record, as a ticket's count of rounds does
 * (src/job/record.ts).
 */
function ticketWork(
	view: StateView,
	root: string,
	code: string,
): Promise<Pick<Work, "id" | "branch" | "state"> | undefined> {
	const ofTicket = (record: JobRecord) =>
		TICKET_WORK_ROLES.includes(record.role ?? "") &&
		record.ticket !== undefined &&
		ticketNumberOf(record.ticket) === code;
	return view.hold(`the newest finished job of ${code} with unlanded work in ${root}`, async () => {
		const work = await newestWork(root, ofTicket, view);
		return work === undefined ? undefined : { id: work.id, branch: work.branch, state: work.state };
	});
}
/** What a spawn's task is made from: what `spawnTask` reads its criteria by, and the task its caller gave, if any. */
type TaskInput = Omit<CriteriaInput, "task"> & {
	/** The ticket number of a worker or a reviewer (R-181); none for a spawn that takes a task. */
	readonly code: string | undefined;
	/** The task its caller gave, as read (`readSpawnTask`); none for a worker or a reviewer of a ticket's number. */
	readonly read: SpawnTask | undefined;
	/** The child repository of a workspace spawn, `--repo`. */
	readonly repo: string | undefined;
};
/** A spawn's task as read or built, its text as the job gets it, and the criteria and title `taskCriteria` read. */
type BuiltTask = TaskCriteria & { readonly loaded: SpawnTask; readonly task: string };

/**
 * The task of a spawn (T-07): a task its caller gave, a workspace's pointers made absolute under a line that names its
 * repository (`spawnTaskText`), or for a worker or a reviewer of a ticket's number the template code builds from the
 * ticket (`ticketTask`), after its criteria are read, whose path a workspace's job gets absolute under the same line;
 * with its criteria and its ticket's title (`taskCriteria`).
 */
async function spawnTask(view: StateView, input: TaskInput): Promise<BuiltTask> {
	const { place, read } = input;
	const given = read === undefined ? undefined : spawnTaskText(read, input.repo, place);
	const found = await taskCriteria(view, { ...input, task: given ?? "" });
	if (read !== undefined && given !== undefined) {
		return { ...found, loaded: read, task: given };
	}
	const path = input.ticket?.path ?? "";
	const named = place.workspace === undefined ? path : `${place.root}/${path}`;
	const asked = input.role === "reviewer" ? undefined : found.criteria?.criteria;
	const survey = asked !== undefined && isSurvey(input.code ?? "", asked);
	const findings = await spawnFindings(view, input);
	const decisions = await spawnDecisions(view, input);
	const built = ticketTask({ path: named, text: found.text, criteria: asked, survey, findings, decisions });
	const text = place.workspace === undefined ? built : repositoryTask(input.repo ?? "", built);
	return { ...found, loaded: { text, bytes: Buffer.from(text), raw: false }, task: text };
}

/** What a ticket's task is built from (`ticketTask`). */
type TicketTask = {
	/** The ticket's path that the task names, which a workspace's job gets absolute. */
	readonly path: string;
	/** The ticket's text in the published copy, which its criteria come from (R-063); none when the copy holds none. */
	readonly text: string | undefined;
	/** The criteria the job's record holds, a worker's; none for a reviewer, whose block lists what it answers. */
	readonly criteria: readonly Criterion[] | undefined;
	/** Whether they are a survey ticket's (`isSurvey`), whose notes no review judges (D-224 (2)). */
	readonly survey: boolean;
	/** A repair's or a re-review's prior findings, `main:<path>` (`spawnFindings`, R-183); none for a first job. */
	readonly findings: string | undefined;
	/** The whole line of each active owner decision of the ticket (`spawnDecisions`, R-179); none when it has none. */
	readonly decisions: readonly string[];
};
/** The heading of the ticket's path in a job's task (T-07, D-242 (2)). */
const TICKET_HEADING = "## Ticket";
/** The sections of a ticket that a job's task carries, verbatim and in this order, each under its own heading (T-07). */
const TICKET_SECTIONS: readonly string[] = ["Outcome", "Scope", "Out of scope"];
/** The heading of the criteria in a worker's task (T-07, D-242 (2)). */
const CRITERIA_HEADING = "## Criteria";
/** The heading of the ticket's active owner decisions in its job's task (T-07, A-034, R-179). */
const DECISIONS_HEADING = "## Owner decisions";
/** The heading of a repair's or a re-review's prior findings in its task (T-07, R-183 Decision (1)). */
const FINDINGS_HEADING = `## ${PRIOR_FINDINGS}`;

/**
 * The task of a worker or a reviewer of a ticket, which code alone builds (T-07, D-242 (2), R-182), its headings
 * literal, in T-07's order: the ticket's path; its Outcome, Scope and Out of scope, each its section of the ticket's
 * text in the published copy, the text its criteria come from, verbatim; then a worker's criteria as its record holds
 * them, each line as the ticket writes it (`criterionLine`, T-25 (1)), and who answers them (A-044): Limen runs the
 * Checks, and the reviewer judges the Judgments, or for a survey ticket the coordinator reads the notes, since no review
 * judges them (D-224 (2)); then the ticket's active owner decisions, a list item each (A-034, R-179); then a repair's or
 * a re-review's prior findings, the filed review's `main:<path>` (A-035, R-183 Decision (1)). A section the ticket
 * lacks or leaves empty, and the owner decisions of a ticket with none, are left out, never an empty heading. A
 * reviewer's task has no criteria of its own: R-064 Decision 9's block after it lists the Judgments it answers (R-182
 * Decision (1)).
 */
function ticketTask({ path, text, criteria, survey, findings, decisions }: TicketTask): string {
	const lines = (text ?? "").split("\n");
	const sections = TICKET_SECTIONS.flatMap((name) => {
		const body = sectionBody(lines, name);
		return body === undefined ? [] : [`## ${name}\n\n${body}`];
	});
	const asked = criteria === undefined ? [] : [criteriaSection(criteria, survey)];
	const owner =
		decisions.length === 0 ? [] : [`${DECISIONS_HEADING}\n\n${decisions.map((line) => `- ${line}`).join("\n")}`];
	const prior = findings === undefined ? [] : [`${FINDINGS_HEADING}\n\n${findings}`];
	return `${[`${TICKET_HEADING}\n\n${path}`, ...sections, ...asked, ...owner, ...prior].join("\n\n")}\n`;
}

/**
 * The whole line of each active owner decision of the ticket of a worker or a reviewer, `input` (`activeDecisions`,
 * A-034, R-179): held, so a `limen decide` that changes them before apply ends the spawn in STATE_CHANGED, and the task
 * holds the decisions in force when the job is created (T-38 (2)); none for a spawn that takes a task. A decision of
 * the project's scope stays out, since A-034 gives a job its ticket's decisions only (R-179 Out of scope).
 */
function spawnDecisions(view: StateView, input: TaskInput): Promise<readonly string[]> {
	const { code, place } = input;
	if (code === undefined) {
		return Promise.resolve([]);
	}
	return view.hold(`the active owner decisions of ${code}`, async () =>
		(await activeDecisions(place.root, `ticket:${code}`)).map(decisionLine),
	);
}

/**
 * The prior findings that the task of a ticket's worker or reviewer, `input`, names for the branch it takes over or
 * reviews (`priorFindings`, A-035, R-183): held, so a review that ends or is filed before apply ends the spawn in
 * STATE_CHANGED (T-38 (2)); none for a spawn that takes a task or a worker on a new branch.
 */
function spawnFindings(view: StateView, input: TaskInput): Promise<string | undefined> {
	const { code, branch, place, role } = input;
	if (code === undefined || branch === undefined) {
		return Promise.resolve(undefined);
	}
	const at = { root: place.root, code, repo: place.repo, branch };
	const kind = role === "reviewer" ? "re-review" : "repair";
	return view.hold(`the filed findings of the newest review of ${branch}`, () => priorFindings(view, at, kind));
}

/** The lines of the section `name` of a ticket's `lines`, its blank lines around them left out; none for none. */
function sectionBody(lines: readonly string[], name: string): string | undefined {
	const section = sectionNamed(lines, name);
	const body = section === undefined ? [] : lines.slice(section.start + 1, section.end);
	const first = body.findIndex((line) => line.trim() !== "");
	const last = body.findLastIndex((line) => line.trim() !== "");
	return first === -1 ? undefined : body.slice(first, last + 1).join("\n");
}

/**
 * A worker's `## Criteria` (A-044): each of its criteria as the ticket writes it, then who answers them, Limen the
 * Checks and the reviewer the Judgments, or the coordinator a survey ticket's notes in the reviewer's place.
 */
function criteriaSection(criteria: readonly Criterion[], survey: boolean): string {
	const lines = criteria.map((criterion) => `- ${criterionLine(criterion)}`);
	const checks = criteria.some((criterion) => criterion.kind === "check") ? ["Limen will run the Checks."] : [];
	const judged = survey ? "The coordinator reads the notes." : "The reviewer will judge the Judgments.";
	const judgments = criteria.some((criterion) => criterion.kind === "judgment") ? [judged] : [];
	return `${CRITERIA_HEADING}\n\n${lines.join("\n")}\n\n${[...checks, ...judgments].join(" ")}`;
}
/** The digits of a commit a quality pass's task shows. */
const SHORT_COMMIT = 12;

/**
 * The task of a quality pass in the project at `root`, which code alone builds (T-07, R-079 Change 5): fact lines of the
 * window of `main` since the newest findings file (src/project/quality-window.ts), as R-065 chose fact lines for the
 * generated `outcome.md` (Decision 7): where the window starts, how many landings it holds from its first closing commit
 * to its last, and the tickets they closed, oldest first, each once. It is held, so a land between validate and apply
 * ends the spawn in STATE_CHANGED (T-38 (2)). A window with no landing refuses with NOTHING_LANDED, since the pass would
 * have no landed work to read (Decision 6); `maxJobs` alone keeps one pass at a time.
 */
async function qualityTask(view: StateView, root: string): Promise<SpawnTask> {
	const text = await view.hold(`the landings on main of ${root} since its newest findings file`, () => {
		const window = qualityWindow(root);
		const first = window.landings[0];
		const last = window.landings.at(-1);
		if (first === undefined || last === undefined) {
			const since = window.findings === undefined ? "yet" : `since ${windowStart(window)}`;
			throw refused(
				"NOTHING_LANDED",
				`no ticket landed on main of ${root} ${since}, so a quality pass has no landed work to read; it starts once limen land or limen ticket done closes a ticket`,
			);
		}
		const short = (sha: string) => sha.slice(0, SHORT_COMMIT);
		const codes = [...new Set(window.landings.flatMap((landing) => landing.codes))];
		return [
			`Since: ${windowStart(window)}`,
			`Landings: ${window.landings.length}, ${short(first.sha)}..${short(last.sha)}`,
			`Tickets: ${codes.join(", ")}`,
		].join("\n");
	});
	return { text, bytes: Buffer.from(text), raw: false };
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
 * the routes file's team list gave at group start and its run holds, with the time limit its member's deadline gives
 * (R-152 Decision 3, R-208 Change 2);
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
async function spawnGroup(cwd: string, launch: TeamLaunch | undefined): Promise<SpawnGroup | undefined> {
	if (launch) {
		return { run: launch.run, team: launch.team, role: TEAM_ROLE, replaces: launch.replaces ?? [] };
	}
	const identity = await groupIdentity(cwd);
	// A worker is known by its group variables (`groupIdentity`), a mistake guard, not a boundary (A-029): one that
	// drops them spawns as a job outside its group. The state condition that holds without them is the job slots of
	// `maxJobs` (`holdJobSlots`), which every starting or running job holds, a group's included, and every start asks.
	if (identity?.member?.role === "worker") {
		throw refused("GROUP_WORKER_SPAWN", "group workers cannot launch jobs; ask their team's own job");
	}
	return identity?.member ? { run: identity.run, team: identity.member.team, role: "worker", replaces: [] } : undefined;
}
/**
 * The checks of a worker spawn alone: no unlanded work of a finished job (`checkNoUnlandedWork`), for the ticket its
 * criteria name, with the work of the job whose branch it takes over, `branch`, left out, and fewer open questions of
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
 * (`limen status`), since only the coordinator or the owner chooses between continuing and abandoning. A spawn on the
 * own branch of such a job, its ticket's candidate's or `--branch`'s, the repair spawn of A-015 and A-035, takes over
 * that job's work, as a continuation does, when it reuses the job's worktree or the job's worktree is gone
 * (`takesOver`): its record is then the newest on both, so only the other jobs make it refuse. A job in
 * `needs-decision` waits for the owner's answer, so it refuses only a spawn for its own ticket, which a continuation
 * with the answer takes on: a spawn of another ticket passes it (T-05 (5), R-068); each job's ticket is the one its
 * record holds (R-063), which a ticket's spawn takes from its number (R-181). Validate holds the fact, so work that a
 * job leaves before apply ends the spawn in STATE_CHANGED. A reviewer or a team's own job works on a candidate, so its
 * spawn does not refuse.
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
 * own job is launched by group start or a round, from a run that its caller holds; its claim reads it under the group
 * lock.
 */
async function checkMemberSlot(view: StateView, group: SpawnGroup | undefined): Promise<void> {
	if (!group) {
		return;
	}
	if (group.role === TEAM_ROLE) {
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
 * The apply of a spawn, under the jobs lock after the re-check (T-38 (2)): a worker's planned ticket moved to
 * `active/` first (`startedBase`), then the jobs folder, the job's id, its member slot, the folder of job worktrees,
 * then the created record. It makes no branch, so a crash before the record leaves none that no record names; one
 * after the move leaves the ticket started, and the same spawn run again starts its job.
 */
async function createSpawn(plan: SpawnPlan): Promise<SpawnedRecord> {
	const { options, group, place, jobsRoot } = plan;
	const { root, repository } = place;
	const baseCommit = await startedBase(plan);
	await mkdir(jobsRoot, { recursive: true });
	// The new token stays unique while the jobs lock is held, until the job's creation has made its folder (T-20 (1)).
	const id = await newJobId(root, plan.label);
	const member = group
		? await claimMember(group.run, group.team, group.role, id, undefined, 0, group.replaces)
		: undefined;
	const branch = options.branch ?? `limen/${id}`;
	const worktreeRoot = `${dirname(repository)}/.${basename(repository)}-limen-worktrees`;
	await mkdir(worktreeRoot, { recursive: true });
	const worktree = worktreePlan(plan.worktree, `${worktreeRoot}/${id}`, branch, baseCommit);
	const jobDir = `${jobsRoot}/${id}`;
	// A member's packet is its task's fixed text too, from the one function, so the two cannot differ (R-220).
	const packet = group && member ? await memberPacket(group.run, group.team, member) : undefined;
	const taskBody = jobTaskBody(plan, plan.candidate, packet);
	await createSpawnedJob(plan, {
		jobDir,
		id,
		taskBody,
		fixed: packet,
		branch,
		worktree: worktree.path,
		base: plan.start === undefined ? plan.base : baseCommit,
		role: plan.role,
		member,
		candidate: plan.candidate,
	});
	return { id, jobDir, branch, worktree, member };
}
/**
 * The base commit of a spawn's job: for a worker whose planned ticket moves, HEAD of its repository after the start's
 * commit, read under the lock of the ticket lanes that the start takes, so the job's worktree holds the ticket in
 * `active/` (R-181); the base its validate read for any other. The spawn says each source of the picture map that
 * the start's commit rewrote, as `limen ticket start` does (R-167).
 */
async function startedBase(plan: SpawnPlan): Promise<string> {
	const { start, place } = plan;
	if (start === undefined) {
		return plan.baseCommit;
	}
	const move = async () => {
		const moved = await start.operation.apply(start.plan);
		for (const line of moved.rewritten) {
			plan.out.line(line);
		}
		return moved.commit === undefined ? plan.baseCommit : spawnBaseCommit(place.repository);
	};
	const lock = start.operation.lock?.(start.plan);
	return lock === undefined ? move() : withLock(lock, move);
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
 * Outside a group no job may claim the coordinator's role; a group launch keeps its recorded branches and roles, and
 * runs on its team's recorded route (`spawnRoute`), which no flag gives.
 */
async function checkLaunchAuthority(parsed: SpawnOptions, group: SpawnGroup | undefined): Promise<void> {
	if (!group) {
		const roleClaim = claimsCoordinator(parsed.role);
		if (roleClaim) {
			throw refused("SPAWN_COORDINATOR_ROLE", roleClaim);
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
	/** Whether the job reviews `baseCommit` as its candidate: a reviewer's, or a GitHub review's. */
	readonly review: boolean;
	readonly task: string;
	readonly again: string | null;
	/** The ticket a worker or a reviewer is spawned by (R-181); none for a spawn that takes a task. */
	readonly ticket: SpawnTicket | undefined;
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
 * criteria, and for a review from the copy now (`ticketInCopy`), since its criteria come from a record. A worker spawned
 * by its ticket's number reads that ticket where its base and the copy hold it now, and records it where its start
 * puts it, never from task text (R-181); its task names that path, which a planned ticket's base lacks until the
 * start's commit, so the base is checked for the ticket where the checkout's HEAD holds it, as a reviewer's is at its
 * candidate. With them comes the text of the copy their ticket's title came from, whose sections the task of a worker
 * or a reviewer of a ticket's number carries (T-07, R-182).
 */
async function taskCriteria(view: StateView, input: CriteriaInput): Promise<TaskCriteria> {
	const { place, baseCommit, task, ticket } = input;
	if (ticket !== undefined && place.workspace === undefined) {
		assertTicketAtBase(place.repository, baseCommit, ticket.read);
	}
	if (input.role !== "reviewer" && ticket !== undefined) {
		const copied = copiedCriteria(place, ticket.read, input.again);
		return { criteria: { ...copied.criteria, ticket: ticket.path }, title: copied.title, text: copied.text };
	}
	assertTicketsAtBase(place.repository, baseCommit, task);
	if (input.role === "reviewer") {
		const { branch } = input;
		const read = () => reviewCriteria(view, place, branch, baseCommit, input.again);
		const { criteria: held } = await view.hold(`the reviewed job of branch ${branch ?? "(none)"}`, read);
		const criteria = input.review ? await withCarried(view, place, held, baseCommit) : held;
		const inCopy = criteria.ticket === undefined ? undefined : ticketInCopy(place.root, criteria.ticket);
		return { criteria, title: inCopy?.title, text: inCopy?.text };
	}
	const named = taskTicket(task);
	return named === undefined ? NO_CRITERIA : copiedCriteria(place, named, input.again);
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
/**
 * The criteria a spawn records, none for a job of no ticket, their ticket's title and its text in the published copy,
 * none with no ticket.
 */
type TaskCriteria = {
	readonly criteria: RecordedCriteria | undefined;
	readonly title: string | undefined;
	readonly text: string | undefined;
};
/** What a spawn of no ticket records and reads of one. */
const NO_CRITERIA: TaskCriteria = { criteria: undefined, title: undefined, text: undefined };
/** A-073: each `Ticket:` pointer under `spec/` that `task` names must be at the base commit. */
function assertTicketsAtBase(repository: string, baseCommit: string, task: string): void {
	for (const { path } of ticketPointers(task)) {
		if (path.startsWith("spec/")) {
			assertTicketAtBase(repository, baseCommit, path);
		}
	}
}
/** TICKET_NOT_AT_BASE: the commit `baseCommit` of `repository` holds no file at the ticket's path `path`. */
function assertTicketAtBase(repository: string, baseCommit: string, path: string): void {
	if (!commitHasFile(repository, baseCommit, path)) {
		throw refused("TICKET_NOT_AT_BASE", `ticket ${path} is missing from the base commit`);
	}
}
/**
 * The job's task as its creation writes it: the task, then the coordinator's seam and lead (T-07), then a review's
 * tail, each after a blank line; a group member's `packet` before them all.
 */
function jobTaskBody(plan: SpawnPlan, candidate: string | undefined, packet: string | undefined): string | Uint8Array {
	const { task, loaded } = plan;
	const review = candidate === undefined ? undefined : reviewTail(candidate, plan.criteria);
	const tail = [plan.seam, plan.options.lead, review].filter((part) => part !== undefined).join("\n");
	let taskBody: string | Uint8Array = tail === "" ? `${task.trim()}\n` : `${task.trim()}\n\n${tail}`;
	if (loaded.raw) {
		// A task file's bytes stay as they are, and a review's tail follows them after a blank line (R-064 Decision 12 (4)).
		const gap = loaded.bytes.at(-1) === NEWLINE ? "\n" : "\n\n";
		taskBody = tail === "" ? loaded.bytes : Buffer.concat([loaded.bytes, Buffer.from(`${gap}${tail}`)]);
	}
	if (packet !== undefined) {
		taskBody = `${packet}\n\n${taskBody}`;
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
		...(record.fixed === undefined ? {} : { fixed: record.fixed }),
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
 * Records the versions of the engine and the tools while the job starts or runs, a side channel of the spawn and the
 * continue (T-01): its failure is the job's side failure (`recordSideFailure`, R-234 Decision 1), so the promise
 * rejects only when that write fails too, which its caller awaits. A job that ended before the probes answered keeps
 * none, since nothing writes after a terminal state.
 */
export async function recordVersions(jobDir: string): Promise<void> {
	const kept: SideFailureSink = { add: (failure) => recordSideFailure(jobDir, sideFailure(failure)) };
	await bestEffort(kept, "versions", async () => {
		const versions = await capturedVersions();
		await transition(jobDir, { from: ["starting", "running"], set: { versions } });
	});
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
			await versions;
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
		await versions;
		out.line(detail ? `${state} ${label}\n${detail}` : `${state} ${label}`);
		out.line(id);
		return;
	}
	await versions;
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
/** The role an older Limen gave a group's coordinator, which a spawn refuses as it refuses `coordinator` (T-18). */
const OLDER_COORDINATOR_ROLE = "lead";
/**
 * Why a spawn outside a group of `role` claims the coordinator's role, the project's coordinator, which is no job: its
 * name or `OLDER_COORDINATOR_ROLE`; undefined for any other role. A group's team job is the role `team`, which only a
 * group start launches (R-208 Change 4).
 */
function claimsCoordinator(role: string | undefined): string | undefined {
	if (role === "coordinator" || role === OLDER_COORDINATOR_ROLE) {
		return (
			`refusing spawn ${role}: the coordinator of the project and of its groups is the session that` +
			` ${COORDINATOR_START} <project root> starts, never a job; a group's team jobs come only from limen group start`
		);
	}
}

/** The roles whose job the command line names by its ticket's number (R-181); every other role takes a task. */
const TICKET_ROLES: readonly string[] = ["worker", "reviewer"];
/** The role of the quality module, which takes no task either: Limen builds it from main's landings (R-079). */
const QUALITY_ROLE = "quality";
/** The research module's role whose spawn's task words are a question (D-251 (6)), which the research runner starts. */
const RESEARCHER_ROLE = "researcher";
/** A role's name: a lowercase word, so any other first word of `limen spawn` is a task of the form before R-181. */
const ROLE_NAME = /^[a-z][a-z0-9-]*$/;
/** A ticket number alone, in any case, as the command line gives it (src/spec/ticket-number.ts). */
const NUMBER = new RegExp(`^${TICKET_FORM}$`, "i");
/** The longest coordinator's lead, `--note`, in words (T-07). */
const NOTE_WORDS = limitValue("note-words");
/** The heading of the coordinator's lead in a job's task (T-07), which R-182's template keeps. */
export const LEAD_HEADING = "## Lead from the coordinator (a lead, not a fact)";
/** The heading of the coordinator's seam in a job's task (T-07, D-242 (2)). */
const SEAM_HEADING = "## Seam";

/**
 * What the words of a spawn ask: its role, a reviewer's mark, its task words, a ticket role's number, and whether it is
 * a quality pass, whose task Limen builds.
 */
type Asked = {
	readonly role: string | undefined;
	readonly review: boolean;
	readonly task: readonly string[];
	readonly code: string | undefined;
	readonly qualityPass: boolean;
};

/** The checked options of a spawn; a value that does not hold is a usage error, in validate. */
function spawnOptions(request: SpawnRequest, group: SpawnGroup | undefined): SpawnOptions {
	const asked = askedSubject(request, group);
	const priority = parsePriority(request.priority);
	checkTask(request, asked);
	const lead = request.note === undefined ? undefined : leadSection(request.note);
	const checked: SpawnOptions = {
		task: request.taskFile ? "" : asked.task.join(" "),
		extensions: [...(request.extensions ?? [])],
		review: asked.review,
		...(asked.role ? { role: asked.role } : {}),
		...(asked.code ? { code: asked.code } : {}),
		...(asked.qualityPass ? { qualityPass: true } : {}),
		...(request.seam === undefined ? {} : { seam: request.seam }),
		...(lead ? { lead } : {}),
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
 * What the words of `request` ask (R-181, Decisions (1), (4), (5)). An in-process caller's task and reviewer's mark
 * stand as given, and it names no role: its job's is its group's, else a reviewer's or a worker's (`validateSpawn`). On
 * the command line the role is the first word: a researcher or a judge, which the research runner alone starts, refuses
 * with ROLE_BY_RUNNER before any other check (`runnerSpawn`, R-215); `reviewer` asks a review; a worker or a reviewer
 * outside a group takes exactly one ticket number and no task words or task file, which refuse with TICKET_ROLE_TASK,
 * since Limen writes its task from the ticket (T-07); a quality pass outside a group takes neither, which refuse with
 * QUALITY_ROLE_TASK, since Limen writes its task from main's landings (R-079 Decision 8); any other role, and a group's
 * member, whose jobs are its group's, take a task. A first word that is no role's name is the task of the form before
 * R-181, a worker's, which refuses the same way. The parser drops empty words and lone `--` words from the words
 * (`dropsDashes`, src/registry.ts).
 */
function askedSubject(request: SpawnRequest, group: SpawnGroup | undefined): Asked {
	const { line } = request;
	if (line === undefined) {
		return {
			role: undefined,
			review: request.review ?? false,
			task: request.task,
			code: undefined,
			qualityPass: false,
		};
	}
	if (!ROLE_NAME.test(line.role)) {
		throw ticketRoleTask("worker", [line.role, ...line.words], false);
	}
	if (startedByRunner(line.role)) {
		throw runnerSpawn(line.role, line.words, request.taskFile !== undefined);
	}
	const review = line.role === "reviewer";
	const role = review ? undefined : line.role;
	if (group === undefined && line.role === QUALITY_ROLE) {
		if (request.taskFile !== undefined || line.words.length > 0) {
			throw qualityRoleTask(line.words, request.taskFile !== undefined);
		}
		return { role, review, task: [], code: undefined, qualityPass: true };
	}
	if (group !== undefined || !TICKET_ROLES.includes(line.role)) {
		return { role, review, task: line.words, code: undefined, qualityPass: false };
	}
	const [word, ...more] = line.words;
	if (request.taskFile !== undefined || word === undefined || more.length > 0 || !NUMBER.test(word)) {
		throw ticketRoleTask(line.role, line.words, request.taskFile !== undefined);
	}
	if (review && request.branch !== undefined) {
		const pins = [...(request.base ? ["--base", request.base] : []), ...(request.head ? ["--head", request.head] : [])];
		throw usageError(
			"TICKET_BRANCH",
			`a reviewer of ${word.toUpperCase()} reviews the branch of its newest finished worker with unlanded work, which Limen finds, so spawn takes no --branch for it; --head pins its tip`,
			limenCommand("spawn", { positionals: ["reviewer", word.toUpperCase()], flags: pins }),
		);
	}
	return { role, review, task: [], code: word.toUpperCase(), qualityPass: false };
}
/**
 * ROLE_BY_RUNNER: a spawn of `role`, which the research runner alone starts (D-251 (6), (13), R-215 B15), refused with
 * the command line's other words, before its task is read, its module's switch is checked or any route is read, so it
 * reads and writes nothing more. A researcher's task words `words` are the question of `limen research submit` in
 * `next`, built as the old role flag's `next` is built from its words (T-37); a task file, when `file`, stdin's `-` or
 * no words carry none, and Limen starts a judge once both reports are in, so their `next` is null.
 */
function runnerSpawn(role: string, words: readonly string[], file: boolean): Refusal {
	const question = words.join(" ");
	const carried = role === RESEARCHER_ROLE && !file && question.trim() !== "" && question !== "-";
	return runnerRoleRefusal(
		role,
		"argument",
		carried ? limenCommand("research submit", { positionals: [question] }) : null,
	);
}
/**
 * QUALITY_ROLE_TASK: a quality pass given the task words `words`, or a task file when `file` (R-079 Decision 8), as a
 * ticket role refuses them with TICKET_ROLE_TASK: Limen writes its task from main's landings (T-07), so its `next` is
 * the spawn without them.
 */
function qualityRoleTask(words: readonly string[], file: boolean): Refusal {
	const given = file ? "a task file" : JSON.stringify(words.join(" "));
	return usageError(
		"QUALITY_ROLE_TASK",
		`a quality pass takes no task words or task file, not ${given}: Limen writes its task from the work landed since the last findings file, and --note gives a lead of at most ${NOTE_WORDS} words`,
		limenCommand("spawn", { positionals: [QUALITY_ROLE] }),
	);
}
/**
 * TICKET_ROLE_TASK: a worker or a reviewer of `role` given the task words `words`, or a task file when `file`, in place
 * of one ticket number (R-181, T-18): its `next` is the same role with the one number the words name, else the help.
 */
function ticketRoleTask(role: string, words: readonly string[], file: boolean): Refusal {
	const numbers = [...new Set(ticketNumbersIn(words.join(" ")))];
	const [number] = numbers;
	const next =
		numbers.length === 1 && number !== undefined
			? limenCommand("spawn", { positionals: [role, number] })
			: "limen spawn --help";
	const given = file ? "a task file" : words.length === 0 ? "no ticket number" : JSON.stringify(words.join(" "));
	return usageError(
		"TICKET_ROLE_TASK",
		`a ${role} takes one ticket number, as in limen spawn ${role} F012, not ${given}: Limen writes its task from the ticket, and --note gives a lead of at most ${NOTE_WORDS} words`,
		next,
	);
}
/**
 * The coordinator's lead `note` as a section of the job's task (T-07): its heading, then the note. A note of no word
 * or of more than `NOTE_WORDS` words refuses with BAD_NOTE, before anything is read.
 */
function leadSection(note: string): string {
	const text = note.trim();
	const words = text === "" ? 0 : text.split(/\s+/).length;
	if (words === 0 || words > NOTE_WORDS) {
		throw refused(
			"BAD_NOTE",
			`spawn --note takes 1 to ${NOTE_WORDS} words for the job's lead, and this note has ${words} words; shorten it`,
		);
	}
	return `${LEAD_HEADING}\n\n${text}\n`;
}
/**
 * The commit a job starts from, as validate can read it: the base `commit`, and for a worker whose planned ticket its
 * start moves to `active/`, `move`, the start's folders, from and to, since the start's commit is made only in apply.
 */
type StartCommit = {
	readonly commit: string;
	readonly move: { readonly from: string; readonly to: string } | undefined;
};

/**
 * The coordinator's seam `seam` as a section of the job's task (T-07): its heading, then the path, a file or a folder
 * relative to the root of `repository`, which the commit the job starts from, `start`, must hold (`startHolds`). A path
 * it lacks, or none, refuses with NO_SEAM, naming the path and the commit, in validate, before any write; its `next` is
 * null, since only another path mends it (R-182 Decision (3)).
 */
function seamSection(repository: string, start: StartCommit, seam: string): string {
	const path = seam.trim();
	if (path === "" || !startHolds(repository, start, path)) {
		const { commit, move } = start;
		const at =
			move === undefined
				? `the job's base commit ${commit}`
				: `the commit the job starts from, ${commit} with its ticket's start moving ${move.from} to ${move.to}`;
		throw refused(
			"NO_SEAM",
			`spawn --seam ${JSON.stringify(path)} names no file or folder at ${at} of ${repository}; name a path that commit holds, from the repository's root`,
		);
	}
	return `${SEAM_HEADING}\n\n${path}\n`;
}

/**
 * Whether the commit a job starts from, `start`, holds `path`, a file or a folder of `repository`, which is not empty.
 * With no move it is the base commit's own path. A planned ticket's start makes its commit only in apply, so its paths
 * are the base's with the ticket's folder moved (R-182 review round 1, note 3): a path in the folder's new place is held
 * when the same path in its old place is, one in its old place is gone, a folder above its new place holds it, and a
 * folder above its old place is held while another file of the base keeps it.
 */
function startHolds(repository: string, { commit, move }: StartCommit, path: string): boolean {
	if (move === undefined) {
		return commitHasPath(repository, commit, path);
	}
	const { from, to } = move;
	if (within(path, to)) {
		return commitHasPath(repository, commit, `${from}${path.slice(to.length)}`);
	}
	if (within(path, from)) {
		return false;
	}
	if (within(to, path)) {
		return true;
	}
	if (within(from, path)) {
		return treeFiles(repository, commit, path).some((file) => !within(file.path, from));
	}
	return commitHasPath(repository, commit, path);
}

/** Whether `path` is the folder `folder` or lies below it. */
function within(path: string, folder: string): boolean {
	return path === folder || path.startsWith(`${folder}/`);
}
/**
 * Checks what `request` asks, `asked`, against its flags: `--base` and `--head` pin a reviewer's candidate; a task is
 * the words or the file of `--task-file`, never both, since words beside the file named only the job's label, which
 * Limen builds now (T-24, R-067); a ticket's number stands in for a task, and a quality pass needs none (R-079).
 */
function checkTask(request: SpawnRequest, asked: Asked): void {
	if ((request.base || request.head) && !asked.review) {
		throw usageError("PIN_WITHOUT_REVIEW", "--base and --head pin a reviewer's candidate: limen spawn reviewer F012");
	}
	if (asked.code !== undefined || asked.qualityPass) {
		return;
	}
	if (request.taskFile && asked.task.length) {
		throw usageError(
			"TASK_TWICE",
			"--task-file gives the job's task, so spawn takes no task words beside it; Limen builds the job's label from its record, so give the file alone",
		);
	}
	if (!request.taskFile && !asked.task.join(" ").trim()) {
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
 * missing, or "unreadable (<code>)" when the read fails for another reason or the file names no version string. The
 * read is a side channel of the versions (T-01), whose sink keeps the failure for the word, which the record keeps.
 */
function versionWord(folder: string): string {
	const failures: SideError[] = [];
	const version = bestEffortSync({ add: (failure) => failures.push(failure) }, "version", () =>
		installedVersion(folder),
	);
	const [failure] = failures;
	if (failure !== undefined) {
		const { error } = failure;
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
	return repositoryTask(repo, rewritten);
}
/** The task `task` of a workspace's job under the line that names its one child repository, `repo`. */
function repositoryTask(repo: string, task: string): string {
	return `Repository: ${repo}. Work only in this repository.\n\n${task}`;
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
 * Waits for the wrapper's handshake, its transition from starting (src/runtime/wrapper.ts); ends the job without it: once
 * `clock` passes `HANDSHAKE_MS` from the call, or as soon as the wrapper's process ends with the job still starting, which
 * no later handshake follows. The error and the job's failure name which of the two applied (A-099). The clock is the
 * process's, whose time in a test project stands until its test moves it (R-258), so no load of the machine passes the
 * bound there; the record's re-read every `HANDSHAKE_POLL_MS` and the watch of the wrapper's end stay in real time. The
 * bound is armed inside the wait's `try`, so a wait that fails, by a clock that cannot be read or a record that does
 * not read, still ends the launched wrapper and the job, and throws its own failure (R-264 Decision 3 (b)).
 */
export async function waitForHandshake(
	jobDir: string,
	wrapper: ScopedProcess,
	clock: Clock = processClock(),
): Promise<void> {
	let end: ProcessEnd | undefined;
	void wrapper.ended.then((value) => {
		end = value;
	});
	try {
		await heldWithin(
			clock,
			HANDSHAKE_MS,
			HANDSHAKE_POLL_MS,
			async () => end !== undefined || (await readRecord(jobDir))?.state !== "starting",
		);
	} catch (error) {
		await endWrapper(wrapper.pid);
		const why = error instanceof Error ? error.message : String(error);
		throw await cleanedUp(error, async () => {
			const detail = `detached wrapper did not become ready (its wait failed: ${why})`;
			await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		});
	}
	// A wrapper that moved the job and then ended at once ran, so the record is read once more after its end.
	if ((await readRecord(jobDir))?.state !== "starting") {
		return;
	}
	// The cause is fixed before Limen's own TERM below, whose end of the wrapper would read as one from outside (A-099).
	const cause =
		end === undefined
			? `it did not leave starting within ${HANDSHAKE_MS / 1000} s`
			: `it ended with ${end.signal ?? `exit code ${end.code ?? "unknown"}`} before its handshake`;
	await endWrapper(wrapper.pid);
	throw await cleanedUp(
		environmentError("WRAPPER_NOT_READY", `detached wrapper did not start (${cause}); inspect the job record`),
		async () => {
			const detail = `detached wrapper did not become ready (${cause})`;
			await finalizeJob(jobDir, { state: "failed", failure: { kind: "launch", detail } });
		},
	);
}

/** Limen's own end of a wrapper that did not hand shake: TERM to its group, 1 s, then KILL, on the machine's clock. */
async function endWrapper(pid: number): Promise<void> {
	platform.signalProcessGroup(pid, "SIGTERM");
	if (!(await waitForProcessGroup(pid, 1_000, systemClock))) {
		platform.signalProcessGroup(pid, "SIGKILL");
		await waitForProcessGroup(pid, KILL_WAIT_MS, systemClock);
	}
}
