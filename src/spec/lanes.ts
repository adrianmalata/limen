// The lanes of the ticket folders (T-26 (2)): the close that `limen land` and `limen ticket done` make, one commit that
// moves each ticket to its month in `done/` with its `landed` date and its generated `outcome.md`
// (src/spec/ticket-outcome.ts), and the tickets that count as closed. The moves of `limen ticket start` and `limen
// ticket drop` (src/spec/ticket-moves.ts) are commits of the same kind (`LaneMove`). A close reads its tickets through
// the narrow front matter and refuses one that does not parse before it rewrites anything (R-061 Decision 14); its date
// goes through the one writer (src/spec/front-matter.ts). Its way of committing, `commitOnHead`, is the one way a
// Limen command commits ticket files on the checkout's branch, which `limen ticket commit`, the tickets step and the
// board step of `limen migrate` (src/spec/ticket-migration.ts, R-140 Change 2, T-25 (1); src/spec/board-migration.ts,
// R-164), `limen spec fix`, a review's filing (src/job/filing.ts, R-070) and the seat sweep's filing of a research
// question's file of `spec/research/` (R-202) take too; each such commit carries the board generated from its own tree
// (src/spec/board.ts, T-23), but a research question's, whose `board: "unchanged"` keeps HEAD's board as it is, stale
// or missing, since its trailer covers its own file alone (src/project/coverage-rule.ts); one that changes a ticket's
// file is followed, with the picture module on, by the rewrite of the map's sources to HEAD's ticket folders that its
// command gives it (`HeadCommit.mapSources`, R-167), and each such command refuses before it writes while the board
// has an uncommitted edit or is an older one a person wrote (`boardRefusal`, T-01, T-38), but `limen migrate`, which
// converts an older one, and the two filings: a review's, a step after a job's end that changes the board only when
// HEAD's is stale, and a research question's, a step of the seat sweep that never changes it; each fails, to be tried
// again, when the checkout cannot follow. The ticket commands and `limen spec fix` refuse first inside a job's scope,
// since only Limen's commands on the project's `main` write the board (`boardCommand`, T-23, R-187); land, which writes
// the board after a merge that closes nothing, takes `commitOnHead` too.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { atomicRename, atomicWrite } from "../atomic-write.ts";
import type { MainMover } from "../config.ts";
import { limitValue } from "../limit-registry.ts";
import { type Operation, type StateView, stateChanged, stepFailure } from "../operation.ts";
import { environmentError, failureOf, isRefusal, LimenError, type Refusal, refused } from "../outcome.ts";
import {
	addFoldersToIndex,
	blobText,
	changedInCheckout,
	changedPaths,
	cleanMessage,
	commitTree,
	dirtyPaths,
	editIndex,
	fileAtHead,
	followCommit,
	headCommit,
	headHistory,
	type IndexEntry,
	indexEntries,
	indexEnvironment,
	indexFollows,
	indexTree,
	isGitRepository,
	moveHead,
	readTreeInto,
	runHook,
	shortCommit,
	storeBlob,
	treeFiles,
} from "../project/git.ts";
import { ownJobScope } from "../runtime/launcher.ts";
import { BOARD, generateBoard, isGeneratedBoard, treeBoard } from "./board.ts";
import { frontMatterText, parseFrontMatter } from "./front-matter.ts";
import { archiveRows } from "./series.ts";
import { TICKET_FOLDER_NAME } from "./ticket-number.ts";
import { OUTCOME_FILE, outcomeRefusal } from "./ticket-outcome.ts";
import {
	LANES,
	type Lane,
	laneFolders,
	readTickets,
	type TicketFolder,
	type TicketRecord,
	ticketFileLane,
} from "./tickets.ts";

/** The reason `limen land` gives its closing commit, before the job's id: `Close <codes>: landed by <id>`. */
const LANDED_BY = "landed by ";
/** The lines of a rejecting hook's output that its failure holds: the end, where a hook says why. */
const HOOK_LINES = limitValue("failure-tail-lines");
/**
 * The code of a close whose commit is on the branch while the checkout still holds the close's paths as they were
 * before it: git refused to overwrite a file there that changed after validate (R-037, Decision 17).
 */
export const CHECKOUT_BEHIND = "CHECKOUT_BEHIND";
/** The subject of a closing commit: the ticket codes joined by `, `, then its reason. */
const CLOSE_SUBJECT = /^Close [^:]+: (.*)$/;

/**
 * The board of a root that is no Git repository, a workspace's, written in place after a move there: the board of its
 * folders as they are now, or none when the board there is an older one a person wrote, which validate refused
 * already (`boardRefusal`). Returns whether it wrote one.
 */
export async function writeBoardInPlace(root: string): Promise<boolean> {
	const path = join(root, BOARD);
	const old = existsSync(path) ? await readFile(path, "utf8") : undefined;
	if (old !== undefined && !isGeneratedBoard(old)) {
		return false;
	}
	const text = await generateBoard(root);
	if (text === old) {
		return false;
	}
	await mkdir(dirname(path), { recursive: true });
	await atomicWrite(path, text);
	return true;
}

/**
 * The refusal of a command that writes the board of the project at `root` (T-01, T-38): an uncommitted board
 * (`boardEditRefusal`); and a board with no generated header, at HEAD or in a root with no Git, is an older one a person
 * wrote, whose prose no command overwrites: `limen migrate` converts it and prints that prose (BOARD_NOT_GENERATED,
 * R-164). A project with no board has none to refuse; the command writes it. Undefined when nothing refuses.
 */
export function boardRefusal(root: string, again: string): Refusal | undefined {
	const edit = boardEditRefusal(root, again);
	if (edit !== undefined) {
		return edit;
	}
	const repository = isGitRepository(root);
	const path = join(root, BOARD);
	const board = repository ? fileAtHead(root, BOARD) : existsSync(path) ? readFileSync(path, "utf8") : undefined;
	if (board === undefined || isGeneratedBoard(board)) {
		return undefined;
	}
	return refused(
		"BOARD_NOT_GENERATED",
		`${BOARD} holds no header of the generated board, so it is an older board written by hand, and no command writes over its prose; limen migrate converts it`,
		"limen migrate",
	);
}

