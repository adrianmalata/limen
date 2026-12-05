// The one module that starts Limen's own CLI (D-061 (4), T-26 (4), T-25 (1)): a job's wrapper, which prints no final
// line; a command started in the background, whose output nobody reads; and a command whose final line the caller
// reads, through the client function `readOutcome`, never the text for people before it. It also names Limen's
// systemd user scopes (A-029), and tells a job's scope among other units (A-036): a job's wrapper starts in the job's
// own scope, so the engine, its tools and whatever they detach run there, outside the spawner's cgroup; what a job's
// end starts runs in a scope of its own, so the end of the job's scope does not end it (src/job/finalize.ts), and so
// does each command of a criteria run, so its time limit ends all it started (R-159).
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { jobTemporaryFolder, type WrapperValues, wrapperEnvironment } from "../config.ts";
import { JOB_ID } from "../job/id.ts";
import { appendLimenLog } from "../job/record.ts";
import { LimenError, type Outcome, type Output, readOutcome } from "../outcome.ts";
import { jobAgentFolder } from "../platform/job-agent-folder.ts";
import { platform, type ScopedProcess } from "../platform/platform.ts";
import { engineRoute, runsBridgeIsolated } from "./engine.ts";

/** This package's entry point, which runs under this node. */
const CLI = fileURLToPath(new URL("../../bin/limen", import.meta.url));

/**
 * Where a run of the CLI runs and as whom: `cli` names the CLI at another path, which runs as a program (the GitHub
 * poller's installed copy); `user` runs it as that user through `sudo -n -u <user> --`, so it never asks for a
 * password. Without `env` the run inherits this process's environment.
 */
export type RunOptions = {
	readonly cli?: string;
	readonly user?: string;
	readonly cwd?: string;
	readonly env?: NodeJS.ProcessEnv;
	readonly timeout?: number;
};
/**
 * A finished run of the CLI: its final line, read by the client function, and the output it came from. A run that left
 * no valid final line, as when it did not start or `sudo` refused it, has the internal failure the reader names, so a
 * caller sees a failed run; `error` is the start's own error when there was one.
 */
export type LimenRun = { readonly outcome: Outcome; readonly output: Output; readonly error?: Error };

