// One job's record (src/job/record.ts) with its progress and its content files, as the row of `limen status --all` and
// the detail of `limen show`, and the order of a project's jobs. The views write nothing; the detail of a done job also
// reads the records and Git for the condition of its branch's land, which its wake states by code alone (A-012).
import type { Stats } from "node:fs";
import { type FileHandle, open, stat } from "node:fs/promises";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { oneLine, questionBlock, questionState } from "../owner/questions.ts";
import { commitDiffstat, liveDiffstat, workspaceRepository } from "../project/git.ts";
import { costOfEntries, costText, readPriceList, unpricedText } from "../project/model-prices.ts";
import { type OwnerState, ownerState, startingJob } from "../runtime/liveness.ts";
import { criterionLine } from "../spec/acceptance.ts";
import { missingPath } from "../system-error.ts";
import { resultEnd, tailLines } from "./criteria-output.ts";
import {
	deriveActivity,
	formatDuration,
	isTerminal,
	type Job,
	type JobActivity,
	parseJob,
	producedNothing,
	renderJob,
} from "./job.ts";
import { branchLandSync } from "./land-conditions.ts";
import {
	isRateLimit,
	type JobRecord,
	type Progress,
	progressOrDamage,
	type Queued,
	recordOrDamage,
	recordPath,
	textFile,
	timeWaited,
	waitOf,
} from "./record.ts";
import { modelLine, readOwnEntries, tokenLine, usageOf } from "./usage.ts";
import type { ShownJob } from "./view.ts";
import { criteriaLineWithReason, verdictLine } from "./wake-text.ts";

/** The jobs as id, shown state and start time: running jobs first, then the newest. */
type Ordered = ReadonlyArray<readonly [string, string, string]>;

export async function orderedJobs(ids: readonly string[], jobsRoot: string): Promise<Ordered> {
	// A job its live spawner is still setting up lists as running, with the activity `starting`.
	const order = await Promise.all(
		ids.map(async (id) => {
			const record = shownRecord(await recordOrDamage(`${jobsRoot}/${id}`));
			return [id, shownState(record), record?.startedAt || id] as const;
		}),
	);
	return order.sort((a, b) => Number(b[1] === "running") - Number(a[1] === "running") || b[2].localeCompare(a[2]));
}
/** The content files beside the record. Detail-only files stay empty in the row and human views. */
type JobEvidence = {
	readonly result: string;
	readonly cleanup: string;
	/**
	 * Detail only: the served model (and the requested one when they differ), the session token totals with their
	 * cost, and why the cost is unknown when an entry has no price (R-129).
	 */
	readonly model: string;
	readonly tokens: string;
	readonly unpriced: string;
};
/** A job's record with its progress, task and log present, read for one view. */
type LoadedJob = {
	readonly root: string;
	readonly jobDir: string;
	readonly id: string;
	readonly detailed: boolean;
	readonly record: JobRecord;
	readonly progress: Progress | undefined;
	readonly evidence: JobEvidence;
	readonly taskStat: Stats;
	readonly logStat: Stats;
	readonly log: { readonly tail: string; readonly detail: string };
};
/** What the parsed job and its live owner say, shared by the compact text and the shown job. */
type JobFacts = {
	readonly job: Job;
	readonly startedAt: Date;
	readonly observedAt: number;
	readonly activity: JobActivity | undefined;
	readonly queue: string | undefined;
	readonly recordedTools: number | undefined;
	readonly empty: boolean;
	readonly diffstat: string;
	/** Detail only: the land of the job's branch (`landText`), read once for both views. */
	readonly land: string;
};
export async function renderJobDirectory(
	root: string,
	jobsRoot: string,
	id: string,
	view: "row" | "human" | "detail",
): Promise<{ compact: string; record: ShownJob }> {
	const jobDir = `${jobsRoot}/${id}`;
	const detailed = view === "detail";
	// A record or a progress file the read refused (BAD_DATA) shows as invalid; any other failure goes on.
	const record = await recordOrDamage(jobDir);
	if (record instanceof LimenError) {
		return invalidRow(id, invalidMessage(record));
	}
	const progress = await progressOrDamage(jobDir);
	if (progress instanceof LimenError) {
		return invalidRow(id, invalidMessage(progress));
	}
	const state = shownState(record);
	if (!(record && state)) {
		const why = record ? "never started" : "no record";
		return { compact: `ORPHAN ${id} · ${why}`, record: { id, invalid: `orphan · ${why}` } };
	}
	const [taskStat, logStat] = await Promise.all([optionalStat(`${jobDir}/task.md`), optionalStat(`${jobDir}/log`)]);
	if (!taskStat || !logStat) {
		return { compact: `INVALID ${id} · missing task.md or log`, record: { id, invalid: "missing task.md or log" } };
	}
	const evidence = await readJobEvidence(jobDir, record, detailed);
	const log = view !== "row" ? await readLog(`${jobDir}/log`) : { tail: "", detail: "" };
	// A record with no branch takes no job's view (`parseJob`), so it shows as invalid; any other failure of the view
	// goes on (T-01).
	if (!record.branch) {
		const message = `${recordPath(jobDir)} names no branch`;
		return {
			compact: `INVALID ${id} · ${message}${log.tail ? `\n  log:\n${log.tail}` : ""}`,
			record: { id, invalid: message, ...(log.tail ? { logTail: log.tail } : {}) },
		};
	}
	const loaded = { root, jobDir, id, detailed, record, progress, evidence, taskStat, logStat, log };
	return await renderReadableJob(loaded, state);
}
/** The row and the shown job of the job `id` whose files do not read, as `message` says. */
function invalidRow(id: string, message: string): { compact: string; record: ShownJob } {
	return { compact: `INVALID ${id} · ${message}`, record: { id, invalid: message } };
}
/**
 * The record a view orders of `read`, as `recordOrDamage` gives it: a record the read refused (BAD_DATA) orders as
 * none, as the list shows it invalid; any other error, NOT_MIGRATED among them, goes on.
 */
