// The one module of a research question's files (T-25 (1), D-251 (3), (7), R-200 Change 5, R-201 Change 3). A
// question's folder name is `<YYYY-MM-DD>-<slug>`: the submit's local date and the slug of its words without its URLs,
// cut at a word within the registry's length, or `question` when it has no such word; a name that a question of the
// project or a folder of its `spec/research/` holds takes `-2`, `-3`, … (R-200 Decision 10 (2)). The agents' side keeps
// the question's record, `.limen/research/<folder>.json` in the project, which holds its job slot while it is `queued`
// (D-251 (10)), since the spool's request leaves the spool when the research account's scan takes it
// (seat/research-account.ts, R-200 Decision 8); the seat sweep's research step ends it `done`, `refused` or `failed`,
// each of which frees the slot, and writes on it the files it filed on main, `report-1.md`, `report-2.md` and
// `judgment.md` of `spec/research/<folder>/`, and a filing that waits, with its reason (src/runtime/research-step.ts,
// R-202), and the wait after the 5-hour limit stopped a run, for which it writes the spool's request again (R-216);
// the coordinator's hook reads an ended record and a refusal through this module's validators for the header of
// the question's wake (src/project/project-wake.ts, R-215). The request, `<spool>/<project id>.<folder>.json`, names
// the project's id first, so two projects' questions of one name never collide. The spool is a folder outside every
// home, a constant with the test knob LIMEN_RESEARCH_SPOOL (T-03), which root's install makes the research account's.
// The scan reads each request through `readSpoolRequest`, which follows no link, since a job of the agents' account
// can write the spool, and writes it whole with the routes of its runs into `queue/` of the research account's state
// folder, or its refusal into `refused/` there, where the agents' side reads it (R-202); that folder is a constant with
// the test knob LIMEN_RESEARCH_STATE. The scan reads a queued request back through `readQueuedRequest` when it hands the
// question's runs to the runner (src/research/runs.ts, R-210), removes it once the question has no run left, and
// prunes old refusals once a day (R-202 B10 (a)); a spool request for a question `queue/` holds never replaces it, and
// either re-queues a run the 5-hour limit stopped or goes as a duplicate (`isQueued`, R-216); every file of the
// research account that another account or an engine can write is read through the one capped read,
// `researchFileText`, and whether an entry of the research state is there is the one check `entryThere`, which
// src/research/runs.ts and src/research/engine-run.ts take too (T-25 (1)). Every file is written whole through the
// atomic-write module; the submit writes the record first, and a request that fails removes the record again, so no
// failed submit holds a slot (R-200 Decision 10 (9)).
import { constants, existsSync, readdirSync, readFileSync, type Stats } from "node:fs";
import { type FileHandle, lstat, open, readdir, readFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	type BadData,
	boolean,
	either,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	optional,
	parseJson,
	refusedValue,
	string,
	type Validator,
} from "../boundary.ts";
import { testKnob } from "../config.ts";
import { SHA1_ID } from "../git-names.ts";
import { FAILURE_KINDS, type FailureKind } from "../job/record.ts";
import { limitValue } from "../limit-registry.ts";
import { cleanedUp } from "../operation.ts";
import { LimenError } from "../outcome.ts";
import { RESEARCH_FILES, type ResearchFile, researchPath } from "../project/coverage-rule.ts";
import { type JobRoute, RESEARCHERS, type ResearchRoutes } from "../project/routes.ts";
import { coordinatorId } from "../runtime/coordinator-session.ts";
import { hasCode, missingPath } from "../system-error.ts";
import { slugOf } from "../word-cut.ts";
import { withoutUrls } from "./sources.ts";

/** The spool folder on the seat, where a question's request waits for the research account (D-251 (7)). */
export const RESEARCH_SPOOL = "/var/spool/limen-research";
/** The name of the research account's state folder in `/var/lib`, the scan's `StateDirectory=` (R-201 Decision 3). */
export const RESEARCH_STATE_NAME = "limen-research";
/** The research account's state folder on the seat. */
const RESEARCH_STATE = `/var/lib/${RESEARCH_STATE_NAME}`;
/** The folder of the state that holds each request the scan passed, which only the research account reads. */
const QUEUE = "queue";
/** The folder of the state that holds each request the scan refused, which the agents' side reads (R-202). */
const REFUSED = "refused";
/** The longest slug of a question's folder name, cut at a word (T-10). */
const SLUG_CHARACTERS = limitValue("research-slug-characters");
/** The most bytes of a request in the spool: the submit writes none so large (T-10, R-201 Decision 2). */
const REQUEST_BYTES = limitValue("research-request-bytes");
/**
 * How the research account opens a file another account or an engine can write: to read only, never through a link
 * (ELOOP), and never waiting on a FIFO.
 */
