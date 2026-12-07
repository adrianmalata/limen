import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import { decideOwner, recordedLine } from "../owner/decisions.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen decide --quote "<words>" "<decision>" --scope … --until …`: the registered coordinator records a decision the
 * owner gave in its current session, or supersedes or revokes one, through the runner of T-38 (A-034, T-42, R-072).
 * It prints the entry it wrote; nothing follows it.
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
	};
	const entry = await decideOwner(input, cwd, values.commandLine());
	return { next: null, text: recordedLine(entry) };
});
