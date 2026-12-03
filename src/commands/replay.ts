import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { replayHeld } from "../project/replaying.ts";

/**
 * `limen replay <branch>`: the registered coordinator puts the covered commits of a held branch back on `main` as new
 * commits, through the runner of T-38 (R-134).
 */
export const replayCommand = operationHandler(async function replayCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	return { next: null, text: await replayHeld(values.get("branch") ?? "", cwd, values.commandLine()) };
});