const RESEARCH_READ = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
/** The slug of a question with no word outside its URLs. */
const NO_WORDS = "question";
/** The version of a question's record and of its request; a field added later is optional for this version. */
const VERSION = 1;
/**
 * The states of a question's record: `queued` from its submit, the one that holds its slot; `done` once its judgment
 * is filed, `refused` by the scan, and `failed`, each of which ends it (D-251 (10), R-202 B7).
 */
const STATES = ["queued", "done", "refused", "failed"] as const;
export type QuestionState = (typeof STATES)[number];
/**
 * Why a question failed beside a run's kinds (A-016 (1)): its request was lost before the scan took it (B8 (a)), and
 * its project's research module is off (B9 (a)).
 */
export const QUESTION_FAILURE_KINDS = [...FAILURE_KINDS, "request-lost", "module-off"] as const;
export type QuestionFailureKind = (typeof QUESTION_FAILURE_KINDS)[number];
/**
 * What each of a question's own failure kinds means, one line each, beside a run's (`FAILURE_KIND_MEANINGS`), which the
 * docs' failure-kind section prints (src/doc-sections.ts, A-084).
 */
export const QUESTION_FAILURE_MEANINGS: Readonly<Record<Exclude<QuestionFailureKind, FailureKind>, string>> = {
	"request-lost": "a research question's request was lost before the research account's scan took it",
	"module-off": "the research module was off in the question's project when the seat sweep settled the question",
};
/**
 * A question's folder name as a record holds it: lower-case letters and digits joined by single `-`, the form of
 * `<YYYY-MM-DD>-<slug>`, whose date the job id's module alone writes as a pattern (T-25 (2)); the record's file name
 * must equal it.
 */
export const FOLDER = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const FOLDER_EXPECTED = "a question's folder name, <YYYY-MM-DD>-<slug>, of lower-case letters and digits";
/** A project's id, as `coordinatorId` makes it. */
export const PROJECT = /^[0-9a-f]{12}$/;
export const PROJECT_EXPECTED = "a project's id, 12 hexadecimal digits";
/** A request's name in the spool, `<project id>.<folder>.json`, of the two forms above. */
const REQUEST_NAME = new RegExp(`^${PROJECT.source.slice(1, -1)}\\.${FOLDER.source.slice(1, -1)}\\.json$`);
const RECORD_FIELDS = [
	"version",
	"folder",
	"question",
	"submitted",
	"session",
	"state",
	"filed",
	"pending",
	"judgment",
	"refusal",
	"failure",
	"quota",
];
/** The fields of a question's wait after the 5-hour limit (R-216). */
const QUOTA_FIELDS = ["run", "endedAt", "resetAt", "resumes", "due", "requeued"];
const REQUEST_FIELDS = ["version", "project", "root", "folder", "question"];
/** The fields of a route as the scan writes it, and their paths inside a file's `route`. */
const ROUTE_FIELDS = ["provider", "model", "thinking", "timeout"];
export const ROUTE_PATHS: readonly string[] = ROUTE_FIELDS.map((name) => at("route", name));
/**
 * How many routes a queued request holds, one for each run of its question: its researchers', `RESEARCHERS` of them,
 * as the routes module reads the researcher's list (T-25), then its judge's.
 */
const QUEUED_ROUTES = RESEARCHERS + 1;
/** The fields of a queued request, and the paths inside its `routes` of each of its runs' routes. */
const QUEUED_FIELDS = [...REQUEST_FIELDS, "routes"];
const QUEUED_PATHS: readonly string[] = [
	...QUEUED_FIELDS,
	...Array.from({ length: QUEUED_ROUTES }, (_, index) => {
		const route = at("routes", String(index));
		return [route, ...ROUTE_FIELDS.map((name) => at(route, name))];
	}).flat(),
];

/** A file of a question that the research step filed on main: its path and the commit that added it. */
export type FiledFile = { readonly path: string; readonly commit: string };
/** A file of a question whose filing waits, and why its last try failed, Limen's message with its code (B6 (i)). */
export type PendingFile = { readonly file: ResearchFile; readonly reason: string };
/**
 * What the filed judgment of a question counts (T-35 Check, B13): its open divergences, those it holds open and those
 * it resolved with a citation code does not prove; or, for a judgment that is no synthesis, the line that breaks it, or
 * no line when it holds no divergence line (A-113), a form only R-217's Limen writes.
 */
export type JudgmentCount =
	| { readonly open: number; readonly line: null }
	| { readonly open: null; readonly line: number }
	| { readonly open: null; readonly line: null };
