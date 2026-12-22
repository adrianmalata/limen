/**
 * The start of a project's coordinator (A-033, A-029, A-025, A-094, D-179): a seat tool of the root-owned release,
 * which the agents' account runs in the Herdr pane where the owner talks to the coordinator. `limen start` gives its own
 * process over to it with root's Node (src/runtime/coordinator-start.ts, D-300 (2)); the account's PATH finds that
 * `limen`, an accepted risk (A-025), but no `pi` or `node` there runs the coordinator. The long form, by absolute paths,
 * starts it with no `limen` on the PATH. In order: the system requirements (T-12 (2),
 * T-32 (3)); while the egress rule is installed, every proxy name of the agents' profile in the shell's environment,
 * since the coordinator reaches the network only through them (A-106); the project root, the real path of the folder
 * the owner names, which holds `.agents/limen`, whose owner must be the account that runs the tool, checked before any
 * git call on it, and which is its own workspace root or Git top-level, so the coordinator's hooks, its context message
 * and its commands read one root (D-179 (1)); the project's published copy, from which its hooks read every project
 * file of its prompts, so a start with none refuses before it registers anything (A-011 (a), D-181 (3)); the Node that
 * runs the tool, on which Pi runs, then Pi's CLI file and the bridge of root's install, checked as spawn checks them
 * (A-025, D-201); the coordinator agent folder, root's alone with what it holds and every folder above it but for
 * root's link to the coordinator's store of logins (A-094, R-128, D-202); the coordinator's route, from the routes file
 * of the project's published copy (T-03, A-030, R-152); the registration, which refuses a second live coordinator of
 * the project and replaces a gone one (A-033); in a Herdr pane, the tab's name, the project folder's name
 * (T-24, D-179 (6)); then Pi, in the coordinator's systemd user scope (A-029) on this terminal, in the project root,
 * with the coordinator's argv (src/runtime/coordinator-session.ts) and an allow-list environment, which passes no test
 * knob (src/config.ts, D-179 (4), T-03). The tool's own process is the registered one and the parent of the scope; it
 * ends with Pi's exit code from 0 to 125, and with a failure of T-02's classes when a signal ended Pi or the scope gave
 * a status T-02 forbids (`piEnd`), and leaves the registration, which the next start finds gone. A refusal runs
 * nothing. Every failure is Limen's error type, its step at its message's end or, when that step is exactly a start, in
 * `next`, and ends with T-02's final line (seat/tool-outcome.ts, D-269 (4) (a)); so does a Pi that exits 0, since the
 * tool ends `limen start`. A Pi's own status from 1 to 125 has none, since it is no class of T-02.
 *
 *   limen start <project folder>                                          the agents' account, in the coordinator's pane
 *   /usr/bin/node /opt/limen/seat/coordinator.ts start <project folder>   the same, without a `limen` on the PATH
 */
