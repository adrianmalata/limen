// The one module of the research state's runs (T-25 (1), D-251 (7), (10), (12), D-255, R-210): where a queued
// question's runs live and the one reader of each file of them, which the scan (seat/research-account.ts) and the
// runner (src/research/engine-run.ts) take, and R-211 and R-202 read through. A run is one engine of the research
// account on one question, `n` its number: 1 and 2 are its two researchers, one after the other, and R-202 adds the
// judge in the same form. The scan, which runs no model, writes a run's hand-off, `runs/<project id>.<folder>.<n>.json`
// in its state folder, and removes it once it collected the run; the runner only reads it (Decision 1). The runner's
// state folder is its own (Decision 7): a run's work folder there is named by the SHA-256 of its hand-off's name, never
// by the request's `folder`, which a job of the agents' account chooses (Decision 2), and is the engine's working
// folder; the runner writes the run's end file into it once, when its engine has ended and no other process of its unit
// is left (B8). The scan collects that end into `results/<project id>.<folder>/<n>/end.json` of its own state folder,
// which the agents' side reads (R-202) and no engine of the runner's unit can write (B7). Every file another account or
// an engine can write is read through the capped read of src/research/requests.ts and a boundary validator, and a
// reason names a field, never a value (A-008).
import { createHash } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import { at, isoTime, matching, nullOr, numberIn, object, oneOf, parseJson, string } from "../boundary.ts";
import { testKnob } from "../config.ts";
import { FAILURE_KINDS, type FailureKind } from "../job/record.ts";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import type { JobRoute } from "../project/routes.ts";
import { JOB_ROLES } from "../runtime/roles.ts";
import { hasCode, missingPath } from "../system-error.ts";
import {
	FOLDER,
	FOLDER_EXPECTED,
	jsonText,
	type NoRequest,
	PROJECT,
	PROJECT_EXPECTED,
	queuedRouteOf,
	ROUTE_PATHS,
	refusedField,
	researchFileText,
	researchState,
} from "./requests.ts";

/** The name of the runner's state folder in `/var/lib`, its unit's `StateDirectory=` (Decision 7). */
export const RESEARCH_RUN_NAME = "limen-research-run";
/** The runner's state folder on the seat. */
const RESEARCH_RUN = `/var/lib/${RESEARCH_RUN_NAME}`;
/** The folder of the scan's state that holds the hand-offs. */
const RUNS = "runs";
/** The folder of the runner's state that holds the work folders. */
const WORK = "work";
/** The folder of the scan's state that holds the collected runs, which the agents' side reads (R-202). */
const RESULTS = "results";
/** The end file's name, in a work folder and in a collected run's folder. */
const END = "end.json";
/** The version of a hand-off and of an end file; a field added later is optional for this version. */
const VERSION = 1;
/**
 * The most bytes of a run's end file, which the engine's unit can write, and of a hand-off, which holds a request's
 * question: the reader reads no more (T-10).
 */
const RUN_FILE_BYTES = limitValue("research-end-bytes");
/** The roles of a run: those of the role table whose module is research (src/runtime/roles.ts, D-251 (13)). */
export const RESEARCH_ROLES: readonly string[] = JOB_ROLES.filter((role) => role.module === "research").map(
	(role) => role.name,
);
/** How a run ends: `done` with its report, or `failed` with its failure (A-016 (1)). */
const END_STATES = ["done", "failed"] as const;
/** A hand-off's name: `<project id>.<folder>.<n>.json`, `n` a run's number from 1. */
const HANDOFF_NAME = new RegExp(
	`^(${PROJECT.source.slice(1, -1)})\\.(${FOLDER.source.slice(1, -1)})\\.([1-9][0-9]{0,8})\\.json$`,
);
const HANDOFF_FIELDS = ["version", "project", "folder", "n", "role", "question", "route"];
const END_FIELDS = [
	"version",
	"project",
	"folder",
	"n",
	"role",
	"state",
	"failure",
	"resetAt",
	"report",
	"startedAt",
	"endedAt",
];
const FAILURE_FIELDS = ["kind", "detail"];

/** A run of a question: its project's id, the question's folder name and the run's number. */
export type RunKey = { readonly project: string; readonly folder: string; readonly n: number };
/** What the scan hands the runner for one run: the question and the researcher route the scan queued it with. */
export type HandOff = RunKey & {
	readonly version: typeof VERSION;
	readonly role: string;
	readonly question: string;
	readonly route: JobRoute;
};
/** Why a run failed: its kind, which the runner's detector set, and the detail. */
export type RunFailure = { readonly kind: FailureKind; readonly detail: string };
/**
 * A run's end as the runner writes it once into its work folder and the scan collects it: `done` with no failure, or
 * `failed` with one; the reset time only of a `quota` failure, from the engine's result alone (A-016 (1)); the report,
 * the last non-empty assistant text of Pi's stream, null when there was none; and when the run started, null for a run
 * the runner found cut (`reaped`, Decision 4), and ended.
 */
