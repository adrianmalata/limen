// The commands that move one ticket between the lanes or commit its folder (A-070, T-22, R-065), each an operation of
// T-38 under the lock of the ticket lanes, which every close takes too (src/spec/lanes.ts). `limen ticket start` moves
// a planned ticket to `active/` with its `started` date, and `limen ticket drop` a planned or active one to its month
// in `dropped/` with its `dropped` date and its generated `outcome.md` (src/spec/ticket-outcome.ts); each moves the
// folder with the generated board in one commit, or in place in a workspace with no Git, as the close does
// (`LaneMove`). `startOperation` is the one move from `planned/` to `active/`, which a worker's spawn by its ticket's
// number takes too, in the same commit with the same trailer, before its job exists (src/job/spawning.ts, R-181). `limen
// ticket commit` commits a planned or active ticket's folder after an edit, with the generated board (T-23), once the
// one check of a ticket passes on the text it commits (src/spec/ticket-check.ts), its estimate as HEAD holds it
// (R-145), through a temporary index, so the rest of the checkout stays untouched (T-22 (1)); each command refuses first
// inside a job's scope (`boardCommand`, R-187), then while the board has an uncommitted edit or is an older one a person
// wrote (`boardRefusal`). A ticket in `done/` or
// `dropped/` changes only by Limen's own commits, and one moved to another lane by hand, or made by hand in `active/`,
// is no ticket commit, so the start stays the one way to `active/` and writes `started`, and it takes a planned ticket
// moved there by hand from where the folder is (R-065 Decisions (10) 1, R-145 Decision (5)). Each commit names its
// command in its trailer, by which the owner channel covers it (D-182 (2), src/project/coverage-rule.ts). A command run
// again with nothing to do says so and exits 0. `limen ticket renumber` gives a planned ticket a free number: its
// folder moves within `planned/` with its title line, in one such commit, for a number two tickets share (A-045,
// R-166). Each command prints the line of each source of the picture map that its commit rewrote (R-167).
import { existsSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { atomicRename, atomicWrite } from "../atomic-write.ts";
import { withLock } from "../lock.ts";
import { type Operation, runOperation, stateChanged } from "../operation.ts";
import { type CommandText, type Refusal, refused, type Success, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { commandTrailer } from "../project/coverage-rule.ts";
import {
	addFoldersToIndex,
	fileAtCommit,
	fileAtHead,
	folderChanges,
	followCommit,
	gitText,
	headCommit,
	indexFollows,
	isGitRepository,
	limenRoot,
} from "../project/git.ts";
import { hasCode } from "../system-error.ts";
import { BOARD } from "./board.ts";
import {
	boardCommand,
	boardRefusal,
	busyRefusal,
	type CommitStep,
	commitBehind,
	commitHandMove,
	commitMoves,
	commitOnHead,
	filesBelow,
	folderMoveEntries,
	headFolders,
	type LaneMove,
	localDay,
	type MoveWords,
	moveInPlace,
	stayedLine,
	unparsedRefusal,
	writeBoardInPlace,
} from "./lanes.ts";
import { rewriteMapSources } from "./map-check.ts";
import { sectionNamed } from "./sections.ts";
import { nextFreeCode, takenNumbers } from "./series.ts";
import { checkTicketText, type HeldTicket } from "./ticket-check.ts";
import { TICKET_FOLDER_NAME } from "./ticket-number.ts";
import { droppedOutcome, outcomeRefusal } from "./ticket-outcome.ts";
import { type Lane, laneFolders, readTickets, type TicketFolder, type TicketRecord, ticketTitle } from "./tickets.ts";

/** The lanes of an open ticket, the ones `limen ticket commit` takes and a drop moves from. */
const OPEN: readonly Lane[] = ["planned", "active"];

/**
 * What a command asks of a start, a drop or a ticket commit: `root`, validate's first step, the project's root; the
 * ticket's number; and `again`, the command line that runs it again, the `next` of a STATE_CHANGED and a HOOK_REJECTED
 * and the command its refusals name.
 */
export type TicketRequest = { readonly root: () => string; readonly code: string; readonly again: string };

/**
 * A start or a drop as its validate decided it, before anything moves (T-38 (1)): the ticket's number, the subject of
 * its commit, the folder it is in, and its move, none when it is in that lane already; `head` is the checkout's HEAD in
 * a Git repository, the commit's only parent and the one the branch moves from, and null in a workspace with no Git.
 */
export type MovePlan = {
	readonly root: string;
	readonly code: string;
	readonly subject: string;
	readonly folder: string;
	readonly move: LaneMove | undefined;
	readonly head: string | null;
	/**
	 * The uncommitted files of both folders of a start whose ticket was moved to `active/` by hand while HEAD holds it in
	 * `planned/`: its commit takes the folder as the checkout holds it, so validate holds them (T-38 (2)); undefined for
	 * a move of a folder HEAD holds where the checkout does.
	 */
	readonly byHand?: ReturnType<typeof folderChanges>;
};

/**
 * What a start or a drop did: the folder the ticket is in now, and its commit, each old folder it left and the line of
 * each source of the picture map its commit rewrote (R-167), if any.
 */
export type Moved = {
	readonly folder: string;
	readonly moved: boolean;
	readonly commit?: string;
	readonly stayed: readonly string[];
	readonly rewritten: readonly string[];
};

/**
 * The operation of `limen ticket start`: the one move of a ticket from `planned/` to `active/`, with its `started`
 * date and NOW, in one commit `Start FNNN: <title>` with the trailer `Limen-Command: ticket start FNNN` (R-065 Change
 * 2); a ticket the checkout holds in `active/` already is `activeStart`'s.
 */
export function startOperation(request: TicketRequest): Operation<MovePlan, Moved> {
	return laneOperation(request, async (root) => {
		const found = ticketFolders(root, request.code);
		const planned = found.find(({ lane }) => lane === "planned");
		if (planned === undefined) {
			const active = found.find(({ lane }) => lane === "active");
			if (active === undefined) {
				throw missingRefusal(root, request.code, found);
			}
			return activeStart(root, active, request.again);
		}
		const ticket = await openTicket(root, planned, request.again);
		const to = `spec/features/active/${basename(planned.path)}`;
		const head = moveHead(root, planned, to, request.again, "start");
		const day = localDay();
		const move: LaneMove = { from: planned.path, to, lane: "active", key: "started", day, outcome: undefined };
		const subject = `Start ${planned.code}: ${ticket.title}`;
		return { root, code: planned.code, subject, folder: planned.path, move, head };
	});
}

/**
 * The start of a ticket whose folder `active` the checkout holds in `active/` (R-065 Decisions (10) 1). One that HEAD
 * holds in `active/` too, or any in a workspace with no Git, is started already. One that HEAD holds in `planned/` was
 * moved by hand: the start takes the folder where it is, with its files as the checkout holds them once the one check
 * of a ticket passes on its text, its estimate as HEAD holds it in `planned/`, since its commit takes them as `limen
 * ticket commit` would (T-22, R-145), so the start that TICKET_MOVED names needs no move back. HEAD holds any other in
 * a closed lane (TICKET_CLOSED) or not at all, and then its files are uncommitted, which a ticket commit commits first
 * (TICKETS_UNCOMMITTED) once they are in `planned/` (`handMadeRefusal`).
 */
async function activeStart(root: string, active: TicketFolder, again: string): Promise<MovePlan> {
	const started = { root, code: active.code, subject: "", folder: active.path, move: undefined, head: null };
	if (!isGitRepository(root)) {
		return started;
	}
	const head = headCommit(root);
	const atHead = headFolders(root, head, active.code).map((folder) => ({ ...folder, code: active.code }));
	if (atHead.some(({ lane }) => lane === "active")) {
		return started;
	}
	const from = atHead.find(({ lane }) => lane === "planned")?.path;
	if (from === undefined) {
		const closed = atHead.filter(({ lane }) => !OPEN.includes(lane));
		throw closed.length > 0
			? missingRefusal(root, active.code, closed)
			: (busyRefusal(root, [active.path], again, true) ?? unseenRefusal(active));
	}
	const ticket = await openTicket(root, active, again);
	const board = boardRefusal(root, again);
	if (board !== undefined) {
		throw board;
	}
	const path = `${active.path}/ticket.md`;
	const text = await readFile(join(root, path), "utf8");
	const findings = checkTicketText(path, text, "changed", docsAtHead(root), heldAtHead(root, head, atHead));
	if (findings.errors.length + findings.acceptance.length > 0) {
		throw checkRefusal(active.code, [...findings.errors, ...findings.acceptance], again);
	}
	const move: LaneMove = { from, to: active.path, lane: "active", key: "started", day: localDay(), outcome: undefined };
	const subject = `Start ${active.code}: ${ticket.title}`;
	const byHand = folderChanges(root, [active.path, from]);
	return { root, code: active.code, subject, folder: active.path, move, head, byHand };
}

/** NO_TICKET: the folder `found` in `active/` that HEAD lacks holds no file Git sees, so no commit can start it. */
function unseenRefusal(found: TicketFolder): Refusal {
	return refused(
		"NO_TICKET",
		`the folder ${found.path} of ${found.code} holds no file Git sees, so no commit holds it`,
	);
}

/**
 * The operation of `limen ticket drop` with `why`: the move of a planned or active ticket to its month in `dropped/`,
 * with its `dropped` date, its generated `outcome.md` and the board, in one commit `Drop FNNN: <why>` with the trailer
 * `Limen-Command: ticket drop FNNN` (R-065 Change 3). A folder that holds an `outcome.md` already refuses, naming it
 * (OUTCOME_EXISTS, Change 6); a ticket in `dropped/` already has nothing to drop.
 */
export function dropOperation(request: TicketRequest, why: string): Operation<MovePlan, Moved> {
	return laneOperation(request, async (root) => {
		const found = ticketFolders(root, request.code);
		const open = found.find(({ lane }) => OPEN.includes(lane));
		if (open === undefined) {
			const dropped = found.find(({ lane }) => lane === "dropped");
			if (dropped === undefined) {
				throw missingRefusal(root, request.code, found);
			}
			return { root, code: dropped.code, subject: "", folder: dropped.path, move: undefined, head: null };
		}
		const ticket = await openTicket(root, open, request.again);
		const day = localDay();
		const to = `spec/features/dropped/${day.slice(0, 7)}/${basename(open.path)}`;
		const head = moveHead(root, open, to, request.again, "drop");
		const outcome = outcomeRefusal(root, [{ code: open.code, folder: open.path }], request.again);
		if (outcome !== undefined) {
			throw outcome;
		}
		const text = droppedOutcome(ticket, day, why);
		const move: LaneMove = { from: open.path, to, lane: "dropped", key: "dropped", day, outcome: text };
		return { root, code: open.code, subject: `Drop ${open.code}: ${why}`, folder: open.path, move, head };
	});
}

/**
 * The operation of a start or a drop, whose validate is `plan` on the project's root: validate holds the plan, so the
 * runner reads it again under the lock of the ticket lanes, and a change of the ticket, the board or HEAD since then
 * ends it in STATE_CHANGED before its first write (T-38 (2)). Apply makes the move's commit, or moves the folder in
 * place in a workspace with no Git.
 */
function laneOperation(request: TicketRequest, plan: (root: string) => Promise<MovePlan>): Operation<MovePlan, Moved> {
	return {
		validate: async (view) => {
			const root = request.root();
			return view.hold(`the ticket ${request.code} in ${root}`, () => plan(root));
		},
		lock: (planned) => ({ file: join(planned.root, ".limen", "ticket-lanes") }),
		apply: async (planned) => {
			const { root, move, head } = planned;
			if (move === undefined) {
				return { folder: planned.folder, moved: false, stayed: [], rewritten: [] };
			}
			if (head === null) {
				await moveInPlace(root, [move]);
				return { folder: move.to, moved: true, stayed: [], rewritten: [] };
			}
			const words = moveWords(planned, move, request.again);
			const made =
				planned.byHand === undefined
					? await commitMoves(root, head, [move], words)
					: { ...(await commitHandMove(root, head, move, words)), stayed: [] };
			return { folder: move.to, moved: true, commit: made.short, stayed: made.stayed, rewritten: made.rewritten };
		},
		again: request.again,
	};
}

/** The message and the failure words of the commit of a start or a drop of `plan`'s ticket. */
function moveWords(plan: MovePlan, move: LaneMove, again: string): MoveWords {
	const { code, root } = plan;
	const [verb, command] =
		move.lane === "active" ? ["start", "ticket start" as const] : ["drop", "ticket drop" as const];
	const words = { commit: `the ${verb} commit of ${code}`, whole: `the ${verb}` };
	return {
		message: `${plan.subject}\n\n${commandTrailer(command, code)}\n`,
		what: words.commit,
		whole: words.whole,
		again,
		by: command,
		behind: (step, error) => commitBehind(root, words, step, error, null),
		mapSources: rewriteMapSources,
	};
}

/**
 * The HEAD a move of the ticket folder `found` to `to` builds on, after its refusals: the board's (`boardRefusal`); in a
 * Git repository, the folder with uncommitted changes (TICKETS_UNCOMMITTED, whose `next` is the ticket's `limen ticket
 * commit`); and in any root a file where the folder moves; null in a workspace with no Git.
 */
function moveHead(root: string, found: TicketFolder, to: string, again: string, verb: string): string | null {
	const board = boardRefusal(root, again);
	if (board !== undefined) {
		throw board;
	}
	const committed = isGitRepository(root);
	if (committed) {
		const busy = busyRefusal(root, [found.path], again, true);
		if (busy !== undefined) {
			throw busy;
		}
	}
	const occupied = filesBelow(root, to);
	if (occupied.length > 0) {
		throw refused(
			"TICKETS_UNCOMMITTED",
			`files are where the ${verb} moves the ticket: ${occupied.join(", ")}; move them, then run ${again}`,
			again,
		);
	}
	return committed ? headCommit(root) : null;
}

/**
 * The ticket of the open folder `found` as the reader reads it: a folder with no `ticket.md` is no ticket
 * (NO_TICKET), and one whose front matter does not parse refuses, since the move writes its date into it
 * (TICKET_CHECK_FAILED, R-061 Decision 14).
 */
async function openTicket(root: string, found: TicketFolder, again: string): Promise<TicketRecord> {
	const ticket = (await readTickets(root)).tickets.find(({ path }) => path === `${found.path}/ticket.md`);
	if (ticket === undefined) {
		throw refused("NO_TICKET", `the folder ${found.path} of ${found.code} holds no ticket.md, so it is no ticket`);
	}
	const unparsed = unparsedRefusal([ticket], again);
	if (unparsed !== undefined) {
		throw unparsed;
	}
	return ticket;
}

/** The folders of the ticket number `code`, in any case, in the lanes of the checkout at `root`, in the lanes' order. */
function ticketFolders(root: string, code: string): readonly TicketFolder[] {
	return laneFolders(root).filter((folder) => folder.code.toUpperCase() === code.toUpperCase());
}

/**
 * The open folder of the ticket number `code` in the checkout at `root`, in `planned/` or `active/`; a closed one
 * refuses with TICKET_CLOSED and none with NO_TICKET, as a start does (`missingRefusal`). A reviewer's spawn by the
 * number reads it, which moves no ticket (R-181).
 */
export function openTicketFolder(root: string, code: string): TicketFolder {
	const found = ticketFolders(root, code);
	const open = found.find(({ lane }) => OPEN.includes(lane));
	if (open === undefined) {
		throw missingRefusal(root, code, found);
	}
	return open;
}

/**
 * The refusal of a command for the number `code` whose folders `found` hold no ticket it may take: one in `done/` or
 * `dropped/`, which changes only by Limen's own commits (TICKET_CLOSED), or none at all (NO_TICKET).
 */
function missingRefusal(
	root: string,
	code: string,
	found: readonly Pick<TicketFolder, "code" | "lane" | "path">[],
): Refusal {
	const [closed] = found;
	if (closed !== undefined) {
		return refused(
			"TICKET_CLOSED",
			`ticket ${closed.code} is closed in ${closed.path}, and a ticket in ${closed.lane}/ changes only by Limen's own commits; a new ticket (limen ticket new) takes more work`,
		);
	}
	return refused(
		"NO_TICKET",
		`no ticket ${code} in ${root}/spec/features/: no folder ${code}-<slug> in planned/, active/, done/<month>/ or dropped/<month>/`,
	);
}

/**
 * `limen ticket start`: starts the planned ticket `code` (`startOperation`) and says where it is now, with its commit;
 * its success names it in `ids.ticket`, or says that it is started already.
 */
export async function startTicket(code: string, cwd: string, out: CommandText, again: string): Promise<Success> {
	const moved = await runOperation(
		boardCommand("ticket start", startOperation({ root: () => limenRoot(cwd), code, again })),
	);
	return movedResult(moved, code, out, { done: "started", already: "started already" });
}

/**
 * `limen ticket drop`: drops the planned or active ticket `code` for `why` (`dropOperation`) and says where it is now,
 * with its commit; its success names it in `ids.ticket`, or says that it is dropped already. A `why` of no word is a
 * usage error, since the commit's subject and the outcome hold it.
 */
export async function dropTicket(
	code: string,
	words: string,
	cwd: string,
	out: CommandText,
	again: string,
): Promise<Success> {
	const why = words.replace(/\s+/g, " ").trim();
	if (why === "") {
		throw usageError("BAD_ARGUMENT", "ticket drop takes why the work stops, in words", "limen ticket drop --help");
	}
	const moved = await runOperation(
		boardCommand("ticket drop", dropOperation({ root: () => limenRoot(cwd), code, again }, why)),
	);
	return movedResult(moved, code, out, { done: "dropped", already: "dropped already" });
}

/** The lines and the success of a start or a drop that did `moved`. */
function movedResult(
	moved: Moved,
	code: string,
	out: CommandText,
	words: { readonly done: string; readonly already: string },
): Success {
	if (!moved.moved) {
		out.line(`${code.toUpperCase()} is ${words.already}: ${moved.folder}`);
		return { next: null };
	}
	out.line(`${words.done} ${moved.folder}${moved.commit ? ` in ${moved.commit}` : ""}; the board regenerated`);
	for (const line of [...moved.stayed.map(stayedLine), ...moved.rewritten]) {
		out.line(line);
	}
	return { next: null, ids: { ticket: code.toUpperCase() } };
}

/**
 * A ticket commit as its validate decided it (T-38 (1)): the ticket's number, the subject of its commit, its folder in
 * the checkout, the folders of its number that the commit takes, the checkout's and HEAD's in the same lane, so a
 * folder renamed by hand is committed whole, the warnings of its check, the HEAD it builds on, and the uncommitted
 * content of those folders, none when there is nothing to commit.
 */
export type CommitPlan = {
	readonly root: string;
	readonly code: string;
	readonly subject: string;
	readonly folder: string;
	readonly folders: readonly string[];
	readonly warnings: readonly string[];
	readonly head: string;
	readonly changes: readonly { readonly code: string; readonly path: string; readonly oid: string }[];
};

/**
 * The operation of `limen ticket commit` (T-22 (1), R-065 Change 4): the one check of a ticket on the text it commits,
 * then one commit `Ticket FNNN: <title>` with the trailer `Limen-Command: ticket commit FNNN` of the ticket's folders
 * and the board generated from that tree (T-23), built in a temporary index from HEAD, so every other change of the
 * checkout stays as it was; the checkout's index then takes the commit's entries of those paths, and of the working
 * tree only the board changes (`followTicketCommit`); a catch-up git refuses names the board with the folder's paths
 * and the read-tree that brings both, as a close's does (`commitBehind`). Validate holds the
 * folders' uncommitted content, so an edit there before the lock ends it in STATE_CHANGED (T-38 (2)). A root that is
 * no Git repository has no commit to make (NOT_A_REPOSITORY), a folder in another lane than HEAD holds it in moved by
 * hand (TICKET_MOVED, `movedRefusal`), and so is one made by hand in `active/` that HEAD holds in no lane
 * (`handMadeRefusal`); an estimate other than HEAD's refuses with the check (`keptEstimate`, R-145), and a ticket whose
 * folders hold nothing uncommitted has nothing to commit.
 */
export function ticketCommitOperation(request: TicketRequest): Operation<CommitPlan, Committed> {
	const { code, again } = request;
	return {
		validate: async (view) => {
			const root = request.root();
			if (!isGitRepository(root)) {
				throw refused(
					"NOT_A_REPOSITORY",
					`${root} is no Git repository, so a ticket's folder has no commit to make; in a workspace Limen reads a ticket where it is`,
				);
			}
			return view.hold(`the ticket ${code} and its folder's uncommitted files in ${root}`, () =>
				planCommit(root, code, again),
			);
		},
		lock: (plan) => ({ file: join(plan.root, ".limen", "ticket-lanes") }),
		apply: async (plan) => {
			const done = { code: plan.code, folder: plan.folder, warnings: plan.warnings };
			if (plan.changes.length === 0) {
				return { ...done, commit: undefined, rewritten: [] };
			}
			const { root, folders } = plan;
			const made = await commitOnHead({
				root,
				head: plan.head,
				entries: async (index) => {
					addFoldersToIndex(root, index, folders);
					return [];
				},
				message: `${plan.subject}\n\n${commandTrailer("ticket commit", plan.code)}\n`,
				what: `the commit of ticket ${plan.code}`,
				whole: "the ticket commit",
				again,
				by: "ticket commit",
				// The read-tree it names brings the board, and the folder's paths, whose index lags or whose files moved aside.
				behind: (step, error) =>
					commitBehind(
						root,
						{ commit: `the commit ${step.short} of ticket ${plan.code}`, whole: "the ticket commit" },
						step,
						error,
						null,
					),
				follow: (step) => followTicketCommit(root, step),
				mapSources: rewriteMapSources,
			});
			return { ...done, commit: made.short, rewritten: made.rewritten };
		},
		again,
	};
}

/**
 * The catch-up of the checkout at `root` to a ticket commit `step`: the index of the folder's paths takes the commit's
 * entries, since the working tree holds those files already (`indexFollows`); then, when the commit changed the board,
 * which the working tree holds as HEAD did, git brings it as after any move (`followCommit`), and the paths whose index
 * now holds the commit's entries stay as they are.
 */
function followTicketCommit(root: string, step: CommitStep): void {
	indexFollows(
		root,
		step.commit,
		step.paths.filter((path) => path !== BOARD),
	);
	if (step.paths.includes(BOARD)) {
		followCommit(root, step.head, step.commit);
	}
}

/**
 * The reader of a file of `docs/` at HEAD of the checkout at `root`, by which T-22's rule checks a ticket's `milestone:`
 * where `limen ticket commit` and `limen ticket start` take it (src/spec/ticket-rules.ts, R-066 Decision (7) (g)).
 */
function docsAtHead(root: string): (path: string) => string | undefined {
	return (path) => fileAtHead(root, path);
}

/**
 * What a ticket commit did: the ticket's number and folder, the warnings of its check, its commit, if it made one, and
 * the line of each source of the picture map its commit rewrote (R-167).
 */
export type Committed = {
	readonly code: string;
	readonly folder: string;
	readonly warnings: readonly string[];
	readonly commit: string | undefined;
	readonly rewritten: readonly string[];
};

/** The plan of a commit of the ticket `code` in the checkout at `root`, after the ticket check, or its refusal. */
async function planCommit(root: string, code: string, again: string): Promise<CommitPlan> {
	const found = ticketFolders(root, code);
	const open = found.filter(({ lane }) => OPEN.includes(lane));
	const [folder, ...others] = open;
	if (folder === undefined) {
		throw missingRefusal(root, code, found);
	}
	const path = `${folder.path}/ticket.md`;
	const failed = (lines: readonly string[]) => checkRefusal(folder.code, lines, again);
	if (others.length > 0) {
		const used = others.map((other) => other.path).join(", ");
		throw failed([
			`error ${path}:1: ${folder.code} is also used by ${used}; fix: keep one folder of the number, or give the other the free number ${nextFreeCode([root])} in its folder name and its title line`,
		]);
	}
	const text = await readFile(join(root, path), "utf8").catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	});
	if (text === undefined) {
		throw failed([
			`error ${path}:1: the ticket's folder holds no ticket.md; fix: write its ticket.md, or delete the folder`,
		]);
	}
	const head = headCommit(root);
	const atHead = headFolders(root, head, folder.code);
	const findings = checkTicketText(path, text, "changed", docsAtHead(root), heldAtHead(root, head, atHead));
	if (findings.errors.length + findings.acceptance.length > 0) {
		throw failed([...findings.errors, ...findings.acceptance]);
	}
	const board = boardRefusal(root, again);
	if (board !== undefined) {
		throw board;
	}
	const moved = atHead.find(({ lane }) => lane !== folder.lane);
	if (moved !== undefined) {
		throw movedRefusal(folder, moved);
	}
	if (atHead.length === 0 && folder.lane === "active") {
		throw handMadeRefusal(folder);
	}
	const folders = [...new Set([folder.path, ...atHead.map(({ path }) => path)])];
	return {
		root,
		code: folder.code,
		subject: `Ticket ${folder.code}: ${ticketTitle(text, folder.slug)}`,
		folder: folder.path,
		folders,
		warnings: findings.warnings,
		head,
		changes: folderChanges(root, folders),
	};
}