/** Why a question failed: the kind and the detail. */
export type QuestionFailure = { readonly kind: QuestionFailureKind; readonly detail: string };
/**
 * A question's wait after the 5-hour limit stopped one of its runs (R-216): the run, and the end time of its collected
 * end, which tell that end from a later end of the same run; the reset that end holds, from the engine's result alone
 * (A-016 (1)), or null; the resumes of the question so far, each a request the research step wrote again; when the
 * next is due, 5 minutes after that reset, or after the reset of the shared usage reading when the end holds none
 * (A-016 (4)), null while neither is known; and whether the request for this end is written.
 */
export type QuotaWait = {
	readonly run: number;
	readonly endedAt: string;
	readonly resetAt: string | null;
	readonly resumes: number;
	readonly due: string | null;
	readonly requeued: boolean;
};

/**
 * The record of a question on the agents' side, `.limen/research/<folder>.json` of its project. The fields after
 * `state` are R-202's, each absent until the research step writes it: `filed`, the files on main in their order;
 * `pending`, the file whose filing waits; `judgment`, `refusal` and `failure`, which `done`, `refused` and `failed`
 * hold, each alone; and R-216's `quota`, the last wait after the 5-hour limit, which stays with its count of resumes
 * once the run goes on, so the count holds for the whole question.
 */
export type QuestionRecord = {
	readonly version: typeof VERSION;
	readonly folder: string;
	readonly question: string;
	/** When the coordinator submitted it, as an ISO time. */
	readonly submitted: string;
	/** The coordinator's newest Pi session that its registration lists, or null when it lists none. */
	readonly session: string | null;
	readonly state: QuestionState;
	readonly filed?: readonly FiledFile[];
	readonly pending?: PendingFile;
	readonly judgment?: JudgmentCount;
	readonly refusal?: RequestRefusal;
	readonly failure?: QuestionFailure;
	readonly quota?: QuotaWait;
};

/**
 * What a submit queues: the project's root and id, the question's folder name, its text and the coordinator's
 * session.
 */
export type Queued = {
	readonly root: string;
	readonly project: string;
	readonly folder: string;
	readonly question: string;
	readonly session: string | null;
};

/** A question's request as the spool holds it: the project's id and root, the question's folder name and its text. */
export type QuestionRequest = {
	readonly version: typeof VERSION;
	readonly project: string;
	readonly root: string;
	readonly folder: string;
	readonly question: string;
};

/** Why a file of the research account is none of its kind, in words that hold no text of the file (A-008). */
export type NoRequest = { readonly why: string };

/**
 * A request as `queue/` holds it: the request whole and the routes of its runs from its project's published copy, in
 * run order, the two researchers' and the judge's (src/project/routes.ts, `copyResearchRoutes`).
 */
export type QueuedRequest = QuestionRequest & { readonly routes: ResearchRoutes };

/** The scan's refusal of a request: a refusal's code and its message, neither of which holds the question's text. */
export type RequestRefusal = { readonly code: string; readonly message: string };

/** The spool folder: the seat's, or in test mode the folder the knob LIMEN_RESEARCH_SPOOL names. */
export function spoolFolder(): string {
	return testKnob("LIMEN_RESEARCH_SPOOL") ?? RESEARCH_SPOOL;
}

/** The research account's state folder: the seat's, or in test mode the folder the knob LIMEN_RESEARCH_STATE names. */
export function researchState(): string {
	return testKnob("LIMEN_RESEARCH_STATE") ?? RESEARCH_STATE;
}

/**
 * The name of the file of `request` in the spool, in the queue and among the refusals: `<project id>.<folder>.json`.
 */
function requestName(request: Pick<QuestionRequest, "project" | "folder">): string {
	return `${request.project}.${request.folder}.json`;
}

/** The folder of the question records of the project at `root`. */
function recordsFolder(root: string): string {
	return join(root, ".limen", "research");
}

/**
 * The slug of `question`'s folder name: the slug of its words without its URLs (R-200 Decision 7), its words taken in
 * their order while the slug stays within `SLUG_CHARACTERS`, a first word longer than that cut there; `question` when
 * it has no word.
 */
function questionSlug(question: string): string {
	const [first, ...rest] = slugOf(withoutUrls(question)).split("-");
	if (first === undefined || first === "") {
		return NO_WORDS;
	}
	let slug = first.slice(0, SLUG_CHARACTERS);
	for (const word of rest) {
		if (slug.length + 1 + word.length > SLUG_CHARACTERS) {
			break;
		}
		slug = `${slug}-${word}`;
	}
	return slug;
}

/**
 * The folder name of `question` submitted on the local day `day` (`YYYY-MM-DD`) in the project at `root`:
 * `<day>-<slug>`, or with `-2`, `-3`, … the first that no record of the project's questions and no folder of its
 * `spec/research/` holds.
 */
export function questionFolder(root: string, question: string, day: string): string {
	const base = `${day}-${questionSlug(question)}`;
	let name = base;
	for (let number = 2; taken(root, name); number += 1) {
		name = `${base}-${number}`;
	}
	return name;
}

