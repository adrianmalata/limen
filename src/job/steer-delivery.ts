// `limen steer`: a correction delivered to one running job, named by its id, through the job's steer inbox
// (src/job/steer-inbox.ts). Every job of the project is its coordinator's (A-033), so no form steers the jobs of one
// session: `--running` went with the subscriptions it read (R-132).
import { transport } from "../config.ts";
import type { CommandText } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { readRecord, textFile } from "./record.ts";
import { type JobArgument, resolveJob } from "./reference.ts";
import { enqueueSteer } from "./steer-inbox.ts";

const READY_WAIT_MS = 2_000;

/**
 * Sends `text` to the job `query` names and says in `out` that it reached it. A group member does not steer: its peers
 * get findings through `group share`.
 */
export async function steerJobs(query: JobArgument, text: string, cwd: string, out: CommandText): Promise<void> {
	if (transport("LIMEN_GROUP_ID")) {
		throw new Error("group peer messages are informational; use group share, not owner steering");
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
	return enqueueSteer(jobDir, message);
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
