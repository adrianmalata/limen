// The end of a job (A-019, T-01): its terminal transition through the record's one writer (src/job/record.ts), then
// what follows from it. A failed end takes the failure its detector passes, kind and detail (A-016 (1)). Before the
// transition it counts the job's commits and reads its
// scope's readings, unless the finisher read them before it ended the scope itself, as the reaper does
// (src/runtime/reap.ts), with the peak CPU share a job's wrapper measured (M-09); an OOM kill those readings count
// names a signal death's or a reaped wrapper's failure `oom` (A-052), and an end on the subscription limit of a job's
// last resume is `quota-exhausted` (src/job/quota.ts). A side channel that fails there goes through T-01's one
// best-effort function (src/side.ts) into a list, which the terminal transition writes into `sideFailures` with the
// terminal state, after those the finisher kept while the job ran (the wrapper's, R-235). A read-only role's `done` end
// becomes `failed`, kind `read-only-violation`, when its
// worktree or its own branch changed since its start state, or when that cannot be proven (src/job/read-only.ts,
// A-081); any other end keeps its cause and logs the difference. A reviewer that ends `done` gets its reply parsed into
// its record's `review` in that same transition, from its result and its record's candidate and criteria
// (src/job/verdict.ts, R-064 Decision 6), so no reader sees the `done` without the verdict, with each `met` its spawn
// carried over among the answers (src/job/carry-over.ts, R-177). A `done` end of a worker whose record holds the
// question it asked with `limen ask` is `needs-decision` (T-05 (1), R-068), chosen from the record the transition
// holds under the job's lock, so a question recorded after the finisher's first read still counts. A writing role's
// `done` end on a ticket writes the run of its tip's criteria `pending` in that same transition, and its runner starts
// after it, outside the job's scope (src/job/criteria-runs.ts, R-159 Decisions 2 and 3); so does a reviewer's `done`
// end with a verdict on a ticket's round with its filing (src/job/filing.ts, R-070). A stop request ends a job `done`
// only when its record says who declared it (`doneBy`, R-186), never by its reason's text, and such a done passes every
// check an engine's done passes, the read-only check and the criteria run among them. The transition is the commit
// point: a finisher that loses it writes nothing, and the runners of the criteria run and of the filing, the group's
// events, the next round of its group and the job's tab, which read the terminal record, follow only the winner; their
// failures go to the job's log, since nothing writes the record after a terminal state but the writers of what
// follows it. The winner's last step,
// also after a step before it failed, ends the job's systemd user scope (A-029), so no process of the job outlives its
// end, a detached one included; what the steps before it start runs in a scope of its own (src/runtime/launcher.ts).
import { existsSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import { TEMPORARY_NAME, temporaryWriter } from "../atomic-write.ts";
import { settleJobTab } from "../integrations/herdr.ts";
import { environmentError } from "../outcome.ts";
import { platform, type ScopeReadings } from "../platform/platform.ts";
import { commitList } from "../project/git.ts";
import { jobScope } from "../runtime/launcher.ts";
import { bestEffort, listSink, type SideFailureSink } from "../side.ts";
import { missingPath } from "../system-error.ts";
import { askedOf, carriedAnswer } from "./carry-over.ts";
import { dueRun, projectOf, startPendingRun } from "./criteria-runs.ts";
import { dueFiling, startPendingFiling } from "./filing.ts";
import { syncLifecycle } from "./group-events.ts";
import { jobMembership, startGroupAdvance } from "./group-registry.ts";
import { repositoryOf } from "./job.ts";
import { limitKind } from "./quota.ts";
import { type Effect, readOnlyEffect } from "./read-only.ts";
import {
	appendLimenLog,
	type CriteriaRun,
	type DetectedFailure,
	type DoneBy,
	type Failure,
	type Fields,
	type JobRecord,
	type JobState,
	queueLeft,
	readRecord,
	type SideFailure,
	TEAM_ROLE,
	transition,
} from "./record.ts";
import { verdictSource } from "./result.ts";
import { type Review, reviewVerdict } from "./verdict.ts";

/** The readings of a scope that could not be read. */
const UNREAD: ScopeReadings = { memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null };

export function isFailedStopReason(reason: string): boolean {
	return reason === "error" || reason.startsWith("error: ") || reason === "aborted" || reason.startsWith("aborted: ");
}

/**
 * How a job ends: `done` with its detail and, for a done its engine did not end, who declared it (R-186); `stopped`
 * with its detail; or `failed` with the failure the code that detected it passes (A-016 (1)), never one read back from
 * a detail.
 */
export type JobEnd =
	| { readonly state: "done"; readonly detail: string; readonly doneBy?: DoneBy }
	| { readonly state: "stopped"; readonly detail: string }
	| { readonly state: "failed"; readonly failure: DetectedFailure };

/**
 * The end a stop request asks for (A-052): `done`, declared by `doneBy`, when the record's `doneBy` holds who declared
 * it, else `stopped`; `limen stop`'s reason is the detail of either and never decides between them (D-243 (11)).
 */
export function requestedEnd(reason: string, doneBy: DoneBy | undefined): JobEnd {
	return doneBy === undefined ? { state: "stopped", detail: reason } : { state: "done", detail: reason, doneBy };
}

/**
 * The states the job may end from (starting or running by default), what the finisher waits for before its
 * transition, and what the winner does around its scope's end.
 */
export type FinalizeOptions = {
	readonly from?: readonly ("starting" | "running")[];
	/**
	 * What the finisher waits for after its first read of the record and before its terminal transition, which reads the
	 * record again under the job's lock: a test writes there what another writer can write in that gap, as a worker's
	 * `limen ask` its question (T-05 (1)), so the gap is an event and no wait for time (R-257). None by default; no
	 * finisher sets it, since it holds the job's end for as long as it runs.
	 */
	readonly beforeTransition?: () => Promise<void>;
	/**
	 * What the winner waits for after the steps that follow the transition and before it ends the job's scope: the grace
	 * of the job's process group after a TERM, so that the scope's SIGKILL meets only what the TERM left. None by default.
	 */
	readonly beforeScopeEnd?: () => Promise<void>;
	/**
	 * What the winner does when the end of the job's scope failed, after its log line: an exhaustion's KILL of the
	 * wrapper's own group, so that an engine that ignores TERM still ends. None by default.
	 */
	readonly onScopeNotEnded?: () => void;
	/**
	 * The scope's readings when the finisher read them before it ended the scope itself, as the reaper does: once its
	 * KILL has emptied the scope, the scope's folder and its readings may be gone. Read here, before the transition, by
	 * default.
	 */
	readonly readings?: ScopeRead;
	/**
	 * The peak CPU share of the job's scope that its wrapper measured over its engine's run (M-09), written into the
	 * record's `scope` with the readings; without it, the scope's own value stays, null for a job another process ends.
	 */
	readonly cpuPeakPercent?: number | null;
	/**
	 * The side failures the finisher kept while the job ran, the wrapper's (src/runtime/wrapper.ts, T-01), which the
	 * terminal transition writes into `sideFailures` before the end's own. The list is read in that transition, so a
	 * failure the finisher keeps until then is written too. None by default.
	 */
	readonly sideFailures?: readonly SideFailure[];
};

/** The readings of a job's scope just before its end, with the side failure of a read that failed (T-01). */
export type ScopeRead = { readonly readings: ScopeReadings; readonly failures: readonly SideFailure[] };

/** Reads the readings of the scope `record` names, while its processes still hold it; a record without one has none. */
export async function readScope(record: JobRecord): Promise<ScopeRead> {
	const failures: SideFailure[] = [];
	const { scope } = record;
	const readings = scope
		? await bestEffort(listSink(failures), "scope readings", () => platform.scopeReadings(scope.cgroup))
		: undefined;
	return { readings: readings ?? UNREAD, failures };
}

/**
 * Ends the job of `jobDir` as `requested` says, after the read-only check of its role (`checkedEnd`), when it is
 * still in a state of `options.from`; true when this call ended it, false when it was in another state or another
 * finisher already had.
 */
export async function finalizeJob(jobDir: string, requested: JobEnd, options: FinalizeOptions = {}): Promise<boolean> {
	const from = options.from ?? ["starting", "running"];
	const record = await readRecord(jobDir);
	if (!(record && from.some((one) => one === record.state))) {
		return false;
	}
	// Both `done` paths pass here, the engine's end and a stop that declares it (R-045 Decision 6, R-186).
	const effect = await readOnlyEffect(jobDir, record);
	const end = checkedEnd(requested, effect);
	const detail = end.state === "failed" ? end.failure.detail : end.detail;
	const readOnlyLine = requested.state !== "done" && effect?.kind === "changed" ? `read-only: ${effect.detail}` : "";
	const sideFailures: SideFailure[] = [];
	const sink = listSink(sideFailures);
	const commits = (await bestEffort(sink, "commit count", () => countedCommits(jobDir, record))) ?? null;
	// The scope's readings just before the transition, while its processes still hold it (`memory.peak` goes with it).
	const { readings, failures } = options.readings ?? (await readScope(record));
	sideFailures.push(...failures);
	const due = await dueEnd(jobDir, record, end);
	const peak = options.cpuPeakPercent === undefined ? {} : { cpuPeakPercent: options.cpuPeakPercent };
	await options.beforeTransition?.();
	const ended = await transition(jobDir, {
		from,
		// The record the lock holds, so a question recorded after the read above still counts (R-068 Decisions (8) 2).
		to: (current) => endState(end, current),
		// The terminal log line lands before the record changes, so the story is durable when a reader sees the state.
		prepare: async (current) => {
			const state = endState(end, current);
			// The count of steers never delivered is a word of the terminal log line, a side channel whose failure the
			// transition writes into `sideFailures` with the rest.
			const inbox = (await bestEffort(sink, "steer inbox", () => undeliveredSteers(jobDir))) ?? [];
			const line = inbox.length
				? `${state}: ${detail}; ${inbox.length} steer(s) never delivered`
				: `${state}: ${detail}`;
			const lines = readOnlyLine ? [readOnlyLine, line] : [line];
			for (const one of lines) {
				await bestEffort(sink, "log", () => appendLimenLog(jobDir, one));
			}
		},
		set: (current) => {
			// The end the lock finds: a question recorded since the read above makes it no done end, with no run due.
			const done = endState(end, current) === "done";
			return {
				failure:
					end.state === "failed"
						? recordedFailure(end.failure, current.scope ? readings : UNREAD, current.quotaAttempt)
						: null,
				commits,
				// A job that ends while it waits leaves the queue here, its wait kept with the time it left (A-036).
				...queueLeft(current, new Date().toISOString()),
				sideFailures: [
					...current.sideFailures,
					...(options.sideFailures ?? []),
					...sideFailures,
					...(done ? due.failures : []),
				],
				...(current.scope ? { scope: { ...current.scope, ...readings, ...peak } } : {}),
				...declaredFields(requested),
				...(done ? doneFields(jobDir, current, due.run) : {}),
			};
		},
	});
	if (!ended) {
		return false;
	}
	// Any terminal transition stops the whole scope, also when a step after it rejects; the rejection goes on.
	try {
		await afterEnd(jobDir, ended);
		await options.beforeScopeEnd?.();
	} finally {
		await endJobScope(jobDir, ended, options.onScopeNotEnded);
	}
	return true;
}

/**
 * The state `end` gives the job whose record, as its terminal transition finds it under the lock, is `record`: a worker
 * that asked the owner with `limen ask` ends waiting for the answer, `needs-decision`, not `done` (T-05 (1), R-068).
 */
function endState(end: JobEnd, record: JobRecord): JobState {
	return end.state === "done" && record.question !== undefined ? "needs-decision" : end.state;
}

/**
 * The fields of the done that the end `requested` declares (R-186): who declared it, with its reason as the stop
 * request, in the terminal transition, so a job that never ran, which its stop ends at once with no stop request
 * written, holds both as a running job's stop writes them (A-032). They stay whatever end the read-only check gives
 * (A-081), as on a running job; any other end writes none.
 */
function declaredFields(requested: JobEnd): Fields {
	return requested.state === "done" && requested.doneBy !== undefined
		? { stopRequested: requested.detail, doneBy: requested.doneBy }
		: {};
}

/**
 * The criteria run that the end `end` of the job of `jobDir`, whose record as the finisher first read it is `record`,
 * writes with its terminal state (R-159 Decision 2), and the side failures of its reads, which the transition writes
 * only when the end it finds under the lock is done. Only an end that is done reads the job's tip, here before the
 * transition, so a failed or stopped end writes no failure of a run that is never due (R-159 review round 1 note 5).
 */
async function dueEnd(
	jobDir: string,
	record: JobRecord,
	end: JobEnd,
): Promise<{ readonly run: CriteriaRun | undefined; readonly failures: readonly SideFailure[] }> {
	const failures: SideFailure[] = [];
	if (endState(end, record) !== "done") {
		return { run: undefined, failures };
	}
	const sink = listSink(failures);
	const run = await bestEffort(sink, "criteria run", () => dueRun(jobDir, record, sink));
	return { run, failures };
}

/**
 * The fields of a `done` end of the job of `jobDir` whose record, as its terminal transition finds it, is `current`: a
 * reviewer's `review` (`endedReview`), the filing of a review with a verdict on a ticket's round, which follows from the
 * record with that review (src/job/filing.ts, R-070), and the criteria run `run` that `dueEnd` found due.
 */
function doneFields(jobDir: string, current: JobRecord, run: CriteriaRun | undefined): Fields {
	const review = current.role === "reviewer" ? endedReview(jobDir, current) : undefined;
	const filing = dueFiling({ ...current, state: "done", ...(review === undefined ? {} : { review }) });
	return {
		...(review === undefined ? {} : { review }),
		...(filing === undefined ? {} : { filing }),
		...(run === undefined ? {} : { criteriaRuns: [run] }),
	};
}

/**
 * The review of the reviewer of `jobDir` whose record, as its terminal transition finds it, is `record`: its result
 * parsed against the candidate and the judgments that record holds (R-064 Decisions 1 and 2), never anything the
 * worktree holds, but those it carries over, which its answers hold as met after the reviewer's own, so every judgment
 * has its answer for the candidate in one place (T-06, R-177 Change 4).
 */
function endedReview(jobDir: string, record: JobRecord): Review {
	const asked = askedOf(record.criteria, record.carried).map(({ id }) => id);
	const review = reviewVerdict(verdictSource(jobDir), record.candidate, asked);
	return { ...review, answers: [...review.answers, ...(record.carried ?? []).map(carriedAnswer)] };
}

/**
 * The end `requested` takes for a job whose read-only check gave `effect` (A-081): a `done` end of a job that changed
 * its worktree or its own branch, or whose change cannot be proven, is `failed`, kind `read-only-violation`, with the
 * difference or the `unproven:` detail as its detail; a `failed` end keeps its own kind, since a job has one cause
 * (A-016 (1)), and a `stopped` end its state.
 */
function checkedEnd(requested: JobEnd, effect: Effect | undefined): JobEnd {
	if (requested.state !== "done" || effect === undefined || effect.kind === "same") {
		return requested;
	}
	return { state: "failed", failure: { kind: "read-only-violation", detail: effect.detail } };
}

/**
 * The failure its detector passed, with kind `oom` in place of `signal` or `reaped` when `readings`, the scope's
 * readings the terminal record holds, count an OOM kill (A-052): the kernel's OOM killer ends a process by SIGKILL, so
 * it shows as the engine's signal death or as a wrapper found gone. Any other kind stays, since its own detector
 * decided the end, also when a tool's process was OOM-killed earlier in the job; only `quota` on the last resume after
 * the limit, `quotaAttempt` 3, is `quota-exhausted`, so the one terminal record says it (D-097 (5) (g)).
 */
function recordedFailure(passed: DetectedFailure, readings: ScopeReadings, quotaAttempt: number | undefined): Failure {
	const failure = {
		kind: limitKind(passed.kind, quotaAttempt),
		detail: passed.detail,
		resetAt: passed.resetAt ?? null,
	};
	const oomKilled = (readings.oomKills ?? 0) > 0;
	return oomKilled && (failure.kind === "signal" || failure.kind === "reaped") ? { ...failure, kind: "oom" } : failure;
}

/**
 * Ends the job's scope: every process still in it gets SIGKILL, also one that left the job's process group or its
 * parent (A-029). A job that never recorded its scope (it ended before it ran) is ended by its unit's name, since its
 * wrapper may already run there; a scope that never started is gone, with nothing to log. When the finisher is the
 * wrapper, which runs in that scope, this is its last act. An end that failed goes to the job's log, then to
 * `notEnded`.
 */
async function endJobScope(jobDir: string, ended: JobRecord, notEnded: (() => void) | undefined): Promise<void> {
	const unit = ended.scope?.unit ?? jobScope(ended.id);
	const end = platform.endScope(unit, ended.scope?.cgroup);
	if (end.kind === "failed") {
		try {
			await appendLimenLog(jobDir, `scope ${unit} was not ended: ${end.detail}`);
		} finally {
			notEnded?.();
		}
	}
}

/**
 * The names in the steer inbox of the job of `jobDir` that no writer still writes, the steers never delivered; none
 * when the job has no inbox. Any other failure of the listing goes on, to the side channel that counts them.
 */
async function undeliveredSteers(jobDir: string): Promise<string[]> {
	const names = await readdir(`${jobDir}/steer/inbox`).catch((error: unknown) => {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	});
	return names.filter((name) => !TEMPORARY_NAME.test(name));
}

/**
 * The sink of a step that follows the terminal record, a side channel of the job's end (T-01): nothing writes the
 * record after a terminal state but the writers of what follows it, so the failure is a line `<what>: <why>` of the
 * job's log, and a log that cannot be appended fails the finisher, as a sink's failed write does (R-234 Decision 1).
 */
function logSink(jobDir: string, what: string): SideFailureSink {
	return { add: ({ error }) => appendLimenLog(jobDir, `${what}: ${message(error)}`) };
}

/**
 * What follows the terminal record: the runner of its criteria run, the runner of a review's filing, the group,
 * leftover temps, the job's tab.
 */
async function afterEnd(jobDir: string, ended: JobRecord): Promise<void> {
	await bestEffort(logSink(jobDir, "the criteria run could not start"), "criteria run", () =>
		startPendingRun(jobDir, ended),
	);
	await bestEffort(logSink(jobDir, "the review's filing could not start"), "filing", () =>
		startPendingFiling(jobDir, ended),
	);
	if (ended.group) {
		const membership = await jobMembership(jobDir);
		if (membership) {
			const events = logSink(jobDir, "group events could not be updated");
			await bestEffort(events, "group events", () => syncLifecycle(membership.run, "skip"));
		}
		if (membership?.member?.role === TEAM_ROLE) {
			const advance = logSink(jobDir, "the group's next round could not start");
			await bestEffort(advance, "group advance", () => startGroupAdvance(membership.run));
		}
	}
	// A tmp whose writer still runs is an in-flight rename by a racing writer, not a leftover; deleting it makes that rename ENOENT and crashes the other process.
	const leftovers = logSink(jobDir, "the job folder could not be listed for leftover temporary files");
	for (const name of (await bestEffort(leftovers, "leftover temporaries", () => readdir(jobDir))) ?? []) {
		const writer = temporaryWriter(name);
		if (writer !== undefined && !platform.processAlive(writer)) {
			await rm(`${jobDir}/${name}`, { force: true });
		}
	}
	// No Herdr prompt follows: the job's end is the project's coordinator's wake, which the wake hook delivers (A-033).
	await settleJobTab(jobDir);
}

/**
 * The job's commits on its branch since its base, or null when the record names no branch or no base to count: read in
 * its worktree, or in its repository for a job that has none, a group's land job, whose branch alone holds its work
 * (R-205). A worktree that is gone (WORKTREE_MISSING) and a `git log` that fails (GIT_FAILED) are the environment's
 * (T-02), each the side failure `commit count` of the job's end.
 */
async function countedCommits(jobDir: string, record: JobRecord): Promise<string[] | null> {
	const { base, branch, worktree } = record;
	if (!base || !branch) {
		return null;
	}
	// A launch refused before its worktree was made leaves a record that names it; the side failure says so, not that
	// git is missing, which a git run in the absent folder would suggest (A-102).
	if (worktree && !existsSync(worktree)) {
		throw environmentError("WORKTREE_MISSING", `the worktree ${worktree} does not exist, so no commit is counted`);
	}
	const cwd = worktree || repositoryOf(projectOf(jobDir), record);
	const commits = commitList(cwd, base, branch);
	if (commits === undefined) {
		throw environmentError("GIT_FAILED", `git log ${base}..${branch} failed in ${cwd}`);
	}
	return commits ? commits.split("\n") : [];
}

function message(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