function shownRecord(read: JobRecord | undefined | LimenError): JobRecord | undefined {
	if (read instanceof LimenError) {
		invalidMessage(read);
		return undefined;
	}
	return read;
}
/** The message of the BAD_DATA `error`, which a view shows as invalid; any other error goes on. */
function invalidMessage(error: LimenError): string {
	if (error.code === "BAD_DATA") {
		return error.message;
	}
	throw error;
}
async function readJobEvidence(jobDir: string, record: JobRecord, detailed: boolean): Promise<JobEvidence> {
	const result = detailed ? await text(`${jobDir}/result`) : "";
	const cleanup = detailed ? await text(`${jobDir}/cleanup`) : "";
	const entries = detailed ? readOwnEntries(jobDir, record.startedAt).entries : [];
	const usage = usageOf(entries);
	const model = detailed ? modelLine(record.route.model ?? "", usage) : "";
	const cost = usage ? costOfEntries(entries, readPriceList()) : undefined;
	const tokens = usage && cost ? `${tokenLine(usage)} · cost ${costText(cost)}` : "";
	const unpriced = cost ? unpricedText(cost).join(" · ") : "";
	return { result, cleanup, model, tokens, unpriced };
}
/** Parses the job and asks whether its owner is alive. Throws on a record that does not parse. */
async function renderReadableJob(loaded: LoadedJob, state: string): Promise<{ compact: string; record: ShownJob }> {
	const { id, detailed, record, progress, logStat, log } = loaded;
	const startedAt = record.startedAt ? new Date(record.startedAt) : loaded.taskStat.mtime;
	const pid = record.identity?.pid;
	const job = parseJob({
		id,
		state,
		label: displayed(record.label || id, detailed),
		branch: displayed(record.branch ?? "", detailed),
		...(pid ? { pid: String(pid) } : {}),
		startedAt,
		lastOutputAt: logStat.mtime,
		detail: detailed ? log.detail : "",
	});
	const running = job.phase === "running";
	const observedAt = running ? Date.now() : Date.parse(record.finishedAt ?? "") || Date.now();
	const owner = running ? await ownerState(record.identity) : undefined;
	const queue = running && record.queued ? queuedText(record.queued) : undefined;
	// A migrated folder's progress may lack a part (null), which shows as a part never recorded.
	const activity = owner ? runningActivity(record, owner, progress?.activity ?? undefined) : undefined;
	const recordedTools = progress?.toolCalls ?? undefined;
	const commits = record.commits ? record.commits.join("\n") : undefined;
	const empty = !running && producedNothing(recordedTools, commits);
	const diffstat = detailed ? jobDiffstat(loaded.root, record) : "";
	const lastTool = progress?.lastTool;
	const rendered = renderJob(job, {
		elapsedMs: observedAt - startedAt.getTime(),
		silentMs: observedAt - logStat.mtimeMs,
		...(recordedTools !== undefined ? { toolCalls: recordedTools } : {}),
		...(empty ? { producedNothing: true } : {}),
		...(lastTool ? { lastTool: displayed(lastTool, detailed) } : {}),
		...(running && activity ? { activity, processAlive: owner === "alive" } : {}),
		...(activity === "queued" && queue ? { queue } : {}),
		diffstat,
		logTail: log.tail,
	});
	const land = detailed ? landText(loaded.root, id, record) : "";
	const facts: JobFacts = { job, startedAt, observedAt, activity, queue, recordedTools, empty, diffstat, land };
	return { compact: [rendered, ...jobBlocks(loaded, facts)].join("\n"), record: shownJob(loaded, facts) };
}
/**
 * The land of the branch of the done job `id`, whose record is `record`, in the project at `root`, when the job is the
 * branch's newest writing job, whose land it is (`branchLandSync`, A-012): `Land: conditions met`, or `Land: blocked:`
 * with the whole message of what blocks it and its `next`. The message may quote a run's output, which reaches the
 * coordinator here as its own command's output, so a wake names this command instead (A-008, z. 15). "" for any other
 * job, a review among them, whose wake names its writing job.
 */
