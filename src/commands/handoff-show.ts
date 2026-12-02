import type { Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { limenRoot } from "../project/git.ts";
import { handoffView } from "../project/handoff-archive.ts";

/**
 * `limen handoff show`: the handoff note a previous coordinator session archived, the newest or the one named, which the
 * new session reads as the result of its own command, never as a message (A-009); `limen status` comes next.
 */
export async function handoffShowCommand(values: Parsed, cwd: string): Promise<Success> {
	return { next: "limen status", text: handoffView(limenRoot(cwd), values.get("name"), values.get("sha256")) };
}