/**
 * TICKET_CHECK_FAILED of the ticket `code`, whose commit would take a text the one check of a ticket refuses with
 * `lines`, so nothing is committed; `next` is `again`, once they are fixed.
 */
function checkRefusal(code: string, lines: readonly string[], again: string): Refusal {
	return refused(
		"TICKET_CHECK_FAILED",
		[`ticket ${code} fails the ticket check, so nothing is committed:`, ...lines, "fix the lines listed above"].join(
			"\n",
		),
		again,
	);
}

/**
 * TICKET_MOVED: the open folder `folder` of a ticket that HEAD holds in another lane, at `atHead`, so it moved by hand
 * (R-065 Decisions (9) 4). A ticket changes its lane only in a Limen command's commit, which writes the date of the
 * move, and `limen ticket start` is the one move to `active/` (Change 2), so a ticket commit keeps it out; `next` is
 * that start for a move from `planned/` to `active/`, which takes the folder where it is (`activeStart`, Decisions (10)
 * 1), and none for any other, whose fix is the move back alone.
 */
function movedRefusal(folder: TicketFolder, atHead: Pick<TicketFolder, "lane" | "path">): Refusal {
	const start = atHead.lane === "planned" && folder.lane === "active";
	const fix = start
		? `limen ticket start ${folder.code} commits the move with its started date, from where the folder is now`
		: `move it back to ${atHead.path}; a ticket changes its lane only in a commit of limen ticket start, limen ticket drop or its close`;
	return refused(
		"TICKET_MOVED",
		`ticket ${folder.code} is in ${folder.path}, but HEAD holds it in ${atHead.path}, and a ticket commit keeps a ticket in its lane; ${fix}`,
		start ? `limen ticket start ${folder.code}` : null,
	);
}

