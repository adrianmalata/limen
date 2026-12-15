// The ticket record (A-048, R-061): the core reader of the ticket folders in exactly the lanes Limen writes,
// `planned/` and `active/`, and `done/` and `dropped/` by `<YYYY-MM>/` month (R-061 Decision 3), each `FNNN-slug`
// folder's `ticket.md` read through the narrow front matter of src/spec/front-matter.ts. A planned or active ticket
// needs one; a done or dropped one is history and may have none (R-140 Change 4, R-061 Decision 4). A fault in a ticket
// is a diagnostic at its file and line with a fix, never a throw; a read that fails for another reason than a missing
// file throws (T-01). It keeps a ticket's estimate as written when it has the one form `ESTIMATE` (D-204 (1), R-145),
// which `limen ticket new --estimate` takes too. It checks only the syntax of `touches:`, which is optional; the Picture
// module checks its places against the map while it is on (src/spec/map-check.ts), warns there of an active ticket that
// names none (R-080 Decision 5), and reads the same records for its model. It also
// names the open tickets whose `## Acceptance` is missing or untyped, for the report of `limen migrate` (R-063). The
// board's generator reads the same records from the ticket files of a commit's tree (`ticketRecords`,
// src/spec/board.ts, T-23).
import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { hasCode, missingPath } from "../system-error.ts";
import { type AcceptanceProblem, ticketAcceptance } from "./acceptance.ts";
import { type FrontMatter, parseFrontMatter } from "./front-matter.ts";
import { TICKET_FOLDER_NAME, TICKET_FORM } from "./ticket-number.ts";

/** A problem a reader of tickets, the board or the map reports at its file and line; Picture reports its own in it. */
export interface Diagnostic {
	level: "error" | "warn" | "info";
	code: string;
	message: string;
	source: string | null;
	id: string | null;
	line: number | null;
}

/** The syntax of an id of the map, a place a ticket's `touches:` names among them. */
export const ID_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*$/;

/**
 * A ticket's estimate (D-204 (1), D-263 (3)): the expected work time of the ticket, the time of its job runs, reviews
 * and checks that the job records give (`workTimeOf`, src/job/statistics.ts), never the elapsed time from its start to
 * its land; a whole number above 0 directly followed by `m` for minutes, `h` for hours or `d` for days of 24 hours
 * (R-219 Decision 2).
 */
export const ESTIMATE = /^[1-9]\d*[mhd]$/;
/** The form of `ESTIMATE` as a refusal names it. */
export const ESTIMATE_FORM = "<n>m, <n>h or <n>d, such as 45m, 6h or 2d";
/**
 * The section of a ticket that holds its estimate's basis (D-263 (4), R-219 Decision 3), which `limen ticket new
 * --estimate` writes with a placeholder and `ticket.estimate-basis` requires where the estimate is first committed.
 */
export const ESTIMATE_SECTION = "Estimate";
/** What an estimate's basis holds, as the section's placeholder and the fix of `ticket.estimate-basis` name it. */
export const ESTIMATE_BASIS =
	"the parts that change, and the closed tickets it compares with (FNNN) and their work time";

/** The lanes of the ticket folders, in the order the reader reads them. */
export const LANES = ["planned", "active", "done", "dropped"] as const;
export type Lane = (typeof LANES)[number];

export interface TicketRecord {
	id: string;
	code: string;
	slug: string;
	title: string;
	lane: Lane;
	path: string;
	/** The text after the front matter, the whole text when it has none; Picture reads its `## Outcome` from it. */
	body: string;
	touches: string[];
	touchLines: Record<string, number>;
	/** The line of its `touches:` key; null when it has none. Picture warns there for an active ticket with no place. */
	touchesLine: number | null;
	opened: string | null;
	/** Its expected work time as written, `<n>m`, `<n>h` or `<n>d` (`ESTIMATE`); null for none or another value. */
	estimate: string | null;
	landed: string | null;
	/** The day a drop moved it to `dropped/`, its `dropped` date; null when it has none. */
	dropped: string | null;
	/** The section of the plan in `docs/` it belongs to, `docs/<path>.md#<anchor>`, as written (T-23); null for none. */
	milestone: string | null;
	wrong: { problem: string; on: string } | null;
	/**
	 * The errors of the front matter's lines the narrow grammar refuses, each one also among the reader's diagnostics:
	 * a close rewrites no ticket that has one (R-061 Decision 14).
	 */
	unparsed: readonly Diagnostic[];
}

