import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	at,
	type BadData,
	boolean,
	duration,
	eachField,
	matching,
	numberIn,
	object,
	parseJson,
	type Validator,
} from "../boundary.ts";
import { transport } from "../config.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { ownerRequest } from "../owner/request.ts";
import { hasCode } from "../system-error.ts";
// src/project/modules.ts reads the switches through this module, and this module takes the module names from it. So
// that either of the two can load first, neither uses the other's exports while it loads: here `MODULES` appears only
// inside a function, as src/boundary.ts and src/outcome.ts do; `promptRoot` too, since its module's imports lead back.
import { MODULES, type Module } from "./modules.ts";
import { promptRoot } from "./published-copy.ts";

// A project whose tools wait on shared work, such as a cargo build behind a Mac-wide queue, raises these limits in its
// limits file, an owner file. Limen reads the file of the project's published copy at each use, never the checkout,
// which every job can write, so no job raises its own limits or switches a module on (A-011 (a), T-03, z. 16): a
// published edit reaches a running job at its next read, and an edit made only in the checkout reaches none. The file
// is the only source: no environment variable overrides it (T-03, R-015). It also holds the module switches (G1.10,
// R-044), one boolean per module under `modules`, the two settings of R-062: the job limit `maxJobs`, which every
// job start requires, since a setting has no silent default (T-03, A-014), and the optional test-line cap of land,
// `testLineCap` (T-11); and the project's gate command, `gateCommand` (R-159), which a criteria run runs after the
// ticket's Checks and which no init asks for (D-214), so a run without one records why (`gateCommand`). The other
// limits are mechanics the owner does not have to set, so each keeps its caller's default (T-03's last sentence).
export const PROJECT_LIMITS = ".agents/limen/limits.json";
/** What `maxJobs` holds: the most jobs of the project that run at once, of any role (A-014). */
const MAX_JOBS_EXPECTED = "an integer of at least 1";
/** What `gateCommand` holds: one command that `sh -c` runs at a job's tip, as `--prepare` runs (R-159 Decision 1). */
export const GATE_EXPECTED = "a shell command that is not empty";
/** The example of a gate command a message names: an install, then the project's full checks (Decision 4). */
export const GATE_EXAMPLE = "npm ci && npm run check";
/**
 * The step of a limits file that sets no gate command, in the reason a criteria run records for its gate, which a
 * land's refusal of that run reads back (`notRunCauses`, src/job/criteria-output.ts, R-085 Change 5).
 */
export const GATE_SETTING = "the owner sets gateCommand";
/** What the path of `testLineCap` holds: a path inside the project, no `..` segment out of it (T-11). */
const CAP_PATH_EXPECTED = "a relative path with no .. segment";
/** A path that does not start with `/`, holds no `..` segment and is one line; git reads it as literal (T-12). */
const CAP_PATH = /^(?!\/)(?!(?:.*\/)?\.\.(?:\/|$)).+$/;

/** The test-line cap of land (T-11): at most `lines` lines in the files below `path`, a path git reads as literal. */
export type TestLineCap = { readonly lines: number; readonly path: string };

/**
 * `testLineCap`: an object of exactly `lines` and `path`, each refused at its own path, such as `testLineCap.lines`, so
 * the message names the part that does not hold (T-27 (2)).
 */
function testLineCapField(value: unknown, field: string): TestLineCap {
	const fields = object(["lines", "path"])(value, field);
	const lines = numberIn({ integer: true, min: 1 })(fields.get("lines"), at(field, "lines"));
	const path = matching(CAP_PATH, CAP_PATH_EXPECTED)(fields.get("path"), at(field, "path"));
	return { lines, path };
}

