// The ticket folders under spec/features/ (T-26 (2)): `limen ticket new` writes one in `planned/` with the next free
// number, its front matter through the one writer (src/spec/front-matter.ts), with `--estimate` its estimate (D-204
// (1)) and a `## Estimate` for its basis, after it listed the closed tickets with their work times from the job records
// (D-263 (4), R-219), with `--survey` the criteria of a survey ticket through the one writer of a criterion
// (src/spec/acceptance.ts, T-34 (2)); the same writer writes whole the ticket `limen decide --answers` opens
// (src/owner/decision-changes.ts, R-074). It is an operation of T-38 (R-232): its validate makes every check, typed,
// and holds the next free number, which its apply reads again under the ticket-number lock before it writes the folder
// (A-055). `limen ticket done` closes active ones as `limen land` does, with an
// `outcome.md` of its title and landed date (src/spec/ticket-outcome.ts, R-065 Change 6), and refuses first inside a
// job's scope, as every command that writes the board does (`boardCommand`, R-187). `limen ticket start` moves a
// planned ticket to `active/` (src/spec/ticket-moves.ts, R-065). `--touches` names map places, which the Picture module
// checks against its map only while it is on (src/spec/map-check.ts, A-048).
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWriteSync } from "../atomic-write.ts";
import { transport } from "../config.ts";
import { closeTicketTabs } from "../integrations/herdr.ts";
import { markTicketJobs, type TicketJob, ticketDoneJobs } from "../job/landing.ts";
import {
	type ClosedWork,
	closedWorkTimes,
	counted,
	durationText,
	readJobRecords,
	readParts,
	wrappedItems,
} from "../job/statistics.ts";
import { limitValue } from "../limit-registry.ts";
import { type Operation, runOperation, type StateView, stepFailure } from "../operation.ts";
import {
	type CommandText,
	failureOf,
	isRefusal,
	LimenError,
	type Refusal,
	refused,
	type Success,
	usageError,
} from "../outcome.ts";
import { limenCommand, WIDTH } from "../parser.ts";
import { commandTrailer } from "../project/coverage-rule.ts";
import { fileAtHead, hasCommit, isGitRepository, limenRoot, repoRoot, shortCommit } from "../project/git.ts";
import { readOptional } from "../project/limen-package.ts";
import { fitted, slugOf, wrapped, wrappedView } from "../word-cut.ts";
import { type Criterion, criterionLine, surveyCriteria } from "./acceptance.ts";
import { type FrontMatterValue, frontMatterText } from "./front-matter.ts";
import {
	boardCommand,
	closeOperation,
	localDay,
	stayedLine,
	type TicketClose,
	type TicketsClosed,
	ticketDoneClosings,
	unparsedRefusal,
} from "./lanes.ts";
import { pictureMapCheck, rewriteMapSources } from "./map-check.ts";
import { sectionNamed } from "./sections.ts";
import { nextFreeCode, ticketNumberLock } from "./series.ts";
import { landedOutcome } from "./ticket-outcome.ts";
import { milestoneProblem, ruleMessage, titleLengthProblem } from "./ticket-rules.ts";
import {
	ESTIMATE,
	ESTIMATE_BASIS,
	ESTIMATE_FORM,
	ESTIMATE_SECTION,
	ID_PATTERN as PLACE_ID,
	readTickets,
	type TicketRecord,
} from "./tickets.ts";

/** The most closed tickets `limen ticket new --estimate` lists by their work time (T-10, R-219 Decision 3). */
const ESTIMATE_TICKETS = limitValue("estimate-tickets");
/** The one line of the `## Estimate` a new ticket with an estimate ends with, until its basis is written there. */
const ESTIMATE_PLACEHOLDER = `<!-- The estimate's basis: ${ESTIMATE_BASIS}. -->`;
/** What a line of the closed tickets' work times says, before its tickets or in place of them (D-263 (3)). */
const WORK_TIME = "Work time (job runs, reviews and checks)";

