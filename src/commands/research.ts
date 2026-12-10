import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { submitQuestion } from "../research/submission.ts";

/**
 * `limen research submit "<question>"`: the registered coordinator queues a question whose sources it names for the
 * research account, through the runner of T-38 (T-18, R-200). Nothing follows in this session, so `next` is null.
 */
export const researchSubmitCommand = operationHandler(async function researchSubmitCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	return { next: null, text: await submitQuestion(values.get("question") ?? "", cwd) };
});
