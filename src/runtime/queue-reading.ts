// The read half of the seat's start queue (docs/jobs.md, "Start queue"): the gate and the wait's two thresholds that
// the seat's gate file sets, the reading of the machine, and the queue's live entries in start order. It writes
// nothing, so `limen seat queue` reads the queue without loading a state transition (T-04, R-105); its one wait is the
// 2 s sample of the machine's CPU, a bounded reading that T-04 names (D-107 (3)). The waiting wrappers write the queue
// (src/runtime/start-queue.ts). The gate's three defaults and the wait's two thresholds are the registry's limits
// (src/limit-registry.ts), the values Limen started with as T-10's starting point; only the seat's gate file changes
// them (T-03). The settle is read at a time of the caller's clock, the clock that wrote the last start (R-265).
import { readFileSync } from "node:fs";
import { readdir, readFile, realpath } from "node:fs/promises";
import { basename, isAbsolute, join } from "node:path";
import {
	type BadData,
	duration,
	eachField,
	either,
	numberIn,
	object,
	oneOf,
	parseJson,
	refusedValue,
	type Validator,
} from "../boundary.ts";
import { testKnob } from "../config.ts";
import { recordOrDamage, textFile } from "../job/record.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { platform } from "../platform/platform.ts";
import { readOptional } from "../project/limen-package.ts";
import { registeredProjects, seatDir } from "../project/seat.ts";
import { hasCode, missingPath } from "../system-error.ts";

export type StartGate = { readonly cpuIdle: number; readonly memoryFree: number; readonly settleMs: number };
/** When a wait gets its diagnosis and when it fails, in milliseconds since the job entered the queue (A-036). */
export type WaitLimits = { readonly diagnoseAfterMs: number; readonly failAfterMs: number };
/** Percentages; a value the machine could not report is undefined and does not hold a job back. */
export type Reading = { readonly cpuIdle: number | undefined; readonly memoryFree: number | undefined };
/** One job's place in the start queue, as its wrapper writes it. */
export type Entry = {
	readonly id: string;
	readonly jobDir: string;
	readonly label: string;
	readonly priority: number;
	readonly queuedAt: number;
	readonly pid: number;
};

export const GATE_FILE = "start-gate.json";
/** The gate of a gate file that sets none of its values (A-036). */
const DEFAULT_GATE: StartGate = {
	cpuIdle: limitValue("queue-cpu-idle-percent"),
	memoryFree: limitValue("queue-memory-free-percent"),
	settleMs: limitMilliseconds("queue-settle-seconds"),
};
/** The thresholds of a gate file that sets none (A-036), and the same as the file would write them, for its messages. */
const DEFAULT_WAIT: WaitLimits = {
	diagnoseAfterMs: limitMilliseconds("queue-diagnosis-minutes"),
	failAfterMs: limitMilliseconds("queue-fail-hours"),
};
const DEFAULT_WAIT_TEXT = {
	diagnoseAfter: `${limitValue("queue-diagnosis-minutes")}m`,
	failAfter: `${limitValue("queue-fail-hours")}h`,
};
const SAMPLE_MS = 2_000;
/** The seat's queue folder: its entries, the last reading and the time of the last start. */
export const queueDir = () => join(seatDir(), "start-queue");

/** The texts a gate file's settle takes: "0s" or a duration. */
const SETTLE = either(oneOf(["0s"]), duration);
/**
 * The settle of a gate file: a duration, or "0s", which turns the settle off. The settle runs on the clock of the
 * queue, which in a test project stands until a test moves it, so its gate file turns it off; every other duration of
 * the file stays longer than zero (R-265 Decision 2).
 */
const settleDuration: Validator<number> = (value, field) => {
	const read = SETTLE(value, field);
	return read === "0s" ? 0 : read;
};

/** The values `start-gate.json` may change, each with its validator: percentages, the settle time, the thresholds. */
const GATE_FIELDS = {
	cpuIdle: numberIn({ min: 0, max: 100 }),
	memoryFree: numberIn({ min: 0, max: 100 }),
	settle: settleDuration,
	diagnoseAfter: duration,
	failAfter: duration,
};

/** What the seat's gate file sets: the gate, undefined when it is off, the wait's thresholds, and what it ignored. */
export type GateFile = {
	readonly gate: StartGate | undefined;
	readonly limits: WaitLimits;
	readonly ignored: readonly BadData[];
};

/**
 * The gate: `<seat>/start-gate.json`, the JSON string `"off"` or an object of the values it changes, else the
 * defaults; the seat's file is the only source, and no environment variable overrides it (T-03, R-015). Undefined
 * when the gate is off; the wait's thresholds keep their defaults then.
 * `ignored` holds the typed error of each value Limen did not use (T-27 (2)): an invalid or unknown value on its own,
 * a pair of thresholds out of order as one, and a file of another shape as a whole.
 */
