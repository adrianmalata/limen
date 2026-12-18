// The migration of a project's job folders from the record of plain one-value files to `record.json` (S1+, D-057).
// This module and src/job/record.ts are the only code that names the files of the older record. Each folder with a
// known state becomes a record that holds every value of its files, marked `migrated` (history only); the files it
// moved go, and so do the files of removed features that nothing reads; the content files and the receipt folders
// stay. A value its field cannot hold keeps its file, so nothing is lost (T-28 (3), z. 29). A folder without a known
// state moves unchanged to `.limen/unmigrated/<id>/`. Its marker step takes a land only from land's own closing
// commit and an abandon only from a branch that holds the job's work, never from the git graph, so that retire moves
// no job on a guess; a job it cannot establish keeps no marker (R-031, Decision 10; D-057 (4), A-002, `## Deployment`
// 3.6). The migration is an operation of T-38 (R-232): its validate plans every step and writes nothing, and refuses
// while a job runs or starts; its apply runs under the jobs lock once the facts validate held are unchanged, and a
// second run finds nothing to do. `--dry-run` runs the validate alone and writes nothing. The report names what the run
// changes, or would, and what it cannot change that the
// owner can act on, and counts the rest (R-195): a folder already a record is counted in the last line; a job left
// without a marker is named only when its abandon branch lacks the tip of its branch and is counted in the markers
// line; a module gets a line only in use or unknown. Its report also names each owner file and module switch in which
// the checkout differs from what the readers take, for step 5.1 (src/project/owner-drift.ts, R-137), and each owner
// setting the owner must set for step 6.1: a missing maxJobs and the vision's old test cap (R-062); after them, each
// open ticket whose `## Acceptance` is missing or untyped, which a spawn refuses until it is typed by hand for step
// 6.2 (R-063 Decision 11), and each `outcome.md` in an open ticket folder, which a close of it refuses since Limen
// writes that file (R-065 Change 11), neither of which the report rewrites or changes an exit code for. Before the job
// steps comes the tickets step for step 6.2, a module of its own (src/spec/ticket-migration.ts, R-140): planned and
// committed before their first write, so a ticket it cannot convert, or a failure of its commit, stops the migration
// before it writes anything but the requests it opens right before that commit for step 7.1, for the questions the
// open tickets' older front matter held, which a run again finds (R-075). The board step for step 6.4 follows it
// (src/spec/board-migration.ts, R-164): planned before the first write too, so an uncommitted board stops the run with
// nothing written (R-164 Decision (5)), it prints the prose of an older board and commits the generated one before the
// job steps. Right after it the run installs the hook on `main` in a Git project (src/project/main-guard.ts, R-156),
// whose place it reads before the first write too, so a hook of the project's own stops the run with nothing written;
// the report gives the hook one line, which a dry run words as what it would do. The map step follows it, planned
// before the first write as well: it rewrites the kind an older Limen gave the root node of the project's map, a line
// for each file (src/spec/map-check.ts, R-260 Decision 1). After the module lines the report names what the groups of
// an older Limen left, which it changes not: the registrations `.limen/group-leads/` of the hook an older Limen ran in
// a group's coordinator session, for removal, and each run neither stopped nor closed, to stop or close before the
// deployment (R-206 Change 9). After the map's lines it names each line of the project's own tracked text that names a
// removed command or flag, with what to use now, which it changes not either (src/project/removed-names.ts, R-085).
import { existsSync, lstatSync, type Stats } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { atomicRename, atomicWrite } from "../atomic-write.ts";
import { arrayOf, isIsoTime, nullOr, numberIn, object, parseJson, string } from "../boundary.ts";
import { limitValue } from "../limit-registry.ts";
import { type Operation, validated } from "../operation.ts";
import { LimenError, type Success } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { platform } from "../platform/platform.ts";
import { branchTip, committerTime, isGitRepository, limenRoot } from "../project/git.ts";
import { PROJECT_LIMITS } from "../project/limits.ts";
import { guardRefusal, installMainGuard, type MainGuard, mainGuardState } from "../project/main-guard.ts";
import { MODULES, type Module } from "../project/modules.ts";
import { driftLines, type OwnerDrift, ownerDrift, settingLines } from "../project/owner-drift.ts";
import { removedNameLines } from "../project/removed-names.ts";
import { startingJob } from "../runtime/liveness.ts";
import { holdsProcesses, STARTUP_GRACE_MS } from "../runtime/reap.ts";
import { JOB_ROLES } from "../runtime/roles.ts";
import { acceptanceMessage } from "../spec/acceptance.ts";
import { type BoardPlan, boardStepLines, migrateBoard, planBoardMigration } from "../spec/board-migration.ts";
import { landClosingCommits } from "../spec/lanes.ts";
import { rewriteMapKinds } from "../spec/map-check.ts";
import {
	migrateTickets,
	planTicketMigration,
	type TicketPlan,
	type TicketRun,
	ticketLines,
	ticketsRefusal,
} from "../spec/ticket-migration.ts";
import { openOutcomes } from "../spec/ticket-outcome.ts";
import { untypedTickets } from "../spec/tickets.ts";
import { unlessMissing } from "../system-error.ts";
import { type GroupRun, readRun } from "./group-registry.ts";
import { hexEndOf, TOKEN, tokenOf } from "./id.ts";
import { isTerminal, SESSION_ID } from "./job.ts";
import {
	type Abandoned,
	archivedJobs,
	checkedRecord,
	emptyRecord,
	type Facts,
	type Fields,
	failureFrom,
	JOB_STATES,
	type JobRecord,
	type JobState,
	jobFolderNames,
	type Landed,
	type Progress,
	progressPath,
	type Queued,
	readRecord,
	recordOrDamage,
	recordPath,
	serialized,
	writeMarker,
} from "./record.ts";
import { jobsLock } from "./reference.ts";
import { abandonBranch, holdsTip } from "./unlanded.ts";

/** The one-value files whose values the record holds, and the progress files that `progress.json` holds. */
const MOVED = [
	"state",
	"pid",
	"born",
	"group-owner.json",
	"starting",
	"started-at",
	"finished-at",
	"label",
	"branch",
	"worktree",
	"base",
	"role",
	"repo",
	"candidate",
	"parent",
	"group",
	"team",
	"origin-tab",
	"origin-pane",
	"origin-session",
	"spawner",
	"spawned-by",
	"priority",
	"engine",
	"model",
	"extensions.json",
	"queued",
	"stop-requested",
	"advisory",
	"stop-reason",
	"open-checks",
	"commits",
	"versions",
	"tool-calls",
	"last-tool",
	"activity",
] as const;
type Moved = (typeof MOVED)[number];
/** Files of removed features that nothing reads (D-057 (3), (7.4)): the unread deadline and tip, and R-005's hosted jobs. */
const REMOVED_FEATURES = [
	"deadline",
	"tip",
	"hosted",
	"agent-name",
	"engine-binding",
	"ownership-uncertainty",
	"herdr/agent",
];
const OLD_STATES: readonly string[] = ["running", "done", "failed", "stopped"];
const CLOCK_TICKS = /^\d{1,20}$/;