/**
 * What `limen ticket new` was asked: the title, the map places it touches, the section of the plan in `docs/` it belongs
 * to, if any, whether it is a survey ticket, and its estimate, if any (D-204 (1)).
 */
export type NewTicket = {
	readonly title: string;
	readonly touches: readonly string[];
	readonly milestone: string | undefined;
	readonly survey: boolean;
	readonly estimate: string | undefined;
};

/**
 * `text` with its `## Acceptance` section holding `criteria` alone, each line written by `criterionLine` (T-25 (1)), in
 * place of what the template held there, so a project's own template works too; a template with no such section gets
 * one at its end.
 */
function withCriteria(text: string, criteria: readonly Criterion[]): string {
	const items = criteria.map((criterion) => `- ${criterionLine(criterion)}`);
	const lines = text.split("\n");
	const section = sectionNamed(lines, "Acceptance");
	if (section === undefined) {
		return `${text.trimEnd()}\n\n## Acceptance\n\n${items.join("\n")}\n`;
	}
	return [...lines.slice(0, section.start + 1), "", ...items, "", ...lines.slice(section.end)].join("\n");
}

/**
 * The success of `ticket new` for the ticket `written`: its path; for a ticket with an estimate the lines of the closed
 * tickets' work times `basis` after it (R-219 Change 5); and for a survey ticket and a ticket with an estimate the next
 * step, its survey's questions in its Outcome or its estimate's basis in its `## Estimate`, then its commit, which
 * `next` names (z. 11).
 */
function newTicketSuccess(written: WrittenTicket, survey: boolean, basis: readonly string[] | undefined): Success {
	const { code, path } = written;
	if (!survey && basis === undefined) {
		return { next: null, ids: { ticket: code }, text: path };
	}
	const commit = limenCommand("ticket commit", { positionals: [code] });
	const steps = [
		...(survey ? ["the survey's questions in its Outcome"] : []),
		...(basis === undefined ? [] : [`the estimate's basis in its ## ${ESTIMATE_SECTION}`]),
	];
	const step = wrapped(`write ${steps.join(" and ")}, then ${commit}`, "");
	return { next: commit, ids: { ticket: code }, text: [path, ...(basis ?? []), ...step].join("\n") };
}

/**
 * What `limen ticket new --estimate` shows before it writes (D-263 (4), R-219 Change 5), from the job records of the
 * project at `root` read alone (`readJobRecords`) and its closed tickets (`closedWorkTimes`): those with a work time,
 * the last landed first, at most `ESTIMATE_TICKETS`, a line each (`workLines`), then one line that counts the earlier
 * ones (T-10), or one line that none has a work time; the number of closed tickets with none; and what the read left
 * out (`readParts`) but question files, since no work time reads one. Every line is within the view's width (T-10).
 * NOT_MIGRATED, as every read of the jobs, before anything is written.
 */
async function closedWorkLines(root: string): Promise<string[]> {
	const { lands, skipped } = await readJobRecords(root, "skip");
	const closed = closedWorkTimes((await readTickets(root)).tickets, lands);
	const timed = closed
		.filter(({ workTime }) => workTime !== undefined)
		.sort((a, b) => (b.lastLand ?? 0) - (a.lastLand ?? 0) || Number(b.code.slice(1)) - Number(a.code.slice(1)));
	const shown = timed.slice(0, ESTIMATE_TICKETS);
	const earlier = timed.length - shown.length;
	const none = closed.length - timed.length;
	const notRead = readParts({ ...skipped, transcripts: new Map(), questionFiles: [] }).filter(Boolean);
	const lines = [
		...(shown.length === 0
			? [`${WORK_TIME}: no closed ticket has one in the records`]
			: [`${WORK_TIME} of closed tickets, the last landed first:`, ...workLines(shown)]),
		...(earlier ? [`  ${counted(earlier, "earlier closed ticket")} with a work time`] : []),
		...(none
			? [
					`${counted(none, "closed ticket")} ${none === 1 ? "has" : "have"} no work time: no land, or a migrated job or another part unknown`,
				]
			: []),
		...(notRead.length ? wrappedItems("Not read: ", notRead) : []),
	];
	return wrappedView(lines.join("\n")).split("\n");
}