/** Runs the CLI with `args`, waits for it and reads its final line (T-26 (4), T-37 (2)). */
export function runLimen(args: readonly string[], options: RunOptions = {}): LimenRun {
	const cli = options.cli ?? CLI;
	const program = options.user !== undefined ? "sudo" : options.cli !== undefined ? options.cli : process.execPath;
	const words = [
		...(options.user !== undefined ? ["-n", "-u", options.user, "--", cli] : options.cli !== undefined ? [] : [cli]),
		...args,
	];
	const result = spawnSync(program, words, {
		encoding: "utf8",
		...(options.cwd === undefined ? {} : { cwd: options.cwd }),
		...(options.env === undefined ? {} : { env: options.env }),
		...(options.timeout === undefined ? {} : { timeout: options.timeout }),
	});
	const output = { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
	return { outcome: finalOutcome(output), output, ...(result.error === undefined ? {} : { error: result.error }) };
}

/** The final line of `output`, or the failure the client function names when it has none. */
function finalOutcome(output: Output): Outcome {
	try {
		return readOutcome(output);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		return { class: error.class, code: error.code, next: error.next };
	}
}

/** The words around a job's id in the unit of its scope. */
const JOB_SCOPE_PREFIX = "limen-job-";
const JOB_SCOPE_SUFFIX = ".scope";
/**
 * The unit of the systemd user scope of the job `id` (A-029): one per job, named by its full id (T-20), so that every
 * reader of the seat's scopes can tell a job's scope from any other.
 */
export function jobScope(id: string): string {
	return `${JOB_SCOPE_PREFIX}${id}${JOB_SCOPE_SUFFIX}`;
}
/**
 * The job whose scope is the unit `unit`, as `jobScope` names it, so a reader of the seat's units tells a job's scope
 * from any other (A-036); undefined for any other unit.
 */
export function jobOfScope(unit: string): string | undefined {
	if (!(unit.startsWith(JOB_SCOPE_PREFIX) && unit.endsWith(JOB_SCOPE_SUFFIX))) {
		return undefined;
	}
	const id = unit.slice(JOB_SCOPE_PREFIX.length, -JOB_SCOPE_SUFFIX.length);
	return JOB_ID.test(id) ? id : undefined;
}

/**
 * The scope of the job this process runs in, the unit of its own cgroup that `jobOfScope` reads as a job's; undefined
 * outside every job's scope (T-25 (1)). The seat sweep refuses to run there (SWEEP_IN_JOB), and the registered
 * coordinator is never a job (src/runtime/coordinator-registration.ts).
 */
export function ownJobScope(): string | undefined {
	return (platform.ownCgroup() ?? "").split("/").find((part) => jobOfScope(part) !== undefined);
}

/**
 * A new name of a user scope for work that runs outside every job's scope, `limen-run-<token>.scope`; a caller that
 * records the scope before its start, as a criteria run's runner is recorded (R-159 Decision 9), takes it first.
 */
export function runScope(): string {
	return `limen-run-${randomBytes(4).toString("hex")}.scope`;
}

/**
 * Where a start outside the job runs: its folder and environment, its scope (`runScope` by default), its output, and
 * the check of whether it ran (`ScopedStart`).
 */
type OutsideStart = {
	readonly cwd?: string;
	readonly env: NodeJS.ProcessEnv;
	readonly unit?: string;
	readonly output?: number;
	readonly ran?: () => boolean;
};

/**
 * Starts `command` with `args` detached in a new user scope of its own, `options.unit` or a new `runScope()`, so that
 * the end of the job whose finisher started it does not end it; resolves with the process once it runs there, so a
 * finisher that awaits it ends the job's scope only after, and rejects when it could not start.
 */
export async function startOutsideJob(
	command: string,
	args: readonly string[],
	options: OutsideStart,
): Promise<ScopedProcess> {
	const { unit = runScope(), ...rest } = options;
	return platform.startInScope({ unit, command, args, ...rest });
}

/**
 * Starts the CLI with `args` in the background, detached, its output ignored, in a scope of its own (`startOutsideJob`),
 * the one `options.unit` names when given: the group's next round, and the runner of a job's criteria (R-159); resolves
 * once it runs there, and rejects with what the system said when it could not start. Its caller writes that failure
 * where its work is read (T-01), and the next caller starts it again: the next finished team job or `limen group
 * status`, and the seat sweep for a runner.
 */
export async function startLimen(
	args: readonly string[],
	options: { readonly cwd?: string; readonly env: NodeJS.ProcessEnv; readonly unit?: string },
): Promise<void> {
	await startOutsideJob(process.execPath, [CLI, ...args], options);
}

/** The shell that runs a criterion's command, as Node's `shell: true` runs `--prepare` (src/runtime/job-setup.ts). */
const SHELL = "/bin/sh";
/**
 * The script of the shell that runs in place in a criterion's new scope: it makes the file its first word names, the
 * mark that it ran, then becomes `sh -c` of the command, its second word, in the same process.
 */
const MARKED = ': > "$1" && exec /bin/sh -c "$2"';

/**
 * Starts the command of one criterion of a run, or the project's gate, with `sh -c` in a new user scope of its own,
 * outside the job's scope and the runner's (R-159 Decision 5), with its output in the open file `output`; resolves with
 * its scope's unit and its process once it runs there. The shell makes the file `mark` before the command, since a
 * command that ends at once with a failure ends before a read sees it run, and only that file tells it from a start
 * that failed. A time limit's end of that scope reaches every process the command started, one it detached with
 * `setsid` included (A-029), which a signal to its process group would miss.
 */
export async function startCriterion(
	command: string,
	options: { readonly cwd: string; readonly env: NodeJS.ProcessEnv; readonly output: number; readonly mark: string },
): Promise<{ readonly unit: string; readonly process: ScopedProcess }> {
	const { mark, ...where } = options;
	const unit = runScope();
	const ran = () => existsSync(mark);
	const started = await startOutsideJob(SHELL, ["-c", MARKED, "sh", mark, command], { ...where, unit, ran });
	return { unit, process: started };
}

/**
 * Starts a job's wrapper, the CLI's internal run, with what the spawner passes, in the job's own user scope
 * (`jobScope`), in the environment the allow-list builds (T1 of A-004, `wrapperEnvironment`), and it prints no final
 * line, so nobody reads its output. That environment holds the job agent folder and, when the route the spawner passes
 * runs the bridge isolated, the bridge's switch, decided by the same `runsBridgeIsolated` as the job's context message
 * (D-005); the wrapper reads the same route to load the bridge. Before the start the job's own temporary folder is made
 * 0700, so no other account opens it, and the job's log names the spawner's names the list dropped, never a value, so a
 * project tool that fails for a dropped name shows its cause (R-087 (d)). A scope that cannot start is SCOPE_FAILED, an
 * environment failure with what the system said: the job never runs outside its scope (A-029), and the host's user
 * instance is the likely cause, which `limen init` checks.
 */
export async function launchWrapper(id: string, environment: Readonly<WrapperValues>): Promise<ScopedProcess> {
	const route = engineRoute(environment.LIMEN_PROVIDER || undefined, environment.LIMEN_MODEL || undefined);
	const engine = { agentFolder: jobAgentFolder(), bridgeIsolated: runsBridgeIsolated(route) };
	const { environment: env, dropped } = wrapperEnvironment({ ...environment, LIMEN_INTERNAL_RUN: "1" }, engine);
	// E-4: Pi's transpile cache of the extensions goes to the temporary folder; mkdir's mode passes through the umask.
	const temporary = jobTemporaryFolder(environment.LIMEN_JOB_DIR);
	await mkdir(temporary, { recursive: true, mode: 0o700 });
	await chmod(temporary, 0o700);
	if (dropped.length > 0) {
		const names = `${dropped.length} ${dropped.length === 1 ? "name" : "names"}`;
		await appendLimenLog(
			environment.LIMEN_JOB_DIR,
			`environment: dropped ${names} of the spawner: ${dropped.join(", ")}`,
		);
	}
	return platform
		.startInScope({ unit: jobScope(id), command: process.execPath, args: [CLI], env })
		.catch((error: unknown) => {
			throw new LimenError({
				class: "environment",
				code: "SCOPE_FAILED",
				message: `the job's systemd user scope did not start: ${error instanceof Error ? error.message : String(error)}. Every job runs in its own user scope, which needs the account's systemd user instance; root keeps it running with lingering (loginctl enable-linger <account>)`,
				next: null,
				cause: error,
			});
		});
}
