// The owner parts (T-15 (5), T-16, D-244): Done, In progress and Waiting for you, with the publication state of `main`
// on the Done label. One function renders them for both places that show them, the head of `limen status`, over its
// `status-days` window, and the footer that the communication hook appends after each coordinator reply, over the
// time since the owner's last message (T-18 (3), T-37 (3)), so one renderer and one language serve both (z. 22). It
// reads the job records, Git, the question files and the copy link, and no Herdr or systemd probe, since the footer
// runs in the coordinator's Pi process after every run (D-244 (16)); it writes nothing, so `limen status` stays a read
// (T-04). Each label is code text in literal English on a line of its own, its items indented below it, and a line
// past the registry's line width goes on 4 spaces deeper (T-10, D-244 (1)). A part whose read fails with Limen's error
// says so on its label's line and the other parts still print, since one damaged read must not hide the rest (T-01,
// R-189 Decision (2)); `limen status --ticket` keeps only that ticket's jobs in In progress, the one part that lists
// jobs (R-067's rule, R-189 Decision (3)). The ticket part, which the coordinator's board digest takes, is the Now and
// Next of the published board, with no job state, since the wakes carry that (T-37 (3), D-244 (12)); `limen status`
// does not print it, since `limen board` shows them (A-085, R-191 Decision (1)).
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { MAIN_REF } from "../git-names.ts";
import { formatDuration } from "../job/job.ts";
import { renderJobDirectory, shownState } from "../job/listing.ts";
import { archivedJobs, type JobRecord, jobFolders, readRecord } from "../job/record.ts";
import { questionTicket, ticketNumberOf } from "../job/rounds.ts";
import type { ShownJob } from "../job/view.ts";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { oneLine, openQuestions, ownerChannelLine, waitingLine } from "../owner/questions.ts";
import { markdownSection, projectText } from "../runtime/context-message.ts";
import { BOARD } from "../spec/board.ts";
import { OUTCOME_FILE } from "../spec/ticket-outcome.ts";
import { ticketFolderOf, ticketTitle } from "../spec/tickets.ts";
import { wrapped } from "../word-cut.ts";
import { branchTip, commitsNotIn, fileAtCommit, repositoryReader } from "./git.ts";
import { copiedCommitOrDamage } from "./published-copy.ts";

/** The widest line of the owner parts (T-10): the registry's line width, as every generated view has. */
const OWNER_WIDTH = limitValue("line-width");
/** The lanes of a closed ticket, whose folders a close's commit adds with their `outcome.md`. */
const CLOSED_LANES = ["spec/features/done", "spec/features/dropped"] as const;
/** Where a record's line starts in the log that `closes` reads, a byte no commit id, time or trailer holds. */
const RECORD_START = "\x1e";
/** What parts the values of a commit's `Limen-Command:` trailers in that log. */
const VALUE_END = "\x1f";

/**
 * The window of the owner parts: the start of the Done window, in milliseconds since the epoch, and the moment that the
 * time of a running or a queued job counts to, now when none is given.
 */
export type OwnerWindow = { readonly since: number; readonly now?: number };

/** How a ticket closed: a land of its job, `limen ticket done`, or `limen ticket drop`. */
type CloseKind = "landed" | "done" | "dropped";
/** A ticket that closed: its number, its title, how, the path of its `outcome.md` from the root, and when. */
type Close = {
	readonly code: string;
	readonly title: string;
	readonly kind: CloseKind;
	readonly outcome: string;
	readonly at: number;
};

/**
 * The owner parts of the project at `root` (D-244 (1)-(5), (14)): `Done`, with the publication on its label, each ticket
 * that closed at `window.since` or later as `<title> (FNNN): landed|done|dropped` with its `outcome.md` below it;
 * `In progress`, each running job as `FNNN <role> · running <time> · <activity>` and each queued one as `FNNN <role> ·
 * queued <time>, <n> ahead`, given `ticket`, a number such as F001, only those whose record names it; `Waiting for
 * you`, each open question's waiting line, an escalation's with the owner channel's two actions below it (T-05 3a). A
 * part with no item says `nothing` on its label's line (D-244 (4)), and a part it cannot read `unknown` (`readPart`).
 */