/**
 * The line of each closed ticket of `shown`, in columns: its number, its work time in `limen stats`' form, its estimate
 * as written or `no estimate`, and its title cut at a word to the view's width (T-10), since the coordinator compares
 * by topic (R-219 Decision 3).
 */
function workLines(shown: readonly ClosedWork[]): string[] {
	const times = shown.map(({ workTime }) => durationText(workTime));
	const estimates = shown.map(({ estimate }) => estimate ?? "no estimate");
	const timeWidth = Math.max(...times.map((time) => time.length));
	const estimateWidth = Math.max(...estimates.map((estimate) => estimate.length));
	return shown.map(({ code, title }, index) => {
		const time = (times[index] ?? "").padStart(timeWidth);
		const head = `  ${code}  ${time}  ${(estimates[index] ?? "").padEnd(estimateWidth)}  `;
		return `${head}${fitted(title, WIDTH - head.length)}`;
	});
}

/**
 * TICKET_CHECK_FAILED of `ticket new` before it writes anything (D-224 (4), R-066 Change 4): a title over the
 * registry's characters, and a milestone that is no heading of a file of `docs/` at HEAD of the project at `root`, or of
 * its checkout with no commit (R-066 Decision (7) (e), (g)), each in the rules' form with no file and line, since no
 * file exists yet; no `next`, since only new words mend it.
 */
function newTicketRefusal(root: string, title: string, milestone: string | undefined): Refusal | undefined {
	const committed = isGitRepository(root) && hasCommit(root);
	const docs = (path: string) => (committed ? fileAtHead(root, path) : readOptional(join(root, path)));
	const problems = [
		titleLengthProblem(title),
		milestone === undefined ? undefined : milestoneProblem(milestone, docs),
	].flatMap((problem) => (problem === undefined ? [] : [ruleMessage({ ...problem, line: 1 })]));
	if (problems.length === 0) {
		return undefined;
	}
	return refused(
		"TICKET_CHECK_FAILED",
		["the new ticket fails the ticket check, so nothing is written:", ...problems].join("\n"),
		null,
	);
}

/** The `next` of a usage error of `ticket new`: its help, which names every form its arguments take. */
const NEW_HELP = "limen ticket new --help";

/**
 * The trimmed title of `request` once `ticket new` takes each of its arguments, else a usage error before it reads or
 * writes anything (T-02): BAD_ESTIMATE, an estimate of another form than `ESTIMATE` (D-204 (1), R-219 Decision 2);
 * BAD_TITLE, a title that is not one line, or that has no letter or digit for its folder's name; and BAD_TOUCHES, a
 * place that is no map module id, or one named twice.
 */
function checkedTitle(request: NewTicket): string {
	const { estimate, title, touches } = request;
	if (estimate !== undefined && !ESTIMATE.test(estimate)) {
		throw usageError(
			"BAD_ESTIMATE",
			`--estimate takes the expected work time of the ticket's job runs, reviews and checks as ${ESTIMATE_FORM}, not ${JSON.stringify(estimate)}`,
			NEW_HELP,
		);
	}
	if (/[\r\n]/.test(title) || !title.trim()) {
		throw usageError("BAD_TITLE", "a ticket's title is one line that says what becomes true", NEW_HELP);
	}
	if (!touches.every((id) => PLACE_ID.test(id)) || new Set(touches).size !== touches.length) {
		throw usageError(
			"BAD_TOUCHES",
			`--touches takes map module ids joined by commas, each once, not ${JSON.stringify(touches.join(","))}`,
			NEW_HELP,
		);
	}
	if (!slugOf(title)) {
		throw usageError(
			"BAD_TITLE",
			`a ticket's title needs a letter or a digit, for the name of its folder, and ${JSON.stringify(title)} has none`,
			NEW_HELP,
		);
	}
	return title.trim();
}

/**
 * The fields of a new ticket's front matter for the day `opened` (R-065 Change 10): its places, its milestone, its
 * opened date, and its estimate after it, set when the ticket is made (D-204 (1)).
 */
