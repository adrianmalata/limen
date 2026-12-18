// The unlanded work of finished jobs (A-001, R-030), the one reading of it that prune, spawn, `limen status` and
// `limen abandon` share (T-25 (1)). A finished job has unlanded work when its worktree is there and `git status` lists
// anything in it (changes, deletions and untracked files, not ignored ones), or when its own branch holds commits that
// HEAD of its repository's primary checkout does not reach (`unlandedBranches`). The work belongs to the newest record
// that names it: an older record on the same worktree, a continued parent, carries nothing, and a member of an open
// group carries nothing while the group holds it. A review job's branch is its candidate's, so it carries only its
// worktree. The work is resolved once it lands, once a newer job takes the worktree (`limen continue`), or once the
// record holds the `abandoned` marker that `limen abandon` writes when its branch `limen/abandon/<id>` holds the whole
// worktree (R-030, Decision 2; R-031): a branch of that name without the marker resolves nothing. A ticket's spawn takes
// the newest such job of its ticket as its candidate (`newestWork`, R-181). Every read is a read:
// `git status` runs without optional locks, so it refreshes no index (T-04).
import { existsSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import type { StateView } from "../operation.ts";
import { branchesBelow, commitsOutsideHead, isAncestor, unlandedBranches, worktreeChanges } from "../project/git.ts";
import { presentRun } from "./group-registry.ts";
import { isTerminal } from "./job.ts";
import { type Abandoned, type JobRecord, type JobState, jobFolders, readRecord, startOrder } from "./record.ts";

/** The reads of the job records this module makes: a validate's view (src/operation.ts), or the records themselves. */
export type JobReader = Pick<StateView, "jobs" | "record">;
const RECORDS: JobReader = { jobs: jobFolders, record: readRecord };
/**
 * The read of what `git status` lists in the worktree a job's record names, undefined when no checkout is there:
 * `worktreeChanges` for every caller but the daily prune, whose reader takes one more case for no checkout
 * (src/runtime/pruning.ts, D-146 (6)).
 */
export type ChangesReader = (worktree: string, job: string) => readonly string[] | undefined;
/** The standing of a job whose record says nothing. */
const UNFINISHED = { kind: "unfinished", state: undefined } as const;

/** The folder of the branches `limen abandon` keeps the work of abandoned jobs on. */
const ABANDONED = "limen/abandon/";

/** The branch that holds the work `limen abandon` saved of the job `id`. */
export function abandonBranch(id: string): string {
	return `${ABANDONED}${id}`;
}

/**
 * Whether `saved`, the commit of a job's abandon branch, holds `tip`, the tip of the job's own branch in `repository`,
 * so that a marker with it hides no commit of the job (R-031, Decision 3): the one check of abandon and the migration
 * (review round 1, F3; round 2, G2). A job with no own branch left has no commit to hold.
 */
export function holdsTip(repository: string, saved: string, tip: string | undefined): boolean {
	return tip === undefined || isAncestor(repository, tip, saved);
}

/**
 * The branches of the repository at `repository` that hold the work `limen abandon` saved, each with its short commit:
 * Limen never deletes one, so they stay until a person does (A-002), also once retire moved the job's record.
 */
export function abandonBranches(repository: string): ReadonlyMap<string, string> {
	return branchesBelow(repository, ABANDONED);
}

/** What a finished job that holds its work leaves outside HEAD (A-001). */
export type Work = {
	readonly id: string;
	readonly jobDir: string;
	readonly state: JobState;
	/** The workspace repository the record names, or null for the project's own. */
	readonly repo: string | null;
	/** The primary checkout of the job's repository. */
	readonly repository: string;
	/** The job's worktree as its record names it, when a checkout is there. */
	readonly worktree: string | undefined;
	/** The paths `git status` lists in the worktree. */
	readonly changed: readonly string[];
	/**
	 * The job's own branch, when its record is the newest non-review record that names the branch in its repository, and
	 * how many commits the branch holds that HEAD does not reach (0 once it landed).
	 */
	readonly branch: string | undefined;
	readonly commits: number;
	/** The ticket its record holds (R-063), which a ticket's spawn takes from its number (R-181); none for no ticket. */
	readonly ticket: string | undefined;
};

/**
 * Where one job's work stands: a job that has not finished; a member of an open group, named as `<feature> (<id>)`;
 * a finished job whose worktree a newer record holds (`by`); or a finished job with what it holds, and the `abandoned`
 * marker of its record, when it holds one.
 */
export type Standing =
	| { readonly kind: "unfinished"; readonly state: JobState | undefined }
	| { readonly kind: "group"; readonly group: string }
	| { readonly kind: "taken"; readonly by: string }
	| { readonly kind: "finished"; readonly work: Work; readonly abandoned: Abandoned | undefined };

/** Whether `work` holds anything that is not on HEAD: a changed path or an unlanded commit. */
export function hasWork(work: Work): boolean {
	return work.changed.length > 0 || work.commits > 0;
}

/** What `work` holds, as spawn's refusal and `limen status` say it: its changed files and its unlanded commits. */
export function unlandedSummary(work: Work): string {
	const files = `${work.changed.length} changed file${work.changed.length === 1 ? "" : "s"}`;
	return `${files}, ${work.commits} unlanded commit${work.commits === 1 ? "" : "s"}`;
}

/**
 * A worker spawn on a branch, its `--branch` or its ticket's candidate's (R-181): its repository, the branch, and the
 * worktree it reuses, the one that has the branch checked out, when there is one.
 */
export type Takeover = { readonly repository: string; readonly branch: string; readonly reuses: string | undefined };

/**
 * Whether the spawn `takeover` takes over the work of `work`'s job (R-030), as a continuation does: the branch is the
 * job's own, and the spawn reuses the job's worktree or the job's worktree is gone. A job whose worktree is there
 * without that branch checked out keeps its work, so it still makes the spawn refuse.
 */
export function takesOver(work: Work, takeover: Takeover): boolean {
	const own = work.branch === takeover.branch && pathKey(work.repository) === pathKey(takeover.repository);
	const reused = work.worktree !== undefined && takeover.reuses !== undefined;
	return own && (work.worktree === undefined || (reused && pathKey(work.worktree) === pathKey(takeover.reuses ?? "")));
}

/**
 * The finished jobs of the project at `root` whose unlanded work no landing, continuation or abandon resolved, each
 * worktree read by `changes`.
 */
export async function unlandedWork(
	root: string,
	reader: JobReader = RECORDS,
	changes: ChangesReader = worktreeChanges,
): Promise<Work[]> {
	const project = await projectJobs(root, reader);
	const standings = await standingsOf(project, project.entries, changes);
	return standings.flatMap((standing) =>
		standing.kind === "finished" && !standing.abandoned && hasWork(standing.work) ? [standing.work] : [],
	);
}

/**
 * Where the work of every job of the project at `root` stands, by the job's id, in one pass over the records and the
 * branches: `limen ticket done` asks it of each job its tickets name.
 */
export async function jobStandings(root: string, reader: JobReader = RECORDS): Promise<ReadonlyMap<string, Standing>> {
	const project = await projectJobs(root, reader);
	const standings = await standingsOf(project, project.entries, worktreeChanges);
	return new Map(project.entries.map((entry, index) => [entry.id, standings[index] ?? UNFINISHED]));
}

/** Where the work of the job `id` of the project at `root` stands; a job with no record has not finished. */
export async function jobStanding(root: string, id: string, reader: JobReader = RECORDS): Promise<Standing> {
	const project = await projectJobs(root, reader);
	const entry = project.entries.find((candidate) => candidate.id === id);
	if (!entry) {
		return { kind: "unfinished", state: undefined };
	}
	const [standing] = await standingsOf(project, [entry], worktreeChanges);
	return standing ?? { kind: "unfinished", state: undefined };
}

/**
 * The work of the newest finished job of the project at `root` whose record `holds` takes and whose unlanded work no
 * landing, continuation or abandon resolved, the later start, then the later id; undefined when no such job holds any.
 * A ticket's spawn takes its candidate from it: the branch a reviewer reviews and a worker takes over (R-181).
 */
export async function newestWork(
	root: string,
	holds: (record: JobRecord) => boolean,
	reader: JobReader = RECORDS,
): Promise<Work | undefined> {
	const project = await projectJobs(root, reader);
	const entries = project.entries.filter((entry) => holds(entry.record));
	const standings = await standingsOf(project, entries, worktreeChanges);
	const held = entries.filter((_, index) => {
		const standing = standings[index];
		return standing?.kind === "finished" && !standing.abandoned && hasWork(standing.work);
	});
	const newest = held.sort((left, right) => order(right).localeCompare(order(left)))[0];
	const standing = newest === undefined ? undefined : standings[entries.indexOf(newest)];
	return standing?.kind === "finished" ? standing.work : undefined;
}

/**
 * The records of the project at `root` on the worktree `worktree`: the id of the newest one, which holds the
 * worktree's work (the later start, then the later id), undefined when no record names it; and the ids of those that
 * have not finished. `limen continue` holds both under the jobs lock (D-097 (5) (d)).
 */
export async function worktreeJobs(
	root: string,
	worktree: string,
	reader: JobReader = RECORDS,
): Promise<{ readonly newest: string | undefined; readonly live: readonly string[] }> {
	const project = await projectJobs(root, reader);
	const key = pathKey(worktree);
	const live = project.entries.filter((entry) => entry.worktree === key && !isTerminal(entry.record.state));
	return { newest: project.worktrees.get(key)?.id, live: live.map(({ id }) => id) };
}

/**
 * The id of the newest record of the project at `root` on each worktree, by the worktree's path, from the records
 * `reader` gives: the record that holds the worktree's work, and the only one the sweep resumes (D-097 (5) (c)).
 */
export async function newestOnWorktree(
	root: string,
	reader: JobReader = RECORDS,
): Promise<(worktree: string) => string | undefined> {
	const { worktrees } = await projectJobs(root, reader);
	return (worktree) => worktrees.get(pathKey(worktree))?.id;
}

/**
 * The newest record of the project at `root` whose own branch is `branch` in the workspace repository `repo` names, or
 * the project's own for none, with its job's id and folder: the later start, then the later id, a review's left out,
 * since its branch is its candidate's. It is the job a review of that branch reviews (R-064 Decision 1); undefined when
 * no record names the branch.
 */
export async function newestOnBranch(
	root: string,
	repo: string | undefined,
	branch: string,
	reader: JobReader = RECORDS,
): Promise<{ readonly id: string; readonly jobDir: string; readonly record: JobRecord } | undefined> {
	const { branches } = await projectJobs(root, reader);
	const entry = branches.get(`${repo ? resolve(root, repo) : root}\0${branch}`);
	return entry === undefined ? undefined : { id: entry.id, jobDir: entry.jobDir, record: entry.record };
}

/** A record of the project with the keys its work is held by: its worktree's path and its own branch. */
type Entry = {
	readonly id: string;
	readonly jobDir: string;
	readonly record: JobRecord;
	readonly repository: string;
	readonly worktree: string | undefined;
	readonly branch: string | undefined;
};
/** The records of the project at `root`, and for each worktree and each own branch the newest record that names it. */
type Project = {
	readonly root: string;
	readonly entries: readonly Entry[];
	readonly worktrees: ReadonlyMap<string, Entry>;
	readonly branches: ReadonlyMap<string, Entry>;
};

async function projectJobs(root: string, reader: JobReader): Promise<Project> {
	const jobsRoot = `${root}/.limen/jobs`;
	const entries: Entry[] = [];
	for (const id of await reader.jobs(jobsRoot)) {
		const jobDir = `${jobsRoot}/${id}`;
		const record = await reader.record(jobDir);
		if (!record) {
			continue;
		}
		const repository = record.repo ? resolve(root, record.repo) : root;
		// A review job's branch is its candidate's, which it never holds.
		const branch = record.branch && record.role !== "reviewer" ? record.branch : undefined;
		const worktree = record.worktree ? pathKey(record.worktree) : undefined;
		entries.push({ id, jobDir, record, repository, worktree, branch });
	}
	const worktrees = new Map<string, Entry>();
	const branches = new Map<string, Entry>();
	for (const entry of entries) {
		keepNewest(worktrees, entry.worktree, entry);
		keepNewest(branches, entry.branch && `${entry.repository}\0${entry.branch}`, entry);
	}
	return { root, entries, worktrees, branches };
}

/** Puts `entry` at `key` unless a newer record is there: the later start, then the later id. */
function keepNewest(held: Map<string, Entry>, key: string | undefined, entry: Entry): void {
	const other = key === undefined ? undefined : held.get(key);
	if (key === undefined || (other && order(other) > order(entry))) {
		return;
	}
	held.set(key, entry);
}
function order(entry: Entry): string {
	return startOrder(entry.record);
}

/** The standing of each of `entries`, each worktree read by `changes`, with the branch facts read once per repository. */
async function standingsOf(project: Project, entries: readonly Entry[], changes: ChangesReader): Promise<Standing[]> {
	const held: { readonly entry: Entry; readonly changed: readonly string[] | undefined }[] = [];
	const standings = new Map<Entry, Standing>();
	for (const entry of entries) {
		const standing = await heldStanding(project, entry);
		if (standing) {
			standings.set(entry, standing);
		} else {
			const { worktree } = entry.record;
			held.push({ entry, changed: worktree ? changes(worktree, entry.id) : undefined });
		}
	}
	const facts = branchFacts(
		project,
		held.map(({ entry }) => entry),
	);
	for (const { entry, changed } of held) {
		// No fact: the repository is gone, so no branch of the job is left there.
		const fact = facts.get(entry);
		const work: Work = {
			id: entry.id,
			jobDir: entry.jobDir,
			state: entry.record.state,
			repo: entry.record.repo,
			repository: entry.repository,
			worktree: changed === undefined ? undefined : (entry.record.worktree ?? undefined),
			changed: changed ?? [],
			branch: fact?.branch,
			commits: fact?.commits ?? 0,
			ticket: entry.record.ticket,
		};
		standings.set(entry, { kind: "finished", work, abandoned: entry.record.abandoned });
	}
	return entries.map((entry) => standings.get(entry) ?? UNFINISHED);
}

/** The standing of a job that holds no work of its own: not finished, in an open group, or taken by a newer record. */
async function heldStanding(project: Project, entry: Entry): Promise<Standing | undefined> {
	if (!isTerminal(entry.record.state)) {
		return { kind: "unfinished", state: entry.record.state };
	}
	const group = openGroup(project.root, entry);
	if (group) {
		return { kind: "group", group };
	}
	const holder = entry.worktree === undefined ? undefined : project.worktrees.get(entry.worktree);
	return holder && holder !== entry ? { kind: "taken", by: holder.id } : undefined;
}

/** What the branches say of one job: its own branch and its commits outside HEAD. */
type BranchFact = { readonly branch: string | undefined; readonly commits: number };
/**
 * For each of `entries`, its own branch, when it is the newest record on that branch, with the commits it holds outside
 * HEAD: per repository, at most four Git processes for the branches (`unlandedBranches`) and one `rev-list` for each
 * unlanded one. A repository that is gone holds no branch.
 */
function branchFacts(project: Project, entries: readonly Entry[]): Map<Entry, BranchFact> {
	const facts = new Map<Entry, BranchFact>();
	for (const [repository, jobs] of Map.groupBy(entries, (entry) => entry.repository)) {
		if (!existsSync(`${repository}/.git`)) {
			continue;
		}
		const own = (entry: Entry): string | undefined =>
			entry.branch && project.branches.get(`${repository}\0${entry.branch}`) === entry ? entry.branch : undefined;
		const branches = jobs.flatMap((entry) => own(entry) ?? []);
		const unlanded = branches.length > 0 ? unlandedBranches(repository, branches) : new Set<string>();
		for (const entry of jobs) {
			const branch = own(entry);
			facts.set(entry, {
				branch,
				commits: branch && unlanded.has(branch) ? commitsOutsideHead(repository, branch) : 0,
			});
		}
	}
	return facts;
}

/**
 * The open group the job of `entry` is a member of, in the project at `root`, as `<feature> (<id>)`; none when it is in
 * none. A group whose run file is gone, or whose roster lacks the job, holds nothing, so the job's work counts (z. 29),
 * each an explicit condition of the run's read (`presentRun`) and of its roster; a run file that does not read ends the
 * reading with its GROUP_RECORD, which names the file, as the daily prune's check of a group job does (T-01).
 */
function openGroup(root: string, entry: Entry): string | undefined {
	const id = entry.record.group;
	const run = id ? presentRun(root, id, "record") : undefined;
	const member = run?.members.some((one) => one.id === entry.id);
	return run !== undefined && member && run.closed === false ? `${run.feature} (${run.id})` : undefined;
}

/** The real path of `path`, by which two records name one worktree, or the path itself once nothing is there. */
function pathKey(path: string): string {
	return existsSync(path) ? realpathSync(path) : resolve(path);
}
