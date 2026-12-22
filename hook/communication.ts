import { readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { transport } from "../src/config.ts";
import { coordinatorProject, writeCoordinatorRefusal } from "../src/integrations/coordinator-refusals.ts";
import { type JobRecord, readRecordSync, recordSideFailure } from "../src/job/record.ts";
import { callWords, runsLimen, simpleCommands } from "../src/job/session-commands.ts";
import { ownerText } from "../src/job/usage.ts";
import { environmentError } from "../src/outcome.ts";
import { activeDecisions, decisionLine } from "../src/owner/decisions.ts";
import { ownerBlocks } from "../src/owner/questions.ts";
import { tryParse } from "../src/parser.ts";
import { catalogRates, pricesFile, updatePrices } from "../src/project/model-prices.ts";
import { moduleTitle } from "../src/project/modules.ts";
import { ownerParts, ticketPart } from "../src/project/owner-view.ts";
import { REGISTRY } from "../src/registry.ts";
import { compactionResend } from "../src/runtime/compaction.ts";
import {
	boundLines,
	boundText,
	CONTEXT_FILE,
	type ContextAudience,
	capabilitySection,
	changedSince,
	contextMessage,
	enabledModules,
	holdsSpecs,
	moduleFiles,
	packageName,
	packageSource,
	projectText,
	SPECS_REGISTER,
	STYLE_FILE,
	trimmedLines,
	VISION_FILE,
	withoutComments,
} from "../src/runtime/context-message.ts";
import { coordinatorAudience } from "../src/runtime/coordinator-session.ts";
import { sessionRoot } from "../src/runtime/hook-set.ts";
import { timerRefusal } from "../src/runtime/mistake-guard.ts";
import {
	type PiApi,
	type PiComponent,
	type PiContext,
	type PiContextEntry,
	type PiCustomMessage,
	type PiPart,
	type PiSessionEntry,
	type PiStartResult,
	type PiToolResultEvent,
	piBashInput,
	piContext,
	piContextEntries,
	piEntryData,
	piEvent,
	piModels,
	piSessionEntries,
	recorded,
} from "../src/runtime/pi-api.ts";
import { jobAudience } from "../src/runtime/roles.ts";
import { markHookStart, START_TIMES_TYPE, startTimes } from "../src/runtime/start-times.ts";
import { assistantStopReason } from "../src/runtime/stream.ts";
import { bestEffort, bestEffortSync, type SyncSideFailureSink } from "../src/side.ts";
import { BOARD } from "../src/spec/board.ts";
import { wrapped } from "../src/word-cut.ts";

/** The custom type of the context message (D-114 (1), T-16): a `limen-*` custom message, never a user message. */
const CONTEXT_TYPE = "limen-context";
/** The custom type of the turn cue and the name of its tag pair (D-134 (1)), a `limen-*` custom message as well. */
const CUE_TYPE = "limen-turn-cue";
/** The custom type and tag pair of the notice of the files changed since the context message was built (A-037). */
const NOTICE_TYPE = "limen-notice";
/** The custom type and tag pair of the coordinator's board digest (A-037, T-23). */
const BOARD_TYPE = "limen-board";
/** The custom type and tag pair of the coordinator's list of the owner's active decisions (A-034, R-179). */
const DECISIONS_TYPE = "limen-decisions";
/** The list's one line once no decision is active after an earlier list (R-179 Decision (2)). */
const NO_DECISIONS = "Owner decisions: none active.";
/** The custom type of the footer's chat entry (T-15 (5), D-244 (16)): a `limen-*` custom entry, which no model gets. */
const FOOTER_TYPE = "limen-footer";
/** The custom type of the chat entry of a question's block (T-15 (2)-(4), D-244 (8)). */
const QUESTION_TYPE = "limen-question";
/** The end of a notice's line after `changed <path>` (T-18, D-142 V-7 (a)). */
const NOTICE_END = "; the next session gets the new text";
/**
 * The end of a notice's line in the words of the release before (A-037's), which a session that started then can hold:
 * read as a notice for one release, so that no path is noticed twice in such a session; R-085 removes it.
 */
const OLD_NOTICE_END = ", new text from the next session";
/** The notice's line of one path starts with this word. */
const NOTICE_START = "changed ";
/** The digest's one line once the ticket part gives none after an earlier digest (R-191 Decision (3)). */
const NO_BOARD_DIGEST = `Board digest: none; the published ${BOARD} holds no Now or Next section.`;
/** The audience line of the coordinator's cue: it answers the owner in the owner's language (T-13). */
const OWNER_AUDIENCE = "Audience: owner. Answer in the language of the owner's last message.";
/** The audience line of a job's cue: every job writes for agents and records, in English (T-13). */
const AGENT_AUDIENCE = "Audience: agent. Plain technical English.";
// A styleguide heading that names one of these words applies only to files with the listed extensions.
const LANGUAGES: Readonly<Record<string, readonly string[]>> = {
	rust: ["rs"],
	typescript: ["ts", "tsx", "mts", "cts"],
	javascript: ["js", "jsx", "mjs", "cjs"],
	frontend: ["ts", "tsx", "js", "jsx", "css", "html", "svelte", "vue"],
	css: ["css", "scss"],
	swift: ["swift"],
	python: ["py"],
};

type ReminderKind = "specs" | "style" | "vision";
/** A reminder a tool result asks for: its kind, and the written file whose path picks the styleguide's sections. */
type Ask = { readonly kind: ReminderKind; readonly paths: readonly string[] };
type Section = { readonly title: string; readonly level: number; readonly start: number; readonly end: number };
/**
 * A guidance file as a reminder appends it: the name its header gives the file, the file's lines, which the header's
 * line numbers count, and whether it is a package text, whose source comments no model gets (T-09).
 */
type Guide = { readonly shown: string; readonly lines: readonly string[]; readonly packaged: boolean };

/** The header's name of each kind of guidance. */
const LABELS: Readonly<Record<ReminderKind, string>> = { specs: "Specs", style: "Styleguide", vision: "Vision" };
/** The vision is one section, which no path scopes. */
const VISION_ASK: Ask = { kind: "vision", paths: [] };
/** The registry's entry of `limen ticket new`, the one command that writes a planned ticket. */
const TICKET_NEW = REGISTRY.find((entry) => entry.name === "ticket new");

/**
 * Limen's standing text is the session's context message (A-086), which Pi's system prompt cannot carry under the
 * bridge (E-1): the hook sends it once, at the session's start, and again only after a compaction removed it from the
 * model's context, always the bytes the session holds (A-037). The per-turn note is a short cue that repeats no
 * register section: its audience line carries the language that the registers' rule names (T-13), then come the lines
 * that apply and the frame's anchor (A-077). After the cue a run gets the notice of the files changed since the
 * context message was built, and in the coordinator the board digest, then the list of the owner's active decisions
 * last, each only when the context the model holds lacks it (A-037, A-034, D-120). A tool result, the one message of a
 * role of its own (E-1), carries the text of the guidance that applies to what the call wrote, each section once until
 * a compaction or a new session start (A-041): the styleguide after a code edit, the specs register after an edit under
 * spec/, with the specs file of each module that is on, and the vision once a planned ticket is written (H-12). The
 * anchor and a package text's reminder come without the text's source comments, which are for its maintainers (T-09).
 * Every project file these read, the board's included, comes from the project's published copy, never from the
 * checkout a job can write, and a handler that finds no copy throws NO_PUBLISHED_COPY, which Pi reports as an extension
 * error (A-011 (a), D-181 (3), R-133); the owner's decisions are records of the project's `.limen/`, read where
 * `limen status` reads them (src/owner/decisions.ts). A Bash call that makes a timer, a crontab entry or an at job is
 * refused in every session (`refuseTimers`, T-42). After each run of the coordinator, and of no job, the owner's chat
 * gets the question blocks and the footer (`ownerEntries`, T-15).
 */
export default function limenCommunication(
	pi: Pick<PiApi, "on" | "sendMessage" | "appendEntry" | "registerEntryRenderer">,
): void {
	markHookStart("communication");
	let lastTouch: string | undefined;
	let lastFailure: string | undefined;
	pi.on(
		"before_agent_start",
		recorded((raw: unknown, rawContext: unknown) => {
			piEvent("before_agent_start", raw);
			const context = piContext("before_agent_start", rawContext, ["cwd"]);
			const root = sessionRoot(context.cwd);
			const job = transport("LIMEN_JOB") === "1";
			const touched = lastTouch;
			const failed = lastFailure;
			lastTouch = undefined;
			lastFailure = undefined;
			const cue = turnCue(root, job, touched, failed);
			return { message: { customType: CUE_TYPE, content: cue, display: false } };
		}),
	);
	afterCue(pi);
	pi.on(
		"message_end",
		recorded((raw: unknown) => {
			const { message } = piEvent("message_end", raw);
			if (message.role !== "assistant") {
				return;
			}
			lastFailure = assistantStopReason(message) || undefined;
		}),
	);
	/** The sections the reminders appended in this context, by `sectionKey`; a compaction summarises them away. */
	const shown = new Set<string>();
	// A session's start and a compaction give a new context, so the reminders start over with it.
	deliverContext(pi, () => shown.clear());
	pi.on(
		"tool_result",
		recorded((raw: unknown, rawContext: unknown) => {
			const event = piEvent("tool_result", raw);
			const context = piContext("tool_result", rawContext, ["cwd"]);
			if (event.isError) {
				return;
			}
			const asks = guidanceAsks(event);
			lastTouch = touchLine(event, asks) ?? lastTouch;
			const root = sessionRoot(context.cwd);
			const reminders = asks
				.filter((ask) => ask.kind !== "specs" || sessionHoldsSpecs())
				.flatMap((ask) => [
					reminder(shown, ask, root, context.cwd),
					...(ask.kind === "specs" ? moduleSpecsReminders(shown, root) : []),
				])
				.filter(Boolean);
			if (!reminders.length) {
				return;
			}
			// Pi drops the structured content of a result whose content a handler replaced alone (Pi 1.11.0's
			// core/extensions/types.d.ts:1160-1171), so the handler returns it beside the new content (R-043 Decision 10).
			const content = appendText(event.content, reminders.join("\n\n"));
			const { structuredContent } = event;
			return structuredContent === undefined ? { content } : { content, structuredContent };
		}),
	);
	refuseTimers(pi);
	if (transport("LIMEN_JOB") !== "1") {
		ownerEntries(pi);
	}
}

/**
 * The messages a run gets after its cue, each from a `before_agent_start` handler of its own: Pi collects each
 * handler's message in the order the handlers were registered, after the run's prompt, so the prompt ends with the cue,
 * then the notice, then the board digest, then the owner's decisions (D-120). None keeps state of its own: what the
 * model was told is what the session's compaction-aware context holds, so a `/reload` repeats nothing and a compaction
 * repeats what it summarised.
 */
function afterCue(pi: Pick<PiApi, "on">): void {
	for (const message of [changeNotice, boardDigest, decisionList]) {
		pi.on(
			"before_agent_start",
			recorded((raw: unknown, rawContext: unknown) => {
				piEvent("before_agent_start", raw);
				return message(piContext("before_agent_start", rawContext, ["cwd", "sessionManager"]));
			}),
		);
	}
}

/**
 * The owner's chat entries of a coordinator's session (T-15, T-16, D-244): after each `agent_end` of a run, first the
 * block of each question the owner is to see (`ownerBlocks`) whose text differs from the newest block entry of its
 * Q-NNN in the session's branch, then the footer, the owner parts since the owner's last message (`ownerText`), else
 * since the session's start, when its text differs from the newest footer entry of the branch. Both compare with the
 * branch, never with a variable of the hook, so a reload or a resume, whose branch holds the entries, repeats nothing,
 * and the order after a reply is the model's prose, the blocks, the footer. Pi keeps a custom entry out of the model's
 * context and draws it through the renderer registered for its type (E-24), so the coordinator never retypes a block.
 * The appends are a side channel of the run (T-01): a failure is kept in the refusal file of the coordinator's process,
 * which `limen status` names, while a guard's refusal of the branch is kept as `recorded` keeps one (T-32 (4)).
 */
function ownerEntries(pi: Pick<PiApi, "on" | "appendEntry" | "registerEntryRenderer">): void {
	for (const customType of [QUESTION_TYPE, FOOTER_TYPE]) {
		pi.registerEntryRenderer(customType, (entry) =>
			textComponent(piEntryData(`entry ${customType}`, entry, "entry").text),
		);
	}
	pi.on(
		"agent_end",
		recorded(async (_raw: unknown, rawContext: unknown) => {
			const context = piContext("agent_end", rawContext, ["cwd", "sessionManager"]);
			const held = heldEntries(piSessionEntries("agent_end", context));
			const failures: ChannelFailure[] = [];
			await bestEffort(channelSink(failures, FOOTER), FOOTER.channel, () =>
				appendOwnerEntries(pi, sessionRoot(context.cwd), held),
			);
			return failures.length === 0 ? undefined : keepFailures(context.cwd, failures, "agent_end");
		}),
	);
}

/**
 * What the session's branch holds of the owner's entries: the start of the footer's Done window, and the text of the
 * newest footer entry and of each question's newest block entry, by its number.
 */
type HeldEntries = {
	readonly since: number;
	readonly footer: string | undefined;
	readonly blocks: ReadonlyMap<string, string>;
};

/**
 * What `branch`, the session's branch from its first entry, holds of the owner's entries (`HeldEntries`). The Done window
 * starts at the owner's last message, by the one rule of an owner message (T-16), else at the branch's first entry, the
 * session's start, else now. Each footer or block entry is read through the adapter's guard, which names it by its
 * index (T-32 (4)).
 */
function heldEntries(branch: readonly PiSessionEntry[]): HeldEntries {
	let owner: string | undefined;
	let footer: string | undefined;
	const blocks = new Map<string, string>();
	for (const [index, entry] of branch.entries()) {
		if (entry.type === "message" && entry.message !== undefined && ownerText(entry.message) !== undefined) {
			owner = entry.timestamp;
		}
		if (entry.type === "custom" && (entry.customType === FOOTER_TYPE || entry.customType === QUESTION_TYPE)) {
			const data = piEntryData("agent_end", entry, `context.sessionManager.getBranch().${index}`);
			if (entry.customType === FOOTER_TYPE) {
				footer = data.text;
			} else if (data.id !== undefined) {
				blocks.set(data.id, data.text);
			}
		}
	}
	const since = Date.parse(owner ?? branch[0]?.timestamp ?? "");
	return { since: Number.isFinite(since) ? since : Date.now(), footer, blocks };
}

/**
 * Appends to the session the block entry of each question of the project at `root` that the owner is to see since
 * `held.since` and whose text the branch's newest block of its number does not hold, then the footer when the branch's
 * newest footer holds another text.
 */
async function appendOwnerEntries(pi: Pick<PiApi, "appendEntry">, root: string, held: HeldEntries): Promise<void> {
	for (const block of await ownerBlocks(root, held.since)) {
		if (held.blocks.get(block.id) !== block.text) {
			pi.appendEntry(QUESTION_TYPE, { id: block.id, text: block.text });
		}
	}
	const footer = (await ownerParts(root, { since: held.since })).join("\n");
	if (footer !== held.footer) {
		pi.appendEntry(FOOTER_TYPE, { text: footer });
	}
}

/**
 * What draws `text` in the chat: each of its lines within the width Pi gives, the rest of a longer line on the next
 * ones, 4 spaces deeper than its own indent (`wrapped`), so no line passes the chat's edge.
 */
function textComponent(text: string): PiComponent {
	return {
		render: (width) =>
			text.split("\n").flatMap((line) => {
				const indent = /^ */.exec(line)?.[0] ?? "";
				return wrapped(line.slice(indent.length), indent, Math.max(1, width));
			}),
		invalidate() {
			// Each draw builds its lines from the entry's text, so there is no cache to reset.
		},
	};
}

/**
 * T-42's mistake guard (src/runtime/mistake-guard.ts): no session makes a timer, a crontab entry or an at job, whose
 * work would run later outside every check (A-025, z. 16), and this is the one hook both kinds of session load
 * (src/runtime/hook-set.ts). It is no boundary (A-029, z. 14): it reads the call's text, so `bash -c "crontab -l"`
 * passes, and the seat sweep reports what a session made anyway. Pi runs no blocked call and gives the reason to the
 * model as the call's error result in the same run (z. 12). It reads the command through the adapter's guard, as the
 * wake hook's sleep guard does, so a bash input whose command is no string is refused as BAD_DATA, never passed over
 * (T-32 (4)).
 */
function refuseTimers(pi: Pick<PiApi, "on">): void {
	pi.on(
		"tool_call",
		recorded((raw: unknown) => {
			const event = piEvent("tool_call", raw);
			const reason = event.toolName === "bash" ? timerRefusal(piBashInput(event).command) : undefined;
			return reason === undefined ? undefined : { block: true, reason };
		}),
	);
}

/**
 * The model keeps Limen's standing text only while the session's context holds the context message, so the hook sends
 * the bytes the session holds once at its start and again after a compaction removed them, with no turn of its own; the
 * options of the start's send follow D-114 (1), and those after a compaction come from the one function the fixed-text
 * hook takes them from too (`compactionResend`, E-13, T-25 (2)). Each handler calls `forget` first. At Pi's start, the
 * one start of a new process, the session's start first appends the start's times (A-107), so that the entry's own time
 * is the session's start as this hook sees it and comes before its message; after its message it copies the catalog's
 * prices into the seat's price file (`capturePrices`, R-129). Both are side channels, so a failure of either is kept once
 * the message is sent (`keepFailures`, T-01) and never stops the start; a start that fails before its message keeps
 * none, since its own error reaches Pi.
 */
function deliverContext(pi: Pick<PiApi, "on" | "sendMessage" | "appendEntry">, forget: () => void): void {
	// The context message this session holds.
	let frozen: PiCustomMessage | undefined;
	const resend = compactionResend(pi);
	pi.on(
		"session_start",
		recorded((raw: unknown, rawContext: unknown) => {
			forget();
			const { reason } = piEvent("session_start", raw);
			const context = piContext("session_start", rawContext, ["cwd", "sessionManager"]);
			const failures: ChannelFailure[] = [];
			if (reason === "startup") {
				sideWork(failures, START_TIMES, () => pi.appendEntry(START_TIMES_TYPE, startTimes()));
			}
			const held = heldContext(piContextEntries("session_start", context));
			frozen = contextOf(held ?? startingContext(context));
			if (held === undefined) {
				pi.sendMessage(frozen);
			}
			sideWork(failures, PRICES, () => capturePrices(rawContext));
			return failures.length === 0 ? undefined : keepFailures(context.cwd, failures, "session_start");
		}),
	);
	pi.on(
		"session_compact",
		recorded((raw: unknown, rawContext: unknown) => {
			forget();
			const { willRetry } = piEvent("session_compact", raw);
			if (frozen === undefined) {
				return;
			}
			const context = piContext("session_compact", rawContext, ["sessionManager"]);
			if (heldContext(piContextEntries("session_compact", context)) !== undefined) {
				return;
			}
			resend(frozen, willRetry);
		}),
	);
}

/** The provider whose catalog rates the seat's price file keeps: Anthropic's, whose models the bridge serves. */
const PRICED_PROVIDER = "anthropic";

/**
 * A side channel of a session's start or of a run's end (T-01): the name a job's record and log give its failure, the
 * field a coordinator's refusal file names, what its failure's message says was lost, and the code of the error that
 * goes on to Pi when its failure cannot be kept.
 */
type SideChannel = {
	readonly channel: string;
	readonly field: string;
	readonly lost: string;
	readonly code: string;
};
/** The price capture (`capturePrices`, R-129). */
const PRICES: SideChannel = {
	channel: "prices",
	field: "context.modelRegistry",
	lost: "the model prices were not recorded",
	code: "PRICES_NOT_RECORDED",
};
/** The entry of the start's times (src/runtime/start-times.ts, A-107). */
const START_TIMES: SideChannel = {
	channel: "start-times",
	field: "pi.appendEntry",
	lost: "the start times were not recorded",
	code: "START_TIMES_NOT_RECORDED",
};
/** The question blocks and the footer of a coordinator's run (`ownerEntries`, R-073). */
const FOOTER: SideChannel = {
	channel: "footer",
	field: "pi.appendEntry",
	lost: "the question blocks and the footer were not appended",
	code: "FOOTER_NOT_APPENDED",
};
/** The failure of a side channel, with the message `limen status` shows. */
type ChannelFailure = { readonly channel: SideChannel; readonly message: string };
/** The event whose handler ran a side channel, which a coordinator's refusal file names. */
type SideEvent = "session_start" | "agent_end";

/** The failure of the side channel `channel` from what its work threw, `error`. */
function channelFailure(channel: SideChannel, error: unknown): ChannelFailure {
	return { channel, message: `${channel.lost}: ${error instanceof Error ? error.message : String(error)}` };
}

/** The sink that adds a failure of the side channel `channel` to `failures` (`channelFailure`), for a handler to keep. */
function channelSink(failures: ChannelFailure[], channel: SideChannel): SyncSideFailureSink {
	return {
		add: ({ error }) => {
			failures.push(channelFailure(channel, error));
		},
	};
}

/**
 * Runs `work`, the work of the side channel `channel`, through `bestEffortSync`, which adds its failure to `failures`
 * instead of throwing it, a guard's refusal included, which as a refusal would end a job `failed` (T-01, T-32 (4)).
 */
function sideWork(failures: ChannelFailure[], channel: SideChannel, work: () => void): void {
	bestEffortSync(channelSink(failures, channel), channel.channel, work);
}

/**
 * Copies the rates of Pi's catalog for Anthropic's models into the seat's price file when they differ from the file's
 * (R-129, D-178 (5)), so that `limen show` and `limen stats`, which load no Pi package, can price each turn. It runs at
 * every session start of the coordinator and of a job, both of which load this hook, synchronously, so the session's
 * first run finds the file written; a registry of another shape throws the guard's refusal.
 */
function capturePrices(rawContext: unknown): void {
	const context = piContext("session_start", rawContext, ["modelRegistry"]);
	updatePrices(pricesFile(), catalogRates(piModels("session_start", context, PRICED_PROVIDER)), new Date());
}

/**
 * Keeps each of `failures` (T-01) where `limen status` names it, in their order: in a job, in its record's side
 * failures and its log; in a coordinator's session, in the refusal file of its process (T-32 (4)). A failure with no
 * such place, or whose keeping fails, goes on to Pi as a new error, which Pi reports in the session's chat and which
 * the session outlives; never as a guard's refusal, which in a job would end it `failed`.
 */
async function keepFailures(cwd: string, failures: readonly ChannelFailure[], event: SideEvent): Promise<void> {
	for (const failure of failures) {
		await keptFailure(cwd, failure, event).catch((cause: unknown) => {
			const reason = cause instanceof Error ? cause.message : String(cause);
			throw environmentError(failure.channel.code, `${failure.message}; the failure could not be kept: ${reason}`);
		});
	}
}

/** Writes `failure` of the handler of `event` where `limen status` names it, or rejects with why it cannot. */
async function keptFailure(cwd: string, { channel, message }: ChannelFailure, event: SideEvent): Promise<void> {
	const at = new Date().toISOString();
	if (transport("LIMEN_JOB") !== "1") {
		if (coordinatorProject(cwd) === undefined) {
			throw environmentError(channel.code, `${cwd} is in no project of Limen`);
		}
		await writeCoordinatorRefusal(cwd, { event, field: channel.field, message, at });
		return;
	}
	const [root, id] = [transport("LIMEN_CONTEXT_ROOT"), transport("LIMEN_JOB_ID")];
	if (!(root && id)) {
		throw environmentError(channel.code, "the job's environment names no job folder");
	}
	await recordSideFailure(join(root, ".limen", "jobs", id), { channel: channel.channel, message, at });
}

/** The context message as the hook sends it: hidden from the owner's chat, which the model still gets (E-11). */
function contextOf(content: string): PiCustomMessage {
	return { customType: CONTEXT_TYPE, content, display: false };
}

/** The content of the context message the session's compaction-aware context holds; undefined when it holds none. */
function heldContext(entries: readonly PiContextEntry[]): string | undefined {
	const entry = entries.find((one) => isCustom(one, CONTEXT_TYPE));
	return entry === undefined ? undefined : contentText(entry);
}

/** Whether `entry` is a custom message of the type `customType`, one a hook sent or returned. */
function isCustom(entry: PiContextEntry, customType: string): boolean {
	return entry.type === "custom_message" && entry.customType === customType;
}

/** The text of a custom message entry: its string, or its text parts joined by a line break. */
function contentText(entry: PiContextEntry): string {
	const content = entry.content ?? "";
	return typeof content === "string"
		? content
		: content.flatMap((part) => (part.type === "text" ? [part.text ?? ""] : [])).join("\n");
}

/** `lines` between the opening and the closing tag of `type`, one per line, as the cue's (D-114 (3)). */
function tagPair(type: string, lines: readonly string[]): string {
	return [`<${type}>`, ...lines, `</${type}>`].join("\n");
}

/** A hidden custom message of `customType` that a `before_agent_start` handler returns with the run (D-120, E-11). */
function withRun(customType: string, content: string): PiStartResult {
	return { message: { customType, content, display: false } };
}

/**
 * The run's notice of the files changed since the session's context message was built (A-037, A-079), in the
 * coordinator's session and in a job's: the paths whose part of the message the context holds differs from the
 * part built now, less every path a notice in that context already names, one line each; none when the context holds
 * no message or no path is left. A continuation's context holds its parent's message, so its first run names every
 * file changed since the parent's creation, and the parent's notices, which its copied context holds, not again.
 */
function changeNotice(context: Pick<PiContext, "cwd" | "sessionManager">): PiStartResult | undefined {
	const entries = piContextEntries("before_agent_start", context);
	const frozen = heldContext(entries);
	if (frozen === undefined) {
		return undefined;
	}
	const root = sessionRoot(context.cwd);
	const named = new Set(entries.flatMap(noticedPaths));
	const paths = changedSince(frozen, root, sessionAudience(root)).filter((path) => !named.has(path));
	if (!paths.length) {
		return undefined;
	}
	const lines = paths.map((path) => `${NOTICE_START}${path}${NOTICE_END}`);
	return withRun(NOTICE_TYPE, tagPair(NOTICE_TYPE, lines));
}

/** The paths a notice entry names, one per line of `changeNotice`'s form, in its words or the old; none for another entry. */
function noticedPaths(entry: PiContextEntry): string[] {
	if (!isCustom(entry, NOTICE_TYPE)) {
		return [];
	}
	return contentText(entry)
		.split("\n")
		.flatMap((line) => {
			const end = [NOTICE_END, OLD_NOTICE_END].find((words) => line.endsWith(words));
			return line.startsWith(NOTICE_START) && end ? [line.slice(NOTICE_START.length, -end.length)] : [];
		});
}

/**
 * The audience whose message this session holds: the coordinator (`coordinatorAudience`,
 * src/runtime/coordinator-session.ts), or a job, built from its record by the function its creation used
 * (`jobAudience`, src/runtime/roles.ts).
 */
function sessionAudience(root: string): ContextAudience {
	if (transport("LIMEN_JOB") !== "1") {
		return coordinatorAudience();
	}
	const record = sessionRecord(root);
	const job = { role: record?.role, provider: record?.route.provider, model: record?.route.model };
	return jobAudience(root, job, "record");
}

/** The record of this job session's job in the project at `root`; undefined when its folder holds none. */
function sessionRecord(root: string): JobRecord | undefined {
	return readRecordSync(join(root, ".limen", "jobs", transport("LIMEN_JOB_ID") ?? ""));
}

/**
 * The coordinator's board digest (A-037, T-23): the ticket part of the module that renders `limen status`'s owner parts
 * and the footer (`ticketPart`, src/project/owner-view.ts, T-37 (3)), the Now and Next of the published board, under one
 * heading within the line bound, which says what it cut, in its tag pair. It is returned with the run when the context
 * holds no digest or its last one has another text (T-15's text comparison), so a session's first run gets it, an
 * unchanged board sends nothing, a board's change reaches it once published, and after a compaction that summarised it,
 * it comes again. Once the ticket part gives no line, a context that holds an earlier digest gets one line that says
 * so, by the same comparison, so it comes once and the model does not keep a digest that no longer holds; a context
 * that holds none gets nothing (R-191 Decision (3)). None in a job.
 */
function boardDigest(context: Pick<PiContext, "cwd" | "sessionManager">): PiStartResult | undefined {
	if (transport("LIMEN_JOB") === "1") {
		return undefined;
	}
	const part = ticketPart(sessionRoot(context.cwd));
	const last = piContextEntries("before_agent_start", context).findLast((entry) => isCustom(entry, BOARD_TYPE));
	if (part.length === 0 && last === undefined) {
		return undefined;
	}
	const text = part.length === 0 ? NO_BOARD_DIGEST : boundText(part.join("\n"), BOARD, "Board digest");
	const content = tagPair(BOARD_TYPE, [text]);
	return last !== undefined && contentText(last) === content ? undefined : withRun(BOARD_TYPE, content);
}

/**
 * The coordinator's list of the owner's active decisions (A-034, T-42 (2), R-179): the whole line of each active entry
 * (`decisionLine`) under a header that counts them, in its tag pair, returned with the run when the context holds no
 * list or its last one has another text (T-15's text comparison, D-120), so a session's first run gets it, an unchanged
 * list sends nothing, each change sends the new one, and after a compaction that summarised it, it comes again. Once no
 * decision is active, a context that holds an earlier list gets one line that says so, so the model does not keep a
 * list that ended (R-179 Decision (2)); a context that holds none gets nothing. None in a job, whose task holds its
 * ticket's decisions from its spawn (src/job/spawning.ts).
 */
async function decisionList(context: Pick<PiContext, "cwd" | "sessionManager">): Promise<PiStartResult | undefined> {
	if (transport("LIMEN_JOB") === "1") {
		return undefined;
	}
	const active = await activeDecisions(sessionRoot(context.cwd));
	const last = piContextEntries("before_agent_start", context).findLast((entry) => isCustom(entry, DECISIONS_TYPE));
	if (active.length === 0 && last === undefined) {
		return undefined;
	}
	const header = `Owner decisions (${active.length} active):`;
	const lines = active.length === 0 ? [NO_DECISIONS] : [header, ...active.map(decisionLine)];
	const content = tagPair(DECISIONS_TYPE, lines);
	return last !== undefined && contentText(last) === content ? undefined : withRun(DECISIONS_TYPE, content);
}

/**
 * The message a session without one starts with: the coordinator's, built from the package and the project's files,
 * or a job's, which its creation saved in the job's folder (A-079); the wrapper starts no engine without that file.
 */
function startingContext(context: Pick<PiContext, "cwd">): string {
	const root = sessionRoot(context.cwd);
	if (transport("LIMEN_JOB") !== "1") {
		return contextMessage(root, coordinatorAudience());
	}
	return readFileSync(join(root, ".limen", "jobs", transport("LIMEN_JOB_ID") ?? "", CONTEXT_FILE), "utf8");
}

/**
 * The run's cue (A-077): the context message holds the standing text, so the cue holds the audience line, which names
 * the reply's language (T-13), then each line that applies (the last turn's failure, a job's ticket, the file the last
 * turn touched), then the capability frame's anchor (A-043), one line each. No line counts the board's length, since
 * the generator bounds it (T-23, R-066 Change 7).
 */
function turnCue(root: string, job: boolean, lastTouch: string | undefined, failed: string | undefined): string {
	const lines = [
		job ? AGENT_AUDIENCE : OWNER_AUDIENCE,
		failed ? `Last turn failed (${failed}).` : "",
		job ? ticketLine(root) : "",
		lastTouch ?? "",
		capabilitySection("Cue"),
	].filter(Boolean);
	return tagPair(CUE_TYPE, lines);
}

/** The cue's line on the job's ticket; "" for a job of no ticket. */
function ticketLine(root: string): string {
	const ticket = jobTicket(root);
	return ticket ? `Ticket: ${ticket}` : "";
}

/**
 * The ticket the record of the session's job in the project at `root` holds, which its spawn takes from the ticket's
 * number, never from its task's text (R-181); "" for a job of no ticket or no record.
 */
function jobTicket(root: string): string {
	const id = transport("LIMEN_JOB_ID")?.trim();
	if (!id) {
		return "";
	}
	return readRecordSync(join(root, ".limen/jobs", id))?.ticket ?? "";
}

/**
 * The reminders a tool result asks for. A write or an edit names one file, which `toolPath` reads: under spec/ it asks
 * for the specs register, as code for the styleguide, and in spec/features/planned/ for the vision too. A Bash command
 * asks for the vision when it creates a planned ticket (H-12).
 */
function guidanceAsks(event: PiToolResultEvent): readonly Ask[] {
	const name = event.toolName;
	if (name === "write" || name === "edit") {
		const path = toolPath(event);
		const asks: Ask[] = [
			{ kind: "specs", paths: isSpecPath(path) ? [path] : [] },
			{ kind: "style", paths: !isSpecPath(path) && isCodePath(path) ? [path] : [] },
		];
		return [...asks.filter((ask) => ask.paths.length), ...(isPlannedPath(path) ? [VISION_ASK] : [])];
	}
	if ((name === "bash" || name === "powershell") && createsPlannedTicket(stringField(event.input, "command"))) {
		return [VISION_ASK];
	}
	return [];
}

/** The cue's line on the file the last write or edit touched under spec/ or in code; undefined for any other call. */
function touchLine(event: PiToolResultEvent, asks: readonly Ask[]): string | undefined {
	const paths = asks.flatMap((ask) => ask.paths);
	return paths.length ? `Last turn ${event.toolName === "edit" ? "edited" : "wrote"} ${paths.join(", ")}.` : undefined;
}

function toolPath(event: PiToolResultEvent): string {
	return stringField(event.input, "path") || stringField(event.input, "file_path");
}

function stringField(input: Readonly<Record<string, unknown>>, key: string): string {
	const value = input[key];
	return typeof value === "string" ? value : "";
}

function posixPath(path: string): string {
	return path.replaceAll("\\", "/");
}

function isSpecPath(path: string): boolean {
	return /(?:^|\/)spec\//.test(posixPath(path));
}

function isPlannedPath(path: string): boolean {
	return /(?:^|\/)spec\/features\/planned\//.test(posixPath(path));
}

function isCodePath(path: string): boolean {
	if (!path || /^[a-z][\w+.-]*:\/\//i.test(path)) {
		return false;
	}
	return !/\.md$/i.test(posixPath(path));
}

/**
 * `limen ticket new` writes spec/features/planned/FNNN-…/ticket.md (src/spec/ticket-folders.ts); a command that makes,
 * copies or moves a file names that folder itself. The command is read as its simple commands through
 * `simpleCommands`, the one reader of a shell call (T-25 (1)), and one whose first word is `limen` or a path ending in
 * `/limen` is a limen call (`runsLimen`), so a folder named limen in an argument is none.
 * A command that holds a limen call writes a ticket only when one of its limen calls is `limen ticket new` as the
 * registry's parser reads its words (`writesTicket`); any other limen call writes none, whatever its arguments name (a
 * spawn's note, H-12). A line end so ends a call as `;` does, and a quoted text in a call is that call's argument
 * (R-043 Open points 6 and 7).
 */
function createsPlannedTicket(command: string): boolean {
	const calls = simpleCommands(command).filter(runsLimen);
	if (calls.length) {
		return calls.some(writesTicket);
	}
	return /\b(?:mkdir|cp|mv|touch|install)\b/.test(command) && /spec\/features\/planned\//.test(command);
}

/**
 * Whether the limen call `call` writes a ticket: its words after `limen` are `ticket new` and the rest parse by that
 * entry's schema in the registry (T-19, R-115 OP 1), so a call the parser refuses, a removed `--lane` among them
 * (R-065 Change 9), or one that asks for the help writes none.
 */
function writesTicket(call: string): boolean {
	const [, group, name, ...rest] = callWords(call);
	return TICKET_NEW !== undefined && group === "ticket" && name === "new" && tryParse(TICKET_NEW, rest) !== undefined;
}

/** Whether this session's context message holds the specs register (A-038): a coordinator's, and no job's. */
function sessionHoldsSpecs(): boolean {
	return holdsSpecs({ session: transport("LIMEN_JOB") === "1" ? "job" : "coordinator" });
}

/**
 * The reminder of `ask`: the sections of its guidance that apply and that no reminder appended in this context yet,
 * which it marks as appended; "" when none is left, or when the project holds no such guidance file.
 */
function reminder(shown: Set<string>, ask: Ask, root: string, cwd: string): string {
	const guide = guidance(ask.kind, root);
	const files = ask.paths.map((path) => projectPath(cwd, path)).filter(Boolean);
	if (!guide || (ask.kind === "style" && !files.length)) {
		return "";
	}
	const sections = applicableSections(ask.kind, markdownSections(guide.lines), files);
	const fresh = sections.filter((section) => !shown.has(sectionKey(ask.kind, section)));
	for (const section of fresh) {
		shown.add(sectionKey(ask.kind, section));
	}
	return fresh.length ? reminderText(ask.kind, guide, fresh) : "";
}

/**
 * The specs files of the modules on in the project at `root` that no reminder appended in this context yet, each after
 * its header line, which it marks as appended: the files the context message holds right after the specs register
 * (src/runtime/context-message.ts), so the reminder after an edit under spec/ is whole too (R-044 Decision 19 F2).
 */
function moduleSpecsReminders(shown: Set<string>, root: string): string[] {
	return moduleFiles(basename(SPECS_REGISTER), enabledModules(root)).flatMap(({ module, path }) => {
		const guide = guideOf(packageName(path), packageSource(path), true);
		const key = `specs:${path}`;
		if (!guide || shown.has(key)) {
			return [];
		}
		shown.add(key);
		const lines = trimmedLines(guide.lines.join("\n"));
		const header = `[limen] ${moduleTitle(module)} (${guide.shown} lines 1-${lines.length}): check this edit against these rules.`;
		return [`${header}\n${guideText(guide, lines)}`];
	});
}

/** A section by its guidance, its first line and its title: what one reminder appended. */
function sectionKey(kind: ReminderKind, section: Section): string {
	return `${kind}:${section.start}:${section.title}`;
}

/** The path from the project root, or "" for a file outside it. */
function projectPath(cwd: string, path: string): string {
	const file = posixPath(relative(cwd, resolve(cwd, path)));
	return file.startsWith("../") || isAbsolute(file) ? "" : file;
}

/**
 * The guidance file of `kind`, read when the tool result is built through the readers each role's context message reads
 * it with (T-25 (1)): the package's specs register (A-039), or the styleguide or vision of the project's published copy
 * (`projectText`, A-011 (a)), each named as the message names it; undefined for a project file that is missing or holds
 * no text, and for a register that holds no line beyond its source comments (`guideOf`), each of which the message
 * leaves out. The edited path is still matched against the worktree (`projectPath`).
 */
function guidance(kind: ReminderKind, root: string): Guide | undefined {
	if (kind === "specs") {
		return guideOf(packageName(SPECS_REGISTER), packageSource(SPECS_REGISTER), true);
	}
	const path = kind === "style" ? STYLE_FILE : VISION_FILE;
	const text = projectText(root, path);
	return text === undefined ? undefined : guideOf(path, text, false);
}

/**
 * The guide named `shown` with the lines of `text`; undefined when it holds no line. A package text is judged on its
 * text without source comments (`withoutComments`), as the context message leaves out a package part with no line
 * (src/runtime/context-message.ts), so the specs register or a module's specs file that holds only its source comments
 * gives no reminder and no header; a project file is judged on its text as the project wrote it (R-046 Open point 8).
 */
function guideOf(shown: string, text: string, packaged: boolean): Guide | undefined {
	const lines = text.replaceAll("\r\n", "\n").trimEnd().split("\n");
	return trimmedLines(packaged ? withoutComments(text) : text).length ? { shown, lines, packaged } : undefined;
}

/**
 * The text a reminder appends of `lines`, lines of `guide`: a package text's without its source comments (T-09), a
 * project file's as the project wrote it, within the bound of each part of the context message (T-10).
 */
function guideText(guide: Guide, lines: readonly string[]): string {
	const text = lines.join("\n");
	return boundLines(trimmedLines(guide.packaged ? withoutComments(text) : text), guide.shown);
}

function applicableSections(
	kind: ReminderKind,
	sections: readonly Section[],
	files: readonly string[],
): readonly Section[] {
	if (kind === "style") {
		const each = files.map((file) => styleSections(sections, file));
		return sections.filter((section) => each.some((applies) => applies.includes(section)));
	}
	if (kind === "specs") {
		const index = sections.findIndex((section) => section.level === 2 && section.title === "Specs");
		const head = sections[index];
		const next = sections.slice(index + 1).find((section) => section.level <= 2);
		return head ? [{ ...head, end: next ? next.start - 1 : (sections.at(-1)?.end ?? head.end) }] : [];
	}
	return [{ title: "Vision", level: 1, start: 1, end: sections.at(-1)?.end ?? 1 }];
}

/** A heading that names a path or a language scopes its section and the sections below it; others apply to every file. */
function styleSections(sections: readonly Section[], file: string): readonly Section[] {
	const scopes: (boolean | undefined)[] = [];
	return sections.filter((section) => {
		scopes.length = section.level;
		const applies = sectionScope(section.title, file) ?? scopes.findLast((scope) => scope !== undefined);
		scopes[section.level] = applies;
		return applies !== false;
	});
}

/** `crates/alice` matches files below it, `convex/http.ts` itself, and Rust matches `.rs` files. */
function sectionScope(title: string, file: string): boolean | undefined {
	const paths = [...title.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? "").filter((token) => /[/.]/.test(token));
	if (paths.length) {
		return paths.some((path) => file === path.replace(/\/$/, "") || file.startsWith(path.replace(/\/?$/, "/")));
	}
	const extension = /\.([^./]+)$/.exec(file)?.[1]?.toLowerCase() ?? "";
	const languages = (title.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => Object.hasOwn(LANGUAGES, word));
	return languages.length ? languages.some((word) => LANGUAGES[word]?.includes(extension)) : undefined;
}

/**
 * One header line that names the file, the lines and what to check (A-041), then the text of those lines
 * (`guideText`), with its notice when the bound cuts them (T-10).
 */
function reminderText(kind: ReminderKind, guide: Guide, sections: readonly Section[]): string {
	const rules = kind === "vision" ? "it" : "these rules";
	const header = `[limen] ${LABELS[kind]} (${guide.shown} lines ${lineList(sections)}): check this edit against ${rules}.`;
	const lines = lineRanges(sections).flatMap(([start, end]) => guide.lines.slice(start - 1, end));
	return `${header}\n${guideText(guide, lines)}`;
}

/** The lines of `sections` as ranges; sections that touch share one range. */
function lineRanges(sections: readonly Section[]): readonly (readonly [number, number])[] {
	const ranges: [number, number][] = [];
	for (const { start, end } of sections) {
		const last = ranges.at(-1);
		if (last && last[1] + 1 >= start) {
			last[1] = Math.max(last[1], end);
		} else {
			ranges.push([start, end]);
		}
	}
	return ranges;
}

/** `1-59, 85-125`. */
function lineList(sections: readonly Section[]): string {
	return lineRanges(sections)
		.map(([start, end]) => (start === end ? `${start}` : `${start}-${end}`))
		.join(", ");
}

/** Each heading starts a section that runs to the next heading; text above the first heading is a section too. */
function markdownSections(lines: readonly string[]): readonly Section[] {
	const starts: Omit<Section, "end">[] = [];
	let fenced = false;
	for (const [index, line] of lines.entries()) {
		if (/^\s*(?:```|~~~)/.test(line)) {
			fenced = !fenced;
		}
		const match = fenced ? null : /^(#{1,6})\s+(\S.*?)(?:\s+#+)?\s*$/.exec(line);
		if (match) {
			starts.push({ title: match[2] ?? "", level: match[1]?.length ?? 1, start: index + 1 });
		}
	}
	if (starts[0]?.start !== 1) {
		starts.unshift({ title: "", level: 1, start: 1 });
	}
	return starts.map((section, index) => ({ ...section, end: (starts[index + 1]?.start ?? lines.length + 1) - 1 }));
}

function appendText(content: readonly PiPart[], text: string): PiPart[] {
	const parts: PiPart[] = content.map((part) => ({ ...part }));
	const last = parts.at(-1);
	if (last?.type === "text") {
		parts[parts.length - 1] = { type: "text", text: `${last.text}\n\n${text}` };
		return parts;
	}
	parts.push({ type: "text", text });
	return parts;
}
