// `limen stats` (D-072, D-073, D-098): every job record of this project, those of the job archive included (gate 2 §2,
// A-002) but its folders that never ran, and each job's own transcripts, counted by route and role (jobs, done, failed,
// run time, the four token classes and their API-equivalent cost); then the lands, each a job with a `landed` marker
// with the jobs its `parent` chain reaches and the reviewers of its branch, with their tokens, cost and lead time per
// land (M-06, M-07), whose parts hold its jobs' criteria runs and its wait for the owner; then the questions to the
// owner (T-05 (6), T-40, M-08), per kind and by cause, and per landed ticket; then Limen's criteria runs by outcome
// (R-159); with `--sessions`, the coordinator's sessions in that folder, their tokens, cost and turns, the cache read
// per turn and per land (M-03) and the cache write of the turn after each land (M-04); then the done jobs the
// coordinator declared done, by role (A-032, R-186); then the failed jobs by kind, then what it did not read. A cost
// prices each entry at the rates of the seat's price file (src/project/model-prices.ts, R-129), and an entry it cannot
// price makes its sum `unknown`, never 0, with the reason on `Not read`. It reads the records through
// src/job/record.ts, the questions through src/owner/questions.ts, every transcript through src/job/usage.ts and, for
// `limen stats --signals` alone (src/job/signals.ts, which renders the signals from this one read, T-25), each job's
// delivered steers through src/job/steer-inbox.ts, never Git or the prose of `log` or `result` (T-37 (1), D-057 (4)),
// and it writes nothing and waits for nothing (T-04). A part the records do not hold is named `unknown`, or `—` where
// it would be a number, never guessed, so a null role and a null failure kind get their own row and count, and each
// folder, record, question file, transcript line, delivered steer, run time, lead time and part of one it could not
// read is counted on the last line (z. 10). A migrated record is history that it reads like any other (D-057 (4)), and
// so is the record of a scout that ran (T-33). It is also the one place of a land's work time, its job runs, review and
// checks (D-263 (3)), and of each closed ticket's, the sum over its lands, which `limen forecast` and `limen ticket new
// --estimate` take from a read of the records alone, with no transcript (R-219).
import { basename, join, relative } from "node:path";
import { LimenError, usageError } from "../outcome.ts";
import { projectQuestions, type QuestionEntry } from "../owner/questions.ts";
import { WIDTH } from "../parser.ts";
import { limenRoot } from "../project/git.ts";
import {
	type Cost,
	costOfEntries,
	costText,
	type PriceList,
	pricesFile,
	readPriceList,
	sumCosts,
	unpricedText,
} from "../project/model-prices.ts";
import { localDay } from "../spec/lanes.ts";
import type { TicketRecord } from "../spec/tickets.ts";
import { everRan, isTerminal } from "./job.ts";
import {
	archivedJobs,
	type CriteriaRun,
	FAILURE_KINDS,
	isDayOnly,
	type JobRecord,
	jobFolderNames,
	jobFolders,
	type Landed,
	QUESTION_KINDS,
	type Question,
	type QuestionKind,
	type Route,
	RUN_OUTCOMES,
	recordOrDamage,
	timeWaited,
	waitOf,
} from "./record.ts";
import { questionTicket, ticketNumberOf } from "./rounds.ts";
import { simpleCommands } from "./session-commands.ts";
import { type DeliveredSteers, deliveredSteers } from "./steer-inbox.ts";
import type { JobReader } from "./unlanded.ts";
import {
	isTurn,
	readOwnEntries,
	readSessionFile,
	type SessionEntry,
	type SessionUsage,
	sessionFiles,
	startsRun,
	usageOf,
} from "./usage.ts";

/** The name of a part the record does not hold (z. 10). */
const UNKNOWN = "unknown";
/** A number the records cannot give, such as a lead time part no land has (D-098 (4)). */
export const NONE = "—";
/** A simple command that lands work, by the name or the path of `limen`: `limen land …` or `limen ticket done …`. */
const LAND_COMMAND = /^(?:\S*\/)?limen (?:land|ticket done)(?: |$)/;
/** A flag the parser takes as help, `--help` or `-h` (`asksHelp`, src/parser.ts), as one word of a simple command. */
const HELP = / (?:--help|-h)(?: |$)/;
const HEADERS = [
	"route",
	"role",
	"jobs",
	"done",
	"failed",
	"run time",
	"input",
	"cache write",
	"cache read",
	"output",
	"cost",
];
/**
 * The parts of a lead time in the order of their lines, each with its name there; the total is the lead time, and the
 * parts are no split of it, since a review or a run may overlap a wait for the owner (R-076 Decision (3)).
 */
const LEAD_PARTS = [
	["total", "lead time"],
	["queue", "queue"],
	["runs", "job runs"],
	["review", "review"],
	["checks", "checks"],
	["owner", "owner wait"],
] as const;
/** The columns of text, aligned left; the numbers after them are aligned right. */
const TEXT_COLUMNS = 2;
/**
 * Where a question stands (D-242 (5), R-076 Decision (1)): answered with a quote from the published copy (`limen
 * answer`), answered by the owner (`limen decide --answers`), an escalation resolved through the owner channel, asked
 * by a job that `limen abandon` gave up on before an answer, which `limen status` takes for closed too (`isOpen`, R-138
 * Decision (4)), or none of them, open.
 */
const QUESTION_STANDINGS = ["from sources", "by the owner", "resolved", "abandoned", "open"] as const;
type QuestionStanding = (typeof QUESTION_STANDINGS)[number];
/** The standings of a question with an answer or a resolution, whose time to it the median counts. */
const ANSWERED: ReadonlySet<QuestionStanding> = new Set(["from sources", "by the owner", "resolved"]);
/** The columns of the questions' table: the kind, then the counts, then the median time to an answer. */
const QUESTION_HEADERS = ["kind", "asked", ...QUESTION_STANDINGS, "median time to an answer"];
/** The cause of an escalation, which the coordinator asks once a ticket used its review rounds (A-015 L3, D-242 (5)). */
const ROUND_LIMIT = "round limit";
/** The place of each failure kind of A-016 (1) in its list, which orders kinds of an equal count. */
const KIND_ORDER: ReadonlyMap<string, number> = new Map(FAILURE_KINDS.map((kind, place) => [kind, place]));

/**
 * One job folder's record, with the usage of its transcripts, their cost, the number of their lines that do not parse,
 * and its delivered steers, read for the signals alone.
 */