function landText(root: string, id: string, record: JobRecord): string {
	const land = branchLandSync(root, record);
	if (land === undefined || land.writer !== id) {
		return "";
	}
	const { blocked } = land;
	if (blocked === undefined) {
		return "Land: conditions met";
	}
	return [`Land: blocked: ${blocked.message}`, ...(blocked.next === null ? [] : [`Next: ${blocked.next}`])].join("\n");
}
/**
 * The diffstat of the job in its repository, the project's own or the workspace repository it names. A landed job
 * shows the change it landed, from its marker's `from` to its `sha`, since the land's `cleaned` step and the daily
 * prune delete its branch, and a merged branch's live diff is empty anyway (A-117); a marker with no `from`, or one
 * whose diff git cannot give, shows one line with the landed commit instead of git's words (z. 12). Any other job
 * shows the live diffstat of its branch.
 */
function jobDiffstat(root: string, record: JobRecord): string {
	const repository = () => (record.repo ? workspaceRepository(root, record.repo) : root);
	const { landed } = record;
	if (landed === undefined) {
		return liveDiffstat(repository(), record.branch ?? "");
	}
	const line = `landed in ${landed.sha.slice(0, 12)} at ${landed.at}`;
	return landed.from === undefined ? line : (commitDiffstat(repository(), landed.from, landed.sha) ?? line);
}
function runningActivity(record: JobRecord, owner: OwnerState, recorded: string | undefined): JobActivity {
	return deriveActivity({
		starting: record.state === "starting",
		owner,
		queued: record.queued !== null,
		...(recorded ? { activity: recorded } : {}),
	});
}
/** The wait and the reason a queued job shows in `limen status` and `limen show`. */
function queuedText(queued: Queued): string {
	const since = Date.parse(queued.since);
	const wait = Number.isFinite(since) ? ` ${formatDuration(Date.now() - since)}` : "";
	return queued.detail ? `waiting${wait}: ${queued.detail}, ${queued.ahead ?? 0} ahead` : `waiting${wait}: deciding`;
}
/**
 * The criteria its ticket gave the job, Limen's runs of them, whose output files are in the job folder `jobDir`, a
 * review's verdict, the open checks an older record holds, history of the cut task note (A-044), its commits, its
 * side failures, its wait in the start queue and its time limit, as text blocks.
 */
function recordTexts(
	record: JobRecord,
	jobDir: string,
): {
	criteria: string;
	criteriaRuns: string;
	review: string;
	filing: string;
	question: string;
	openChecks: string;
	commits: string;
	sideFailures: string;
	queueWait: string;
	timeLimit: string;
} {
	return {
		criteria: criteriaText(record),
		criteriaRuns: runsText(record, jobDir),
		review: reviewText(record),
		filing: filingText(record),
		question: questionText(record),
		openChecks: (record.openChecks ?? []).join("\n"),
		commits: (record.commits ?? []).join("\n"),
		sideFailures: record.sideFailures.map(({ channel, message }) => `${channel}: ${message}`).join("\n"),
		queueWait: queueWaitText(record),
		timeLimit: timeLimitText(record),
	};
}
/**
 * The job's wait in the start queue once it left the queue (D-244 (13), R-190 Decision (2)): the time from its `since`
 * to its `leftAt`, with the diagnosis its record holds, whole, as the advisory prints it (T-10); "" for a job that
 * never queued, or that still waits, whose `waiting` fact shows its wait.
 */