/** What the migration did, or would do, to one job folder. */
export type FolderStep =
	| {
			readonly id: string;
			readonly kind: "migrate";
			readonly state: JobState;
			/** What the migration found missing or kept, for the report. */
			readonly notes: readonly string[];
			readonly removed: readonly string[];
	  }
	| { readonly id: string; readonly kind: "finish"; readonly removed: readonly string[] }
	| { readonly id: string; readonly kind: "current" }
	| { readonly id: string; readonly kind: "move"; readonly reason: string };

/**
 * What the marker step did, or would do, to one finished record with no marker: the markers it writes, each one only
 * where its evidence holds, or none, for a record it leaves without one; and the job's abandon branch when it gives no
 * marker because it lacks the job's work, which the report names.
 */
export type MarkerStep = {
	readonly id: string;
	readonly landed: Landed | undefined;
	readonly abandoned: Abandoned | undefined;
	readonly unsaved: UnsavedBranch | undefined;
};

/** An abandon branch at `commit` that does not hold `tip`, the tip of the job's own branch `own` (`holdsTip`). */
export type UnsavedBranch = {
	readonly branch: string;
	readonly commit: string;
	readonly own: string;
	readonly tip: string;
};

/**
 * The whole report: every folder's step, the older id formats and the tokens several folders share (T-20 (6)): those
 * that name none of their folders, and those that one job shares only with folders of `.limen/unmigrated/`; and the
 * marker step of each finished record with no marker.
 */
export type MigrationReport = {
	readonly jobsRoot: string;
	readonly dryRun: boolean;
	readonly steps: readonly FolderStep[];
	readonly markers: readonly MarkerStep[];
	/** Each module with whether the project uses it and the evidence (R-044 Change 8). */
	readonly modules: readonly ModuleUse[];
	/** The records of the job archive the module report could not read (R-044 Decision 20 G5). */
	readonly damagedRecords: number;
	/**
	 * The lines of what the groups of an older Limen left that the owner ends before the deployment: the folder of an
	 * older group hook's registrations, which nothing reads now, and each run neither stopped nor closed (R-206 Change 9,
	 * D-079).
	 */
	readonly groups: readonly string[];
	/** The owner files and module switches in which the checkout differs from what the readers take (R-137). */
	readonly drift: OwnerDrift;
	/** The lines of the owner settings the readers lack or no longer read: maxJobs and the vision's test cap (R-062). */
	readonly settings: readonly string[];
	/**
	 * The lines of the open tickets whose `## Acceptance` a spawn refuses, each with its first refused line (R-063
	 * Decision 11).
	 */
	readonly acceptance: readonly string[];
	/** The lines of the `outcome.md` files in planned and active ticket folders, which a close refuses (R-065). */
	readonly outcomes: readonly string[];
	/**
	 * The tickets step's plan, and its commit, short, with the request of each open ticket's question, when the run made
	 * one (R-140, R-075).
	 */
	readonly tickets: TicketPlan;
	readonly ticketRun: TicketRun | undefined;
	/** The board step's plan, and the board the run left when it wrote one (R-164). */
	readonly board: BoardPlan;
	readonly boardWritten: string | undefined;
	/**
	 * The place of the hook on `main` as the run found it, which a run then installs when it is missing or stale (R-156);
	 * undefined in a folder that is no Git repository, which gets no hook.
	 */
	readonly guard: MainGuard | undefined;
	/**
	 * The map step's lines: each file of the project's map whose root node an older Limen wrote with the older kind,
	 * which the run rewrites, or with a dry run would (R-260 Decision 1).
	 */
	readonly map: readonly string[];
	/**
	 * The lines of the project's own tracked text that name a removed command or flag, each with what to use now, which
	 * the run changes not (R-085 Change 2); a run reads them as it leaves the files.
	 */
	readonly removedNames: readonly string[];
	readonly olderIds: readonly string[];
	readonly collisions: ReadonlyArray<{ readonly token: string; readonly ids: readonly string[] }>;
	readonly unmigratedShares: ReadonlyArray<{
		readonly token: string;
		readonly job: string;
		readonly unmigrated: readonly string[];
	}>;
};

/** The refusal while a job of the project runs or starts (D-057 (7.6)): exit 4, and the plan again once it ended. */
function jobsRunning(ids: readonly string[]): LimenError {
	return new LimenError({
		class: "environment",
		code: "MIGRATE_JOBS_RUNNING",
		message: `jobs still running or starting: ${ids.join(", ")}; the migration moves no record under a live job, so run it again once they have ended`,
		next: "limen migrate --dry-run",
	});
}

/**
 * `limen migrate`: migrates the job folders, the tickets and the board of the project at `cwd` (D-057 (1), R-140,
 * R-164) through the runner of T-38 (`migrationOperation`), from the project's root on the agents' account, with its
 * report as the text; with `dryRun` only its validate runs, which writes nothing, and its report is the text, with the
 * run that would write as `next` while there is something to do and no ticket and no board stops the run. `again` is
 * its command line, the `next` of its STATE_CHANGED. A second run has nothing to do.
 */
export async function migrateProjectAt(cwd: string, dryRun: boolean, again: string): Promise<Success> {
	const checked = await validated(migrationOperation(cwd, dryRun, again));
	const report = dryRun ? checked.plan.report : await checked.apply();
	const changes =
		report.steps.some((step) => step.kind !== "current") ||
		marksAny(report.markers) ||
		report.tickets.changed.length > 0 ||
		report.board.board !== undefined ||
		report.guard?.state === "missing" ||
		report.guard?.state === "stale" ||
		report.map.length > 0;
	const stopped = ticketsRefusal(report.tickets) !== undefined || report.board.refusal !== undefined;
	const runs = changes && !stopped && report.guard?.state !== "foreign";
	return { next: dryRun && runs ? "limen migrate" : null, text: reportLines(report).join("\n") };
}

/**
 * The report's line of each open ticket of the checkout at `root` whose `## Acceptance` is missing or untyped (R-063
 * Decision 11): its path, its first refused line with its rule and fix, and that a spawn of it refuses until then.
 */
async function acceptanceLines(root: string): Promise<string[]> {
	return (await untypedTickets(root)).map(
		({ path, problem }) =>
			`acceptance: ${path}:${problem.line}: ${acceptanceMessage(problem)}; until then a spawn of it refuses`,
	);
}

/** Whether the marker step writes a marker, or with a dry run would write one. */
function marksAny(markers: readonly MarkerStep[]): boolean {
	return markers.some((step) => step.landed !== undefined || step.abandoned !== undefined);
}

/**
 * What the migration's validate decided (T-38 (1)): the project's root, its job folders, and the report of the run as
 * planned, with every step's plan and nothing written, which a dry run prints and a run writes from.
 */