/** A ticket folder of a lane: its lane, its path from the project's root, its number and its slug. */
export type TicketFolder = { readonly lane: Lane; readonly path: string; readonly code: string; readonly slug: string };

/** The month folder of a done or dropped ticket. */
const MONTH = /^\d{4}-\d{2}$/;
/** The title in a ticket's first `# FNNN · title` heading; a `·`, `:`, `—` or `-` after the number is no part of it. */
const TITLE = new RegExp(`^#\\s+${TICKET_FORM}\\s*(?:[·:—-]\\s*)?(.+)\\s*$`, "m");

/**
 * Each ticket folder in the lanes of the project at `root`, the lanes in their order and the folders of each by name:
 * `spec/features/<lane>/FNNN-slug` for `planned` and `active`, `spec/features/<lane>/<YYYY-MM>/FNNN-slug` for `done`
 * and `dropped`. Any other folder is no ticket to the reader; src/spec/series.ts still counts its number.
 */
export function laneFolders(root: string): TicketFolder[] {
	const found: TicketFolder[] = [];
	for (const lane of LANES) {
		const base = `spec/features/${lane}`;
		const months = lane === "done" || lane === "dropped";
		const parents = months ? folderNames(root, base).filter((name) => MONTH.test(name)) : [""];
		for (const parent of parents.map((month) => (month ? `${base}/${month}` : base))) {
			for (const name of folderNames(root, parent)) {
				const [, code, slug] = TICKET_FOLDER_NAME.exec(name) ?? [];
				if (code !== undefined && slug !== undefined) {
					found.push({ lane, path: `${parent}/${name}`, code, slug });
				}
			}
		}
	}
	return found;
}

/**
 * The lane whose ticket file `path`, from the project's root, is: `spec/features/<lane>/FNNN-slug/ticket.md` for
 * `planned` and `active`, `spec/features/<lane>/<YYYY-MM>/FNNN-slug/ticket.md` for `done` and `dropped`, the folders
 * `laneFolders` reads; undefined for any other path. The tickets step of `limen migrate` changes these files alone,
 * and the coverage rule covers its commit by them (R-140 Change 3).
 */
export function ticketFileLane(path: string): Lane | undefined {
	const [spec, features, name, ...rest] = path.split("/");
	const lane = LANES.find((one) => one === name);
	if (spec !== "spec" || features !== "features" || lane === undefined) {
		return undefined;
	}
	const months = lane === "done" || lane === "dropped";
	const [month = "", folder = "", file, ...more] = months ? rest : ["", ...rest];
	const placed = !months || MONTH.test(month);
	return placed && file === "ticket.md" && more.length === 0 && TICKET_FOLDER_NAME.test(folder) ? lane : undefined;
}

