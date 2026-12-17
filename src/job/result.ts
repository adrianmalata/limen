// The result a job wrote with its first `finish`, as Limen shows it (A-008): the job writes that text, so it reaches
// the coordinator only as the output of a command the coordinator ran, never in a wake (z. 15). A wake names the file
// and its size; `limen show <id> --result` prints the text, cut at a code constant with the cut marked and the file
// named, as z. 6 asks of a large result and T-10 of every content a command fetches. One rule says whether a result
// reads, for both (R-051 Decision 8, F8): a regular file with one name, never followed through a link
// (`jobFolderFileStart`), since the job can put anything at that path; and the command reads a bounded start of it,
// since the job can give it any size (F7). A reviewer's verdict is read from the same file by the same rule, whole up to
// its own bound (R-064).
import { basename, join } from "node:path";
import { limitValue } from "../limit-registry.ts";
import { LimenError } from "../outcome.ts";
import { type FileStart, jobFolderFileStart } from "./record.ts";

/**
 * The most characters of a result that `limen show --result` prints (R-051 Decision 1): a mechanic, not a setting
 * (T-03), large enough for a reviewer's findings and small against a coordinator turn.
 */
export const RESULT_SHOWN = limitValue("result-characters");
/** The most bytes `limen show --result` reads: what `RESULT_SHOWN` characters can take, four bytes each in UTF-8. */
const RESULT_READ = RESULT_SHOWN * 4;

/**
 * The most bytes of a reviewer's result that its verdict is read from (R-064 Decision 12 (5)): a mechanic, not a
 * setting (T-03), far above a review's few thousand characters, and small enough that the answers and findings it
 * holds keep the record well below the bound of its read.
 */
export const VERDICT_READ = limitValue("verdict-bytes");

/** A number as the texts of a result write it, with a comma between thousands. */
const counted = (count: number) => count.toLocaleString("en-US");

/** The path of the result file of the job folder `jobDir`. */
export function resultPath(jobDir: string): string {
	return join(jobDir, "result");
}

/**
 * The result of the job folder `jobDir` under the one rule, with at most its first `bytes` bytes: undefined while it
 * has none, such as before the job's `finish`; the rule's BAD_DATA naming the file, as a value, when it refuses it. The
 * rule reports such a result only by throwing (`jobFolderFileStart`), so only a handler reads it, listed with this
 * reason among the handler scan's exceptions (test/structure.test.ts, R-240 Decision 1): the wake's line and the
 * review's reason name it, `limen show --result` throws it, and any other failure of the read is thrown on.
 */
function readResult(jobDir: string, bytes: number): FileStart | undefined | LimenError {
	try {
		return jobFolderFileStart(resultPath(jobDir), bytes);
	} catch (error) {
		if (error instanceof LimenError && error.code === "BAD_DATA") {
			return error;
		}
		throw error;
	}
}

/**
 * The header's line of the result of the job folder `jobDir`, which reads no byte of the text: its path, its size and
 * the command that prints it, or, when the one rule refuses it, the refusal with no size and no command, so a wake
 * never points at a command that refuses (F8); undefined while there is no result.
 */
export function resultLine(jobDir: string): string | undefined {
	const found = readResult(jobDir, 0);
	if (found instanceof LimenError) {
		return `Result: not readable: ${found.message}`;
	}
	if (found === undefined) {
		return undefined;
	}
	const id = basename(jobDir);
	return `Result: ${resultPath(jobDir)}, ${counted(found.size)} bytes; limen show ${id} --result prints it.`;
}

/**
 * The text of the result of the job folder `jobDir` that a reviewer's verdict is read from (src/job/verdict.ts), under
 * the one rule and whole, or why there is none, which the review records as its reason (R-064 Decisions 5 and 6): no
 * result, a result the rule refuses, or one larger than `VERDICT_READ`, whose verdict a cut could hide. Its reason
 * names only the file and Limen's words, never the result's text. Any other failure to read it goes on.
 */
export function verdictSource(jobDir: string): string | { readonly missing: string } {
	const found = readResult(jobDir, VERDICT_READ);
	if (found instanceof LimenError) {
		return { missing: `the result is not readable: ${found.message}` };
	}
	if (found === undefined) {
		return { missing: "no result" };
	}
	if (found.size > VERDICT_READ) {
		const bound = counted(VERDICT_READ);
		return {
			missing: `the result holds ${counted(found.size)} bytes, more than the ${bound} Limen reads for a verdict`,
		};
	}
	return found.start.toString("utf8");
}

