// Ticket numbers. A project has taken a number when a ticket folder in any lane, a row of its archive register, a local
// `limen/*` branch or a job label names it, in the one form of a ticket number (src/spec/ticket-number.ts). A missing
// register, lane or project is an absence the reads name (`missingPath`, T-01); any other failure to read one throws.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { jobFoldersSync, readRecordSync } from "../job/record.ts";
import type { Guarded } from "../lock.ts";
import { missingPath } from "../system-error.ts";
import { TICKET_FOLDER_NAME, ticketCode, ticketNumbersIn } from "./ticket-number.ts";

/** One row of the register of tickets a project moved out of its lanes. */
export type ArchiveRow = {
	/** Line in the register, from 1. */
	readonly line: number;
	readonly path: string;
	/** The ticket the row archives; empty when its path names no `FNNN-slug` folder, as in the high-water row. */
	readonly code: string;
	readonly number: number;
	readonly title: string;
	/** The lane the ticket left, such as done; the folder above its month folder, or above the ticket folder. */
	readonly lane: string;
	readonly month: string;
};

/** The project's tracked archive register: a header line, then one tab-separated row per archived ticket. */
export const ARCHIVE = "spec/features/archive.tsv";
const COLUMNS = ["path", "number", "title", "close_month", "archive_date", "last_commit", "manifest_digest"];

/**
 * The project's ticket-number lock (A-055): `limen ticket new` reads the number its validate held again under it and
 * writes the ticket's folder before it releases it (src/spec/ticket-folders.ts), so two runs at once never take one
 * number.
 */
export function ticketNumberLock(project: string): Guarded {
	return { file: join(real(project), ".limen", "ticket-number") };
}

/** Codes a ticket outside the project's own lanes holds: its archive rows. */
export function takenElsewhere(root: string): ReadonlyMap<string, string> {
	const taken = new Map<string, string>();
	for (const row of archiveRows(real(root))) {
		if (row.code && !taken.has(row.code)) {
			taken.set(row.code, `${ARCHIVE}:${row.line}`);
		}
	}
	return taken;
}

/** The rows of the project's archive register; none when it has no register. */
export function archiveRows(root: string): ArchiveRow[] {
	let text: string;
	try {
		text = readFileSync(join(root, ARCHIVE), "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
	return archiveRowsOf(text);
}

/** The rows of the archive register's text `text`, as a commit's tree holds it for the board (src/spec/board.ts). */
export function archiveRowsOf(text: string): ArchiveRow[] {
	const lines = text.split(/\r?\n/);
	const head = lines[0]?.split("\t").map((name) => name.trim()) ?? [];
	const names = head.includes("number") ? head : COLUMNS;
	const rows: ArchiveRow[] = [];
	for (const [index, line] of lines.entries()) {
		if (!line.trim() || (index === 0 && names === head)) {
			continue;
		}
		const cells = line.split("\t");
		const cell = (name: string) => cells[names.indexOf(name)]?.trim() ?? "";
		const path = cell("path").replace(/\/+$/, "");
		const code = TICKET_FOLDER_NAME.exec(basename(path))?.[1] ?? "";
		const number = Number(/^F?(\d+)$/i.exec(cell("number"))?.[1] ?? code.slice(1));
		const folders = path.split("/");
		const dated = /^\d{4}-\d\d$/.test(folders.at(-2) ?? "");
		const lane = folders.at(dated ? -3 : -2) ?? "";
		const month = cell("close_month") || (dated ? (folders.at(-2) ?? "") : "");
		rows.push({ line: index + 1, path, code, number: number || 0, title: cell("title"), lane, month });
	}
	return rows;
}

/** Ticket folders in every lane, month folders included: `spec/features/<lane>/[<month>/]FNNN-slug`. */
function ticketFolders(root: string): { readonly code: string; readonly path: string }[] {
	const found: { code: string; path: string }[] = [];
	const visit = (path: string, depth: number) => {
		for (const name of subdirectories(join(root, path))) {
			const code = TICKET_FOLDER_NAME.exec(name)?.[1];
			if (code) {
				found.push({ code, path: `${path}/${name}` });
			} else if (depth < 2) {
				visit(`${path}/${name}`, depth + 1);
			}
		}
	};
	visit("spec/features", 0);
	return found;
}

/** The highest number the projects have taken, each project once. */
function highestTaken(projects: readonly string[]): number {
	return Math.max(0, ...takenNumbers(projects).keys());
}

/**
 * The code after every number the projects have taken and every number of `also`, such as the tickets of a branch that
 * this checkout does not hold, read with no lock: the number `limen ticket new`'s validate holds, which its apply
 * reads again under `ticketNumberLock`, and a number a refusal names, which the command it names takes again under its
 * own checks.
 */
export function nextFreeCode(projects: readonly string[], also: Iterable<number> = []): string {
	return ticketCode(Math.max(highestTaken(projects), ...also) + 1);
}

/**
 * Each number the projects have taken, each project once, with the first place that names it: a ticket folder in any
 * lane, a row of the archive register, a local `limen/*` branch, or a job's id or label.
 */
export function takenNumbers(projects: readonly string[]): ReadonlyMap<number, string> {
	const taken = new Map<number, string>();
	const take = (codes: readonly string[], where: string) => {
		for (const code of codes) {
			const number = Number(code.slice(1));
			if (!taken.has(number)) {
				taken.set(number, where);
			}
		}
	};
	for (const project of new Set(projects.map(real))) {
		for (const folder of ticketFolders(project)) {
			take([folder.code], folder.path);
		}
		for (const row of archiveRows(project)) {
			take([`F${row.number}`], `${ARCHIVE}:${row.line}`);
		}
		// A number can live only on a branch or in a job before its folder reaches this checkout (the two F778 tickets).
		// A job's id and its branch end in the job's token (src/job/id.ts), and a branch that a job of the spec role made
		// before R-165 cut that role ends in a short commit, whose hex digits can read as F and digits; their last part is
		// no ticket number, so it is left out.
		const withoutToken = (name: string) => name.replace(/[-/][^-/]*$/, "");
		const branches = spawnSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/limen/"], {
			cwd: project,
			encoding: "utf8",
		});
		for (const branch of (branches.stdout ?? "").split("\n").filter(Boolean)) {
			take(ticketNumbersIn(withoutToken(branch)), `the branch ${branch}`);
		}
		const jobs = join(project, ".limen", "jobs");
		for (const id of jobFoldersSync(jobs)) {
			const label = readRecordSync(join(jobs, id))?.label ?? "";
			take(ticketNumbersIn(`${withoutToken(id)}\n${label}`), `the job ${id}`);
		}
	}
	return taken;
}

function subdirectories(path: string): string[] {
	try {
		return readdirSync(path, { withFileTypes: true })
			.filter((entry) => entry.isDirectory())
			.map((entry) => entry.name);
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}

/** `path` with its links resolved, or as given when it is not there yet; any other failure to resolve it throws. */
function real(path: string): string {
	try {
		return realpathSync(path);
	} catch (error) {
		if (missingPath(error)) {
			return resolve(path);
		}
		throw error;
	}
}
