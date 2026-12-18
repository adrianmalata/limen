// The summary of this project (`limen status`): first the project's root and the owner parts, what landed, what runs
// and what waits for the owner, rendered over the last 7 days by the function the footer takes (src/project/owner-view.ts,
// T-18 (3), T-15, D-244 (6)); then what runs, what waits for a decision,
// each open question to the owner with its parts (T-21 (2), T-05 (3), R-068), each active owner decision and the count
// of those no longer active (A-034, R-072), each open research question with its filed files and a filing that waits
// (R-202), every finished job whose unlanded work
// blocks a worker spawn, whatever its age (A-001), each branch of abandoned work
// (A-002), each job the seat sweep cannot end (R-032), a missing published copy (R-133), whether the seat's alerts, its
// sweep and its usage poll run (A-066, A-024, R-059), a Limen hook's refusal in a coordinator's process (T-32 (4)), and
// with `--all` every record and one row for each job (D-038). With `--ticket FNNN` the parts that list jobs, the head's
// In progress among them, hold only the jobs whose record's `ticket` is that ticket's, never by a label's text, so a
// record from before R-063, which names none, is left out; every other part stays as it is (T-20 (2), T-24, R-067,
// R-189 Decision (3)). Every line of the summary goes through one wrap at the registry's line width, so a part that
// comes later fits too (T-10, D-244 (10), R-189 Decision (1)). In a job's worktree it reports the project, whose
// primary checkout Git's shared folder names (R-189 Decision (4)). It is a read (T-04): a dead job is shown as dead and
// left to the sweep, which finalizes it.
import { spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import {
	arrayOf,
	at,
	boolean,
	nullOr,
	numberIn,
	object,
	optionalFields,
	parseJson,
	shownField,
	string,
	type Validator,
} from "../boundary.ts";
import { ignoredSettings } from "../config.ts";
import { coordinatorRefusals } from "../integrations/coordinator-refusals.ts";
import { herdrBinary } from "../integrations/herdr.ts";
import { type GroupRun, presentRun } from "../job/group-registry.ts";
import { DEAD_WRAPPER, isTerminal } from "../job/job.ts";
import { orderedJobs, renderJobDirectory, shownState } from "../job/listing.ts";
import {
	archivedJobs,
	escalatedStuck,
	type JobRecord,
	jobFolders,
	readRecord,
	unmigratedFolder,
} from "../job/record.ts";
import { ticketNumberOf } from "../job/rounds.ts";
import { abandonBranch, abandonBranches, unlandedSummary, unlandedWork } from "../job/unlanded.ts";
import type { ShownJob } from "../job/view.ts";
import { limitMilliseconds } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { decisionLines } from "../owner/decisions.ts";
import { questionLines } from "../owner/questions.ts";
import { platform } from "../platform/platform.ts";
import { SWEEP_SERVICE, SWEEP_TIMER, USAGE_SERVICE, USAGE_TIMER } from "../platform/systemd-units.ts";
import { queuedQuestions } from "../research/requests.ts";
import { bestEffortSync, type SyncSideFailureSink } from "../side.ts";
import { missingPath } from "../system-error.ts";
import { wrappedView } from "../word-cut.ts";
import {
	gitCommonDir,
	limenRoot,
	repoRoot,
	unlandedBranches,
	workspaceRepositories,
	workspaceRepository,
	workspaceRoot,
} from "./git.ts";
import { listLeftovers } from "./leftovers.ts";
import { packageRoot } from "./limen-package.ts";
import { FOREIGN_STEP, mainGuardState } from "./main-guard.ts";
import { ownerParts } from "./owner-view.ts";
import { copyLayout, missingCopyOrDamage } from "./published-copy.ts";
import { heldBranches } from "./replaying.ts";

/** The window of `limen status`: a job that ended longer ago counts under Older (T-10). */
const RECENT_MS = limitMilliseconds("status-days");

/** The trimmed text of the file at `path`, "" when it is gone; any other failure of the read ends the summary (T-01). */
const text = (path: string) =>
	readFile(path, "utf8").then(
		(value) => value.trim(),
		(error: unknown) => {
			if (missingPath(error)) {
				return "";
			}
			throw error;
		},
	);

/** An agent of Herdr's agent list as the summary reads it (T-27 (2)): each field absent, null or of its type. */
type Agent = {
	readonly pane_id?: string | null;
	readonly tab_id?: string | null;
	readonly cwd?: string | null;
	readonly agent_status?: string | null;
	readonly interactive_ready?: boolean | null;
	readonly name?: string | null;
};
/** A tab of Herdr's tab list as the summary reads it, each field absent, null or of its type. */
type Tab = {
	readonly tab_id?: string | null;
	readonly label?: string | null;
	readonly number?: number | null;
	readonly agent_status?: string | null;
};

/** The readers of an agent's fields; Herdr's agent list may hold more fields, which the summary does not read. */
const AGENT_FIELDS = {
	pane_id: nullOr(string),
	tab_id: nullOr(string),
	cwd: nullOr(string),
	agent_status: nullOr(string),
	interactive_ready: nullOr(boolean),
	name: nullOr(string),
};
/** The readers of a tab's fields, as `AGENT_FIELDS` reads an agent's. */
const TAB_FIELDS = {
	tab_id: nullOr(string),
	label: nullOr(string),
	number: nullOr(numberIn({})),
	agent_status: nullOr(string),
};

/**
 * The list `name` of Herdr's answer `value`, read by `item`: the one its `result` holds, else the one at its top, as
 * Herdr's versions give it; undefined when it holds neither.
 */
function herdrList<T>(name: string, item: Validator<T>): Validator<readonly T[] | undefined> {
	return (value, field) => {
		const answer = object()(value, field);
		const result = answer.get("result");
		const inResult = result === undefined || result === null ? undefined : object()(result, at(field, "result"));
		const [list, place] =
			inResult?.get(name) === undefined
				? [answer.get(name), at(field, name)]
				: [inResult.get(name), at(at(field, "result"), name)];
		return list === undefined ? undefined : arrayOf(item)(list, place);
	};
}

/** An agent of Herdr's agent list, its fields read by `AGENT_FIELDS`. */
const agentOf: Validator<Agent> = (value, field) => optionalFields(object()(value, field), field, AGENT_FIELDS);
/** A tab of Herdr's tab list, its fields read by `TAB_FIELDS`. */
const tabOf: Validator<Tab> = (value, field) => optionalFields(object()(value, field), field, TAB_FIELDS);

type Finished = {
	readonly id: string;
	readonly label: string;
	readonly state: string;
	readonly branch: string;
	readonly repo: string;
};

/** What the summary reads of one job: its record's fields and its Herdr tab; "" for what the job has none of. */
type JobFiles = {
	readonly state: string;
	readonly label: string;
	readonly branch: string;
	readonly repo: string;
	readonly tab: string;
	readonly worktree: string;
	readonly started: string;
	readonly ended: string;
	/** The line of a job the seat sweep cannot end once `escalatedStuck` escalates it (R-032); "" for any other job. */
	readonly stuck: string;
	/** The path of the ticket the record names (R-063); none for a job of no ticket. */
	readonly ticket: string | undefined;
	/** Whether `limen abandon` gave up on the job: its record holds the `abandoned` marker (A-002). */
	readonly abandoned: boolean;
	/** The group the record names, none for a job of no group. */
	readonly group: string | undefined;
};
/**
 * What `limen status` shows: with `all` every record, and the rows of the jobs; with `ticket`, a number such as F001,
 * only the jobs whose record names that ticket, in every part that lists jobs.
 */
export type StatusFilter = { readonly all: boolean; readonly ticket: string | undefined };

/** What one pass over the job directories found, before Git says which branches are unlanded. */
type Scan = {
	readonly root: string;
	readonly jobsRoot: string;
	readonly all: boolean;
	/** The ticket number whose jobs alone are listed, or none for every job (`StatusFilter`). */
	readonly ticket: string | undefined;
	/** The ids of the jobs the summary lists, in the order of the job folders, which `--all` gives a row each. */
	readonly shown: string[];
	readonly now: number;
	readonly running: string[];
	readonly runningBranches: Set<string>;
	readonly uncertain: string[];
	readonly stuck: string[];
	readonly workerTabs: Set<string>;
	readonly worktrees: Set<string>;
	readonly finished: Map<string, Finished>;
	readonly groups: Map<string, { readonly feature: string; readonly branches: Set<string> }>;
	older: number;
};

/**
 * The summary of the project at `cwd` (`statusRoot`), as text for people: what runs, what landed, what waits for a
 * decision, in the last 7 days, each line within the registry's line width (`wrappedView`). With `all` it reports
 * every record, and under the summary one row for each job of the project (D-038); with `ticket` its parts that list
 * jobs hold only that ticket's (`StatusFilter`). The owner parts at its head are the footer's, over the same window
 * with `all` too; `ticket` keeps only that ticket's jobs in their In progress, the one of them that lists jobs.
 */
export async function projectStatus(cwd: string, { all, ticket }: StatusFilter): Promise<string> {
	const root = statusRoot(cwd);
	const jobsRoot = `${root}/.limen/jobs`;
	const ids = await jobFolders(jobsRoot);
	const scan: Scan = {
		root,
		jobsRoot,
		all,
		ticket,
		shown: [],
		now: Date.now(),
		running: [],
		runningBranches: new Set(),
		uncertain: [],
		stuck: [],
		workerTabs: new Set(),
		worktrees: new Set(),
		finished: new Map(),
		groups: new Map(),
		older: 0,
	};
	for (const id of ids) {
		await scanJob(scan, id);
	}
	const ready = [...scan.groups].map(
		([id, group]) =>
			`  group ${group.feature}: ${group.branches.size} member branches; the coordinator decides (limen group status ${id})`,
	);
	const decide: string[] = [];
	sortUnlandedBranches(scan, ready, decide);
	const workspace = workspaceRoot(root) !== undefined;
	const coordinators = coordinatorLines(root, workspace, scan.workerTabs, scan.worktrees);
	const lines = [
		`Project ${root}`,
		...(await ownerParts(root, { since: scan.now - RECENT_MS, now: scan.now }, ticket)),
		`Running (${scan.running.length}):`,
		...(scan.running.length ? scan.running : ["  none"]),
		`Candidates to inspect (${ready.length}):`,
		...(ready.length ? ready : ["  none"]),
		`Failed or stopped with unlanded commits (${decide.length}):`,
		...(decide.length ? decide : ["  none"]),
		...(await questionLines(root)),
		...(await decisionLines(root)),
		...researchLines(root),
		...(await unlandedLines(root, ticket)),
		...(await abandonLines(root, workspace)),
		...heldLines(root),
		...mainGuardLines(root),
		...(scan.uncertain.length ? ["Unconfirmed jobs:", ...scan.uncertain] : []),
		...(scan.stuck.length ? [`Jobs the sweep cannot end (${scan.stuck.length}):`, ...scan.stuck] : []),
		...copyLines(root),
		...alertsLines(),
		...sweepLines(),
		...usagePollLines(),
		...(await refusalLines(root)),
		...leftoverLines(root),
		...environmentLines(),
		...(all ? [] : [`Older: ${scan.older} record${scan.older === 1 ? "" : "s"} (${allCommand(ticket)})`]),
		"Coordinator tabs:",
		...coordinators,
		...(all ? await jobRows(root, jobsRoot, scan.shown) : []),
	];
	return wrappedView(lines.join("\n"));
}

/**
 * The root of the project whose summary a command at `cwd` shows: in a linked worktree, such as a job's, the primary
 * checkout (`primaryCheckout`), so every part reads the project, never the worktree, and a job's LIMEN_CONTEXT_ROOT is
 * not read, so the owner there gets the root a job gets (R-189 Decision (4)); then the folder that holds `.limen/jobs`,
 * else the project around it (`limenRoot`).
 */
function statusRoot(cwd: string): string {
	const here = resolve(cwd);
	const at = primaryCheckout(here) ?? here;
	return existsSync(`${at}/.limen/jobs`) ? at : limenRoot(at);
}

/**
 * The primary checkout of the linked worktree at `folder`: the folder whose `.git` is the Git folder the worktree
 * shares (`gitCommonDir`). Undefined in the primary checkout itself, in a folder outside Git, and in a submodule,
 * whose shared folder is no checkout's `.git`.
 */
function primaryCheckout(folder: string): string | undefined {
	const common = gitCommonDir(folder);
	if (common === undefined || basename(common) !== ".git") {
		return undefined;
	}
	const primary = dirname(common);
	return realpathSync(repoRoot(folder)) === realpathSync(primary) ? undefined : primary;
}

/** The command that shows the older records too: `limen status --all`, with the ticket's filter when one is given. */
function allCommand(ticket: string | undefined): string {
	return ticket === undefined ? "limen status --all" : `limen status --all --ticket ${ticket}`;
}

/** Whether a job whose record names the ticket at `path`, none for no ticket, is listed for the number `ticket`. */
function listed(ticket: string | undefined, path: string | undefined): boolean {
	return ticket === undefined || (path !== undefined && ticketNumberOf(path) === ticket);
}

/**
 * Each open research question of the project at `root`, which holds a job slot (D-251 (10), R-202 Change 7): its
 * folder, the files the seat sweep filed on main, and the file whose filing waits with the reason of its last try,
 * which the next sweep tries again (B6 (i)). Empty when there is none; a damaged record throws BAD_DATA, as a start's
 * count of the slots does.
 */
function researchLines(root: string): string[] {
	const open = queuedQuestions(root);
	if (open.length === 0) {
		return [];
	}
	return [
		`Research questions (${open.length}):`,
		...open.map(({ folder, filed, pending }) => {
			const names = (filed ?? []).map(({ path }) => basename(path));
			const waits = pending === undefined ? "" : ` · ${pending.file} not filed: ${pending.reason}`;
			return `  ${folder} · filed ${names.length === 0 ? "nothing" : names.join(", ")}${waits}`;
		}),
	];
}

/**
 * Every finished job whose unlanded work nothing resolved, whatever its age and migrated ones too (A-001): what it
 * holds and the two commands that resolve it, since each makes a worker spawn refuse; with `ticket`, only the jobs
 * whose record names that ticket (`StatusFilter`). Empty when there is none.
 */
async function unlandedLines(root: string, ticket: string | undefined): Promise<string[]> {
	const held = (await unlandedWork(root)).filter((work) => listed(ticket, work.ticket));
	if (held.length === 0) {
		return [];
	}
	return [
		"Unlanded work (spawn refuses until each is continued or abandoned):",
		...held.flatMap((work) => [
			`  ${work.id} · ${work.state} · ${unlandedSummary(work)}${work.repo ? ` · repo ${work.repo}` : ""}`,
			`    limen continue ${work.id} "instruction"`,
			`    limen abandon ${work.id}`,
		]),
	];
}

/**
 * Each `limen/abandon/<id>` branch of the project with its commit (A-002): of its own repository and, in a workspace,
 * of each child repository `--repo` accepts, read from Git alone, since Limen never deletes such a branch and retire
 * moves the record that named its repository to the job archive (R-031, review round 1, F2); then the label of the
 * job `<id>` (`abandonedLabel`), as `limen/abandon/<id> · <commit> · <label>` (D-244 (11)). Empty when there is none.
 */
async function abandonLines(root: string, workspace: boolean): Promise<string[]> {
	const places: { readonly repository: string; readonly repo: string | undefined }[] = [
		...(existsSync(`${root}/.git`) ? [{ repository: root, repo: undefined }] : []),
		...(workspace ? workspaceRepositories(root).map((repo) => ({ repository: resolve(root, repo), repo })) : []),
	];
	const prefix = abandonBranch("");
	const lines: string[] = [];
	for (const { repository, repo } of places) {
		for (const [branch, commit] of abandonBranches(repository)) {
			const label = await abandonedLabel(root, branch.slice(prefix.length));
			lines.push([`  ${branch}`, commit, label, repo === undefined ? "" : `repo ${repo}`].filter(Boolean).join(" · "));
		}
	}
	return lines.length === 0 ? [] : ["Abandoned work (Limen keeps each branch until a person deletes it):", ...lines];
}

/**
 * The label of the job `id` of the project at `root`, from its record in its job folder or in the job archive, where
 * the daily retire moves it; "" when neither holds a record of it, as for an id that is no single folder name or a
 * folder an older Limen wrote, and for a record that names no label.
 */
async function abandonedLabel(root: string, id: string): Promise<string> {
	if (id === "" || basename(id) !== id || id.startsWith(".")) {
		return "";
	}
	const own = join(root, ".limen", "jobs", id);
	const folder = existsSync(own) ? own : (await archivedJobs(root)).find((job) => job.id === id)?.jobDir;
	if (folder === undefined || unmigratedFolder(folder)) {
		return "";
	}
	return (await readRecord(folder))?.label ?? "";
}

/**
 * Each `limen/held/<sha12>` branch of the project's own repository with its commit (T-22 (3)): what the seat sweep's
 * hold step moved off `main`, read from Git alone, kept until a person deletes it (A-002), with the command that puts
 * its covered commits back. Empty when there is none, and for a workspace without Git, which has no published `main`.
 */
function heldLines(root: string): string[] {
	if (!existsSync(`${root}/.git`)) {
		return [];
	}
	const lines = [...heldBranches(root)].map(([branch, commit]) => `  ${branch} · ${commit}`);
	return lines.length === 0
		? []
		: ["Held commits (limen replay <branch> puts back the covered ones; a person deletes the branch):", ...lines];
}

/**
 * The hook on `main` of a Git project when it is not this release's (src/project/main-guard.ts, R-156): a line that
 * names its place and what is there, then the step, `limen migrate`, which writes it, or for a hook of the project's
 * own the step of the install's refusal. Empty while it is installed, and for a workspace without Git, which gets none.
 */
function mainGuardLines(root: string): string[] {
	if (!existsSync(`${root}/.git`)) {
		return [];
	}
	const guard = mainGuardState(root);
	const below = relative(root, guard.path);
	const path = below.startsWith("..") ? guard.path : below;
	const migrate = "limen migrate";
	switch (guard.state) {
		case "installed":
			return [];
		case "missing":
			return [`Hook on main missing: ${path}`, `  next: ${migrate}`];
		case "stale":
			return [`Hook on main out of date: ${path} holds an older text`, `  next: ${migrate}`];
		case "foreign":
			return [
				guard.foreign === "tree"
					? `Hook on main refused: ${dirname(path)} is a hooks folder inside the working tree`
					: `Hook on main refused: ${path} is a hook of the project's own`,
				`  next: ${FOREIGN_STEP} ${migrate}`,
			];
	}
}

/** One row for each job, running jobs first and then the newest, as the job list has always shown them. */
async function jobRows(root: string, jobsRoot: string, ids: readonly string[]): Promise<string[]> {
	const order = await orderedJobs(ids, jobsRoot);
	const rows = await Promise.all(
		order.map(async ([id]) => (await renderJobDirectory(root, jobsRoot, id, "row")).compact),
	);
	return [`Jobs (${rows.length}):`, ...(rows.length ? rows : ["  none"])];
}

/**
 * The one line of a project whose published copy the prompt readers cannot read (D-181 (3)): every spawn,
 * continuation, coordinator start and prompt hook of the project refuses until it is fixed, so status names the code,
 * the link and what the refusal says of it, a missing link or one that names no folder, with the step that makes the
 * copy; for damaged data at the link, BAD_DATA and the link, so the rest still prints (R-133 Decision 11). Each form is
 * within T-10's 100 characters on the seat, whose link is 37 (Decision 12 F4); a command's refusal keeps its whole
 * message. Empty while the copy is there.
 */
function copyLines(root: string): string[] {
	const missing = missingCopyOrDamage(root);
	if (missing instanceof LimenError) {
		return [`BAD_DATA: ${copyLayout(realpathSync(root)).link} is no link to a published tree`];
	}
	if (missing === undefined) {
		return [];
	}
	const what = missing.target === undefined ? "is missing" : "names no folder";
	return [`NO_PUBLISHED_COPY: ${missing.link} ${what}; see deployment step 5.1`];
}

/**
 * What keeps the seat's alerts from sending (A-066): their timer is not active, or their last run failed; each with
 * what root runs next. The alerts are the owner's only escalation path, so status says when they do not run; empty
 * when the timer is active and the service has not failed.
 */
function alertsLines(): string[] {
	const problems = [
		...(platform.systemUnitState("limen-alerts.timer", "is-active") === "active"
			? []
			: [
					"  limen-alerts.timer is not active; as root, install the alerts:",
					`    node ${join(packageRoot(), "seat", "alerts.ts")} install --account <account>`,
				]),
		...(platform.systemUnitState("limen-alerts.service", "is-failed") === "failed"
			? ["  limen-alerts.service failed; as root, read why:", "    journalctl -u limen-alerts.service"]
			: []),
	];
	const count = problems.length / 2;
	return count === 0
		? []
		: [`Alerts not working (${count}); no alert reaches the phone until each is fixed:`, ...problems];
}

/**
 * What keeps the seat sweep from finalizing dead jobs (A-024, R-032): its timer is not active, or its last run failed;
 * each with what the agents' account runs next. These are the lines of `limen seat sweep --status` too. Empty when the
 * timer is active and the service has not failed.
 */
export function sweepLines(): string[] {
	const problems = userTimerProblems(SWEEP_TIMER, SWEEP_SERVICE);
	const count = problems.length / 2;
	return count === 0
		? []
		: [`Sweep not working (${count}); no dead job is finalized until each is fixed:`, ...problems];
}

/**
 * What keeps the usage poll from writing the seat's usage reading (A-016 (4), R-059), which the sweep's install starts
 * too: its timer is not active, or its last run failed, in `sweepLines`'s form, with a header of 99 characters, within
 * T-10's 100 (R-059 Decision 6). These are the lines of `limen seat sweep --status` too. Empty when the timer is active
 * and the service has not failed.
 */
export function usagePollLines(): string[] {
	const problems = userTimerProblems(USAGE_TIMER, USAGE_SERVICE);
	const count = problems.length / 2;
	return count === 0
		? []
		: [
				`Usage not read (${count}); a job stopped with no reset time waits for the hourly rule until each is fixed:`,
				...problems,
			];
}

/**
 * The problems of a user timer of the agents' account that the sweep's install writes, two lines each: `timer` is not
 * active, with the install, or `service` failed, with its journal.
 */
function userTimerProblems(timer: string, service: string): string[] {
	return [
		...(platform.userUnitState(timer, "is-active") === "active"
			? []
			: [`  ${timer} is not active; on the agents' account, install the sweep:`, "    limen seat sweep --install"]),
		...(platform.userUnitState(service, "is-failed") === "failed"
			? [`  ${service} failed; read why:`, `    journalctl --user -u ${service}`]
			: []),
	];
}

/**
 * The line of a job whose processes the seat sweep has failed to end `stuck-attempts` times in a row or more (R-032):
 * its id, the last reason, and since when; "" for any other job. The reason holds what systemd said, so it goes
 * through `shownField`, which keeps it on one line.
 */
function stuckLine(record: JobRecord | undefined): string {
	const stuck = record === undefined ? undefined : escalatedStuck(record);
	return stuck === undefined ? "" : `  ${record?.id}: ${shownField(stuck.detail)} (since ${stuck.since})`;
}

/**
 * One line for each refusal file of a coordinator's process that holds a Limen hook's refusal of a Pi value (T-32 (4),
 * R-102): the process, the time and what was refused, until the sweep removes the file of a process that is gone; Pi
 * showed the refusal only in that session's chat. A file that does not read is its own line with its BAD_DATA message,
 * and so is a `.limen/refusals` that is no folder or cannot be read.
 * The file's name and text come from outside Limen and reach the coordinator, so the detail goes through `shownField`,
 * which keeps each refusal on its line. Empty when no process holds one.
 */
async function refusalLines(root: string): Promise<string[]> {
	return (await coordinatorRefusals(root)).map(
		({ pid, at, detail }) => `Coordinator process ${pid}, ${at ?? "time unknown"}: ${shownField(detail)}`,
	);
}

/**
 * The leftover files of cut features, for the owner to check before the drop (A-042); empty when there are none. The
 * matches of a registry path with a `*` segment, one in every job folder, are one line: that path and their number
 * (R-132 Decision 10, F5); the header counts every file, which the drop removes one by one.
 */
function leftoverLines(root: string): string[] {
	const found = listLeftovers(root);
	if (!found.length) {
		return [];
	}
	const matches = Map.groupBy(found, (entry) => entry.of ?? entry.path);
	const lines = [...matches].map(([path, entries]) => {
		const [first] = entries;
		const feature = first?.feature ?? "";
		const count = entries.length === 1 ? "1 match" : `${entries.length} matches`;
		return first?.of === undefined ? `  ${path} (${feature})` : `  ${path} (${count}; ${feature})`;
	});
	return [`Leftover files (${found.length}); check them, then run limen init --drop-leftovers:`, ...lines];
}

/**
 * The `LIMEN_*` variables of this command's environment that Limen no longer reads, with what replaces each (R-015,
 * `plan.md` step 2.4); empty when there are none. Since the routes file, no variable gives a setting (R-152).
 */
function environmentLines(): string[] {
	const ignored = ignoredSettings();
	return ignored.length
		? [
				`Environment settings Limen no longer reads (${ignored.length}); remove them:`,
				...ignored.map((entry) => `  ${entry.name}: ${entry.replacement}`),
			]
		: [];
}

async function readJobFiles(dir: string): Promise<JobFiles> {
	const record = await readRecord(dir);
	return {
		state: shownState(record),
		label: record?.label ?? "",
		branch: record?.branch ?? "",
		repo: record?.repo ?? "",
		// The Herdr integration keeps its tab in its own folder of the job (src/integrations/herdr.ts).
		tab: await text(`${dir}/herdr/tab`),
		worktree: record?.worktree ?? "",
		started: record?.startedAt ?? "",
		ended: record?.finishedAt ?? "",
		stuck: stuckLine(record),
		ticket: record?.ticket,
		abandoned: record?.abandoned !== undefined,
		group: record?.group ?? undefined,
	};
}

/**
 * Sorts one job into running, older, unconfirmed, a group's branches, or a finished branch; a job of another ticket
 * than the filter's goes into none of them, though its tab, its worktree and the branch it runs on still count.
 */
async function scanJob(scan: Scan, id: string): Promise<void> {
	const dir = `${scan.jobsRoot}/${id}`;
	const job = await readJobFiles(dir);
	noteJobTabs(scan, job);
	if (job.state === "running" && job.branch) {
		scan.runningBranches.add(`${job.repo}:${job.branch}`);
	}
	if (!listed(scan.ticket, job.ticket)) {
		return;
	}
	scan.shown.push(id);
	if (job.stuck) {
		scan.stuck.push(job.stuck);
	}
	if (job.state === "running") {
		scan.running.push(await runningJobLine(scan, id, job));
		return;
	}
	const group = isTerminal(job.state) ? openGroupRun(dir, scan.root, job.group) : undefined;
	if (group?.closed) {
		return;
	}
	const finishedAt =
		Date.parse(job.ended) ||
		(await stat(dir).then(
			(value) => value.mtimeMs,
			(error: unknown) => {
				if (missingPath(error)) {
					return 0;
				}
				throw error;
			},
		));
	if (!scan.all && scan.now - finishedAt > RECENT_MS) {
		scan.older += 1;
		return;
	}
	if (!isTerminal(job.state)) {
		scan.uncertain.push(`  ${job.label || id} (${id}) · unknown state ${job.state || "missing"}`);
		return;
	}
	if (group) {
		if (job.branch) {
			const candidate = scan.groups.get(group.id) ?? { feature: group.feature, branches: new Set<string>() };
			candidate.branches.add(`${job.repo}:${job.branch}`);
			scan.groups.set(group.id, candidate);
		}
		return;
	}
	// An abandoned job's work is on its abandon branch, which Abandoned work lists with its label, so it is no candidate
	// however many commits its own branch, which abandon leaves, holds (D-244 (11)).
	if (job.branch && !job.abandoned) {
		scan.finished.set(`${job.repo}:${job.branch}`, {
			id,
			label: job.label || id,
			state: job.state,
			branch: job.branch,
			repo: job.repo,
		});
	}
}

/** Tabs and worktrees that belong to workers, so the coordinator list can leave them out. */
function noteJobTabs(scan: Scan, job: JobFiles): void {
	if (job.tab) {
		scan.workerTabs.add(job.tab);
	}
	if (job.worktree) {
		scan.worktrees.add(job.worktree);
	}
}

async function runningJobLine(scan: Scan, id: string, job: JobFiles): Promise<string> {
	const { record } = await renderJobDirectory(scan.root, scan.jobsRoot, id, "row");
	const started = Date.parse(job.started);
	const minutes = started ? `${Math.max(0, Math.floor((scan.now - started) / 60_000))}m` : "";
	return [
		`  ${record.job?.label ?? (job.label || id)} (${id})`,
		job.tab,
		minutes,
		runningAttention(record),
		record.lastTool ?? "",
		job.repo ? `repo ${job.repo}` : "",
	]
		.filter(Boolean)
		.join(" · ");
}

/** Activity, silence and advisory of a running job, or why its record is invalid. */
function runningAttention(record: ShownJob): string {
	if (record.invalid) {
		return `invalid: ${record.invalid}`;
	}
	const silentMs = record.silentMs ?? 0;
	const silent = silentMs >= limitMilliseconds("silence-seconds") ? `silent ${Math.floor(silentMs / 60_000)}m` : "";
	return [
		record.activity === "dead" ? DEAD_WRAPPER : (record.activity ?? "unknown activity"),
		silent,
		record.advisory ? `advisory: ${record.advisory}` : "",
	]
		.filter(Boolean)
		.join(" · ");
}

/**
 * The run of the group `group` that the finished job at `dir` belongs to, read by the one read of a run file
 * (`presentRun`, T-25 (1)), when it lists the job, belongs to this project and names its feature and whether it is
 * closed; undefined otherwise, so the job's branch shows as its own and no recoverable branch hides. A run that is gone
 * is that absence; one that does not read ends the summary with its typed error (T-01), as the unlanded work's read of
 * the same run does (src/job/unlanded.ts).
 */
function openGroupRun(dir: string, root: string, group: string | undefined): GroupRun | undefined {
	const run = group === undefined ? undefined : presentRun(root, group, "record");
	const listed = run?.members.some((member) => `${root}/.limen/jobs/${member.id}` === dir) === true;
	const named = typeof run?.feature === "string" && run.feature.trim() !== "" && typeof run.closed === "boolean";
	return listed && named && run?.root === root ? run : undefined;
}

/**
 * Asks Git which finished branches are unlanded: a done job is a candidate, a failed or stopped one is listed apart,
 * and a job in `needs-decision` shows under the open questions instead, since T-05 names that state (T-18, R-068).
 * Each repository's answer is a side channel of the summary (T-01): one that Git does not give, its repository gone
 * among them (REPO_MISSING), is a line of each of its jobs under Unconfirmed jobs, with why, and the rest prints.
 */
function sortUnlandedBranches(scan: Scan, ready: string[], decide: string[]): void {
	const byRepo = Map.groupBy(
		[...scan.finished].filter(([key]) => !scan.runningBranches.has(key)).map(([, job]) => job),
		(job) => job.repo,
	);
	for (const [repo, jobs] of byRepo) {
		const unknown: SyncSideFailureSink = {
			add: ({ error }) => {
				const reason = error instanceof Error ? error.message : String(error);
				scan.uncertain.push(...jobs.map((job) => `  ${job.label} (${job.id}) · Git unknown: ${reason}`));
			},
		};
		const unlanded = bestEffortSync(unknown, "Git", () =>
			unlandedBranches(
				repo ? workspaceRepository(scan.root, repo) : scan.root,
				jobs.map((job) => job.branch),
			),
		);
		if (unlanded === undefined) {
			continue;
		}
		for (const job of jobs.filter((each) => unlanded.has(each.branch) && each.state !== "needs-decision")) {
			const line = `  ${job.label} (${job.id}) · ${job.state === "done" ? "" : `${job.state} · `}${job.branch}${repo ? ` · repo ${repo}` : ""}`;
			(job.state === "done" ? ready : decide).push(line);
		}
	}
}

/**
 * The coordinator section of `limen status`: Herdr's agents that run in the project, worker tabs and worktrees left
 * out. The list is Herdr's alone, since a job's record names no tab that spawned it (R-132 Decision 7); a list that
 * does not read is one line that says why, never a guess (T-01).
 */
function coordinatorLines(
	root: string,
	workspace: boolean,
	workers: ReadonlySet<string>,
	worktrees: ReadonlySet<string>,
): string[] {
	const bin = herdrBinary();
	if (!bin) {
		return ["  unknown (Herdr unavailable)"];
	}
	const result = spawnSync(bin, ["agent", "list"], { encoding: "utf8", timeout: 5_000 });
	if (result.error || result.status !== 0) {
		const why = result.error ? "it did not run" : `it exited ${result.status ?? result.signal}`;
		return [`  unknown (Herdr's agent list failed: ${why})`];
	}
	const agents = parseJson("herdr agent list", result.stdout, herdrList("agents", agentOf));
	if (agents instanceof LimenError) {
		return agents.expected === "JSON"
			? ["  unknown (Herdr's agent list did not read as JSON)"]
			: [`  unknown (Herdr's agent list does not read: ${shownField(agents.message)})`];
	}
	if (agents === undefined) {
		return ["  unknown (Herdr's agent list holds no list of agents)"];
	}
	const project = realpathSync(root);
	const relevant = agents.flatMap((agent) => {
		const { cwd, tab_id: tab } = agent;
		if (!cwd || !tab || workers.has(tab) || worktrees.has(cwd)) {
			return [];
		}
		const real = realPathThere(cwd);
		const path = real === undefined ? undefined : relative(project, real);
		const here =
			path !== undefined &&
			(path === "" || (workspace && path !== ".." && !path.startsWith("../") && !path.startsWith(".limen")));
		return here ? [{ agent, cwd, tab, elsewhere: real !== project }] : [];
	});
	if (!relevant.length) {
		return ["  none found (not proof of an idle project)"];
	}
	const tabs = listTabs(bin, []);
	return relevant.map(({ agent, cwd, tab: tabId, elsewhere }) => {
		const tab = tabs?.find((candidate) => candidate.tab_id === tabId);
		const subject = tabs ? ((tab && tabLabel(tab)) ?? "unlabeled tab") : "tab label unknown";
		const handle = agent.name ? `handle ${agent.name}` : "no handle";
		const ready = agent.interactive_ready === false ? " (not interactive)" : "";
		const where = elsewhere ? ` · ${cwd}` : "";
		return `  ${subject} · ${handle} · ${agent.agent_status ?? "unknown"}${ready} · ${tabId}${agent.pane_id ? ` ${agent.pane_id}` : ""}${where}`;
	});
}

/**
 * The real path of `path`, or undefined when nothing is there any more, as for an agent whose folder was removed; any
 * other failure ends the summary (T-01).
 */
function realPathThere(path: string): string | undefined {
	try {
		return realpathSync(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** Herdr's default tab label is the tab number, which names nothing. */
function tabLabel(tab: Tab): string | undefined {
	const label = tab.label?.trim();
	return label && label !== String(tab.number) ? label : undefined;
}

/**
 * Herdr's tab list, read by a validator (T-27 (2)); undefined when the list does not run or does not read, so each
 * coordinator's line says its tab's label is unknown.
 */
function listTabs(bin: string, args: readonly string[]): readonly Tab[] | undefined {
	const result = spawnSync(bin, ["tab", "list", ...args], { encoding: "utf8", timeout: 2_000 });
	if (result.error || result.status !== 0) {
		return undefined;
	}
	const tabs = parseJson("herdr tab list", result.stdout, herdrList("tabs", tabOf));
	return tabs instanceof LimenError ? undefined : tabs;
}