/** Whether a record of the project at `root` or a folder of its `spec/research/` holds the name `name`. */
function taken(root: string, name: string): boolean {
	return existsSync(join(recordsFolder(root), `${name}.json`)) || existsSync(join(root, "spec", "research", name));
}

/**
 * The questions of the project at `root` that hold a job slot, those `queued`, in the order of their names; none while
 * it has no record (`questionRecords`).
 */
export function queuedQuestions(root: string): QuestionRecord[] {
	return questionRecords(root).filter((record) => record.state === "queued");
}

/**
 * Every question's record of the project at `root`, in the order of their names; none while it has none. A record that
 * is no question's, or whose folder is not its file's name, throws BAD_DATA (T-27 (2)); any other failed read is the
 * file system's.
 */
export function questionRecords(root: string): QuestionRecord[] {
	const folder = recordsFolder(root);
	let names: string[];
	try {
		names = readdirSync(folder);
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
	return names
		.filter((name) => name.endsWith(".json"))
		.sort()
		.map((name) => questionRecord(join(folder, name), name.slice(0, -".json".length)));
}

/** The file of the record of the question `folder` of the project at `root`, `.limen/research/<folder>.json`. */
export function questionRecordFile(root: string, folder: string): string {
	return join(recordsFolder(root), `${folder}.json`);
}

/** The record of the question `folder` of the project at `root`; undefined while it has none. */
export function readQuestion(root: string, folder: string): QuestionRecord | undefined {
	const file = questionRecordFile(root, folder);
	return existsSync(file) ? questionRecord(file, folder) : undefined;
}

/** Writes `record` whole over the record of its question in the project at `root` (the research step, R-202). */
export async function writeQuestion(root: string, record: QuestionRecord): Promise<void> {
	await atomicWrite(questionRecordFile(root, record.folder), jsonText(record));
}

/** The ending field each state after `queued` holds, and no other state: how the question ended (B7). */
const ENDING: ReadonlyArray<readonly [QuestionState, "judgment" | "refusal" | "failure"]> = [
	["done", "judgment"],
	["refused", "refusal"],
	["failed", "failure"],
];

/** The record in `file`, whose name is `name`, as `questionRecordIn` takes its text. */
function questionRecord(file: string, name: string): QuestionRecord {
	return questionRecordIn(file, name, readFileSync(file, "utf8"));
}

/**
 * The record that `text`, the text of the record file `file` whose name is `name`, holds: the one validator of a
 * question's record (T-27 (2)), for a reader that reads the file itself too, as the coordinator's hook reads it with no
 * wait for a research wake's header (src/project/project-wake.ts, R-215). BAD_DATA for a text that is no record, names
 * another folder, or holds an ending field its state does not, or lacks the one its state does (`ENDING`).
 */
export function questionRecordIn(file: string, name: string, text: string): QuestionRecord {
	const record = questionRecordOrDamage(file, name, text);
	if (record instanceof LimenError) {
		throw record;
	}
	return record;
}

/**
 * `questionRecordIn` with its BAD_DATA given as a value, for the coordinator's hook, whose research wake has no header
 * while the record does not read (src/project/project-wake.ts, R-215).
 */
export function questionRecordOrDamage(file: string, name: string, text: string): QuestionRecord | BadData {
	const record = parseJson(file, text, recordOf);
	if (record instanceof LimenError) {
		return record;
	}
	if (record.folder !== name) {
		return refusedValue(file, { field: "folder", expected: `the name of its file, ${name}`, got: record.folder });
	}
	for (const [state, field] of ENDING) {
		const value = record[field];
		if ((value === undefined) === (record.state === state)) {
			const expected = record.state === state ? `a ${field} in state ${state}` : `no ${field} in state ${record.state}`;
			return refusedValue(file, { field, expected, got: value });
		}
	}
	return record;
}

/**
 * The validator of a question's record (src/boundary.ts, T-27 (2)): R-200's six fields, then R-202's and R-216's, each
 * optional; which ending field a state holds is `questionRecord`'s to check.
 */
function recordOf(value: unknown, field: string): QuestionRecord {
	const fields = object(RECORD_FIELDS)(value, field);
	const folder = matching(FOLDER, FOLDER_EXPECTED)(fields.get("folder"), at(field, "folder"));
	const read = <T>(name: string, validator: Validator<T>) => optional(validator)(fields.get(name), at(field, name));
	const filed = read("filed", arrayOf(filedOf(folder)));
	const pending = read("pending", pendingOf);
	const judgment = read("judgment", either(countOf, either(noLineOf, brokenOf)));
	const refusal = read("refusal", refusalOf);
	const failure = read("failure", questionFailureOf);
	const quota = read("quota", quotaWaitOf);
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		folder,
		question: string(fields.get("question"), at(field, "question")),
		submitted: isoTime(fields.get("submitted"), at(field, "submitted")),
		session: nullOr(string)(fields.get("session"), at(field, "session")),
		state: oneOf(STATES)(fields.get("state"), at(field, "state")),
		...(filed === undefined ? {} : { filed }),
		...(pending === undefined ? {} : { pending }),
		...(judgment === undefined ? {} : { judgment }),
		...(refusal === undefined ? {} : { refusal }),
		...(failure === undefined ? {} : { failure }),
		...(quota === undefined ? {} : { quota }),
	};
}