/**
 * TICKET_MOVED: the folder `folder` made by hand in `active/`, which HEAD holds in no lane (R-065 OP 6, R-145 Decision
 * (5)). Its commit would leave an active ticket with no `started` date, which only `limen ticket start`, the one way to
 * `active/`, writes; so the way is through `planned/`: the move of the folder there, the ticket commit `next` names,
 * then the start, which the message names.
 */
function handMadeRefusal(folder: TicketFolder): Refusal {
	const planned = `spec/features/planned/${basename(folder.path)}`;
	const commit = limenCommand("ticket commit", { positionals: [folder.code] });
	const start = limenCommand("ticket start", { positionals: [folder.code] });
	return refused(
		"TICKET_MOVED",
		`ticket ${folder.code} is in ${folder.path}, which HEAD holds in no lane, and a ticket reaches active/ only by ${start}, which writes its started date; move the folder to ${planned}, then run ${commit}, then ${start}`,
		commit,
	);
}

/**
 * The text of the ticket that the commit `head` holds in its folders `atHead` of the ticket's number, the first that
 * holds a `ticket.md`: the text whose estimate a commit of the checkout's text keeps (`keptEstimate`, R-145 Change 4);
 * none when HEAD holds no ticket of the number, whose first commit takes any estimate with its basis in its
 * `## Estimate` (`ticket.estimate-basis`, R-219 Change 6).
 */