export async function ownerParts(root: string, window: OwnerWindow, ticket?: string): Promise<string[]> {
	const now = window.now ?? Date.now();
	return [
		...(await readPart("Done", async () =>
			part(doneLabel(root), (await closes(root, window.since)).flatMap(closeLines)),
		)),
		...(await readPart("In progress", async () => part("In progress", await progressLines(root, now, ticket)))),
		...(await readPart("Waiting for you", async () => part("Waiting for you", await waitingLines(root)))),
	];
}

/**
 * The ticket part of the project at `root` (T-37 (3), D-244 (12)): the `## Now` and `## Next` sections of the board in
 * its published copy (`projectText`, A-011 (a)), each as the generator wrote it (src/spec/board.ts), by the one section
 * reader, with a blank line between them; no line when the copy holds no board, or a board with neither section. The
 * board holds nothing of `.limen/` (T-23), and the part reads no other file, so a job adds no line to it, and the
 * checkout's board, which every job can write, never reaches it (R-191 Decision (2)).
 */
export function ticketPart(root: string): string[] {
	const board = projectText(root, BOARD);
	if (board === undefined) {
		return [];
	}
	const found = ["Now", "Next"].map((heading) => markdownSection(board, heading)).filter((section) => section !== "");
	return found.flatMap((section, index) => [...(index === 0 ? [] : [""]), ...section.split("\n")]);
}

/** A part: its label and its items, each indented already, or its label and `nothing` on one line when it has none. */
function part(label: string, items: readonly string[]): string[] {
	return items.length === 0 ? [`${label}: nothing`] : [`${label}:`, ...items];
}

/**
 * The lines `read` renders of the part `label`; when its read fails with Limen's error, such as git's GIT_FAILED for a
 * published commit the local repository lacks or a question file's BAD_DATA, `<label>: unknown (<CODE>: <message>)`
 * within the line width, the form of the coordinator section of `limen status` for a list it cannot read, so the other
 * parts still print (T-01, R-189 Decision (2)). Any other error is a defect, and it throws.
 */
async function readPart(label: string, read: () => Promise<string[]>): Promise<string[]> {
	try {
		return await read();
	} catch (error) {
		if (error instanceof LimenError) {
			return fitted(`${label}: unknown (${error.code}: ${oneLine(error.message)})`, "");
		}
		throw error;
	}
}

/** The lines of `text` after `indent`, within the line width (T-10). */
function fitted(text: string, indent: string): string[] {
	return wrapped(text, indent, OWNER_WIDTH);
}

/**
 * The Done label: `Done (published <sha12>, local main has <n> more commits)`, the commit of the published copy and the
 * commits of local `main` it lacks, one form for every count (D-244 (3), technical point (1)); `Done` alone for a project
 * whose copy is missing, or that is no Git repository with a `main`, and so has no publication to count.
 */
function doneLabel(root: string): string {
	const copied = gitMain(root) === undefined ? undefined : copyCommit(root);
	if (copied === undefined) {
		return "Done";
	}
	// Local `main`, the branch every close commits on and the owner channel publishes (A-006).
	const ahead = commitsNotIn(root, MAIN_REF, copied).length;
	return `Done (published ${copied.slice(0, 12)}, local main has ${ahead} more commits)`;
}

/**
 * The commit of the published copy of the project at `root`, from one reading of its link; undefined while the copy
 * is missing, and while its link is damaged, which `limen status` names on its copy line, so that the rest of status
 * still prints (R-133 Decision 11): `copiedCommitOrDamage` gives either as a value.
 */
