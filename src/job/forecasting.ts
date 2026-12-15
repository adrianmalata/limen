// `limen forecast` (D-204 (2), R-146): how long a ticket, a series, a milestone or the project takes, computed by code
// from this project's own lands, never by a model. Its history is the lands of the job records, read alone with no
// transcript (`readJobRecords`, src/job/statistics.ts), that name a ticket and have a lead time. One ticket gets the
// 50th, 85th and 95th percentiles of the history's lead times and, apart, of their wait for the owner (M-06). Several
// tickets get the same percentiles of the days a simulation took to land them, each trial drawing the history's days,
// each the tickets whose last land it holds, by a generator of a fixed seed, so the same history gives the same
// forecast (z. 41), and apart the owner's share of the history's lead time. Both give the error of the closed
// tickets' estimates against their work times (R-145, R-219), and name what the read could not read. The output is
// hours and days from the run, never a date, so it needs no clock, its lines stay within the view's width (T-10), and
// the forecast writes nothing (T-04).
import { limitValue } from "../limit-registry.ts";
import { refused, usageError } from "../outcome.ts";
import { limenRoot } from "../project/git.ts";
import { openTicketFolder } from "../spec/ticket-moves.ts";
import { readTickets, type TicketRecord } from "../spec/tickets.ts";
import { wrappedView } from "../word-cut.ts";
import {
	type ClosedWork,
	closedWorkTimes,
	counted,
	dayOf,
	durationText,
	type Land,
	landTicket,
	leadTimeOf,
	median,
	NONE,
	type RecordsRead,
	readJobRecords,
	readParts,
	tenthsText,
	wrappedItems,
} from "./statistics.ts";

/** The fewest lands of the history a forecast reads, since fewer give percentiles too wide (R-146 Decision 2). */
const HISTORY_MIN = limitValue("forecast-lands");
/** The trials of the simulation of several tickets (R-146 Decision 2). */
const TRIALS = limitValue("forecast-trials");
/** The seed of the simulation's generator: fixed in code, so the same history gives the same forecast (R-146 Decision 1). */
const SEED = 204;
/** The percentiles a forecast gives: the middle one and two high ones. */
const PERCENTILES = [50, 85, 95] as const;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** A day of 24 hours: a UTC day of the history, and the day of an estimate's `<n>d`, 24 hours of work time (R-219). */
const DAY_MS = 24 * HOUR_MS;
/** The time of one unit of an estimate, by its letter (`ESTIMATE`, src/spec/tickets.ts). */
const ESTIMATE_UNITS: ReadonlyMap<string, number> = new Map([
	["m", MINUTE_MS],
	["h", HOUR_MS],
	["d", DAY_MS],
]);

/** A land of the history: its ticket's number, the time it landed, its lead time, and its wait for the owner if known. */
export type HistoryLand = {
	readonly ticket: string;
	readonly landedAt: number;
	readonly total: number;
	readonly owner: number | undefined;
};
/** What `limen forecast` is asked for: the ticket numbers of a series, or a milestone's value, or neither. */
export type ForecastRequest = { readonly tickets: readonly string[]; readonly milestone: string | undefined };
/**
 * The estimates' error: how many closed tickets have an estimate and a work time, their median of work time over
 * estimate, and how many have an estimate and no work time.
 */
export type EstimateError = {
	readonly count: number;
	readonly median: number | undefined;
	readonly noWorkTime: number;
};
/** The history, and the lands left out of it: those with no lead time, and those of no ticket. */
type HistoryRead = { readonly history: readonly HistoryLand[]; readonly noLeadTime: number; readonly noTicket: number };
/** The tickets a forecast is for, by number, the heading that names them, and whether one ticket number was asked. */
type Subject = { readonly heading: readonly string[]; readonly numbers: readonly string[]; readonly one: boolean };

/**
 * The forecast for the project at `cwd` as text for people (R-146 Decision 1): of the one ticket `request` names, by its
 * lead time; of the several it names, of the planned and active tickets of its milestone, or of the project's, by the
 * simulation. FORECAST_TICKETS_AND_MILESTONE for both a ticket and a milestone; NO_TICKET or TICKET_CLOSED for a
 * number of no planned or active ticket; FORECAST_NO_MILESTONE for a milestone no planned or active ticket names; and
 * FORECAST_NO_HISTORY for a history of fewer lands than its limit.
 */