function heldAtHead(root: string, head: string, atHead: readonly Pick<TicketFolder, "path">[]): HeldTicket | undefined {
	for (const { path } of atHead) {
		const text = fileAtCommit(root, head, `${path}/ticket.md`);
		if (text !== undefined) {
			return { text, at: "HEAD" };
		}
	}
	return undefined;
}

/**
 * `limen ticket commit`: commits the open ticket `code`'s folder (`ticketCommitOperation`) and says which, with its
 * commit and the warnings of its check; its success names it in `ids.ticket`, or says that there is nothing to commit.
 */
export async function commitTicket(code: string, cwd: string, out: CommandText, again: string): Promise<Success> {
	const committed = await runOperation(
		boardCommand("ticket commit", ticketCommitOperation({ root: () => limenRoot(cwd), code, again })),
	);
	for (const warning of committed.warnings) {
		out.line(warning);
	}
	if (committed.commit === undefined) {
		out.line(`nothing to commit: ${committed.folder} is as HEAD holds it`);
		return { next: null };
	}
	out.line(`committed ${committed.folder} in ${committed.commit}`);
	for (const line of committed.rewritten) {
		out.line(line);
	}
	return { next: null, ids: { ticket: committed.code.toUpperCase() } };
}

/**
 * A renumber as its validate decided it (T-38 (1)): `move`, the planned ticket's folder to `to` in one commit from
 * `head` (null in a workspace with no Git); `already`, a ticket renumbered by an earlier run (Decision (7)); `same`, a
 * number asked for the number it has. `folder` is where the ticket is, or moves from.
 */