export type RunEnd = RunKey & {
	readonly version: typeof VERSION;
	readonly role: string;
	readonly state: (typeof END_STATES)[number];
	readonly failure: RunFailure | null;
	readonly resetAt: string | null;
	readonly report: string | null;
	readonly startedAt: string | null;
	readonly endedAt: string;
};
/** Why a file of a run is none of its kind, in words that hold no text of the file (A-008). */
export type NoRun = NoRequest;

/** The runner's state folder: the seat's, or in test mode the folder the knob LIMEN_RESEARCH_RUN names. */
export function runState(): string {
	return testKnob("LIMEN_RESEARCH_RUN") ?? RESEARCH_RUN;
}

/** The empty folder of the runner's state that a run's engine takes as its home (B10). */
export function runHome(): string {
	return join(runState(), "home");
}

/** The folder of the runner's state that holds the research account's Claude login, `CLAUDE_CONFIG_DIR` (B11). */
export function claudeFolder(): string {
	return join(runState(), "claude");
}

/** The name of the hand-off of `run`: `<project id>.<folder>.<n>.json`. */
export function handOffName(run: RunKey): string {
	return `${run.project}.${run.folder}.${run.n}.json`;
}

/** The run a hand-off's name `name` names; undefined for a name of another form. */
export function runOfName(name: string): RunKey | undefined {
	const found = HANDOFF_NAME.exec(name);
	const [, project, folder, n] = found ?? [];
	return project === undefined || folder === undefined || n === undefined
		? undefined
		: { project, folder, n: Number(n) };
}

/** How a journal line names `run`: by its number and its project's id, never by the question or its folder. */
export function runWords(run: RunKey): string {
	return `run ${run.n} of a question of project ${run.project}`;
}