export async function projectForecast(cwd: string, request: ForecastRequest): Promise<string> {
	if (request.tickets.length > 0 && request.milestone !== undefined) {
		throw usageError(
			"FORECAST_TICKETS_AND_MILESTONE",
			"limen forecast takes ticket numbers or --milestone, not both: a series is the tickets it names, a milestone the planned and active tickets that name it",
			"limen forecast --help",
		);
	}
	const root = limenRoot(cwd);
	const { tickets } = await readTickets(root);
	const subject = subjectOf(root, request, tickets);
	const { lands, skipped } = await readJobRecords(root, "read");
	const read = historyOf(lands);
	const { history } = read;
	if (history.length < HISTORY_MIN) {
		throw refused(
			"FORECAST_NO_HISTORY",
			`a forecast reads at least ${HISTORY_MIN} lands with a ticket and a lead time, and this project's records hold ${history.length}; limen stats shows its lands`,
		);
	}
	const estimates = estimateError(closedWorkTimes(tickets, lands));
	const lines = [
		...subject.heading,
		historyLine(history),
		...(subject.one ? leadTimeLines(history) : throughputLines(history, subject.numbers.length)),
		...estimateLines(estimates),
		...notReadLines(read, skipped, estimates.noWorkTime),
	];
	// T-10: a line wider than the view's width, such as a heading with a long milestone, wraps at a word.
	return wrappedView(lines.join("\n"));
}

/**
 * What the forecast is for (R-146 Decision 1): the tickets `request` names, each planned or active (`openTicketFolder`
 * refuses any other); else the planned and active tickets of `tickets` whose `milestone:` is its milestone, at least
 * one; else every planned and active ticket of the project, none too.
 */
