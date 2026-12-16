import { operationHandler } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { initProject, initWorkspace } from "../project/setup.ts";

/**
 * `limen init`: sets up a project, or with `--drop-leftovers` removes the files Limen no longer reads, through the
 * runner of T-38.
 */
export const initCommand = operationHandler(async function initCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await initProject(cwd, values.has("drop-leftovers"), out, values.commandLine());
});

/** `limen workspace init`: sets up a folder outside Git whose child repositories its jobs work in, through the runner. */
export const workspaceInitCommand = operationHandler(async function workspaceInitCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await initWorkspace(cwd, out, values.commandLine());
});