function copyCommit(root: string): string | undefined {
	const commit = copiedCommitOrDamage(root);
	return commit instanceof LimenError ? undefined : commit;
}

/**
 * The commit of local `main` of the project at `root`; undefined for a root with no `.git`, which is no Git repository,
 * or with no `main`. A git that fails throws GIT_FAILED, which `readPart` gives as the Done part's unknown line (R-255).
 */
function gitMain(root: string): string | undefined {
	return existsSync(join(root, ".git")) ? branchTip(root, "main") : undefined;
}

/**
 * The tickets of the project at `root` that closed at `since` or later, oldest first: each commit of local `main` whose
 * one `Limen-Command:` trailer names a land, `ticket done` or `ticket drop`, by each ticket folder whose `outcome.md` it
 * adds (A-070). A land counts by its record's `landed.at`, read from the job the trailer names, and a `ticket done` or a
 * drop by its commit's time, since their records and front matter hold a day only (D-244 (16)); a land whose record is
 * gone from the jobs and the archive counts by its commit's time, which follows its merge by seconds. Git's `--since`
 * keeps every land of the window, since its closing commit comes after its `landed.at`.
 */
async function closes(root: string, since: number): Promise<Close[]> {
	if (gitMain(root) === undefined) {
		return [];
	}
	const format = `--format=${RECORD_START}%H %ct%n%(trailers:key=Limen-Command,valueonly,separator=%x1f)`;
	const words = ["log", "--no-renames", "--diff-filter=A", "--name-only", `--since=${new Date(since).toISOString()}`];
	const log = repositoryReader(root)([...words, format, MAIN_REF, "--", ...CLOSED_LANES]);
	const found: Close[] = [];
	for (const record of log.split(RECORD_START).slice(1)) {
		const [head = "", trailers = "", ...paths] = record.split("\n");
		const [sha = "", time = ""] = head.split(" ");
		const command = closingCommand(trailers.split(VALUE_END).filter(Boolean));
		if (command === undefined) {
			continue;
		}
		const at = command.lander === undefined ? Number(time) * 1000 : await landedAt(root, command.lander, time);
		found.push(...paths.flatMap((path) => closeOf(root, sha, path, command.kind, at)));
	}
	return found.filter((close) => close.at >= since).sort((a, b) => a.at - b.at || a.code.localeCompare(b.code));
}

/**
 * The close the one trailer value of a commit names, `values` holding each: `land <id>` with the job that landed, or
 * `ticket done …`, or `ticket drop …`; undefined for any other commit, such as a renumber, which moves a folder.
 */
function closingCommand(values: readonly string[]): { readonly kind: CloseKind; readonly lander?: string } | undefined {
	const [value = ""] = values;
	if (values.length !== 1) {
		return undefined;
	}
	const lander = /^land (\S+)$/.exec(value)?.[1];
	if (lander !== undefined) {
		return { kind: "landed", lander };
	}
	if (value.startsWith("ticket done ")) {
		return { kind: "done" };
	}
	return value.startsWith("ticket drop ") ? { kind: "dropped" } : undefined;
}

/**
 * The close of the ticket whose `outcome.md` the commit `sha` adds at `path`, of the kind `kind` at `at`, its title
 * from the ticket file that commit holds; none for a path that is no outcome of a closed lane's ticket folder, and for
 * a lane the command does not move to: a drop moves to `dropped/`, a land and a `ticket done` to `done/`.
 */
function closeOf(root: string, sha: string, path: string, kind: CloseKind, at: number): Close[] {
	if (basename(path) !== OUTCOME_FILE) {
		return [];
	}
	const folder = ticketFolderOf(`${path.slice(0, -OUTCOME_FILE.length)}ticket.md`);
	if (folder === undefined || (folder.lane === "dropped") !== (kind === "dropped")) {
		return [];
	}
	const title = ticketTitle(fileAtCommit(root, sha, `${folder.path}/ticket.md`) ?? "", folder.slug);
	return [{ code: folder.code, title, kind, outcome: path, at }];
}