/**
 * The validator of a question's wait after the 5-hour limit: a run's number, its end's time and reset, the resumes so
 * far, the time of the next and whether its request is written.
 */
function quotaWaitOf(value: unknown, field: string): QuotaWait {
	const fields = object(QUOTA_FIELDS)(value, field);
	return {
		run: numberIn({ integer: true, min: 1 })(fields.get("run"), at(field, "run")),
		endedAt: isoTime(fields.get("endedAt"), at(field, "endedAt")),
		resetAt: nullOr(isoTime)(fields.get("resetAt"), at(field, "resetAt")),
		resumes: numberIn({ integer: true, min: 0 })(fields.get("resumes"), at(field, "resumes")),
		due: nullOr(isoTime)(fields.get("due"), at(field, "due")),
		requeued: boolean(fields.get("requeued"), at(field, "requeued")),
	};
}

/** The validator of a filed file of the question `folder`: a path of its three files and a full commit id. */
function filedOf(folder: string): Validator<FiledFile> {
	const paths = RESEARCH_FILES.map((file) => researchPath(folder, file));
	return (value, field) => {
		const fields = object(["path", "commit"])(value, field);
		return {
			path: oneOf(paths)(fields.get("path"), at(field, "path")),
			commit: matching(SHA1_ID, "a commit's full id")(fields.get("commit"), at(field, "commit")),
		};
	};
}

/** The validator of a pending filing: one of a question's files and the reason of its last try. */
function pendingOf(value: unknown, field: string): PendingFile {
	const fields = object(["file", "reason"])(value, field);
	return {
		file: oneOf(RESEARCH_FILES)(fields.get("file"), at(field, "file")),
		reason: string(fields.get("reason"), at(field, "reason")),
	};
}

/** The validator of a synthesis judgment's count: its open divergences, and no line. */
function countOf(value: unknown, field: string): JudgmentCount {
	const fields = object(["open", "line"])(value, field);
	return {
		open: numberIn({ integer: true, min: 0 })(fields.get("open"), at(field, "open")),
		line: oneOf([null])(fields.get("line"), at(field, "line")),
	};
}

/** The validator of the count of a judgment that is no synthesis: no count, and the line that breaks its form. */
function brokenOf(value: unknown, field: string): JudgmentCount {
	const fields = object(["open", "line"])(value, field);
	return {
		open: oneOf([null])(fields.get("open"), at(field, "open")),
		line: numberIn({ integer: true, min: 1 })(fields.get("line"), at(field, "line")),
	};
}

/** The validator of the count of a judgment that is no synthesis since it holds no divergence line: no count, no line. */
function noLineOf(value: unknown, field: string): JudgmentCount {
	const fields = object(["open", "line"])(value, field);
	return {
		open: oneOf([null])(fields.get("open"), at(field, "open")),
		line: oneOf([null])(fields.get("line"), at(field, "line")),
	};
}

/** The validator of the scan's refusal on a record: its code and its message. */
function refusalOf(value: unknown, field: string): RequestRefusal {
	const fields = object(["code", "message"])(value, field);
	return {
		code: string(fields.get("code"), at(field, "code")),
		message: string(fields.get("message"), at(field, "message")),
	};
}

/** The validator of a question's failure: a kind of a run's or Limen's own, and its detail. */
function questionFailureOf(value: unknown, field: string): QuestionFailure {
	const fields = object(["kind", "detail"])(value, field);
	return {
		kind: oneOf(QUESTION_FAILURE_KINDS)(fields.get("kind"), at(field, "kind")),
		detail: string(fields.get("detail"), at(field, "detail")),
	};
}

/**
 * Queues `queued`: its record, `queued` now, in the project's `.limen/research/`, then its request in the spool, each a
 * new file. A request that fails removes the record again and fails with the request's failure (`cleanedUp`).
 */
