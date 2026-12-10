// The one module of a research question's files (T-25 (1), D-251 (3), (7), R-200 Change 5). A question's folder name is
// `<YYYY-MM-DD>-<slug>`: the submit's local date and the slug of its words without its URLs, cut at a word within the
// registry's length, or `question` when it has no such word; a name that a question of the project or a folder of its
// `spec/research/` holds takes `-2`, `-3`, … (R-200 Decision 10 (2)). The agents' side keeps the question's record,
// `.limen/research/<folder>.json` in the project, which holds its job slot while it is `queued` (D-251 (10)), since the
// spool's request leaves the spool when the research account's service takes it (R-200 Decision 8). The request,
// `<spool>/<project id>.<folder>.json`, names the project's id first, so two projects' questions of one name never
// collide. The spool is a folder outside every home, a constant with the test knob LIMEN_RESEARCH_SPOOL (T-03); its
// owner, modes and service are R-201's. Both files are written whole through the atomic-write module, the record first,
// and a request that fails removes the record again, so no failed submit holds a slot (R-200 Decision 10 (9)).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite, makeDurableFolder } from "../atomic-write.ts";
import { at, isoTime, matching, nullOr, object, oneOf, parseJson, refusedValue, string } from "../boundary.ts";
import { testKnob } from "../config.ts";
import { limitValue } from "../limit-registry.ts";
import { cleanedUp } from "../operation.ts";
import { LimenError } from "../outcome.ts";
import { missingPath } from "../system-error.ts";
import { slugOf } from "../word-cut.ts";
import { withoutUrls } from "./sources.ts";

/** The spool folder on the seat, where a question's request waits for the research account (D-251 (7)). */
export const RESEARCH_SPOOL = "/var/spool/limen-research";
/** The longest slug of a question's folder name, cut at a word (T-10). */
const SLUG_CHARACTERS = limitValue("research-slug-characters");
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
const FOLDER = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RECORD_FIELDS = ["version", "folder", "question", "submitted", "session", "state"];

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

/** The spool folder: the seat's, or in test mode the folder the knob LIMEN_RESEARCH_SPOOL names. */
export function spoolFolder(): string {
	return testKnob("LIMEN_RESEARCH_SPOOL") ?? RESEARCH_SPOOL;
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
		folder: matching(FOLDER, "a question's folder name, <YYYY-MM-DD>-<slug>, of lower-case letters and digits")(
			fields.get("folder"),
			at(field, "folder"),
		),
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
	const request = { version: VERSION, project, root, folder, question };
	try {
		await atomicWrite(join(spoolFolder(), `${project}.${folder}.json`), jsonText(request), { exclusive: true });
	} catch (error) {
		throw await cleanedUp(error, () => rm(record, { force: true }));
	}
}

/** `value` as a file holds it: JSON with tabs, and a line end. */
function jsonText(value: object): string {
	return `${JSON.stringify(value, null, "\t")}\n`;
}