export type Job = {
	readonly record: JobRecord;
	readonly usage: SessionUsage | undefined;
	readonly cost: Cost;
	readonly unread: number;
	readonly steers: DeliveredSteers | undefined;
};
/** One row of the table: a route and a role, with what its jobs add up to. */
type Row = {
	readonly route: string;
	readonly role: string;
	jobs: number;
	done: number;
	failed: number;
	runMs: number;
	input: number;
	cacheWrite: number;
	cacheRead: number;
	output: number;
	cost: Cost;
};
/** What the count could not read (z. 10), for the last line. */
type Skipped = {
	readonly unmigrated: number;
	noRecord: number;
	damaged: number;
	/** The question files that do not parse, by their path from the project's root (R-138 Decision (6)). */
	questionFiles: readonly string[];
	/** The lines of each job's transcripts that do not parse, by the job's id, in the order of the folders. */
	readonly transcripts: Map<string, number>;
	/** With the steers read: the delivered steers of each job that it could not read, by the job's id. */
	readonly steers: Map<string, number>;
	runTimes: number;
	/** The criteria runs that ended with no time, as a run whose runner never started it. */
	checkTimes: number;
	/** The questions answered or resolved whose time to it the records cannot give. */
	answerTimes: number;
	/** The lands by `limen ticket done`, which have no lead time. */
	noLeadTime: number;
	/** Of the other lands, by each part of the lead time, those whose part the records cannot give. */
	unknownParts: Readonly<Record<keyof LeadTime, number>>;
	/** With `--sessions`: the lands whose time lies outside the coordinator sessions' span. */
	outsideSessions: number;
	/** With `--sessions`: the lines of the coordinator sessions that do not parse. */
	sessionLines: number;
};

/**
 * A land (D-098 (1)): a job with a `landed` marker, its marker, its jobs: the landed job first, then each job its
 * `parent` chain reaches, then the reviewers of its branch; and the questions to the owner that belong to it
 * (`questionLand`).
 */
export type Land = {
	readonly job: JobRecord;
	readonly landed: Landed;
	readonly jobs: readonly JobRecord[];
	readonly questions: readonly QuestionEntry[];
};
/**
 * A land's lead time and its parts (M-06), in milliseconds, each undefined where the records cannot give it (D-057
 * (4)): from the first queue entry or start of its jobs to its land; the queue waits of its jobs; the run parts of its
 * jobs but the reviewers; the reviewers' run parts; the times of its jobs' criteria runs; and the time to an answer of
 * its questions, or to the abandon of the job that asked one with none, its wait for the owner (R-076 Decision (3),
 * R-138 Decision (4)). A job's run part is its run time less its own queue wait:
 * a job waits in the start queue in the state `running` (src/runtime/wrapper.ts), and the jobs table's run time holds
 * that wait, which `queue` counts.
 */
export type LeadTime = {
	readonly total: number | undefined;
	readonly queue: number | undefined;
	readonly runs: number | undefined;
	readonly review: number | undefined;
	readonly checks: number | undefined;
	readonly owner: number | undefined;
};
/** The first and the last time of the coordinator sessions' entries that carry a usage, in milliseconds. */
type Span = { readonly first: number; readonly last: number };
/**
 * What the coordinator's session files of a `--sessions` folder hold: their number, their usage and its cost, its
 * span, the cache write of the turn after each land call (M-04), and the number of their lines that do not parse.
 */
type Coordinator = {
	readonly sessions: number;
	readonly usage: SessionUsage | undefined;
	readonly cost: Cost;
	readonly span: Span | undefined;
	readonly afterLands: readonly number[];
	readonly unread: number;
};

/**
 * The report of `limen stats` for the project at `cwd`, as text for people, with the coordinator's sessions of the
 * folder `sessions` when it is given (D-098 (3)), each cost at the rates of the price file at `prices`, the seat's by
 * default (R-129). NOT_MIGRATED, as every read of the jobs, when a folder holds a record of an older Limen;
 * SESSIONS_NOT_FOUND when no folder is at `sessions`.
 */
export async function projectStatistics(cwd: string, sessions?: string, prices = pricesFile()): Promise<string> {
	const { jobs, records, byId, questions, lands, coordinator, skipped, cost } = await readStatistics(
		cwd,
		sessions,
		prices,
		"skip",
	);
	const times = lands.flatMap((land) => leadTimeOf(land) ?? []);
	skipped.runTimes = records.filter((record) => isTerminal(record.state) && runTime(record) === undefined).length;
	skipped.checkTimes = records
		.flatMap(ownRuns)
		.filter((run) => run.outcome !== "pending" && runDuration(run) === undefined).length;
	skipped.answerTimes = questions.filter(
		(entry) => ANSWERED.has(questionStanding(entry)) && answerTime(entry.question) === undefined,
	).length;
	skipped.noLeadTime = lands.length - times.length;
	skipped.unknownParts = unknownPartsOf(times);
	return [
		heading(records),
		...table(rowsOf(jobs)),
		...landLines(lands, byId),
		...touchpointLines(questions, lands),
		...criteriaRunLines(records),
		...coordinatorSessionLines(coordinator, lands),
		doneByLine(records),
		failedLine(records),
		...notReadLine(skipped, cost),
	].join("\n");
}

/**
 * What `limen stats` reads of the project at `cwd`, once for its report and for its signals (src/job/signals.ts, T-25),
 * where `limen forecast` and `limen ticket new --estimate` read the records alone (`readJobRecords`, R-219 Change 3):
 * its job records, each job's own transcripts and their cost at the rates of `prices`, and with `steers` "read" each
 * job's delivered steers; the questions, from the same records; the lands; and the coordinator's sessions of the folder
 * `sessions` when it is given. `skipped` holds what the read left out, the parts of what it reads alone: those of a
 * number a view prints are that view's to add.
 */
export type StatisticsRead = {
	readonly root: string;
	readonly jobs: readonly Job[];
	readonly records: readonly JobRecord[];
	readonly byId: ReadonlyMap<string, Job>;
	readonly questions: readonly QuestionEntry[];
	readonly lands: readonly Land[];
	readonly coordinator: Coordinator | undefined;
	readonly skipped: Skipped;
	/** The cost of the jobs' and the coordinator's entries, whose unpriced ones `Not read` names (R-129). */
	readonly cost: Cost;
};

/**
 * The read of `limen stats` (`StatisticsRead`) for the project at `cwd`. NOT_MIGRATED, as every read of the jobs, when
 * a folder holds a record of an older Limen; SESSIONS_NOT_FOUND when no folder is at `sessions`. A question file that
 * does not parse is counted on `Not read` (R-138 Decision (6)), where `limen status` refuses it.
 */
export async function readStatistics(
	cwd: string,
	sessions: string | undefined,
	prices: string,
	steers: "read" | "skip",
): Promise<StatisticsRead> {
	const root = limenRoot(cwd);
	const list = readPriceList(prices);
	const coordinator = sessions === undefined ? undefined : readCoordinator(sessions, list);
	const { jobs, skipped } = await readProjectJobs(root, list, steers);
	const records = jobs.map((job) => job.record);
	const questions = await readQuestions(root, records, skipped);
	const lands = landsOf(records, questions);
	if (coordinator !== undefined) {
		skipped.outsideSessions = lands.length - landsWithin(lands, coordinator.span);
		skipped.sessionLines = coordinator.unread;
	}
	const byId = new Map(jobs.map((job) => [job.record.id, job]));
	const cost = sumCosts([...jobs.map((job) => job.cost), ...(coordinator ? [coordinator.cost] : [])]);
	return { root, jobs, records, byId, questions, lands, coordinator, skipped, cost };
}

/** What the read of the job records alone gives (`readJobRecords`): the part of `StatisticsRead` with no transcript. */
export type RecordsRead = Pick<StatisticsRead, "root" | "records" | "questions" | "lands" | "skipped">;