function newFields(request: NewTicket, opened: string): readonly (readonly [string, FrontMatterValue])[] {
	const { touches, milestone, estimate } = request;
	return [
		...(touches.length ? [["touches", touches] as const] : []),
		...(milestone === undefined ? [] : [["milestone", milestone] as const]),
		["opened", opened],
		...(estimate === undefined ? [] : [["estimate", estimate] as const]),
	];
}

/**
 * What Limen writes whole in a new ticket, in place of its template (R-074): the text of its `## Outcome` and, by its
 * number, the criteria of its `## Acceptance`, the ticket's only sections. Such a ticket is committed with no edit, and
 * T-22's count refuses the template's placeholder items of `## Scope` and `## Out of scope` in every new ticket.
 */
export type WholeTicket = { readonly outcome: string; readonly criteria: (code: string) => readonly Criterion[] };
/** A ticket the writer wrote: its number, and its file's path from the project's root. */
export type WrittenTicket = { readonly code: string; readonly path: string };

/**
 * `limen ticket new`: writes the ticket of `request` (`newTicketOperation`), with `again`, its command line, the `next`
 * of its STATE_CHANGED; its success names it in `ids.ticket` and its path in the text, with an estimate after the
 * closed tickets' work times its validate read (`closedWorkLines`), so a read the records refuse writes nothing.
 */
export async function newTicket(request: NewTicket, cwd: string, again: string): Promise<Success> {
	const { written, basis } = await runOperation(newTicketOperation(request, cwd, { whole: undefined, again }));
	return newTicketSuccess(written, request.survey, basis);
}

/**
 * The one writer of a new ticket (T-25 (1)), for the ticket `limen decide --answers` opens (R-074): the operation of
 * `limen ticket new` with the sections Limen writes whole, `whole`, and no command line of its own to run again.
 */
export async function writeNewTicket(request: NewTicket, cwd: string, whole?: WholeTicket): Promise<WrittenTicket> {
	return (await runOperation(newTicketOperation(request, cwd, { whole, again: null }))).written;
}

/**
 * How a new ticket is written: with the sections Limen writes whole, `whole`, if any (R-074), and with `again`, the
 * command line that runs it again, the `next` of its STATE_CHANGED.
 */
export type NewTicketOptions = { readonly whole: WholeTicket | undefined; readonly again: string | null };

/**
 * What `ticket new`'s validate decided (T-38 (1)): the checkout's root, the project whose ticket-number lock guards the
 * write, the ticket with the number it held, the ticket's whole text, and, with an estimate, the lines of the closed
 * tickets' work times it read.
 */
type NewTicketPlan = {
	readonly root: string;
	readonly project: string;
	readonly written: WrittenTicket;
	readonly text: string;
	readonly basis: readonly string[] | undefined;
};

/** What `ticket new` made: the ticket it wrote, and the lines of the closed tickets' work times, if it read them. */
type NewTicketMade = { readonly written: WrittenTicket; readonly basis: readonly string[] | undefined };

/**
 * The operation of a new ticket (T-38): a ticket in `planned/` with the next free number, where every ticket starts,
 * since `limen ticket start` moves it to `active/` (R-065 Change 9). Its text is the project's template from its
 * `## Outcome`, the title as that section's first sentence, or, with `options.whole`, the sections Limen writes whole; a
 * survey ticket's `## Acceptance` holds its two criteria (T-34 (2)), a ticket of a milestone its `milestone:` (T-23),
 * and a ticket with an estimate its `estimate:` (D-204 (1)) and, at its end, a `## Estimate` whose one line is a
 * placeholder for its basis, which `ticket.estimate-basis` requires before its first commit (R-219 Change 5). Validate
 * refuses, in this order, an argument it cannot take (`checkedTitle`), a folder outside every repository, a read of the
 * job records that refuses, for an estimate (R-219 Decision 3), the title's length and the milestone
 * (`newTicketRefusal`), a place the picture map lacks while the module is on, and a template with no `## Outcome`;
 * then it holds the next free number of the checkout and the project, a job's `LIMEN_CONTEXT_ROOT` (R-219 Decision 5
 * (a)). Apply reads that number again under the project's ticket-number lock (A-055), so a number another run took in
 * between ends it in STATE_CHANGED, and writes the folder and the file, which no other run can then take.
 */
