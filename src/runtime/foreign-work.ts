// The seat sweep's report of the work on the agents' account that Limen did not start (T-42, A-029, R-060): the user
// timers but Limen's two and the root's timers no one changed (R-148, D-206), the account's crontab entries and `at`
// jobs, and each engine process, Pi or Claude Code, whose cgroup is neither a job's scope nor the scope of a
// coordinator whose registration is live. One module holds its reading, the rule of the timers it lists, which block
// coordinator's seat check of step 5.19 applies too, its file in the account's Limen home, its format, its writer, its
// reader and its lines (T-25 (1)): the sweep writes it whole at every run, `limen seat sweep --status` shows it, and
// the alerts read it on their own account, through this module's validators (T-27 (2)), to send `unattributed-engine`
// once per engine (A-066). It changes nothing it finds: no timer is stopped, no crontab entry or `at` job removed and
// no process signalled (A-029: "it kills nothing"). A process moved into another cgroup on purpose stays G2's accepted
// risk.
import { lstatSync, type Stats, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	parseJson,
	shownField,
	string,
} from "../boundary.ts";
import { limitValue } from "../limit-registry.ts";
import { BORN } from "../lock.ts";
import { environmentError, type LimenError } from "../outcome.ts";
import { type AccountProcess, type ListedLines, platform, type UnitFiles } from "../platform/platform.ts";
import { SWEEP_TIMER, USAGE_TIMER } from "../platform/systemd-units.ts";
import { seatDir } from "../project/seat.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { liveRegistration } from "./coordinator-registration.ts";
import { coordinatorId, coordinatorOfScope } from "./coordinator-session.ts";
import { jobOfScope } from "./launcher.ts";