/**
 * The read of the job records alone of the project at `root`, those of the job archive included as `limen stats` reads
 * them, but no transcript and no price file, which give only a job's tokens and cost (R-146 open point 1, R-219 Change
 * 3); with `questions` "read" the questions too, whose answers give a land's wait for the owner. `limen forecast` reads
 * its questions, and `limen ticket new --estimate` none, since no work time reads one. NOT_MIGRATED, as every read of
 * the jobs, when a folder holds a record of an older Limen.
 */
export async function readJobRecords(root: string, questions: "read" | "skip"): Promise<RecordsRead> {
	const { jobs, skipped } = await readProjectJobs(root, undefined, "skip");
	const records = jobs.map((job) => job.record);
	const asked = questions === "read" ? await readQuestions(root, records, skipped) : [];
	return { root, records, questions: asked, lands: landsOf(records, asked), skipped };
}

/**
 * The questions of the project at `root` over the records `records` (`readerOf`), each question file that does not
 * parse counted in `skipped` by its path from the root (R-138 Decision (6)).
 */
async function readQuestions(root: string, records: readonly JobRecord[], skipped: Skipped): Promise<QuestionEntry[]> {
	const unread: string[] = [];
	const questions = await projectQuestions(root, readerOf(records), unread);
	skipped.questionFiles = unread.map((file) => relative(root, file));
	return questions;
}

/**
 * The reads `projectQuestions` makes, over the records `records` that the count read, so a question counts from the
 * same records as its jobs, an archived job's included (gate 2 §2): each record's id as its folder, and the record of a
 * folder by its name. An archived job's entry then names a folder of `.limen/jobs/`, which this count never reads.
 */
function readerOf(records: readonly JobRecord[]): JobReader {
	const byId = new Map(records.map((record) => [record.id, record]));
	return { jobs: async () => [...byId.keys()], record: async (jobDir) => byId.get(basename(jobDir)) };
}

/**
 * Every job folder of the project at `root`, those of the job archive included, and what the read left out. A folder
 * of the archive that never ran (`everRan`: no record, or a `starting` one) is no job: the daily prune moved it there
 * from a start that never ran, where before R-101 it deleted it, so the counts skip it, as the claim lookup does
 * (src/integrations/github-review.ts), and stay what they were before that start (R-101 review round 2, G2). A folder
 * of `.limen/jobs/` counts as it is, since a start may still be there. Each job's cost is at the rates of `prices`,
 * with none its record alone (`readJob`), and with `steers` "read" each job's delivered steers are read too, which
 * only the signals count (the ticket's Risk).
 */
async function readProjectJobs(
	root: string,
	prices: PriceList | undefined,
	steers: "read" | "skip",
): Promise<{ readonly jobs: readonly Job[]; readonly skipped: Skipped }> {
	const jobsRoot = join(root, ".limen", "jobs");
	const folders = [
		...(await jobFolders(jobsRoot)).map((id) => ({ id, jobDir: join(jobsRoot, id), archived: false })),
		...(await archivedJobs(root)).map((job) => ({ ...job, archived: true })),
	];
	const skipped: Skipped = {
		unmigrated: (await jobFolderNames(join(root, ".limen", "unmigrated"))).length,
		noRecord: 0,
		damaged: 0,
		questionFiles: [],
		transcripts: new Map(),
		steers: new Map(),
		runTimes: 0,
		checkTimes: 0,
		answerTimes: 0,
		noLeadTime: 0,
		unknownParts: { total: 0, queue: 0, runs: 0, review: 0, checks: 0, owner: 0 },
		outsideSessions: 0,
		sessionLines: 0,
	};
	const jobs: Job[] = [];
	for (const { id, jobDir, archived } of folders) {
		const job = await readJob(jobDir, prices);
		if (archived && job !== "damaged" && !everRan(job?.record.state)) {
			continue;
		}
		if (job === undefined) {
			skipped.noRecord += 1;
		} else if (job === "damaged") {
			skipped.damaged += 1;
		} else {
			const delivered = steers === "read" ? await deliveredSteers(jobDir) : undefined;
			jobs.push({ ...job, steers: delivered });
			if (job.unread) {
				skipped.transcripts.set(id, job.unread);
			}
			if (delivered?.unread) {
				skipped.steers.set(id, delivered.unread);
			}
		}
	}
	return { jobs, skipped };
}

/**
 * The record of the folder `jobDir` with the usage of its transcripts and its cost at the rates of `prices`, its steers
 * not read: undefined when the folder holds no record, and "damaged" when its record does not parse. With no `prices`
 * the record alone, with no usage and a cost of nothing, since no transcript is read (`readJobRecords`).
 */
async function readJob(jobDir: string, prices: PriceList | undefined): Promise<Job | "damaged" | undefined> {
	const record = await recordOrDamage(jobDir);
	if (record instanceof LimenError) {
		return unparsed(record);
	}
	if (record === undefined) {
		return undefined;
	}
	if (prices === undefined) {
		return { record, usage: undefined, cost: sumCosts([]), unread: 0, steers: undefined };
	}
	const { entries, unread } = readOwnEntries(jobDir, record.startedAt);
	const cost = costOfEntries(entries, prices);
	return { record, usage: usageOf(entries), cost, unread: unread.length, steers: undefined };
}
/** A record the read refused (BAD_DATA) does not parse; a folder an older Limen wrote (NOT_MIGRATED) goes on (T-01). */
function unparsed(error: LimenError): "damaged" {
	if (error.code === "BAD_DATA") {
		return "damaged";
	}
	throw error;
}

/**
 * The time from a finished job's first transition to the one into its terminal state; undefined when its transitions
 * give none, as for a migrated record with no start time (D-057 (4)).
 */
function runTime(record: JobRecord): number | undefined {
	const [first] = record.transitions;
	const end = record.transitions.findLast((transition) => transition.to === record.state);
	if (first === undefined || end === undefined || end === first) {
		return undefined;
	}
	const ms = Date.parse(end.at) - Date.parse(first.at);
	return ms >= 0 ? ms : undefined;
}
/** The run time of a finished job; undefined for a job that has not finished, whose run has no end yet. */
function finishedRun(record: JobRecord): number | undefined {
	return isTerminal(record.state) ? runTime(record) : undefined;
}

/** A land while `landsOf` builds it, its jobs and its questions still growing. */
type Building = {
	readonly job: JobRecord;
	readonly landed: Landed;
	readonly jobs: JobRecord[];
	readonly questions: QuestionEntry[];
};

/**
 * The lands of `records` (D-098 (1)), in the order they landed: each job with a `landed` marker, the jobs its `parent`
 * chain reaches, the reviewers of its branch, and the questions of `questions` that belong to it (`questionLand`), from
 * the records and the question files alone, never from Git. A job belongs to at most one land: a chain stops at a job
 * another land holds or that landed itself, so a parent that two lands reach belongs to the first; a reviewer of a
 * branch that several lands share belongs to the first of them that landed after its start, else to the last.
 */