/**
 * The operation `operation` of the command `limen <command>`, one that writes the board, whose validate refuses first
 * inside the scope of a job (`ownJobScope`, BOARD_IN_JOB, T-23, R-187 Change 6): its commit would go on the job's
 * branch, which land refuses (BRANCH_CHANGES_BOARD), since only Limen's commands on the project's `main` write the
 * board; a job commits its ticket files with `git commit`, and its land writes the board. `limen ticket start`, `drop`,
 * `renumber`, `commit` and `done` and `limen spec fix` take it; a worker's spawn, which starts its ticket with the
 * start's own operation, does not (R-181).
 */
export function boardCommand<Plan, Applied>(
	command: string,
	operation: Operation<Plan, Applied>,
): Operation<Plan, Applied> {
	return {
		...operation,
		validate: async (view) => {
			const scope = ownJobScope();
			if (scope === undefined) {
				return operation.validate(view);
			}
			return refused(
				"BOARD_IN_JOB",
				`limen ${command} runs in the scope ${scope} of a job, and only Limen's commands on the project's main write ${BOARD}; a job commits its ticket files with git commit, and its land writes the board`,
			);
		},
	};
}

/**
 * The first refusal of `boardRefusal`: in a Git repository, a board the checkout holds uncommitted refuses with the fix
 * for its state in its words (`uncommittedBoard`) and `again`, the command run once more, in `next`
 * (TICKETS_UNCOMMITTED, as `busyRefusal` names the folders; R-066 Decision (6)). `limen migrate` takes it alone, since
 * an older board is what its board step converts, so its tickets step and its board step refuse such an edit before
 * either writes (R-164 Decision (5)). Undefined when nothing refuses, and always in a root that is no Git repository.
 */
export function boardEditRefusal(root: string, again: string): Refusal | undefined {
	const dirty = isGitRepository(root) ? dirtyPaths(root) : undefined;
	if (!dirty?.paths.includes(BOARD)) {
		return undefined;
	}
	return refused("TICKETS_UNCOMMITTED", `${BOARD} ${uncommittedBoard(root, dirty.staged)}, then run ${again}`, again);
}

/**
 * What the board the checkout at `root` holds uncommitted is, and the fix that clears that state, by the paths
 * `staged` whose change is in the index (R-066 Decision (8) (1)): an edit, staged or not, of the board HEAD holds is
 * undone in the index and the file alike, since a plain `git restore` keeps a staged one; but an edit of an older board
 * a person wrote, with no generated header at HEAD, is prose no commit holds, which that restore would drop before
 * `limen migrate` could print it, so its commit comes first (R-164 Decision (6)); a board HEAD lacks, as `limen init`
 * leaves it until its files are committed, is committed with them or removed, from the index too when it is staged
 * there, since `git restore` refuses a file git does not track.
 */
function uncommittedBoard(root: string, staged: readonly string[]): string {
	const held = fileAtHead(root, BOARD);
	const restore = `git restore --source=HEAD --staged --worktree ${BOARD}`;
	if (held !== undefined && !isGeneratedBoard(held)) {
		return `has an uncommitted edit of the old board; commit it, so that limen migrate prints it with the commit that holds it, or restore it to drop the edit: ${restore}`;
	}
	if (held !== undefined) {
		return `has an uncommitted edit; restore it, since the board is generated: ${restore}`;
	}
	const remove = staged.includes(BOARD) ? `git rm -f ${BOARD}` : `rm ${BOARD}`;
	return `is uncommitted and HEAD holds no board, as after limen init until its files are committed; commit it with them as limen init's next line says, or remove it: ${remove}`;
}

/**
 * The tickets that are closed in the project at `root`: those whose folder is in a month of `done/` or `dropped/`
 * (src/spec/tickets.ts), and those the archive register lists (src/spec/series.ts).
 */
export function closedFeatures(root: string): ReadonlySet<string> {
	const closed = new Set(archiveRows(root).flatMap((row) => (row.code ? [row.code] : [])));
	for (const { lane, code } of laneFolders(root)) {
		if (lane === "done" || lane === "dropped") {
			closed.add(code);
		}
	}
	return closed;
}

/**
 * The refusal of the ticket number `code` when the checkout at `root` holds no open ticket of it (T-25 (1)):
 * TICKET_CLOSED once it is closed (`closedFeatures`), with `closed` saying why a closed one does not do, NO_TICKET
 * when no folder of `planned/` or `active/` holds it; undefined for an open ticket. `limen decide` checks a ticket's
 * scope by it, and `limen ask` the ticket a question names (R-145 Change 6).
 */
export function openTicketRefusal(root: string, code: string, closed: string): Refusal | undefined {
	if (closedFeatures(root).has(code)) {
		return refused("TICKET_CLOSED", `ticket ${code} is closed in done/ or dropped/, and ${closed}`);
	}
	if (!laneFolders(root).some((folder) => folder.code === code)) {
		return refused(
			"NO_TICKET",
			`no ticket ${code} in ${root}/spec/features/: no folder ${code}-<slug> in planned/ or active/; name an open ticket`,
		);
	}
	return undefined;
}

/** The reason `limen land` gives the close of the job `id`'s tickets, which its closing commit's subject ends with. */
export function landReason(id: string): string {
	return `${LANDED_BY}${id}`;
}
/**
 * The job whose land made a commit with `subject`, `Close <codes>: landed by <id>`, the closing commit's record of the
 * land (A-002, D-057 (4)); undefined for any other subject.
 */
