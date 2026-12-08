import { jobArgument } from "../job/reference.ts";
import { stopJob } from "../job/stopping.ts";
import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen stop`: stops a running job with the reason given, or "stopped by request", through the runner of T-38; with
 * `--done`, the registered coordinator alone declares the job done, and the reason is required (A-032, R-186).
 */
export const stopCommand = operationHandler(async function stopCommand(values: Parsed, cwd: string): Promise<Success> {
	const doneBy = values.has("done") ? "coordinator" : undefined;
	const text = await stopJob(jobArgument(values), values.get("reason") ?? "", cwd, {}, values.commandLine(), doneBy);
	return { next: null, text };
});