/** The names of entries of `folder`, sorted; none while it is not there. */
async function namesIn(folder: string): Promise<string[]> {
	try {
		return (await readdir(folder)).sort();
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}

/** The hand-offs' names in the scan's state, in name order; a name of another form is no hand-off. */
export async function handOffNames(): Promise<string[]> {
	return (await namesIn(join(researchState(), RUNS))).filter((name) => runOfName(name) !== undefined);
}

/**
 * Writes `handOff` into `runs/` of the scan's state, a new file of mode 0600 in a folder of mode 0700, made when it is
 * missing: a hand-off is never replaced, since the runner may have started its run.
 */
export async function writeHandOff(handOff: HandOff): Promise<void> {
	const folder = join(researchState(), RUNS);
	await makeDurableFolder(folder, 0o700);
	const { version, project, folder: name, n, role, question, route } = handOff;
	const written = { version, project, folder: name, n, role, question, route };
	await atomicWrite(join(folder, handOffName(handOff)), jsonText(written), { mode: 0o600, exclusive: true });
}

/** Removes the hand-off `name`, once the scan collected its run; one already gone is no failure. */
export async function removeHandOff(name: string): Promise<void> {
	await rm(join(researchState(), RUNS, name), { force: true });
}

/**
 * The hand-off `name` of the scan's state, or why it is none: its capped text through the boundary validator, whose
 * project, folder and number are its name's; undefined when it is not there.
 */
export async function readHandOff(name: string): Promise<HandOff | NoRun | undefined> {
	const run = runOfName(name);
	if (run === undefined) {
		return { why: "a name that is not <project id>.<folder>.<n>.json" };
	}
	const path = join(researchState(), RUNS, name);
	const text = await runFileText(path, "a hand-off");
	if (text === undefined || typeof text !== "string") {
		return text;
	}
	const handOff = parseJson(path, text, handOffOf);
	if (handOff instanceof LimenError) {
		return { why: refusedField(handOff, [...HANDOFF_FIELDS, ...ROUTE_PATHS], "a hand-off") };
	}
	return sameRun(handOff, run) ? handOff : { why: "a hand-off whose project, folder or n is not its name's" };
}

/** The text of the run file `path` through the capped read, or why it is none; undefined when it is not there. */
async function runFileText(path: string, noun: string): Promise<string | NoRun | undefined> {
	try {
		return await researchFileText(path, RUN_FILE_BYTES, noun);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** Whether `one` and `other` are the same run. */
function sameRun(one: RunKey, other: RunKey): boolean {
	return one.project === other.project && one.folder === other.folder && one.n === other.n;
}

/** The work folders' root in the runner's state. */
export function workRoot(): string {
	return join(runState(), WORK);
}

/** The work folder of the run whose hand-off's name is `name`: the SHA-256 of that name in hex (Decision 2). */
export function workFolder(name: string): string {
	return join(workRoot(), createHash("sha256").update(name).digest("hex"));
}

/** The names of the entries of the work folders' root, sorted; none while it is not there. */
export async function workFolderNames(): Promise<string[]> {
	return namesIn(workRoot());
}

/** The end file of the work folder `work`. */
export function endPath(work: string): string {
	return join(work, END);
}

/**
 * Writes `end` as the end file of the work folder `work`, once: a new file of mode 0600, so the end of a run that its
 * engine wrote first is never replaced. Returns false, writing nothing, when a file of the name is there.
 */
export async function writeEnd(work: string, end: RunEnd): Promise<boolean> {
	try {
		await atomicWrite(endPath(work), jsonText(endFields(end)), { mode: 0o600, exclusive: true });
		return true;
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
}

/** `end`'s fields in the order the file holds them. */
function endFields(end: RunEnd): RunEnd {
	const { version, project, folder, n, role, state, failure, resetAt, report, startedAt, endedAt } = end;
	return { version, project, folder, n, role, state, failure, resetAt, report, startedAt, endedAt };
}

/**
 * The end file at `path` of the run `run`, or why it is none: its capped text through the boundary validator, whose
 * project, folder and number are the run's, whose state and failure agree and which holds a reset time only for a
 * `quota` failure; undefined when it is not there. The runner's engine can write its work folder, so an end it wrote
 * first reads too, and the reader takes it only for what it is (the ticket's Risk).
 */
export async function readEnd(path: string, run: RunKey): Promise<RunEnd | NoRun | undefined> {
	const text = await runFileText(path, "an end file");
	if (text === undefined || typeof text !== "string") {
		return text;
	}
	const end = parseJson(path, text, endOf);
	if (end instanceof LimenError) {
		return {
			why: refusedField(end, [...END_FIELDS, ...FAILURE_FIELDS.map((name) => at("failure", name))], "an end file"),
		};
	}
	if (!sameRun(end, run)) {
		return { why: "an end file whose project, folder or n is not its run's" };
	}
	if ((end.state === "done") !== (end.failure === null)) {
		return { why: "an end file whose state and failure do not agree" };
	}
	if (end.resetAt !== null && end.failure?.kind !== "quota") {
		return { why: "an end file with a resetAt and no quota failure" };
	}
	return end;
}

/** The end file of the collected run `run` in the scan's state. */
export function collectedPath(run: RunKey): string {
	return join(researchState(), RESULTS, `${run.project}.${run.folder}`, String(run.n), END);
}

/** The collected run `run`, or why its file is none; undefined while the scan has not collected it. */
export async function readCollected(run: RunKey): Promise<RunEnd | NoRun | undefined> {
	return readEnd(collectedPath(run), run);
}

/**
 * Writes `end` as its run's collected run, `results/<project id>.<folder>/<n>/end.json` of the scan's state: a new file
 * of mode 0644 in folders of mode 0755, as `refused/`, so the agents' side reads it (R-202); a collected run is never
 * replaced.
 */
export async function collectRun(end: RunEnd): Promise<void> {
	const path = collectedPath(end);
	await makeDurableFolder(join(path, ".."), 0o755);
	await atomicWrite(path, jsonText(endFields(end)), { mode: 0o644, exclusive: true });
}

/** A run's fields of a hand-off or an end file at `field`. */
function runKeyOf(fields: ReadonlyMap<string, unknown>, field: string): RunKey {
	return {
		project: matching(PROJECT, PROJECT_EXPECTED)(fields.get("project"), at(field, "project")),
		folder: matching(FOLDER, FOLDER_EXPECTED)(fields.get("folder"), at(field, "folder")),
		n: numberIn({ integer: true, min: 1 })(fields.get("n"), at(field, "n")),
	};
}

/** The validator of a hand-off (src/boundary.ts, T-27 (2)). */
function handOffOf(value: unknown, field: string): HandOff {
	const fields = object(HANDOFF_FIELDS)(value, field);
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		...runKeyOf(fields, field),
		role: oneOf(RESEARCH_ROLES)(fields.get("role"), at(field, "role")),
		question: string(fields.get("question"), at(field, "question")),
		route: queuedRouteOf(fields.get("route"), at(field, "route")),
	};
}

/** The validator of an end file. */
function endOf(value: unknown, field: string): RunEnd {
	const fields = object(END_FIELDS)(value, field);
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		...runKeyOf(fields, field),
		role: oneOf(RESEARCH_ROLES)(fields.get("role"), at(field, "role")),
		state: oneOf(END_STATES)(fields.get("state"), at(field, "state")),
		failure: nullOr(runFailureOf)(fields.get("failure"), at(field, "failure")),
		resetAt: nullOr(isoTime)(fields.get("resetAt"), at(field, "resetAt")),
		report: nullOr(string)(fields.get("report"), at(field, "report")),
		startedAt: nullOr(isoTime)(fields.get("startedAt"), at(field, "startedAt")),
		endedAt: isoTime(fields.get("endedAt"), at(field, "endedAt")),
	};
}

/** The validator of a run's failure: a kind of A-016 (1) and its detail. */
function runFailureOf(value: unknown, field: string): RunFailure {
	const fields = object(FAILURE_FIELDS)(value, field);
	return {
		kind: oneOf(FAILURE_KINDS)(fields.get("kind"), at(field, "kind")),
		detail: string(fields.get("detail"), at(field, "detail")),
	};
}