function queueWaitText(record: JobRecord): string {
	const wait = waitOf(record);
	const waited = wait && timeWaited(wait);
	if (wait === undefined || waited === undefined) {
		return "";
	}
	return wait.diagnosis ? `${formatDuration(waited)} (diagnosed: ${wait.diagnosis})` : formatDuration(waited);
}
/**
 * The time limit of the job's route, which its start recorded (R-152); "" where the route holds none, null where none
 * was known, absent in a record from before R-152.
 */
function timeLimitText(record: JobRecord): string {
	const { timeout } = record.route;
	return typeof timeout === "number" ? formatDuration(timeout) : "";
}
/**
 * The criteria the job's record holds (R-063 Decision 12): its ticket and the commit of the published copy they came
 * from, then each criterion as the ticket writes it, its ID and kind first; "" for a job whose task named no ticket.
 */
function criteriaText(record: JobRecord): string {
	if (record.ticket === undefined || record.criteria === undefined) {
		return "";
	}
	const from = `${record.ticket} in the published copy at ${record.criteriaCommit ?? "an unknown commit"}`;
	return [from, ...record.criteria.map(criterionLine)].join("\n");
}
/**
 * Limen's runs of the job's criteria (R-159 Decision 10, step 6.5): per tip the line the wake carries with the reason
 * Limen recorded for an ID that has no result, which the wake leaves to this command (`criteriaLineWithReason`, R-162
 * Decisions 5 and 8 (2)), and the job a copied run is of, then per ID its end (`resultEnd`), its time, and its tail
 * indented, after a line that says what the tail leaves out and where the whole output is when it is cut (`tailLines`,
 * T-10); "" for a job with no run. The tail is the output of the project's code, so it reaches the coordinator only as
 * the output of this command (A-008).
 */
function runsText(record: JobRecord, jobDir: string): string {
	return (record.criteriaRuns ?? [])
		.flatMap((run) => {
			const from = run.copiedFrom === undefined ? "" : ` (the run of job ${run.copiedFrom})`;
			const results = run.results.flatMap((result) => [
				`${result.id} ${resultEnd(result, record.criteria)} ${(result.ms / 1000).toFixed(1)}s`,
				...tailLines(jobDir, run.tip, result).map((line) => `  ${line}`),
			]);
			return [`${criteriaLineWithReason(run)}${from}`, ...results];
		})
		.join("\n");
}
/**
 * The question the job asked the owner (T-05 (1), R-068): its rendered block, when it was asked, and its answer once
 * `limen answer` closed it with a quote from main, or `limen decide --answers` with the owner's decision, which it names
 * (R-180); "" for a job that asked none. `limen show` is the command the wake's `Question:` line points to, since the
 * wake carries no text the job wrote (A-008).
 */
function questionText(record: JobRecord): string {
	const { question } = record;
	return question === undefined ? "" : [...questionBlock(question), questionState(question)].join("\n");
}
/**
 * A review's verdict as its record holds it (R-064 Decision 8): the wake's verdict line, one line per answer with its
 * ID, and the number of findings by weight; "" for a job whose record holds no review.
 */
function reviewText(record: JobRecord): string {
	const { review } = record;
	if (review === undefined) {
		return "";
	}
	const blocking = review.findings.filter(({ weight }) => weight === "blocking").length;
	const notes = review.findings.length - blocking;
	return [
		verdictLine(review),
		...review.answers.map(({ id, answer }) => `${id}: ${answer}`),
		`Findings: ${blocking} blocking, ${notes} ${notes === 1 ? "note" : "notes"}`,
	].join("\n");
}
/**
 * A review's filing as its record holds it (A-035, R-070): the file and the whole commit once it is filed; that it is
 * not, with the reason, which the wake leaves to this command (`filedLine`); or that it is pending, with the reason of
 * its last try that failed; "" for a job whose record holds no filing.
 */
