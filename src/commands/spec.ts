// The commands of the spec group (T-18): `limen spec fix`, which writes the generated board (A-045, T-23).
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { fixSpec } from "../spec/spec-fix.ts";

/** `limen spec fix`: commits the board generated from the ticket folders, through the runner of T-38. */
export const specFixCommand = operationHandler(async function specFixCommand(
	_values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return fixSpec(cwd, out);
});