export function startGate(): GateFile {
	const source = readOptional(join(seatDir(), GATE_FILE));
	if (!source) {
		return { gate: DEFAULT_GATE, limits: DEFAULT_WAIT, ignored: [] };
	}
	const read = parseJson(GATE_FILE, source, either(oneOf(["off"]), object()));
	if (read instanceof LimenError) {
		return { gate: DEFAULT_GATE, limits: DEFAULT_WAIT, ignored: [read] };
	}
	if (read === "off") {
		return { gate: undefined, limits: DEFAULT_WAIT, ignored: [] };
	}
	const { values, ignored } = eachField(GATE_FILE, read, GATE_FIELDS);
	const gate = {
		cpuIdle: values.cpuIdle ?? DEFAULT_GATE.cpuIdle,
		memoryFree: values.memoryFree ?? DEFAULT_GATE.memoryFree,
		settleMs: values.settle ?? DEFAULT_GATE.settleMs,
	};
	const wait = waitLimits(read, values);
	return { gate, limits: wait.limits, ignored: [...ignored, ...wait.ignored] };
}

/**
 * The wait's thresholds from the gate file's valid values `values` of its fields `fields`, each else its default. A
 * failure that came before the diagnosis would end a job its coordinator was never told of, so a pair out of order is
 * one bad value: both keep their defaults, and the typed error names the field the file gave, `failAfter` when it
 * gave both (T-27 (2)).
 */
function waitLimits(
	fields: ReadonlyMap<string, unknown>,
	values: Partial<Record<keyof typeof GATE_FIELDS, number>>,
): { readonly limits: WaitLimits; readonly ignored: readonly BadData[] } {
	const limits = {
		diagnoseAfterMs: values.diagnoseAfter ?? DEFAULT_WAIT.diagnoseAfterMs,
		failAfterMs: values.failAfter ?? DEFAULT_WAIT.failAfterMs,
	};
	if (limits.failAfterMs > limits.diagnoseAfterMs) {
		return { limits, ignored: [] };
	}
	const given = (name: keyof typeof DEFAULT_WAIT_TEXT) =>
		values[name] === undefined ? `${DEFAULT_WAIT_TEXT[name]} by default` : String(fields.get(name));
	const refused =
		values.failAfter === undefined
			? {
					field: "diagnoseAfter",
					expected: `a duration below failAfter (${given("failAfter")})`,
					got: fields.get("diagnoseAfter"),
				}
			: {
					field: "failAfter",
					expected: `a duration above diagnoseAfter (${given("diagnoseAfter")})`,
					got: fields.get("failAfter"),
				};
	return { limits: DEFAULT_WAIT, ignored: [refusedValue(GATE_FILE, refused)] };
}
/** The messages of the gate values Limen ignored, for the job log and `limen seat queue`; each names the file. */
export function ignoredText(ignored: readonly BadData[]): string {
	return ignored.map(({ message }) => message).join("; ");
}

/**
 * CPU idle across all cores over about two seconds, and free memory; undefined once `stop` ended the sample, a stop
 * its caller asked for (R-236). `LIMEN_START_READING` names a file that holds both instead; tests and manual checks
 * set the reading there, so the machine's load never decides them.
 */
export async function readLoad(): Promise<Reading>;
export async function readLoad(stop: AbortSignal): Promise<Reading | undefined>;
export async function readLoad(stop?: AbortSignal): Promise<Reading | undefined> {
	const fixed = testKnob("LIMEN_START_READING")?.trim();
	if (fixed) {
		return knobReading(fixed);
	}
	const before = platform.coreTimes();
	await pause(SAMPLE_MS, stop);
	if (stop?.aborted) {
		return undefined;
	}
	const after = platform.coreTimes();
	let idle = 0;
	let total = 0;
	after.forEach((core, index) => {
		const earlier = before[index];
		if (!earlier) {
			return;
		}
		idle += core.idle - earlier.idle;
		total += core.total - earlier.total;
	});
	return { cpuIdle: total > 0 ? (100 * idle) / total : undefined, memoryFree: memoryFree() };
}
/**
 * Waits `ms`, or until `stop` aborts, whichever comes first. It never rejects, so the caller reads a stop it asked for
 * from `stop.aborted`, and no handler has to tell that stop from a failure (T-01, R-236).
 */
