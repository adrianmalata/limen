// The stop of a running job (T-26 (2)): `limen stop` and a group's stop of its members call `stopJob`. It is an
// operation of T-38 (src/operation.ts): its validate reads the job's state and refuses a running job with no pid, its
// apply writes the "stop requested" line under the job's lock once the state is still the one it read, and every later
// write is a compare-and-swap of the record's one writer (src/job/record.ts), which a wrapper that ends first wins.
// The first of them puts the stop's reason into the record as its stop request, before the TERM, with who declared
// the job done when `limen stop --done` did: the wrapper tells a stop from any other TERM only by the request, so
// whichever finisher wins ends the job as the stop asked (A-052, A-019), `done` only by that data and never by the
// reason's text (A-032, D-243 (11)). Only the registered coordinator declares a done (R-186 Decision (4)), and a later
// stop's request replaces both, so a plain stop removes the declaration (R-186 Decision (5)).
import { mkdir } from "node:fs/promises";
import { processClock, systemClock } from "../clock.ts";
import { runOperation, stepFailure } from "../operation.ts";
import { isRefusal, LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { platform } from "../platform/platform.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { KILL_WAIT_MS, stopGraceMs, waitForProcessGroup } from "../runtime/reap.ts";
import { bestEffort, type SideFailureSink, sideFailure } from "../side.ts";
import { finalizeJob, requestedEnd } from "./finalize.ts";
import { SESSION_ID } from "./job.ts";
import {
	appendLimenLog,
	type Change,
	type DoneBy,
	type JobRecord,
	readRecord,
	recordSideFailure,
	transition,
} from "./record.ts";
import { type JobReference, referenceWord, resolveJob } from "./reference.ts";

/** The prefix by which a stop reason declared the job done before `--done` (A-032); it declares nothing now. */
const PREFIX = "done:";
/** The `next` of a stop's usage error that names no reason to repeat. */
const HELP = "limen stop --help";

/**
 * What stop's validate found: the job, the reason, who declares the job done when the stop does, and its state with
 * the pid a running job has.
 */
type StopPlan = {
	readonly id: string;
	readonly jobDir: string;
	readonly reason: string;
	readonly doneBy: DoneBy | undefined;
	readonly state: JobRecord["state"] | undefined;
};

/**
 * The tests' injection points (D-029): `requested` runs after the stop's first write and before its first transition;
 * `signalled` runs after the TERM of a running job and before the stop's terminal transition, so a test can let the
 * wrapper end the job first. Limen's own callers never pass them, and no setting does (T-03).
 */
export type StopSteps = { readonly requested?: () => Promise<void>; readonly signalled?: () => Promise<void> };

/**
 * Stops the job `query` names with the reason `given` (`stopReason`), declared done by `doneBy` when it is given, which
 * only the project's registered coordinator may give (NOT_COORDINATOR, src/runtime/coordinator-registration.ts);
 * returns the line that says how it ended. A job its wrapper has not run yet ends here at once, only from `starting`,
 * and its wrapper then finds it no longer starting and runs no engine; a wrapper that moved it to running after the
 * stop's first write is stopped as a running job, signal and all.
 */
export async function stopJob(
	query: JobReference,
	given: string,
	cwd: string,
	steps: StopSteps = {},
	again: string | null = null,
	doneBy?: DoneBy,
): Promise<string> {
	const plan = await runOperation<StopPlan, StopPlan>({
		again,
		validate: async (view) => {
			const reason = stopReason(query, given, doneBy);
			// Only the registered coordinator declares a done, so `doneBy` and the reason a wake carries are its own and
			// never a job's (R-186 Decision (4), A-008); a plain stop asks no one, as before.
			if (doneBy !== undefined) {
				const coordinator = await registeredCoordinator(limenRoot(cwd));
				if (isRefusal(coordinator)) {
					throw coordinator;
				}
			}
			const { id, jobDir } = await resolveJob(cwd, query, "control");
			const state = await view.hold(`the state of job ${id}`, async () => {
				const record = await view.record(jobDir);
				if (record?.state === "running" && !record.identity?.pid) {
					throw refused("JOB_NO_PID", `running job ${id} has no recorded pid`);
				}
				return record?.state;
			});
			return { id, jobDir, reason, doneBy, state };
		},
		lock: ({ jobDir }) => ({ folder: jobDir }),
		apply: async (plan) => {
			if (plan.state === "starting" || plan.state === "running") {
				await appendLimenLog(plan.jobDir, `stop requested: ${plan.reason}`);
			}
			return plan;
		},
	});
	await steps.requested?.();
	try {
		return await endJob(plan, again, steps);
	} catch (error) {
		throw stepFailure(error);
	}
}

/** The writes after the stop's first: each a transition from the state the record is in, or a signal. */
async function endJob(
	{ id, jobDir, reason, doneBy, state }: StopPlan,
	again: string | null,
	steps: StopSteps,
): Promise<string> {
	let record = await readRecord(jobDir);
	if (state === "starting") {
		if (await finalizeJob(jobDir, requestedEnd(reason, doneBy), { from: ["starting"] })) {
			return await endLine(id, jobDir, reason);
		}
		record = await readRecord(jobDir);
	}
	if (record?.state !== "running") {
		return `${id} is already ${record?.state ?? "without a record"}`;
	}
	const pid = record.identity?.pid;
	if (!pid) {
		// Validate refused a running job with no pid; this one moved to running after the stop's first write, so the
		// failure is no refusal (T-38 (3)) but a state still settling, which a rerun reads again.
		throw new LimenError({
			class: "transient",
			code: "JOB_PID_PENDING",
			message: `job ${id} moved to running after the stop asked for it and has no recorded pid yet; run limen stop again`,
			next: again,
		});
	}
	// The request is in the record before the TERM, so a wrapper that the TERM reaches reads it at its end (A-052), and
	// with it who declared the job done, in the same write (R-186). The record holds the newest request whole, so a stop
	// that declares no done removes the `doneBy` of an earlier one, and a reason that any caller may give never ends the
	// job done under the coordinator's name (R-186 Decision (5)). A job that ended meanwhile has no request to take, and
	// its group gets no signal.
	const request: Change =
		doneBy === undefined
			? { from: ["running"], set: { stopRequested: reason }, unset: ["doneBy"] }
			: { from: ["running"], set: { stopRequested: reason, doneBy } };
	if (!(await transition(jobDir, request))) {
		return `${id} is already ${await stateOf(jobDir)}`;
	}
	// A wrapper in the start queue ends its own job with this reason at once; then this command finalizes nothing.
	const queued = record.queued !== null;
	// The wrapper's group gets TERM, then KILL when it still runs after its grace. A process outside the group, such as
	// one the engine detached, is left to the end of the job's scope, which the winner of the transition sends after
	// this grace (A-029), so the grace is a side channel of the stop: its failure is the job's side failure (T-01, R-234
	// Decision 1), a failure of its clock's included, and the grace rejects only when that write fails too; each way out
	// awaits it. The grace runs on the process's clock (R-264), armed here before the stop's transition.
	const result = platform.signalProcessGroup(pid, "SIGTERM");
	const kept: SideFailureSink = { add: (failure) => recordSideFailure(jobDir, sideFailure(failure)) };
	const clock = processClock();
	const grace = bestEffort(kept, "the stop's TERM grace", async () => {
		if (result !== "missing" && !(await waitForProcessGroup(pid, stopGraceMs(), clock))) {
			await appendLimenLog(jobDir, "TERM grace elapsed; sending KILL");
			platform.signalProcessGroup(pid, "SIGKILL");
			await waitForProcessGroup(pid, KILL_WAIT_MS, systemClock);
		}
	});
	await steps.signalled?.();
	// Give a signaled wrapper one brief turn to write its own terminal state; the first finisher wins either way.
	const turn = Date.now() + (queued ? 2_000 : 25);
	do {
		await new Promise((resolve) => setTimeout(resolve, 25));
	} while (queued && Date.now() < turn && (await stateOf(jobDir)) === "running");
	if (!(await finalizeJob(jobDir, requestedEnd(reason, doneBy), { beforeScopeEnd: () => grace }))) {
		// The finisher that won ended the job's scope, so the group the grace waits for ends with it.
		await grace;
		await markCallerDelivered(jobDir);
		return queued ? await endLine(id, jobDir, reason) : `${id} is already ${await stateOf(jobDir)}`;
	}
	await markCallerDelivered(jobDir);
	return await endLine(id, jobDir, reason);
}
/**
 * The reason the stop of the job `query` records, from the reason `given` and who declares the job done with it,
 * `doneBy`; a usage error (T-02) before any read (T-38 (1)). A declared done needs a reason that is not blank
 * (DONE_NO_REASON, A-032); a reason that starts with `done:` without one declares nothing, so no text of a reason
 * changes a job's state, and `next` is the call that declares it, with the call's job and the rest of the reason
 * (DONE_PREFIX, D-243 (10), D-046 (1)), or the help when no rest is left. A plain stop's blank reason is "stopped by
 * request".
 */
function stopReason(query: JobReference, given: string, doneBy: DoneBy | undefined): string {
	const reason = given.trim();
	if (doneBy !== undefined) {
		if (!reason) {
			throw usageError("DONE_NO_REASON", "--done declares the job done and needs a reason that is not blank", HELP);
		}
		return reason;
	}
	if (reason.startsWith(PREFIX)) {
		const rest = reason.slice(PREFIX.length).trim();
		const job = referenceWord(query).trim();
		const next = rest ? limenCommand("stop", { flags: ["--done"], positionals: [job, rest] }) : HELP;
		const message = `a reason that starts with ${PREFIX} declares nothing; --done declares the job done`;
		throw usageError("DONE_PREFIX", message, next);
	}
	return reason || "stopped by request";
}
/**
 * The line of the end the record of the job `id` holds once a stop has ended it, never the end the stop asked for: a
 * declared done of a read-only role's job that changed its worktree ends `failed` (src/job/finalize.ts, A-081), and the
 * stop marks its caller as told, so the line is what the caller learns of the end (R-045 Decision 17 F1, T-16):
 * `failed <id>: <kind>: <detail>`, else `<state> <id>: <reason>`.
 */
async function endLine(id: string, jobDir: string, reason: string): Promise<string> {
	const record = await readRecord(jobDir);
	const failure = record?.state === "failed" ? record.failure : null;
	if (failure) {
		return `failed ${id}: ${failure.kind ?? "unknown"}: ${failure.detail}`;
	}
	return `${record?.state ?? "without a record"} ${id}: ${reason}`;
}
async function stateOf(jobDir: string): Promise<string> {
	return (await readRecord(jobDir))?.state ?? "without a record";
}
async function markCallerDelivered(jobDir: string): Promise<void> {
	const session = process.env.PI_SESSION_ID?.trim();
	if (session && SESSION_ID.test(session)) {
		await mkdir(`${jobDir}/notify/delivered/${session}`, { recursive: true });
	}
}
