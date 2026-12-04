import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { answerNext, answerQuestion } from "../owner/question-changes.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen answer <Q-NNN> --source <path:line> --quote "<text>"`: the registered coordinator closes a question with a
 * quote that stands at that line of the published copy, through the runner of T-38 (T-05 (2), R-068). It starts
 * nothing; for a job's question its `next` continues the job with the answer.
 */
export const answerCommand = operationHandler(async function answerCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const input = {
		id: values.get("question") ?? "",
		source: values.get("source") ?? "",
		quote: values.get("quote") ?? "",
	};
	const answered = await answerQuestion(input, cwd, values.commandLine());
	const { question, answer, job } = answered;
	const at = `line ${answer.source.slice(answer.source.lastIndexOf(":") + 1)} of ${answer.source.slice(0, answer.source.lastIndexOf(":"))}`;
	const waits = job === undefined ? "" : `\nJob ${job} asked it; the next command continues the job with the answer.`;
	return {
		next: answerNext(answered),
		ids: { question: question.id },
		text: `${question.id} is closed: ${at} in the published copy at ${answer.commit.slice(0, 12)} holds the quote.${waits}`,
	};
});