export function landedJobOf(subject: string): string | undefined {
	const reason = CLOSE_SUBJECT.exec(subject)?.[1] ?? "";
	const id = reason.startsWith(LANDED_BY) ? reason.slice(LANDED_BY.length) : "";
	return /^\S+$/.test(id) ? id : undefined;
}

/** Whether `subject` is the subject of a closing commit, of `limen land` or of `limen ticket done`. */
export function isClosingSubject(subject: string): boolean {
	return CLOSE_SUBJECT.test(subject);
}

/** The ticket codes a closing commit with `subject` names, as its subject joins them; empty for any other subject. */
export function closingCodes(subject: string): string {
	return /^Close ([^:]+): /.exec(subject)?.[1] ?? "";
}

/** A commit of the history of HEAD: its full sha and its committer time in seconds. */
export type HistoryCommit = { readonly sha: string; readonly time: number };

/**
 * The closing commit of each job whose land made one in the history of HEAD of the checkout at `root`: the oldest, the
 * first close, for a job two name. The migration's `landed` markers come from it (R-103, T-25).
 */
export function landClosingCommits(root: string): ReadonlyMap<string, HistoryCommit> {
	const closing = new Map<string, HistoryCommit>();
	for (const { id, commit } of landClosings(root)) {
		closing.set(id, commit);
	}
	return closing;
}

/**
 * The closing commit of the land of the job `job` in the history of HEAD of the checkout at `root`: the oldest of its
 * own that `counts` takes, read by a land that goes on after its close (R-103, T-25). `counts` sees only that job's
 * closing commits, so a test that costs a Git call runs once per close of the job, not once per land in the history
 * (R-103, open point 5).
 */
export function landClosingCommitOf(
	root: string,
	job: string,
	counts: (commit: HistoryCommit) => boolean,
): HistoryCommit | undefined {
	let found: HistoryCommit | undefined;
	for (const { id, commit } of landClosings(root)) {
		if (id === job && counts(commit)) {
			found = commit;
		}
	}
	return found;
}

/**
 * Each closing commit of a land in the history of HEAD of the checkout at `root`, newest first, with the job its
 * subject names (`landedJobOf`): the one reading of both functions above. None in a root that is no Git repository,
 * where a close commits nothing.
 */
function landClosings(root: string): ReadonlyArray<{ readonly id: string; readonly commit: HistoryCommit }> {
	if (!isGitRepository(root)) {
		return [];
	}
	return headHistory(root).flatMap(({ sha, time, subject }) => {
		const id = landedJobOf(subject);
		return id === undefined ? [] : [{ id, commit: { sha, time } }];
	});
}

/**
 * The ticket codes a closing commit of `limen ticket done` closed, by its subject `Close <codes>: landed` or `Close
 * <codes>: landed <YYYY-MM-DD>`; none for any other subject, a land's among them.
 */
export function ticketDoneCodes(subject: string): readonly string[] {
	const reason = CLOSE_SUBJECT.exec(subject)?.[1] ?? "";
	if (!/^landed(?: \d{4}-\d\d-\d\d)?$/.test(reason)) {
		return [];
	}
	return closingCodes(subject)
		.split(", ")
		.map((code) => code.toUpperCase());
}

/**
 * The newest closing commit of `limen ticket done` in the history of HEAD of the checkout at `root` for each ticket
 * code it closed (`ticketDoneCodes`), which a `ticket done` run again takes for the markers it still owes (R-103).
 */
export function ticketDoneClosings(root: string): ReadonlyMap<string, HistoryCommit> {
	const closing = new Map<string, HistoryCommit>();
	if (!isGitRepository(root)) {
		return closing;
	}
	for (const commit of headHistory(root)) {
		for (const code of ticketDoneCodes(commit.subject)) {
			if (!closing.has(code)) {
				closing.set(code, { sha: commit.sha, time: commit.time });
			}
		}
	}
	return closing;
}

/** A close of active tickets as its checks decided it, before anything moves (T-38 (1)). */
export type TicketClose = {
	readonly root: string;
	/** The active tickets the codes name, in the order of the lane. */
	readonly tickets: readonly TicketRecord[];
	/** Whether the project is a Git repository, where the close is one commit. */
	readonly committed: boolean;
	/**
	 * The checkout's HEAD as validate read it, in a Git repository: the closing commit's only parent, and the one commit
	 * the branch moves from, so a HEAD that moved since validate ends the close in STATE_CHANGED (T-38 (2)).
	 */
	readonly head: string | null;
	readonly reason: string;
	readonly today: string;
};

/**
 * The close of each named active ticket, decided and not yet made: the tickets and the commit it builds on, and a
 * refusal when the board refuses (`boardRefusal`), when one of their folders has uncommitted changes, since another
 * session is editing it, or a
 * file is where a folder moves to, which the close would otherwise meet only after it began, or when a folder holds an
 * `outcome.md` already, which the close's generated one would take the place of (OUTCOME_EXISTS, R-065 Change 6). It
 * writes nothing. A refusal names `retry`, the command to run once the paths are committed or moved: `limen ticket
 * done` with the tickets, unless the caller names its own call, as `limen land` does before its merge (R-037, review
 * round 1, F1).
 */
