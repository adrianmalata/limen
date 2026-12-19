// `limen steer`: a correction the registered coordinator sends to one running job, named by its id, through the job's
// steer inbox as a coordinator envelope (src/job/steer-inbox.ts, A-028). Only the registered coordinator steers, by
// R-131's one function (gate 2 §2), so a group member, which runs in a job's scope, is refused there; a review job
// takes no steer, since a different focus is a new review with another brief. Every job of the project is its
// coordinator's (A-033), so no form steers the jobs of one session: `--running` went with the subscriptions it read
// (R-132). A steer is an operation of T-38 (src/operation.ts): its validate refuses before anything is written, and its
// apply writes the envelope under the job's lock, which every write of the job's record takes, its end too.
import { heldWithin, processClock } from "../clock.ts";
import { type Operation, runOperation, type StateView, stateChanged } from "../operation.ts";
import { type CommandText, LimenError, refused, usageError } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { hasCode } from "../system-error.ts";
import { type JobArgument, resolveJob } from "./reference.ts";
import { enqueueSteer, freeNumber, inboxFull } from "./steer-inbox.ts";

/** How long a steer waits for the steering hook's ready mark, on the process's clock (R-266). */
const READY_WAIT_MS = 2_000;
/** The pause between two reads of the ready mark while a steer waits, in real time: a mark raises no event here. */
const READY_POLL_MS = 20;

/** What steer's validate decided: the job, its folder, and the message its inbox takes. */
type SteerPlan = { readonly id: string; readonly jobDir: string; readonly message: string };
/** A steer's plan once its envelope is in the inbox, with the entry's number. */
type Steered = SteerPlan & { readonly entry: string };

/**
 * Sends `text` to the job `query` names and says in `out` that it reached it, through `steerOperation`. `again` is the
 * steer's own command line, the `next` of a STATE_CHANGED.
 */
export async function steerJobs(
	query: JobArgument,
	text: string,
	cwd: string,
	out: CommandText,
	again: string | null = null,
): Promise<void> {
	const { id, entry } = await runOperation(steerOperation(query, text, cwd, again));
	out.line(`steered ${id} · ${entry}`);
}

/**
 * `limen steer` as an operation of T-38. Its validate refuses a caller that is not the project's registered coordinator
 * (NOT_COORDINATOR), asked first, so a call of any other process reads no job; a blank message (STEER_EMPTY, a usage
 * error); a review job (STEER_REVIEWER); and it holds that the job runs, by its record and its live process group
 * (JOB_NOT_RUNNING), that its steering hook marked the inbox ready, which it waits for up to READY_WAIT_MS, writing
 * nothing (STEER_NOT_READY), and that an entry number is left (STEER_INBOX_FULL, a refusal: no number is ever freed).
 * Its apply runs under the job's lock, so a job that ended, whose process went or whose last number a deadline notice
 * took after validate ends the steer in STATE_CHANGED, and the envelope never lands in the inbox of a job that no
 * longer reads it. A deadline notice takes no lock of the job, so it can take the last number after the re-read too;
 * the STEER_INBOX_FULL that `enqueueSteer` then throws inside apply ends the steer in STATE_CHANGED as well (`steered`).
 */
export function steerOperation(
	query: JobArgument,
	text: string,
	cwd: string,
	again: string | null = null,
): Operation<SteerPlan, Steered> {
	return {
		validate: async (view) => {
			const coordinator = await registeredCoordinator(limenRoot(cwd));
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			const message = text.trim();
			if (!message) {
				throw usageError("STEER_EMPTY", "steer requires a message: the correction the job reads at its next turn");
			}
			const { id, jobDir } = await resolveJob(cwd, query, "control");
			// A-028: the review hook delivers only Limen's notice before the timeout, so a steer would never reach the model.
			if ((await view.record(jobDir))?.role === "reviewer") {
				throw refused(
					"STEER_REVIEWER",
					`${id} is a review job, which takes no steer, only Limen's notice before its timeout; for another focus, start a new review with another brief (limen spawn reviewer FNNN --note "brief")`,
				);
			}
			await view.hold(`the process of job ${id}`, () => runningPid(view, id, jobDir));
			if (!(await readyWithin(view, jobDir))) {
				throw refused("STEER_NOT_READY", `steering is unavailable for ${id}; the worker extension is not loaded`);
			}
			await view.hold(`the steering hook of job ${id}`, async () => Boolean(await view.text(readyMark(jobDir))));
			// The fact held is that a number is left, not which one: a notice that takes one in between leaves the next.
			const left = await view.hold(
				`the free steer entry numbers of job ${id}`,
				async () => (await freeNumber(jobDir)) !== undefined,
			);
			if (!left) {
				throw inboxFull(id);
			}
			return { id, jobDir, message };
		},
		lock: ({ jobDir }) => ({ folder: jobDir }),
		apply: async (plan) => ({ ...plan, entry: await steered(plan) }),
		again,
	};
}

/**
 * Writes the envelope of `plan` into its job's inbox and gives the entry's number. A STEER_INBOX_FULL there is a fact
 * that changed after the re-read under the job's lock: a deadline notice, which takes no lock of the job, took the last
 * number (R-235 Decision 1). So the steer ends in STATE_CHANGED with `next` null, which the runner makes the same
 * steer, whose rerun refuses in validate; any other failure of the write stays what it is (T-01).
 */
async function steered(plan: SteerPlan): Promise<string> {
	try {
		return await enqueueSteer(plan.jobDir, "coordinator", plan.message);
	} catch (error) {
		if (hasCode(error, "STEER_INBOX_FULL")) {
			throw stateChanged(`the free steer entry numbers of job ${plan.id}`);
		}
		throw error;
	}
}

/**
 * The pid of the job `id` in `jobDir`, read now, while its record says running and its process group lives:
 * JOB_NOT_RUNNING for a job in any other state, and for a running record whose process group is gone or unrecorded.
 */
async function runningPid(view: StateView, id: string, jobDir: string): Promise<number> {
	const record = await view.record(jobDir);
	if (record?.state !== "running") {
		throw refused("JOB_NOT_RUNNING", `${id} is already ${record?.state ?? "missing"}; not steered`);
	}
	const pid = record.identity?.pid;
	if (!pid || !platform.processGroupAlive(pid)) {
		const why = pid ? "its process group is gone" : "its record names no process";
		throw refused("JOB_NOT_RUNNING", `${id} is not running: ${why}; not steered`);
	}
	return pid;
}

/** The mark the steering hook writes once the job's inbox is ready (hook/steering.ts), a receipt folder of the job. */
function readyMark(jobDir: string): string {
	return `${jobDir}/steer/ready`;
}

/**
 * Whether the steering hook marks the job's inbox ready within READY_WAIT_MS on the process's clock (src/clock.ts),
 * whose failure ends the steer with that failure; validate may wait, and writes nothing.
 */
async function readyWithin(view: StateView, jobDir: string): Promise<boolean> {
	return heldWithin(processClock(), READY_WAIT_MS, READY_POLL_MS, async () =>
		Boolean(await view.text(readyMark(jobDir))),
	);
}
