import { startContinue } from "../job/continuation.ts";
import { jobArgument } from "../job/reference.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen continue`: resumes a finished job from the command line, through the runner of T-38, on its parent's recorded
 * route (A-030), which no flag changes, with the label its record gives it (src/job/label.ts, T-24).
 */
export const continueCommand = operationHandler(function continueCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return startContinue(
		{
			query: jobArgument(values),
			instruction: values.list("instruction"),
			priority: values.get("priority"),
			extensions: values.list("extension"),
		},
		cwd,
		out,
		undefined,
		values.commandLine(),
	);
});