export function landsOf(records: readonly JobRecord[], questions: readonly QuestionEntry[]): Land[] {
	const byId = new Map(records.map((record) => [record.id, record]));
	const lands = records
		.flatMap((job): Building[] =>
			job.landed === undefined ? [] : [{ job, landed: job.landed, jobs: [job], questions: [] }],
		)
		.sort((a, b) => order(a.landed.at, b.landed.at) || order(a.job.id, b.job.id));
	const taken = new Set(lands.map(({ job }) => job.id));
	for (const land of lands) {
		let parent = byId.get(land.job.parent ?? "");
		while (parent !== undefined && !taken.has(parent.id)) {
			taken.add(parent.id);
			land.jobs.push(parent);
			parent = byId.get(parent.parent ?? "");
		}
	}
	for (const reviewer of records.filter((record) => record.role === "reviewer" && !taken.has(record.id))) {
		const own = lands.filter((land) => sameBranch(land.job, reviewer));
		const start = Date.parse(reviewer.startedAt ?? "");
		(own.find((land) => start <= Date.parse(land.landed.at)) ?? own.at(-1))?.jobs.push(reviewer);
	}
	for (const entry of questions) {
		questionLand(entry, lands)?.questions.push(entry);
	}
	return lands;
}
/** Whether two jobs work on the same branch of the same repository. */
function sameBranch(a: JobRecord, b: JobRecord): boolean {
	return a.branch !== null && a.branch === b.branch && a.repo === b.repo;
}
/**
 * The land of `lands` that the question `entry` belongs to (D-242 (5)): the land of the job that asked it, else, by its
 * ticket (`questionTicket`), the first land of that ticket that landed after it was asked; none for a question of no
 * ticket, of a ticket that did not land, or asked after its ticket's last land, whose lead time had ended by then (R-076
 * open point 5, R-138 Decision (5)).
 */
function questionLand<T extends Land>(entry: QuestionEntry, lands: readonly T[]): T | undefined {
	const asker = entry.job?.id;
	const own = asker === undefined ? undefined : lands.find((land) => land.jobs.some((job) => job.id === asker));
	const ticket = questionTicket(entry);
	const ofTicket = ticket === undefined ? [] : lands.filter((land) => landTicket(land) === ticket);
	const asked = Date.parse(entry.question.asked);
	return own ?? ofTicket.find((land) => asked <= Date.parse(land.landed.at));
}
/** The number of the ticket of `land`: that of the first of its jobs, the landed job first, whose record names one. */
export function landTicket(land: Land): string | undefined {
	const path = land.jobs.find((record) => record.ticket !== undefined)?.ticket;
	return path === undefined ? undefined : ticketNumberOf(path);
}

/**
 * The lead time of `land` and its parts (M-06); undefined for a land by `limen ticket done`, the record migrated or not,
 * whose `landed` time holds a day only (`isDayOnly`, defined with the `landed` marker in src/job/record.ts, T-25 (2)):
 * the ticket's day at midnight UTC, where every other land holds the time of its merge or its closing commit (D-098 (5)
 * (d)). A closing commit made at exactly midnight UTC is then left out too: a number is missing and named on `Not
 * read`, none is guessed (D-057 (4)).
 */
export function leadTimeOf(land: Land): LeadTime | undefined {
	if (isDayOnly(land.landed.at)) {
		return undefined;
	}
	const starts = land.jobs.map(startOf);
	const start = starts.every((each) => each !== undefined) ? Math.min(...starts) : undefined;
	return {
		total: start === undefined ? undefined : elapsed(Date.parse(land.landed.at) - start),
		queue: sum(land.jobs.map(queueTime)),
		...workParts(land),
		owner: ownerWait(land),
	};
}
/** The parts of a land's lead time that are work: its jobs' run parts but the reviewers', the reviewers', checks. */
type WorkParts = Pick<LeadTime, "runs" | "review" | "checks">;
/**
 * The work parts of `land`, the one place they are computed (T-25 (2)): the lead time takes them, and so does the work
 * time (`workTimeOf`). They come from its jobs' records alone, so a land by `limen ticket done` has them too.
 */
function workParts(land: Land): WorkParts {
	const reviewer = (record: JobRecord) => record.role === "reviewer";
	return {
		runs: sum(land.jobs.filter((record) => !reviewer(record)).map(runPart)),
		review: sum(land.jobs.filter(reviewer).map(runPart)),
		checks: sum(land.jobs.map(checkTime)),
	};
}
/**
 * The work time of `land` (D-263 (3), R-219 Decision 1): the sum of its parts `runs`, `review` and `checks`, not its
 * queue, its quota stops or its wait for the owner, which measure waiting more than work; undefined when one part is
 * unknown, as for a migrated record. A criteria run starts after its job's end and a quota stop ends a job, so the
 * parts do not overlap and the wait for a reset lies between two jobs. It needs no time of the land, so a land by
 * `limen ticket done`, which has no lead time, has one.
 */
export function workTimeOf(land: Land): number | undefined {
	const { runs, review, checks } = workParts(land);
	return sum([runs, review, checks]);
}

/**
 * A closed ticket, one in `done/`, with what its estimate is compared with (R-219 Change 3): its number, its title, its
 * estimate as written or null, its work time, and the time of its last land; both undefined when no land names it.
 */
export type ClosedWork = {
	readonly code: string;
	readonly title: string;
	readonly estimate: string | null;
	readonly workTime: number | undefined;
	readonly lastLand: number | undefined;
};
/**
 * Each ticket of `tickets` in `done/`, in their order, with its work time over `lands`: the sum of the work times of
 * every land that names it (`landTicket`), a land by `limen ticket done` and each land of `limen land --keep-open`
 * included, since each did a part of its work; undefined when no land names it or one land's work time is unknown.
 * `limen forecast` compares it with the estimate, and `limen ticket new --estimate` lists it (R-219 Changes 4 and 5).
 */
export function closedWorkTimes(tickets: readonly TicketRecord[], lands: readonly Land[]): ClosedWork[] {
	return tickets
		.filter(({ lane }) => lane === "done")
		.map(({ code, title, estimate }) => {
			const own = lands.filter((land) => landTicket(land) === code);
			const workTime = own.length === 0 ? undefined : sum(own.map(workTimeOf));
			const lastLand = own.length === 0 ? undefined : Math.max(...own.map((land) => Date.parse(land.landed.at)));
			return { code, title, estimate, workTime, lastLand };
		});
}
/**
 * The time of a job's own criteria runs (R-159), a run a continuation copied from its parent left to the parent
 * (`ownRuns`); undefined when a run has no time, and for a migrated record, which holds no criteria run whether it ran
 * any or not (D-057 (4)).
 */
function checkTime(record: JobRecord): number | undefined {
	return record.migrated === undefined ? sum(ownRuns(record).map(runDuration)) : undefined;
}
/** The criteria runs of `record` that its own runner ran, never one a continuation copied from its parent (R-159). */
function ownRuns(record: JobRecord): CriteriaRun[] {
	return (record.criteriaRuns ?? []).filter((run) => run.copiedFrom === undefined);
}
/** The time from a criteria run's start to its end; undefined while it has either not. */
function runDuration(run: CriteriaRun): number | undefined {
	return run.startedAt === null || run.endedAt === null
		? undefined
		: elapsed(Date.parse(run.endedAt) - Date.parse(run.startedAt));
}
/**
 * A land's wait for the owner: the sum of its questions' waits (`waitTime`); undefined when one has none, and for a
 * land with a migrated record, whose questions no record holds (D-057 (4)).
 */