export async function queueQuestion(queued: Queued): Promise<void> {
	const { root, project, folder, question, session } = queued;
	const records = recordsFolder(root);
	await makeDurableFolder(records);
	const record = join(records, `${folder}.json`);
	const written: QuestionRecord = {
		version: VERSION,
		folder,
		question,
		submitted: new Date().toISOString(),
		session,
		state: "queued",
	};
	await atomicWrite(record, jsonText(written), { exclusive: true });
	const request: QuestionRequest = { version: VERSION, project, root, folder, question };
	try {
		await atomicWrite(join(spoolFolder(), requestName(request)), jsonText(request), { exclusive: true });
	} catch (error) {
		throw await cleanedUp(error, () => rm(record, { force: true }));
	}
}

/**
 * Writes the request of the question of `record`, of the project `project` at `root`, into the spool again, whole and
 * in the submit's form, over any file of its name, which a job may have written: the research step's re-queue after
 * the 5-hour limit (R-216), which the scan takes as the re-hand of the run the limit stopped.
 */
export async function requestAgain(root: string, project: string, record: QuestionRecord): Promise<void> {
	const { folder, question } = record;
	const request: QuestionRequest = { version: VERSION, project, root, folder, question };
	await atomicWrite(join(spoolFolder(), requestName(request)), jsonText(request));
}

/**
 * The request in the spool's file `path`, or why it is none: the one reader of a request (T-25 (1)), which the
 * research account's scan takes each file through (R-201 Change 3). A request is a file named `<project
 * id>.<folder>.json`, opened without following a link (AC-7), a regular file of at most `REQUEST_BYTES`, whose text
 * the boundary validator takes (T-27 (2)), whose project and folder are its name's, and whose project is its root's id
 * (`coordinatorId`). A reason names a field and never its value, so it holds no text of the question (A-008); a failed
 * open or read but a link's is the file system's, and throws.
 */
export async function readSpoolRequest(path: string): Promise<QuestionRequest | NoRequest> {
	const name = basename(path);
	if (!REQUEST_NAME.test(name)) {
		return { why: "a name that is not <project id>.<folder>.json" };
	}
	const text = await researchFileText(path, REQUEST_BYTES, "a request");
	if (typeof text !== "string") {
		return text;
	}
	const request = parseJson(path, text, requestOf);
	if (request instanceof LimenError) {
		return { why: refusedField(request, REQUEST_FIELDS, "a request") };
	}
	if (requestName(request) !== name) {
		return { why: "a request whose project or folder is not its file's name" };
	}
	if (coordinatorId(request.root) !== request.project) {
		return { why: "a request whose project is not the id of its root" };
	}
	return request;
}

/**
 * The text of the research account's file `path`, or why it is none: the one capped read of such a file that another
 * account or an engine can write (T-25 (1)), a request of the spool and a run's hand-off and end file
 * (src/research/runs.ts). The open follows no link and waits on no FIFO, so a symbolic link, an entry of another kind
 * and a file larger than `bytes`, of which it reads no more than one byte past that, are each a reason that names what
 * the entry is and never what it holds; `noun` names what such a file may be, as "a request". A missing file and any
 * other failed open or read are the file system's, and throw.
 */
export async function researchFileText(path: string, bytes: number, noun: string): Promise<string | NoRequest> {
	const handle = await researchHandle(path);
	if ("why" in handle) {
		return handle;
	}
	try {
		const info = await handle.stat();
		if (!info.isFile()) {
			return { why: entryKind(info) };
		}
		if (info.size > bytes) {
			return { why: tooLarge(info.size, bytes, noun) };
		}
		const buffer = Buffer.alloc(bytes + 1);
		let length = 0;
		let read = -1;
		while (read !== 0 && length < buffer.length) {
			read = (await handle.read(buffer, length, buffer.length - length, length)).bytesRead;
			length += read;
		}
		// A file that grew since its size was read is as large as it is now.
		return length > bytes
			? { why: tooLarge((await handle.stat()).size, bytes, noun) }
			: buffer.toString("utf8", 0, length);
	} finally {
		await handle.close();
	}
}

/**
 * The research account's file `path` opened with no link followed and no wait on a pipe (`RESEARCH_READ`), or that it
 * is a symbolic link, which open(2) says by ELOOP; any other failed open is the file system's, and throws.
 */
async function researchHandle(path: string): Promise<FileHandle | NoRequest> {
	try {
		return await open(path, RESEARCH_READ);
	} catch (error) {
		if (hasCode(error, "ELOOP")) {
			return { why: "a symbolic link" };
		}
		throw error;
	}
}

/** Why a file of `size` bytes is no `noun`, whose cap is `bytes`. */
function tooLarge(size: number, bytes: number, noun: string): string {
	const count = (value: number) => value.toLocaleString("en-US");
	return `a file of ${count(size)} bytes, more than the ${count(bytes)} ${noun} may have`;
}

/**
 * What an entry of the spool is, as `info`, not followed through a link, says: the words of a journal line and of a
 * reason, for an entry that is no regular file, and a file's.
 */