/**
 * What `limen show <id> --result` prints of the job `id` in `jobDir`: a line with the result's size and its file's
 * path, then its text without trailing white space, whole when the file fits the bound and holds at most
 * `RESULT_SHOWN` characters (Unicode code points, so no letter is split), else that many and a line that says how many
 * more bytes the file holds past the bytes they came from and where the whole is. A job with no result file gets one
 * line that names the file; a result the one rule refuses is BAD_DATA naming it, and any other failure to read it is
 * the command's.
 */
export function resultView(id: string, jobDir: string): string {
	const path = resultPath(jobDir);
	const found = readResult(jobDir, RESULT_READ);
	if (found instanceof LimenError) {
		throw found;
	}
	if (found === undefined) {
		return `Job ${id} has no result: ${path} does not exist.`;
	}
	// The bytes read can end inside a letter; the first RESULT_SHOWN letters are whole, since they take at most RESULT_READ.
	const characters = Array.from(found.start.toString("utf8").trimEnd());
	if (found.size <= RESULT_READ && characters.length <= RESULT_SHOWN) {
		const head = `The result of job ${id}: ${counted(characters.length)} characters, the whole of ${path}.`;
		return [head, characters.join("")].join("\n");
	}
	const shown = characters.slice(0, RESULT_SHOWN).join("");
	// Counted in the bytes read, since a byte that is not UTF-8 shows as U+FFFD, which takes 3 bytes of its own (R-190).
	const left = found.size - characterBytes(found.start, Math.min(characters.length, RESULT_SHOWN));
	return [
		`The result of job ${id}: the first ${counted(Math.min(characters.length, RESULT_SHOWN))} characters of its ${counted(found.size)} bytes in ${path}.`,
		shown,
		`[cut here: ${counted(left)} more bytes; the whole result is ${path}]`,
	].join("\n");
}

/**
 * The bytes at the start of `bytes` that its first `characters` characters came from, as `toString("utf8")` decodes
 * them: a valid sequence is one character, and so is each maximal part of an invalid one, which becomes one U+FFFD
 * (the WHATWG decoder, which Node follows); test/job/result.test.ts checks it against Node's decoding.
 */
function characterBytes(bytes: Uint8Array, characters: number): number {
	let offset = 0;
	for (let count = 0; count < characters && offset < bytes.length; count += 1) {
		offset += characterLength(bytes, offset);
	}
	return offset;
}

/**
 * The bytes of the one character that starts at `offset` of `bytes`: its lead byte and each continuation byte in the
 * range the sequence allows at that place, so a sequence cut short or broken is the part read up to there.
 */
function characterLength(bytes: Uint8Array, offset: number): number {
	const { continuations, low, high } = sequenceOf(bytes[offset] ?? 0);
	for (let length = 1; length <= continuations; length += 1) {
		const next = bytes[offset + length] ?? -1;
		const [min, max] = length === 1 ? [low, high] : [0x80, 0xbf];
		if (next < min || next > max) {
			return length;
		}
	}
	return continuations + 1;
}

/**
 * What a sequence that starts with the byte `lead` holds after it: its continuation bytes, none for ASCII and for a
 * byte that starts no sequence, and the range of the first of them, which keeps out overlong forms (after 0xE0 and
 * 0xF0), surrogates (after 0xED) and code points past U+10FFFF (after 0xF4).
 */
function sequenceOf(lead: number): { readonly continuations: number; readonly low: number; readonly high: number } {
	if (lead < 0xc2 || lead > 0xf4) {
		return { continuations: 0, low: 0x80, high: 0xbf };
	}
	if (lead < 0xe0) {
		return { continuations: 1, low: 0x80, high: 0xbf };
	}
	if (lead < 0xf0) {
		return { continuations: 2, low: lead === 0xe0 ? 0xa0 : 0x80, high: lead === 0xed ? 0x9f : 0xbf };
	}
	return { continuations: 3, low: lead === 0xf0 ? 0x90 : 0x80, high: lead === 0xf4 ? 0x8f : 0xbf };
}