function ownerWait(land: Land): number | undefined {
	return land.jobs.some((record) => record.migrated !== undefined) ? undefined : sum(land.questions.map(waitTime));
}
/**
 * The time from a question's asking to its answer, or to an escalation's resolution (R-076 Decision (1)); undefined
 * while it is open, and when the later time comes first.
 */
function answerTime(question: Question): number | undefined {
	const end = question.answer?.at ?? question.resolved?.at;
	return end === undefined ? undefined : elapsed(Date.parse(end) - Date.parse(question.asked));
}
/**
 * How long the question `entry` kept its land waiting for the owner: its time to an answer (`answerTime`), else, when
 * `limen abandon` gave up on the job that asked it, the time to that abandon, which ended the wait (R-138 Decision
 * (4)); undefined while it is open, and when the later time comes first.
 */
function waitTime(entry: QuestionEntry): number | undefined {
	const abandoned = entry.job?.record.abandoned;
	if (abandoned !== undefined && questionStanding(entry) === "abandoned") {
		return elapsed(Date.parse(abandoned.at) - Date.parse(entry.question.asked));
	}
	return answerTime(entry.question);
}
/**
 * A finished job's run part of a lead time: its run time less its own queue wait, which the part `queue` counts;
 * undefined when either is unknown, as for a migrated record, whose queue wait is.
 */
function runPart(record: JobRecord): number | undefined {
	const run = finishedRun(record);
	const queue = queueTime(record);
	return run === undefined || queue === undefined ? undefined : elapsed(run - queue);
}
/** Of the lead times `times`, by each part, the number whose part the records cannot give. */
function unknownPartsOf(times: readonly LeadTime[]): Record<keyof LeadTime, number> {
	const unknown = (part: keyof LeadTime) => times.filter((time) => time[part] === undefined).length;
	return {
		total: unknown("total"),
		queue: unknown("queue"),
		runs: unknown("runs"),
		review: unknown("review"),
		checks: unknown("checks"),
		owner: unknown("owner"),
	};
}
/** The earliest of a job's start and its entry into the start queue; undefined when its record holds neither. */
function startOf(record: JobRecord): number | undefined {
	const times = [record.startedAt, waitOf(record)?.since].flatMap((time) => (time ? [Date.parse(time)] : []));
	return times.length ? Math.min(...times) : undefined;
}
/**
 * A job's wait in the start queue, as `timeWaited` gives it, one function for `limen show`, the wake and this count
 * (T-25 (2)): 0 for a job that never queued, undefined while its wait has no end, and for a migrated record, which
 * holds no queue wait whether it waited or not (D-057 (4)).
 */
function queueTime(record: JobRecord): number | undefined {
	if (record.migrated !== undefined) {
		return undefined;
	}
	const wait = waitOf(record);
	if (wait === undefined) {
		return 0;
	}
	const waited = timeWaited(wait);
	return waited === undefined ? undefined : elapsed(waited);
}
/** The sum of `parts`, undefined when one of them is. */
function sum(parts: readonly (number | undefined)[]): number | undefined {
	let total = 0;
	for (const part of parts) {
		if (part === undefined) {
			return undefined;
		}
		total += part;
	}
	return total;
}
/** `ms`, the time from one recorded time to a later one; undefined when the later one comes first, which gives none. */
function elapsed(ms: number): number | undefined {
	return ms >= 0 ? ms : undefined;
}
/**
 * The number of `lands` whose time lies within `span`; none without a span. A land by `limen ticket done` holds only
 * its day (`isDayOnly`), so it lies within when that day lies from the day of the span's first entry to the day of its
 * last, each taken as `ticket done` takes the ticket's day, the local one (src/spec/lanes.ts). Any other land lies
 * within by its time.
 */
function landsWithin(lands: readonly Land[], span: Span | undefined): number {
	if (span === undefined) {
		return 0;
	}
	const first = localDay(new Date(span.first));
	const last = localDay(new Date(span.last));
	return lands.filter(({ landed }) => {
		if (isDayOnly(landed.at)) {
			const day = landed.at.slice(0, 10);
			return day >= first && day <= last;
		}
		const at = Date.parse(landed.at);
		return at >= span.first && at <= span.last;
	}).length;
}

/**
 * The coordinator's session files directly in the folder `dir` (D-098 (3)), each line through the one transcript
 * reader, every entry of a file counted, those of an abandoned branch of Pi's tree too, since their tokens were spent,
 * and priced at the rates of `prices`. SESSIONS_NOT_FOUND when no folder is there.
 */
function readCoordinator(dir: string, prices: PriceList): Coordinator {
	const names = sessionFiles(dir);
	if (names === undefined) {
		throw usageError(
			"SESSIONS_NOT_FOUND",
			`no folder ${dir}; --sessions names the folder of the project's coordinator sessions, or a copy of it`,
			"limen stats --help",
		);
	}
	const entries: SessionEntry[] = [];
	const afterLands: number[] = [];
	let unread = 0;
	for (const name of names) {
		const file = readSessionFile(join(dir, name));
		unread += file.unread.length;
		for (const entry of file.entries) {
			entries.push(entry);
		}
		for (const write of turnsAfterLands(file.entries)) {
			afterLands.push(write);
		}
	}
	const cost = costOfEntries(entries, prices);
	return { sessions: names.length, usage: usageOf(entries), cost, span: spanOf(entries), afterLands, unread };
}
/** The first and the last time of the entries that carry a usage, the ones the count takes; undefined for none. */
function spanOf(entries: readonly SessionEntry[]): Span | undefined {
	let span: Span | undefined;
	for (const { at, usage } of entries) {
		if (usage !== undefined) {
			span = { first: Math.min(span?.first ?? at, at), last: Math.max(span?.last ?? at, at) };
		}
	}
	return span;
}
/**
 * The cache write of the turn after each land in one session's entries (M-04, A-037). A land is a bash call of an
 * assistant message that runs `limen land` or `limen ticket done`; its turn is the first assistant message after the
 * next message that starts a run, the owner's or Limen's, because the prefix the land changes is built once per run
 * (E-11). A land whose session holds no such turn gives none.
 */
function turnsAfterLands(entries: readonly SessionEntry[]): number[] {
	const writes: number[] = [];
	for (const [index, entry] of entries.entries()) {
		const lands = isTurn(entry) ? entry.commands.filter(runsLand).length : 0;
		const turn = lands ? turnAfterNextRun(entries.slice(index + 1)) : undefined;
		for (let land = 0; turn?.usage !== undefined && land < lands; land += 1) {
			writes.push(turn.usage.cacheWrite);
		}
	}
	return writes;
}
/** The first assistant message of `later` after its first message that starts a run. */
function turnAfterNextRun(later: readonly SessionEntry[]): SessionEntry | undefined {
	const run = later.findIndex(startsRun);
	return run === -1 ? undefined : later.slice(run + 1).find(isTurn);
}
/**
 * Whether the shell call `command` runs `limen land` or `limen ticket done` as one of its simple commands; one that
 * asks for the command's help lands nothing.
 */
function runsLand(command: string): boolean {
	return simpleCommands(command).some((words) => LAND_COMMAND.test(words) && !HELP.test(words));
}