type MigrationPlan = {
	readonly root: string;
	readonly ids: readonly string[];
	readonly report: MigrationReport;
};

/**
 * The operation of `limen migrate` (T-38): the tickets, the board and then the job folders of the project at `cwd`
 * (R-140, R-164). Validate reads everything the report needs and plans every step, writing nothing; it refuses a job
 * that runs or starts, a ticket or a board that stops the run and a hook of the project's own, unless `dryRun`, whose
 * report names them instead. It holds the job folders with the jobs that run, the tickets step's plan, the board
 * step's and the place of the hook on `main`, which apply reads again under the jobs lock, the lock a spawn makes its
 * job's folder under (`jobsLock`), so a job or a commit that came in between ends the run in STATE_CHANGED with nothing
 * written. Apply then runs each step in turn; each step finds what an earlier run did, so a run again after a failure
 * goes on from the first step not done (T-38 (3)). `again` is the command line, the `next` of a STATE_CHANGED.
 */
export function migrationOperation(
	cwd: string,
	dryRun: boolean,
	again: string | null,
): Operation<MigrationPlan, MigrationReport> {
	return {
		again,
		validate: async (view) => {
			const root = limenRoot(cwd);
			const jobsRoot = join(root, ".limen", "jobs");
			const folders = await view.hold(`the job folders of ${jobsRoot} and the jobs that run or start`, () =>
				jobFolderStates(jobsRoot),
			);
			if (folders.running.length) {
				throw jobsRunning(folders.running);
			}
			// Read before the first write, so a failure of it leaves no folder half migrated.
			const drift = ownerDrift(root);
			const settings = settingLines(root);
			const acceptance = await acceptanceLines(root);
			const outcomes = openOutcomes(root).map(
				({ path, code }) =>
					`outcome: ${path}: Limen writes a ticket's outcome.md when it lands or is dropped, so its close refuses while this file is there; delete it, then run limen ticket commit ${code}`,
			);
			// The tickets step and the board step are planned before the first write too: a ticket it cannot convert, a
			// ticket file the checkout changes, or an uncommitted board while the run writes the board, stops the whole run
			// here, so no project is half migrated (R-140 Decision 1, R-164 Decision (5)).
			const tickets = await view.hold(`HEAD and the ticket files of ${root}`, () => planTicketMigration(root));
			const board = await view.hold(`the board of ${root}`, () => planBoardMigration(tickets));
			const refusal = dryRun ? undefined : (ticketsRefusal(tickets) ?? board.refusal);
			if (refusal !== undefined) {
				throw refusal;
			}
			// The place of the hook on `main` is read before the first write too, so a hook of the project's own stops the
			// run with nothing written (R-156, T-38); a dry run names it instead.
			const guard = await view.hold(`the place of the hook on main in ${root}`, () =>
				isGitRepository(root) ? mainGuardState(root) : undefined,
			);
			if (!dryRun && guard?.state === "foreign") {
				throw guardRefusal(guard, MIGRATE);
			}
			// The map step is planned before the first write too (R-260 Decision 1): each map file whose root node an older
			// Limen wrote with the older kind, which apply rewrites and a dry run names.
			const map = await view.hold(`the map of ${root}`, () => rewriteMapKinds(root, true));
			// Each folder's step is planned here too, writing nothing, so a folder whose files do not read stops the run
			// before its first write; with `dryRun` this is the report.
			const jobs = await jobSteps(root, folders.ids, true);
			const report: MigrationReport = {
				...jobs,
				jobsRoot,
				dryRun,
				drift,
				settings,
				acceptance,
				outcomes,
				tickets,
				ticketRun: undefined,
				board,
				boardWritten: undefined,
				guard,
				map,
				removedNames: removedNameLines(root),
			};
			return { root, ids: folders.ids, report };
		},
		lock: ({ root }) => jobsLock(root),
		apply: async ({ root, ids, report }) => {
			// Its one commit of the ticket files alone (R-140 Change 2) comes before the job steps' first write, so a hook
			// that rejects it leaves the run with nothing written but the requests it opened right before the commit, as its
			// failure says (R-140 Decision 3, R-075 Decision (4)). The board step's commit follows it, so a failure of that
			// leaves the job folders as they were too; the hook on `main` is written right after them, before the job steps.
			const ticketRun = await migrateTickets(report.tickets);
			const boardWritten = await migrateBoard(report.board);
			if (report.guard !== undefined) {
				await installMainGuard(root, MIGRATE);
			}
			const map = await rewriteMapKinds(root, false);
			const jobs = await jobSteps(root, ids, false);
			// Read again once the tickets step has rewritten front matter, so each line is the file's as the run leaves it.
			const removedNames = removedNameLines(root);
			return { ...report, ...jobs, dryRun: false, ticketRun, boardWritten, map, removedNames };
		},
	};
}

/** The job folders of `jobsRoot`, and those whose job runs or starts now (`folderLive`). */
async function jobFolderStates(
	jobsRoot: string,
): Promise<{ readonly ids: readonly string[]; readonly running: readonly string[] }> {
	const ids = await jobFolderNames(jobsRoot);
	const running: string[] = [];
	for (const id of ids) {
		if (await folderLive(join(jobsRoot, id))) {
			running.push(id);
		}
	}
	return { ids, running };
}

/** The parts of the report that the job steps give: the folders', the markers', the modules', the groups', the tokens'. */
type JobSteps = Pick<
	MigrationReport,
	"steps" | "markers" | "modules" | "damagedRecords" | "groups" | "olderIds" | "collisions" | "unmigratedShares"
>;

/**
 * The job steps of the project at `root` over its folders `ids`, or with `dryRun` what they would be: each folder's
 * step, then the marker step over the records they leave, the modules in use, what the groups of an older Limen left,
 * and the tokens of the folders as the run leaves them.
 */
async function jobSteps(root: string, ids: readonly string[], dryRun: boolean): Promise<JobSteps> {
	const steps: FolderStep[] = [];
	const records: JobRecord[] = [];
	for (const id of ids) {
		const migrated = await migrateFolder(root, id, dryRun);
		steps.push(migrated.step);
		records.push(...(migrated.record ? [migrated.record] : []));
	}
	// The folders as the run leaves them, each listed once: one it moves, or with `dryRun` would move, is only below
	// `.limen/unmigrated/`, so a dry run reports the tokens as the run would.
	const moved = steps.flatMap((step) => (step.kind === "move" ? [step.id] : []));
	const jobs = (await jobFolderNames(join(root, ".limen", "jobs"))).filter((id) => !moved.includes(id));
	const unmigrated = [...new Set([...(await jobFolderNames(join(root, ".limen", "unmigrated"))), ...moved])];
	const markers = await markerSteps(root, records, dryRun);
	const { modules, damagedRecords } = await moduleUses(root, records);
	return {
		steps,
		markers,
		modules,
		damagedRecords,
		groups: await groupLines(root),
		...tokenReport(jobs, unmigrated),
	};
}