export type RenumberPlan = {
	readonly kind: "move" | "already" | "same";
	readonly root: string;
	readonly from: string;
	readonly to: string;
	readonly folder: string;
	readonly target: string;
	readonly subject: string;
	readonly head: string | null;
};

/**
 * What a renumber did: its plan, its commit, if it made one, the old folder when it still exists, since it holds files
 * git does not track, which the checkout's catch-up leaves where they are, as after a start (R-037, Decision 19), and
 * the line of each source of the picture map its commit rewrote, which are never the renumbered ticket's (R-167).
 */
export type Renumbered = {
	readonly plan: RenumberPlan;
	readonly commit?: string;
	readonly stayed: readonly string[];
	readonly rewritten: readonly string[];
};

/**
 * The operation of `limen ticket renumber FNNN FMMM` (A-045, R-166): the one planned ticket of `FNNN` moves to
 * `planned/FMMM-<slug>/`, its title line and its Acceptance's Check of its folder rewritten, with the board, in one
 * commit `Renumber FNNN to FMMM: <title>` with the trailer `Limen-Command: ticket renumber FNNN FMMM`, under the lock of
 * the ticket lanes and, for the commit, the project's ticket-number lock, so `ticket new` never takes the same number
 * (Decision (6)). Its refusals come before any write (Decision (5)): an active ticket (TICKET_STARTED), a closed one
 * (TICKET_CLOSED), none (NO_TICKET), two planned folders of the number (TICKET_CHECK_FAILED), a number taken
 * (NUMBER_TAKEN), and a start's refusals of the board, the folder and the place it moves to.
 */