/**
 * When the job `id` of the project at `root` landed, by its record's `landed` marker, in its job folder or the job
 * archive; the commit time `time`, in seconds, when neither holds its record or the record no marker. An id that is no
 * single folder name names no record.
 */
async function landedAt(root: string, id: string, time: string): Promise<number> {
	const fallback = Number(time) * 1000;
	if (basename(id) !== id || id.startsWith(".")) {
		return fallback;
	}
	const own = join(root, ".limen", "jobs", id);
	const folder = existsSync(own) ? own : (await archivedJobs(root)).find((job) => job.id === id)?.jobDir;
	const landed = folder === undefined ? undefined : (await readRecord(folder))?.landed;
	return landed === undefined ? fallback : Date.parse(landed.at);
}

/** The lines of a closed ticket: `<title> (FNNN): <kind>`, and below it its `outcome.md`'s path (T-16, D-244 (2)). */
function closeLines(close: Close): string[] {
	return [...fitted(`${oneLine(close.title)} (${close.code}): ${close.kind}`, "  "), ...fitted(close.outcome, "    ")];
}

/**
 * The lines of the jobs of the project at `root` that run, by their folders' order: each running job's or queued one's
 * line (`progressLine`), with its activity as `limen status` reads it, from the record and the liveness of its process;
 * given `ticket`, only the jobs whose record names that ticket, never by a label's text, so a record from before
 * R-063, which names none, is left out (T-20 (2), T-24).
 */
async function progressLines(root: string, now: number, ticket: string | undefined): Promise<string[]> {
	const jobsRoot = join(root, ".limen", "jobs");
	const lines: string[] = [];
	for (const id of await jobFolders(jobsRoot)) {
		const record = await readRecord(join(jobsRoot, id));
		if (record === undefined || shownState(record) !== "running") {
			continue;
		}
		if (ticket !== undefined && (record.ticket === undefined || ticketNumberOf(record.ticket) !== ticket)) {
			continue;
		}
		const shown = (await renderJobDirectory(root, jobsRoot, id, "row")).record;
		lines.push(...fitted(progressLine(record, shown, now), "  "));
	}
	return lines;
}

/**
 * The line of the running job `record` at `now` (D-244 (5)): `FNNN <role> · queued <time>, <n> ahead` while it waits in
 * the start queue, its place once the queue decided it; else `FNNN <role> · running <time> · <activity>`, the time from
 * its start, which a job its spawner still sets up has none of. A job of no ticket is named by its role alone.
 */
function progressLine(record: JobRecord, shown: ShownJob, now: number): string {
	const ticket = record.ticket === undefined ? undefined : ticketNumberOf(record.ticket);
	const subject = [ticket, record.role ?? "job"].filter(Boolean).join(" ");
	if (record.queued !== null && shown.activity === "queued") {
		const ahead = record.queued.ahead === null ? "" : `, ${record.queued.ahead} ahead`;
		return `${subject} · queued ${formatDuration(now - Date.parse(record.queued.since))}${ahead}`;
	}
	const started = Date.parse(record.startedAt ?? "");
	const running = Number.isFinite(started) ? [`running ${formatDuration(now - started)}`] : [];
	return [subject, ...running, shown.activity ?? "unknown"].join(" · ");
}

/**
 * The lines of the open questions of the project at `root` (T-21 (2), D-244 (14)): each question's waiting line with
 * the ticket it waits on, and an escalation's owner channel line below it (T-05 3a).
 */
async function waitingLines(root: string): Promise<string[]> {
	return (await openQuestions(root)).flatMap((entry) => [
		...fitted(waitingLine(entry.question, questionTicket(entry)), "  "),
		...(entry.question.kind === "escalation" ? fitted(ownerChannelLine(root, entry.question.id), "    ") : []),
	]);
}
