import { runCriteria } from "../job/criteria-runs.ts";
import { jobArgument } from "../job/reference.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen criteria`: the runner of a done job's criteria run, which the job's end and the seat sweep start in the scope
 * the run names; it runs each Check and the project's gate at the job's tip, through the runner of T-38 (R-159).
 */
export const criteriaCommand = operationHandler(async function criteriaCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await runCriteria(cwd, jobArgument(values), out, values.commandLine());
});
