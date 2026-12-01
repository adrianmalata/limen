/**
 * The running-job check of root's seat tools (D-008 (1), §7 D3): no deployment of the release (seat/deploy.ts) and no
 * install of the engine (seat/engine-setup.ts) while a job of any registered project runs or starts, since either would
 * change, under a running job, the files that it loads as it runs (D-008 (1)). It reads the project registry
 * of every home of the password file and each registered project's job records, as root, and lists what it covered,
 * so root sees it on success and on every refusal (D-045, D-046); one module, so both tools follow one rule (T-25).
 */
import { join } from "node:path";
import { oldJobLive, oldLabel } from "../src/job/migration.ts";
import { jobFolderNames, readRecord, unmigratedFolder } from "../src/job/record.ts";
import { startingJob } from "../src/runtime/liveness.ts";
import { holdsProcesses } from "../src/runtime/reap.ts";
import { type ReadLine, readRegistry, registryPaths } from "./registries.ts";
import { counted, printable, reason, requiredText, SeatFailure } from "./tool-outcome.ts";

type RunningJob = { readonly root: string; readonly id: string; readonly label: string };
type Registry = { readonly path: string; readonly lines: readonly ReadLine[] };

/** What the check reads and how its refusals read. */
export type RunningJobCheck = {
	/** The password file whose home directories hold the project registries, `<home>/.limen/projects`. */
	readonly passwd: string;
	readonly now: number;
	/** The command that runs the tool again, which every `next` names. */
	readonly retry: string;
	/** Why the tool may not act under a running job, as the end of the refusal's first line. */
	readonly why: string;
	/** Gets the list of what the check covered as soon as it has read it. */
	readonly checked: string[];
};

/**
 * Refuses when no registry holds a project, and while a job of any registered project runs or starts, naming each;
 * `checked` gets the list of the registries and projects it read first, so a refusal prints it too.
 */
export async function refuseWhileJobsRun(check: RunningJobCheck): Promise<void> {
	const found = await registries(check.passwd, check.retry);
	const running = await runningByProject(found, check.now, check.retry);
	check.checked.push(...checkedList(found, running));
	refuseNoProject(found, check.retry);
	refuseRunningJobs([...running.values()].flat(), check);
}

/** The running jobs of each project root, each root once in the order of the registries. */
async function runningByProject(
	found: readonly Registry[],
	now: number,
	retry: string,
): Promise<ReadonlyMap<string, readonly RunningJob[]>> {
	const running = new Map<string, readonly RunningJob[]>();
	for (const { root } of found.flatMap(({ lines }) => lines.filter(({ kind }) => kind === "project"))) {
		if (!running.has(root)) {
			running.set(root, await runningJobs(root, now, retry));
		}
	}
	return running;
}

/**
 * One line per registry and one indented line per registry line. Each path is escaped with its newlines, as the
 * parts of a running-job line are, so a registry cannot forge a line of the list.
 */
function checkedList(found: readonly Registry[], running: ReadonlyMap<string, readonly RunningJob[]>): string[] {
	const state = ({ root, kind }: ReadLine) => {
		switch (kind) {
			case "project":
				return counted(running.get(root)?.length ?? 0, "running job");
			case "not a project":
				return "not a project (no .limen/)";
			case "skipped":
				return "skipped (not an absolute path)";
		}
	};
	return found.flatMap(({ path, lines }) => {
		const projects = lines.filter(({ kind }) => kind === "project").length;
		return [
			`checked registry ${printable(path, "escape")}: ${counted(projects, "project")}`,
			...lines.map((line) => `  ${printable(line.root, "escape")}: ${state(line)}`),
		];
	});
}

/** Refuses when no registry holds a project: the running-job check would then have covered nothing (§7 D3, D-046). */
function refuseNoProject(found: readonly Registry[], retry: string): void {
	if (found.some(({ lines }) => lines.some(({ kind }) => kind === "project"))) {
		return;
	}
	const paths = found.map(({ path }) => printable(path, "escape")).join(", ");
	throw new SeatFailure(
		4,
		`no registered project: no root in ${paths} holds .limen/, so the running jobs cannot be checked`,
		`check that the agents' account's ~/.limen/projects lists its project roots and that each holds .limen/, then run ${retry}`,
	);
}

