import { startSpawn } from "../job/spawning.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen spawn`: starts one job from the command line, through the runner of T-38; its route comes from the routes file
 * (src/project/routes.ts), and its label from its record (src/job/label.ts, T-24), never a flag.
 */
export const spawnCommand = operationHandler(function spawnCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return startSpawn(
		{
			task: values.list("task"),
			branch: values.get("branch"),
			repo: values.get("repo"),
			role: values.get("role"),
			review: values.has("review"),
			base: values.get("base"),
			head: values.get("head"),
			taskFile: values.get("task-file"),
			prepare: values.get("prepare"),
			priority: values.get("priority"),
			extensions: values.list("extension"),
		},
		cwd,
		out,
		{ again: values.commandLine() },
	);
});
