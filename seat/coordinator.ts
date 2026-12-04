/**
 * The start of a project's coordinator (A-033, A-029, A-025, A-094, D-179): a seat tool of the root-owned release,
 * which the agents' account runs by absolute path (D-010) in the Herdr pane where the owner talks to the coordinator,
 * so no `limen` or `pi` on the account's PATH decides what starts. In order: the system requirements (T-12 (2),
 * T-32 (3)); the project root, the real path of the folder the owner names, which holds `.agents/limen`, whose owner
 * must be the account that runs the tool, checked before any git call on it, and which is its own workspace root or
 * Git top-level, so the coordinator's hooks, its context message and its commands read one root (D-179 (1)); the
 * project's published copy, from which its hooks read every project file of its prompts, so a start with none refuses
 * before it registers anything (A-011 (a), D-181 (3)); the Node that runs the tool, on which Pi runs, then Pi's CLI file
 * and the bridge of root's install, checked as spawn checks them (A-025, D-201); the coordinator agent folder, root's
 * alone with what it holds and every folder above it but for root's link to the coordinator's store of logins (A-094,
 * R-128, D-202); the route of root's seat file (T-03, A-030); the registration, which refuses a second live
 * coordinator of the project and replaces a gone one (A-033); in a Herdr
 * pane, the tab's name, the project folder's name (T-24, D-179 (6)); then Pi, in the coordinator's systemd user scope
 * (A-029) on this terminal, in the project root, with the coordinator's argv (src/runtime/coordinator-session.ts) and
 * an allow-list environment, which passes no test knob (src/config.ts, D-179 (4), T-03). The tool's own process is
 * the registered one and the parent of the scope; it ends with Pi's exit code, or with a seat failure of T-02's
 * classes when a signal ended Pi, and leaves the registration, which the next start finds gone. A refusal runs nothing.
 *
 *   /usr/bin/node /opt/limen/seat/coordinator.ts start <project folder>   the agents' account, in the coordinator's pane
 */
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspect } from "node:util";
import { at, matching, object, parseJson } from "../src/boundary.ts";
import { coordinatorEnvironment } from "../src/config.ts";
import { EXIT_CODES, LimenError } from "../src/outcome.ts";
import { ENGINE_SETUP, type EngineInstall, engineInstall } from "../src/platform/engine-install.ts";
import { storeLinks } from "../src/platform/job-agent-folder.ts";
import { platform } from "../src/platform/platform.ts";
import { checkRequirements } from "../src/platform/requirements.ts";
import { rootOwnedProblem, rootOwnedTop, rootOwnedTreeProblem } from "../src/platform/root-owned.ts";
import { SWEEP_PATH } from "../src/platform/systemd-units.ts";
import { checkoutRoot } from "../src/project/git.ts";
import { COPY_INSTALL, promptRoot } from "../src/project/published-copy.ts";
import { COORDINATOR_START, registerCoordinator, registrationFile } from "../src/runtime/coordinator-registration.ts";
import {
	type CoordinatorRoute,
	coordinatorArgv,
	coordinatorId,
	coordinatorScope,
	coordinatorSessions,
} from "../src/runtime/coordinator-session.ts";
import { engineWriter, nodeWriter } from "../src/runtime/engine.ts";
import { missingPath } from "../src/system-error.ts";
import { failed, type Ran, type Runner, runProgram, why } from "./program.ts";
import { printable, reason, SeatFailure, type SeatOutcome } from "./tool-outcome.ts";
import { COORDINATOR_ROUTE_FILE } from "./units.ts";

const USAGE = `${COORDINATOR_START} <project folder>`;
/**
 * The start tool's entry for T-28 (1) (D-075): the refusal and usage codes of src/ that the start's own path throws,
 * which test/registry.test.ts declares beside the registry's entries, since the tool is a seat file and no `limen`
 * command, so no registry entry holds them. Its other refusals are its own (`SeatFailure`), outside src/.
 */
export const START_ENTRY: { readonly name: string; readonly refuses: readonly string[] } = {
	name: "seat/coordinator.ts start",
	refuses: ["COORDINATOR_LIVE"],
};
/** The fields of the route file, in the order Pi takes them. */
const ROUTE_FIELDS = ["provider", "model", "thinking"] as const;
/** A route field's value: one word, as Pi takes a provider, a model id or a reasoning level. */
const WORD = /^\S+$/;
/** The permission bits of a coordinator's session folder: the account's alone, as Pi keeps its own sessions. */
const SESSIONS_MODE = 0o700;

