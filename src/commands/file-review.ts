import { fileReview } from "../job/filing.ts";
import { jobArgument } from "../job/reference.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen file-review`: the runner of a done review's filing, which the reviewer's end and the seat sweep start in the
 * scope the filing names; it files the verdict and the reply in the ticket's folder on `main`, through the runner of
 * T-38 (A-035, R-070).
 */
export const fileReviewCommand = operationHandler(async function fileReviewCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await fileReview(cwd, jobArgument(values), out, values.commandLine());
});
