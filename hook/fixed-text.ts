import { readFileSync } from "node:fs";
import { join } from "node:path";
import { transport } from "../src/config.ts";
import { environmentError } from "../src/outcome.ts";
import { compactionResend, FIXED_FILE } from "../src/runtime/compaction.ts";
import {
	type PiApi,
	type PiContextEntry,
	type PiCustomMessage,
	piContext,
	piContextEntries,
	piEvent,
	recorded,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";
import { missingPath } from "../src/system-error.ts";

/** The custom type of the fixed text the hook sends again (T-16): a `limen-*` custom message, never a user message. */
const FIXED_TYPE = "limen-fixed-text";

/**
 * The fixed text of a job's task, which no context message holds (D-267 (3), A-086, z. 4): a group member's contract,
 * place and round, and a research run's role text. A compaction summarises the task away with the start of the
 * session's history, so the hook sends the text again on `session_compact`, as a hidden custom message of its own type,
 * with the options the context message's send takes (`compactionResend`, E-13), unless the context after the
 * compaction still holds that message. It reads the job folder's `fixed.md`, which the code that built the task wrote
 * beside it (src/runtime/compaction.ts), once, when Pi loads it at the session's start, before any run, as the
 * communication hook freezes `context.md`: the session's account can write its folder, and text a session wrote must
 * never reach a model as Limen's own message (R-220, V-5, A-008). A job folder with no `fixed.md` then, as every job's
 * but a group member's and a research run's, gets no handler; one that does not read fails the hook's load, which Pi
 * reports before the session's first run (T-01). Outside a job it registers nothing. It asks for no hook set
 * (`ownHooks`), which cannot tell a research run from a job, since the file is what it sends.
 */
export default function limenFixedText(pi: Pick<PiApi, "on" | "sendMessage">): void {
	markHookStart("fixed-text");
	const root = transport("LIMEN_CONTEXT_ROOT");
	const id = transport("LIMEN_JOB_ID");
	if (transport("LIMEN_JOB") !== "1" || !root || !id) {
		return;
	}
	const text = fixedText(join(root, ".limen", "jobs", id));
	if (text === undefined) {
		return;
	}
	const message: PiCustomMessage = { customType: FIXED_TYPE, content: text, display: false };
	const resend = compactionResend(pi);
	pi.on(
		"session_compact",
		recorded((raw: unknown, rawContext: unknown) => {
			const { willRetry } = piEvent("session_compact", raw);
			const context = piContext("session_compact", rawContext, ["sessionManager"]);
			if (piContextEntries("session_compact", context).some(isFixedText)) {
				return;
			}
			resend(message, willRetry);
		}),
	);
}

/** The text of `fixed.md` in `jobDir`; undefined when the folder holds none. FIXED_TEXT_UNREADABLE when it does not read. */
function fixedText(jobDir: string): string | undefined {
	const path = join(jobDir, FIXED_FILE);
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		throw environmentError("FIXED_TEXT_UNREADABLE", `the fixed text ${path} cannot be read: ${reason}`);
	}
}

/** Whether `entry` is the hook's message, which a compaction kept or the hook sent after an earlier one. */
function isFixedText(entry: PiContextEntry): boolean {
	return entry.type === "custom_message" && entry.customType === FIXED_TYPE;
}
