import { landJob } from "../job/landing.ts";
import { jobArgument } from "../job/reference.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen land`: merges a done job onto the checked-out branch once its conditions hold, asking nothing (A-012), closes
 * its active tickets with their outcome.md, the note of `--note` in it, and cleans up after it, each a step its record
 * keeps, through the runner of T-38; run again, it goes on from the first step not recorded (R-103).
 */
export const landCommand = operationHandler(async function landCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	const request = {
		query: jobArgument(values),
		keepOpen: values.has("keep-open"),
		onto: values.get("onto"),
		note: values.get("note"),
		again: values.commandLine(),
		withoutNote: values.commandLine(["job", "onto", "keep-open"]),
	};
	await landJob(request, cwd, out);
});