export function renumberOperation(request: TicketRequest, wanted: string): Operation<RenumberPlan, Renumbered> {
	return {
		validate: async (view) => {
			const root = request.root();
			return view.hold(`the ticket ${request.code} in ${root}`, () => planRenumber(root, request, wanted));
		},
		lock: (planned) => ({ file: join(planned.root, ".limen", "ticket-lanes") }),
		apply: async (planned) => {
			const { root, folder, target, head, from, to } = planned;
			if (planned.kind !== "move") {
				return { plan: planned, stayed: [], rewritten: [] };
			}
			const ticket = (text: string) => renumberedText(text, from, to);
			if (head === null) {
				const text = ticket(await readFile(join(root, folder, "ticket.md"), "utf8"));
				await atomicRename(join(root, folder), join(root, target));
				await atomicWrite(join(root, target, "ticket.md"), text);
				await writeBoardInPlace(root);
				return { plan: planned, stayed: [], rewritten: [] };
			}
			const number = join(realpathSync(root), ".limen", "ticket-number");
			const made = await withLock({ file: number }, async () => {
				if (takenNumbers([root]).has(Number(to.slice(1)))) {
					throw stateChanged(`the number ${to} in ${root}`, request.again);
				}
				const words = { commit: `the renumber commit of ${from}`, whole: "the renumber" };
				return commitOnHead({
					root,
					head,
					entries: async (index) => folderMoveEntries(root, index, folder, target, ticket),
					message: `${planned.subject}\n\n${commandTrailer("ticket renumber", `${from} ${to}`)}\n`,
					what: words.commit,
					whole: words.whole,
					again: request.again,
					by: "ticket renumber",
					behind: (step, error) => commitBehind(root, words, step, error, null),
					mapSources: rewriteMapSources,
				});
			});
			const stayed = existsSync(join(root, folder)) ? [folder] : [];
			return { plan: planned, commit: made.short, stayed, rewritten: made.rewritten };
		},
		again: request.again,
	};
}

