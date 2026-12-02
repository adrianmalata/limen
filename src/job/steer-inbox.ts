// A job's steer inbox (A-028): each entry is one JSON object, its envelope, `{"from": <origin>, "text": "…"}`, written
// whole under the next free number; `limen steer` writes the origin `coordinator`, the wrapper's notice before the
// timeout `limen-deadline`. Any process of the account can write the folder, so the steering hook (hook/steering.ts)
// reads an entry only through `steerEnvelope`, a validator of the boundary module (T-27 (2)).
import { mkdir, readdir } from "node:fs/promises";
import { atomicWrite } from "../atomic-write.ts";
import { at, type BadData, matching, object, oneOf, parseJson } from "../boundary.ts";
import { hasCode, missingPath } from "../system-error.ts";

/** Who wrote a steer: the registered coordinator, through `limen steer`, or Limen's notice before the job's timeout. */
export type SteerOrigin = "coordinator" | "limen-deadline";
/** One inbox entry: where it comes from and its text. */
export type SteerEnvelope = { readonly from: SteerOrigin; readonly text: string };

const ORIGINS: readonly SteerOrigin[] = ["coordinator", "limen-deadline"];
const FIELDS = ["from", "text"];
/**
 * The folders of a job's `steer/` whose names are an entry's number: the inbox, the hook's claims, and the delivered
 * and the rejected entries, which keep their numbers, so no new entry takes the number of one there (R-053 Decision 4).
 */
const NUMBERED = ["inbox", "claims", "delivered", "rejected"];

/** Queues one steer of `from` for the job's steering hook, as its envelope; returns the entry's number. */
export async function enqueueSteer(jobDir: string, from: SteerOrigin, text: string): Promise<string> {
	const inbox = `${jobDir}/steer/inbox`;
	await mkdir(inbox, { recursive: true });
	const envelope: SteerEnvelope = { from, text };
	for (let next = (await highest(jobDir)) + 1; next <= 9_999; next += 1) {
		const seq = String(next).padStart(4, "0");
		try {
			await atomicWrite(`${inbox}/${seq}`, `${JSON.stringify(envelope)}\n`, { exclusive: true });
			return seq;
		} catch (error: unknown) {
			if (!hasCode(error, "EEXIST")) {
				throw error;
			}
		}
	}
	throw new Error(`steer inbox is full for ${jobDir}`);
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