/** The command that runs the migration again, the next of its refusal of the hook's place. */
const MIGRATE = "limen migrate";

/**
 * The report's line of the hook on `main` of the project at `root` (R-156), from `guard`, its place as the run found
 * it: that it is current, written, replaced, or with `dryRun` would be, or refused, with the refusal's words; or that
 * a folder that is no Git repository gets none. The path is given from the root when it lies below it.
 */
function guardReportLine(root: string, guard: MainGuard | undefined, dryRun: boolean): string {
	if (guard === undefined) {
		return `hook on main: none, since ${root} is no Git repository`;
	}
	const below = relative(root, guard.path);
	const path = below.startsWith("..") ? guard.path : below;
	if (guard.state === "foreign") {
		return `hook on main: refused: ${guardRefusal(guard, MIGRATE).message}`;
	}
	if (guard.state === "installed") {
		return `hook on main: ${path} is current`;
	}
	const [would, did] = guard.state === "missing" ? ["would write", "wrote"] : ["would replace", "replaced"];
	return `hook on main: ${dryRun ? would : did} ${path}`;
}

/**
 * The marker step over `records`, the records the folder steps leave (with `dryRun`, the ones they would write): for
 * each finished one with no marker, the markers its evidence gives, written through the record module unless `dryRun`.
 */
async function markerSteps(root: string, records: readonly JobRecord[], dryRun: boolean): Promise<MarkerStep[]> {
	const unmarked = records.filter(
		(record) => isTerminal(record.state) && record.landed === undefined && record.abandoned === undefined,
	);
	const closes = unmarked.length > 0 ? closingCommits(root) : new Map<string, Landed>();
	const steps: MarkerStep[] = [];
	for (const record of unmarked) {
		const step = { id: record.id, landed: closes.get(record.id), ...abandonEvidence(root, record) };
		const jobDir = join(root, ".limen", "jobs", record.id);
		for (const marker of dryRun ? [] : markersOf(step)) {
			await writeMarker(jobDir, marker);
		}
		steps.push(step);
	}
	return steps;
}
/** The markers of a step, each as `writeMarker` takes it. */
function markersOf(step: MarkerStep): Array<{ landed: Landed } | { abandoned: Abandoned }> {
	return [
		...(step.landed ? [{ landed: step.landed }] : []),
		...(step.abandoned ? [{ abandoned: step.abandoned }] : []),
	];
}

/**
 * A module and its use: `in use (<evidence>)`, with a path from the project's root or a job; `not in use`; or `unknown
 * (<n> damaged records)` where only a job record could show its use and some could not be read (T-01).
 */
type ModuleUse = { readonly module: Module; readonly use: string };
/** The use of a module with no evidence where no damaged record could hide one; the report gives it no line. */
const NOT_IN_USE = "not in use";
/** The modules whose use a job record of one of their roles shows (src/runtime/roles.ts): research and quality. */
const ROLE_EVIDENCE: readonly Module[] = ["research", "quality"];

/**
 * Each module, in the order of the modules, with the first evidence that the project at `root` uses it, so that the
 * owner switches on the modules in use at `## Deployment` 4.9 (R-044 Change 8): a GitHub binding, a group's run record,
 * a map folder, a `spec/workspace.md` in a root that is no Git repository, and a job of a module's role among `records`,
 * the records the folder steps leave, and those of the job archive, as `limen stats` reads them. An archived record it
 * cannot read (BAD_DATA) is counted, and a module that only a job record could show is then unknown, not "not in use"
 * (T-01, R-044 Decision 20 G5). It writes nothing, the limits file least of all, which is the owner's.
 */
async function moduleUses(
	root: string,
	records: readonly JobRecord[],
): Promise<{ readonly modules: ModuleUse[]; readonly damagedRecords: number }> {
	const archive = await archivedRecords(root);
	const jobs = [...records, ...archive.records];
	// The groups' folders are listed as the job folders are, by the record module's lister (T-25 (1)).
	const runs = (await jobFolderNames(join(root, ".limen/groups"))).sort();
	const run = runs.find((id) => existsSync(join(root, ".limen/groups", id, "run.json")));
	const found: Partial<Record<Module, string | undefined>> = {
		github: existsSync(join(root, ".limen/github/binding.json")) ? ".limen/github/binding.json" : undefined,
		group: run === undefined ? undefined : `.limen/groups/${run}/run.json`,
		picture: existsSync(join(root, ".limen/picture")) ? ".limen/picture/" : undefined,
		workspace: existsSync(join(root, "spec/workspace.md")) && !isGitRepository(root) ? "spec/workspace.md" : undefined,
	};
	const damaged = archive.damaged;
	const unknown = `unknown (${damaged} damaged record${damaged === 1 ? "" : "s"})`;
	const modules = MODULES.map((module) => {
		const byRole = ROLE_EVIDENCE.includes(module);
		const roles = JOB_ROLES.filter((role) => role.module === module && byRole);
		const job = jobs.find((record) => roles.some((role) => role.name === record.role));
		const evidence = found[module] ?? (job ? `job ${job.id}, role ${job.role}` : undefined);
		if (evidence !== undefined) {
			return { module, use: `in use (${evidence})` };
		}
		return { module, use: byRole && damaged > 0 ? unknown : NOT_IN_USE };
	});
	return { modules, damagedRecords: damaged };
}
/**
 * The folder below `.limen/` where the hook an older Limen ran in a group's coordinator session wrote its
 * registrations, by the name that Limen gave it; nothing reads it now (R-206).
 */
const OLDER_GROUP_REGISTRATIONS = ".limen/group-leads/";

/**
 * The report's lines of what the groups of an older Limen left in the project at `root` (R-206 Change 9): the folder
 * `OLDER_GROUP_REGISTRATIONS`, which nothing reads since a group's coordinator is the registered one, for the owner to
 * remove, and each run neither stopped nor closed, to stop or close before the deployment, which runs with no job
 * (D-079); a run whose file does not read, by its code, whatever kept it from reading, since the run's reader gives
 * every failure of its file as a typed error (`readRun`, R-206 review round 3 note 3, R-208 Change 6), and the report
 * goes on with the next run. It removes and changes nothing.
 */
async function groupLines(root: string): Promise<string[]> {
	const registrations = existsSync(join(root, OLDER_GROUP_REGISTRATIONS))
		? [
				`group registrations: ${OLDER_GROUP_REGISTRATIONS} is left over from the hook an older Limen ran in a group's` +
					" coordinator, which Limen no longer runs, and nothing reads it; remove it",
			]
		: [];
	const open: string[] = [];
	// The groups' folders are listed as the job folders are, by the record module's lister (T-25 (1)).
	for (const id of (await jobFolderNames(join(root, ".limen/groups"))).sort()) {
		const run = await readableRun(root, id);
		if (run instanceof LimenError) {
			open.push(`group ${id}: its run file does not read (${run.code}), so it may be open; inspect it`);
		} else if (!run.stopped && !run.closed) {
			const [stop, close] = [
				limenCommand("group stop", { positionals: [id] }),
				limenCommand("group close", { positionals: [id] }),
			];
			open.push(
				`group ${id} (${run.feature}): neither stopped nor closed; run ${stop}, then ${close}, before the deployment`,
			);
		}
	}
	return [...registrations, ...open];
}

