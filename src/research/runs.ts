// The one module of the research state's runs (T-25 (1), D-251 (7), (10), (12), D-255, R-210): where a queued
// question's runs live and the one reader of each file of them, which the scan (seat/research-account.ts) and the
// runner (src/research/engine-run.ts) take, and R-211 and R-202 read through. A run is one engine of the research
// account on one question, `n` its number: 1 and 2 are its two researchers and 3 its judge, one after the other, each
// in the same form (R-214). The scan, which runs no model, writes a run's hand-off,
// `runs/<project id>.<folder>.<n>.json` in its state folder, and removes it once it collected the run; the runner only
// reads it (Decision 1). The runner's state folder is its own (Decision 7): a run's work folder there is named by the
// SHA-256 of its hand-off's name, never by the request's `folder`, which a job of the agents' account chooses
// (Decision 2), and is the engine's working folder; the runner writes the run's end file into it once, when its engine
// has ended and no other process of its unit is left (B8). The scan makes a question's results folder,
// `results/<project id>.<folder>/` of its own state folder, when it queues the question, and collects each run's end,
// with the route its hand-off gave it, into `<n>/end.json` there, which the agents' side reads (R-202) and no engine of
// the runner's unit can write (B7); it removes a collected run the 5-hour limit stopped when the agents' side queues
// its question again (R-216), and prunes old results folders once a day. Once a done researcher's run is
// collected, the scan's fetch (src/research/fetch.ts, R-211) makes `sources/` beside its end, once, keeps each cited
// source there as the SHA-256 hex of its key, the normal form of src/research/sources.ts, and writes the index
// `sources.json` beside it last, so the index's presence marks the fetch ended; this module alone names that folder,
// those files and the index, writes
// them, gives their paths to the judge's task (`sourcesFolder`, `sourcesIndexPath`, R-214) and reads them back for
// R-202's check (`fetchedSources`, R-199 Decision 9), and names the fetch's clones' folder of the scan's state. The
// judge's run gets no fetch: R-202 checks its citations against its researchers' (B4 (a)). Every file another account
// or an engine can write is read through the capped read of src/research/requests.ts and a boundary validator, and a
// reason names a field, never a value (A-008).
import { createHash } from "node:crypto";
import type { Stats } from "node:fs";
import { lstat, mkdir, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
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
	optional,
	parseJson,
	string,
} from "../boundary.ts";
import { testKnob } from "../config.ts";
import { FAILURE_KINDS, type FailureKind } from "../job/record.ts";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { type JobRoute, RESEARCHERS } from "../project/routes.ts";
import { JOB_ROLES } from "../runtime/roles.ts";
import { hasCode, missingPath } from "../system-error.ts";
import {
	entryThere,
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
import type { Fetched } from "./sources.ts";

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
/** The folder of a collected run's fetched sources, beside its end file (R-211). */
const SOURCES_FOLDER = "sources";
/** The index of a collected run's fetched sources, beside its end file; it is there once the fetch ended. */
const SOURCES_INDEX = "sources.json";
/** The folder of the scan's state that holds the clones of one run's fetch, removed when that fetch ends (R-211). */
const CLONES = "clones";
/** The most bytes of a fetched source the fetch keeps, and of a file of a run's sources the reader reads (T-10). */
const SOURCE_BYTES = limitValue("research-source-bytes");
/** The statuses of a source in a run's index: kept in its file, or failed with a reason. */
const SOURCE_STATUSES = ["fetched", "failed"] as const;
const INDEX_FIELDS = ["version", "sources"];
const INDEXED_FIELDS = ["form", "file", "status", "bytes", "reason"];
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
/**
 * The runs of a question's researchers, numbered from 1, one after the other, each with its own opinion (D-251 (2)):
 * one for each of the `RESEARCHERS` the routes module reads the researcher's list by (T-25).
 */
export const RESEARCHER_RUNS: readonly number[] = Array.from({ length: RESEARCHERS }, (_, index) => index + 1);
/** The run of a question's judge, after its researchers' runs, whose reports and fetched sources it reads (§6). */
export const JUDGE_RUN = RESEARCHERS + 1;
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
	"route",
];
const FAILURE_FIELDS = ["kind", "detail"];