function filingText(record: JobRecord): string {
	const { filing } = record;
	if (filing === undefined) {
		return "";
	}
	if (filing.outcome === "filed") {
		return `Filed: ${filing.path} in ${filing.commit}`;
	}
	if (filing.outcome === "not filed") {
		return `Filed: no: ${oneLine(filing.reason)}`;
	}
	const tried = filing.reason === null ? "" : `; its last try failed: ${oneLine(filing.reason)}`;
	return `Filed: not yet, its runner started ${filing.runner.starts} ${filing.runner.starts === 1 ? "time" : "times"}${tried}`;
}
/**
 * The readings of a finished job's systemd user scope (M-09): its memory peak, its CPU time with the peak CPU share of
 * the whole machine beside it, and its OOM kills, each `unknown` where its finisher could not read it, or, for the
 * peak, where its wrapper did not end the job or a record from before R-036 has none; "" for a job that runs, or that
 * never recorded its scope.
 */
function scopeText(record: JobRecord): string {
	const scope = record.scope;
	if (!scope || !isTerminal(record.state)) {
		return "";
	}
	const shown = (value: number | null, text: (value: number) => string) => (value === null ? "unknown" : text(value));
	const cpu = shown(scope.cpuMicroseconds, (micro) => `${(micro / 1_000_000).toFixed(1)} s`);
	return [
		`memory peak ${shown(scope.memoryPeakBytes, (bytes) => `${(bytes / 1_048_576).toFixed(1)} MiB`)}`,
		`CPU ${cpu}, peak ${shown(scope.cpuPeakPercent ?? null, (share) => `${share}%`)}`,
		`OOM kills ${shown(scope.oomKills, String)}`,
	].join(" · ");
}
/**
 * The failure of a failed job (A-016 (1)): its kind, `unknown` for a migrated record whose text no pattern named, and
 * for `quota` the reset time, `unknown` when none was read (R-034 resumes it); "" for a job that did not fail.
 */
function failureText(record: JobRecord): string {
	const failure = record.state === "failed" ? record.failure : null;
	if (!failure) {
		return "";
	}
	const kind = failure.kind ?? "unknown";
	return kind === "quota" ? `${kind} · resets ${failure.resetAt ?? "unknown"}` : kind;
}
/**
 * Who declared a done job done when its engine did not (A-032, R-186 Decision (3)), from the record's `doneBy`, as its
 * wake names it, in the detail alone; "" for any other job, an engine's `done` among them.
 */
