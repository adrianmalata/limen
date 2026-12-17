/**
 * How a seat tool ends (T-02): its one ending and the one renderer of its failure, the sink of the failures a run names
 * once every other item is done, the read of a file it cannot do without, and its text: counts in words, what a file
 * that must be root's is, and every line made safe for root's terminal and the journal. Every seat tool's entry point
 * shares it, so their failures and their text follow one rule (T-25). Every seat tool fails with Limen's error type
 * (T-01, D-269 (4) (a)): its class, its code, its message, which ends with the step that sets it right when that step
 * is no Limen command, and `next`, a Limen command or null; a broken invariant of a tool's own code is one too, of class
 * internal, whose stack the renderer prints (R-226 Decision 1).
 */
import type { Stats } from "node:fs";
import { readFile } from "node:fs/promises";
import { inspect } from "node:util";
import { EXIT_CODES, environmentError, finalLine, LimenError } from "../src/outcome.ts";
import type { SyncSideFailureSink } from "../src/side.ts";

/** A seat tool's exit code and its text; only the tool's entry point sets the code and prints the text. */
export type SeatOutcome = { readonly code: number; readonly stdout: string; readonly stderr: string };

/** The exit code and the stderr text of a seat tool's failure, as the renderer gives them (`failureOutcome`). */
export type FailureOutcome = { readonly code: number; readonly stderr: string };

/**
 * The one ending of every seat tool (T-02, D-269 (4) (a)): the outcome its run `work` gives, or, when the run throws,
 * the outcome `failed` makes of the renderer's exit code and stderr text for the thrown value (`failureOutcome`), which
 * keeps what the tool said before it. Only a handler reads a thrown value, so this is a seat tool's one handler of its
 * own failure, listed with its reason among the handler scan's exceptions (test/structure.test.ts, R-240 Decision 1).
 */
export async function toolOutcome(
	work: () => Promise<SeatOutcome>,
	failed: (failure: FailureOutcome) => SeatOutcome,
): Promise<SeatOutcome> {
	try {
		return await work();
	} catch (error) {
		return failed(failureOutcome(error));
	}
}

/**
 * The sink of a run that names what it could not do once every other item is done, so one item never stops the rest
 * (T-01, z. 10): each failure is the line `<channel>: <reason>` added to `lines`, which the run's failure lists
 * (RUN_INCOMPLETE), so a failure leaves the run's path only until the run ends with it.
 */
export function problemSink(lines: string[]): SyncSideFailureSink {
	return {
		add: ({ channel, error }) => {
			lines.push(`${channel}: ${reason(error)}`);
		},
	};
}

/**
 * The exit code and the stderr text of a seat tool's thrown value `error` (T-02, D-269 (4) (a)), which its entry point
 * prints after what the tool said before the failure: a Limen error its message, printable with its newlines kept, for
 * class internal then the stack of its cause when it has one, else its own, as src/main.ts prints it, then the final
 * line of its class, code and next, with its class's exit code; any other value an internal error, `internal error: `
 * and the value as `inspect` shows it, with its stack, then the final line of class internal, exit 5.
 */
export function failureOutcome(error: unknown): FailureOutcome {
	if (error instanceof LimenError) {
		const line = finalLine({ class: error.class, code: error.code, next: error.next });
		const stack = error.class === "internal" ? `${printable(stackOf(error), "keep")}\n` : "";
		return { code: EXIT_CODES[error.class], stderr: `${printable(error.message, "keep")}\n${stack}${line}\n` };
	}
	const line = finalLine({ class: "internal", code: "INTERNAL", next: null });
	return { code: EXIT_CODES.internal, stderr: `internal error: ${printable(inspect(error), "keep")}\n${line}\n` };
}

/**
 * The stack an internal error `error` ends with (T-02): its cause's, from the value that was thrown, when the cause is
 * an error with a stack, else its own.
 */
function stackOf(error: LimenError): string {
	const origin = error.cause instanceof Error && error.cause.stack ? error.cause : error;
	return origin.stack ?? inspect(origin);
}

/**
 * INTERNAL (exit 5, T-02): an invariant that the tool's own earlier checks guarantee does not hold, a bug of the tool,
 * whose stack its failure keeps (R-226 Decision 1); `cause` is the value a step threw, when there is one.
 */
export function internalFailure(message: string, cause?: unknown): LimenError {
	return new LimenError({ class: "internal", code: "INTERNAL", message, next: null, cause });
}

/**
 * PATH_UNREADABLE (exit 4): a file or a folder the tool needs, at `path`, that a read fails on with `error` for another
 * reason than its absence, which a tool expects only where it checks it (T-01); its message names the path and the
 * reason, and ends with `step`, the step that sets it right.
 */
export function unreadablePath(path: string, error: unknown, step: string): LimenError {
	return environmentError("PATH_UNREADABLE", `cannot read ${path}: ${reason(error)}; ${step}`);
}

/** What an error says: its message, or the value itself. */
export const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** `1 project`, `2 projects`; `plural` for a noun whose plural is not the noun with an `s`. */
export const counted = (count: number, noun: string, plural = `${noun}s`) => `${count} ${count === 1 ? noun : plural}`;

/** The permission bits of `info` as four octal digits, as `install -m` takes them. */
export const modeOf = (info: Stats) => (info.mode & 0o7777).toString(8).padStart(4, "0");

/**
 * What `info`, not followed through a link, is, for a refusal of a file or a folder that must be root's with a given
 * mode, such as the alerts' topic file and the `main` watcher's entries: its kind, its owner and its mode.
 */
export function shapeOf(info: Stats, rootUid: number): string {
	const kind = info.isSymbolicLink()
		? "a symbolic link"
		: info.isFile()
			? "a file"
			: info.isDirectory()
				? "a folder"
				: "no file or folder";
	const owner = info.uid === rootUid ? "root's" : `uid ${info.uid}'s`;
	return `${kind}, ${owner}, mode ${modeOf(info)}`;
}

/**
 * The text of a file the tool cannot do without, such as the password file; a failed read ends it with PATH_UNREADABLE
 * (exit 4), whose step makes the file readable and runs `retry`.
 */
export async function requiredText(path: string, retry: string): Promise<string> {
	try {
		return await readFile(path, "utf8");
	} catch (error) {
		throw unreadablePath(path, error, `make ${path} readable, then run ${retry}`);
	}
}

/**
 * `text` with each control character (C0, DEL, C1) but tab written as `\xNN`, newlines too unless they are kept as
 * line breaks: job folders, the registries and the password file are written by other accounts, and git prints names
 * and messages from the repository, so none of them may send a control sequence to root's terminal or split a line.
 */
export function printable(text: string, newlines: "keep" | "escape"): string {
	return text.replace(/\p{Cc}/gu, (char) =>
		char === "\t" || (char === "\n" && newlines === "keep")
			? char
			: `\\x${char.charCodeAt(0).toString(16).padStart(2, "0")}`,
	);
}