/** The rows of the jobs, one per route and role, sorted by route, then role. */
function rowsOf(jobs: readonly Job[]): Row[] {
	const rows = new Map<string, Row>();
	for (const { record, usage, cost } of jobs) {
		const route = routeText(record.route);
		const role = named(record.role);
		const key = `${route}\n${role}`;
		const row = rows.get(key) ?? emptyRow(route, role);
		rows.set(key, row);
		row.jobs += 1;
		row.done += record.state === "done" ? 1 : 0;
		row.failed += record.state === "failed" ? 1 : 0;
		row.runMs += isTerminal(record.state) ? (runTime(record) ?? 0) : 0;
		row.input += usage?.input ?? 0;
		row.cacheWrite += usage?.cacheWrite ?? 0;
		row.cacheRead += usage?.cacheRead ?? 0;
		row.output += usage?.output ?? 0;
		row.cost = sumCosts([row.cost, cost]);
	}
	return [...rows.values()].sort((a, b) => order(a.route, b.route) || order(a.role, b.role));
}
function emptyRow(route: string, role: string): Row {
	const tokens = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
	return { route, role, jobs: 0, done: 0, failed: 0, runMs: 0, ...tokens, cost: sumCosts([]) };
}
/** The order of two texts by their code units, the same in every locale. */
export function order(a: string, b: string): number {
	return a < b ? -1 : Number(a > b);
}

/**
 * The route as `<provider>/<model> <thinking>`, each part the record does not hold named. Its time limit is no part of
 * it, so a change of the limit adds no row; `limen show` gives a job's limit (R-076 Decision (2)).
 */
export function routeText(route: Route): string {
	return `${named(route.provider)}/${named(route.model)} ${named(route.thinking)}`;
}
function named(part: string | null): string {
	return part?.trim() ? part : UNKNOWN;
}

/** `Jobs by route and role (<n> records, <first day> to <last day>)`, from the days the records started. */
function heading(records: readonly JobRecord[]): string {
	return `Jobs by route and role (${recordSpan(records)})`;
}
/** `<n> records, <first day> to <last day>`, from the days the records started; the number alone when none has one. */
export function recordSpan(records: readonly JobRecord[]): string {
	const days = records.flatMap((record) => (record.startedAt ? [record.startedAt.slice(0, 10)] : [])).sort();
	const [first] = days;
	const span = first === undefined ? "" : `, ${first} to ${days.at(-1)}`;
	return `${counted(records.length, "record")}${span}`;
}

/** The table: a line of headers, then one line per row; nothing when there is no row. */
function table(rows: readonly Row[]): string[] {
	if (rows.length === 0) {
		return [];
	}
	const lines = [
		HEADERS,
		...rows.map((row) => [
			row.route,
			row.role,
			String(row.jobs),
			String(row.done),
			String(row.failed),
			runTimeText(row.runMs),
			tokenText(row.input),
			tokenText(row.cacheWrite),
			tokenText(row.cacheRead),
			tokenText(row.output),
			costText(row.cost),
		]),
	];
	return aligned(lines, TEXT_COLUMNS);
}
/**
 * The cells of `lines`, the first one's headers, as columns two spaces apart after two spaces, each as wide as its
 * widest cell: the first `text` columns aligned left, the numbers after them right.
 */
function aligned(lines: readonly (readonly string[])[], text: number): string[] {
	const [headers = []] = lines;
	const widths = headers.map((_, column) => Math.max(...lines.map((line) => line[column]?.length ?? 0)));
	const cell = (value: string, column: number) =>
		column < text ? value.padEnd(widths[column] ?? 0) : value.padStart(widths[column] ?? 0);
	return lines.map((line) => `  ${line.map(cell).join("  ")}`);
}
/**
 * `items` after `head`, joined by ` · `, in lines of at most `WIDTH` (T-10): the first item goes on the first line, and
 * an item that would pass the width starts a new line, after `indent`, two spaces unless a caller gives another.
 */
export function wrappedItems(head: string, items: readonly string[], indent = "  "): string[] {
	const lines: string[] = [];
	let line = head;
	for (const [index, item] of items.entries()) {
		if (index === 0) {
			line = `${line}${item}`;
		} else if (line.length + " · ".length + item.length > WIDTH) {
			lines.push(line);
			line = `${indent}${item}`;
		} else {
			line = `${line} · ${item}`;
		}
	}
	return [...lines, line];
}
/** Hours and minutes, as `29 h 40`. */
function runTimeText(ms: number): string {
	const minutes = Math.round(ms / 60_000);
	return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}
/**
 * A number of tokens as D-073's table writes it: as it is below 1,000, in thousands while it rounds to fewer than 100
 * of them and in millions above, with one decimal while the rounded number of the unit is below 10, as `950`, `7.0k`,
 * `44k`, `0.8M` and `201M`. The unit and the decimal follow the rounded value, so 9,950 is `10k`, not `10.0k`, and
 * 99,500 is `0.1M`, not `100k`.
 */
function tokenText(tokens: number): string {
	if (tokens < 1_000) {
		return String(tokens);
	}
	return Math.round(tokens / 1_000) < 100 ? unitText(tokens, 1_000, "k") : unitText(tokens, 1_000_000, "M");
}
/**
 * `tokens` in the unit of `size` tokens: rounded half up to tenths of it, as `9.9k`, while that is below 10, and to
 * whole units above. The tenths come from a division by a tenth of the unit, which keeps a half exact (9,950 / 100 is
 * 99.5), where `toFixed(1)` of 9.95, a number with no exact binary form, gives `9.9`.
 */
function unitText(tokens: number, size: number, unit: string): string {
	const tenths = Math.round(tokens / (size / 10));
	return tenths < 100 ? `${Math.floor(tenths / 10)}.${tenths % 10}${unit}` : `${Math.round(tokens / size)}${unit}`;
}

/**
 * The lines of the lands (D-098 (4), variant A): their number and the days of the first and the last, then per land,
 * the total over the lands divided by their number, the jobs and the tokens by class of their jobs' own transcripts
 * (M-07) and their cost, the coordinator's not added (D-098 (5) (e)); then the median lead time, and on the lines after
 * it the median of each of its parts over the lands that have it (M-06), within `WIDTH` (T-10). One line `Lands: none`
 * when there is no land.
 */
function landLines(lands: readonly Land[], byId: ReadonlyMap<string, Job>): string[] {
	if (lands.length === 0) {
		return ["Lands: none"];
	}
	const days = lands.map((land) => land.landed.at.slice(0, 10)).sort();
	const jobs = lands.flatMap((land) => land.jobs);
	const total = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
	for (const job of jobs) {
		const usage = byId.get(job.id)?.usage;
		total.input += usage?.input ?? 0;
		total.cacheWrite += usage?.cacheWrite ?? 0;
		total.cacheRead += usage?.cacheRead ?? 0;
		total.output += usage?.output ?? 0;
	}
	const cost = sumCosts(jobs.flatMap((job) => byId.get(job.id)?.cost ?? []));
	const per = (tokens: number) => tokenText(Math.round(tokens / lands.length));
	const times = lands.flatMap((land) => leadTimeOf(land) ?? []);
	const part = (key: keyof LeadTime) => durationText(median(times.flatMap((time) => time[key] ?? [])));
	const parts = LEAD_PARTS.filter(([key]) => key !== "total").map(([key, name]) => `${name} ${part(key)}`);
	return [
		`Lands (${lands.length}, ${days[0]} to ${days.at(-1)}), per land: jobs ${tenthsText(jobs.length, lands.length)}` +
			` · input ${per(total.input)} · cache write ${per(total.cacheWrite)} · cache read ${per(total.cacheRead)}` +
			` · output ${per(total.output)} · cost ${costText({ ...cost, dollars: cost.dollars / lands.length })}`,
		`Lead time per land (median): ${part("total")}`,
		...wrappedItems("  ", parts),
	];
}