export function newTicketOperation(
	request: NewTicket,
	cwd: string,
	options: NewTicketOptions,
): Operation<NewTicketPlan, NewTicketMade> {
	return {
		again: options.again,
		validate: async (view) => {
			const title = checkedTitle(request);
			const root = repoRoot(cwd);
			const context = transport("LIMEN_CONTEXT_ROOT");
			const basis = request.estimate === undefined ? undefined : await closedWorkLines(context ?? limenRoot(cwd));
			const refusal = newTicketRefusal(root, title, request.milestone);
			if (refusal !== undefined) {
				throw refusal;
			}
			const project = context ?? root;
			if (request.touches.length) {
				await (await pictureMapCheck(project))?.checkTouches(root, project, request.touches);
			}
			const made =
				options.whole === undefined ? await templateBody(view, root, title, request.survey) : wholeBody(options.whole);
			const body = request.estimate === undefined ? made : (code: string) => withEstimateSection(made(code));
			const code = await view.hold(`the next free ticket number of ${project}`, () => nextFreeCode([root, project]));
			const path = join("spec", "features", "planned", `${code}-${slugOf(title)}`, "ticket.md");
			const text = `${frontMatterText(newFields(request, localDay()))}\n# ${code} · ${title}\n\n${body(code)}`;
			return { root, project, written: { code, path }, text, basis };
		},
		lock: ({ project }) => ticketNumberLock(project),
		apply: async ({ root, written, text, basis }) => {
			mkdirSync(join(root, "spec", "features", "planned"), { recursive: true });
			mkdirSync(join(root, dirname(written.path)));
			atomicWriteSync(join(root, written.path), text, { exclusive: true });
			return { written, basis };
		},
	};
}

/** Limen's own ticket template, which a project with none of its own takes. */
const PACKAGE_TEMPLATE = fileURLToPath(new URL("../../templates/spec/features/_template/ticket.md", import.meta.url));

/**
 * The body of a ticket from the template of the project at `root`, read through `view`, or Limen's own when the
 * project has none, by the ticket's number: the template from its `## Outcome`, whose first sentence is `title`, with a
 * survey ticket's criteria when `survey` says so. A template with no `## Outcome` refuses, TEMPLATE_NO_OUTCOME, since
 * the title has no place in it.
 */
async function templateBody(
	view: StateView,
	root: string,
	title: string,
	survey: boolean,
): Promise<(code: string) => string> {
	const own = join(root, "spec", "features", "_template", "ticket.md");
	const owned = await view.text(own);
	const [file, template] =
		owned === undefined ? [PACKAGE_TEMPLATE, await readFile(PACKAGE_TEMPLATE, "utf8")] : [relative(root, own), owned];
	const start = template.indexOf("## Outcome\n");
	if (start < 0) {
		throw refused(
			"TEMPLATE_NO_OUTCOME",
			`the ticket template ${file} has no ## Outcome section, whose first sentence is a new ticket's title; add one, then write the ticket again`,
		);
	}
	const outcome = /[.!?]$/.test(title) ? title : `${title}.`;
	const text = template.slice(start).replace("## Outcome\n", `## Outcome\n\n${outcome}\n`);
	return (code) => (survey ? withCriteria(text, surveyCriteria(code)) : text);
}

/** `text`, a new ticket's body, with a `## Estimate` at its end whose one line is its placeholder (R-219 Change 5). */
function withEstimateSection(text: string): string {
	return `${text.trimEnd()}\n\n## ${ESTIMATE_SECTION}\n\n${ESTIMATE_PLACEHOLDER}\n`;
}

/** The body of a ticket Limen writes whole, by its number: its `## Outcome`, then its `## Acceptance` (`withCriteria`). */
function wholeBody(whole: WholeTicket): (code: string) => string {
	return (code) => withCriteria(`## Outcome\n\n${whole.outcome}\n`, whole.criteria(code));
}