function doneByText(record: JobRecord, detailed: boolean): string {
	return detailed && record.state === "done" && record.doneBy !== undefined ? record.doneBy : "";
}
/** The review round of the job's ticket (R-069), as its wake names it, in the detail alone; "" for a job with none. */
function roundText(record: JobRecord, detailed: boolean): string {
	return detailed && record.round !== undefined ? String(record.round) : "";
}
/** Who ran the spawn: the spawner line, else the job that spawned it. */
function spawnedBy(record: JobRecord): string {
	return record.spawner || (record.spawnedBy ? `job ${record.spawnedBy}` : "");
}
/** The sections under a job's first line that the detail alone shows, each with its name, in their order. */
function detailSections(
	record: JobRecord,
	texts: ReturnType<typeof recordTexts>,
	land: string,
): ReadonlyArray<readonly [string, string]> {
	return [
		// What the job is checked against, from its record (R-063 Decision 12).
		["criteria", texts.criteria],
		// What Limen's runs of those criteria gave at the job's tip (R-159 Decision 10).
		["criteria-runs", texts.criteriaRuns],
		// What Limen read of a review's reply (R-064 Decision 8).
		["review", texts.review],
		// Where Limen filed that review on main, or why it did not (R-070).
		["filing", texts.filing],
		// Whether the land of the job's branch would pass now, and what blocks it (A-012, R-185).
		["land", land],
		// The question the job asked the owner (R-068).
		["question", texts.question],
		// `limen status` shows a done job as done, whatever its older record holds.
		["open-checks", texts.openChecks],
		["versions", record.versions ?? ""],
		["commits", texts.commits],
	];
}
/** The indented lines under a job's first line, in the order the board has always shown them. */
function jobBlocks(loaded: LoadedJob, facts: JobFacts): string[] {
	const { detailed, record, evidence } = loaded;
	const texts = recordTexts(record, loaded.jobDir);
	const blocks: string[] = [];
	const engine = record.route.engine;
	const lines: ReadonlyArray<readonly [string, string | null | undefined]> = [
		["repo", record.repo],
		["parent", record.parent],
		["spawned-by", detailed ? spawnedBy(record) : ""],
		["candidate", record.candidate],
		["round", roundText(record, detailed)],
		["done-by", doneByText(record, detailed)],
		["failure", detailed ? failureText(record) : ""],
		["engine", engine && engine !== "pi" ? engine : ""],
		["model", evidence.model],
		["time-limit", detailed ? texts.timeLimit : ""],
		["tokens", evidence.tokens],
		["unpriced", evidence.unpriced],
		["scope", detailed ? scopeText(record) : ""],
		["queue-wait", detailed ? texts.queueWait : ""],
		["advisory", facts.job.phase === "running" ? record.advisory?.text : ""],
	];
	for (const [name, value] of lines) {
		if (value) {
			blocks.push(`  ${name} ${name === "model" || name === "tokens" ? value : displayed(value, detailed)}`);
		}
	}
	const sections: ReadonlyArray<readonly [string, string]> = [
		["stop-reason", record.stopReason ?? ""],
		...(detailed ? detailSections(record, texts, facts.land) : []),
		["side-failures", texts.sideFailures],
		["result", evidence.result],
		["cleanup", evidence.cleanup],
	];
	for (const [name, body] of sections) {
		if (body) {
			blocks.push(indented(name, body.trimEnd()));
		}
	}
	return blocks;
}
function shownJob(loaded: LoadedJob, facts: JobFacts): ShownJob {
	const { id, detailed, record, logStat, log } = loaded;
	const { job, observedAt, activity, queue, recordedTools, empty } = facts;
	const reason = stopSummary(record.stopReason || log.detail);
	const running = job.phase === "running";
	const texts = recordTexts(record, loaded.jobDir);
	const lastTool = loaded.progress?.lastTool;
	const by = detailed ? spawnedBy(record) : "";
	const doneBy = doneByText(record, detailed);
	return {
		id,
		job,
		...(activity ? { activity } : {}),
		...(activity === "queued" && queue ? { queue } : {}),
		...(recordedTools !== undefined ? { toolCalls: recordedTools } : {}),
		...(empty ? { producedNothing: true } : {}),
		...(lastTool ? { lastTool: displayed(lastTool, detailed) } : {}),
		...((job.phase === "failed" || job.phase === "stopped") && reason && reason !== "see log" ? { reason } : {}),
		elapsedMs: observedAt - facts.startedAt.getTime(),
		silentMs: observedAt - logStat.mtimeMs,
		...(running ? {} : { ageMs: Date.now() - observedAt }),
		...(record.commits ? { commitCount: record.commits.filter((line) => line.trim()).length } : {}),
		...(record.repo ? { repo: record.repo } : {}),
		...(record.parent ? { parent: record.parent } : {}),
		...(by ? { spawnedBy: by } : {}),
		...(record.candidate ? { candidate: record.candidate } : {}),
		...(detailed && record.round !== undefined ? { round: record.round } : {}),
		...(doneBy ? { doneBy } : {}),
		...(running && record.advisory ? { advisory: record.advisory.text } : {}),
		...(facts.land ? { land: facts.land } : {}),
		...shownEvidence(loaded, texts, facts.diffstat),
	};
}
/** The texts of the record that only the detail shows, each that is not empty. */
function detailTexts(texts: ReturnType<typeof recordTexts>): Partial<ShownJob> {
	return {
		...(texts.commits ? { commits: texts.commits } : {}),
		...(texts.criteria ? { criteria: texts.criteria } : {}),
		...(texts.criteriaRuns ? { criteriaRuns: texts.criteriaRuns } : {}),
		...(texts.review ? { review: texts.review } : {}),
		...(texts.filing ? { filing: texts.filing } : {}),
		...(texts.question ? { question: texts.question } : {}),
		...(texts.openChecks ? { openChecks: texts.openChecks } : {}),
		...(texts.queueWait ? { queueWait: texts.queueWait } : {}),
		...(texts.timeLimit ? { timeLimit: texts.timeLimit } : {}),
	};
}
/** Stop reason, detail fields, diffstat and log tail of the shown job, in the order it has always held them. */
function shownEvidence(loaded: LoadedJob, texts: ReturnType<typeof recordTexts>, diffstat: string): Partial<ShownJob> {
	const { detailed, record, evidence, log } = loaded;
	return {
		...(record.stopReason ? { stopReason: record.stopReason } : {}),
		...(detailed && record.versions ? { versions: record.versions.trimEnd() } : {}),
		...(detailed ? detailTexts(texts) : {}),
		...(texts.sideFailures ? { sideFailures: texts.sideFailures } : {}),
		...(evidence.result ? { result: evidence.result } : {}),
		...(evidence.model ? { model: evidence.model } : {}),
		...(evidence.tokens ? { tokens: evidence.tokens } : {}),
		...(evidence.unpriced ? { unpriced: evidence.unpriced } : {}),
		...(detailed && scopeText(record) ? { scope: scopeText(record) } : {}),
		...(detailed && failureText(record) ? { failure: failureText(record) } : {}),
		...(evidence.cleanup ? { cleanup: evidence.cleanup } : {}),
		...(diffstat ? { diffstat } : {}),
		...(log.tail ? { logTail: log.tail } : {}),
	};
}
/** The stop reason or last log line without its prefix; a rate limit names its retry delay. */
function stopSummary(line: string): string {
	const reason = line
		.replace(/^\[limen [^\]]*\]\s*/, "")
		.replace(/^(error|failed|stopped):\s*/, "")
		.replace(/\s+/g, " ");
	if (!isRateLimit(reason)) {
		return reason;
	}
	const retryMs = /retry-after-ms=(\d+)/.exec(reason)?.[1];
	return `rate limit (429)${retryMs ? `; retry after ${Math.max(1, Math.round(Number(retryMs) / 60_000))}m` : ""}`;
}
/** Row and human views cut long values; the detail view shows them whole. */
function displayed(value: string, detailed: boolean): string {
	const most = limitValue("status-value-characters");
	return detailed || value.length <= most ? value : `${value.slice(0, most - 1)}…`;
}
function indented(name: string, body: string): string {
	return `  ${name}:\n${body
		.split("\n")
		.map((line) => `    ${line}`)
		.join("\n")}`;
}
/**
 * The state a view shows: the record's, `running` for a job whose live spawner is still setting it up, and "" for a
 * job that never started (its spawner gone) or has no record.
 */
