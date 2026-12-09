// `limen stats --signals` (D-193, R-138): the recurring patterns over the records that `limen stats` reads, computed by
// code with no model, the first step of a learning loop whose later steps are outside the rebuild (D-111). It renders
// them from the one read of src/job/statistics.ts (`readStatistics`, T-25), which reads each job's delivered steers
// for this view alone, and it writes nothing and waits for nothing (T-04). A signal is shown only from `SIGNAL_MIN`
// events (R-138 Decision (1)), so a single event never reads as a pattern: one failure kind on one route, the tickets at
// their round limit (Decision (2)), the delivered steers by origin (Decision (7)), the questions to the owner by cause
// (T-40), and the cost per landed ticket by ISO week (Decision (3)). Each is a line of at most `WIDTH` under the
// heading, which goes on in the next line when a record's text makes it longer (T-10). With `--sessions` the
// coordinator's two lines follow, as they follow the report, and then what the read could not read (Decision (8)).
import { limitValue } from "../limit-registry.ts";
import type { QuestionEntry } from "../owner/questions.ts";
import { type Cost, costText, pricesFile, sumCosts } from "../project/model-prices.ts";
import { wrapped } from "../word-cut.ts";
import type { JobRecord } from "./record.ts";
import { recordRounds, roundLimit, ticketNumberOf } from "./rounds.ts";
import {
	causeOf,
	coordinatorSessionLines,
	counted,
	failureKind,
	landedTickets,
	landTicket,
	notReadLine,
	order,
	perLandedTicket,
	readStatistics,
	recordSpan,
	routeText,
	type StatisticsRead,
	wrappedItems,
} from "./statistics.ts";

/** The events from which a signal is shown, and the landed tickets from which a week of the cost trend counts. */
export const SIGNAL_MIN = limitValue("signal-events");
/** How many of the latest weeks that reach `SIGNAL_MIN` landed tickets the cost trend shows (R-138 Decision (3)). */
const COST_WEEKS = limitValue("signal-weeks");
/** The weeks the cost trend needs before it is shown: one week is a number, not a trend (R-138 Decision (3)). */
const TREND_WEEKS = 2;
/** The indent of a signal under the heading; a line it goes on in is 4 spaces deeper. */
const INDENT = "  ";
const DAY_MS = 86_400_000;

/**
 * The text of `limen stats --signals` for the project at `cwd`, with the coordinator's sessions of the folder `sessions`
 * when it is given, each cost at the rates of the price file at `prices`, the seat's by default (R-129): the heading
 * and each signal that reaches its minimum, or the one line that none does, then the coordinator's lines and what the
 * read left out. The refusals are those of `readStatistics`.
 */
export async function projectSignals(cwd: string, sessions?: string, prices = pricesFile()): Promise<string> {
	const read = await readStatistics(cwd, sessions, prices, "read");
	const signals = [
		...failedSignals(read.records),
		...roundLimitSignal(read),
		...steerSignals(read),
		...questionSignals(read),
		...costSignal(read),
	];
	const body = signals.length
		? [`Signals at ${SIGNAL_MIN} or more events (${recordSpan(read.records)})`, ...signals]
		: [`Signals: none at ${SIGNAL_MIN} or more events`];
	return [
		...body,
		...coordinatorSessionLines(read.coordinator, read.lands),
		...notReadLine(read.skipped, read.cost),
	].join("\n");
}

/**
 * The groups of `groups` with `SIGNAL_MIN` members or more, the largest first and, at an equal size, by their key, so
 * the order is the same in every run.
 */
function ranked<T>(groups: ReadonlyMap<string, readonly T[]>): (readonly [string, readonly T[]])[] {
	return [...groups]
		.filter(([, members]) => members.length >= SIGNAL_MIN)
		.sort(([a, m], [b, n]) => n.length - m.length || order(a, b));
}
/** Adds `member` to the group of `key` in `groups`, a new group when `key` has none yet. */
function grouped<T>(groups: Map<string, T[]>, key: string, member: T): void {
	const members = groups.get(key) ?? [];
	members.push(member);
	groups.set(key, members);
}

/**
 * `failed <kind> on <route>: <n> jobs, newest <id>`, for each failure kind (A-016) on one route (`routeText`) of
 * `SIGNAL_MIN` failed jobs or more.
 */
function failedSignals(records: readonly JobRecord[]): string[] {
	const groups = new Map<string, JobRecord[]>();
	for (const record of records.filter((each) => each.state === "failed")) {
		grouped(groups, `failed ${failureKind(record)} on ${routeText(record.route)}`, record);
	}
	return ranked(groups).flatMap(([head, failed]) =>
		wrapped(`${head}: ${failed.length} jobs, newest ${newest(failed).id}`, INDENT),
	);
}
/** The job of `records`, which holds one or more, that ended last: by its finish, else its start, then by its id. */
function newest(records: readonly JobRecord[]): JobRecord {
	const time = (record: JobRecord) => record.finishedAt ?? record.startedAt ?? "";
	return records.reduce((last, record) =>
		order(time(record), time(last)) > 0 || (time(record) === time(last) && order(record.id, last.id) > 0)
			? record
			: last,
	);
}