function subjectOf(root: string, request: ForecastRequest, tickets: readonly TicketRecord[]): Subject {
	const open = tickets.filter(({ lane }) => lane === "planned" || lane === "active");
	if (request.tickets.length > 0) {
		const numbers = byNumber(request.tickets.map((code) => openTicketFolder(root, code).code));
		const [only] = numbers;
		return numbers.length === 1 && only !== undefined
			? { heading: [`Forecast for ${only}`], numbers, one: true }
			: { heading: named(`Forecast for ${numbers.length} tickets`, numbers), numbers, one: false };
	}
	const { milestone } = request;
	if (milestone === undefined) {
		const numbers = byNumber(open.map(({ code }) => code));
		const head = `Forecast for the project's ${counted(numbers.length, "planned and active ticket")}`;
		return { heading: named(head, numbers), numbers, one: false };
	}
	const numbers = byNumber(open.filter((ticket) => ticket.milestone === milestone).map(({ code }) => code));
	if (numbers.length === 0) {
		throw refused(
			"FORECAST_NO_MILESTONE",
			`no planned or active ticket names the milestone ${milestone}; limen board lists the open tickets' milestones`,
			"limen board",
		);
	}
	const head = `Forecast for the ${counted(numbers.length, "planned and active ticket")} of ${milestone}`;
	return { heading: named(head, numbers), numbers, one: false };
}
/** The ticket numbers `codes`, each once, in the order of their numbers. */
function byNumber(codes: readonly string[]): string[] {
	return [...new Set(codes)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}
/** `head` and the ticket numbers `numbers` after a colon, within the line width; `head` alone for none. */
function named(head: string, numbers: readonly string[]): string[] {
	return numbers.length ? wrappedItems(`${head}: `, numbers) : [head];
}

/**
 * The history of `lands` (R-146 Change 2): each land that names a ticket (`landTicket`) and has a lead time
 * (`leadTimeOf`), with how many it left out for no lead time, a land by `limen ticket done` among them, and for no ticket.
 */
function historyOf(lands: readonly Land[]): HistoryRead {
	const history: HistoryLand[] = [];
	let noLeadTime = 0;
	let noTicket = 0;
	for (const land of lands) {
		const time = leadTimeOf(land);
		const ticket = landTicket(land);
		if (time?.total === undefined) {
			noLeadTime += 1;
		} else if (ticket === undefined) {
			noTicket += 1;
		} else {
			history.push({ ticket, landedAt: Date.parse(land.landed.at), total: time.total, owner: time.owner });
		}
	}
	return { history, noLeadTime, noTicket };
}

/**
 * The 50th, 85th and 95th percentiles of `values` by nearest rank: for each, the smallest value that at least that share
 * of them does not pass, so each is a value the history holds; undefined for none.
 */
export function percentiles(values: readonly number[]): number[] | undefined {
	const sorted = values.toSorted((a, b) => a - b);
	if (sorted.length === 0) {
		return undefined;
	}
	// p × n is a whole number, so its division by 100 is exact wherever the rank is.
	return PERCENTILES.map((percent) => sorted[Math.max(Math.ceil((percent * sorted.length) / 100), 1) - 1] ?? 0);
}

/**
 * The number of the history's tickets landed on each UTC day from the day of its first land to the day of its last, a
 * day with none counting 0, as `limen stats` dates a land; none for an empty history. A ticket counts once, on the day
 * of its last land, since the simulation lands tickets: a ticket landed several times (`limen land --keep-open`) is one
 * ticket done (R-146 Decision 5).
 */
export function dailyTickets(history: readonly HistoryLand[]): number[] {
	if (history.length === 0) {
		return [];
	}
	const dayOfLand = (landedAt: number) => Math.floor(landedAt / DAY_MS);
	const days = history.map(({ landedAt }) => dayOfLand(landedAt));
	const first = Math.min(...days);
	const lastLands = new Map<string, number>();
	for (const { ticket, landedAt } of history) {
		lastLands.set(ticket, Math.max(landedAt, lastLands.get(ticket) ?? landedAt));
	}
	const counts = Array.from({ length: Math.max(...days) - first + 1 }, () => 0);
	for (const landedAt of lastLands.values()) {
		const day = dayOfLand(landedAt) - first;
		counts[day] = (counts[day] ?? 0) + 1;
	}
	return counts;
}

/**
 * The days each of `trials` trials took to land `tickets` tickets (R-146 Change 2): a trial draws a day of `daily` by
 * `random` for each day from now, adding the tickets it landed, until they reach `tickets`, so none takes 0 days. A
 * RangeError when no day of `daily` landed a ticket, since no trial would end; the history of a forecast holds one.
 */
export function simulatedDays(
	daily: readonly number[],
	tickets: number,
	random: () => number = seeded(SEED),
	trials: number = TRIALS,
): number[] {
	if (tickets > 0 && !daily.some((count) => count > 0)) {
		throw new RangeError("no day of the history landed a ticket, so no trial of the simulation would end");
	}
	return Array.from({ length: trials }, () => {
		let landed = 0;
		let days = 0;
		while (landed < tickets) {
			landed += daily[Math.floor(random() * daily.length)] ?? 0;
			days += 1;
		}
		return days;
	});
}

/**
 * A pseudo-random generator of numbers from 0 to below 1, the same sequence for the same `seed`: the 32-bit generator
 * known as mulberry32, small and with no dependency (T-12), which is enough to draw the days of a history.
 */
export function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), state | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
	};
}

/**
 * The share of the history's lead time spent waiting for the owner (M-06): the sum of the owner waits it knows over the
 * sum of those lands' lead times; undefined when it knows none, or their lead times add to 0.
 */
export function ownerShare(history: readonly HistoryLand[]): number | undefined {
	let owner = 0;
	let total = 0;
	for (const land of history.filter((each) => each.owner !== undefined)) {
		owner += land.owner ?? 0;
		total += land.total;
	}
	return total > 0 ? owner / total : undefined;
}

/**
 * The estimates' error (D-204 (2), D-263 (3)): over the closed tickets `closed` (`closedWorkTimes`) that have an
 * estimate and a work time, their count and the median of their work time over their estimate, the time it means; and
 * the count of those with an estimate and no work time, which `Not read` names (R-219 Change 4).
 */
export function estimateError(closed: readonly ClosedWork[]): EstimateError {
	const ratios: number[] = [];
	let noWorkTime = 0;
	for (const { estimate, workTime } of closed) {
		const expected = estimate === null ? undefined : estimateTime(estimate);
		if (expected !== undefined && workTime === undefined) {
			noWorkTime += 1;
		} else if (expected !== undefined && workTime !== undefined) {
			ratios.push(workTime / expected);
		}
	}
	return { count: ratios.length, median: median(ratios), noWorkTime };
}
/**
 * An estimate as written, `<n>m`, `<n>h` or `<n>d`, in milliseconds: a minute, an hour, or a day of 24 hours;
 * undefined for another.
 */