/**
 * `limen ticket done`: the close `limen land` makes, for work that landed by a hand merge or needed no code, as an
 * operation of T-38 (src/operation.ts). Its validate refuses a number with no active ticket, and a ticket or board with
 * uncommitted changes, a file where a ticket moves or an `outcome.md` the folder holds already, before any folder moves
 * (D-061); it also reads there the finished jobs of those tickets, so a refusal of that read comes before the commit
 * too. It is the one close operation of src/spec/lanes.ts, whose apply runs under the lock of the ticket lanes once the
 * tickets, their jobs and HEAD are still the ones validate read: one closing commit through the project's hooks, then
 * the checkout. It says each closed ticket in `out`, and each source of the picture map its commit rewrote (R-167),
 * then writes the `landed` marker, with its closing commit, on those jobs that hold no unlanded work (A-002), and
 * closes the Herdr tabs of the finished jobs of the tickets it closed. The
 * markers are a step that a run again goes on with (T-38 (3), R-103): a number whose ticket an earlier `ticket done`
 * closed takes that close's commit for the jobs it still finds, and with none left it says so and exits 0.
 */
export async function closeDoneTickets(
	codes: readonly string[],
	on: string | undefined,
	cwd: string,
	out: CommandText,
	again: string | null = null,
): Promise<void> {
	const closed = await runOperation(boardCommand("ticket done", ticketDoneOperation(codes, on, cwd, again)));
	for (const path of closed.moved) {
		out.line(`closed ${path}${closed.commit ? ` in ${closed.commit}` : ""}`);
	}
	for (const line of [...closed.stayed.map(stayedLine), ...closed.rewritten]) {
		out.line(line);
	}
	try {
		await markAndCloseTabs(limenRoot(cwd), closed, out);
	} catch (error) {
		// The close is committed, and the markers are a step that this command run again goes on with (R-103).
		const failure = failureOf(stepFailure(error));
		throw new LimenError({
			class: failure.class,
			code: failure.code,
			message: failure.message,
			next: again,
			cause: error,
		});
	}
}

/**
 * The steps after the closing commit: the `landed` marker on each job the close found, with its commit, and on each job
 * of an earlier close of a number named again, with that close's commit, a line for an earlier close with none left;
 * then the close of the tabs of the finished jobs of every ticket named.
 */
async function markAndCloseTabs(
	root: string,
	closed: TicketsClosed & { readonly added: DoneJobs | undefined },
	out: CommandText,
): Promise<void> {
	const { jobs, earlier, closing } = closed.added ?? { jobs: [], earlier: [], closing: [] };
	if (closed.sha && closed.commit) {
		const { sha, commit, day } = closed;
		await markTicketJobs(root, jobs, { sha, commit, day }, out);
	}
	for (const close of earlier) {
		const commit = shortCommit(root, close.sha);
		if (close.jobs.length === 0) {
			out.line(`${close.code} was closed in ${commit} already; no job of it was left to mark`);
		}
		await markTicketJobs(root, close.jobs, { sha: close.sha, commit, day: close.day }, out);
	}
	for (const line of await closeTicketTabs(root, [...closing, ...earlier.map((close) => close.code)])) {
		out.line(line);
	}
}

/**
 * A ticket a `ticket done` run again names that an earlier `ticket done` closed (R-103, Change (e)): its code, the
 * closing commit, the ticket's `landed` day, and the finished jobs of it that still owe their marker.
 */
type EarlierClose = {
	readonly code: string;
	readonly sha: string;
	readonly day: string;
	readonly jobs: readonly TicketJob[];
};

/**
 * What `ticket done`'s validate reads beside the close: the tickets it closes, the jobs its commit marks, and the
 * earlier closes it goes on with.
 */
type DoneJobs = {
	readonly closing: readonly string[];
	readonly jobs: readonly TicketJob[];
	readonly earlier: readonly EarlierClose[];
};