/**
 * The run `id` of the project at `root`, or the typed error its read gave as a value: the run's reader reports every
 * failure of its file only by throwing Limen's typed error (`readRun`, R-206 review round 3 note 3, R-208 Change 6),
 * which the report names by its code while it goes on with the next run; any other error is thrown on.
 */
async function readableRun(root: string, id: string): Promise<GroupRun | LimenError> {
	try {
		return await readRun(root, id);
	} catch (error) {
		if (error instanceof LimenError) {
			return error;
		}
		throw error;
	}
}

/** The records of the job archive, and how many it could not read: a damaged one (BAD_DATA), as `limen stats` counts. */
async function archivedRecords(root: string): Promise<{ readonly records: JobRecord[]; readonly damaged: number }> {
	const records: JobRecord[] = [];
	let damaged = 0;
	for (const { jobDir } of await archivedJobs(root)) {
		const record = await recordOrDamage(jobDir);
		if (record instanceof LimenError && record.code === "BAD_DATA") {
			damaged += 1;
		} else if (record instanceof LimenError) {
			throw record;
		} else if (record !== undefined) {
			records.push(record);
		}
	}
	return { records, damaged };
}
/**
 * The report's line of each module in use or unknown, which the owner may switch on, or `modules: none in use` when
 * there is none; the line of the archived records it could not read when there are any; and, only after a module's
 * line, where the owner switches it on: the limits file, which changes only through the owner channel's land-owner
 * (R-135, R-137). A module not in use asks nothing of the owner, so it gets no line (R-195 Decision 3); an unknown one
 * may be in use, so it keeps its line (T-01).
 */
function moduleLines(modules: readonly ModuleUse[], damaged: number): string[] {
	const named = modules.filter(({ use }) => use !== NOT_IN_USE).map(({ module, use }) => `module ${module}: ${use}`);
	return [
		...(named.length > 0 ? named : ["modules: none in use"]),
		...(damaged > 0 ? [`job archive: ${damaged} damaged record${damaged === 1 ? "" : "s"} not read`] : []),
		...(named.length > 0
			? [
					`modules: the owner switches each on in ${PROJECT_LIMITS} ("modules": {"<name>": true})` +
						" through the owner channel's land-owner",
				]
			: []),
	];
}
/**
 * The `landed` marker of each job a closing commit of `limen land` in the history of HEAD of the project's repository
 * names (`landClosingCommits`, the rule a land that goes on after its close reads too, T-25): that commit and its
 * committer time; the oldest such commit, the first close, for a job two name. None in a project that is no Git
 * repository, where land commits no close.
 */
function closingCommits(root: string): Map<string, Landed> {
	const landed = new Map<string, Landed>();
	for (const [id, commit] of landClosingCommits(root)) {
		landed.set(id, { sha: commit.sha, at: new Date(commit.time * 1000).toISOString() });
	}
	return landed;
}
/**
 * The `abandoned` marker of a record whose `limen/abandon/<id>` exists in its repository while its worktree is gone:
 * the branch, its commit, and that commit's committer time, the time of the save when abandon made the commit; none
 * when either does not hold. A branch that lacks the tip of the job's own branch is no save of the job, which a marker
 * would hide, so it gives none and is named, as abandon refuses it (R-031, Decisions 3 and 10; review round 2, G2).
 * The evidence is Git's; the record's own marker is read by `abandonedMarker` of src/job/record.ts (T-18).
 */
function abandonEvidence(root: string, record: JobRecord): Pick<MarkerStep, "abandoned" | "unsaved"> {
	const none = { abandoned: undefined, unsaved: undefined };
	const repository = record.repo ? resolve(root, record.repo) : root;
	if ((record.worktree && existsSync(record.worktree)) || !existsSync(join(repository, ".git"))) {
		return none;
	}
	const branch = abandonBranch(record.id);
	const commit = branchTip(repository, branch);
	if (commit === undefined) {
		return none;
	}
	// A review job's branch is its candidate's, which it never holds (src/job/unlanded.ts).
	const own = record.role === "reviewer" ? undefined : (record.branch ?? undefined);
	const tip = own === undefined ? undefined : branchTip(repository, own);
	if (own !== undefined && tip !== undefined && !holdsTip(repository, commit, tip)) {
		return { abandoned: undefined, unsaved: { branch, commit, own, tip } };
	}
	return {
		...none,
		abandoned: { branch, commit, at: new Date(committerTime(repository, commit) * 1000).toISOString() },
	};
}

/** A job that runs or starts now: its id, and its label, as its record or an older folder names it. */
export type LiveJob = { readonly id: string; readonly label: string };

/**
 * The jobs of the project at `root` that run or start now (§7 D3), each by its record, a running job whose wrapper died
 * while its scope still holds a process included (R-032 (c)), or a folder an older Limen wrote as that Limen read it,
 * since the migration runs after the deployment (D-057 (1)). The job folders come from the record module's listing
 * (T-25 (1)): a hidden folder is no job, and a project without `.limen/jobs/` has none. The one predicate of root's
 * running-job check (seat/running-jobs.ts) and the seat sweep's hold step (R-134 Decision 8); a folder list or a
 * record that does not read throws, and so does a link in the record's place (Decision 16).
 */
export async function liveJobs(root: string, now = Date.now()): Promise<readonly LiveJob[]> {
	const jobs = join(root, ".limen", "jobs");
	const live: LiveJob[] = [];
	for (const id of await jobFolderNames(jobs)) {
		const dir = join(jobs, id);
		// A folder without a record is an older one, or one whose spawner an older Limen still sets up. Any entry named
		// as the record counts as one, a link that names nothing included, so the record's read refuses a link and no job
		// hides from the check behind one (R-134 Decision 16).
		const record = lstatSync(recordPath(dir), { throwIfNoEntry: false }) ? await readRecord(dir) : undefined;
		if (record === undefined) {
			if (await oldJobLive(dir, now)) {
				live.push({ id, label: await oldLabel(dir) });
			}
		} else if ((await holdsProcesses(record, now)) || startingJob(record)) {
			live.push({ id, label: record.label ?? "" });
		}
	}
	return live;
}

/**
 * Whether the folder's job runs or starts now: by its record, a dead wrapper whose scope still holds a process included
 * (R-032 (c)), or by the files of the older record.
 */
export async function folderLive(jobDir: string): Promise<boolean> {
	if (existsSync(recordPath(jobDir))) {
		const record = await readRecord(jobDir);
		return (await holdsProcesses(record)) || startingJob(record);
	}
	return oldJobLive(jobDir);
}

