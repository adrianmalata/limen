// The output of each ID of Limen's criteria runs (R-159 Decision 8): one file per ID and tip in the job's folder, which
// the ID's process writes and its runner opened new (src/atomic-write.ts), so no file a job put at the path takes it;
// and the tail the record holds of it, its last `TAIL_LINES` lines or `TAIL_BYTES` bytes, whichever is less, with the
// lines and bytes it leaves out, so a reader of the record knows what is cut and where the whole is (T-10, A-008). The
// folder is not named `checks`, which R-122's check runs of GitHub use (T-18). It reads the file through the
// descriptor its runner holds, never by its path.
import { fstatSync, readSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { openOutputSync } from "../atomic-write.ts";
import { limitValue } from "../limit-registry.ts";
import type { OutputCut } from "./record.ts";

/** The folder of a job folder that holds the output of each run, one folder per tip. */
const OUTPUT_FOLDER = "criteria-runs";
/** The most lines of an ID's output the record holds (Decision 8): a mechanic, not a setting (T-03). */
const TAIL_LINES = limitValue("check-tail-lines");
/** The most bytes of an ID's output the record holds, so a record of many IDs stays far below its bound. */
const TAIL_BYTES = limitValue("check-tail-bytes");
/** How much of the output one read takes while its lines are counted. */
const READ_CHUNK = 64 * 1024;
const NEWLINE = 0x0a;

/** The folder of the output of the run at `tip` of the job folder `jobDir`, by the tip's first 12 hex digits. */
function outputFolder(jobDir: string, tip: string): string {
	return join(jobDir, OUTPUT_FOLDER, tip.slice(0, 12));
}

/** The file of the whole output of the ID `id` of the run at `tip` of the job folder `jobDir`. */
export function criteriaOutputPath(jobDir: string, tip: string, id: string): string {
	return join(outputFolder(jobDir, tip), id);
}

/**
 * The file the shell of the ID `id` of the run at `tip` makes in its scope before the command (src/runtime/launcher.ts),
 * the mark that it ran, beside the output file.
 */
export function ranMark(jobDir: string, tip: string, id: string): string {
	return `${criteriaOutputPath(jobDir, tip, id)}.ran`;
}

/** Makes the output folder of the run at `tip` anew, empty, as each start of its runner begins the run again. */
export async function freshOutputFolder(jobDir: string, tip: string): Promise<void> {
	const folder = outputFolder(jobDir, tip);
	await rm(folder, { recursive: true, force: true });
	await mkdir(folder, { recursive: true });
}

/** Opens the new output file of the ID `id` of the run at `tip`; its descriptor, which its caller closes. */
export function openOutput(jobDir: string, tip: string, id: string): number {
	return openOutputSync(criteriaOutputPath(jobDir, tip, id));
}

/** The tail of an output and what it leaves out. */
export type OutputTail = { readonly tail: string; readonly cut: OutputCut };

/**
 * The tail of the output file open at `descriptor`: its last `TAIL_LINES` lines, cut to its last `TAIL_BYTES` bytes
 * when they hold more, from the first whole letter, without the final line break; and what it leaves out, the bytes
 * before it and the lines that end there.
 */
export function outputTail(descriptor: number): OutputTail {
	const size = fstatSync(descriptor).size;
	const from = Math.max(0, size - TAIL_BYTES);
	const end = readAt(descriptor, from, size - from);
	let start = 0;
	// A cut inside a letter starts at the next one: UTF-8's continuation bytes are 10xxxxxx.
	while (from > 0 && start < end.length && ((end[start] ?? 0) & 0xc0) === 0x80) {
		start += 1;
	}
	const body = end.at(-1) === NEWLINE ? end.length - 1 : end.length;
	let lines = 0;
	for (let at = body - 1; at >= start; at -= 1) {
		if (end[at] === NEWLINE) {
			lines += 1;
			if (lines === TAIL_LINES) {
				start = at + 1;
				break;
			}
		}
	}
	const kept = from + start;
	return {
		tail: end.subarray(start, body).toString("utf8"),
		cut: { lines: linesBefore(descriptor, kept), bytes: kept },
	};
}

/** The line breaks in the first `bytes` bytes of the file open at `descriptor`. */
function linesBefore(descriptor: number, bytes: number): number {
	let lines = 0;
	for (let at = 0; at < bytes; at += READ_CHUNK) {
		const chunk = readAt(descriptor, at, Math.min(READ_CHUNK, bytes - at));
		for (const byte of chunk) {
			lines += byte === NEWLINE ? 1 : 0;
		}
	}
	return lines;
}

/** At most `length` bytes of the file open at `descriptor` from `position`. */
function readAt(descriptor: number, position: number, length: number): Buffer {
	const buffer = Buffer.alloc(length);
	const read = length === 0 ? 0 : readSync(descriptor, buffer, 0, length, position);
	return buffer.subarray(0, read);
}
