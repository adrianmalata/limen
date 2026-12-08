import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { type AskParts, askOwner } from "../owner/question-changes.ts";
import { recordedLine } from "../owner/questions.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen ask`: a worker's decision or the registered coordinator's decision or request to the owner, through the runner
 * of T-38 (T-05, T-15, R-068), the coordinator's with the open ticket `--ticket` names (R-145). A job reads that its
 * question is recorded and ends its turn; the coordinator reads one line, since the communication hook shows the
 * question's block to the owner as a chat entry after the reply and the coordinator gave its parts (D-244 (7)).
 */
export const askCommand = operationHandler(async function askCommand(values: Parsed, cwd: string): Promise<Success> {
	const parts: AskParts = {
		kind: values.get("kind") === "request" ? "request" : "decision",
		options: values.list("option"),
		ticket: values.get("ticket"),
		question: values.get("question"),
		know: values.get("know"),
		recommend: values.get("recommend"),
		because: values.get("because"),
		committed: values.get("committed"),
		blocked: values.get("blocked"),
		rule: values.get("rule"),
		need: values.get("need"),
		without: values.get("without"),
	};
	const { question, job } = await askOwner(parts, cwd, values.commandLine());
	const text =
		job === undefined
			? recordedLine(question.id)
			: `Question ${question.id} is recorded. End your turn; the job waits for the answer.`;
	return { next: null, ids: { question: question.id }, text };
});