/** The plan of a renumber of the ticket `request.code` to `wanted` in the checkout at `root`, or its refusal. */
async function planRenumber(root: string, request: TicketRequest, wanted: string): Promise<RenumberPlan> {
	const to = wanted.toUpperCase();
	// A folder with no ticket.md is no ticket: the one a renumber left for an ignored file (review round 1, finding 1).
	const folders = ticketFolders(root, request.code);
	const found = folders.filter(({ path }) => existsSync(join(root, path, "ticket.md")));
	const from = found[0]?.code ?? request.code.toUpperCase();
	const plan = { root, from, to, folder: "", target: "", subject: "", head: null };
	if (Number(from.slice(1)) === Number(to.slice(1))) {
		if (found[0] === undefined) {
			throw missingRefusal(root, from, found);
		}
		return { ...plan, kind: "same", folder: found[0].path };
	}
	const planned = found.filter(({ lane }) => lane === "planned");
	const [only, second] = planned;
	if (only === undefined) {
		const active = found.find(({ lane }) => lane === "active");
		if (active !== undefined) {
			throw refused(
				"TICKET_STARTED",
				`ticket ${active.code} is in ${active.path}, and a job finds its ticket by its folder's name; only a planned ticket takes a new number`,
			);
		}
		const renumbered = found.length === 0 ? renumberedFolder(root, from, to) : undefined;
		const bare = folders.find(({ lane }) => lane === "planned");
		if (renumbered === undefined && bare !== undefined) {
			await openTicket(root, bare, request.again);
		}
		if (renumbered === undefined) {
			throw missingRefusal(root, from, found);
		}
		return { ...plan, kind: "already", folder: renumbered };
	}
	if (second !== undefined) {
		const paths = planned.map(({ path }) => path).join(", ");
		throw refused(
			"TICKET_CHECK_FAILED",
			`${from} names two planned tickets, ${paths}, so it names no one ticket to renumber`,
		);
	}
	const ticket = await openTicket(root, only, request.again);
	const holder = takenNumbers([root]).get(Number(to.slice(1)));
	if (holder !== undefined) {
		const next = limenCommand("ticket renumber", { positionals: [from, nextFreeCode([root])] });
		throw refused("NUMBER_TAKEN", `${to} is taken by ${holder}; a renumber takes a number nothing names`, next);
	}
	const slug = TICKET_FOLDER_NAME.exec(basename(only.path))?.[2] ?? "";
	const target = `spec/features/planned/${to}-${slug}`;
	const head = moveHead(root, only, target, request.again, "renumber");
	const subject = `Renumber ${from} to ${to}: ${ticket.title}`;
	return { ...plan, kind: "move", folder: only.path, target, subject, head };
}