export function entryKind(info: Stats): string {
	if (info.isFile()) {
		return "a file";
	}
	if (info.isSymbolicLink()) {
		return "a symbolic link";
	}
	if (info.isDirectory()) {
		return "a folder";
	}
	if (info.isFIFO()) {
		return "a FIFO";
	}
	return info.isSocket() ? "a socket" : "a device";
}

/**
 * Why a file whose text the validator refused with the error `{ field, expected }` is no `noun`: the field and what it
 * expects, never what the file holds there, and no name of a field outside `known`, the paths of the fields such a file
 * has, since the file chose it.
 */
export function refusedField({ field, expected }: BadData, known: readonly string[], noun: string): string {
	if (field === "") {
		return `a text that is not ${expected}`;
	}
	return known.includes(field)
		? `${noun} whose ${field} is not ${expected}`
		: `${noun} with a field that is not ${expected}`;
}

/** The validator of a request (src/boundary.ts, T-27 (2)). */
function requestOf(value: unknown, field: string): QuestionRequest {
	return requestFields(object(REQUEST_FIELDS)(value, field), field);
}

/** The request of the fields `fields` of a request or a queued request at `field`. */
function requestFields(fields: ReadonlyMap<string, unknown>, field: string): QuestionRequest {
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		project: matching(PROJECT, PROJECT_EXPECTED)(fields.get("project"), at(field, "project")),
		root: matching(/^\//, "an absolute path")(fields.get("root"), at(field, "root")),
		folder: matching(FOLDER, FOLDER_EXPECTED)(fields.get("folder"), at(field, "folder")),
		question: string(fields.get("question"), at(field, "question")),
	};
}

/**
 * The validator of a route as the scan writes it with a queued request and a run's hand-off: the three words of a
 * job role's route and its time limit in milliseconds, a positive integer (src/project/routes.ts, `JobRoute`).
 */
export function queuedRouteOf(value: unknown, field: string): JobRoute {
	const fields = object(ROUTE_FIELDS)(value, field);
	const word = (name: string) => matching(/^\S+$/, "one word")(fields.get(name), at(field, name));
	return {
		provider: word("provider"),
		model: word("model"),
		thinking: word("thinking"),
		timeout: numberIn({ integer: true, min: 1 })(fields.get("timeout"), at(field, "timeout")),
	};
}

/** The validator of a queued request: a request's fields and the routes the scan gave its runs, in their order. */
function queuedOf(value: unknown, field: string): QueuedRequest {
	const fields = object(QUEUED_FIELDS)(value, field);
	const routes = arrayOf(queuedRouteOf)(fields.get("routes"), at(field, "routes"));
	return { ...requestFields(fields, field), routes };
}

