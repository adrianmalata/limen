import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { projectBoard } from "../spec/board-jobs.ts";

/** `limen board`: prints the generated board with each active ticket's jobs; it writes nothing (T-04). */
export async function boardCommand(_values: Parsed, cwd: string): Promise<Success> {
	return { next: null, text: await projectBoard(cwd) };
}
