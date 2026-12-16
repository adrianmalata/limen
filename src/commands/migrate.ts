import { migrateProjectAt } from "../job/migration.ts";
import { operationHandler } from "../operation.ts";
import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/**
 * `limen migrate`: moves the job folders an older Limen wrote into `record.json` (D-057 (1)), then the tickets to the
 * narrow front matter in one commit (R-140), through the runner of T-38; `--dry-run` prints the same report and writes
 * nothing.
 */
export const migrateCommand = operationHandler(async function migrateCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	return migrateProjectAt(cwd, values.has("dry-run"), values.commandLine());
});
