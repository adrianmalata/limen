import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { escalateTicket } from "../owner/escalation.ts";
import { recordedLine } from "../owner/questions.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen escalate <FNNN> --problem --tried --why --alternatives`: the registered coordinator's escalation of a ticket
 * that used its review rounds, in four checked parts, through the runner of T-38 (A-015 L3, T-05 3a, R-178). It prints
 * one line, since the communication hook shows the question's block with the owner channel's two actions that alone
 * close it to the owner as a chat entry after the reply (D-244 (7)), and names the question in `ids`.
 */
export const escalateCommand = operationHandler(async function escalateCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const { question } = await escalateTicket(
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
	return { next: null, ids: { question: question.id }, text: recordedLine(question.id) };
});