export async function planTicketClose(
	root: string,
	codes: readonly string[],
	reason: string,
	today = localDay(),
	retry?: string,
): Promise<TicketClose> {
	const wanted = new Set(codes.map((code) => code.toUpperCase()));
	const tickets = (await readTickets(root)).tickets.filter(
		(ticket) => ticket.lane === "active" && wanted.has(ticket.code.toUpperCase()),
	);
	const again = retry ?? `limen ticket done ${tickets.map((ticket) => ticket.code).join(" ")}`;
	const committed = tickets.length > 0 && isGitRepository(root);
	const board = tickets.length > 0 ? boardRefusal(root, again) : undefined;
	if (board !== undefined) {
		throw board;
	}
	if (committed) {
		const folders = tickets.map((ticket) => dirname(ticket.path));
		const busy = busyRefusal(root, folders, again, false);
		if (busy !== undefined) {
			throw busy;
		}
		const occupied = folders.flatMap((from) => filesBelow(root, doneFolder(from, today)));
		if (occupied.length) {
			throw refused(
				"TICKETS_UNCOMMITTED",
				`files are where the close moves the tickets: ${occupied.join(", ")}; move them, then run ${again}`,
				again,
			);
		}
	}
	const outcome = outcomeRefusal(
		root,
		tickets.map((ticket) => ({ code: ticket.code, folder: dirname(ticket.path) })),
		again,
	);
	const unparsed = outcome ?? unparsedRefusal(tickets, again);
	if (unparsed !== undefined) {
		throw unparsed;
	}
	return { root, tickets, committed, head: committed ? headCommit(root) : null, reason, today };
}

/**
 * The refusal of a move of the ticket folders `folders` in the checkout at `root` while one of them has uncommitted
 * changes, since another session is editing it (TICKETS_UNCOMMITTED): a ticket's folder commits with `limen ticket
 * commit`, since a hand commit is not published (T-22); `again` runs once they are, and is the refusal's `next`, but
 * with `commitNext`, whose `next` is that ticket's `limen ticket commit`, as a start and a drop name it. The board's
 * own refusal comes first (`boardRefusal`). Undefined when none has.
 */
export function busyRefusal(
	root: string,
	folders: readonly string[],
	again: string,
	commitNext: boolean,
): Refusal | undefined {
	const busy = dirtyPaths(root).paths.filter((path) => folders.some((from) => path.startsWith(`${from}/`)));
	const folder = folders.find((from) => busy.some((path) => path.startsWith(`${from}/`)));
	if (folder === undefined) {
		return undefined;
	}
	const commit = `limen ticket commit ${basename(folder).split("-")[0]}`;
	const message = `uncommitted changes in ${busy.join(", ")}; a ticket's folder commits with ${commit}, so commit them, then run ${again}`;
	return refused("TICKETS_UNCOMMITTED", message, commitNext ? commit : again);
}

/**
 * The refusal of a close of `tickets` when the front matter of any of them does not parse (R-061 Decision 14):
 * TICKET_CHECK_FAILED with each line the grammar refuses, before the close rewrites any ticket, with `next` the command
 * that runs it again once they are fixed; undefined when every one parses.
 */
export function unparsedRefusal(tickets: readonly TicketRecord[], next: string | null): Refusal | undefined {
	const faults = tickets.flatMap((ticket) => ticket.unparsed);
	if (faults.length === 0) {
		return undefined;
	}
	const named = tickets.filter((ticket) => ticket.unparsed.length > 0).map((ticket) => ticket.code);
	return refused(
		"TICKET_CHECK_FAILED",
		[
			`the front matter of ${named.join(", ")} does not parse, so no ticket is closed:`,
			...faults.map((fault) => `error ${fault.source}:${fault.line ?? 1}: ${fault.message}`),
			"fix the lines listed above",
		].join("\n"),
		next,
	);
}

/**
 * What a close did: the folders it moved, and in a Git repository its commit, short (`commit`) and full (`sha`); the
 * day it gave the tickets as their `landed` date; and each old folder that still exists, since it holds files git does
 * not track, ignored or untracked (one a hook made), which the checkout's catch-up leaves where they are (R-037,
 * Decision 19 and review round 2, G3); and the line of each source of the picture map its commit rewrote (R-167).
 */
export type TicketsClosed = {
	readonly moved: readonly string[];
	readonly commit?: string;
	readonly sha?: string;
	readonly day: string;
	readonly stayed: readonly string[];
	readonly rewritten: readonly string[];
};

/** The line of a close's output for an old ticket folder that `TicketsClosed.stayed` names. */
export function stayedLine(folder: string): string {
	return `kept ${folder}: it holds files git does not track, which stay there`;
}

/**
 * What a command asks of the close. `root` is validate's first step, the call's own checks and then the project's
 * root, so that their refusals come before any read of the lanes. `today` is the `landed` date, the local day when
 * undefined. `again` is the command that runs the close again, the `next` of a STATE_CHANGED and a HOOK_REJECTED.
 * `retry` is the command its refusals name, `planTicketClose`'s, when the caller is not `limen ticket done`: `limen land`
 * names its own call, so a land that goes on after its merge never names a `ticket done` (R-103, review round 1, F1).
 * `added` holds the reads the caller's validate makes beside the plan, such as the jobs `limen ticket done` marks; a
 * refusal from it ends validate, and what it reads comes back with what the close did. `trailer` is the line that ends
 * the closing commit's message for the codes of the tickets it closes, the command that made it (`Limen-Command: land
 * <id>` or `Limen-Command: ticket done <codes>`), by which the owner channel covers the commit (R-055, D-182 (2)), and
 * `by` that command, which the commit names to the hook on `main` (src/project/main-guard.ts, R-156). `outcome` is the
 * text of the `outcome.md` the close writes into each ticket's folder for its `landed` day, from what the command
 * knows (src/spec/ticket-outcome.ts, R-065 Change 6). `mapSources` is the rewrite of the picture map's sources after
 * its commit (`HeadCommit.mapSources`, R-167).
 */
export type CloseRequest<Added> = {
	readonly root: () => string;
	readonly codes: readonly string[];
	readonly reason: string;
	readonly today: string | undefined;
	readonly again: string | null;
	readonly retry?: string;
	readonly by: "land" | "ticket done";
	readonly trailer: (codes: readonly string[]) => string;
	readonly outcome: (ticket: TicketRecord, day: string) => string;
	readonly mapSources: SourceRewrite;
	readonly added?: (view: StateView, close: TicketClose) => Promise<Added | Refusal>;
};

