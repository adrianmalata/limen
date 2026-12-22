import { operationHandler } from "../operation.ts";
import type { Parsed } from "../parser.ts";
import { startCoordinator } from "../runtime/coordinator-start.ts";

/**
 * `limen start <project folder>`: the project's coordinator, by root's start tool in this process's place, through the
 * runner of T-38 (D-300 (2)); it never returns, since the tool ends the command.
 */
export const startCommand = operationHandler(async function startCommand(values: Parsed): Promise<never> {
	return startCoordinator(values.get("folder") ?? "");
});