import { existsSync, realpathSync, type Stats, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { constants } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { coordinatorEnvironment, PROXY_NAMES } from "../src/config.ts";
import { EXIT_CODES, environmentError, finalLine, LimenError, type Refusal, usageError } from "../src/outcome.ts";
import { limenCommand } from "../src/parser.ts";
import { ENGINE_SETUP, type EngineInstall, engineInstall } from "../src/platform/engine-install.ts";
import { storeLinks } from "../src/platform/job-agent-folder.ts";
import { platform } from "../src/platform/platform.ts";
import { checkRequirements } from "../src/platform/requirements.ts";
import { rootOwnedTop, rootOwnedTreeProblem } from "../src/platform/root-owned.ts";
import { SWEEP_PATH } from "../src/platform/systemd-units.ts";
import { checkoutRoot } from "../src/project/git.ts";
import { COPY_INSTALL, promptRoot } from "../src/project/published-copy.ts";
import { coordinatorRoute, routesFile } from "../src/project/routes.ts";
import { COORDINATOR_START, registerCoordinator, registrationFile } from "../src/runtime/coordinator-registration.ts";
import {
	coordinatorArgv,
	coordinatorId,
	coordinatorScope,
	coordinatorSessions,
	coordinatorTabName,
} from "../src/runtime/coordinator-session.ts";
import { engineWriter, nodeWriter } from "../src/runtime/engine.ts";
import { codeOf, missingPath } from "../src/system-error.ts";
import { EGRESS_RULES_FILE } from "./egress.ts";
import { failed, type Ran, type Runner, runProgram, why } from "./program.ts";
import { counted, printable, type SeatOutcome, toolOutcome, unreadablePath } from "./tool-outcome.ts";

const USAGE = `${COORDINATOR_START} <project folder>`;
/**
 * The start tool's entry for T-28 (1) (D-075): the refusal and usage codes of src/ that the start's own path throws,
 * which test/registry.test.ts declares beside the registry's entries. The tool is a seat file with a program run of its
 * own, also behind `limen start`, whose entry names only the codes of its own path, so no registry entry holds them. The
 * tool's own codes are Limen errors thrown in seat/, outside the scans of src/.
 */
export const START_ENTRY: { readonly name: string; readonly refuses: readonly string[] } = {
	name: "seat/coordinator.ts start",
	refuses: ["COORDINATOR_LIVE"],
};
/** The permission bits of a coordinator's session folder: the account's alone, as Pi keeps its own sessions. */
const SESSIONS_MODE = 0o700;
/** The first exit status that T-02 forbids, the shell's "cannot run", above which a status is 128 plus a signal's. */
const FIRST_FORBIDDEN = 126;
/** The status a process that a signal ended exits with is this plus the signal's number (E-17). */
const SIGNALLED = 128;

export type CoordinatorInput = {
	/** The command-line arguments: `start` and the project folder. */
	readonly args: readonly string[];
	/** The environment of the shell that runs the tool, whose allow-listed names the coordinator gets (src/config.ts). */
	readonly environment: NodeJS.ProcessEnv;
	/**
	 * The egress rules file, `EGRESS_RULES_FILE` on the seat, whose presence says the egress rule is installed, as its
	 * install writes it first and its removal removes it; a test gives its own.
	 */
	readonly egressRulesFile: string;
	/** The system requirements' check (src/platform/requirements.ts), which a test replaces. */
	readonly requirements: () => void;
	/** Runs Herdr's rename of the tab and the coordinator's scope, which a test replaces. */
	readonly run: Runner;
	/** The uid of the account that runs the tool, which must own the project root; a test gives its own. */
	readonly uid: number;
};

/**
 * The tool's exit code, from Pi's end once Pi ran (`piEnd`), and its text, with every control character escaped; only
 * the entry point sets the code. A failure ends with T-02's final line, after what the tool said (seat/tool-outcome.ts),
 * and a Pi that exits 0 with the line of class ok on stdout.
 */
export async function runCoordinator(input: CoordinatorInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const lines = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	return toolOutcome(
		async () => {
			const code = await start(input, said);
			const line = code === EXIT_CODES.ok ? `${finalLine({ class: "ok", code: null, next: null })}\n` : "";
			return { code, stdout: line, stderr: lines() };
		},
		(failure) => ({ code: failure.code, stdout: "", stderr: `${lines()}${failure.stderr}` }),
	);
}

/** The start, step by step; returns the exit code of Pi's end. */
async function start(input: CoordinatorInput, said: string[]): Promise<number> {
	const [command, folder, ...rest] = input.args;
	if (command !== "start" || folder === undefined || rest.length > 0) {
		const given = input.args.length === 0 ? "nothing" : input.args.join(" ");
		throw usageError("BAD_ARGUMENT", `usage: ${USAGE} (given: ${given}); in the coordinator's Herdr pane: ${USAGE}`);
	}
	const retry = startOf(folder);
	await withStep(input.requirements, () => `install or fix what it names, then run ${retry}`);
	checkProxyNames(input, retry);
	const root = namedRoot(folder, retry);
	checkAccount(root, input.uid, retry);
	checkOwnRoot(
		root,
		await withStep(
			() => checkoutRoot(root),
			() => `fix git, then run ${retry}`,
		),
	);
	await withStep(
		() => promptRoot(root),
		() => `as root: ${COPY_INSTALL} (step 5.1 of the deployment), then run ${retry}`,
	);
	await withStep(checkNode, () => ({ next: retry }));
	const install = engineInstall();
	await withStep(
		() => checkEngine(install),
		() => `as root: ${ENGINE_SETUP}, then run ${retry}`,
	);
	checkAgentFolder(install, retry);
	// A-030, T-03: the project's own route, an owner file of its published copy; no flag, variable or seat file gives it.
	// N12, R-225 Decision 3: a file this account cannot read, told by the read's system error, is set right by root's
	// new write of the copy, not by the owner's change of the entry.
	const route = await withStep(
		() => coordinatorRoute(root),
		(error) =>
			codeOf(error.cause) === undefined
				? `the owner sets the coordinator entry of ${routesFile(root)} through the owner channel's land-owner, then run ${retry}`
				: `as root, write the project's published copy again so this account can read ${routesFile(root)} (${COPY_INSTALL}, step 5.1 of the deployment), then run ${retry}`,
	);
	const pane = input.environment.HERDR_ENV === "1" ? input.environment.HERDR_PANE_ID || undefined : undefined;
	await withStep(
		() => registerCoordinator(root, pane),
		(error) =>
			error.code === "COORDINATOR_LIVE"
				? `go on in that coordinator's session; to start another, end that process first, then run ${retry}`
				: `move ${registrationFile(root)} aside, then run ${retry}`,
	);
	const environment = coordinatorEnvironment(input.environment, {
		agentFolder: install.coordinatorAgentFolder,
		path: SWEEP_PATH,
	});
	nameTab(input, root, environment, said);
	const id = coordinatorId(root);
	await mkdir(coordinatorSessions(id), { recursive: true, mode: SESSIONS_MODE });
	const argv = platform.scopedCommand(coordinatorScope(id), coordinatorArgv(id, route));
	const ran = input.run(argv, { env: environment, cwd: root, terminal: true });
	return piEnd(ran, coordinatorScope(id), retry);
}

/**
 * The tool's exit code once the scope `scope` ran: Pi's own from 0 to 125. Each exit code is one of T-02's classes,
 * never 126-255, so the rest end with exit code 4 and a new start in `next` (N9, R-225 Decision 4): PI_SIGNALLED for
 * a Pi that a signal ended, which gave no exit code of its own, or that exited with 129 to 255, 128 plus a signal's
 * number, as Pi's own handlers of TERM and HUP do (E-17); SCOPE_FAILED for 126 to 128, which no signal gives, and for a
 * scope command that could not run, which no signal of Pi's explains.
 */
function piEnd(ran: Ran, scope: string, retry: string): number {
	if (ran.error === undefined && ran.status !== null && ran.status < FIRST_FORBIDDEN) {
		return ran.status;
	}
	if (ran.error === undefined && ran.status !== null && ran.status > SIGNALLED) {
		throw environmentError(
			"PI_SIGNALLED",
			`Pi exited with status ${ran.status} in the coordinator's scope ${scope}, 128 plus the number of ${signalName(ran.status - SIGNALLED)}: a signal ended it, and its status is no class of T-02`,
			retry,
		);
	}
	if (ran.error === undefined && ran.status !== null) {
		throw environmentError(
			"SCOPE_FAILED",
			`the coordinator's scope ${scope} did not run Pi to its end: it exited with status ${ran.status}, which no signal gives`,
			retry,
		);
	}
	if (ran.error === undefined && ran.signal !== undefined) {
		throw environmentError(
			"PI_SIGNALLED",
			`Pi ended by ${ran.signal} in the coordinator's scope ${scope}, with no exit code of its own`,
			retry,
		);
	}
	throw environmentError(
		"SCOPE_FAILED",
		`the coordinator's scope ${scope} did not run Pi to its end: ${ran.error ?? "it ended with no exit code and no signal"}; check systemd-run --user --scope true in this pane, then run ${retry}`,
	);
}

/** The name of the signal of number `number` as Node knows it, such as SIGTERM for 15, else `signal <number>`. */
function signalName(number: number): string {
	const known = Object.entries(constants.signals).find(([, value]) => value === number);
	return known === undefined ? `signal ${number}` : `${known[0]} (${number})`;
}

/** The start of the coordinator of the project at `folder`, each word as a shell reads it back, so it can be a `next`. */
function startOf(folder: string): string {
	return limenCommand("start", { positionals: [folder] });
}

/** What sets a failure right: words for its message's end, or, when it is exactly a Limen command, its `next` (D-046 (1)). */
type Step = string | { readonly next: string };

/**
 * The value of `work`, or, for a Limen failure of src/ it throws, that failure with its class and code and the start's
 * step that `step` gives: words at its message's end with `next` null, as `countedRecord` (src/job/rounds.ts) joins its
 * step, or a Limen command in `next` alone (D-269 (4) (a)). An internal error goes on as it is.
 */
async function withStep<T>(work: () => T | Promise<T>, step: (error: LimenError) => Step): Promise<T> {
	try {
		return await work();
	} catch (error) {
		if (!(error instanceof LimenError) || error.class === "internal") {
			throw error;
		}
		const given = step(error);
		const [message, next] =
			typeof given === "string" ? [`${error.message}; ${given}`, null] : [error.message, given.next];
		throw new LimenError({ class: error.class, code: error.code, message, next, cause: error });
	}
}

/**
 * Refuses with PROXY_NAMES_MISSING (exit code 4: the pane's environment is the cause), naming each missing name and the
 * rules file, while the egress rules file of `input` exists and the shell's environment lacks a proxy name of the list
 * (src/config.ts), every one of which serves one of the account's network users (R-175 Decision). The rule leaves the
 * agents' account only the proxy, and only a login shell reads the profile that exports the names, so a coordinator
 * started from a plain shell, as Herdr restores a tab after a reboot, would start and then fail every turn (A-106).
 * Without the file the account's network is open, and the names are not needed.
 */
function checkProxyNames(input: CoordinatorInput, retry: string): void {
	if (!existsSync(input.egressRulesFile)) {
		return;
	}
	const missing = PROXY_NAMES.filter((name) => input.environment[name] === undefined);
	if (missing.length === 0) {
		return;
	}
	throw environmentError(
		"PROXY_NAMES_MISSING",
		`the egress rule is installed (${input.egressRulesFile} exists), and this shell lacks ${counted(missing.length, "proxy name")}: ${missing.join(", ")}; the rule leaves the agents' account only the proxy that the names point at, and only a login shell reads the profile that exports them, so a coordinator started here would fail every turn; exec bash -l, then ${retry}`,
	);
}

/**
 * A refusal of the folder the owner named as the project root, BAD_PROJECT_ROOT (exit code 2: a wrong argument), with
 * the step `step` at its message's end.
 */
function badRoot(message: string, step: string): Refusal {
	return usageError("BAD_PROJECT_ROOT", `${message}; ${step}`);
}

/**
 * The real path of the folder `folder`, which must be a folder and hold `.agents/limen`, else BAD_PROJECT_ROOT (exit
 * code 2) naming it; a real path that fails for another reason than a missing path ends with PATH_UNREADABLE (exit 4)
 * naming the folder (R-226), and so does the read of its kind after the real path passed, which only a race fails
 * (R-249). It runs no git, so the account check reads the folder before any git does (`checkAccount`).
 */
function namedRoot(folder: string, retry: string): string {
	const named = resolve(folder);
	let real: string;
	try {
		real = realpathSync(named);
	} catch (error) {
		if (missingPath(error)) {
			throw badRoot(`${named} does not exist`, `name the project's folder: ${USAGE}`);
		}
		throw unreadableRoot(named, error, retry);
	}
	let kind: Stats;
	try {
		kind = statSync(real);
	} catch (error) {
		throw unreadableRoot(real, error, retry);
	}
	if (!kind.isDirectory()) {
		throw badRoot(`${real} is no folder`, `name the project's folder: ${USAGE}`);
	}
	if (!existsSync(join(real, ".agents", "limen"))) {
		throw badRoot(
			`${real} holds no .agents/limen, so it is no Limen project`,
			`run limen init in ${real}, then ${retry}`,
		);
	}
	return real;
}

/**
 * Refuses with BAD_PROJECT_ROOT (exit code 2), naming the root found, with its start in `next`, unless the folder `root`
 * is its own workspace root or Git top-level, `found`: the start never moves to another root than the one the owner named
 * (D-179 (1)).
 */
function checkOwnRoot(root: string, found: string | undefined): void {
	if (found !== root) {
		throw usageError(
			"BAD_PROJECT_ROOT",
			`${root} is not its own project root: its Git top-level is ${found}`,
			found === undefined ? null : startOf(found),
		);
	}
}

/**
 * The failure of a read of the project folder `path` that failed with `error`: PATH_UNREADABLE (exit 4), naming the
 * folder and the reason, with the start again, once the account can read it, as its step (R-226).
 */
function unreadableRoot(path: string, error: unknown, retry: string): LimenError {
	return unreadablePath(path, error, `make ${path} readable for this account, then run ${retry}`);
}

/**
 * Refuses with COORDINATOR_ACCOUNT (exit code 4) unless the account of uid `uid` owns the folder `root`, root's
 * included: the tool registers its own process and runs Pi with its caller's home, so another account would become the
 * project's coordinator, with that account's files and rights. It runs before any git call on the folder, since git
 * refuses a repository that another account owns, whose settings can name commands git runs. A folder whose owner it
 * cannot read ends with PATH_UNREADABLE (exit 4, R-226).
 */
function checkAccount(root: string, uid: number, retry: string): void {
	let owner: number;
	try {
		owner = statSync(root).uid;
	} catch (error) {
		throw unreadableRoot(root, error, retry);
	}
	if (owner === uid) {
		return;
	}
	throw environmentError(
		"COORDINATOR_ACCOUNT",
		`the project root ${root} belongs to uid ${owner}, and the tool runs as uid ${uid}; the coordinator runs as the account that owns its project; as the account of uid ${owner}, run ${retry}`,
	);
}

/**
 * Throws spawn's failure for the Node that runs the tool (`nodeWriter`, src/runtime/engine.ts) while it is missing or
 * not root's alone up to `/`: the coordinator's Pi runs on it (src/runtime/coordinator-session.ts), and a start typed
 * with the agents' own `node` would run the coordinator on a Node any job can replace (D-201). Its own step, ahead of
 * the install's, so the next step is `limen start`, which runs the tool with root's Node, not the engine's install, which
 * would not help.
 */
function checkNode(): void {
	const failure = nodeWriter();
	if (failure !== undefined) {
		throw failure;
	}
}

/**
 * Throws spawn's failure (`engineWriter`, src/runtime/engine.ts) while the install root, Pi's CLI file or the bridge's
 * folder of `install` is missing or not root's alone up to `/`: the coordinator runs that Pi and always loads that
 * bridge (src/runtime/coordinator-session.ts), so each start checks them, not only the seat tool that installs them.
 */
function checkEngine(install: EngineInstall): void {
	const failure = engineWriter(install, true);
	if (failure !== undefined) {
		throw failure;
	}
}

/**
 * Refuses with COORDINATOR_AGENT_FOLDER (exit code 4) while the coordinator agent folder of `install` is missing, or it,
 * an entry below it or a folder above it is not root's alone, by the root-owned check (R-128): Pi and the bridge read
 * their settings there, so a part another account could write would let a job choose what the coordinator runs. The
 * one entry accepted as it is, `auth.json` as root's link to the coordinator's store of logins, comes from the agent
 * folder module (`storeLinks`, D-202); any other link is checked at its target.
 */
function checkAgentFolder(install: EngineInstall, retry: string): void {
	const folder = install.coordinatorAgentFolder;
	const problem = rootOwnedTreeProblem(folder, rootOwnedTop(), storeLinks(install));
	if (problem === undefined) {
		return;
	}
	const state = problem.kind === "missing" ? "is missing" : "is not root's alone with everything in it";
	throw environmentError(
		"COORDINATOR_AGENT_FOLDER",
		`the coordinator agent folder ${folder} ${state}: ${problem.text}; the coordinator runs Pi with it as its agent folder, from which the bridge takes Claude Code's path and the sources of its settings; as root: ${ENGINE_SETUP}, then run ${retry}`,
	);
}

/**
 * In a Herdr pane, names the pane's tab with the project folder's name (`coordinatorTabName`, T-24, D-179 (6)), by
 * Herdr as the coordinator's environment finds it; a rename that fails leaves the tab's name, which the tool says, and
 * starts the coordinator still, since the name only shows the owner which tab it is.
 */
function nameTab(input: CoordinatorInput, root: string, environment: NodeJS.ProcessEnv, said: string[]): void {
	const tab = input.environment.HERDR_TAB_ID;
	if (input.environment.HERDR_ENV !== "1" || !tab) {
		return;
	}
	const ran = input.run(["herdr", "tab", "rename", tab, coordinatorTabName(root)], { env: environment });
	if (failed(ran)) {
		said.push(`the tab ${tab} keeps its name: herdr tab rename failed: ${why(ran)}`);
	}
}

// As seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a symlinked
// path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	// As system(3) does, the tool ignores the terminal's interrupt and quit while Pi runs, so a key that reaches the
	// whole process group ends only what Pi decides, and the registered process stays the parent of the session.
	process.on("SIGINT", () => undefined);
	process.on("SIGQUIT", () => undefined);
	const outcome = await runCoordinator({
		args: process.argv.slice(2),
		environment: process.env,
		egressRulesFile: EGRESS_RULES_FILE,
		requirements: checkRequirements,
		run: runProgram,
		uid: process.getuid?.() ?? -1,
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