export function pause(ms: number, stop?: AbortSignal): Promise<void> {
	return new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer);
			stop?.removeEventListener("abort", done);
			resolve();
		};
		const timer = setTimeout(done, stop?.aborted ? 0 : ms);
		stop?.addEventListener("abort", done, { once: true });
	});
}
/**
 * The reading the test knob's file `path` holds. A missing file holds no value, so the gate is open, and any other
 * failure of the read ends it, as for a folder at the knob's path (T-01, R-236). A body that is not a JSON object holds
 * no value either: a file rewritten in place is empty for a moment, and the queue's next poll reads its new body, where
 * a throw from the parse ended the waiting job failed, kind internal (A-112, R-212 Decision 1).
 */
async function knobReading(path: string): Promise<Reading> {
	let body: string;
	try {
		body = await readFile(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return valuesOf(new Map());
		}
		throw error;
	}
	const read = parseJson(path, body, object());
	return valuesOf(read instanceof LimenError ? new Map() : read);
}
/** The reading of the fields `recorded` of a reading's file: each value a percentage, else unknown. */
function valuesOf(recorded: ReadonlyMap<string, unknown>): Reading {
	return { cpuIdle: percent(recorded.get("cpuIdle")), memoryFree: percent(recorded.get("memoryFree")) };
}
/** The share of memory the system can give to new work without swapping. */
function memoryFree(): number | undefined {
	const memory = platform.memory();
	return memory ? percent((100 * memory.availableKib) / memory.totalKib) : undefined;
}
function percent(value: unknown): number | undefined {
	return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : undefined;
}
/**
 * The reading with the gate's values beside it; with the gate off, the reading alone and that the gate is off. A
 * reading's file that holds no reading is named by its typed error in the reading's place (T-01).
 */
export function readingText(reading: Reading | BadData | undefined, gate: StartGate | undefined): string {
	if (!reading) {
		return "no reading yet";
	}
	if (reading instanceof LimenError) {
		return `no reading: ${reading.message}`;
	}
	const shown = (value: number | undefined) => (value === undefined ? "unknown" : `${Math.round(value)}%`);
	if (!gate) {
		return `CPU ${shown(reading.cpuIdle)} idle, memory ${shown(reading.memoryFree)} free; the gate is off`;
	}
	const cpu = `CPU ${shown(reading.cpuIdle)} idle (gate ${gate.cpuIdle}%)`;
	return `${cpu}, memory ${shown(reading.memoryFree)} free (gate ${gate.memoryFree}%)`;
}
/** Whether `reading` passes the gate `gate`; a value the machine did not report does not hold a job back. */
export function gateOpen(reading: Reading, gate: StartGate): boolean {
	return (reading.cpuIdle ?? 100) >= gate.cpuIdle && (reading.memoryFree ?? 100) >= gate.memoryFree;
}

/**
 * How long the settle after the seat's last start still runs at `now`, in milliseconds; 0 once it passed. `now` is a
 * time of the clock that wrote the last start, the waiting wrappers' (src/runtime/start-queue.ts, R-265).
 */
export async function settleLeft(gate: StartGate, now: number): Promise<number> {
	const last = Date.parse(await textFile(join(queueDir(), "last-start")));
	return Number.isFinite(last) ? Math.max(0, last + gate.settleMs - now) : 0;
}
/**
 * The reading the first waiting job wrote last, which the jobs behind it show: undefined while there is none, and the
 * typed error of a file that holds no JSON object, which they show in its place (T-27 (2)). Any other failure of the
 * read ends the poll that reads it (T-01, R-236).
 */