/**
 * `tickets at their round limit: <n> (FNNN, …)`, once `SIGNAL_MIN` tickets or more used their rounds: a ticket's rounds
 * (`recordRounds`) over the records of the read, which are those its count reads (src/job/rounds.ts), reached its
 * limit (`roundLimit`, raised by each one more round the owner gave among the coordinator's questions of the read),
 * where the owner's escalation starts (R-138 Decision (2)). A ticket that used no round is below its limit, which
 * `maxReviewRounds` keeps at 1 or more, so its limit is not read.
 */
function roundLimitSignal({ root, records, questions }: StatisticsRead): string[] {
	const rounds = new Map<string, number>();
	for (const record of records) {
		const ticket = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
		if (ticket !== undefined) {
			rounds.set(ticket, (rounds.get(ticket) ?? 0) + recordRounds(record));
		}
	}
	const asked = questions.filter(({ job }) => job === undefined);
	const spent = [...rounds]
		.filter(([ticket, count]) => count > 0 && count >= roundLimit(root, ticket, asked))
		.map(([ticket]) => ticket)
		.sort(order);
	return spent.length >= SIGNAL_MIN
		? wrapped(`tickets at their round limit: ${spent.length} (${spent.join(", ")})`, INDENT)
		: [];
}

/**
 * `steered by <origin>: <n> jobs, <m> steers, most <k> in <id>`, for each origin of `SIGNAL_MIN` delivered steers or
 * more over the jobs of the read, with the job that got the most of them, the first by id at an equal count.
 */
function steerSignals({ jobs }: StatisticsRead): string[] {
	const groups = new Map<string, string[]>();
	for (const { record, steers } of jobs) {
		for (const origin of steers?.origins ?? []) {
			grouped(groups, origin, record.id);
		}
	}
	return ranked(groups).flatMap(([origin, ids]) => {
		const perJob = new Map<string, number>();
		for (const id of ids) {
			perJob.set(id, (perJob.get(id) ?? 0) + 1);
		}
		const [id, most] = [...perJob].reduce((top, each) =>
			each[1] > top[1] || (each[1] === top[1] && order(each[0], top[0]) < 0) ? each : top,
		);
		return wrapped(
			`steered by ${origin}: ${counted(perJob.size, "job")}, ${counted(ids.length, "steer")}, most ${most} in ${id}`,
			INDENT,
		);
	});
}

/**
 * `questions from <cause>: <n>, <x> per landed ticket`, for each cause of `SIGNAL_MIN` questions to the owner or more
 * (`causeOf`, T-40), with those of the landed tickets per landed ticket, as the report's line counts them (M-08).
 */
function questionSignals({ questions, lands }: StatisticsRead): string[] {
	const landed = landedTickets(lands);
	const groups = new Map<string, QuestionEntry[]>();
	for (const entry of questions) {
		grouped(groups, causeOf(entry), entry);
	}
	return ranked(groups).flatMap(([cause, entries]) =>
		wrapped(
			`questions from ${cause}: ${entries.length}, ${perLandedTicket(entries, landed)} per landed ticket`,
			INDENT,
		),
	);
}

/**
 * `cost per landed ticket by week: <YYYY-Www> <cost> (<n>) · …` (R-129, R-138 Decision (3)): per ISO week of the lands,
 * the cost of the lands of a ticket that landed in it (`costText`, the jobs' own transcripts, as the report's cost per
 * land) over the number of those tickets, a land of no ticket left out; the latest `COST_WEEKS` weeks with `SIGNAL_MIN`
 * landed tickets or more, shown once `TREND_WEEKS` such weeks exist.
 */
function costSignal({ lands, byId }: StatisticsRead): string[] {
	const weeks = new Map<string, { readonly tickets: Set<string>; readonly costs: Cost[] }>();
	for (const land of lands) {
		const ticket = landTicket(land);
		if (ticket === undefined) {
			continue;
		}
		const key = isoWeek(land.landed.at);
		const week = weeks.get(key) ?? { tickets: new Set<string>(), costs: [] };
		weeks.set(key, week);
		week.tickets.add(ticket);
		week.costs.push(...land.jobs.flatMap((job) => byId.get(job.id)?.cost ?? []));
	}
	const shown = [...weeks]
		.filter(([, { tickets }]) => tickets.size >= SIGNAL_MIN)
		.sort(([a], [b]) => order(a, b))
		.slice(-COST_WEEKS);
	if (shown.length < TREND_WEEKS) {
		return [];
	}
	const items = shown.map(([week, { tickets, costs }]) => {
		const cost = sumCosts(costs);
		return `${week} ${costText({ ...cost, dollars: cost.dollars / tickets.size })} (${tickets.size})`;
	});
	return wrappedItems(`${INDENT}cost per landed ticket by week: `, items, `${INDENT}    `);
}
/**
 * The ISO week of the UTC day of the time `at`, as `2026-W45`: weeks start on Monday, and a week belongs to the year
 * of its Thursday, so its number counts the Thursdays of that year up to it.
 */
function isoWeek(at: string): string {
	const time = new Date(at);
	const day = Date.UTC(time.getUTCFullYear(), time.getUTCMonth(), time.getUTCDate());
	const thursday = new Date(day + (3 - ((time.getUTCDay() + 6) % 7)) * DAY_MS);
	const year = thursday.getUTCFullYear();
	const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY_MS)) + 1;
	return `${year}-W${String(week).padStart(2, "0")}`;
}