export function shownState(record: JobRecord | undefined): string {
	if (record?.state === "starting") {
		return startingJob(record) ? "running" : "";
	}
	return record?.state ?? "";
}
/**
 * A content file's trimmed text (`textFile`); "" when it is missing or no regular file, since the job can put a folder
 * in its place, which holds no text to show; any other failure of the read goes on (T-01).
 */
async function text(path: string): Promise<string> {
	return (await optionalStat(path))?.isFile() ? await textFile(path) : "";
}
/** The status of `path`; undefined when it is missing; any other failure goes on (T-01). */
async function optionalStat(path: string): Promise<Stats | undefined> {
	try {
		return await stat(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}
/**
 * The tail of the job's log and its last end line; both empty when the log is missing or no regular file, since the
 * job can put a folder in its place (R-235's test of a log that cannot be appended); any other failure goes on (T-01).
 */
async function readLog(path: string): Promise<{ tail: string; detail: string }> {
	const none = { tail: "", detail: "" };
	let handle: FileHandle;
	try {
		handle = await open(path, "r");
	} catch (error) {
		if (missingPath(error)) {
			return none;
		}
		throw error;
	}
	try {
		const info = await handle.stat();
		if (!info.isFile()) {
			return none;
		}
		const { size } = info;
		const buf = Buffer.alloc(Math.min(size, 8_192));
		await handle.read(buf, 0, buf.length, Math.max(0, size - buf.length));
		const raw = buf.toString("utf8");
		const lines = (size > buf.length ? raw.replace(/^[^\n]*\n?/, "") : raw).trimEnd().split("\n");
		const bytes = Buffer.from(lines.slice(-limitValue("log-tail-lines")).join("\n"));
		const most = limitValue("log-tail-bytes");
		const overflow = bytes.byteLength > most;
		const slice = overflow ? bytes.subarray(bytes.byteLength - most) : bytes;
		const tail = overflow ? slice.toString("utf8").replace(/^[^\n]*\n?/, "…\n") : slice.toString();
		return { tail, detail: lines.findLast((line) => /^\[limen [^\]]*\] (failed|stopped):/.test(line)) ?? "" };
	} finally {
		await handle.close();
	}
}