/** The names of the folders in the folder `path` of the project at `root`, sorted; none when it is missing. */
function folderNames(root: string, path: string): string[] {
	try {
		return readdirSync(join(root, path), { withFileTypes: true })
			.filter((entry) => entry.isDirectory())
			.map((entry) => entry.name)
			.sort();
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}

/** Read ticket files in the four feature lanes, without deriving dates or state from the clock. */
export async function readTickets(root: string): Promise<{ tickets: TicketRecord[]; diagnostics: Diagnostic[] }> {
	const files: { folder: TicketFolder; text: string }[] = [];
	for (const folder of laneFolders(root)) {
		const text = await readFile(join(root, folder.path, "ticket.md"), "utf8").catch((error: unknown) => {
			if (hasCode(error, "ENOENT")) {
				return null;
			}
			throw error;
		});
		if (text !== null) {
			files.push({ folder, text });
		}
	}
	return recordsOf(files);
}

/**
 * The records of the ticket files `files`, each a path from the project's root and its text, as `readTickets` reads
 * them from a checkout: the board's reading of a commit's tree (src/spec/board.ts, T-23). A path that is no ticket
 * file of the lanes (`ticketFileLane`) is none; the others go in the order `laneFolders` reads them.
 */
export function ticketRecords(files: ReadonlyArray<{ readonly path: string; readonly text: string }>): {
	tickets: TicketRecord[];
	diagnostics: Diagnostic[];
} {
	const read = files.flatMap(({ path, text }) => {
		const folder = ticketFolderOf(path);
		return folder === undefined ? [] : [{ folder, text }];
	});
	const lane = (folder: TicketFolder) => LANES.indexOf(folder.lane);
	read.sort((a, b) => lane(a.folder) - lane(b.folder) || (a.folder.path < b.folder.path ? -1 : 1));
	return recordsOf(read);
}

/**
 * The ticket folder of the ticket file `path`, from the root, when it is one of the lanes (`ticketFileLane`); the tickets
 * step of `limen migrate` reads a ticket's number by it (R-075).
 */
export function ticketFolderOf(path: string): TicketFolder | undefined {
	const lane = ticketFileLane(path);
	const folder = path.slice(0, path.lastIndexOf("/"));
	const [, code, slug] = TICKET_FOLDER_NAME.exec(folder.split("/").at(-1) ?? "") ?? [];
	return lane === undefined || code === undefined || slug === undefined
		? undefined
		: { lane, path: folder, code, slug };
}

/** The records of the ticket texts `files`, in their order; a second folder with a number already read stays out. */
function recordsOf(files: ReadonlyArray<{ readonly folder: TicketFolder; readonly text: string }>): {
	tickets: TicketRecord[];
	diagnostics: Diagnostic[];
} {
	const tickets: TicketRecord[] = [];
	const diagnostics: Diagnostic[] = [];
	for (const { folder, text } of files) {
		const path = `${folder.path}/ticket.md`;
		const ticket = parseTicket(text, path, folder, diagnostics);
		// One feature number is one work item; a second folder with the same number stays out and warns.
		const first = tickets.find((other) => other.id === ticket.id);
		if (first) {
			diagnostics.push({
				level: "warn",
				code: "ticket.duplicate-id",
				message: `${ticket.code} is also used by ${first.path}, so this ticket is left out; fix: give this folder and its heading an unused F number (limen ticket new picks one)`,
				source: path,
				id: ticket.id,
				line: 1,
			});
			continue;
		}
		tickets.push(ticket);
	}
	return { tickets, diagnostics };
}

/**
 * Each open ticket of the project at `root`, in `planned/` and `active/` in the lanes' order, whose `## Acceptance`
 * the grammar refuses (src/spec/acceptance.ts), with its first refused line: a spawn of it refuses until it is typed
 * by hand, so `limen migrate` names it (R-063 Decision 11). Done and dropped tickets are history and are not read.
 */
export async function untypedTickets(
	root: string,
): Promise<{ readonly path: string; readonly problem: AcceptanceProblem }[]> {
	const found: { path: string; problem: AcceptanceProblem }[] = [];
	for (const folder of laneFolders(root).filter((each) => each.lane === "planned" || each.lane === "active")) {
		const path = `${folder.path}/ticket.md`;
		const text = await readFile(join(root, path), "utf8").catch((error: unknown) => {
			if (hasCode(error, "ENOENT")) {
				return null;
			}
			throw error;
		});
		const read = text === null ? undefined : ticketAcceptance(text);
		const [problem] = read === undefined || read.valid ? [] : read.problems;
		if (problem !== undefined) {
			found.push({ path, problem });
		}
	}
	return found;
}

/**
 * The faults of the one ticket `text` whose file is `path`, from the project's root, as `readTickets` reports them for
 * it: the reading of a single ticket that the ticket check of `limen ticket commit`, of a spawn and of `limen land`
 * shares (src/spec/ticket-check.ts, R-065 Decision 7 (b)). A path that is no ticket file of the lanes
 * (`ticketFileLane`) has none, since the reader would not read it.
 */
export function ticketTextDiagnostics(path: string, text: string): Diagnostic[] {
	const folder = ticketFolderOf(path);
	if (folder === undefined) {
		return [];
	}
	const diagnostics: Diagnostic[] = [];
	parseTicket(text, path, folder, diagnostics);
	return diagnostics;
}

/**
 * The title of the ticket `text` in a folder of the slug `slug`: the words after the number of its first `# FNNN ·
 * title` heading below its front matter, or the slug's words when it has none.
 */
export function ticketTitle(text: string, slug: string): string {
	return TITLE.exec(parseFrontMatter(text).body)?.[1]?.trim() ?? slug.replaceAll("-", " ");
}

/** Reports a fault of one ticket: its level, code, problem, fix and line. */
type Report = (level: Diagnostic["level"], code: string, problem: string, fix: string, line: number) => void;

/** The record of the ticket `text` at `path` in `folder`, each fault in `diagnostics`. */
function parseTicket(text: string, path: string, folder: TicketFolder, diagnostics: Diagnostic[]): TicketRecord {
	const { lane, code, slug } = folder;
	const id = code.toLowerCase();
	const report: Report = (level, kind, problem, fix, line) => {
		diagnostics.push({ level, code: kind, message: `${problem}; fix: ${fix}`, source: path, id, line });
	};
	const front = parseFrontMatter(text);
	const unparsed = front.errors.map((error): Diagnostic => {
		const message = `${error.problem}; fix: ${error.fix}`;
		return { level: "error", code: "ticket.bad-field", message, source: path, id, line: error.line };
	});
	diagnostics.push(...unparsed);
	const title = ticketTitle(text, slug);
	const ticket: TicketRecord = {
		id,
		code,
		slug,
		title,
		lane,
		path,
		body: front.body,
		touches: [],
		touchLines: {},
		touchesLine: null,
		opened: null,
		estimate: null,
		landed: null,
		dropped: null,
		milestone: null,
		wrong: null,
		unparsed,
	};
	if (!front.present) {
		if (lane === "active" || lane === "planned") {
			const fix = 'add a fenced block with "opened: YYYY-MM-DD" before the heading';
			report("error", "ticket.no-front-matter", `${lane} ticket has no front matter`, fix, 1);
		}
		return ticket;
	}
	if (!front.closed) {
		return ticket;
	}
	readDates(ticket, front, report);
	readEstimate(ticket, front, report);
	readTouches(ticket, front, report);
	readMilestone(ticket, front, report);
	readWrong(ticket, front, report);
	return ticket;
}

/** The date `key` of `front` when it is a real `YYYY-MM-DD` day; an error and null when it is another value. */
function dateOf(front: FrontMatter, key: "opened" | "started" | "landed" | "dropped" | "wrong-on", report: Report) {
	const value = front.fields.get(key);
	if (value === undefined) {
		return null;
	}
	if (typeof value !== "string" || !validDate(value)) {
		const line = front.keyLines.get(key) ?? 1;
		report(
			"error",
			"ticket.bad-field",
			`${key} must be a real YYYY-MM-DD date`,
			`set "${key}" to a real YYYY-MM-DD date`,
			line,
		);
		return null;
	}
	return value;
}

/**
 * Sets the ticket's `opened` and `landed` dates and checks its `started` and `dropped` ones (R-065 Change 10): a
 * `landed` date outside `done/` and a `dropped` one outside `dropped/` are errors, since a close and a drop write each
 * as they move the folder there.
 */
function readDates(ticket: TicketRecord, front: FrontMatter, report: Report): void {
	ticket.opened = dateOf(front, "opened", report);
	ticket.landed = dateOf(front, "landed", report);
	dateOf(front, "started", report);
	const dropped = dateOf(front, "dropped", report);
	ticket.dropped = dropped;
	if (ticket.landed && ticket.lane !== "done") {
		const fix = 'remove "landed" until the ticket moves to done/';
		report("error", "ticket.bad-field", "landed is only for done tickets", fix, front.keyLines.get("landed") ?? 1);
	}
	if (dropped && ticket.lane !== "dropped") {
		const fix = 'remove "dropped"; limen ticket drop writes it as it moves the folder to dropped/';
		report("error", "ticket.bad-field", "dropped is only for dropped tickets", fix, front.keyLines.get("dropped") ?? 1);
	}
}

/** Sets the ticket's estimate as written when it has the form `ESTIMATE`; any other value is an error at its line. */
function readEstimate(ticket: TicketRecord, front: FrontMatter, report: Report): void {
	const value = front.fields.get("estimate");
	if (value === undefined) {
		return;
	}
	if (typeof value !== "string" || !ESTIMATE.test(value)) {
		const problem = "estimate must be a whole number above 0 of minutes, of hours or of days";
		const fix = `write the expected work time of the ticket's job runs, reviews and checks as ${ESTIMATE_FORM}`;
		report("error", "ticket.bad-field", problem, fix, front.keyLines.get("estimate") ?? 1);
		return;
	}
	ticket.estimate = value;
}

/** Sets the place ids the ticket touches: a block list of map ids, each once (A-048: the syntax only). */
function readTouches(ticket: TicketRecord, front: FrontMatter, report: Report): void {
	const touches = front.fields.get("touches");
	if (touches === undefined) {
		return;
	}
	const fix = 'put each place id on its own indented "- id" line';
	ticket.touchesLine = front.keyLines.get("touches") ?? null;
	const first = ticket.touchesLine ?? 1;
	if (typeof touches === "string") {
		report("error", "ticket.bad-field", "touches must be a block list of place ids", fix, first);
		return;
	}
	const lines = front.itemLines.get("touches") ?? [];
	for (const [index, place] of touches.entries()) {
		const line = lines[index] ?? first;
		if (!ID_PATTERN.test(place)) {
			const replace = "replace this entry with one place id, with no spaces around it";
			report("error", "ticket.bad-field", "touches entries must be place ids", replace, line);
		} else if (Object.hasOwn(ticket.touchLines, place)) {
			report("error", "ticket.bad-field", `duplicate place id "${place}"`, "remove this repeated list item", line);
		} else {
			ticket.touches.push(place);
			ticket.touchLines[place] = line;
		}
	}
}

/**
 * Sets the ticket's milestone, one line as written; a block list is an error. Only T-22's rule of a ticket a command
 * commits checks its file and its anchor in `docs/` (src/spec/ticket-rules.ts), so the board's generator, which reads
 * every ticket, never fails on a heading renamed since (T-23).
 */
function readMilestone(ticket: TicketRecord, front: FrontMatter, report: Report): void {
	const value = front.fields.get("milestone");
	if (value === undefined) {
		return;
	}
	if (typeof value !== "string" || value.trim() === "") {
		const fix = 'write "milestone: docs/<path>.md#<anchor>" on one line';
		report(
			"error",
			"ticket.bad-field",
			"milestone must be one docs/<path>.md#<anchor> value",
			fix,
			front.keyLines.get("milestone") ?? 1,
		);
		return;
	}
	ticket.milestone = value;
}

/**
 * Sets the ticket's `wrong`, a known problem, from its pair of fields, a one-line text and the date it was written,
 * when both are there and valid. The owner's open question is no field: it is an open request record (T-21 (2), R-075).
 */
function readWrong(ticket: TicketRecord, front: FrontMatter, report: Report): void {
	const key = "wrong";
	const dateKey = "wrong-on";
	const value = front.fields.get(key);
	const on = dateOf(front, dateKey, report);
	if (value === undefined) {
		if (front.fields.has(dateKey)) {
			const fix = `add "${key}" as one nonempty line`;
			report("error", "ticket.bad-field", `${dateKey} needs ${key}`, fix, front.keyLines.get(dateKey) ?? 1);
		}
		return;
	}
	const line = front.keyLines.get(key) ?? 1;
	if (typeof value !== "string" || !value.trim() || value !== value.trim()) {
		report(
			"error",
			"ticket.bad-field",
			`${key} must be one nonempty line`,
			`write "${key}" as one nonempty line`,
			line,
		);
		return;
	}
	if (!on) {
		if (!front.fields.has(dateKey)) {
			const fix = `add "${dateKey}: YYYY-MM-DD" with a real date`;
			report("error", "ticket.bad-field", `${key} needs ${dateKey}`, fix, line);
		}
		return;
	}
	ticket.wrong = { problem: value, on };
}

function validDate(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
		return false;
	}
	const timestamp = Date.parse(`${value}T00:00:00Z`);
	return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}
