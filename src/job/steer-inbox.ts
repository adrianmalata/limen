// A job's steer inbox (A-028): each entry is one JSON object, its envelope, `{"from": <origin>, "text": "…"}`, written
// whole under the next free number; `limen steer` writes the origin `coordinator`, the wrapper's notice before the
// timeout `limen-deadline`. Any process of the account can write the folder, so the steering hook (hook/steering.ts)
// reads an entry only through `steerEnvelope`, a validator of the boundary module (T-27 (2)). The hook delivers an entry
// as the folder `steer/delivered/<number>/`, whose `text` is the steer as the model got it, its origin's prefix first,
// and deletes the envelope, so that prefix is the one record of a delivered steer's origin, which `limen stats
// --signals` reads back (`deliveredSteers`, R-138 Decision (7)).
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { at, type BadData, matching, object, oneOf, parseJson } from "../boundary.ts";
import { type Refusal, refused } from "../outcome.ts";
import { hasCode, missingPath, unlessMissing } from "../system-error.ts";

/** Who wrote a steer: the registered coordinator, through `limen steer`, or Limen's notice before the job's timeout. */
export type SteerOrigin = "coordinator" | "limen-deadline";
/** One inbox entry: where it comes from and its text. */
export type SteerEnvelope = { readonly from: SteerOrigin; readonly text: string };

const ORIGINS: readonly SteerOrigin[] = ["coordinator", "limen-deadline"];
/**
 * What a delivered steer starts with, by its origin: A-028's own words, so the model reads a coordinator's correction
 * and Limen's notice apart (R-053 Decision 1). The steering hook writes it, and `deliveredSteers` reads the origin back
 * from it, so the writer and the reader share this one map (R-138 Decision (7)).
 */
export const ORIGIN_PREFIX: Readonly<Record<SteerOrigin, string>> = {
	coordinator: "Coordinator correction:",
	"limen-deadline": "Limen notice:",
};
const FIELDS = ["from", "text"];
/**
 * The folders of a job's `steer/` whose names are an entry's number: the inbox, the hook's claims, and the delivered
 * and the rejected entries, which keep their numbers, so no new entry takes the number of one there (R-053 Decision 4).
 */
const NUMBERED = ["inbox", "claims", "delivered", "rejected"];

/** The highest number an entry takes, the last of four digits. */
const LAST_NUMBER = 9_999;

/**
 * Queues one steer of `from` for the job's steering hook, as its envelope; returns the entry's number. A job with no
 * number left is refused with STEER_INBOX_FULL (`inboxFull`) before the first write, its inbox folder's included, as
 * the wrapper's and the research run's deadline notices call it with no validate before it (R-231 Decision 1). Those
 * notices take no lock of the job, so `limen steer`'s apply can meet that refusal after its re-read under the lock,
 * which it ends in STATE_CHANGED (src/job/steer-delivery.ts, R-235 Decision 1).
 */
export async function enqueueSteer(jobDir: string, from: SteerOrigin, text: string): Promise<string> {
	const first = await freeNumber(jobDir);
	if (first === undefined) {
		throw inboxFull(jobDir);
	}
	const inbox = `${jobDir}/steer/inbox`;
	await mkdir(inbox, { recursive: true });
	const envelope: SteerEnvelope = { from, text };
	for (let next = first; next <= LAST_NUMBER; next += 1) {
		const seq = String(next).padStart(4, "0");
		try {
			await atomicWrite(`${inbox}/${seq}`, `${JSON.stringify(envelope)}\n`, { exclusive: true });
			return seq;
		} catch (error: unknown) {
			// Another writer took this number first, so the next one is tried; any other failure goes on (T-01).
			if (!hasCode(error, "EEXIST")) {
				throw error;
			}
		}
	}
	// Writers that take no lock of the job, the deadline notices, took every number left after the read above.
	throw inboxFull(jobDir);
}

