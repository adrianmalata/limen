import { refusedValue } from "../src/boundary.ts";
import { limitValue } from "../src/limit-registry.ts";
import { type Archive, writeArchive } from "../src/project/handoff-archive.ts";
import { limitCount, PLANT_LIMITS } from "../src/project/limits.ts";
import { ownHooks, sessionRoot } from "../src/runtime/hook-set.ts";
import {
	type PiApi,
	type PiCommandRunner,
	type PiSendOptions,
	type PiStartResult,
	type PiToolOutput,
	piCommandArgs,
	piCommandContext,
	piContext,
	piContextUsage,
	piEvent,
	piNewSession,
	piReplacedContext,
	piSessionFile,
	piToolInput,
	recorded,
	runOwnCommand,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";

/** The tool the coordinator hands its work over with, and the hook's own command that opens the new session. */
const TOOL = "handoff";
const COMMAND = "limen-handoff";
/** The place a refusal in the command or in the new session names (T-32 (4)). */
const PLACE = `command ${COMMAND}`;
/** The custom types of the new session's pointer and of the run's reminder (T-16). */
const POINTER_TYPE = "limen-handoff";
const REMINDER_TYPE = "limen-handoff-reminder";
/** How the pointer reaches the new session: a turn of its own, or after the run a wake started (E-16). */
const POINTER_SEND: PiSendOptions = { deliverAs: "followUp", triggerTurn: true };
/**
 * The handoff limit when `limits.json` sets no `handoffPercent`: the share of the window the owner set on 2026-11-10
 * (A-034).
 */
const HANDOFF_PERCENT = limitValue("handoff-percent");
/**
 * The points between two reminders after the limit (Decision 3): a mechanic, not a setting (T-03); with the window of
 * 1,000,000 tokens (E-8) a point is 10,000 tokens.
 */
const STEP = limitValue("handoff-step-percent");

/**
 * What the hook holds for its session: the archive the tool wrote that no settle took yet, the archive a settle passed
 * to the command, which Pi runs after that settle (E-20), and the highest threshold this session was reminded of.
 */
type HandoffState = { pending?: Archive | undefined; due?: Archive | undefined; reminded?: number | undefined };

/**
 * The coordinator's handoff (A-009, A-034, R-052): the session hands its work to a new one through its `handoff`
 * tool, with no trigger file a job could write. The tool archives the note (src/project/handoff-archive.ts); when the
 * turn settles, the hook runs its own command through the adapter's command function (D-180), since Pi gives a new
 * session only to a command; the command opens the new session on the current one's file, and the new session's one
 * message from the hook is a `limen-handoff` custom message that names the archive and the command that prints it
 * with its SHA-256, never the note, so the note arrives as a tool result framed as a previous session's notes, and a
 * replaced archive is refused by `limen handoff show`. Before each run past the limit of `limits.json`
 * (`handoffPercent`, the registry's `handoff-percent` when unset) and past every further `handoff-step-percent` points,
 * the run gets one reminder; a new session starts from the limit again. Only a coordinator holds the hook
 * (src/runtime/hook-set.ts).
 */
export default function limenHandoff(
	pi: Pick<PiApi, "on" | "registerTool" | "registerCommand"> & PiCommandRunner,
): void {
	markHookStart("handoff");
	if (!ownHooks(process.cwd()).includes("handoff")) {
		return;
	}
	const state: HandoffState = {};
	registerTool(pi, state);
	registerReminder(pi, state);
	registerSettle(pi, state);
	registerCommand(pi, state);
}

/** The tool's answer for `archive`: where the note is, and what comes when the turn ends (z. 11). */
function archived(archive: Archive): string {
	return [
		`The handoff note is archived at ${archive.path} (SHA-256 ${archive.sha256}).`,
		"A new session opens when this turn ends and reads it.",
		"Tell the owner in one line that the work moves to a new session, then end the turn.",
	].join(" ");
}

/**
 * The tool `handoff`: an empty note is an error result that names the field; otherwise it archives the note under the
 * session's root, which the limit is read from too (Decision 8), and holds the archive for the turn's settle. It writes
 * no other file of `.limen/`; a link at the archive's folder is BAD_DATA, and nothing is written.
 */
function registerTool(pi: Pick<PiApi, "registerTool">, state: HandoffState): void {
	pi.registerTool({
		name: TOOL,
		label: "Handoff",
		description:
			"Hand this coordinator's work to a new session when a handoff reminder asks, at a clean point: it archives the note, and the new session opens when this turn ends and reads it with limen handoff show.",
		parameters: {
			type: "object",
			properties: {
				note: {
					type: "string",
					description:
						"What is finished, what runs and which job has it, what waits on the owner, the decisions the owner gave in this conversation that no file holds yet, and the next step",
				},
			},
			required: ["note"],
		},
		execute: recorded(
			async (
				_toolCallId: string,
				params: unknown,
				_signal: unknown,
				_onUpdate: unknown,
				rawContext: unknown,
			): Promise<PiToolOutput> => {
				const { note } = piToolInput(TOOL, params);
				const context = piContext(`tool ${TOOL}`, rawContext, ["cwd"]);
				if (typeof note !== "string" || note.trim() === "") {
					throw refusedValue(`tool ${TOOL}`, { field: "note", expected: "the handoff note's text", got: note });
				}
				const archive = await writeArchive(sessionRoot(context.cwd), note);
				state.pending = archive;
				return { content: [{ type: "text", text: archived(archive) }], details: {} };
			},
		),
	});
}

/** The reminder of a run at `percent`, past `threshold`, the limit being `limit` (A-034; Decision 4 until R-072). */
function reminder(percent: number, threshold: number, limit: number): string {
	return [
		`The context is at ${Math.round(percent)}% of the window, past the handoff threshold of ${threshold}% (the limit ${limit}%, handoffPercent in ${PLANT_LIMITS}, then every ${STEP} points).`,
		"At the next clean point (the board and the tickets true, no edit half done), call the handoff tool with a note of what is finished, what runs and which job has it, what waits on the owner, the decisions the owner gave in this conversation that no file holds yet, and the next step.",
		"Then tell the owner in one line that the work moves to a new session, and end the turn.",
	].join("\n");
}

/**
 * The reminder: a run whose context is at or past the next threshold this session was not reminded of, the limit and
 * then every `STEP` points, gets one `limen-handoff-reminder` message; a run past several gets one, for the highest. A
 * session's start begins at the limit again. A `limits.json` that does not read ends the handler with
 * LIMITS_UNREADABLE, which Pi shows in the chat, and the run gets no reminder (Decision 9, T-01).
 */
function registerReminder(pi: Pick<PiApi, "on">, state: HandoffState): void {
	pi.on(
		"session_start",
		recorded((raw: unknown) => {
			piEvent("session_start", raw);
			state.reminded = undefined;
		}),
	);
	pi.on(
		"before_agent_start",
		recorded((raw: unknown, rawContext: unknown): PiStartResult | undefined => {
			piEvent("before_agent_start", raw);
			const context = piContext("before_agent_start", rawContext, ["cwd", "getContextUsage"]);
			const percent = piContextUsage("before_agent_start", context)?.percent;
			if (percent === null || percent === undefined) {
				return undefined;
			}
			const limit = limitCount("handoffPercent", HANDOFF_PERCENT, sessionRoot(context.cwd));
			const next = state.reminded === undefined ? limit : Math.max(limit, state.reminded + STEP);
			if (percent < next) {
				return undefined;
			}
			const threshold = next + Math.floor((percent - next) / STEP) * STEP;
			state.reminded = threshold;
			const content = reminder(percent, threshold, limit);
			return { message: { customType: REMINDER_TYPE, content, display: false } };
		}),
	);
}

/**
 * The turn's settle with an archive the tool wrote: the archive passes to the command, and the hook runs the command
 * once (D-180). A refusal of the command function, which it throws with its place and field, is written by `recorded`
 * where `limen status` reads it; the handoff is then dropped, its archive stays, and the next threshold reminds again
 * (Decision 9).
 */
function registerSettle(pi: Pick<PiApi, "on"> & PiCommandRunner, state: HandoffState): void {
	pi.on(
		"agent_settled",
		recorded(() => {
			const archive = state.pending;
			if (archive === undefined) {
				return;
			}
			state.pending = undefined;
			state.due = archive;
			try {
				runOwnCommand(pi, "agent_settled", COMMAND);
			} catch (error) {
				state.due = undefined;
				throw error;
			}
		}),
	);
}

/** The new session's one message from the hook: the previous session's file, the archive, and the commands to run. */
function pointer(archive: Archive, previous: string | undefined): string {
	return [
		`The previous coordinator session handed its work to this session: ${previous ?? "a session kept in no file"}.`,
		`Its handoff note is archived at ${archive.path}.`,
		`Read it with \`limen handoff show ${archive.name} --sha256 ${archive.sha256}\`, then run \`limen status\`.`,
	].join("\n");
}

/**
 * The command `limen-handoff`: with no archive held it tells the owner so and does nothing; otherwise it waits for the
 * session to be idle and opens a new session on the current one's file, whose start sends the pointer (T-16). A new
 * session that a handler cancelled leaves this one as it is: the owner is told, and the archive stays. Once the new
 * session opened, the old context is the replaced session's, so the command reads it no more.
 */
function registerCommand(pi: Pick<PiApi, "registerCommand">, state: HandoffState): void {
	pi.registerCommand(COMMAND, {
		description: "Open a new coordinator session that reads the handoff note the handoff tool archived",
		getArgumentCompletions: () => null,
		handler: recorded(async (rawArgs: unknown, rawContext: unknown) => {
			piCommandArgs(COMMAND, rawArgs);
			const context = piCommandContext(PLACE, rawContext, ["ui", "sessionManager"]);
			const archive = state.due ?? state.pending;
			state.due = undefined;
			state.pending = undefined;
			if (archive === undefined) {
				context.ui.notify(`${COMMAND}: no handoff is pending in this session; the handoff tool archives one`, "info");
				return;
			}
			await context.waitForIdle();
			const previous = piSessionFile(PLACE, context);
			const sendPointer = recorded(async (rawFresh: unknown) => {
				const fresh = piReplacedContext(PLACE, rawFresh);
				const message = { customType: POINTER_TYPE, content: pointer(archive, previous), display: true };
				await fresh.sendMessage(message, POINTER_SEND);
			});
			const parent = previous === undefined ? {} : { parentSession: previous };
			const opened = await piNewSession(PLACE, context, { ...parent, withSession: sendPointer });
			if (opened.cancelled) {
				context.ui.notify(
					`${COMMAND}: the new session was cancelled; the note stays archived at ${archive.path}, and the next handoff threshold reminds again`,
					"warning",
				);
			}
		}),
	});
}