export type CoordinatorInput = {
	/** The command-line arguments: `start` and the project folder. */
	readonly args: readonly string[];
	/** The environment of the shell that runs the tool, whose allow-listed names the coordinator gets (src/config.ts). */
	readonly environment: NodeJS.ProcessEnv;
	/** The system requirements' check (src/platform/requirements.ts), which a test replaces. */
	readonly requirements: () => void;
	/** Runs Herdr's rename of the tab and the coordinator's scope, which a test replaces. */
	readonly run: Runner;
	/** Root's route file of the coordinator: /etc/limen/coordinator-route.json on the seat (seat/units.ts). */
	readonly routeFile: string;
	/** The uid of the account that runs the tool, which must own the project root; a test gives its own. */
	readonly uid: number;
};

/**
 * The tool's exit code, from Pi's end once Pi ran (`piEnd`), and its text, with every control character escaped; only
 * the entry point sets the code. A refusal's first line starts with its code.
 */
export async function runCoordinator(input: CoordinatorInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const lines = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	try {
		const code = await start(input, said);
		return { code, stdout: "", stderr: lines() };
	} catch (error) {
		if (error instanceof SeatFailure) {
			const stderr = `${lines()}${printable(error.message, "keep")}\nnext: ${printable(error.next, "keep")}\n`;
			return { code: error.exitCode, stdout: "", stderr };
		}
		return { code: 5, stdout: "", stderr: `${lines()}internal error: ${printable(inspect(error), "keep")}\n` };
	}
}