/** A run of a question: its project's id, the question's folder name and the run's number. */
export type RunKey = { readonly project: string; readonly folder: string; readonly n: number };
/** What the scan hands the runner for one run: its role, the question and the route the scan queued the run with. */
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
 * the last non-empty assistant text of Pi's stream, null when there was none; when the run started, null for a run
 * the runner found cut (`reaped`, Decision 4), and ended; and the route its hand-off gave it, which the scan adds when
 * it collects the run, so the agents' side names it in the filed report's header (R-202), and the runner never writes.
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
	readonly route?: JobRoute;
};
/** Why a file of a run is none of its kind, in words that hold no text of the file (A-008). */
export type NoRun = NoRequest;
/**
 * A cited source's line of a run's index: its key, the normal form of src/research/sources.ts, and, when the fetch kept
 * it, its file in `sources/` and its bytes, or else the reason it failed, in Limen's words (A-008).
 */
export type IndexedSource =
	| {
			readonly form: string;
			readonly file: string;
			readonly status: "fetched";
			readonly bytes: number;
			readonly reason: null;
	  }
	| {
			readonly form: string;
			readonly file: null;
			readonly status: "failed";
			readonly bytes: null;
			readonly reason: string;
	  };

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

/** The path of the hand-off `name` in `runs/` of the scan's state, which a failure of the scan names (R-226). */
export function handOffFile(name: string): string {
	return join(researchState(), RUNS, name);
}