/**
 * The operation of `limen ticket done`: the one close operation of src/spec/lanes.ts (T-25), with the call's date
 * checked first and the reads of the jobs it marks added; `again` is its command line, the `next` of a STATE_CHANGED
 * and a HOOK_REJECTED. Its `outcome.md` holds the ticket's title and its landed date, since no job's record is there.
 */
export function ticketDoneOperation(
	codes: readonly string[],
	on: string | undefined,
	cwd: string,
	again: string | null,
): Operation<
	TicketClose & { readonly added: DoneJobs | undefined },
	TicketsClosed & { readonly added: DoneJobs | undefined }
> {
	return closeOperation<DoneJobs>({
		root: () => {
			if (on && !/^\d{4}-\d\d-\d\d$/.test(on)) {
				throw usageError("BAD_DATE", "--on takes the landed date as YYYY-MM-DD");
			}
			return limenRoot(cwd);
		},
		codes,
		reason: on ? `landed ${on}` : "landed",
		today: on,
		again,
		by: "ticket done",
		// D-182 (2): the closing commit names its command with the codes it closes, joined by commas.
		trailer: (closing) => commandTrailer("ticket done", closing.join(",")),
		outcome: (ticket, day) => landedOutcome(ticket, day),
		mapSources: rewriteMapSources,
		added: async (view, close) => {
			const missing = codes.filter((code) => !close.tickets.some((ticket) => sameCode(ticket.code, code)));
			const earlier = await earlierCloses(view, close.root, missing, again);
			if (isRefusal(earlier)) {
				return earlier;
			}
			// Only a close that commits marks jobs; the read refuses, as NOT_MIGRATED, before anything moves (R-031, review
			// round 2, G4).
			const closing = close.tickets.map((ticket) => ticket.code);
			const jobs = close.committed
				? await view.hold(`the finished jobs of ${closing.join(", ")} in ${close.root}`, () =>
						ticketDoneJobs(close.root, closing, view),
					)
				: [];
			return { closing, jobs, earlier };
		},
	});
}

/**
 * The earlier closes of `codes`, numbers with no active ticket: each one's ticket must be in `done/` with the closing
 * commit of an earlier `ticket done` that names it in the history of HEAD (`ticketDoneClosings`), whose finished jobs
 * it reads as the close reads them; any other number refuses, NO_ACTIVE_TICKET, before anything is written. A ticket
 * whose front matter does not parse refuses too, TICKET_CHECK_FAILED with `again` in `next`, since its `landed` date is
 * no date to read (R-061 Decision 14).
 */
async function earlierCloses(
	view: StateView,
	root: string,
	codes: readonly string[],
	again: string | null,
): Promise<readonly EarlierClose[] | Refusal> {
	if (codes.length === 0) {
		return [];
	}
	const done = (await readTickets(root)).tickets.filter((ticket) => ticket.lane === "done");
	const closings = ticketDoneClosings(root);
	const found: EarlierClose[] = [];
	const missing: string[] = [];
	const unparsed: TicketRecord[] = [];
	for (const code of codes) {
		const ticket = done.find((candidate) => sameCode(candidate.code, code));
		const closing = closings.get(code.toUpperCase());
		if (ticket === undefined || closing === undefined) {
			missing.push(code);
			continue;
		}
		if (ticket.unparsed.length > 0) {
			unparsed.push(ticket);
			continue;
		}
		const day = ticket.landed ?? localDay(new Date(closing.time * 1000));
		const jobs = await view.hold(`the finished jobs of ${ticket.code} in ${root}`, () =>
			ticketDoneJobs(root, [ticket.code], view),
		);
		found.push({ code: ticket.code, sha: closing.sha, day, jobs });
	}
	if (missing.length) {
		return refused("NO_ACTIVE_TICKET", `no active ticket for ${missing.join(", ")} in ${root}/spec/features/active/`);
	}
	return unparsedRefusal(unparsed, again) ?? found;
}

/** Whether two ticket numbers name one ticket, whatever their case. */
function sameCode(left: string, right: string): boolean {
	return left.toUpperCase() === right.toUpperCase();
}