/**
 * Whether the older record's job runs or starts, as the Limen that wrote it decided: a running state whose pid lives
 * with its recorded start time (a start time it did not record counts as alive), or without a pid inside the startup
 * grace; no state while the spawner named in `starting` lives. The deployment's gate (seat/deploy.ts) asks this of a
 * project the migration has not reached yet.
 */
export async function oldJobLive(jobDir: string, now = Date.now()): Promise<boolean> {
	const files = await oldFiles(jobDir);
	const state = files.get("state") ?? "";
	if (!state) {
		const spawner = Number(files.get("starting"));
		return Number.isSafeInteger(spawner) && spawner > 0 && platform.processAlive(spawner);
	}
	if (state !== "running") {
		return false;
	}
	const pid = Number(files.get("pid"));
	if (!(Number.isSafeInteger(pid) && pid > 0)) {
		const started = Date.parse(files.get("started-at") ?? "");
		return Number.isFinite(started) && now - started < STARTUP_GRACE_MS;
	}
	if (!platform.processAlive(pid)) {
		return false;
	}
	const born = files.get("born") ?? "";
	const info = await platform.processInfo(pid);
	return !born || info.kind === "unavailable" || (info.kind === "present" && info.process.born === born);
}

/** The label the older record holds; for the deployment's gate, which names the jobs it waits for. */
export async function oldLabel(jobDir: string): Promise<string> {
	return (await oldFiles(jobDir)).get("label") ?? "";
}

/** The trimmed text of each file of the older record the folder holds, by name. */
async function oldFiles(jobDir: string): Promise<Map<Moved, string>> {
	const files = new Map<Moved, string>();
	for (const name of MOVED) {
		const text = await unlessMissing(() => readFile(join(jobDir, name), "utf8"));
		if (text !== undefined) {
			files.set(name, text.trim());
		}
	}
	return files;
}

/** A folder's step, and the record it leaves the folder with (with `dryRun`, would leave); none for a folder it moves. */
type Migrated = { readonly step: FolderStep; readonly record: JobRecord | undefined };

async function migrateFolder(root: string, id: string, dryRun: boolean): Promise<Migrated> {
	const jobDir = join(root, ".limen", "jobs", id);
	if (existsSync(recordPath(jobDir))) {
		return { step: await finishFolder(jobDir, id, dryRun), record: await readRecord(jobDir) };
	}
	const files = await oldFiles(jobDir);
	const state = files.get("state") ?? "";
	if (!OLD_STATES.includes(state)) {
		const shown = state.slice(0, limitValue("quoted-value-characters"));
		const reason = state ? `unknown state ${JSON.stringify(shown)}` : "no state";
		if (!dryRun) {
			await mkdir(join(root, ".limen", "unmigrated"), { recursive: true });
			await atomicRename(jobDir, join(root, ".limen", "unmigrated", id));
		}
		return { step: { id, kind: "move", reason }, record: undefined };
	}
	const built = await migratedRecord(jobDir, id, files);
	const removed = [...built.moved, ...(await present(jobDir, REMOVED_FEATURES))];
	if (!dryRun) {
		await atomicWrite(recordPath(jobDir), serialized(built.record), { exclusive: true });
		await writeOldProgress(jobDir, built.progress);
		await removeFiles(jobDir, removed);
	}
	const notes = [
		...["task.md", "log"].filter((name) => !existsSync(join(jobDir, name))).map((name) => `no ${name}`),
		...built.kept,
	];
	return { step: { id, kind: "migrate", state: built.record.state, notes, removed }, record: built.record };
}

/**
 * A folder that already holds a record: one the migration wrote and could not finish (its files of the older record
 * are still there, and the record holds their values) gets the progress file it lacks and loses them now; any other
 * record is current.
 */
async function finishFolder(jobDir: string, id: string, dryRun: boolean): Promise<FolderStep> {
	const record = await readRecord(jobDir);
	if (!record?.migrated) {
		return { id, kind: "current" };
	}
	const files = await oldFiles(jobDir);
	const { kept, progress } = await migratedRecord(jobDir, id, files);
	const left = [...files.keys()].filter((name) => !kept.some((note) => note.startsWith(`kept ${name}:`)));
	const removed = [...left, ...(await present(jobDir, REMOVED_FEATURES))];
	if (!removed.length) {
		return { id, kind: "current" };
	}
	if (!dryRun) {
		if (!existsSync(progressPath(jobDir))) {
			await writeOldProgress(jobDir, progress);
		}
		await removeFiles(jobDir, removed);
	}
	return { id, kind: "finish", removed };
}

/** Writes the progress file of a migrated folder, once, when its older files held a progress value. */
async function writeOldProgress(jobDir: string, progress: Progress | undefined): Promise<void> {
	if (progress) {
		await atomicWrite(progressPath(jobDir), `${JSON.stringify(progress)}\n`, { exclusive: true });
	}
}

async function present(jobDir: string, names: readonly string[]): Promise<string[]> {
	return names.filter((name) => existsSync(join(jobDir, name)));
}
async function removeFiles(jobDir: string, names: readonly string[]): Promise<void> {
	for (const name of names) {
		await rm(join(jobDir, name), { force: true });
	}
}

/** The record of an older folder, its progress file, the files it moved, and each file it keeps with the reason. */
type Built = {
	readonly record: JobRecord;
	readonly progress: Progress | undefined;
	readonly moved: readonly string[];
	readonly kept: readonly string[];
};

/**
 * The values of an older folder's files: each one its field takes, or null. A file whose text its field cannot hold
 * stays where it is, named with the reason, so the migration loses nothing.
 */
class OldValues {
	readonly kept: string[] = [];
	readonly unread = new Set<Moved>();
	readonly files: ReadonlyMap<Moved, string>;
	constructor(files: ReadonlyMap<Moved, string>) {
		this.files = files;
	}
	/** The value `read` makes of the file's text; null for a missing or empty file, or one `read` does not take. */
	field<T>(name: Moved, read: (text: string) => T | undefined, why: string): T | null {
		const text = this.files.get(name);
		if (text === undefined || text === "") {
			return null;
		}
		const value = read(text);
		if (value === undefined) {
			this.unread.add(name);
			this.kept.push(`kept ${name}: ${why}`);
			return null;
		}
		return value;
	}
	/** The file's text, or null when it is missing or empty. */
	text(name: Moved): string | null {
		return this.field(name, (value) => value, "");
	}
	/** Keeps the file with the reason `why` when it holds text that no field of the record takes. */
	keep(name: Moved, why: string): void {
		if (this.files.get(name)) {
			this.unread.add(name);
			this.kept.push(`kept ${name}: ${why}`);
		}
	}
}

