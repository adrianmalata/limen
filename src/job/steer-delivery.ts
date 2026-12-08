// `limen steer`: a correction the registered coordinator sends to one running job, named by its id, through the job's
// steer inbox as a coordinator envelope (src/job/steer-inbox.ts, A-028). Only the registered coordinator steers, by
// R-131's one function (gate 2 §2), so a group member, which runs in a job's scope, is refused there; a review job
// takes no steer, since a different focus is a new review with another brief. Every job of the project is its
// coordinator's (A-033), so no form steers the jobs of one session: `--running` went with the subscriptions it read
// (R-132).
import { type CommandText, LimenError, refused } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { readRecord, textFile } from "./record.ts";
import { type JobArgument, resolveJob } from "./reference.ts";
import { enqueueSteer } from "./steer-inbox.ts";

const READY_WAIT_MS = 2_000;

/**
 * Sends `text` to the job `query` names and says in `out` that it reached it. The caller must be the project's
 * registered coordinator (NOT_COORDINATOR), asked first, so a call of any other process reads no job.
 */
export async function steerJobs(query: JobArgument, text: string, cwd: string, out: CommandText): Promise<void> {
	const coordinator = await registeredCoordinator(limenRoot(cwd));
	if (coordinator instanceof LimenError) {
		throw coordinator;
	}
	const message = text.trim();
	if (!message) {
		throw new Error("steer requires a message");
	}
	const target = await resolveJob(cwd, query, "control");
	out.line(`steered ${target.id} · ${await deliver(target, message)}`);
}

async function deliver(target: { readonly id: string; readonly jobDir: string }, message: string): Promise<string> {
	const { id, jobDir } = target;
	const record = await readRecord(jobDir);
	// A-028: the review hook delivers only Limen's notice before the timeout, so a steer would never reach the model.
	if (record?.role === "reviewer") {
		throw refused(
			"STEER_REVIEWER",
			`${id} is a review job, which takes no steer, only Limen's notice before its timeout; for another focus, start a new review with another brief (limen spawn reviewer FNNN --note "brief")`,
		);
	}
	if (record?.state !== "running") {
		throw new Error(`${id} is already ${record?.state ?? "missing"}; not steered`);
	}
	const pid = record.identity?.pid;
	if (!pid || !platform.processGroupAlive(pid)) {
		throw new Error(`${id} is not running; not steered`);
	}
	if (!(await waitForReady(jobDir))) {
		throw new Error(`steering is unavailable for ${id}; the worker extension is not loaded`);
	}
	return enqueueSteer(jobDir, "coordinator", message);
}

async function waitForReady(jobDir: string): Promise<boolean> {
	const deadline = Date.now() + READY_WAIT_MS;
	while (Date.now() <= deadline) {
		// The steering hook marks its inbox ready (hook/steering.ts), a receipt folder of the job.
		if (await textFile(`${jobDir}/steer/ready`)) {
			return true;
		}
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
	return false;
}