export function lastReading(): Reading | BadData | undefined {
	const path = join(queueDir(), "reading");
	let body: string;
	try {
		body = readFileSync(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
	const read = parseJson(path, body, object());
	return read instanceof LimenError ? read : valuesOf(read);
}
/** The start order of two entries: priority, then queue time, then id. */
export const startOrder = (a: Entry, b: Entry): number =>
	a.priority - b.priority || a.queuedAt - b.queuedAt || a.id.localeCompare(b.id);

/**
 * How a reader reads the queue: `own`, the id of a waiting wrapper's own job, whose entry `readEntries` judges by its
 * wrapper and its job alone, every other entry also by whether its folder is a job of a registered project.
 */
type QueueReader = { readonly own?: string };

/**
 * The queue in start order, read only: the entries whose wrapper lives, whose folder is a job of a project the seat
 * registers (`projectJob`, D-107 (5)) and whose job runs, and the files of the dead, foreign and malformed ones, which
 * whoever may write removes. So any process of the agents' account that writes an entry naming a running record
 * elsewhere holds no other job's start. The entry of the reader's own job (`own`) is judged by its wrapper and its job
 * alone: the rule guards the other jobs' starts, so a job of a project the seat does not register still starts in its
 * turn (R-104 Decision 7). A recycled pid can keep a dead entry until the reaper ends its job; the state check then
 * finds it dead. A missing folder is an empty queue, and an entry file gone since the listing is no entry. Every
 * reader, the seat sweep, the waiting wrappers and `limen seat queue`, ends on any other failure to list the folder or
 * to read an entry file, which names it (T-01, R-236 Decision 2): a queue read as empty would start a job out of turn.
 */
export async function readEntries(
	reader: QueueReader = {},
): Promise<{ readonly live: Entry[]; readonly dead: string[] }> {
	const folder = join(queueDir(), "entries");
	const live: Entry[] = [];
	const dead: string[] = [];
	const names = await entryNames(folder);
	// A relative path would name a folder below the reader's working folder, so it names no project.
	const roots = registeredProjects().filter((root) => isAbsolute(root));
	for (const name of names) {
		const path = join(folder, name);
		const body = await entryText(path);
		if (body === undefined) {
			continue;
		}
		const entry = parseEntry(path, body);
		if (entry && (await liveEntry(entry, entry.id === reader.own ? undefined : roots))) {
			live.push(entry);
		} else {
			dead.push(path);
		}
	}
	return { live: live.sort(startOrder), dead };
}

/** The names of the entry files in the queue's folder `folder`: none when it is missing; any other failure goes on. */
async function entryNames(folder: string): Promise<string[]> {
	const names = await readdir(folder).catch((error: unknown) => {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	});
	return names.filter((name) => name.endsWith(".json"));
}

/** The text of the entry file `path`; undefined once it is gone since the listing; any other failure goes on (R-236). */
async function entryText(path: string): Promise<string | undefined> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/**
 * Whether the entry `entry` is live: its wrapper lives, its folder is a job of one of the registered projects `roots`
 * (none to check for the reader's own job), and its job runs. The folder is checked before its record is read, so no
 * record outside the registered projects is read.
 */
async function liveEntry(entry: Entry, roots: readonly string[] | undefined): Promise<boolean> {
	return (
		platform.processAlive(entry.pid) &&
		(roots === undefined || (await projectJob(entry, roots))) &&
		(await entryState(entry.jobDir)) === "running"
	);
}

/**
 * Whether the folder of `entry` is one of the jobs of a project the seat registers (D-107 (5), R-104 Decision 6): its
 * `jobDir` is `<root>/.limen/jobs/<id>` for one of `roots`, the entry's own id a folder name there, compared as real
 * paths, so neither a link nor `..` makes another folder one of the project's jobs.
 */
async function projectJob(entry: Entry, roots: readonly string[]): Promise<boolean> {
	const { id } = entry;
	if (id === "" || id.startsWith(".") || basename(id) !== id) {
		return false;
	}
	const real = await realPath(entry.jobDir);
	if (real === undefined) {
		return false;
	}
	for (const root of roots) {
		if ((await realPath(join(root, ".limen", "jobs", id))) === real) {
			return true;
		}
	}
	return false;
}

/**
 * The real path of `path`; undefined when nothing is there (ENOENT), as a project holds no job of that id. Any other
 * failure to resolve it goes on (T-01).
 */
async function realPath(path: string): Promise<string | undefined> {
	try {
		return await realpath(path);
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
}

/** The queue in start order, as `limen seat queue` shows it: a read, which leaves a dead entry where it is (T-04). */
export async function queueEntries(): Promise<readonly Entry[]> {
	return (await readEntries()).live;
}

/** The fields of an entry, in the order `parseEntry` reads them. */
const ENTRY_FIELDS = ["id", "jobDir", "label", "priority", "queuedAt", "pid"] as const;

/**
 * The entry the file `path` holds in `body`; undefined for a malformed one, which is removed like a dead one. A body
 * that is no JSON object gives the parse's typed error as a value, which says only that (T-27 (2)).
 */
function parseEntry(path: string, body: string): Entry | undefined {
	const fields = parseJson(path, body, object());
	if (fields instanceof LimenError) {
		return undefined;
	}
	const [id, jobDir, label, priority, queuedAt, pid] = ENTRY_FIELDS.map((field) => fields.get(field));
	if (
		typeof id === "string" &&
		typeof jobDir === "string" &&
		typeof label === "string" &&
		typeof priority === "number" &&
		typeof queuedAt === "number" &&
		typeof pid === "number" &&
		pid > 0
	) {
		return { id, jobDir, label, priority, queuedAt, pid };
	}
	return undefined;
}

/**
 * The state of the job an entry names. The queue is the seat's, so the job may belong to any of its projects: a record
 * this Limen cannot read (damaged, or not migrated), whose typed error the record's read gives as a value, ends the
 * entry as a dead job's does, and the job's own commands report the record (R-236, as R-234 Decision 5).
 */
async function entryState(jobDir: string): Promise<string | undefined> {
	const record = await recordOrDamage(jobDir);
	return record instanceof LimenError ? undefined : record?.state;
}