function estimateTime(estimate: string): number | undefined {
	const amount = Number(estimate.slice(0, -1));
	const unit = ESTIMATE_UNITS.get(estimate.slice(-1));
	return unit === undefined || !Number.isInteger(amount) || amount <= 0 ? undefined : amount * unit;
}

/** `History: <n> lands with a ticket and a lead time, <first day> to <last day> (<n> days)`. */
function historyLine(history: readonly HistoryLand[]): string {
	const times = history.map(({ landedAt }) => landedAt);
	const span = `${dayOf(Math.min(...times))} to ${dayOf(Math.max(...times))}`;
	return `History: ${counted(history.length, "land")} with a ticket and a lead time, ${span} (${counted(dailyTickets(history).length, "day")})`;
}
/** The one ticket's lines: the percentiles of the history's lead times, then apart those of its owner waits (M-06). */
function leadTimeLines(history: readonly HistoryLand[]): string[] {
	const owner = history.flatMap((land) => (land.owner === undefined ? [] : [land.owner]));
	return [
		`Lead time from start to land: ${percentileText(percentiles(history.map(({ total }) => total)), durationText)}`,
		`  owner wait: ${percentileText(percentiles(owner), durationText)}`,
	];
}
/** The several tickets' lines: the percentiles of the simulation's days, then apart the owner's share (M-06). */
function throughputLines(history: readonly HistoryLand[], tickets: number): string[] {
	const days = percentiles(simulatedDays(dailyTickets(history), tickets));
	const share = ownerShare(history);
	return [
		`Days from now to land them (${TRIALS.toLocaleString("en-US")} trials): ${percentileText(days, (count) => counted(count, "day"))}`,
		`  owner wait: ${share === undefined ? NONE : `${Math.round(share * 100)}%`} of the history's lead time`,
	];
}
/** `50% <value> · 85% <value> · 95% <value>` of `values` as `text` writes each, or `—` for none. */
function percentileText(values: readonly number[] | undefined, text: (value: number) => string): string {
	return values === undefined
		? NONE
		: PERCENTILES.map((percent, index) => `${percent}% ${text(values[index] ?? 0)}`).join(" · ");
}
/** The estimates' line, which says what a day of one counts; `none` when no closed ticket with a work time has one. */
function estimateLines({ count, median: ratio }: EstimateError): string[] {
	if (ratio === undefined) {
		return ["Estimates: none of the closed tickets with a work time has one"];
	}
	return wrappedItems(`Estimates (${counted(count, "ticket")}): `, [
		`median work time over estimate ${tenthsText(ratio, 1)}`,
		"a day counts 24 hours of work time",
	]);
}
/**
 * `Not read: …`, as `limen stats` names what it left out (z. 10, T-01; R-146 Decision 4): first what the read of
 * `skipped` could not read, in `limen stats`' words (`readParts`), since a record that does not parse can hide a land
 * and a question file that does not parse makes a land's owner wait look known and smaller; then the lands with no lead
 * time, those of no ticket, and those of the history whose wait for the owner the records do not hold; then the closed
 * tickets with an estimate whose work time the records do not hold, `noWorkTime` (R-219 Change 4); no line when nothing
 * was left out.
 */
function notReadLines(
	{ history, noLeadTime, noTicket }: HistoryRead,
	skipped: RecordsRead["skipped"],
	noWorkTime: number,
): string[] {
	const ownerUnknown = history.filter(({ owner }) => owner === undefined).length;
	const parts = [
		// A transcript's lines give a job's cost alone, which no forecast reads, so one that does not parse hides nothing.
		...readParts({ ...skipped, transcripts: new Map() }),
		noLeadTime ? `the lead time of ${counted(noLeadTime, "land")}` : "",
		noTicket ? `${counted(noTicket, "land")} of no ticket` : "",
		ownerUnknown ? `the owner wait of ${counted(ownerUnknown, "land")}` : "",
		noWorkTime ? `the work time of ${counted(noWorkTime, "closed ticket")} with an estimate` : "",
	].filter(Boolean);
	return parts.length ? wrappedItems("Not read: ", parts) : [];
}