/**
 * Each limit and its validator: `prepare`, `toolStall` and `wakeGrace` in the `--timeout` form as milliseconds,
 * `toolCalls` a count, `handoffPercent` the whole percent of the coordinator's context window at which its handoff
 * reminders begin, `maxJobs` the job limit, `testLineCap` the test-line cap, `maxOpenDecisions` the most open
 * questions of kind decision before a worker spawn refuses (T-05 (5)), `maxReviewRounds` the review rounds of a ticket
 * before its review, repair and continue refuse (A-015 L1), `gateCommand` the project's gate command, and
 * `qualityLandings` the landings after the newest findings file at which the seat sweep leaves the quality wake (G1.13).
 * `wakeGrace` came with R-132 (A-033), `handoffPercent` with R-052 (A-034), `maxJobs` and `testLineCap` with R-062,
 * `maxOpenDecisions` with R-068, `gateCommand` with R-159, `maxReviewRounds` with R-069 and `qualityLandings` with
 * R-079, so a file of an older form reads as it did: each limit it lacks keeps its caller's default, no `testLineCap`
 * is no cap, no `maxJobs` makes a start refuse (`maxJobs`), and no `gateCommand` leaves the gate of every run not run
 * (`gateCommand`).
 */
const LIMITS = {
	prepare: duration,
	toolStall: duration,
	toolCalls: numberIn({ integer: true, min: 1 }),
	wakeGrace: duration,
	handoffPercent: numberIn({ integer: true, min: 1, max: 99 }),
	maxJobs: numberIn({ integer: true, min: 1 }),
	testLineCap: testLineCapField,
	maxOpenDecisions: numberIn({ integer: true, min: 1 }),
	maxReviewRounds: numberIn({ integer: true, min: 1 }),
	gateCommand: matching(/\S/, GATE_EXPECTED),
	qualityLandings: numberIn({ integer: true, min: 1 }),
};
/**
 * What each key of the limits file holds, one line each, which the docs' limits-file section prints with the limit of
 * the registry that gives a key its default (src/doc-sections.ts, A-084).
 */
export const LIMIT_KEY_MEANINGS: Readonly<Record<keyof typeof LIMITS | "modules", string>> = {
	prepare: "the time a job's `--prepare` command may run, in the `--timeout` form",
	toolStall: "the window of the stalled-tool rule, in the `--timeout` form",
	toolCalls: "the tool starts after which a job ends, a positive integer",
	wakeGrace: "how long a finished job's wake or an open question waits before an alert, in the `--timeout` form",
	handoffPercent: "the percent of its context window, 1 to 99, at which the coordinator's handoff reminders begin",
	maxJobs: "required: the most jobs of the project that run at once, an integer of at least 1",
	testLineCap: "the test-line cap of land: at most `lines` lines in the files below `path`; no cap without it",
	maxOpenDecisions: "the open questions of kind decision before a worker spawn refuses, a positive integer",
	maxReviewRounds: "the review rounds of a ticket before its review, repair and continue refuse, a positive integer",
	gateCommand: "the project's gate command, which `sh -c` runs at a job's tip after the ticket's Checks",
	qualityLandings: "the landings after the newest quality findings at which a quality pass is due, a positive integer",
	modules: "the module switches, one boolean per module; a module it does not set `true` is off",
};
type Duration = "prepare" | "toolStall" | "wakeGrace";
type Count = "toolCalls" | "handoffPercent" | "maxOpenDecisions" | "maxReviewRounds" | "qualityLandings";
type Readers = typeof LIMITS;
type Limits = { readonly [K in keyof Readers]?: Readers[K] extends Validator<infer T> ? T : never };
/** What the file sets: its limits, the modules it switches on, and the typed error of each entry Limen ignores. */
type ProjectLimits = {
	readonly limits: Limits;
	readonly modules: ReadonlySet<Module>;
	readonly ignored: readonly BadData[];
};

/**
 * Milliseconds for one limit: the published copy's file of the project at `root`, else `fallback`. A job's wrapper
 * gives no root, so it reads its project's, which `LIMEN_CONTEXT_ROOT` names as the project root, from which
 * `promptRoot` finds the copy (R-137 Decision 4); without either, `fallback`.
 */