/**
 * The questions to the owner (T-05 (6), T-40, M-08): their number and the days of the first and the last asked; a
 * table of each kind, with how many were asked, answered from the sources, answered by the owner, resolved, abandoned
 * and open, and the median time to an answer of those answered or resolved (R-076 Decision (1)); their count by cause;
 * then the questions per landed ticket, and those of no ticket apart. One line `Questions: none` when there is none.
 */
function touchpointLines(entries: readonly QuestionEntry[], lands: readonly Land[]): string[] {
	if (entries.length === 0) {
		return ["Questions: none"];
	}
	const days = entries.map(({ question }) => question.asked.slice(0, 10)).sort();
	const rows = QUESTION_KINDS.map((kind) =>
		kindRow(
			kind,
			entries.filter(({ question }) => question.kind === kind),
		),
	);
	return [
		`Questions (${entries.length}, ${days[0]} to ${days.at(-1)})`,
		...aligned([QUESTION_HEADERS, ...rows], 1),
		...wrappedItems("Questions by cause: ", causeItems(entries)),
		...perTicketLines(entries, lands),
	];
}
/** The row of the questions' table of `kind`, whose questions are `entries`. */
function kindRow(kind: QuestionKind, entries: readonly QuestionEntry[]): string[] {
	const standings = entries.map(questionStanding);
	const counts = QUESTION_STANDINGS.map((standing) => String(standings.filter((each) => each === standing).length));
	const time = median(entries.flatMap(({ question }) => answerTime(question) ?? []));
	return [kind, String(entries.length), ...counts, durationText(time)];
}
/**
 * Where the question `entry` stands: answered from the sources or by the owner, as its answer's shape says (R-180),
 * resolved by the owner channel, abandoned when `limen abandon` gave up on the job that asked it before any of them
 * (R-138 Decision (4)), or open.
 */
function questionStanding({ question, job }: QuestionEntry): QuestionStanding {
	if (question.answer !== undefined) {
		return "decision" in question.answer ? "by the owner" : "from sources";
	}
	if (question.resolved !== undefined) {
		return "resolved";
	}
	return job?.record.abandoned === undefined ? "open" : "abandoned";
}
/** `<cause> <n>` for each cause of `entries` (`causeOf`), the most frequent first and, at an equal count, by name. */
function causeItems(entries: readonly QuestionEntry[]): string[] {
	const causes = new Map<string, number>();
	for (const entry of entries) {
		const cause = causeOf(entry);
		causes.set(cause, (causes.get(cause) ?? 0) + 1);
	}
	return [...causes].sort(([a, m], [b, n]) => n - m || order(a, b)).map(([cause, n]) => `${cause} ${n}`);
}
/**
 * The cause of a question (T-40, D-242 (5)): the round limit for an escalation, else its asker, the role of the job
 * that asked it, `unknown` for a record that holds none, or the coordinator.
 */
export function causeOf({ question, job }: QuestionEntry): string {
	if (question.kind === "escalation") {
		return ROUND_LIMIT;
	}
	return job === undefined ? "coordinator" : named(job.record.role);
}
/**
 * The questions per landed ticket (M-08): those of the tickets of `lands` (`questionTicket`) over the number of those
 * tickets, all of them and per kind, `—` with no landed ticket; then the questions of no ticket, counted apart, when
 * there are some (R-145).
 */
function perTicketLines(entries: readonly QuestionEntry[], lands: readonly Land[]): string[] {
	const landed = landedTickets(lands);
	const kinds = QUESTION_KINDS.map((kind) => {
		const ofKind = entries.filter(({ question }) => question.kind === kind);
		return `${kind} ${perLandedTicket(ofKind, landed)}`;
	});
	const none = entries.filter((entry) => questionTicket(entry) === undefined).length;
	return [
		...wrappedItems(`Questions per landed ticket (${counted(landed.size, "ticket")}): `, [
			perLandedTicket(entries, landed),
			...kinds,
		]),
		...(none ? [`Questions of no ticket: ${none}`] : []),
	];
}
/** The numbers of the tickets of `lands` (`landTicket`). */
export function landedTickets(lands: readonly Land[]): ReadonlySet<string> {
	return new Set(lands.flatMap((land) => landTicket(land) ?? []));
}
/**
 * The questions of `entries` per landed ticket (M-08): those whose ticket (`questionTicket`) is one of `landed` over
 * the number of those tickets, `—` with none.
 */
export function perLandedTicket(entries: readonly QuestionEntry[], landed: ReadonlySet<string>): string {
	const count = entries.filter((entry) => landed.has(questionTicket(entry) ?? "")).length;
	return landed.size ? tenthsText(count, landed.size) : NONE;
}

/**
 * The criteria runs of `records` (R-159, R-076 Decision (4)): each job's own runs, never a continuation's copy, by
 * outcome in the order of `RUN_OUTCOMES`, and the median time of those with one; one line `Criteria runs: none` when no
 * job has a run.
 */
function criteriaRunLines(records: readonly JobRecord[]): string[] {
	const runs = records.flatMap(ownRuns);
	if (runs.length === 0) {
		return ["Criteria runs: none"];
	}
	const outcomes = RUN_OUTCOMES.flatMap((outcome) => {
		const count = runs.filter((run) => run.outcome === outcome).length;
		return count ? [`${outcome} ${count}`] : [];
	});
	const time = durationText(median(runs.flatMap((run) => runDuration(run) ?? [])));
	return wrappedItems(`Criteria runs (${runs.length}): `, [...outcomes, `median time ${time}`]);
}

/**
 * The two lines of the coordinator's sessions, only with `--sessions` (D-098 (3), (4)): their number, their turns and
 * the days of their span, with their tokens by class and their cost; then the cache read per turn, per land whose
 * time lies within the span (M-03, D-098 (2)), and the median and the largest cache write of the turn after a land
 * (M-04).
 */
