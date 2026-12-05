/**
 * How the seat's tools run a system program (T-25): to its end, within a time bound and an output cap, with the
 * environment and the folder the caller gives or else their own, and what it did as data, so that its exit code decides
 * and a program that cannot start says why. `seat/alerts.ts` runs the install's tools through it,
 * `seat/main-watch.ts` its git and ssh and `seat/owner-channel.ts` its git, the last with its standard input, each
 * through an injected `Runner`, which a test replaces. The coordinator's
 * start (seat/coordinator.ts) runs the coordinator's session through it on the caller's terminal, with no bound, since
 * the session lasts as long as the owner keeps it.
 */
import { spawnSync } from "node:child_process";
import { limitValue } from "../src/limit-registry.ts";

/** The bound of a program whose caller gives none. */
const PROGRAM_TIMEOUT_MS = 60_000;
/**
 * The most bytes a bounded program may write; beyond it the program is ended and fails, so a caller that reads a file
 * whole through a program reads its size first (seat/owner-channel.ts's land-owner, R-135 Decision 12).
 */
export const MAX_OUTPUT_BYTES = limitValue("output-bytes");

/**
 * What a system program did: its exit status, null when it did not run to one; the signal that ended it; its output;
 * why it did not start.
 */
export type Ran = {
	readonly status: number | null;
	readonly signal?: NodeJS.Signals;
	readonly stdout: string;
	readonly stderr: string;
	readonly error?: string;
};
/**
 * The environment a program gets in place of the caller's own, its working folder, its time bound, and the text of its
 * standard input (none by default); `terminal` runs it on the caller's terminal (its standard input, output and error)
 * with no time bound, so its output is not kept.
 */
export type RunOptions = {
	readonly env?: NodeJS.ProcessEnv;
	readonly cwd?: string;
	readonly timeoutMs?: number;
	readonly input?: string;
	readonly terminal?: true;
};
/** Runs a system program to its end. */
export type Runner = (argv: readonly [string, ...string[]], options?: RunOptions) => Ran;

/**
 * A system program run to its end, bounded unless it runs on the terminal; a program that cannot start, or that its
 * bound ends, says why.
 */
export function runProgram([program, ...args]: readonly [string, ...string[]], options: RunOptions = {}): Ran {
	const result = spawnSync(program, args, {
		encoding: "utf8",
		...(options.terminal
			? { stdio: "inherit" as const }
			: { timeout: options.timeoutMs ?? PROGRAM_TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES }),
		...(options.env === undefined ? {} : { env: options.env }),
		...(options.cwd === undefined ? {} : { cwd: options.cwd }),
		...(options.input === undefined || options.terminal ? {} : { input: options.input }),
	});
	return {
		status: result.status,
		...(result.signal ? { signal: result.signal } : {}),
		stdout: result.stdout ?? "",
		stderr: result.stderr ?? "",
		...(result.error ? { error: result.error.message } : {}),
	};
}

/** Whether `result` is a failure: the program did not start, did not end within its bound, or exited non-zero. */
export const failed = (result: Ran) => result.error !== undefined || result.status !== 0;
/** Why `result` failed: why it did not start or end, else what it wrote to stderr, else its exit status. */
export const why = (result: Ran) => result.error ?? (result.stderr.trim() || `exit ${result.status ?? "unknown"}`);