export function limitMs(limit: Duration, fallback: number, root = transport("LIMEN_CONTEXT_ROOT")): number {
	return (root ? projectLimits(root).limits[limit] : undefined) ?? fallback;
}

/**
 * A count for one limit, such as the tool-start cap of a job or the coordinator's handoff percent: the published
 * copy's file of the project at `root`, by default the job's project as for `limitMs`, else `fallback`.
 */
export function limitCount(limit: Count, fallback: number, root = transport("LIMEN_CONTEXT_ROOT")): number {
	return (root ? projectLimits(root).limits[limit] : undefined) ?? fallback;
}

/**
 * The limits and the module switches the limits file of the project at `root` sets in its published copy, and the
 * typed error of each entry Limen ignores (`limitsOf`); a file that cannot be read fails, and so does a project with no
 * copy (`limitsText`).
 */
export function projectLimits(root: string): ProjectLimits {
	return limitsOf(limitsText(limitsFile(root)));
}

/**
 * What the limits file of the published copy at `copy`, the stable path of `copyRootOf`, sets, as `projectLimits` reads
 * it by the project's root: for the research account's scan, which cannot reach that root (seat/research-account.ts,
 * R-201).
 */
export function copyLimits(copy: string): ProjectLimits {
	return limitsOf(limitsText(join(copy, PROJECT_LIMITS)));
}

/**
 * What a limits file whose text is `text` sets, and the typed error of each entry Limen ignores (T-27 (2)): an invalid
 * or unknown entry is ignored on its own, a switch of the `modules` object too (`modules.group`), and a text that is
 * not a JSON object as a whole. No file (`undefined`) sets nothing, and a module no valid switch sets true is off. It
 * reads no file: `projectLimits` gives it the copy's, and `limen migrate`'s report the checkout's, to compare the two
 * (src/project/owner-drift.ts).
 */
export function limitsOf(text: string | undefined): ProjectLimits {
	if (text === undefined) {
		return { limits: {}, modules: new Set(), ignored: [] };
	}
	const fields = parseJson(PROJECT_LIMITS, text, object());
	if (fields instanceof LimenError) {
		return { limits: {}, modules: new Set(), ignored: [fields] };
	}
	const { values, ignored } = eachField(PROJECT_LIMITS, fields, { ...LIMITS, modules: object() });
	const { modules, ...limits } = values;
	if (modules === undefined) {
		return { limits, modules: new Set(), ignored };
	}
	const readers = Object.fromEntries(MODULES.map((name) => [name, boolean]));
	const switches = eachField(PROJECT_LIMITS, modules, readers, "modules");
	const on = new Set(MODULES.filter((name) => switches.values[name] === true));
	return { limits, modules: on, ignored: [...ignored, ...switches.ignored] };
}

/**
 * The job limit of the project at `root`: `maxJobs` of its published copy's limits file, which every job start reads
 * (src/job/job-slots.ts). It is a setting with no default (T-03), so a file that is missing, is no JSON object or sets
 * no valid one fails with LIMITS_FIELD (exit code 4), naming the file, the field, what it expects and how the owner
 * sets it, with the ready request for it in `next` (R-068 Change 10); a file that cannot be read fails as `limitsText`
 * says, and a project with no copy as `limitsFile` says.
 */
export function maxJobs(root: string): number {
	const text = limitsText(limitsFile(root));
	const { limits, ignored } = limitsOf(text);
	if (limits.maxJobs !== undefined) {
		return limits.maxJobs;
	}
	throw environmentError(
		"LIMITS_FIELD",
		`${noSetting(limitsFile(root), text, ignored, "maxJobs")}; every job start refuses until the owner sets maxJobs, ${MAX_JOBS_EXPECTED}, in that file through the owner channel's land-owner`,
		ownerRequest({
			need: `maxJobs, ${MAX_JOBS_EXPECTED}, set in ${PROJECT_LIMITS}`,
			without: "no job of this project starts",
			question: "How many jobs of this project may run at once (maxJobs)?",
		}),
	);
}