async function migratedRecord(jobDir: string, id: string, files: ReadonlyMap<Moved, string>): Promise<Built> {
	const values = new OldValues(files);
	const state = JOB_STATES.find((one) => one === files.get("state")) ?? "running";
	const terminal = state !== "running";
	const timeOf = (text: string) => (isIsoTime(text) ? text : undefined);
	const startedAt = values.field("started-at", timeOf, "not an ISO time");
	const finishedAt =
		values.field("finished-at", timeOf, "not an ISO time") ?? (terminal ? await modifiedAt(jobDir, "state") : null);
	const record = checkedRecord(recordPath(jobDir), {
		...emptyRecord(id),
		...factsOf(values),
		state,
		// Only `started-at` and `finished-at` say when a state began (D-057 (4)); the state before is not known.
		transitions: [
			...(startedAt ? [{ from: null, to: "starting" as const, at: startedAt }] : []),
			...(terminal && finishedAt ? [{ from: null, to: state, at: finishedAt }] : []),
		],
		identity: identityOf(values),
		startedAt,
		finishedAt,
		failure: state === "failed" ? await oldFailure(jobDir, files.get("stop-reason") ?? "") : null,
		...(await runValues(jobDir, values)),
		migrated: { at: new Date().toISOString() },
	});
	const toolCalls = values.field(
		"tool-calls",
		(text) => (/^\d+$/.test(text) ? Number(text) : undefined),
		"not a count",
	);
	// Each progress value that exists, the rest null: an older wrapper wrote `activity` before the first `tool-calls`.
	const activity = files.get("activity") ?? null;
	const lastTool = files.get("last-tool") ?? null;
	const progress =
		activity === null && lastTool === null && toolCalls === null ? undefined : { activity, lastTool, toolCalls };
	const moved = [...files.keys()].filter((name) => !values.unread.has(name));
	return { record, progress, moved, kept: values.kept };
}

/** The facts a job's creation wrote (D-057 (7.4)), from their files; the provider and the reasoning level had none. */
function factsOf(values: OldValues): Omit<Facts, "spawnerPid" | "startedAt"> & Pick<Facts, "spawnerPid"> {
	return {
		label: values.text("label"),
		branch: values.text("branch"),
		worktree: values.text("worktree"),
		base: values.text("base"),
		role: values.text("role"),
		repo: values.text("repo"),
		origin: {
			tab: values.text("origin-tab"),
			pane: values.text("origin-pane"),
			session: values.field("origin-session", (text) => (SESSION_ID.test(text) ? text : undefined), "not a session ID"),
		},
		group: values.text("group"),
		team: values.text("team"),
		parent: values.text("parent"),
		spawner: values.text("spawner"),
		spawnedBy: values.text("spawned-by"),
		candidate: values.text("candidate"),
		priority: values.field("priority", (text) => [1, 2, 3].find((one) => String(one) === text), "not 1, 2 or 3"),
		route: { engine: values.text("engine"), model: values.text("model"), provider: null, thinking: null },
		extensions: values.field("extensions.json", jsonOf(arrayOf(string)), "not a JSON array of paths"),
		spawnerPid: values.field("starting", pidOf, "not a pid"),
	};
}

/** The values the run left: the queue, the stop request, the advisory with its time, the end's facts. */
async function runValues(jobDir: string, values: OldValues): Promise<Fields> {
	const advisory = values.text("advisory");
	return {
		queued: values.field("queued", queuedOf, "not the JSON of a queued job"),
		stopRequested: values.text("stop-requested"),
		advisory: advisory
			? { text: advisory, at: (await modifiedAt(jobDir, "advisory")) ?? new Date().toISOString() }
			: null,
		stopReason: values.text("stop-reason"),
		openChecks: values.field("open-checks", lines, ""),
		commits: values.files.has("commits") ? lines(values.files.get("commits") ?? "") : null,
		versions: values.text("versions"),
	};
}

/**
 * The identity of the older record: its `pid` and `born`, else the group owner's. A `born` stays in its file, as any
 * value its field cannot hold, when it is not in clock ticks, and when the folder has no usable pid: the group owner's
 * identity has a start time of its own, so no identity takes the folder's (before R-021, `finalizeJob` removed `pid`
 * before `born`, so a finished folder can hold such a `born`).
 */
function identityOf(values: OldValues): JobRecord["identity"] {
	const pid = values.field("pid", pidOf, "not a pid");
	const owner = values.field("group-owner.json", jsonOf(ownerOf), "not the JSON of a group owner");
	if (pid === null) {
		values.keep("born", "no usable pid");
		return owner ? { pid: owner.pid, born: CLOCK_TICKS.test(owner.born) ? owner.born : null, bootId: null } : null;
	}
	const born = values.field("born", (text) => (CLOCK_TICKS.test(text) ? text : undefined), "not in clock ticks");
	return { pid, born, bootId: null };
}

/** The failure of a failed job by today's patterns: its last `failed:` log line, else its engine's stop reason. */
async function oldFailure(jobDir: string, stopReason: string): Promise<JobRecord["failure"]> {
	const log = (await unlessMissing(() => readFile(join(jobDir, "log"), "utf8"))) ?? "";
	const line = log.split("\n").findLast((entry) => /^\[limen [^\]]*\] failed: /.test(entry));
	const detail = line ? line.replace(/^\[limen [^\]]*\] failed: /, "") : stopReason;
	return detail ? failureFrom(detail) : null;
}

/** When the file was last written, as an ISO time; null when it is missing. */
async function modifiedAt(jobDir: string, name: string): Promise<string | null> {
	const info: Stats | undefined = await unlessMissing(() => stat(join(jobDir, name)));
	return info ? new Date(info.mtimeMs).toISOString() : null;
}

function pidOf(value: string): number | undefined {
	const pid = Number(value);
	return /^\d+$/.test(value) && Number.isSafeInteger(pid) && pid > 0 ? pid : undefined;
}
function lines(value: string): string[] {
	return value.split("\n").filter((line) => line.trim() !== "");
}
/** A reader of a JSON file of the older record through `validator`; undefined for text it does not take. */
function jsonOf<T>(validator: (value: unknown, field: string) => T): (text: string) => T | undefined {
	return (text) => {
		const read = parseJson("old record", text, validator);
		return read instanceof LimenError ? undefined : read;
	};
}
function ownerOf(value: unknown, field: string): { readonly pid: number; readonly born: string } {
	const fields = object(["pid", "born"])(value, field);
	return {
		pid: numberIn({ integer: true, min: 1 })(fields.get("pid"), `${field}.pid`),
		born: string(fields.get("born"), `${field}.born`),
	};
}
function queuedOf(text: string): Queued | undefined {
	const read = jsonOf((value, field) => {
		const fields = object(["since", "detail", "ahead"])(value, field);
		return {
			since: string(fields.get("since"), "since"),
			detail: nullOr(string)(fields.get("detail") ?? null, "detail"),
			ahead: nullOr(numberIn({ integer: true, min: 0 }))(fields.get("ahead") ?? null, "ahead"),
		};
	})(text);
	return read && isIsoTime(read.since) ? read : undefined;
}