/** Removes the hand-off `name`, once the scan collected its run; one already gone is no failure. */
export async function removeHandOff(name: string): Promise<void> {
	await rm(handOffFile(name), { force: true });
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
	const path = handOffFile(name);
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

/**
 * Whether the work folder of the run whose hand-off's name is `name` is there, an entry of any kind not followed through
 * a link: the runner removes it only once no hand-off names it, so a run handed again before that would find the end
 * of its earlier try there (R-216).
 */
export async function hasWorkFolder(name: string): Promise<boolean> {
	return entryThere(workFolder(name));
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

/** `end`'s fields in the order the file holds them, its route last when it has one. */
function endFields(end: RunEnd): RunEnd {
	const { version, project, folder, n, role, state, failure, resetAt, report, startedAt, endedAt, route } = end;
	const fields = { version, project, folder, n, role, state, failure, resetAt, report, startedAt, endedAt };
	return route === undefined ? fields : { ...fields, route };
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

/** The folder of the collected run `run` in the scan's state, which holds its end file, its index and its sources. */
function collectedFolder(run: RunKey): string {
	return join(researchState(), RESULTS, `${run.project}.${run.folder}`, String(run.n));
}

/** The end file of the collected run `run` in the scan's state. */
export function collectedPath(run: RunKey): string {
	return join(collectedFolder(run), END);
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

/**
 * Removes the collected run `run`, its folder of `results/` whole, so the scan hands the run again (R-216): only a run
 * the 5-hour limit stopped, for which no source was fetched; one already gone is no failure.
 */
export async function removeCollected(run: RunKey): Promise<void> {
	await rm(collectedFolder(run), { recursive: true, force: true });
}

/** The results folder of the question `folder` of the project `project`, `results/<project id>.<folder>/`. */
function resultsFolder(question: Pick<RunKey, "project" | "folder">): string {
	return join(researchState(), RESULTS, `${question.project}.${question.folder}`);
}

/**
 * Makes the results folder of `question`, mode 0755, as the scan does when it queues the question's request, before it
 * removes the spool's file, so the agents' side finds the request, its refusal or this folder at every moment (R-202
 * B8 (a)).
 */
export async function makeResultsFolder(question: Pick<RunKey, "project" | "folder">): Promise<void> {
	await makeDurableFolder(resultsFolder(question), 0o755);
}

/** Whether the scan made the results folder of `question`, not followed through a link. */
export async function hasResultsFolder(question: Pick<RunKey, "project" | "folder">): Promise<boolean> {
	try {
		return (await lstat(resultsFolder(question))).isDirectory();
	} catch (error) {
		if (missingPath(error)) {
			return false;
		}
		throw error;
	}
}

/** The folders of the questions of the project `project` whose results folder the scan made, in order. */
export async function resultFolders(project: string): Promise<string[]> {
	const prefix = `${project}.`;
	return (await namesIn(join(researchState(), RESULTS)))
		.filter((name) => name.startsWith(prefix) && FOLDER.test(name.slice(prefix.length)))
		.map((name) => name.slice(prefix.length));
}

/**
 * Removes each results folder last changed before the time `before`, in milliseconds, but one of a question `queued`
 * names, `<project id>.<folder>.json`, which may still run, so no prune makes the scan hand its run 1 again (B10 (a));
 * how many it removed.
 */
export async function pruneResults(before: number, queued: ReadonlySet<string>): Promise<number> {
	const folder = join(researchState(), RESULTS);
	let removed = 0;
	for (const name of await namesIn(folder)) {
		if (!queued.has(`${name}.json`) && (await lstat(join(folder, name))).mtimeMs < before) {
			await rm(join(folder, name), { recursive: true, force: true });
			removed += 1;
		}
	}
	return removed;
}

/** The file name of the fetched source whose key is `form`: the SHA-256 hex of the key, never a text of the key. */
function sourceName(form: string): string {
	return createHash("sha256").update(form).digest("hex");
}

/**
 * The sources folder of the collected run `run`: absolute, as the scan's state folder is, so the judge's task names it
 * for the judge's engine, which reads it (src/research/engine-run.ts, D-251 (7)).
 */
export function sourcesFolder(run: RunKey): string {
	return join(collectedFolder(run), SOURCES_FOLDER);
}

/** The index of the collected run `run`'s fetched sources, absolute as `sourcesFolder` is. */
export function sourcesIndexPath(run: RunKey): string {
	return join(collectedFolder(run), SOURCES_INDEX);
}

/** Whether the collected run `run` holds its index of fetched sources, the mark that its fetch ended. */
export async function hasSourcesIndex(run: RunKey): Promise<boolean> {
	return entryThere(sourcesIndexPath(run));
}

/**
 * Makes the sources folder of the collected run `run`, mode 0755 as the collected run's, so the agents' side reads it,
 * and syncs its name: undefined once made, or, making nothing, what stands at its name, a folder an earlier fetch made
 * or anything else, not followed through a link. The folder is made once, after the engine ended, and never reused
 * (R-211 Decision 2).
 */
export async function makeSourcesFolder(run: RunKey): Promise<Stats | undefined> {
	const folder = sourcesFolder(run);
	try {
		await mkdir(folder, { mode: 0o755 });
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return await lstat(folder);
		}
		throw error;
	}
	// The folder is there, so this only syncs the run's folder, which keeps the new name through a crash.
	await makeDurableFolder(folder);
	return undefined;
}

/**
 * Keeps `bytes`, fetched for the key `form`, in the run's sources folder as the SHA-256 hex of the key: a new file of
 * mode 0644 written whole by the atomic-write module's exclusive write, which follows no link and fails with EEXIST on
 * any entry of its name, so no file is written twice or through a link (B14). Its line of the index.
 */
export async function keepSource(run: RunKey, form: string, bytes: Uint8Array): Promise<IndexedSource> {
	const file = sourceName(form);
	await atomicWrite(join(sourcesFolder(run), file), bytes, { mode: 0o644, exclusive: true });
	return { form, file, status: "fetched", bytes: bytes.byteLength, reason: null };
}

/** The index line of the key `form`, which the fetch did not keep, for `reason`. */
export function failedSource(form: string, reason: string): IndexedSource {
	return { form, file: null, status: "failed", bytes: null, reason };
}

/**
 * Writes the index of the run's fetched sources, `sources`, beside its end file: a new file of mode 0644, written
 * whole and once, last of the fetch, so its presence marks the fetch ended (R-211 Change 1).
 */
export async function writeSourcesIndex(run: RunKey, sources: readonly IndexedSource[]): Promise<void> {
	const lines = sources.map(({ form, file, status, bytes, reason }) => ({ form, file, status, bytes, reason }));
	const text = jsonText({ version: VERSION, sources: lines });
	await atomicWrite(sourcesIndexPath(run), text, { mode: 0o644, exclusive: true });
}

/**
 * The fetched sources of the collected run `run` as R-202's check reads them (`checkCitation`, R-199 Decision 9): a key
 * the index names `fetched` gives its file's text, read without following a link and within `SOURCE_BYTES`; any other
 * key gives none, and so does every key of a run whose index is missing, does not read, or names a file that is not
 * its key's, and a key whose file is missing, a link, of another kind or larger (R-211 Change 2).
 */
export async function fetchedSources(run: RunKey): Promise<Fetched> {
	const texts = new Map<string, string>();
	for (const source of (await readSourcesIndex(run)) ?? []) {
		const text = source.file === null ? undefined : await sourceFileText(join(sourcesFolder(run), source.file));
		if (text !== undefined) {
			texts.set(source.form, text);
		}
	}
	return (form) => texts.get(form);
}

/** The lines of the run's index; undefined when it is missing, does not read, or names a file that is not its key's. */
async function readSourcesIndex(run: RunKey): Promise<IndexedSource[] | undefined> {
	const path = sourcesIndexPath(run);
	const text = await sourceFileText(path);
	if (text === undefined) {
		return undefined;
	}
	const index = parseJson(path, text, indexOf);
	if (index instanceof LimenError) {
		return undefined;
	}
	return index.every((source) => source.file === null || source.file === sourceName(source.form)) ? index : undefined;
}

/**
 * The text of the file of a run's sources at `path`, its index or a kept source, through the capped read within
 * `SOURCE_BYTES`; undefined when it is missing, a link, of another kind or larger.
 */
async function sourceFileText(path: string): Promise<string | undefined> {
	try {
		const text = await researchFileText(path, SOURCE_BYTES, "a file of a run's sources");
		return typeof text === "string" ? text : undefined;
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** The folder of the scan's state that holds the clones of one run's fetch, removed when that fetch ends (R-211). */
export function clonesFolder(): string {
	return join(researchState(), CLONES);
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
	const route = optional(queuedRouteOf)(fields.get("route"), at(field, "route"));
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
		...(route === undefined ? {} : { route }),
	};
}

/** The validator of a run's index of fetched sources: its version and its lines. */
function indexOf(value: unknown, field: string): IndexedSource[] {
	const fields = object(INDEX_FIELDS)(value, field);
	oneOf([VERSION])(fields.get("version"), at(field, "version"));
	return arrayOf(indexedSourceOf)(fields.get("sources"), at(field, "sources"));
}

/** The validator of a line of the index: a key `fetched` with its file and bytes, or `failed` with its reason. */
function indexedSourceOf(value: unknown, field: string): IndexedSource {
	const fields = object(INDEXED_FIELDS)(value, field);
	const form = string(fields.get("form"), at(field, "form"));
	const none = oneOf([null]);
	if (oneOf(SOURCE_STATUSES)(fields.get("status"), at(field, "status")) === "fetched") {
		return {
			form,
			file: string(fields.get("file"), at(field, "file")),
			status: "fetched",
			bytes: numberIn({ integer: true, min: 0 })(fields.get("bytes"), at(field, "bytes")),
			reason: none(fields.get("reason"), at(field, "reason")),
		};
	}
	return {
		form,
		file: none(fields.get("file"), at(field, "file")),
		status: "failed",
		bytes: none(fields.get("bytes"), at(field, "bytes")),
		reason: string(fields.get("reason"), at(field, "reason")),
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
