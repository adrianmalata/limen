import { LimenError } from "../src/outcome.ts";
import { isFresh, readUsage, type UsageReading, type UsageWindow } from "../src/project/provider-usage.ts";
import { ownHooks } from "../src/runtime/hook-set.ts";
import {
	type PiApi,
	type PiCurrentModel,
	type PiFooter,
	type PiFooterData,
	type PiFooterParts,
	type PiTheme,
	type PiUi,
	piBranchStart,
	piContext,
	piContextUsage,
	piExtensionStatuses,
	piFooterParts,
	piFooterUi,
	recorded,
} from "../src/runtime/pi-api.ts";
import { markHookStart } from "../src/runtime/start-times.ts";
import { bestEffort, type SideFailureSink } from "../src/side.ts";

/** How often the status line reads `usage.json`, which the seat's usage timer writes every 2 minutes (D-165). */
export const USAGE_READ_MS = 5_000;
/** How often the status line reads Pi's values again and draws, so that `Czas` counts the seconds. */
const CLOCK_MS = 1_000;
/** The place a refusal of a value the status line reads names (T-32 (4)); `footer` is the word of Pi's `setFooter`. */
const PLACE = "footer statusline";
/** What ends a line cut to the terminal's width. */
const DOTS = "...";
/** The cells of a bar, one per 10 %. */
const CELLS = 10;
const ESC = "\u001b";
const BEL = "\u0007";
/** The escape sequence that ends every colour, put before the dots that cut a coloured text. */
const RESET = `${ESC}[0m`;
/** The reset's clock in Polish time: the seat runs in UTC, so the local hour would be UTC's. */
const WARSAW = new Intl.DateTimeFormat("pl-PL", {
	timeZone: "Europe/Warsaw",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/** What `readUsage` gives: a reading, no file (undefined), or the typed error of a file that does not read. */
type UsageRead = UsageReading | LimenError | undefined;
/** The failures the status line names in a warning, each once while it lasts: a stopped refresh, and usage.json. */
type Failure = "refresh" | "usage";

/** What the status line draws from Pi, read through the adapter's guards. */
type PiView = {
	readonly model: PiCurrentModel | undefined;
	readonly level: string | undefined;
	/** When the session's branch began, in milliseconds since the epoch. */
	readonly startedAt: number | undefined;
	readonly contextPercent: number | null | undefined;
	readonly statuses: ReadonlyMap<string, string>;
};

/**
 * The owner's Polish status line, which Pi's `setFooter` sets in the coordinator's session (A-047): only a coordinator
 * loads it, since only the coordinator's set holds it (src/runtime/hook-set.ts), and a job's factory returns before it
 * registers a handler. Its first line is the seat's old line without the cost (D-178 (5)): the model and its thinking
 * level, the session's time, the context's share of the window, and the 5-hour limit with its reset and the 7-day
 * limit, which come from the seat's `usage.json` alone (D-165): it reads no login and sends no request, and a reading
 * that is missing, does not read or does not hold by the quota resume's age rule shows each limit as `?`; a file that
 * does not read is also named in one warning until it reads again (T-01). A second line holds the status texts that the
 * session's hooks set, as Pi's own status line shows them, when any is set (D-178 (6)). Pi draws the status line from
 * its terminal's timers, where an error would end the terminal UI and reach no record, so the status line reads Pi's
 * values through the adapter's guards when it is made, inside `session_start`, and then every second in a recorded
 * function, which writes a refusal where `limen status` reads it (T-32 (4)); the drawing reads only what those reads
 * kept.
 */
export default function limenStatusline(pi: Pick<PiApi, "on">): void {
	markHookStart("statusline");
	if (!ownHooks().includes("statusline")) {
		return;
	}
	pi.on(
		"session_start",
		recorded(async (_event: unknown, rawContext: unknown) => {
			const ui = piFooterUi("session_start", piContext("session_start", rawContext, ["ui"]));
			const read = await readUsage();
			ui.setFooter((tui, theme, footerData) =>
				statusFooter(rawContext, ui, piFooterParts(PLACE, tui, theme, footerData), read),
			);
		}),
	);
}

/**
 * The status line of one session: Pi's values and `read` at once, then Pi's values every second and `usage.json` every
 * `USAGE_READ_MS`. A refresh that fails stops its timer and is noted once, and the line keeps what it last read; the
 * limits of a reading turn to `?` by its age as the line is drawn. A `usage.json` that does not read is no reading
 * and is noted once, until it reads again, as `readUsage`'s contract asks (T-01); a missing one is no reading yet.
 */
function statusFooter(rawContext: unknown, ui: Pick<PiUi, "notify">, parts: PiFooterParts, read: UsageRead): PiFooter {
	const { tui, theme, footerData } = parts;
	let view = piView(rawContext, footerData);
	let held: UsageReading | undefined;
	let disposed = false;
	const noted = new Set<Failure>();
	const note = (failure: Failure, text: string) => {
		if (!disposed && !noted.has(failure)) {
			noted.add(failure);
			ui.notify(text, "warning");
		}
	};
	const take = (latest: UsageRead) => {
		if (latest instanceof LimenError) {
			held = undefined;
			note("usage", `The status line shows the limits as ?: ${latest.message}`);
			return;
		}
		held = latest;
		if (latest !== undefined) {
			noted.delete("usage");
		}
	};
	const redraw = () => {
		if (!disposed) {
			tui.requestRender();
		}
	};
	const every = (ms: number, work: () => Promise<void>): NodeJS.Timeout => {
		const run = recorded(work);
		// A refresh is a side channel of the session (T-01): one that fails stops its timer and is noted once.
		const stopped: SideFailureSink = {
			add: ({ error }) => {
				clearInterval(timer);
				const reason = error instanceof Error ? error.message : String(error);
				note("refresh", `The status line stopped reading: ${reason}`);
			},
		};
		const timer = setInterval(() => {
			void bestEffort(stopped, "status line refresh", run);
		}, ms);
		timer.unref();
		return timer;
	};
	take(read);
	const timers = [
		every(CLOCK_MS, async () => {
			view = piView(rawContext, footerData);
			redraw();
		}),
		every(USAGE_READ_MS, async () => {
			take(await readUsage());
			redraw();
		}),
	];
	return {
		render: (width) => statusLines(view, held, Date.now(), width, theme),
		invalidate() {
			// The status line keeps no cache: each draw builds its lines from what the reads kept.
		},
		dispose() {
			disposed = true;
			for (const timer of timers) {
				clearInterval(timer);
			}
		},
	};
}

/** Pi's values that the status line draws, each through the adapter's guards, which throw BAD_DATA on a wrong shape. */
function piView(rawContext: unknown, footerData: PiFooterData): PiView {
	const context = piContext(PLACE, rawContext, ["model", "thinkingLevel", "getContextUsage", "sessionManager"]);
	return {
		model: context.model,
		level: context.thinkingLevel,
		startedAt: piBranchStart(PLACE, context),
		contextPercent: piContextUsage(PLACE, context)?.percent,
		statuses: piExtensionStatuses(PLACE, footerData),
	};
}

/**
 * The status line's lines at `width` and the epoch time `now`: the first always, the statuses' only when any is set.
 */
function statusLines(
	view: PiView,
	reading: UsageReading | undefined,
	now: number,
	width: number,
	theme: PiTheme,
): string[] {
	const first = theme.fg("dim", cutToWidth(firstLine(view, reading, now), width));
	if (view.statuses.size === 0) {
		return [first];
	}
	return [first, cutToWidth(statusText(view.statuses), width, (dots) => theme.fg("dim", dots))];
}

/** The first line, in Polish: "Opus 5.5 (xhigh), Czas: …, Sesja: …%, 5h (…): …%, 7d: …%". */
function firstLine(view: PiView, reading: UsageReading | undefined, now: number): string {
	const name = view.model === undefined ? "brak modelu" : view.model.name.replace(/^Claude\s+/, "");
	const parts = [view.level && view.level !== "off" ? `${name} (${view.level})` : name];
	if (view.startedAt !== undefined) {
		parts.push(`Czas: ${elapsed(now - view.startedAt)}`);
	}
	if (typeof view.contextPercent === "number") {
		parts.push(`Sesja: ${share(view.contextPercent)}`);
	}
	const windows = reading !== undefined && isFresh(reading, now) ? reading.windows : undefined;
	const fiveHour = windows?.fiveHour;
	const label = fiveHour?.resetsAt ? `5h (${WARSAW.format(new Date(fiveHour.resetsAt))})` : "5h";
	parts.push(`${label}: ${limit(fiveHour)}`, `7d: ${limit(windows?.sevenDay)}`);
	return parts.join(", ");
}

/** A limit's share and bar, or `?` when no reading holds it. */
function limit(window: UsageWindow | null | undefined): string {
	return window ? share(window.utilization) : "?";
}

/** A percent, rounded, and its bar of ten cells. */
function share(percent: number): string {
	const rounded = Math.round(percent);
	const filled = Math.min(CELLS, Math.max(0, Math.round(rounded / 10)));
	return `${rounded}% ${"█".repeat(filled)}${"░".repeat(CELLS - filled)}`;
}

/** A length of time as hours, minutes and seconds, the larger units left out while they are 0. */
function elapsed(ms: number): string {
	const total = Math.max(0, Math.floor(ms / 1000));
	const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
	if (hours > 0) {
		return `${hours}h ${minutes}min ${seconds}s`;
	}
	return minutes > 0 ? `${minutes}min ${seconds}s` : `${seconds}s`;
}

/**
 * The statuses' line as Pi 1.11.0's own status line makes it (`modes/interactive/components/footer.js:251-258`): sorted
 * by key, each text on one line with its runs of spaces made one, joined by a space.
 */
function statusText(statuses: ReadonlyMap<string, string>): string {
	return [...statuses]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([, text]) =>
			text
				.replace(/[\r\n\t]/g, " ")
				.replace(/ +/g, " ")
				.trim(),
		)
		.join(" ");
}

/**
 * `text` cut to `width` columns, ending with the dots as `style` colours them when it is wider: Limen's own cut, since
 * Limen loads no Pi package (D-174). An escape sequence takes no column and is kept, and the dots after a coloured text
 * come after a reset; every other code point takes one column, so a wide character counts once, and Pi's terminal cuts
 * such a line again at its width.
 */
function cutToWidth(text: string, width: number, style: (dots: string) => string = (dots) => dots): string {
	const pieces = [...piecesOf(text)];
	if (pieces.reduce((sum, { columns }) => sum + columns, 0) <= width) {
		return text;
	}
	const dotted = width > DOTS.length;
	const room = dotted ? width - DOTS.length : Math.max(0, width);
	let head = "";
	let used = 0;
	let styled = false;
	for (const { piece, columns } of pieces) {
		if (used + columns > room) {
			break;
		}
		head += piece;
		used += columns;
		styled ||= columns === 0;
	}
	return `${head}${styled ? RESET : ""}${dotted ? style(DOTS) : ""}`;
}

/** The pieces of `text` in order: each escape sequence, of no column, and each other code point, of one column. */
function* piecesOf(text: string): Generator<{ readonly piece: string; readonly columns: number }> {
	let index = 0;
	while (index < text.length) {
		const sequence = escapeLength(text, index);
		const length = sequence > 0 ? sequence : String.fromCodePoint(text.codePointAt(index) ?? 0).length;
		yield { piece: text.slice(index, index + length), columns: sequence > 0 ? 0 : 1 };
		index += length;
	}
}

/**
 * How many code units the escape sequence at `index` of `text` holds, 0 when none starts there: a CSI sequence, which
 * ends at its final byte, an OSC one, which ends at BEL or at ESC `\`, or ESC and one character.
 */
function escapeLength(text: string, index: number): number {
	if (text[index] !== ESC) {
		return 0;
	}
	const kind = text[index + 1];
	let end = index + 2;
	if (kind === "[") {
		while (end < text.length && !/[@-~]/.test(text[end] ?? "")) {
			end += 1;
		}
		return Math.min(text.length, end + 1) - index;
	}
	if (kind === "]") {
		while (end < text.length && text[end] !== BEL && !(text[end] === ESC && text[end + 1] === "\\")) {
			end += 1;
		}
		return Math.min(text.length, end + (text[end] === BEL ? 1 : 2)) - index;
	}
	return kind === undefined ? 1 : 2;
}
