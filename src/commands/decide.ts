import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { decideOwner, openedLine, recordedLine } from "../owner/decision-changes.ts";
import { answerNext } from "../owner/question-changes.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen decide --quote "<words>" "<decision>" --scope … --until …`: the registered coordinator records a decision the
 * owner gave in its current session, or supersedes or revokes one, through the runner of T-38 (A-034, T-42, R-072). It
 * prints the entry it wrote; nothing follows it. With `--answers Q-NNN` the decision is the owner's answer to that
 * question, which it closes (T-05 (3), R-180), and the ticket it opened to record the answer in docs/ (T-05 (4), R-074):
 * for a job's question its `next` continues the job with the answer.
 */
export const decideCommand = operationHandler(async function decideCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const input = {
		quote: values.get("quote") ?? "",
		decision: values.get("decision"),
		scope: values.get("scope"),
		until: values.get("until"),
		supersedes: values.get("supersedes"),
		revokes: values.get("revokes"),
		answers: values.get("answers"),
	};
	const { entry, answered } = await decideOwner(input, cwd, values.commandLine());
	if (answered === undefined) {
		return { next: null, text: recordedLine(entry) };
	}
	const { question, job, ticket } = answered;
	const waits = job === undefined ? "" : `\nJob ${job} asked it; the next command continues the job with the answer.`;
	return {
		next: answerNext(answered),
		ids: { question: question.id, ticket: ticket.code },
		text: `${recordedLine(entry)}\n${question.id} is closed by ${entry.id}.\n${openedLine(entry, ticket)}${waits}`,
	};
});