/**
 * The ids of an older format, which take only the full id, and the tokens several folders share (T-20 (6)), told apart
 * as the resolver (src/job/reference.ts) tells them: it counts a token's owners among the folders of `.limen/jobs/`
 * only, so a token that one job shares only with folders of `.limen/unmigrated/` still names that job, and no reference
 * names those folders, which retire never moves to the job archive. Every other shared token keeps the line that only
 * full ids name its folders.
 */
function tokenReport(
	jobs: readonly string[],
	unmigrated: readonly string[],
): Pick<MigrationReport, "olderIds" | "collisions" | "unmigratedShares"> {
	const ids = [...jobs, ...unmigrated];
	const olderIds = ids.filter((id) => tokenOf(id) === undefined);
	const byToken = Map.groupBy(
		ids.flatMap((id) => {
			const token = hexEndOf(id);
			return token ? [{ id, token }] : [];
		}),
		(entry) => entry.token,
	);
	const collisions: Array<MigrationReport["collisions"][number]> = [];
	const unmigratedShares: Array<MigrationReport["unmigratedShares"][number]> = [];
	for (const [token, entries] of byToken) {
		const shared = entries.map((entry) => entry.id);
		if (shared.length < 2) {
			continue;
		}
		const [job, ...others] = shared.filter((id) => jobs.includes(id));
		if (job !== undefined && others.length === 0 && TOKEN.test(token)) {
			unmigratedShares.push({ token, job, unmigrated: shared.filter((id) => id !== job) });
		} else {
			collisions.push({ token, ids: shared });
		}
	}
	return { olderIds, collisions, unmigratedShares };
}

/**
 * The report as lines for the owner: the modules, what the groups of an older Limen left (`groupLines`), each owner file
 * and switch in which the checkout differs from what the readers take, each owner setting they lack or no longer read,
 * the tickets step's lines (R-140), the board step's (R-164), the hook's and the map's, each line of the project's text
 * that names a removed command or flag (R-085), each folder the run migrates, moves or finishes, each removed file,
 * each older id and each shared token, the marker step's lines, and last the folder counts. A folder that is already a
 * record needs nothing, so only the last line counts it (R-195 Decision 1).
 */
export function reportLines(report: MigrationReport): string[] {
	const lines = [
		`limen migrate${report.dryRun ? " --dry-run (nothing written)" : ""}: ${report.jobsRoot}`,
		...moduleLines(report.modules, report.damagedRecords),
		...report.groups,
		...driftLines(report.drift),
		...report.settings,
		...report.acceptance,
		...report.outcomes,
		...ticketLines(report.tickets, report.dryRun, report.ticketRun),
		...boardStepLines(report.board, report.dryRun, report.boardWritten),
		guardReportLine(dirname(dirname(report.jobsRoot)), report.guard, report.dryRun),
		...report.map,
		...report.removedNames,
	];
	const would = report.dryRun ? "would " : "";
	for (const step of report.steps) {
		if (step.kind === "current") {
			continue;
		}
		lines.push(stepLine(step, would));
		if ((step.kind === "migrate" || step.kind === "finish") && step.removed.length) {
			lines.push(`  ${would}remove ${step.removed.join(", ")}`);
		}
	}
	for (const id of report.olderIds) {
		lines.push(`older id ${id}: only its full id names it`);
	}
	for (const { token, ids } of report.collisions) {
		lines.push(`token ${token} is shared by ${ids.join(", ")}: only their full ids name them`);
	}
	for (const { token, job, unmigrated } of report.unmigratedShares) {
		const folders = unmigrated.join(", ");
		lines.push(
			`token ${token} names job ${job}; it also ends ${folders} in .limen/unmigrated/, which no reference names`,
		);
	}
	lines.push(...markerLines(report.markers, would));
	const count = (kind: FolderStep["kind"]) => report.steps.filter((step) => step.kind === kind).length;
	const changed = count("migrate") + count("finish") + count("move");
	// A run that writes a marker, or would, has something to do, so the 3.6 report never says both (R-031, review
	// round 1, F4).
	lines.push(
		changed === 0 && !marksAny(report.markers)
			? `nothing to do: every job folder holds a record (${count("current")})`
			: `${count("migrate")} migrated, ${count("move")} moved to .limen/unmigrated, ${count("finish")} finished, ${count("current")} already records`,
	);
	return lines;
}
/**
 * The marker step's lines: each marker written, or with a dry run that would be; each finished record left without one
 * whose abandon branch lacks the tip of the job's branch, work that may not be saved; then the count of the markers
 * and of every record left without one, with how many of those were named; none when no finished record lacked a
 * marker. A record with no close and no abandon branch stays in `.limen/jobs/`, where `limen status --all` lists it, so
 * the count is enough (R-195 Decision 2).
 */
function markerLines(markers: readonly MarkerStep[], would: string): string[] {
	const lines: string[] = [];
	for (const { id, landed, abandoned, unsaved } of markers) {
		if (landed) {
			lines.push(`job ${id}: ${would}mark landed (${landed.sha}, ${landed.at})`);
		}
		if (abandoned) {
			lines.push(`job ${id}: ${would}mark abandoned (${abandoned.branch} at ${abandoned.commit}, ${abandoned.at})`);
		}
		if (!(landed || abandoned) && unsaved) {
			lines.push(`job ${id}: left without a marker: ${leftWithout(unsaved)}`);
		}
	}
	if (markers.length === 0) {
		return lines;
	}
	const landed = markers.filter((step) => step.landed).length;
	const abandoned = markers.filter((step) => step.abandoned).length;
	const left = markers.filter((step) => !(step.landed || step.abandoned));
	const unsaved = left.filter((step) => step.unsaved).length;
	const written = would ? "would be written" : "written";
	const jobs = left.length === 1 ? "job" : "jobs";
	const lacking =
		unsaved === 0
			? ", none with an abandon branch that lacks its tip"
			: `, ${unsaved} of them with an abandon branch that lacks its tip, named above`;
	return [
		...lines,
		`markers: ${landed} landed and ${abandoned} abandoned ${written}; ${left.length} finished ${jobs} left without one${left.length > 0 ? lacking : ""}`,
	];
}
/** Why the marker step left a record without a marker: no close names it, and its abandon branch lacks the tip. */
function leftWithout(unsaved: UnsavedBranch): string {
	return `no closing commit of land names it, and ${unsaved.branch} at ${unsaved.commit} does not hold ${unsaved.tip}, the tip of its branch ${unsaved.own}`;
}
/** The line of a folder the run migrates, finishes or moves, or with a dry run would. */
function stepLine(step: Exclude<FolderStep, { kind: "current" }>, would: string): string {
	if (step.kind === "migrate") {
		return `job ${step.id}: ${would}migrate (${step.state})${step.notes.length ? `; ${step.notes.join("; ")}` : ""}`;
	}
	if (step.kind === "finish") {
		return `job ${step.id}: ${would}finish an earlier migration`;
	}
	return `job ${step.id}: ${would}move to .limen/unmigrated/${step.id}: ${step.reason}`;
}