/** The report's file in the account's Limen home. */
const FOREIGN_WORK_FILE = "foreign-work.json";
/** Limen's own user timers on the agents' account, which the sweep's install writes (src/platform/systemd-units.ts). */
const OWN_TIMERS: ReadonlySet<string> = new Set([SWEEP_TIMER, USAGE_TIMER]);
/** The most characters the report keeps of a line or a command; a longer one ends with a visible ellipsis (T-10). */
const TEXT_CHARACTERS = limitValue("foreign-work-characters");
/** The width of every line Limen generates (T-10). */
const LINE_LIMIT = limitValue("line-width");
/** The command that runs the sweep again, the `next` of a listing that failed. */
const AGAIN = "limen seat sweep";
/** A crontab line that schedules nothing: an empty one or a comment. */
const NO_ENTRY = /^\s*(?:#|$)/;
/** Root's uid: a unit file of root's at its path and its real path is one the agents' account cannot change. */
const ROOT_UID = 0;

/** The engines Limen runs: Pi, and Claude Code, which the bridge starts under Pi. */
export type Engine = "pi" | "claude";
/**
 * An engine the report names: its pid; which engine; its start in clock ticks since boot, which with the pid is its
 * identity, and as an ISO time, null when the system gave no boot time; and its command line, cut at its bound.
 */
export type ForeignEngine = {
	readonly pid: number;
	readonly engine: Engine;
	readonly born: string;
	readonly startedAt: string | null;
	readonly command: string;
};
/**
 * The report, version 1: the time of the run that wrote it; the user timers but Limen's, the crontab entries, the lines
 * of `atq` and the engines that run found, each a list; and what it could not read, one line each with why (T-01).
 */
export type ForeignWork = {
	readonly version: 1;
	readonly at: string;
	readonly timers: readonly string[];
	readonly crontab: readonly string[];
	readonly atJobs: readonly string[];
	readonly engines: readonly ForeignEngine[];
	readonly unread: readonly string[];
};
/** A run's reading: its report, and the failure of each reading it could not make, which the run names (T-01). */
export type ForeignReading = { readonly report: ForeignWork; readonly failures: readonly unknown[] };
/**
 * The owners of the file at a path (R-148): `read`, the uid of the path itself, a link not followed, and the uid of
 * what is at its real path, each undefined where nothing is there; `failed`, why a path that is there did not read.
 */
export type FileOwners =
	| { readonly kind: "read"; readonly atPath: number | undefined; readonly atRealPath: number | undefined }
	| { readonly kind: "failed"; readonly detail: string };
/**
 * The readings the rule of the report's timers takes (D-206): what the user manager says of the files of a unit, and
 * the owners of a file. The sweep reads them as the agents' account; the seat check of step 5.19 asks the user manager
 * the same as that account and reads the owners as root.
 */
export type TimerReadings = {
	readonly unitFiles: (unit: string) => UnitFiles;
	readonly owners: (path: string) => FileOwners;
};
/** A reading the rule could not make: what it read, and why it failed. */
export type Unread = { readonly what: string; readonly detail: string };
/** The timers the report lists, and each reading of their files that failed, whose timer it lists too (T-01). */
export type ReportedTimers = { readonly timers: readonly string[]; readonly unread: readonly Unread[] };
/**
 * What the rule finds of a unit: root's and unchanged, with the unit it triggers ("" for a unit that is no timer), any
 * other, or a reading that failed.
 */
type Finding =
	| { readonly kind: "unchanged-root"; readonly triggers: string }
	| { readonly kind: "other" }
	| ({ readonly kind: "unread" } & Unread);

/**
 * A program that is an engine by its own name: `pi`, the title Pi gives its process, or Claude Code's `claude`, or its
 * native program `claude.exe`, the name its npm package gives it (D-207 (2)).
 */
const ENGINE_PROGRAMS: ReadonlyMap<string, Engine> = new Map([
	["pi", "pi"],
	["claude", "claude"],
	["claude.exe", "claude"],
]);
/** Node's program names, under which an engine runs as its CLI file before it gives itself a title. */
const NODE_PROGRAMS: ReadonlySet<string> = new Set(["node", "nodejs"]);
/** Each engine's CLI file under Node, in its npm package wherever that is installed: Pi's, then Claude Code's. */
const CLI_FILES: ReadonlyArray<readonly [RegExp, Engine]> = [
	[/(?:^|\/)pi-coding-agent\/(?:.*\/)?cli\.m?js$/, "pi"],
	[/(?:^|\/)claude-code\/(?:.*\/)?cli\.m?js$/, "claude"],
];

/**
 * The engine the command line `argv` runs (R-060 Decision 6): a program named `pi`, `claude` or `claude.exe` by any
 * path (`claude.exe` is Claude Code's native program, which the bridge runs from the `bin/` folder of the engine's
 * `@anthropic-ai/claude-code` since R-141, D-207 (2)), or Node with Pi's or Claude Code's CLI file among its words,
 * wherever installed, so an engine the account started from its own PATH counts as one Limen started; undefined for
 * any other command line.
 */
export function engineOf(argv: readonly string[]): Engine | undefined {
	const [program = "", ...words] = argv;
	const own = ENGINE_PROGRAMS.get(basename(program));
	if (own !== undefined || !NODE_PROGRAMS.has(basename(program))) {
		return own;
	}
	return CLI_FILES.find(([file]) => words.some((word) => file.test(word)))?.[1];
}

/**
 * The report of this account's foreign work at `now` (T-42, A-029): its user timers but Limen's two and the root's
 * timers no one changed (`reportedTimers`), its crontab entries, its `at` jobs and its engines outside every job's
 * scope and every live coordinator's scope, the coordinators those of `projects`, the registered projects' roots. A
 * reading that fails is named in the report's `unread` and returned among the failures, and the other readings are
 * still made. It reads only: it stops, removes and signals nothing.
 */
export async function gatherForeignWork(projects: readonly string[], now: Date): Promise<ForeignReading> {
	const unread: string[] = [];
	const failures: unknown[] = [];
	const failed = ({ what, detail }: Unread, verb: "listed" | "read") => {
		unread.push(`${what}: ${detail}`);
		failures.push(environmentError("FOREIGN_LISTING_FAILED", `${what} could not be ${verb}: ${detail}`, AGAIN));
	};
	const listed = (what: string, listing: ListedLines): readonly string[] => {
		if (listing.kind === "listed") {
			return listing.lines;
		}
		failed({ what, detail: listing.detail }, "listed");
		return [];
	};
	const units = listed("the user timers", platform.userTimers());
	const readings: TimerReadings = { unitFiles: (unit) => platform.userUnitFiles(unit), owners: fileOwners };
	const { timers, unread: timerFiles } = reportedTimers(units, readings);
	for (const reading of timerFiles) {
		failed(reading, "read");
	}
	const crontab = listed("the crontab", platform.crontabLines()).filter((line) => !NO_ENTRY.test(line));
	const atJobs = listed("the at jobs", platform.atJobs());
	const engines = await foreignEngines(projects, unread, failures);
	const report: ForeignWork = {
		version: 1,
		at: now.toISOString(),
		timers: timers.map(kept),
		crontab: crontab.map(kept),
		atJobs: atJobs.map(kept),
		engines,
		unread,
	};
	return { report, failures };
}

/**
 * The user timers of `units` that the report lists (D-206, R-060 Open point 8): every one but Limen's two and the
 * root's timers no one changed (`timerFinding`). A timer whose files do not read is listed, never dropped, and the
 * failure is named in `unread` (T-01). Block coordinator's seat check of step 5.19 applies this rule to the same
 * listing and compares the result with the report (adrian-rebuild/tools/seat-check.mjs).
 */
export function reportedTimers(units: readonly string[], readings: TimerReadings): ReportedTimers {
	const timers: string[] = [];
	const unread: Unread[] = [];
	for (const unit of units.filter((each) => !OWN_TIMERS.has(each))) {
		const finding = timerFinding(unit, readings);
		if (finding.kind !== "unchanged-root") {
			timers.push(unit);
		}
		if (finding.kind === "unread") {
			unread.push({ what: finding.what, detail: finding.detail });
		}
	}
	return { timers, unread };
}

/**
 * Whether the user timer `timer` is a root's timer no one changed (D-206, R-148 Decision 1): every file systemd reads
 * for it and for the unit it triggers (`Unit=`), each unit file and each of their drop-ins, is root's at its path and
 * at its real path (`unitFinding`), so the account can neither change those files nor link them elsewhere. A drop-in
 * counts by its owner, as a unit file does: one the account writes in its own folder of user units changes what the
 * timer runs, while a root's one, such as a distribution ships for every user service, does not. The timer is read
 * first, so a timer the account made costs one call; a transient timer's file lies in the account's runtime folder, so
 * it is the account's.
 */
function timerFinding(timer: string, readings: TimerReadings): Finding {
	const own = unitFinding(timer, `the files of ${timer}`, readings);
	if (own.kind !== "unchanged-root" || own.triggers === "") {
		return own.kind === "unchanged-root" ? { kind: "other" } : own;
	}
	return unitFinding(own.triggers, `the files of ${own.triggers}, which ${timer} triggers`, readings);
}

/**
 * Whether `unit` is root's and unchanged: the user manager names its own file, and that file and each of its drop-ins
 * is root's at its path and at its real path; the first file that is not decides, and a reading that fails is named by
 * `what`.
 */
function unitFinding(unit: string, what: string, readings: TimerReadings): Finding {
	const files = readings.unitFiles(unit);
	if (files.kind === "failed") {
		return { kind: "unread", what, detail: files.detail };
	}
	if (files.fragment === "") {
		return { kind: "other" };
	}
	for (const path of [files.fragment, ...files.dropIns]) {
		const owners = readings.owners(path);
		if (owners.kind === "failed") {
			return { kind: "unread", what, detail: owners.detail };
		}
		if (owners.atPath !== ROOT_UID || owners.atRealPath !== ROOT_UID) {
			return { kind: "other" };
		}
	}
	return { kind: "unchanged-root", triggers: files.triggers };
}

/**
 * The owners of the file at `path` (D-206): the uid of the path itself, a link not followed, and the uid of what is at
 * its real path. A path with nothing there, a link that leads nowhere at its real path included, is the one expected
 * absence (`missingPath`, T-01); any other failure says why, so the rule lists the timer and names it.
 */
export function fileOwners(path: string): FileOwners {
	try {
		return { kind: "read", atPath: ownerOf(() => lstatSync(path)), atRealPath: ownerOf(() => statSync(path)) };
	} catch (error) {
		return { kind: "failed", detail: error instanceof Error ? error.message : String(error) };
	}
}

/** The owner of what `stat` reads, or undefined when nothing is there; any other failure propagates. */
function ownerOf(stat: () => Stats): number | undefined {
	try {
		return stat().uid;
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The engines of this account outside every job's scope and every live coordinator's scope (R-060 Decision 5): the
 * coordinators are those whose registration `liveRegistration` gives, each by its scope's id. A registration that does
 * not read and a process tree that does not are named in `unread` and kept in `failures`, so an engine in such a
 * coordinator's scope is reported rather than passed over.
 */
async function foreignEngines(
	projects: readonly string[],
	unread: string[],
	failures: unknown[],
): Promise<ForeignEngine[]> {
	const live = new Set<string>();
	const failed = (what: string, error: unknown) => {
		unread.push(`${what}: ${error instanceof Error ? error.message : String(error)}`);
		failures.push(error);
	};
	for (const root of projects) {
		try {
			const registration = await liveRegistration(root);
			if (registration !== undefined) {
				live.add(coordinatorId(registration.root));
			}
		} catch (error) {
			failed(`the coordinator's registration of ${root}`, error);
		}
	}
	let processes: readonly AccountProcess[];
	try {
		processes = await platform.accountProcesses();
	} catch (error) {
		failed("the account's processes", error);
		return [];
	}
	return processes.flatMap(({ pid, born, startedAt, argv, cgroup }) => {
		const engine = engineOf(argv);
		const command = kept(argv.join(" "));
		return engine === undefined || attributed(cgroup, live) ? [] : [{ pid, engine, born, startedAt, command }];
	});
}

/** Whether a process of the cgroup `cgroup` runs in a job's scope or in the scope of a coordinator of `live`. */
function attributed(cgroup: string | undefined, live: ReadonlySet<string>): boolean {
	return (cgroup ?? "").split("/").some((unit) => {
		const coordinator = coordinatorOfScope(unit);
		return jobOfScope(unit) !== undefined || (coordinator !== undefined && live.has(coordinator));
	});
}

/** `text` within `limit` characters: a longer one cut, its last kept character a visible ellipsis. */
function within(text: string, limit: number): string {
	const characters = [...text];
	return characters.length <= limit ? text : `${characters.slice(0, limit - 1).join("")}…`;
}

/** `text` as the report keeps it, within its bound. */
const kept = (text: string) => within(text, TEXT_CHARACTERS);

/** The report's file in the Limen home `folder`, the agents' `~/.limen` by default. */
export function foreignWorkFile(folder: string = seatDir()): string {
	return join(folder, FOREIGN_WORK_FILE);
}

/** Writes `report` to `path` whole, in one atomic write (A-022), making its folder first when the seat has none yet. */
export async function writeForeignWork(path: string, report: ForeignWork): Promise<void> {
	await makeDurableFolder(dirname(path));
	await atomicWrite(path, `${JSON.stringify(report, null, "\t")}\n`);
}

/**
 * The report at `path`: undefined when no file is there (ENOENT), as before the sweep's first run, the one expected
 * absence (T-01); the typed BAD_DATA when its text is not version 1 of the format (T-27 (2)); REPORT_UNREADABLE, the
 * environment's, for any other failure to read it, such as a read right the alerts' account lacks.
 */
export async function readForeignWork(path: string = foreignWorkFile()): Promise<ForeignWork | LimenError | undefined> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		return environmentError("REPORT_UNREADABLE", `cannot read ${path}: ${reason}`);
	}
	return parseJson(path, text, reportOf);
}

/** `count` and the noun of it, `one` or `many`. */
function numbered(count: number, one: string, many = `${one}s`): string {
	return `${count} ${count === 1 ? one : many}`;
}

/**
 * The run's line of what `report` found, counted by kind, with the command that lists it; undefined when it found no
 * foreign work, so a run with none says nothing of it.
 */
export function foundLine(report: ForeignWork): string | undefined {
	const { timers, crontab, atJobs, engines } = report;
	if (timers.length + crontab.length + atJobs.length + engines.length === 0) {
		return undefined;
	}
	const counts = [
		numbered(timers.length, "timer"),
		numbered(crontab.length, "crontab entry", "crontab entries"),
		numbered(atJobs.length, "at job"),
	];
	return `found foreign work: ${counts.join(", ")} and ${numbered(engines.length, "engine")}; limen seat sweep --status lists it`;
}

/**
 * The lines `limen seat sweep --status` shows of `report`, the last run's, or of none before a run wrote one: a head
 * with the run's time, then one line for each timer, crontab entry, `at` job and engine, and one for each reading the
 * run could not make. Each line within T-10's 100 characters, a control character escaped (`shownField`), so a crontab
 * line or a command line cannot add a line to what the owner reads.
 */
export function foreignWorkLines(report: ForeignWork | undefined): string[] {
	if (report === undefined) {
		return ["No report of foreign work yet; the next run of the sweep writes it"];
	}
	const items = [
		...report.timers.map((unit) => `timer ${unit}`),
		...report.crontab.map((line) => `crontab entry: ${line}`),
		...report.atJobs.map((line) => `at job: ${line}`),
		...report.engines.map(
			({ engine, pid, startedAt, command }) =>
				`${engine} engine, pid ${pid}, started ${startedAt ?? "at an unknown time"}: ${command}`,
		),
	];
	const head =
		items.length === 0
			? `No foreign work found at ${report.at}`
			: `Foreign work (${items.length}) found at ${report.at}; Limen stops and removes none of it:`;
	const lines = [...items, ...report.unread.map((line) => `not read: ${line}`)];
	return [head, ...lines.map((line) => within(`  ${shownField(line)}`, LINE_LIMIT))];
}

// The validators of the format (src/boundary.ts). They are functions, not values built when the module loads, so that
// the order in which src/boundary.ts and this module load does not matter.

function reportOf(value: unknown, field: string): ForeignWork {
	const fields = object(["version", "at", "timers", "crontab", "atJobs", "engines", "unread"])(value, field);
	const lines = (key: string) => arrayOf(string)(fields.get(key), at(field, key));
	return {
		version: oneOf([1])(fields.get("version"), at(field, "version")),
		at: isoTime(fields.get("at"), at(field, "at")),
		timers: lines("timers"),
		crontab: lines("crontab"),
		atJobs: lines("atJobs"),
		engines: arrayOf(foreignEngineOf)(fields.get("engines"), at(field, "engines")),
		unread: lines("unread"),
	};
}

function foreignEngineOf(value: unknown, field: string): ForeignEngine {
	const fields = object(["pid", "engine", "born", "startedAt", "command"])(value, field);
	return {
		pid: numberIn({ integer: true, min: 1 })(fields.get("pid"), at(field, "pid")),
		engine: oneOf(["pi", "claude"])(fields.get("engine"), at(field, "engine")),
		born: matching(BORN, "a start time in clock ticks")(fields.get("born"), at(field, "born")),
		startedAt: nullOr(isoTime)(fields.get("startedAt"), at(field, "startedAt")),
		command: string(fields.get("command"), at(field, "command")),
	};
}