/**
 * The close of the active tickets `request.codes` names, the one operation of `limen land` and `limen ticket done`
 * (T-25): validate holds the plan, so the runner reads it again under the lock and a change of the tickets, the board
 * or HEAD since then ends the close in STATE_CHANGED before its first write (T-38 (2)); the lock is the ticket lanes',
 * which every close takes (R-092, finding 12); apply is `applyTicketClose`.
 */
export function closeOperation<Added = undefined>(
	request: CloseRequest<Added>,
): Operation<
	TicketClose & { readonly added: Added | undefined },
	TicketsClosed & { readonly added: Added | undefined }
> {
	const { codes, reason, today, again, retry } = request;
	return {
		validate: async (view) => {
			const root = request.root();
			const close = await view.hold(`the active tickets ${codes.join(", ")} in ${root}`, () =>
				planTicketClose(root, codes, reason, today, retry),
			);
			const added = await request.added?.(view, close);
			return isRefusal(added) ? added : { ...close, added };
		},
		lock: (close) => ({ file: join(close.root, ".limen", "ticket-lanes") }),
		apply: async (close) => {
			const trailer = request.trailer(close.tickets.map((ticket) => ticket.code));
			const options = { again, by: request.by, trailer, outcome: request.outcome, mapSources: request.mapSources };
			return { ...(await applyTicketClose(close, options)), added: close.added };
		},
		again,
	};
}

/**
 * The writes of `close`: each folder to `done/<month>/` with a `landed` date and the `outcome.md` that
 * `options.outcome` gives it, and the board. In a Git repository they are one commit, `Close FNNN: <reason>` with
 * `options.trailer` after a blank line, made by `commitMoves` before anything visible changes; in a root that is no Git
 * repository, a workspace's, the folders move and the board is written in place (`moveInPlace`). `options.again` is
 * the `next` of a failure that running the close again mends; `options.by` the command that closes, which the commit
 * names to the hook on `main`; `options.mapSources` the rewrite of the picture map's sources after the commit.
 */
export async function applyTicketClose(
	close: TicketClose,
	options: {
		readonly again: string | null;
		readonly by: "land" | "ticket done";
		readonly trailer: string;
		readonly outcome: (ticket: TicketRecord, day: string) => string;
		readonly mapSources: SourceRewrite;
	},
): Promise<TicketsClosed> {
	const { root, tickets, today } = close;
	const moves = tickets.map((ticket): LaneMove => {
		const from = dirname(ticket.path);
		const outcome = options.outcome(ticket, today);
		return { from, to: doneFolder(from, today), lane: "done", key: "landed", day: today, outcome };
	});
	if (moves.length === 0) {
		return { moved: [], day: today, stayed: [], rewritten: [] };
	}
	if (close.head === null) {
		await moveInPlace(root, moves);
		return { moved: moves.map(({ to }) => to), day: today, stayed: [], rewritten: [] };
	}
	const codes = close.tickets.map((ticket) => ticket.code).join(", ");
	const made = await commitMoves(root, close.head, moves, {
		message: `Close ${codes}: ${close.reason}\n\n${options.trailer}\n`,
		what: `the closing commit of ${codes}`,
		whole: "the close",
		again: options.again,
		by: options.by,
		behind: (step, error) => checkoutBehind(root, codes, step, error),
		mapSources: options.mapSources,
	});
	const { short, commit, stayed, rewritten } = made;
	return { moved: moves.map(({ to }) => to), commit: short, sha: commit, day: today, stayed, rewritten };
}

/** The front-matter date a lane move writes into its ticket: the day it landed, started or was dropped. */
export type MoveDate = "landed" | "started" | "dropped";

/**
 * One ticket folder a close, a start or a drop moves: from its folder `from` to the folder `to` in the lane `lane`,
 * with `day` as its date `key`, and the `outcome.md` written into it, if any (R-065 Changes 2, 3 and 6).
 */
export type LaneMove = {
	readonly from: string;
	readonly to: string;
	readonly lane: Lane;
	readonly key: MoveDate;
	readonly day: string;
	readonly outcome: string | undefined;
};

/**
 * The moves `moves` in a root that is no Git repository, a workspace's, where a move commits nothing: every ticket's
 * new text first, so a ticket the writer refuses stops it before any folder moves; then each folder moved, its
 * `ticket.md` and its `outcome.md` written; then the board of the folders as they are now (`writeBoardInPlace`).
 */
export async function moveInPlace(root: string, moves: readonly LaneMove[]): Promise<void> {
	const texts = await Promise.all(
		moves.map(async ({ from, key, day }) =>
			withDate(await readFile(join(root, from, "ticket.md"), "utf8"), key, day, from),
		),
	);
	for (const [index, { from, to, outcome }] of moves.entries()) {
		await mkdir(join(root, dirname(to)), { recursive: true });
		await atomicRename(join(root, from), join(root, to));
		await atomicWrite(join(root, to, "ticket.md"), texts[index] ?? "");
		if (outcome !== undefined) {
			await atomicWrite(join(root, to, OUTCOME_FILE), outcome);
		}
	}
	await writeBoardInPlace(root);
}

/** What a commit of lane moves is named by, its command, its failures and its rewrite of the map, as `HeadCommit`. */
export type MoveWords = Pick<HeadCommit, "message" | "what" | "whole" | "again" | "by" | "behind" | "mapSources">;

/**
 * The commit of `moves` in a Git repository (A-021, A-057's pattern), made by `commitOnHead` from `head`: the folders
 * moved with their date and their `outcome.md` (`moveEntries`), and the board of the tree after the moves; the message is
 * the subject and, after a blank line, the trailer of the command, before any hook runs. It returns the commit with
 * the map's sources it rewrote and each old folder that still exists, since it holds files git does not track, which
 * the checkout's catch-up leaves where they are (R-037, Decision 19).
 */
