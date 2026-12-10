import { open, readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { GroupRun } from "../job/group-cabinet.ts";
import { isTerminal } from "../job/job.ts";
import { type JobRecord, jobFolders, progressPath, readProgress, readRecord, recordPath } from "../job/record.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { platform } from "../platform/platform.ts";
import { ownerState, startingJob } from "../runtime/liveness.ts";
import { ticketNumbersIn } from "../spec/ticket-number.ts";

export type LiveState =
	| "starting"
	| "working"
	| "waiting"
	| "quiet"
	| "dead"
	| "done"
	| "failed"
	| "stopped"
	| "needs-decision";
export type LiveJob = {
	readonly id: string;
	readonly label: string;
	/** The ticket numbers the label or id names, upper-cased as `TICKET_FORM` writes them: `F932`, a work item's `code`. A
	 * label can name two tickets. A group member also works on its group's feature, whatever its coordinator named it. */
	readonly work: readonly string[];
	readonly engine: string;
	readonly model: string;
	readonly state: LiveState;
	readonly doing: string;
	readonly detail: string;
	readonly lastEventAt: string;
	readonly startedAt: string;
	readonly finishedAt: string | null;
	readonly tools: number;
	readonly role: string;
	/** The job on the page this one works under: the job that spawned it, or a group worker's team coordinator. */
	readonly parent: string | null;
	readonly group: string | null;
	readonly team: string | null;
};
export type StateCount = Partial<Record<LiveState, number>>;
export type LiveTeam = { readonly name: string; readonly jobs: readonly string[]; readonly count: StateCount };
/** A `limen group` run with a member on the page: its lead, then each team's coordinator and workers. */
export type LiveGroup = {
	readonly id: string;
	readonly work: readonly string[];
	readonly feature: string;
	/** When the group's members must be finished, on the server clock. */
	readonly deadline: string;
	readonly teams: readonly LiveTeam[];
	readonly count: StateCount;
};
export type GroupRecord = Pick<GroupRun, "id" | "feature" | "deadline" | "teams" | "members">;
export type LiveSnapshot = {
	readonly at: string;
	readonly jobs: readonly LiveJob[];
	readonly groups: readonly LiveGroup[];
};
/** What one job folder says at one moment. `owner` is `none` until the job records its process. */
export type JobFiles = {
	readonly id: string;
	readonly state: string;
	readonly spawning: boolean;
	readonly owner: "alive" | "gone" | "none";
	readonly label: string;
	readonly engine: string;
	readonly model: string;
	readonly activity: string;
	/** The job waits in the seat's start queue; its engine has not started. */
	readonly queued?: boolean;
	readonly lastTool: string;
	readonly detail: string;
	readonly stopReason: string;
	readonly tools: number;
	readonly role: string;
	readonly spawnedBy: string;
	readonly group: string;
	readonly team: string;
	readonly startedAt: number;
	readonly lastEventAt: number;
	readonly finishedAt: number | undefined;
};

/** A live job with no event for this long is quiet, not working. */
const QUIET_MS = limitMilliseconds("quiet-minutes");
/** A job that runs a test or check command may stay silent this long before it is quiet. */
const CHECK_QUIET_MS = limitMilliseconds("check-quiet-minutes");
/** A finished job stays on the page this long. */
const FINISHED_SHOWN_MS = limitMilliseconds("finished-shown-minutes");
const RANK: Record<LiveState, number> = {
	starting: 0,
	working: 0,
	waiting: 0,
	dead: 1,
	quiet: 2,
	done: 3,
	failed: 3,
	stopped: 3,
	"needs-decision": 3,
};

/** The page's view of one job, or nothing when the job is long finished or its record is half written. */
export function jobActivity(files: JobFiles, now: number): LiveJob | undefined {
	const state = liveState(files, now);
	if (!state) {
		return undefined;
	}
	const terminal = isTerminal(state);
	const reason = files.stopReason.slice(0, limitValue("picture-reason-characters"));
	const doing = terminal ? (state === "done" ? "" : reason) : currentWords(files, state);
	return {
		id: files.id,
		label: files.label || files.id,
		work: namedWork(files.label, files.id),
		engine: files.engine,
		model: files.model,
		state,
		doing,
		detail: (state === "working" || state === "quiet") && files.activity === "tool" ? files.detail : "",
		lastEventAt: new Date(files.lastEventAt).toISOString(),
		startedAt: new Date(files.startedAt).toISOString(),
		finishedAt: terminal && files.finishedAt !== undefined ? new Date(files.finishedAt).toISOString() : null,
		tools: files.tools,
		role: files.role,
		parent: files.spawnedBy || null,
		group: files.group || null,
		team: files.team || null,
	};
}

function liveState(files: JobFiles, now: number): LiveState | undefined {
	if (isTerminal(files.state)) {
		const finished = files.finishedAt ?? files.lastEventAt;
		return now - finished > FINISHED_SHOWN_MS ? undefined : files.state;
	}
	if (files.state === "") {
		return files.spawning ? "starting" : undefined;
	}
	if (files.state !== "running") {
		return undefined;
	}
	if (files.owner === "none") {
		return "starting";
	}
	if (files.owner === "gone") {
		return "dead";
	}
	if (files.queued) {
		return "waiting";
	}
	const checks = files.activity === "tool" && toolWords(files.lastTool, files.detail) === "running tests and checks";
	if (now - files.lastEventAt > (checks ? CHECK_QUIET_MS : QUIET_MS)) {
		return "quiet";
	}
	return files.activity === "wait" ? "waiting" : "working";
}

/** The current action; for a quiet or dead job, the last one it recorded. The state itself says quiet or dead. */
function currentWords(files: JobFiles, state: LiveState): string {
	if (state === "starting") {
		return "starting";
	}
	if (files.queued && state === "waiting") {
		return "queued to start";
	}
	if (files.activity === "wait") {
		return "waiting";
	}
	return files.activity === "tool" ? toolWords(files.lastTool, files.detail) : "thinking";
}

const TOOL_WORDS: Record<string, string> = {
	edit: "editing files",
	write: "editing files",
	ast_edit: "editing files",
	apply_patch: "editing files",
	notebook: "editing files",
	read: "reading code",
	grep: "reading code",
	glob: "reading code",
	find: "reading code",
	ls: "reading code",
	lsp: "reading code",
	ast_grep: "reading code",
	task: "running helpers",
	agent: "running helpers",
	wait: "waiting for helpers",
	web_search: "reading the web",
	web_fetch: "reading the web",
	fetch: "reading the web",
	browser: "reading the web",
	eval: "running code",
	todo: "planning",
	finish: "finishing",
};
const SHELL_TOOLS: Record<string, true> = { bash: true, shell: true, exec: true };
/** A test runner or checker as a command word, so `browser-check` or `echo test` stays a plain command. */
const CHECKS =
	/(?:^|[\s;&|(])(?:(?:npm|pnpm|yarn|bun)(?:\s+run)?\s+(?:test|check|lint|typecheck)|node\s+--test|(?:npx\s+)?(?:tsc|biome|eslint|vitest|jest|mocha|pytest)|(?:cargo|go)\s+test)\b/;

/** Plain words for the tool a job runs now. */
export function toolWords(tool: string, detail: string): string {
	const name = tool.trim().toLowerCase();
	if (Object.hasOwn(SHELL_TOOLS, name)) {
		return CHECKS.test(detail.toLowerCase()) ? "running tests and checks" : "running a command";
	}
	const words = Object.hasOwn(TOOL_WORDS, name) ? TOOL_WORDS[name] : undefined;
	return words ?? (name ? `using ${name}` : "using a tool");
}

/** The ticket numbers that `label` and the job id `id` name, upper-cased, each once (src/spec/ticket-number.ts). */
export function namedWork(label: string, id: string): string[] {
	return [...new Set(ticketNumbersIn(`${label}\n${id}`))];
}

/** Reads every job folder below `jobsRoot`. Keeps what never changes between reads: owner checks, models, long-finished jobs. */
export function activityReader(jobsRoot: string): (now?: number) => Promise<LiveSnapshot> {
	const owners = new Map<string, boolean>();
	const models = new Map<string, string>();
	const settled = new Set<string>();
	return async (now = Date.now()) => {
		const ids = (await jobFolders(jobsRoot)).filter((id) => !settled.has(id));
		const read = await Promise.all(
			ids.map(async (id) => {
				const files = await readJobFiles(join(jobsRoot, id), id, owners, models);
				const job = files && jobActivity(files, now);
				if (files && !job && isTerminal(files.state)) {
					settled.add(id);
				}
				return job;
			}),
		);
		const jobs = read.filter((job): job is LiveJob => job !== undefined);
		const runs = await groupRuns(join(dirname(jobsRoot), "groups"), jobs);
		return { at: new Date(now).toISOString(), jobs: linkJobs(jobs, runs).sort(byPage), groups: groupTrees(jobs, runs) };
	};
}

/**
 * Each job's parent, kept only when it is on the page. An older group worker with no spawn link goes under its team's
 * coordinator. A group member also takes its group's feature, so a worker its coordinator labelled `team-1-worker-1`
 * still counts on that feature.
 */
function linkJobs(jobs: readonly LiveJob[], runs: readonly GroupRecord[]): LiveJob[] {
	const shown = new Set(jobs.map((job) => job.id));
	const coordinators = new Map<string, string>();
	const features = new Map<string, string[]>();
	for (const run of runs) {
		features.set(run.id, namedWork(basename(run.feature), ""));
		for (const member of run.members) {
			if (member.role === "coordinator" && shown.has(member.id)) {
				coordinators.set(`${run.id}/${member.team}`, member.id);
			}
		}
	}
	return jobs.map((job) => {
		const spawner = job.parent && job.parent !== job.id && shown.has(job.parent) ? job.parent : undefined;
		const team = job.role === "coordinator" ? undefined : coordinators.get(`${job.group}/${job.team}`);
		const work = [...new Set([...job.work, ...(features.get(job.group ?? "") ?? [])])];
		return { ...job, work, parent: spawner ?? team ?? null };
	});
}

/** One tree per group run with a member on the page, in roster order, with each team's and the group's states counted. */
function groupTrees(jobs: readonly LiveJob[], runs: readonly GroupRecord[]): LiveGroup[] {
	const byId = new Map(jobs.map((job) => [job.id, job]));
	return runs.flatMap((run) => {
		const teams = run.teams.map((name) => {
			const members = run.members.filter((member) => member.team === name && byId.has(member.id));
			members.sort((a, b) => Number(b.role === "coordinator") - Number(a.role === "coordinator"));
			const ids = members.map((member) => member.id);
			return { name, jobs: ids, count: countStates(ids.flatMap((id) => byId.get(id)?.state ?? [])) };
		});
		const shown = teams.flatMap((team) => team.jobs);
		if (!shown.length) {
			return [];
		}
		const feature = basename(run.feature);
		return [
			{
				id: run.id,
				work: namedWork(feature, ""),
				feature,
				deadline: new Date(run.deadline).toISOString(),
				teams,
				count: countStates(shown.flatMap((id) => byId.get(id)?.state ?? [])),
			},
		];
	});
}

function countStates(states: readonly LiveState[]): StateCount {
	const count: StateCount = {};
	for (const state of states) {
		count[state] = (count[state] ?? 0) + 1;
	}
	return count;
}

/** The run record of every group a shown job belongs to. A missing or unreadable record shows no tree. */
async function groupRuns(groupsRoot: string, jobs: readonly LiveJob[]): Promise<GroupRecord[]> {
	const ids = [...new Set(jobs.flatMap((job) => (job.group && /^[a-zA-Z0-9-]+$/.test(job.group) ? [job.group] : [])))];
	const runs = await Promise.all(
		ids.map((id) =>
			readFile(join(groupsRoot, id, "run.json"), "utf8").then(
				(text) => JSON.parse(text) as GroupRecord,
				() => undefined,
			),
		),
	);
	return runs.filter((run): run is GroupRecord => Array.isArray(run?.members) && Array.isArray(run.teams));
}

function byPage(a: LiveJob, b: LiveJob): number {
	const order = RANK[a.state] - RANK[b.state];
	const recent = Date.parse(b.finishedAt ?? b.lastEventAt) - Date.parse(a.finishedAt ?? a.lastEventAt);
	return order || recent || a.id.localeCompare(b.id);
}

/** What the job's record and progress say; undefined for a folder without a record. */
async function readJobFiles(
	dir: string,
	id: string,
	owners: Map<string, boolean>,
	models: Map<string, string>,
): Promise<JobFiles | undefined> {
	const record = await readRecord(dir);
	if (!record) {
		return undefined;
	}
	const progress = await readProgress(dir);
	const terminal = isTerminal(record.state);
	const lastTool = progress?.lastTool ?? "";
	const session = await sessionFile(dir);
	const [eventAt, stateAt] = await Promise.all([
		newestChange([progressPath(dir), join(dir, "log"), ...(session ? [session] : [])]),
		newestChange([recordPath(dir)]),
	]);
	const finishedAt = Date.parse(record.finishedAt ?? "");
	return {
		id,
		state: record.state === "starting" ? "" : record.state,
		spawning: startingJob(record),
		owner: record.state === "running" ? await ownerOf(record, id, owners) : "none",
		label: record.label ?? "",
		engine: record.route.engine ?? "",
		model: await sessionModel(id, session, models),
		activity: progress?.activity ?? "",
		queued: !terminal && record.queued !== null,
		lastTool,
		detail: terminal ? "" : await commandDetail(dir, lastTool),
		stopReason: record.stopReason ?? "",
		tools: progress?.toolCalls ?? 0,
		role: record.role ?? "",
		spawnedBy: record.spawnedBy ?? "",
		group: record.group ?? "",
		team: record.team ?? "",
		startedAt: Date.parse(record.startedAt ?? "") || eventAt || stateAt,
		lastEventAt: eventAt || stateAt,
		finishedAt: Number.isFinite(finishedAt) ? finishedAt : terminal ? stateAt : undefined,
	};
}

/**
 * The owner check costs a process query, so it runs once per identity; later reads only ask whether the pid lives. A
 * record without a pid has no owner yet; one whose identity is unknown is never alive (A-056).
 */
async function ownerOf(record: JobRecord, id: string, owners: Map<string, boolean>): Promise<JobFiles["owner"]> {
	const identity = record.identity;
	if (!identity?.pid) {
		return "none";
	}
	const key = `${id}:${identity.pid}:${identity.born}:${identity.bootId}`;
	let verified = owners.get(key);
	if (verified === undefined) {
		verified = (await ownerState(identity)) === "alive";
		owners.set(key, verified);
	}
	return verified && platform.processAlive(identity.pid) ? "alive" : "gone";
}

/** The command of the last tool, which the job log holds after the tool name. */
async function commandDetail(dir: string, lastTool: string): Promise<string> {
	if (!lastTool) {
		return "";
	}
	const lines = (await tail(join(dir, "log"), 4096)).split("\n");
	const line = lines.findLast((entry) => entry.startsWith(`${lastTool} `));
	return line ? line.slice(lastTool.length + 1).slice(0, limitValue("tool-detail-characters")) : "";
}

async function sessionFile(dir: string): Promise<string | undefined> {
	const names = await readdir(join(dir, "session")).catch(() => []);
	const newest = names
		.filter((name) => name.endsWith(".jsonl") && !name.startsWith("."))
		.sort()
		.at(-1);
	return newest ? join(dir, "session", newest) : undefined;
}

/**
 * Pi writes a `model_change` entry near the start of the session file once the first message lands, with the model
 * in `provider` and `modelId`.
 */
async function sessionModel(id: string, session: string | undefined, models: Map<string, string>): Promise<string> {
	const known = models.get(id);
	if (known !== undefined || !session) {
		return known ?? "";
	}
	const head = await headText(session, 65_536);
	for (const line of head.split("\n")) {
		if (!line.includes('"model_change"')) {
			continue;
		}
		try {
			const entry = JSON.parse(line) as { type?: unknown; provider?: unknown; modelId?: unknown };
			const pi = typeof entry.modelId === "string" && typeof entry.provider === "string";
			const model = pi ? `${entry.provider}/${entry.modelId}` : "";
			if (entry.type === "model_change" && model) {
				models.set(id, model);
				return model;
			}
		} catch {}
	}
	return "";
}

async function newestChange(paths: readonly string[]): Promise<number> {
	const times = await Promise.all(
		paths.map((path) =>
			stat(path).then(
				(info) => info.mtimeMs,
				() => 0,
			),
		),
	);
	return Math.max(0, ...times);
}

async function headText(path: string, bytes: number): Promise<string> {
	const handle = await open(path, "r").catch(() => undefined);
	if (!handle) {
		return "";
	}
	try {
		const buffer = Buffer.alloc(bytes);
		const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
		return buffer.subarray(0, bytesRead).toString("utf8");
	} finally {
		await handle.close();
	}
}

async function tail(path: string, bytes: number): Promise<string> {
	const handle = await open(path, "r").catch(() => undefined);
	if (!handle) {
		return "";
	}
	try {
		const { size } = await handle.stat();
		const length = Math.min(size, bytes);
		const buffer = Buffer.alloc(length);
		await handle.read(buffer, 0, length, size - length);
		return buffer.toString("utf8");
	} finally {
		await handle.close();
	}
}