/** Refuses while a job of any registered project runs, for the reason `why` of the check. */
function refuseRunningJobs(running: readonly RunningJob[], { why, retry }: RunningJobCheck): void {
	if (running.length === 0) {
		return;
	}
	// A newline in a folder name or a label would forge a line of the refusal, so each part stays on its job's line.
	const lines = running.map(({ root, id, label }) =>
		[root, id, label]
			.filter(Boolean)
			.map((part) => printable(part, "escape"))
			.join("  "),
	);
	const count = running.length === 1 ? "1 job runs" : `${running.length} jobs run`;
	throw new SeatFailure(
		1,
		[`refused: ${count}, and ${why}:`, ...lines].join("\n"),
		`wait until ${running.length === 1 ? "it ends" : "they end"}, then run the same command again: ${retry}`,
	);
}

/**
 * The registries of every home directory in the password file, each line with its kind (seat/registries.ts). Root
 * reads every file, so a registry or a registered root it cannot read refuses.
 */
async function registries(passwd: string, retry: string): Promise<readonly Registry[]> {
	const found: Registry[] = [];
	for (const path of registryPaths(await requiredText(passwd, retry))) {
		const read = await readRegistry(path);
		if (read.kind === "closed" || read.kind === "unreadable") {
			throw unreadable(path, read.error, retry);
		}
		if (read.kind === "read") {
			const lines = read.lines.map((line) => {
				if (line.kind === "unreadable") {
					throw unreadable(line.path, line.error, retry);
				}
				return line;
			});
			found.push({ path, lines });
		}
	}
	if (found.length === 0) {
		throw new SeatFailure(
			4,
			`no project registry under any home directory of ${passwd}; the running jobs cannot be checked`,
			`check that the agents' account has its home in ${passwd} and a ~/.limen/projects there, then run ${retry}`,
		);
	}
	return found;
}

/**
 * The jobs of one project that run or start, by their records (src/job/record.ts), a running job whose wrapper died
 * while its scope still holds a process included (R-032 (c)). The job folders come from the record module's listing,
 * as for every other reader (T-25 (1)): a hidden folder is no job, and a project without `.limen/jobs/` has none. A
 * folder an older Limen wrote is read as that Limen read it (src/job/migration.ts), since the migration runs after the
 * deployment (D-057 (1)).
 */
async function runningJobs(root: string, now: number, retry: string): Promise<readonly RunningJob[]> {
	const jobs = join(root, ".limen", "jobs");
	// `limen init` creates `.limen/jobs/`, but a `.limen/` made otherwise may lack it, and then it holds no job. Any other
	// failure, such as a file in its place, stops the tool, since the check could not see the jobs (z. 10).
	const ids = await jobFolderNames(jobs).catch((error: unknown) => {
		throw unreadable(jobs, error, retry);
	});
	const running: RunningJob[] = [];
	for (const id of ids) {
		const dir = join(jobs, id);
		// A folder without a record is an older one, or one whose spawner an older Limen still sets up.
		const record = unmigratedFolder(dir) ? undefined : await readRecord(dir);
		if (record === undefined) {
			if (await oldJobLive(dir, now)) {
				running.push({ root, id, label: await oldLabel(dir) });
			}
			continue;
		}
		if ((await holdsProcesses(record, now)) || startingJob(record)) {
			running.push({ root, id, label: record.label ?? "" });
		}
	}
	return running;
}

/** The failure of a file or folder that root cannot read: exit 4, naming it and why. */
export function unreadable(path: string, error: unknown, retry: string): SeatFailure {
	return new SeatFailure(
		4,
		`cannot read ${path}: ${reason(error)}`,
		`make ${path} readable for root, then run ${retry}`,
	);
}