export async function commitMoves(
	root: string,
	head: string,
	moves: readonly LaneMove[],
	words: MoveWords,
): Promise<HeadCommitted & { readonly stayed: readonly string[] }> {
	const made = await commitOnHead({ root, head, entries: (index) => moveEntries(root, moves, index), ...words });
	return { ...made, stayed: moves.filter(({ from }) => existsSync(join(root, from))).map(({ from }) => from) };
}

/**
 * The commit of `move`, a start whose ticket folder the checkout holds at `move.to` while HEAD holds it at `move.from`,
 * since it was moved there by hand (R-065 Decisions (10) 1), made by `commitOnHead` from `head`: the folder's files as
 * the checkout holds them and the old folder gone (`addFoldersToIndex`, as `limen ticket commit` takes a folder), then
 * its `ticket.md` with its date, and the board of the tree after the move. The checkout follows from the tree of the folder
 * as it holds it: its index takes the folders' files from that tree (`indexFollows`), then git brings the date and the
 * board from there as after any move (`followCommit`), so a file that changed since the checks is never overwritten.
 */
export async function commitHandMove(
	root: string,
	head: string,
	move: LaneMove,
	words: MoveWords,
): Promise<HeadCommitted> {
	const folders = [move.to, move.from];
	let held = head;
	return commitOnHead({
		root,
		head,
		entries: async (index) => {
			addFoldersToIndex(root, index, folders);
			held = indexTree(root, index);
			const [ticket] = indexEntries(root, index, `${move.to}/ticket.md`);
			if (ticket === undefined) {
				throw stateChanged(`${move.to}/ticket.md in ${root}`, words.again);
			}
			const text = withDate(blobText(root, ticket.oid), move.key, move.day, move.to);
			return [{ ...ticket, oid: storeBlob(root, text) }];
		},
		...words,
		behind: (step, error) => words.behind({ ...step, head: held }, error),
		follow: (step) => {
			const moved = step.paths.filter((path) => folders.some((folder) => path.startsWith(`${folder}/`)));
			indexFollows(root, held, moved);
			followCommit(root, held, step.commit);
		},
	});
}

/**
 * The index entries of the commit of `moves` in the index `index` read from its head: each folder's entries moved with
 * the new `ticket.md` and the `outcome.md` of the move.
 */
async function moveEntries(root: string, moves: readonly LaneMove[], index: string): Promise<IndexEntry[]> {
	const entries: IndexEntry[] = [];
	for (const { from, to, key, day, outcome } of moves) {
		entries.push(...folderMoveEntries(root, index, from, to, (text) => withDate(text, key, day, from)));
		if (outcome !== undefined) {
			entries.push({ mode: "100644", oid: storeBlob(root, outcome), path: `${to}/${OUTCOME_FILE}` });
		}
	}
	return entries;
}

/**
 * The index entries that move the ticket folder `from` to `to` in the index `index`: each of its files at its old path
 * removed and at its new path added, its `ticket.md` as `ticket` rewrites it, every other file byte for byte. A lane
 * move rewrites its date (`moveEntries`), and `limen ticket renumber` its number (src/spec/ticket-moves.ts).
 */
export function folderMoveEntries(
	root: string,
	index: string,
	from: string,
	to: string,
	ticket: (text: string) => string,
): IndexEntry[] {
	const entries: IndexEntry[] = [];
	for (const entry of indexEntries(root, index, `${from}/`)) {
		const path = `${to}${entry.path.slice(from.length)}`;
		const oid = entry.path === `${from}/ticket.md` ? storeBlob(root, ticket(blobText(root, entry.oid))) : entry.oid;
		entries.push({ mode: "0", oid: "0".repeat(entry.oid.length), path: entry.path }, { ...entry, oid, path });
	}
	return entries;
}

/**
 * The board's entry of a commit whose tree the index `index` holds once its other entries and its `pre-commit` hook's
 * changes are in it: the board that tree generates (`treeBoard`, src/spec/board.ts, T-23), the one place a commit's
 * entries take it; none when the index
 * holds that board already, or an older board a person wrote, which no command writes over (`boardRefusal` refuses it
 * before, and the tickets step of `limen migrate` leaves it to R-164's step). A project with no board gets it.
 */
function boardEntries(root: string, index: string): IndexEntry[] {
	const [board] = indexEntries(root, index, BOARD);
	const old = board === undefined ? undefined : blobText(root, board.oid);
	if (old !== undefined && !isGeneratedBoard(old)) {
		return [];
	}
	const text = treeBoard(root, indexTree(root, index));
	return text === old ? [] : [{ mode: board?.mode ?? "100644", oid: storeBlob(root, text), path: BOARD }];
}

/** A commit on the branch: the HEAD it moved from, its full and short ids, and the paths it changed. */
export type CommitStep = {
	readonly head: string;
	readonly commit: string;
	readonly short: string;
	readonly paths: readonly string[];
};

/**
 * A commit `commitOnHead` made, with the line of each source of the picture map that it rewrote after the commit to a
 * ticket's folder the commit moved (`HeadCommit.mapSources`, R-167), which its command prints; none while the module is
 * off.
 */
export type HeadCommitted = CommitStep & { readonly rewritten: readonly string[] };

/**
 * The rewrite of the picture map's sources of the project at `root` to HEAD's ticket folders, with a line for each
 * source it rewrote: `rewriteMapSources` of src/spec/map-check.ts, the seam to the Picture module, which a command that
 * moves a ticket's folder passes to its commit. This module does not import the seam, since a job's end imports it
 * (src/job/filing.ts, src/integrations/herdr.ts) and so never reaches the seam's import call (gate 2 §7 D3,
 * test/structure.test.ts).
 */
export type SourceRewrite = (root: string) => Promise<readonly string[]>;