export function coordinatorSessionLines(coordinator: Coordinator | undefined, lands: readonly Land[]): string[] {
	if (coordinator === undefined) {
		return [];
	}
	const { sessions, usage, cost, span, afterLands } = coordinator;
	const turns = usage?.turns ?? 0;
	const read = usage?.cacheRead ?? 0;
	const within = landsWithin(lands, span);
	const days = span === undefined ? "" : `, ${dayOf(span.first)} to ${dayOf(span.last)}`;
	const tokens =
		`input ${tokenText(usage?.input ?? 0)} · cache write ${tokenText(usage?.cacheWrite ?? 0)}` +
		` · cache read ${tokenText(read)} · output ${tokenText(usage?.output ?? 0)} · cost ${costText(cost)}`;
	const perTurn = turns ? tokenText(Math.round(read / turns)) : NONE;
	const perLand = within ? tokenText(Math.round(read / within)) : NONE;
	return [
		`Coordinator (${counted(sessions, "session")}, ${counted(turns, "turn")}${days}): ${tokens}`,
		`Coordinator cache read: ${perTurn} per turn · ${perLand} per land · first turn after a land: ${afterLandText(afterLands)}`,
	];
}
/** The cache write of the turns after the lands: `cache write <median> median, <largest> max (<n> lands)`. */
function afterLandText(writes: readonly number[]): string {
	const middle = median(writes);
	if (middle === undefined) {
		return "none found";
	}
	const largest = writes.reduce((most, write) => Math.max(most, write), 0);
	return `cache write ${tokenText(Math.round(middle))} median, ${tokenText(largest)} max (${counted(writes.length, "land")})`;
}
/** The middle of `values` in order, or the mean of the two middle ones for an even count; undefined for none. */
export function median(values: readonly number[]): number | undefined {
	const sorted = [...values].sort((a, b) => a - b);
	const half = Math.floor(sorted.length / 2);
	const high = sorted[half];
	if (high === undefined) {
		return undefined;
	}
	return sorted.length % 2 ? high : ((sorted[half - 1] ?? high) + high) / 2;
}
/** A time as `runTimeText` writes it, or `—` when the records cannot give it. */
export function durationText(ms: number | undefined): string {
	return ms === undefined ? NONE : runTimeText(ms);
}
/** `count` divided by `of`, rounded half up to tenths, as `2.7`. */
export function tenthsText(count: number, of: number): string {
	const tenths = Math.round((count * 10) / of);
	return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}
/** The UTC day of a time in milliseconds, as `2026-11-02`. */
export function dayOf(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/**
 * `Done by coordinator, by role: <role> <n> · …` (A-032, R-186 Decision (3)): the `done` jobs whose record says the
 * coordinator declared them done, `doneBy`, by role, the most first and, at an equal count, by the role's name, a
 * record with no role as `unknown`; `none` when there is none. A declared done that its read-only check ended `failed`
 * is no done.
 */
function doneByLine(records: readonly JobRecord[]): string {
	const roles = new Map<string, number>();
	for (const record of records.filter((each) => each.state === "done" && each.doneBy === "coordinator")) {
		const role = record.role ?? UNKNOWN;
		roles.set(role, (roles.get(role) ?? 0) + 1);
	}
	const items = [...roles].sort(([a, m], [b, n]) => n - m || a.localeCompare(b)).map(([role, n]) => `${role} ${n}`);
	return `Done by coordinator, by role: ${items.length ? items.join(" · ") : "none"}`;
}
/**
 * `Failed by kind: <kind> <n> · …`, the most frequent first and, at an equal count, in the order of A-016's kinds, a
 * failure with no known kind last as `unknown`; `none` when no job failed.
 */
function failedLine(records: readonly JobRecord[]): string {
	const kinds = new Map<string, number>();
	for (const record of records.filter((each) => each.state === "failed")) {
		const kind = failureKind(record);
		kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
	}
	const rank = (kind: string) => KIND_ORDER.get(kind) ?? FAILURE_KINDS.length;
	const items = [...kinds].sort(([a, m], [b, n]) => n - m || rank(a) - rank(b)).map(([kind, n]) => `${kind} ${n}`);
	return `Failed by kind: ${items.length ? items.join(" · ") : "none"}`;
}
/** The failure kind of a failed job's record (A-016), `unknown` when the record holds none. */
export function failureKind(record: JobRecord): string {
	return record.failure?.kind ?? UNKNOWN;
}

/**
 * `Not read: …`, each thing the count left out with its number: what the read could not read (`readParts`); the run
 * times its transitions do not give; the times of the criteria runs that ended without one, and the times to an answer
 * of the questions answered or resolved without one; the lead time of the lands by `limen ticket done`, then of the
 * other lands each part of the lead time whose median leaves them out; with `--sessions`, the lands outside the
 * coordinator sessions' span and the lines of those sessions that do not parse (D-098 (4)); then the cost of the
 * entries of `unpriced`, the jobs' and the coordinator's, that the price file cannot price, by reason, which makes each
 * sum they belong to `unknown` (R-129). A count a view does not add is 0 and names nothing, so the signals' line names
 * only what limits what the read saw (R-138 Decision (8)). No line when nothing was left out.
 */
export function notReadLine(skipped: Skipped, unpriced: Cost): string[] {
	const { runTimes, checkTimes, answerTimes, noLeadTime, unknownParts, outsideSessions, sessionLines } = skipped;
	const parts = [
		...readParts(skipped),
		runTimes ? `the run time of ${counted(runTimes, "finished job")}` : "",
		checkTimes ? `the time of ${counted(checkTimes, "criteria run")}` : "",
		answerTimes ? `the time to an answer of ${counted(answerTimes, "question")}` : "",
		noLeadTime ? `the lead time of ${counted(noLeadTime, "land")} by limen ticket done` : "",
		...LEAD_PARTS.map(([part, name]) =>
			unknownParts[part] ? `the ${name} of ${counted(unknownParts[part], "land")}` : "",
		),
		outsideSessions ? `${counted(outsideSessions, "land")} outside the coordinator sessions' span` : "",
		sessionLines ? `${counted(sessionLines, "line")} of the coordinator sessions` : "",
		...unpricedText(unpriced).map((entries) => `the cost of ${entries}`),
	].filter(Boolean);
	return parts.length ? [`Not read: ${parts.join(" · ")}`] : [];
}
/**
 * What the read itself could not read, each with its number: the folders of `.limen/unmigrated/` with no pointer, since
 * a second `limen migrate` has nothing to do with them (D-073); a folder with no record and a record that does not
 * parse with `limen status --all`, which lists both; the question files that do not parse, by their path, which `limen
 * status` refuses (R-138 Decision (6)); the lines of a job's transcripts that do not parse, with the job; and, with the
 * steers read, the delivered steers of a job that give no origin, with the job (R-138 Decision (7)). `limen forecast`
 * names the same but the transcripts' lines, which give only a cost (src/job/forecasting.ts, R-146 Decision 4), and
 * `limen ticket new --estimate` names neither those nor the question files, which give no work time (R-219 Change 5).
 */
export function readParts(skipped: Skipped): string[] {
	const { unmigrated, noRecord, damaged, questionFiles, transcripts, steers } = skipped;
	const files = questionFiles.length;
	return [
		unmigrated ? `${counted(unmigrated, "folder")} in .limen/unmigrated/` : "",
		noRecord ? `${counted(noRecord, "folder")} with no record (limen status --all)` : "",
		damaged
			? `${damaged} ${damaged === 1 ? "record that does" : "records that do"} not parse (limen status --all)`
			: "",
		files
			? `${counted(files, "question file")} that ${files === 1 ? "does" : "do"} not parse (${questionFiles.join(", ")})`
			: "",
		...[...transcripts].map(([id, lines]) => `${counted(lines, "transcript line")} of ${id}`),
		...[...steers].map(([id, entries]) => `${counted(entries, "delivered steer")} of ${id}`),
	];
}
/** `1 record`, `2 records`. */
export function counted(count: number, noun: string): string {
	return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