/** The names of `queue/` in the research account's state folder, in order; none while it is not there. */
export async function queuedNames(): Promise<string[]> {
	try {
		return (await readdir(join(researchState(), QUEUE))).filter((name) => REQUEST_NAME.test(name)).sort();
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}

/** The path of the queued request `name` of `queue/`, which a failure of the scan names (R-226). */
export function queuedFile(name: string): string {
	return join(researchState(), QUEUE, name);
}

/**
 * Whether `queue/` holds the request of `request`'s question, an entry of any kind not followed through a link: the
 * question the scan holds, for which a spool request writes nothing there (R-216).
 */
export async function isQueued(request: Pick<QuestionRequest, "project" | "folder">): Promise<boolean> {
	return entryThere(queuedFile(requestName(request)));
}

/**
 * Whether anything is at `path`, an entry of any kind not followed through a link: the one check of an entry of the
 * research state, a missing path its only `false` (T-25 (1)), which the queue's, the runs' and the runner's checks take.
 */
export async function entryThere(path: string): Promise<boolean> {
	try {
		await lstat(path);
		return true;
	} catch (error) {
		if (missingPath(error)) {
			return false;
		}
		throw error;
	}
}

/**
 * The queued request `name` of `queue/`, which the scan wrote (`queueRequest`), or why it is none: its text through the
 * boundary validator, whose project and folder are its name's and whose routes are one for each run of its question;
 * undefined when it went. Only the research account's scan writes the folder, which the runner's unit sees read-only
 * (R-210 Decision 7), so it is read whole; a request of R-210's form, with one route, is none (R-214 Migration).
 */
export async function readQueuedRequest(name: string): Promise<QueuedRequest | NoRequest | undefined> {
	const path = queuedFile(name);
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
	const queued = parseJson(path, text, queuedOf);
	if (queued instanceof LimenError) {
		return { why: refusedField(queued, QUEUED_PATHS, "a queued request") };
	}
	if (requestName(queued) !== name) {
		return { why: "a queued request whose project or folder is not its name" };
	}
	if (queued.routes.length !== QUEUED_ROUTES) {
		return {
			why: "a queued request whose routes are not one for each run of its question, two researchers and a judge",
		};
	}
	return queued;
}

/**
 * Writes `request`, which the scan passed, whole with `routes`, the routes of its runs from its project's published
 * copy, into `queue/` of the research account's state folder, as `<project id>.<folder>.json`, a file of mode 0600 in a
 * folder of mode 0700, made when it is missing: a request carries no route, since a job of the agents' account can
 * write the spool (T-03, R-201 B5 (a)). A file of the name is replaced, so a scan run again after it could not remove
 * the spool's file writes the same.
 */
export async function queueRequest(request: QuestionRequest, routes: ResearchRoutes): Promise<void> {
	const folder = join(researchState(), QUEUE);
	await makeDurableFolder(folder, 0o700);
	await atomicWrite(join(folder, requestName(request)), jsonText({ ...request, routes }), { mode: 0o600 });
}

/**
 * Writes the scan's refusal `refusal` of `request` into `refused/` of the research account's state folder, as
 * `<project id>.<folder>.json`, a file of mode 0644 in a folder of mode 0755, made when it is missing, so the agents'
 * side reads it (R-201 B4, R-202): the version, the project's id, the folder, and the refusal's code and message, and
 * no text of the question (A-008). A file of the name is replaced, as in `queueRequest`.
 */
export async function refuseRequest(request: QuestionRequest, refusal: RequestRefusal): Promise<void> {
	const folder = join(researchState(), REFUSED);
	await makeDurableFolder(folder, 0o755);
	const { project, folder: name } = request;
	const written = { version: VERSION, project, folder: name, code: refusal.code, message: refusal.message };
	await atomicWrite(join(folder, requestName(request)), jsonText(written), { mode: 0o644 });
}

/** The file of the scan's refusal of the question `folder` of the project `project`, in `refused/` of the state. */
export function refusalFile(project: string, folder: string): string {
	return join(researchState(), REFUSED, requestName({ project, folder }));
}

/** The refusal of the question `folder` of the project `project` that the scan wrote; undefined while it wrote none. */
export async function readRefusal(project: string, folder: string): Promise<RequestRefusal | NoRequest | undefined> {
	const path = refusalFile(project, folder);
	let text: string | NoRequest;
	try {
		text = await researchFileText(path, REQUEST_BYTES, "a refusal");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
	return typeof text === "string" ? refusalIn(path, text) : text;
}

/**
 * The refusal that `text`, the text of the refusal file `path`, holds, or why it is none, in words that hold no text of
 * the file: the one validator of a refusal, for the research step and the coordinator's hook, which reads the file
 * itself with no wait for a research wake's header (src/project/project-wake.ts, R-215).
 */
export function refusalIn(path: string, text: string): RequestRefusal | NoRequest {
	const refusal = parseJson(path, text, refusedOf);
	return refusal instanceof LimenError ? { why: refusedField(refusal, REFUSED_FIELDS, "a refusal") } : refusal;
}

/** The fields of a refusal file, as `refuseRequest` writes it. */
const REFUSED_FIELDS = ["version", "project", "folder", "code", "message"];

/** The validator of a refusal file: its version, then its code and its message. */
function refusedOf(value: unknown, field: string): RequestRefusal {
	const fields = object(REFUSED_FIELDS)(value, field);
	oneOf([VERSION])(fields.get("version"), at(field, "version"));
	return {
		code: string(fields.get("code"), at(field, "code")),
		message: string(fields.get("message"), at(field, "message")),
	};
}

/**
 * Whether the spool holds the request of the question `folder` of the project `project`, which the scan has not
 * taken.
 */
export function inSpool(project: string, folder: string): boolean {
	return existsSync(join(spoolFolder(), requestName({ project, folder })));
}

/**
 * Removes the queued request `name` of `queue/`, once its question has no run left (B10 (a)); one gone is no
 * failure.
 */
export async function removeQueued(name: string): Promise<void> {
	await rm(queuedFile(name), { force: true });
}

/**
 * Removes each refusal of `refused/` last changed before the time `before`, in milliseconds, which the agents' side
 * has had the time to read (B10 (a)); how many it removed.
 */
export async function pruneRefusals(before: number): Promise<number> {
	const folder = join(researchState(), REFUSED);
	let names: string[];
	try {
		names = await readdir(folder);
	} catch (error) {
		if (missingPath(error)) {
			return 0;
		}
		throw error;
	}
	let removed = 0;
	for (const name of names) {
		if (REQUEST_NAME.test(name) && (await lstat(join(folder, name))).mtimeMs < before) {
			await rm(join(folder, name), { force: true });
			removed += 1;
		}
	}
	return removed;
}

/** `value` as a research file holds it: JSON with tabs, and a line end. */
export function jsonText(value: object): string {
	return `${JSON.stringify(value, null, "\t")}\n`;
}