/**
 * A commit a Limen command makes on the branch of the checkout at `root`. `head` is the HEAD its checks read: the
 * commit's only parent, and the one commit the branch moves from. `entries` gives the index entries the commit
 * changes, from the temporary index `index` read from `head`. `message` is the whole message, its trailer last, before
 * any hook runs. A failure names the commit by `what` and the change it makes by `whole` (`the closing commit of F001`,
 * `the close`); `again` is the `next` of a failure that running the command again mends, and `behind` the failure of a
 * commit on the branch whose checkout could not follow. `follow` brings the checkout to the commit, `followCommit`
 * when it is not given; `limen ticket commit`, whose commit is made of the checkout's own files, brings only the index
 * of the paths it changed (`indexFollows`). `by` is the Limen command that makes the commit, which its move of the
 * branch names to the hook on `main` (src/project/main-guard.ts, R-156). `mapSources` is the rewrite of the picture
 * map's sources that runs after a commit that changes a ticket's file (R-167 Change 2): every command that moves or
 * commits a ticket's folder gives it, and a commit that changes no ticket's file, a review's filing or a board alone,
 * gives null; a required field, so no caller leaves it out unseen.
 */
export type HeadCommit = {
	readonly root: string;
	readonly head: string;
	readonly entries: (index: string) => Promise<readonly IndexEntry[]>;
	readonly message: string;
	readonly what: string;
	readonly whole: string;
	readonly again: string | null;
	readonly by: MainMover;
	readonly behind: (step: CommitStep, error: unknown) => LimenError;
	readonly follow?: (step: CommitStep) => void;
	readonly mapSources: SourceRewrite | null;
	/**
	 * `unchanged` for a commit that changes no ticket's folder and whose trailer covers its own files alone, a research
	 * question's file (D-251 (9), R-202): its tree keeps HEAD's board as it is, stale or missing.
	 */
	readonly board?: "unchanged";
};

/**
 * Makes `made`'s commit, the one way of the close, of the ticket commands, of the tickets migration, of `limen spec
 * fix` and of a review's or a research question's filing (A-021, A-057's pattern, T-25 (1)), with the board its tree
 * generates (T-23), or HEAD's for a commit whose `board` is `unchanged`: built in
 * a temporary index from its
 * `head`, through the hooks `git commit -m` runs before it
 * commits, then the branch moved from `head` by compare-and-swap, so until then nothing but git's object store holds
 * any of it; only then does the checkout follow (`made.follow`, else `followCommit`). A HEAD that left `head` ends it
 * in STATE_CHANGED with nothing moved. A commit that changes a ticket's file, so a ticket folder may have moved, then
 * has the picture map's sources rewritten to HEAD's folders by the rewrite `made.mapSources` gives (`mapAfter`, R-167
 * Change 2), here, where the board is written, so every command that moves a folder carries it (T-25).
 */
