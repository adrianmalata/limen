import { jobArgument } from "../job/reference.ts";
import { steerJobs } from "../job/steer-delivery.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen steer`: the registered coordinator sends a correction to one running job, through the runner of T-38; the same
 * command line is the rerun a STATE_CHANGED names.
 */
export const steerCommand = operationHandler(async function steerCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await steerJobs(jobArgument(values), values.get("text") ?? "", cwd, out, values.commandLine());
});
