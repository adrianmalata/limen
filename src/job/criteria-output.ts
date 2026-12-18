// The output of each ID of Limen's criteria runs (R-159 Decision 8): one file per ID and tip in the job's folder, which
// the ID's process writes and its runner opened new (src/atomic-write.ts), so no file a job put at the path takes it;
// and the tail the record holds of it, its last `TAIL_LINES` lines or `TAIL_BYTES` bytes, whichever is less, with the
// lines and bytes it leaves out, so a reader of the record knows what is cut and where the whole is (T-10, A-008). The
// folder is not named `checks`, which R-122's check runs of GitHub use (T-18). It reads the file through the
// descriptor its runner holds, never by its path. How an ID ended, and its tail as lines, are said here once for
// `limen show` and for the refusals of a review and of a land whose commit's run failed (R-162, R-071, T-25), and so
// are the words of a refused command's reason, which a land's refusal of a run not run reads back (R-085 Change 5).
import { fstatSync, readSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { openOutputSync } from "../atomic-write.ts";
import { limitValue } from "../limit-registry.ts";
import { GATE_SETTING } from "../project/limits.ts";
import { CHECK_TIMEOUT_MINUTES, type Criterion, GATE_ID } from "../spec/acceptance.ts";
import type { CriteriaRun, CriterionResult, OutputCut } from "./record.ts";

/** The folder of a job folder that holds the output of each run, one folder per tip. */
const OUTPUT_FOLDER = "criteria-runs";
/** The most lines of an ID's output the record holds (Decision 8): a mechanic, not a setting (T-03). */
const TAIL_LINES = limitValue("check-tail-lines");
/** The most bytes of an ID's output the record holds, so a record of many IDs stays far below its bound. */
const TAIL_BYTES = limitValue("check-tail-bytes");
/** The most words of a coordinator's lead, `--note` (T-07), which the note of a failed run keeps to. */
const NOTE_WORDS = limitValue("note-words");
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

/** Whether the ID of `result` failed (R-159 Decision 7): an exit code other than 0, a signal, or its time limit. */
export function resultFailed(result: CriterionResult): boolean {
	return result.exit !== 0 || result.signal !== null || result.timedOut;
}

/**
 * How the ID of `result` ended, as a reader of the record says it (R-159 Decision 10): `timed out after <m> min` at its
 * time limit, a Check's own in `criteria` or the default, then `exit <code>`, or the signal that ended it.
 */
export function resultEnd(result: CriterionResult, criteria: readonly Criterion[] | undefined): string {
	const check = criteria?.find((criterion) => criterion.id === result.id);
	const minutes = check?.kind === "check" ? check.timeoutMinutes : undefined;
	return [
		...(result.timedOut ? [`timed out after ${minutes ?? CHECK_TIMEOUT_MINUTES} min`] : []),
		result.exit === null ? `ended by ${result.signal ?? "an unknown cause"}` : `exit ${result.exit}`,
	].join(", ");
}

/**
 * The tail the record holds of the output of the ID of `result` of the run at `tip` of the job folder `jobDir`, as
 * lines, after a line that says what it leaves out and where the whole output is when it is cut (T-10).
 */
export function tailLines(jobDir: string, tip: string, result: CriterionResult): string[] {
	const whole = criteriaOutputPath(jobDir, tip, result.id);
	const cut = result.cut.bytes === 0 ? [] : [`[cut here: ${cutText(result.cut)}; the whole output is ${whole}]`];
	return [...cut, ...(result.tail === "" ? [] : result.tail.split("\n"))];
}

/** What a refusal says of a failed run: its lines, and the instruction of the continuation that makes it pass. */
export type FailedRunText = { readonly lines: readonly string[]; readonly instruction: string };

/**
 * What a refusal says of the failed run `run` of the job folder `jobDir`, whose criteria are `criteria` (A-031 (8)):
 * each failed ID with its command and its end, then the tail the record holds of its output, indented; and the
 * instruction of the job's continuation, which names each failed ID with its end. A review's spawn at the run's tip and
 * a land of it refuse with the same words (src/job/criteria.ts, src/job/land-conditions.ts, T-25 (2)).
 */
export function failedRunText(
	jobDir: string,
	run: CriteriaRun,
	criteria: readonly Criterion[] | undefined,
): FailedRunText {
	const failed = run.results.filter(resultFailed);
	return {
		lines: failed.flatMap((result) => [
			`${result.id} \`${result.command}\`: ${resultEnd(result, criteria)}`,
			...tailLines(jobDir, run.tip, result).map((line) => `  ${line}`),
		]),
		instruction: runInstruction(run, failedEnds(run, criteria).join(", ")),
	};
}

/**
 * The instruction of `failedRunText` as a spawn's lead, `--note`, which takes at most `NOTE_WORDS` words (T-07), counted
 * as the spawn counts them (`leadSection`, src/job/spawning.ts): every failed ID with its end while they fit, else as
 * many as fit, how many more failed, and `show`, the command that lists them all (R-205 Decision 8). With no ID shown
 * the note holds 19 words, far below the limit, so it always fits.
 */
export function failedRunNote(run: CriteriaRun, criteria: readonly Criterion[] | undefined, show: string): string {
	const ends = failedEnds(run, criteria);
	const listed = (shown: number): string => {
		const rest = ends.length - shown;
		const more = rest === 0 ? [] : [`${shown === 0 ? "" : "and "}${rest} more IDs that ${show} lists`];
		return runInstruction(run, [...ends.slice(0, shown), ...more].join(", "));
	};
	let shown = ends.length;
	while (shown > 0 && listed(shown).trim().split(/\s+/).length > NOTE_WORDS) {
		shown -= 1;
	}
	return listed(shown);
}

/** Each failed ID of `run` with its end (`resultEnd`). */
function failedEnds(run: CriteriaRun, criteria: readonly Criterion[] | undefined): string[] {
	return run.results.filter(resultFailed).map((result) => `${result.id} ${resultEnd(result, criteria)}`);
}

/** The instruction that makes the failed run `run` pass, naming its failed IDs as `failed` says them. */
function runInstruction(run: CriteriaRun, failed: string): string {
	return `The criteria run at ${run.tip.slice(0, 12)} failed: ${failed}. Make each pass, then commit.`;
}

/**
 * The words that end the reason of each command a criteria run refuses (`commandRefusal`, src/job/criteria-runs.ts):
 * the runner writes them, and a land's refusal reads them back (`notRunCauses`).
 */
export const ROOT_TOOLS = "a criteria run runs only root's tools, on the declared PATH of root's folders";
/** The reason of an ID whose command a run refused, `<ID> not run: the command …; <ROOT_TOOLS>`, its ID captured. */
const REFUSED_COMMAND = new RegExp(String.raw`(?:^|; )(\S+) not run: the command [^;]*; ${ROOT_TOOLS}`, "g");

/**
 * What the reason of the run `run`, not run, says stands in the way of a run again (R-085 Change 5), by the forms its
 * runner writes it in: the IDs whose command it refused (`ROOT_TOOLS`), AC-gate's among them when the gate command was
 * refused, and whether the gate had no command, since the limits file sets none (`GATE_SETTING`). Any other reason, as
 * a worktree git could not make or a lost runner, gives neither.
 */
export function notRunCauses(run: CriteriaRun): { readonly refused: readonly string[]; readonly noGate: boolean } {
	const reason = run.reason ?? "";
	const refused = [...reason.matchAll(REFUSED_COMMAND)].flatMap(([, id]) => (id === undefined ? [] : [id]));
	const gate = reason.indexOf(`${GATE_ID} not run: `);
	return { refused, noGate: gate >= 0 && reason.includes(GATE_SETTING, gate) };
}

/** What a tail leaves out, as its cut line says it: its lines and bytes, with commas between thousands. */
function cutText(cut: OutputCut): string {
	const lines = `${cut.lines.toLocaleString("en-US")} ${cut.lines === 1 ? "line" : "lines"}`;
	return `${lines}, ${cut.bytes.toLocaleString("en-US")} bytes left out above`;
}