export async function commitOnHead(made: HeadCommit): Promise<HeadCommitted> {
	const { root, head } = made;
	const scratch = await mkdtemp(join(tmpdir(), "limen-commit-"));
	let built: { readonly commit: string; readonly subject: string };
	try {
		built = await commitObject(made, scratch);
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
	const { commit, subject } = built;
	const step = { head, commit, short: shortCommit(root, commit), paths: changedPaths(root, head, commit) };
	if (!moveHead(root, head, commit, `commit: ${subject}`, made.by)) {
		throw stateChanged(`HEAD of ${root}`, made.again);
	}
	try {
		(made.follow ?? (() => followCommit(root, head, commit)))(step);
	} catch (error) {
		throw made.behind(step, error);
	}
	return { ...step, rewritten: await mapAfter(made, step) };
}

/**
 * The picture map's sources of the project at `made.root` rewritten by `made.mapSources` after the commit `step` when
 * it changed a ticket's file; none for a commit of other files, or one that gives no rewrite. A failure there keeps its
 * class and code and says first that the commit is on the branch, with `limen spec fix`, which rewrites the sources
 * again, in `next` (T-01, T-38 (3)).
 */
async function mapAfter(made: HeadCommit, step: CommitStep): Promise<readonly string[]> {
	const { root, mapSources } = made;
	if (mapSources === null || !step.paths.some((path) => ticketFileLane(path) !== undefined)) {
		return [];
	}
	return mapSources(root).catch((error: unknown) => {
		const failure = failureOf(stepFailure(error));
		throw new LimenError({
			class: failure.class,
			code: failure.code,
			message: `the commit ${step.short} is on the branch of ${root}, but the picture map's sources were not rewritten after it: ${failure.message}`,
			next: "limen spec fix",
			cause: error,
		});
	});
}

/**
 * The commit object of `made` and its subject, the branch not moved yet: the index of the folder `scratch` read from
 * its head with its entries, then the hooks of `git commit -m` in its order and environment: `pre-commit`, then the
 * board of the index as that hook left it (`boardEntries`), so a ticket file the hook changes is on the board its
 * commit carries (R-066 Decision (8) (2)), and the index read again for its tree, as git does, so that a hook's change
 * to it is committed, then `prepare-commit-msg` and `commit-msg` on the message file, read back after.
 */
async function commitObject(
	made: HeadCommit,
	scratch: string,
): Promise<{ readonly commit: string; readonly subject: string }> {
	const { root, head } = made;
	const index = join(scratch, "index");
	readTreeInto(root, index, head);
	editIndex(root, index, await made.entries(index));
	const hooks = { ...indexEnvironment(index), GIT_EDITOR: ":" };
	const hook = (name: string, args: readonly string[]) => passHook(made, { name, args, env: hooks });
	hook("pre-commit", []);
	if (made.board !== "unchanged") {
		editIndex(root, index, boardEntries(root, index));
	}
	const tree = indexTree(root, index);
	const file = join(scratch, "COMMIT_EDITMSG");
	await atomicWrite(file, made.message);
	hook("prepare-commit-msg", [file, "message"]);
	hook("commit-msg", [file]);
	const message = cleanMessage(root, await readFile(file, "utf8"));
	// The subject goes into the reflogs as `git commit` writes it there: `commit: <subject>`.
	return { commit: commitTree(root, tree, head, message), subject: message.split("\n")[0] ?? "" };
}

/**
 * Runs the hook `name` of `made`'s commit; one that exits non-zero ends it before the branch moves, as the
 * environment's failure HOOK_REJECTED, with the end of its output, where a hook says why.
 */
function passHook(
	made: HeadCommit,
	hook: { readonly name: string; readonly args: readonly string[]; readonly env: NodeJS.ProcessEnv },
): void {
	const run = runHook(made.root, hook.name, hook.args, hook.env);
	if (run.status === 0) {
		return;
	}
	const lines = run.output.trimEnd().split("\n").slice(-HOOK_LINES);
	const said = lines.join("") === "" ? "it printed nothing" : `the end of its output:\n${lines.join("\n")}`;
	throw environmentError(
		"HOOK_REJECTED",
		`the ${hook.name} hook of ${made.root} rejected ${made.what} with exit code ${run.status}, so nothing of ${made.whole} was written; ${said}`,
		made.again,
	);
}

/**
 * The failure of a close of `codes` in the checkout at `root` whose commit `step.commit` is on the branch, while the
 * checkout still holds `step.paths` as they were at `step.head` (`commitBehind`). Its `next` is null for `limen ticket
 * done`, since what finishes it is git's, not Limen's (T-37, D-046 (1)): the message names it; `limen land` names
 * itself, whose run again finishes the checkout and records the commit (R-103).
 */
export function checkoutBehind(
	root: string,
	codes: string,
	step: CommitStep,
	error: unknown,
	next: string | null = null,
): LimenError {
	const words = { commit: `the closing commit ${step.short} of ${codes}`, whole: "the close" };
	return commitBehind(root, words, step, error, next);
}

/**
 * CHECKOUT_BEHIND: the commit `words.commit` is on the branch of the checkout at `root`, while the checkout still
 * holds `step.paths` as they were at `step.head`: git refused to overwrite a file there that changed after the checks
 * of `words.whole` (z. 29). It tells to move the changed files aside, never to commit them: a commit in that state
 * reverts the change, and the read-tree then no longer finishes it (R-037's Risk 3; R-037, review round 1, F2).
 */
export function commitBehind(
	root: string,
	words: { readonly commit: string; readonly whole: string },
	step: CommitStep,
	error: unknown,
	next: string | null,
): LimenError {
	const changed = changedInCheckout(root, step.paths);
	const files = changed?.length ? changed.join(", ") : "git could not name them here, so see its words above";
	return environmentError(
		CHECKOUT_BEHIND,
		[
			`${words.commit} is on the branch of ${root}, but the checkout still holds`,
			`these paths as they were before it: ${step.paths.join(", ")}. Git refused to bring them: ${failureOf(error).message}.`,
			`Move the files that changed since ${words.whole}'s checks aside, out of the checkout or to another name: ${files};`,
			`make no commit before the read-tree, since it would revert ${words.whole}.`,
			`Then run in ${root}: git update-index -q --refresh, then git read-tree -m -u ${step.head} ${step.commit}`,
		].join(" "),
		next,
	);
}

/**
 * The folders of the ticket number `code` in the lanes of the tree of `head`, each with its lane:
 * `spec/features/<lane>/FNNN-slug` in `planned/` and `active/`, one level deeper, below a month, in `done/` and
 * `dropped/`. The ticket commands read it, and so does a review's filing (src/job/filing.ts, R-070), whose end of a job
 * imports nothing of a ticket's check.
 */
export function headFolders(root: string, head: string, code: string): readonly Pick<TicketFolder, "lane" | "path">[] {
	return LANES.flatMap((lane) => {
		const depth = lane === "planned" || lane === "active" ? 4 : 5;
		const files = treeFiles(root, head, `spec/features/${lane}`);
		const folders = new Set(files.map(({ path }) => path.split("/").slice(0, depth).join("/")));
		return [...folders]
			.filter((folder) => TICKET_FOLDER_NAME.exec(basename(folder))?.[1]?.toUpperCase() === code.toUpperCase())
			.map((path) => ({ lane, path }));
	});
}

/** Where a close on the day `today` moves the ticket folder `from`: its month folder in `done/`. */
export function doneFolder(from: string, today: string): string {
	return `spec/features/done/${today.slice(0, 7)}/${basename(from)}`;
}

/** The files below the folder `folder` of the checkout at `root`, tracked or not, from the root; none for no folder. */
export function filesBelow(root: string, folder: string): string[] {
	if (!existsSync(join(root, folder))) {
		return [];
	}
	return readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
		.filter((entry) => !entry.isDirectory())
		.map((entry) => `${folder}${join(entry.parentPath, entry.name).slice(join(root, folder).length)}`)
		.sort();
}

/**
 * The `text` of the ticket in `folder` with `date` as its date `key`, written through the one writer of front matter
 * after the fields it holds; a ticket with none gets one. A ticket whose front matter does not parse is no text to
 * rewrite: it refuses, TICKET_CHECK_FAILED, which the validate of a close, a start and a drop makes first
 * (`unparsedRefusal`).
 */
function withDate(text: string, key: MoveDate, date: string, folder: string): string {
	const front = parseFrontMatter(text);
	if (front.errors.length > 0) {
		const path = `${folder}/ticket.md`;
		const lines = front.errors.map((error) => `error ${path}:${error.line}: ${error.problem}; fix: ${error.fix}`);
		throw refused("TICKET_CHECK_FAILED", [`the front matter of ${path} does not parse:`, ...lines].join("\n"));
	}
	if (!front.present) {
		return `${frontMatterText([[key, date]])}\n${text}`;
	}
	const kept = [...front.fields].filter(([field]) => field !== key);
	return `${frontMatterText([...kept, [key, date]])}${front.body}`;
}

/** The local day of `at` as `YYYY-MM-DD`: the `landed` date of a close that names none, as land's close. */
export function localDay(at = new Date()): string {
	return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
}