/** The start, step by step; returns the exit code of Pi's end. */
async function start(input: CoordinatorInput, said: string[]): Promise<number> {
	const [command, folder, ...rest] = input.args;
	if (command !== "start" || folder === undefined || rest.length > 0) {
		const given = input.args.length === 0 ? "nothing" : input.args.join(" ");
		throw new SeatFailure(2, `usage: ${USAGE} (given: ${given})`, `in the coordinator's Herdr pane: ${USAGE}`);
	}
	const retry = `${COORDINATOR_START} ${folder}`;
	await asSeatFailure(input.requirements, () => `install or fix what it names, then run ${retry}`);
	const root = namedRoot(folder, retry);
	checkAccount(root, input.uid, retry);
	await asSeatFailure(
		() => checkOwnRoot(root),
		() => `fix git, then run ${retry}`,
	);
	await asSeatFailure(
		() => promptRoot(root),
		() => `as root: ${COPY_INSTALL} (step 5.1 of the deployment), then run ${retry}`,
	);
	await asSeatFailure(checkNode, () => retry);
	const install = engineInstall();
	await asSeatFailure(
		() => checkEngine(install),
		() => `as root: ${ENGINE_SETUP}, then run ${retry}`,
	);
	checkAgentFolder(install, retry);
	const route = readRoute(input.routeFile, retry);
	const pane = input.environment.HERDR_ENV === "1" ? input.environment.HERDR_PANE_ID || undefined : undefined;
	await asSeatFailure(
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
 * The tool's exit code once the scope `scope` ran: Pi's own; PI_SIGNALLED (exit code 4) for a Pi that a signal ended,
 * which gave no exit code of its own, since each exit code is one of T-02's classes, never 126-255, and the next step
 * is a new start; SCOPE_FAILED (exit code 4) for a scope command that could not run, which no signal of Pi's explains.
 */
function piEnd(ran: Ran, scope: string, retry: string): number {
	if (ran.error === undefined && ran.status !== null) {
		return ran.status;
	}
	if (ran.error === undefined && ran.signal !== undefined) {
		throw new SeatFailure(
			4,
			`PI_SIGNALLED: Pi ended by ${ran.signal} in the coordinator's scope ${scope}, with no exit code of its own`,
			retry,
		);
	}
	throw new SeatFailure(
		4,
		`SCOPE_FAILED: the coordinator's scope ${scope} did not run Pi to its end: ${ran.error ?? "it ended with no exit code and no signal"}`,
		`check systemd-run --user --scope true in this pane, then run ${retry}`,
	);
}

/**
 * The value of `step`, or, for a Limen failure it throws, the seat's failure of the same class (T-02) with its code
 * first and the next command `next` gives; an internal error goes on as it is.
 */
async function asSeatFailure<T>(step: () => T | Promise<T>, next: (error: LimenError) => string): Promise<T> {
	try {
		return await step();
	} catch (error) {
		if (!(error instanceof LimenError) || error.class === "internal") {
			throw error;
		}
		throw new SeatFailure(EXIT_CODES[error.class], `${error.code}: ${error.message}`, next(error));
	}
}

/** A refusal of the folder the owner named as the project root (exit code 2: a wrong argument). */
function badRoot(message: string, next: string): SeatFailure {
	return new SeatFailure(2, `BAD_PROJECT_ROOT: ${message}`, next);
}

/**
 * The real path of the folder `folder`, which must be a folder and hold `.agents/limen`, else BAD_PROJECT_ROOT (exit
 * code 2) naming it; it runs no git, so the account check reads the folder before any git does (`checkAccount`).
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
		throw error;
	}
	if (!statSync(real).isDirectory()) {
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
 * Refuses with BAD_PROJECT_ROOT (exit code 2), naming the root found, unless the folder `root` is its own workspace root
 * or Git top-level: the start never moves to another root than the one the owner named (D-179 (1)).
 */
function checkOwnRoot(root: string): void {
	const found = checkoutRoot(root);
	if (found !== root) {
		throw badRoot(
			`${root} is not its own project root: its Git top-level is ${found}`,
			`${COORDINATOR_START} ${found}`,
		);
	}
}

/**
 * Refuses with COORDINATOR_ACCOUNT (exit code 4) unless the account of uid `uid` owns the folder `root`, root's
 * included: the tool registers its own process and runs Pi with its caller's home, so another account would become the
 * project's coordinator, with that account's files and rights. It runs before any git call on the folder, since git
 * refuses a repository that another account owns, whose settings can name commands git runs.
 */
function checkAccount(root: string, uid: number, retry: string): void {
	const owner = statSync(root).uid;
	if (owner === uid) {
		return;
	}
	throw new SeatFailure(
		4,
		`COORDINATOR_ACCOUNT: the project root ${root} belongs to uid ${owner}, and the tool runs as uid ${uid}; the coordinator runs as the account that owns its project`,
		`as the account of uid ${owner}, run ${retry}`,
	);
}

/**
 * Throws spawn's failure for the Node that runs the tool (`nodeWriter`, src/runtime/engine.ts) while it is missing or
 * not root's alone up to `/`: the coordinator's Pi runs on it (src/runtime/coordinator-session.ts), and a start typed
 * with the agents' own `node` would run the coordinator on a Node any job can replace (D-201). Its own step, ahead of
 * the install's, so the next step is the start with root's Node, which `COORDINATOR_START` holds, not the engine's
 * install, which would not help.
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
	throw new SeatFailure(
		4,
		`COORDINATOR_AGENT_FOLDER: the coordinator agent folder ${folder} ${state}: ${problem.text}; the coordinator runs Pi with it as its agent folder, from which the bridge takes Claude Code's path and the sources of its settings`,
		`as root: ${ENGINE_SETUP}, then run ${retry}`,
	);
}

/** The validator of the route file (src/boundary.ts, T-27 (2)): its three fields, each one word, and no other. */
function routeOf(value: unknown, field: string): CoordinatorRoute {
	const fields = object(ROUTE_FIELDS)(value, field);
	const word = (key: (typeof ROUTE_FIELDS)[number]) => matching(WORD, "one word")(fields.get(key), at(field, key));
	return { provider: word("provider"), model: word("model"), thinking: word("thinking") };
}

/**
 * The coordinator's route from root's seat file `file`; COORDINATOR_ROUTE (exit code 4) while the file is missing, is
 * not root's alone with every folder above it, cannot be read, or lacks a field, naming the file and the field
 * (T-03, A-030): no flag and no variable gives the route, and no default stands in for it.
 */
function readRoute(file: string, retry: string): CoordinatorRoute {
	const next = `as root, write ${file} as {"provider": …, "model": …, "thinking": …}, root's and writable by no one else, then run ${retry}`;
	const refuse = (message: string) => new SeatFailure(4, `COORDINATOR_ROUTE: ${message}`, next);
	const problem = rootOwnedProblem(file, rootOwnedTop());
	if (problem !== undefined) {
		const state = problem.kind === "missing" ? "has no route file" : "has a route file that is not root's alone";
		throw refuse(`the coordinator ${state}: ${problem.text}`);
	}
	let text: string;
	try {
		text = readFileSync(file, "utf8");
	} catch (error) {
		throw refuse(`cannot read the coordinator's route file ${file}: ${reason(error)}`);
	}
	const route = parseJson(file, text, routeOf);
	if (route instanceof LimenError) {
		throw refuse(route.message);
	}
	return route;
}

/**
 * In a Herdr pane, names the pane's tab with the project folder's name (T-24, D-179 (6)), by Herdr as the coordinator's
 * environment finds it; a rename that fails leaves the tab's name, which the tool says, and starts the coordinator
 * still, since the name only shows the owner which tab it is.
 */
function nameTab(input: CoordinatorInput, root: string, environment: NodeJS.ProcessEnv, said: string[]): void {
	const tab = input.environment.HERDR_TAB_ID;
	if (input.environment.HERDR_ENV !== "1" || !tab) {
		return;
	}
	const ran = input.run(["herdr", "tab", "rename", tab, basename(root)], { env: environment });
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
		requirements: checkRequirements,
		run: runProgram,
		routeFile: COORDINATOR_ROUTE_FILE,
		uid: process.getuid?.() ?? -1,
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
