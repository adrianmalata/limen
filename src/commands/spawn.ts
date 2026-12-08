import { startSpawn } from "../job/spawning.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen spawn <role> <FNNN>|"task"`: starts one job from the command line, through the runner of T-38; a worker's or a
 * reviewer's ticket comes from its number (R-181), its route from the routes file (src/project/routes.ts), and its
 * label from its record (src/job/label.ts, T-24), never a flag.
 */
export const spawnCommand = operationHandler(function spawnCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return startSpawn(
		{
			line: { role: values.get("role") ?? "", words: values.list("subject") },
			task: [],
			seam: values.get("seam"),
			note: values.get("note"),
			branch: values.get("branch"),
			repo: values.get("repo"),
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
