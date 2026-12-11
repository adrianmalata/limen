// The one module of a research question's files (T-25 (1), D-251 (3), (7), R-200 Change 5, R-201 Change 3). A
// question's folder name is `<YYYY-MM-DD>-<slug>`: the submit's local date and the slug of its words without its URLs,
// cut at a word within the registry's length, or `question` when it has no such word; a name that a question of the
// project or a folder of its `spec/research/` holds takes `-2`, `-3`, … (R-200 Decision 10 (2)). The agents' side keeps
// the question's record, `.limen/research/<folder>.json` in the project, which holds its job slot while it is `queued`
// (D-251 (10)), since the spool's request leaves the spool when the research account's scan takes it
// (seat/research-account.ts, R-200 Decision 8). The request, `<spool>/<project id>.<folder>.json`, names the project's
// id first, so two projects' questions of one name never collide. The spool is a folder outside every home, a constant with the test knob
// LIMEN_RESEARCH_SPOOL (T-03), which root's install makes the research account's. The scan reads each request through
// `readSpoolRequest`, which follows no link, since a job of the agents' account can write the spool, and writes it
// whole with the routes of its runs into `queue/` of the research account's state folder, or its refusal into
// `refused/` there, where the agents' side reads it (R-202); that folder is a constant with the test knob
// LIMEN_RESEARCH_STATE. The scan reads a queued request back through `readQueuedRequest` when it hands the
// question's runs to the runner (src/research/runs.ts, R-210), and every file of the research account that another
// account or an engine can write is read through the one capped read, `researchFileText`. Every file is written
// whole through the atomic-write module; the submit writes the record first, and a request that fails removes the
// record again, so no failed submit holds a slot (R-200 Decision 10 (9)).
import { constants, existsSync, readdirSync, readFileSync, type Stats } from "node:fs";
import { type FileHandle, open, readdir, readFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import {
	arrayOf,
	at,
	type BadData,
	isoTime,
	matching,
	nullOr,
	numberIn,
	object,
	oneOf,
	parseJson,
	refusedValue,
	string,
} from "../boundary.ts";
import { testKnob } from "../config.ts";
import { limitValue } from "../limit-registry.ts";
import { cleanedUp } from "../operation.ts";
import { LimenError } from "../outcome.ts";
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
/** The states of a question's record: `queued` from its submit; R-202 adds the states after it, which free its slot. */
const STATES = ["queued"] as const;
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
const RECORD_FIELDS = ["version", "folder", "question", "submitted", "session", "state"];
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

/** The record of a question on the agents' side, `.limen/research/<folder>.json` of its project. */
export type QuestionRecord = {
	readonly version: typeof VERSION;
	readonly folder: string;
	readonly question: string;
	/** When the coordinator submitted it, as an ISO time. */
	readonly submitted: string;
	/** The coordinator's newest Pi session that its registration lists, or null when it lists none. */
	readonly session: string | null;
	readonly state: (typeof STATES)[number];
};

/** What a submit queues: the project's root and id, the question's folder name, its text and the coordinator's session. */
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

/** The name of the file of `request` in the spool, in the queue and among the refusals: `<project id>.<folder>.json`. */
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
 * The folder name of `question` submitted on the local day `day` (`YYYY-MM-DD`) in the project at `root`: `<day>-<slug>`,
 * or with `-2`, `-3`, … the first that no record of the project's questions and no folder of its `spec/research/` holds.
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
 * it has no record. A record that is no question's, or whose folder is not its file's name, throws BAD_DATA (T-27 (2));
 * any other failed read is the file system's.
 */
export function queuedQuestions(root: string): QuestionRecord[] {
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
		.map((name) => questionRecord(join(folder, name), name.slice(0, -".json".length)))
		.filter((record) => record.state === "queued");
}

/** The record in `file`, whose name is `name`; BAD_DATA for a file that is no record or names another folder. */
function questionRecord(file: string, name: string): QuestionRecord {
	const record = parseJson(file, readFileSync(file, "utf8"), recordOf);
	if (record instanceof LimenError) {
		throw record;
	}
	if (record.folder !== name) {
		throw refusedValue(file, { field: "folder", expected: `the name of its file, ${name}`, got: record.folder });
	}
	return record;
}

/** The validator of a question's record (src/boundary.ts, T-27 (2)). */
function recordOf(value: unknown, field: string): QuestionRecord {
	const fields = object(RECORD_FIELDS)(value, field);
	return {
		version: oneOf([VERSION])(fields.get("version"), at(field, "version")),
		folder: matching(FOLDER, FOLDER_EXPECTED)(fields.get("folder"), at(field, "folder")),
		question: string(fields.get("question"), at(field, "question")),
		submitted: isoTime(fields.get("submitted"), at(field, "submitted")),
		session: nullOr(string)(fields.get("session"), at(field, "session")),
		state: oneOf(STATES)(fields.get("state"), at(field, "state")),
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
	let handle: FileHandle;
	try {
		handle = await open(path, RESEARCH_READ);
	} catch (error) {
		if (hasCode(error, "ELOOP")) {
			return { why: "a symbolic link" };
		}
		throw error;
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

/**
 * The queued request `name` of `queue/`, which the scan wrote (`queueRequest`), or why it is none: its text through the
 * boundary validator, whose project and folder are its name's and whose routes are one for each run of its question;
 * undefined when it went. Only the research account's scan writes the folder, which the runner's unit sees read-only
 * (R-210 Decision 7), so it is read whole; a request of R-210's form, with one route, is none (R-214 Migration).
 */
export async function readQueuedRequest(name: string): Promise<QueuedRequest | NoRequest | undefined> {
	const path = join(researchState(), QUEUE, name);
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

/** `value` as a research file holds it: JSON with tabs, and a line end. */
export function jsonText(value: object): string {
	return `${JSON.stringify(value, null, "\t")}\n`;
}
