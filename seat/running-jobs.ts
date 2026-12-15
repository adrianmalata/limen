/**
 * The running-job check of root's seat tools (D-008 (1), §7 D3): no deployment of the release (seat/deploy.ts) and no
 * install of the engine (seat/engine-setup.ts) while a job of any registered project runs or starts, or while the
 * research runner runs (R-210, B16, B17), since either would change, under a running job or run, the files that it
 * loads as it runs (D-008 (1)). It reads the project registry of every home of the password file and each registered
 * project's job records, as root, and lists what it covered, so root sees it on success and on every refusal (D-045,
 * D-046), and asks systemd whether the runner's unit runs; one module, so both tools follow one rule (T-25).
 */
import { join } from "node:path";
import { liveJobs } from "../src/job/migration.ts";
import { environmentError, LimenError, refused } from "../src/outcome.ts";
import { type Runner, why as said } from "./program.ts";
import { type ReadLine, readRegistry, registryPaths } from "./registries.ts";
import { counted, printable, requiredText, unreadablePath } from "./tool-outcome.ts";
import { RESEARCH_RUN_SERVICE } from "./units.ts";

/**
 * The exits of `systemctl is-active` for a unit that is not active: 3, and 4, which systemd 259 gives for a unit it
 * does not hold (E-18); the printed state decides, as `scopeState` reads it (src/platform/linux.ts).
 */
const NOT_ACTIVE: ReadonlySet<number> = new Set([3, 4]);
/**
 * The states `systemctl is-active` prints for a unit with no process left. The runner is a oneshot with no
 * `RemainAfterExit=`, so while it runs it is `activating`, never `active`, and `is-active` exits 3 for it
 * (R-210 Decision 9).
 */
const ENDED_STATES: ReadonlySet<string> = new Set(["inactive", "failed"]);

type RunningJob = { readonly root: string; readonly id: string; readonly label: string };
type Registry = { readonly path: string; readonly lines: readonly ReadLine[] };

/** What the check reads and how its refusals read. */
export type RunningJobCheck = {
	/** The password file whose home directories hold the project registries, `<home>/.limen/projects`. */
	readonly passwd: string;
	readonly now: number;
	/** The command that runs the tool again, which the step of every refusal names. */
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

/**
 * Refuses with RESEARCH_RUNNING (exit 1) while the research runner runs (R-210, B16, B17), `why` the end of the
 * refusal's reason and `retry` the command its step names: `systemctl is-active` of its unit, run by `run`, exits 0,
 * or exits 3 or 4 with a state but `inactive` or `failed`, such as `activating` while its oneshot runs; 3 or 4 with
 * `inactive` or `failed` go on; any other exit, or a call that does not run, is the environment's, CHECK_FAILED
 * (exit 4), since the check cannot be made.
 */
export function refuseWhileResearchRuns(run: Runner, retry: string, why: string): void {
	const asked = run(["systemctl", "is-active", RESEARCH_RUN_SERVICE]);
	const state = asked.stdout.trim().split("\n", 1)[0] ?? "";
	const status = asked.error === undefined ? asked.status : null;
	if (status !== null && NOT_ACTIVE.has(status) && ENDED_STATES.has(state)) {
		return;
	}
	if (status === 0 || (status !== null && NOT_ACTIVE.has(status))) {
		throw refused(
			"RESEARCH_RUNNING",
			`refused: ${RESEARCH_RUN_SERVICE} is ${printable(state || "active", "escape")}, so a research run runs, and ${why}; wait until systemctl is-active ${RESEARCH_RUN_SERVICE} prints inactive, then run the same command again: ${retry}`,
		);
	}
	throw environmentError(
		"CHECK_FAILED",
		`systemctl is-active ${RESEARCH_RUN_SERVICE} failed: ${said(asked)}, so it is not known whether a research run runs; fix it, then run ${retry}`,
	);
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

/**
 * Refuses with NO_REGISTERED_PROJECT (exit 4) when no registry holds a project: the running-job check would then have
 * covered nothing (§7 D3, D-046).
 */
function refuseNoProject(found: readonly Registry[], retry: string): void {
	if (found.some(({ lines }) => lines.some(({ kind }) => kind === "project"))) {
		return;
	}
	const paths = found.map(({ path }) => printable(path, "escape")).join(", ");
	throw environmentError(
		"NO_REGISTERED_PROJECT",
		`no registered project: no root in ${paths} holds .limen/, so the running jobs cannot be checked; check that the agents' account's ~/.limen/projects lists its project roots and that each holds .limen/, then run ${retry}`,
	);
}

/**
 * Refuses with JOBS_RUNNING (exit 1) while a job of any registered project runs, for the reason `why` of the check;
 * the step ends the list's last line (D-269 (4) (a)).
 */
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
	const list = [`refused: ${count}, and ${why}:`, ...lines].join("\n");
	const step = `wait until ${running.length === 1 ? "it ends" : "they end"}, then run the same command again: ${retry}`;
	throw refused("JOBS_RUNNING", `${list}; ${step}`);
}

/**
 * The registries of every home directory in the password file, each line with its kind (seat/registries.ts). Root
 * reads every file, so a registry or a registered root it cannot read ends with PATH_UNREADABLE, and a password file
 * whose homes hold no registry with NO_PROJECT_REGISTRY (exit 4 each).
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
		throw environmentError(
			"NO_PROJECT_REGISTRY",
			`no project registry under any home directory of ${passwd}; the running jobs cannot be checked; check that the agents' account has its home in ${passwd} and a ~/.limen/projects there, then run ${retry}`,
		);
	}
	return found;
}

/**
 * The jobs of one project that run or start, by the one predicate the seat sweep's hold step takes too
 * (src/job/migration.ts, R-134 Decision 8). `limen init` creates `.limen/jobs/`, but a `.limen/` made otherwise may
 * lack it, and then it holds no job. A folder list that fails, such as a file in its place, stops the tool, since the
 * check could not see the jobs (z. 10); a record that does not read keeps its own typed failure.
 */
async function runningJobs(root: string, now: number, retry: string): Promise<readonly RunningJob[]> {
	const jobs = join(root, ".limen", "jobs");
	const live = await liveJobs(root, now).catch((error: unknown) => {
		throw error instanceof LimenError ? error : unreadable(jobs, error, retry);
	});
	return live.map(({ id, label }) => ({ root, id, label }));
}

/** The failure of a file or folder that root cannot read: PATH_UNREADABLE (exit 4), naming it, why and root's step. */
export function unreadable(path: string, error: unknown, retry: string): LimenError {
	return unreadablePath(path, error, `make ${path} readable for root, then run ${retry}`);
}