/**
 * The folder of `to` that an earlier renumber of `from` made, when HEAD's history holds that renumber's commit, by its
 * trailer (Decision (7)); undefined in a workspace with no Git, and when no such commit or folder is there.
 */
function renumberedFolder(root: string, from: string, to: string): string | undefined {
	if (!isGitRepository(root)) {
		return undefined;
	}
	const trailer = commandTrailer("ticket renumber", `${from} ${to}`);
	const commit = gitText(root, ["log", "-1", "--format=%H", "--fixed-strings", `--grep=${trailer}`, "HEAD"]).trim();
	return commit === "" ? undefined : ticketFolders(root, to)[0]?.path;
}

/**
 * The ticket text `text` numbered `to` in place of `from`: its title line `# FNNN · <title>`, and in its `## Acceptance`
 * each Check of its own folder, `spec/features/*\/FNNN-*`, as a survey ticket's (R-157); other mentions stay.
 */
function renumberedText(text: string, from: string, to: string): string {
	const lines = text.split("\n");
	const title = lines.findIndex((line) => line.startsWith(`# ${from} · `));
	if (title >= 0) {
		lines[title] = `# ${to} · ${lines[title]?.slice(`# ${from} · `.length)}`;
	}
	const acceptance = sectionNamed(lines, "Acceptance");
	for (let index = acceptance?.start ?? 0; acceptance !== undefined && index < acceptance.end; index += 1) {
		lines[index] = (lines[index] ?? "").replaceAll(`/${from}-`, `/${to}-`);
	}
	return lines.join("\n");
}

/**
 * `limen ticket renumber`: gives the planned ticket `code` the free number `to` (`renumberOperation`) and says where it
 * is now, with its commit; its success names it by its new number in `ids.ticket`, or says that there was nothing to do.
 */
export async function renumberTicket(
	code: string,
	to: string,
	cwd: string,
	out: CommandText,
	again: string,
): Promise<Success> {
	const { plan, commit, stayed, rewritten } = await runOperation(
		boardCommand("ticket renumber", renumberOperation({ root: () => limenRoot(cwd), code, again }, to)),
	);
	if (plan.kind === "same") {
		out.line(`${plan.from} has that number already: ${plan.folder}`);
		return { next: null };
	}
	if (plan.kind === "already") {
		out.line(`${plan.from} is ${plan.to} already: ${plan.folder}`);
		return { next: null };
	}
	out.line(`${plan.from} is now ${plan.to}: ${plan.target}${commit ? ` in ${commit}` : ""}; the board regenerated`);
	for (const line of [...stayed.map(stayedLine), ...rewritten]) {
		out.line(line);
	}
	return { next: null, ids: { ticket: plan.to } };
}