/**
 * The number the job's next steer entry takes, one above the highest of its numbered folders, or undefined when every
 * number up to LAST_NUMBER is taken. It only reads, so steer's validate asks it as `enqueueSteer` does (T-38 (1)).
 */
export async function freeNumber(jobDir: string): Promise<number | undefined> {
	const next = (await highest(jobDir)) + 1;
	return next <= LAST_NUMBER ? next : undefined;
}

/**
 * STEER_INBOX_FULL for the job `job` names, its id or its folder: a refusal (T-02), not a transient failure, since a
 * delivered or rejected entry keeps its number, so no number is ever freed, a rerun refuses the same way, and no
 * command helps (`next` null; R-231 Decision 1).
 */
export function inboxFull(job: string): Refusal {
	return refused(
		"STEER_INBOX_FULL",
		`no steer can reach ${job} any more: every entry number up to ${LAST_NUMBER} is taken, and a delivered or rejected entry keeps its number`,
	);
}

/** The highest entry number in the job's numbered steer folders; a folder that is not there holds none. */
async function highest(jobDir: string): Promise<number> {
	const names = await Promise.all(
		NUMBERED.map((part) =>
			readdir(`${jobDir}/steer/${part}`).catch((error: unknown) => {
				if (missingPath(error)) {
					return [];
				}
				throw error;
			}),
		),
	);
	return names.flat().reduce((max, name) => {
		const value = Number(name);
		return /^\d+$/.test(name) && value > max ? value : max;
	}, 0);
}

/** An envelope's fields: one origin of `ORIGINS` and a text that is not blank, and no other field. */
function envelopeOf(value: unknown, field: string): SteerEnvelope {
	const fields = object(FIELDS)(value, field);
	return {
		from: oneOf(ORIGINS)(fields.get("from"), at(field, "from")),
		text: matching(/\S/, "a text that is not blank")(fields.get("text"), at(field, "text")),
	};
}

/**
 * The inbox entry `text` of the file `file` as its envelope, or the typed error BAD_DATA that names the file, the field
 * and what it expected there, for an entry that is no envelope: plain text, an unknown origin or field, a blank text.
 */
export function steerEnvelope(file: string, text: string): SteerEnvelope | BadData {
	return parseJson(file, text, envelopeOf);
}

/** A job's delivered steers: the origin of each, in the order of their numbers, and the number of those not read. */
export type DeliveredSteers = { readonly origins: readonly SteerOrigin[]; readonly unread: number };

/**
 * The steers the steering hook delivered to the job of `jobDir`: each folder of `steer/delivered/` whose name is a
 * number, with the origin whose prefix (`ORIGIN_PREFIX`) its `text` starts with. An entry with no `text` to read (a
 * file in the entry's place, or a folder in the text's) or whose text starts with neither prefix is counted unread
 * (R-138 Decision (7)); a job with no `steer/delivered/` delivered none. Any other failed read is the file system's
 * (T-01).
 */
export async function deliveredSteers(jobDir: string): Promise<DeliveredSteers> {
	const folder = join(jobDir, "steer", "delivered");
	const names = await readdir(folder).catch((error: unknown) => {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	});
	const origins: SteerOrigin[] = [];
	let unread = 0;
	for (const name of names.filter((each) => /^\d+$/.test(each)).sort()) {
		const text = await entryText(join(folder, name, "text"));
		const origin = ORIGINS.find((each) => text?.startsWith(`${ORIGIN_PREFIX[each]} `));
		if (origin === undefined) {
			unread += 1;
		} else {
			origins.push(origin);
		}
	}
	return { origins, unread };
}
/**
 * The text of a delivered entry at `path`: none when nothing is there (`unlessMissing`) or what is there is no file, as
 * a folder in its place; any other failed read goes on (T-01).
 */
async function entryText(path: string): Promise<string | undefined> {
	const info = await unlessMissing(() => stat(path));
	return info?.isFile() ? await readFile(path, "utf8") : undefined;
}
