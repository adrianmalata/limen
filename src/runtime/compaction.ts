// What a session gets again after a Pi compaction, which summarises the start of its history away (A-086, z. 4): the
// communication hook sends its context message again, and the fixed-text hook the fixed text of its task, which Limen
// keeps in a file of the job's folder (R-220, D-267 (3)). Both send with the options of one function, `compactionResend`,
// so the two messages never come back with different options (T-25 (2)).
import { type PiApi, type PiCustomMessage, recorded } from "./pi-api.ts";

/**
 * The file of a job's folder, beside `context.md`, that holds the fixed text its task carries outside its context
 * message, which the fixed-text hook sends again after a compaction (D-267 (3)): a group member's packet but the round,
 * with a team's round as its task holds it, and a research run's role text, the judge's with the synthesis rule. The
 * code that builds the task writes it from the same functions, so the two cannot differ (T-25 (2)); no other job has
 * one.
 */
export const FIXED_FILE = "fixed.md";

/**
 * The send of a message again after a compaction removed it from the model's context, with no turn of its own (E-13,
 * D-114 (1)): `{ triggerTurn: false }` between a run's `agent_end` and its `agent_settled` when Pi does not retry the
 * turn, where Pi's default steer would start an extra turn; the default anywhere else, where it lands in the next
 * request, or while the session is idle is appended at once. It registers the handlers of the run's start, end and
 * settle that keep that window, so a hook calls it once, in its factory.
 */
export function compactionResend(
	pi: Pick<PiApi, "on" | "sendMessage">,
): (message: PiCustomMessage, willRetry: boolean) => void {
	// Between a run's agent_end and its agent_settled.
	let ending = false;
	// Pi continues a run with its queued messages in a new agent loop, so a loop's start ends the window of its agent_end.
	pi.on(
		"agent_start",
		recorded(() => {
			ending = false;
		}),
	);
	pi.on(
		"agent_end",
		recorded(() => {
			ending = true;
		}),
	);
	pi.on(
		"agent_settled",
		recorded(() => {
			ending = false;
		}),
	);
	return (message, willRetry) => {
		if (ending && !willRetry) {
			pi.sendMessage(message, { triggerTurn: false });
		} else {
			pi.sendMessage(message);
		}
	};
}
