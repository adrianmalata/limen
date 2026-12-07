import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { escalateTicket } from "../owner/escalation.ts";
import { ownerChannelLine, questionBlock } from "../owner/questions.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen escalate <FNNN> --problem --tried --why --alternatives`: the registered coordinator's escalation of a ticket
 * that used its review rounds, in four checked parts, through the runner of T-38 (A-015 L3, T-05 3a, R-178). It prints
 * the rendered question and the owner channel's two actions that alone close it, and names the question in `ids`.
 */
export const escalateCommand = operationHandler(async function escalateCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const { question, root } = await escalateTicket(
		{
			ticket: values.get("ticket") ?? "",
			problem: values.get("problem"),
			tried: values.get("tried"),
			why: values.get("why"),
			alternatives: values.get("alternatives"),
		},
		cwd,
		values.commandLine(),
	);
	const text = [
		...questionBlock(question),
		ownerChannelLine(root, question.id),
		`Only the owner closes ${question.id}, through the owner channel; Limen wakes you once the owner chose.`,
	].join("\n");
	return { next: null, ids: { question: question.id }, text };
});