/**
 * Why the limits file at `file`, whose text is `text` and whose ignored entries are `ignored`, sets no `setting`: there
 * is no file, its text is no JSON object, it has no such field, or its value is refused, which the entry's message
 * names.
 */
function noSetting(
	file: string,
	text: string | undefined,
	ignored: readonly BadData[],
	setting: "maxJobs" | "gateCommand",
): string {
	if (text === undefined) {
		return `${file} does not exist`;
	}
	const refused = ignored.find(({ field }) => field === setting);
	if (refused !== undefined) {
		return `${file}: ${ignoredText(refused)}`;
	}
	return ignored.some(({ field }) => field === "") ? `${file} is no JSON object` : `${file} sets no ${setting}`;
}

/** The gate command of a project (R-159 Decision 1): the command, or why its limits file gives none. */
export type GateCommand = { readonly command: string } | { readonly missing: string };

/**
 * The gate command of the project at `root`: `gateCommand` of its published copy's limits file, which a criteria run
 * runs as `AC-gate` after the ticket's Checks. It is a setting with no default (T-03) and no part of `limen init`
 * (D-214), and a run comes after the job's end, so there is nobody for a refusal to stop: a file that is missing, is no
 * JSON object or sets no valid one gives the reason the run records, naming the file, the field, what it expects and
 * how the owner sets it (D-217, Decision 1). A file that cannot be read fails as `limitsText` says, and a project with
 * no copy as `limitsFile` says.
 */
export function gateCommand(root: string): GateCommand {
	const text = limitsText(limitsFile(root));
	const { limits, ignored } = limitsOf(text);
	if (limits.gateCommand !== undefined) {
		return { command: limits.gateCommand };
	}
	const why = noSetting(limitsFile(root), text, ignored, "gateCommand");
	return {
		missing:
			`${why}; ${GATE_SETTING}, ${GATE_EXPECTED}, such as ${GATE_EXAMPLE},` +
			" in that file through the owner channel's land-owner",
	};
}

/**
 * An entry of the limits file that `limitsOf` ignored, as its field, what Limen expects there and what the file holds,
 * without the file's path its message opens with, for a reader that names the file itself: the coordinator's context
 * message (src/runtime/context-message.ts) and LIMITS_FIELD, which names the copy's file.
 */
export function ignoredText(entry: BadData): string {
	return entry.message.slice(`${PROJECT_LIMITS}: `.length);
}

/**
 * The path of the limits file of the project at `root` in its published copy (`promptRoot`): the one file every
 * switch and limit comes from, and the one the refusals name (R-137 Change 3). With no copy it throws
 * NO_PUBLISHED_COPY (exit code 4), as a prompt's reader does, since no reader falls back to the checkout (D-181 (3)).
 */
export function limitsFile(root: string): string {
	return join(promptRoot(root), PROJECT_LIMITS);
}

/**
 * The text of the limits file `file` of a published copy, the one read of it (T-25 (1)): a project's by its root
 * (`limitsFile`), or a copy's by its path (`copyLimits`); undefined only when nothing is at its path (ENOENT) or a
 * folder of the path is a file (ENOTDIR), the one expected absence (T-01). Any other failure, such as a folder at the
 * path or no right to read it, is the environment's, LIMITS_UNREADABLE, named with the file and the way the owner
 * changes it, and the ready request for it in `next` (R-068 Change 10): a file Limen cannot read is no file that
 * switches every module off (R-044 Decision 19 F1).
 */
function limitsText(file: string): string | undefined {
	try {
		return readFileSync(file, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		throw environmentError(
			"LIMITS_UNREADABLE",
			`${file} cannot be read: ${reason}; the owner changes it through the owner channel's land-owner`,
			ownerRequest({
				need: `${PROJECT_LIMITS} readable in the published copy (${reason})`,
				without: "every reader of the limits file refuses, so no job starts",
				question: `Do you fix ${PROJECT_LIMITS} through the owner channel?`,
			}),
		);
	}
}
