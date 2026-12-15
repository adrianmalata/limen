/**
 * Root's setup of the seat's GitHub module (A-047, D-010, D-174), in the order of the shell script it replaces and with
 * its refusals, each made before any change: it stops the poller's timer, makes the poller's group and account and
 * adds the worker to the group, makes the configuration folder and the poller's state, installs the App's key for the
 * poller alone, grants the poller its read rights by ACL (none on a project's limits file, which the poller reads from
 * the published copy, R-137), writes root's pins, root's settings file `poller.json` in place of the old `poller.env`,
 * which it removes, the narrow sudo policy and the poller's units from their typed definitions (seat/units.ts), and
 * checks that the poller reads its key. The timer stays off until the doctor passes. Node, Herdr and the release at
 * `/opt/limen` are root's own steps before it (docs/seat/agent-setup.md phase 4, seat/deploy.ts, D-008), and it
 * refuses until they are there. It grants rights only along real paths, with `setfacl -P`, and below the folders the
 * poller's account owns it refuses a link before any change and sets owners and modes only through descriptors, so no
 * link moves a change of root's onto another file (A-025). Run again, it changes nothing that is in place but the
 * timer, which it leaves off. Its `units` step writes this version's units alone, for `seat/deploy.ts` at each
 * deployment (R-055). A failure is Limen's error type, its step at its message's end, and ends with T-02's final line
 * (seat/tool-outcome.ts, D-269 (4) (a)); a read of a check that fails for another reason than a missing path is
 * PATH_UNREADABLE, exit 4, naming the path (N6).
 *
 *   node /opt/limen/seat/github-setup.ts install --worker <account> --app-id <n> --key <absolute path>
 *        [--pin <project root> <owner/repo>]…
 *   node /opt/limen/seat/github-setup.ts units
 */
import { constants, existsSync, realpathSync, type Stats } from "node:fs";
import { chmod, lstat, mkdir, open, readFile, readlink, realpath, rm, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicRename, atomicWrite } from "../src/atomic-write.ts";
import { pinPath, projectState, REPOSITORY } from "../src/integrations/github-review.ts";
import {
	KEY_FILE,
	POLLER,
	RELEASE_CLI,
	SETTINGS_FILE,
	STATE_ROOT,
	writeGithubSettings,
} from "../src/integrations/github-settings.ts";
import { environmentError, LimenError, type Refusal, refused, usageError } from "../src/outcome.ts";
import type { ManagerCall } from "../src/platform/platform.ts";
import { placeUnitFiles } from "../src/platform/systemd-units.ts";
import { hasCode, missingPath } from "../src/system-error.ts";
import { accountEntry, foundAccount, foundGroup } from "./accounts.ts";
import { failed, type Runner, runProgram, why } from "./program.ts";
import { type ReadLine, readRegistry, registryOf } from "./registries.ts";
import {
	counted,
	failureOutcome,
	printable,
	reason,
	requiredText,
	type SeatOutcome,
	unreadablePath,
} from "./tool-outcome.ts";
import { accountName, GITHUB_SERVICE, GITHUB_TIMER, githubUnitFiles } from "./units.ts";

const SCRIPT = "/opt/limen/seat/github-setup.ts";
const FLAGS = "--worker <account> --app-id <n> --key <absolute path> [--pin <project root> <owner/repo>]…";
const USAGE = `usage: node ${SCRIPT} install ${FLAGS}\n       node ${SCRIPT} units`;
const AGAIN = "fix the cause, then run the same command again";
/** What a failure to read a seat file during the changes asks root to run once the file is readable. */
const SAME = "the same command again";
/** The flags `install` takes once each, with their values. */
const ONCE = ["--worker", "--app-id", "--key"] as const;
/** The PATH of the system programs the setup runs, root's own folders, as the script it replaces set it. */
const SYSTEM_PATH = "/usr/bin:/bin:/usr/sbin:/sbin";
/** The fixed places of the seat this setup reads and writes, below the seat's root (`/` on the seat). */
const PASSWD = "/etc/passwd";
const GROUP = "/etc/group";
const NODE = "/usr/bin/node";
const CONFIG = dirname(KEY_FILE);
/** The settings file of the shell script this setup replaces, which the poller no longer reads. */
const OLD_SETTINGS = join(CONFIG, "poller.env");
/** The poller's home, which holds its state; `useradd` makes it, and the setup gives it the state's mode. */
const POLLER_HOME = dirname(STATE_ROOT);
const SUDOERS_FOLDER = "/etc/sudoers.d";
const SUDOERS = join(SUDOERS_FOLDER, POLLER);
const UNIT_FOLDER = "/etc/systemd/system";
/** The groups whose member can become root, which the worker must not be in. */
const ADMIN_GROUPS: ReadonlySet<string> = new Set(["sudo", "wheel", "admin"]);
/** The modes the setup gives: root's folder that the poller's group enters, the state, a pin's folder and files. */
const MODES = { config: 0o750, state: 0o710, pins: 0o750, key: 0o600, pin: 0o640, sudoers: 0o440 } as const;
/**
 * The system tools the setup runs, declared here and checked before it changes anything (T-12), each by a call that
 * only prints its version.
 */
const SEAT_TOOLS: ReadonlyArray<{ readonly probe: readonly [string, ...string[]]; readonly need: string }> = [
	{ probe: ["setfacl", "--version"], need: "the setup grants the poller its read rights (the package acl)" },
	{ probe: ["visudo", "-V"], need: "the setup checks the sudo policy before it is in place" },
	{ probe: ["systemd-analyze", "--version"], need: "the setup verifies the units before they are loaded (D-010)" },
	{ probe: ["systemctl", "--version"], need: "the setup stops the timer and reloads the units" },
];

export type GithubSetupInput = {
	/** The command-line arguments: the subcommand and its flags. */
	readonly args: readonly string[];
	/** The folder that stands for `/`, below which lie the seat's fixed places: `/` on the seat; a test gives its own. */
	readonly root: string;
	/** The user id this runs as, and the one that counts as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly run: Runner;
};

/** One root's pin: a registered project and the `owner/repo` the poller may poll for it (D-170). */
type Pin = { readonly project: string; readonly repo: string };
type Flags = { readonly worker: string; readonly appId: number; readonly key: string; readonly pins: readonly Pin[] };
/** What the checks found, which the changes then use; nothing in it was written. */
type Plan = Flags & {
	readonly workerUid: number;
	readonly registry: string;
	/** The folders the poller gets `--x` on, and the files it gets `r--` on, each along its real path. */
	readonly traverse: readonly string[];
	readonly read: readonly string[];
};
/** The poller's account and group, as the seat's files name them once the setup made them. */
type Poller = { readonly uid: number; readonly gid: number };

/** The tool's exit code and its text; only the entry point sets the code. */
export async function runGithubSetup(input: GithubSetupInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	try {
		const [command, ...rest] = input.args;
		if (command === "units") {
			await refreshUnits(input, rest, said);
			return { code: 0, stdout: stdout(), stderr: "" };
		}
		if (command !== "install") {
			throw command === undefined
				? usage("BAD_ARGUMENT", "no subcommand")
				: usage("UNKNOWN_COMMAND", `unknown subcommand ${JSON.stringify(command)}`);
		}
		const plan = await validate(input, rest);
		await apply(input, plan, said);
		return { code: 0, stdout: stdout(), stderr: "" };
	} catch (error) {
		return { ...failureOutcome(error), stdout: stdout() };
	}
}

/**
 * A usage error (exit 2) with the code `code`: what is wrong, `why`, then the usage lines, which are its step, so no
 * other step follows them.
 */
function usage(code: string, why: string): Refusal {
	return usageError(code, `${why}\n${USAGE}`);
}

/** The seat's place `path` below the input's root. */
const at = (input: GithubSetupInput, path: string) => join(input.root, path);

/**
 * The units step of `seat/deploy.ts` (R-055, R-126's open point 3): this version's units of the poller, placed and
 * verified as the install places them, then the manager reloaded; nothing else changes, the timer included.
 */
async function refreshUnits(input: GithubSetupInput, rest: readonly string[], said: string[]): Promise<void> {
	if (rest.length > 0) {
		throw usage("BAD_ARGUMENT", `units takes no arguments (given: ${rest.join(" ")})`);
	}
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: units writes root's units, so it runs only as root; as root: node ${SCRIPT} units`,
		);
	}
	await placeUnits(input, said);
}

/**
 * Every check of the setup, before its first change (T-38 (1)): root, the flags, the worker and its sudo, root's Node
 * and release, the system tools, the key's source, the registry and its projects, and each pin.
 */
async function validate(input: GithubSetupInput, rest: readonly string[]): Promise<Plan> {
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: the setup makes accounts and writes root's files, so it runs only as root; as root: node ${SCRIPT} install ${FLAGS}`,
		);
	}
	const flags = flagsOf(rest);
	const again = `node ${SCRIPT} install ${rest.join(" ")}`;
	const passwd = await requiredText(at(input, PASSWD), again);
	const worker = accountEntry(passwd, flags.worker, PASSWD, `create the account ${flags.worker}, then ${again}`);
	const workerUid = Number(worker.uid);
	requireWorker(flags, worker.home, workerUid);
	requireNoSudo(input, flags.worker, again);
	await requireRootFile(
		input,
		at(input, RELEASE_CLI),
		"the release's CLI",
		"make the root-owned release at /opt/limen",
	);
	await requireRootFile(input, at(input, NODE), "root's Node", "install root's Node", rootNode);
	requireTools(input.run, again);
	await requireKeySource(input, flags.key, again);
	const registry = registryOf(worker.home);
	const lines = await registryLines(registry, again);
	const grants = await grantsOf(input, worker.home, registry, lines, again);
	await requireRealGrants(grants, again);
	requirePinsRegistered(flags.pins, registry, lines, again);
	await requireNoLinks(input, flags.pins, again);
	return { ...flags, workerUid, registry, ...grants };
}

/** The flags of `install`: each of --worker, --app-id and --key once, and --pin as often as root pins a project. */
function flagsOf(rest: readonly string[]): Flags {
	const given = new Map<string, string>();
	const pins: Pin[] = [];
	for (let index = 0; index < rest.length; ) {
		const [flag = "", value, repo] = rest.slice(index, index + 3);
		if (flag === "--pin") {
			pins.push(pinOf(value, repo));
			index += 3;
			continue;
		}
		if (!ONCE.some((each) => each === flag) || value === undefined || given.has(flag)) {
			throw usage("BAD_ARGUMENT", `expected each of ${ONCE.join(", ")} once with its value (given: ${rest.join(" ")})`);
		}
		given.set(flag, value);
		index += 2;
	}
	const missing = ONCE.filter((flag) => !given.has(flag));
	if (missing.length > 0) {
		throw usage("BAD_ARGUMENT", `missing ${missing.join(", ")}`);
	}
	const [worker = "", appId = "", key = ""] = ONCE.map((flag) => given.get(flag));
	if (!accountName(worker)) {
		throw usage(
			"BAD_ACCOUNT_NAME",
			`--worker ${JSON.stringify(worker)} is not a system account name (lower-case letters, digits, - and _)`,
		);
	}
	if (!/^[1-9][0-9]*$/.test(appId) || !Number.isSafeInteger(Number(appId))) {
		throw usage("BAD_APP_ID", `--app-id ${JSON.stringify(appId)} is not the numeric id of a GitHub App`);
	}
	if (!isAbsolute(key)) {
		throw usage("BAD_KEY_PATH", `--key ${JSON.stringify(key)} is not an absolute path`);
	}
	return { worker, appId: Number(appId), key, pins };
}

/** The pin of `--pin <project root> <owner/repo>`. */
function pinOf(project: string | undefined, repo: string | undefined): Pin {
	if (project === undefined || repo === undefined) {
		throw usage("BAD_ARGUMENT", "--pin takes two values: a project root, then the owner/repo of its repository");
	}
	if (!REPOSITORY.test(repo)) {
		throw usage("BAD_REPOSITORY", `--pin needs an owner/repo for ${project} (given: ${JSON.stringify(repo)})`);
	}
	return { project, repo };
}

/** The worker is not root, and the key's source is not in its home, where the worker could replace it. */
function requireWorker(flags: Flags, home: string, uid: number): void {
	if (!Number.isSafeInteger(uid) || uid <= 0) {
		throw refused(
			"WORKER_NOT_OWN_ACCOUNT",
			`refused: the worker ${flags.worker} has uid ${uid}; it must be an account of its own; name such an account with --worker, then run the setup again`,
		);
	}
	if (flags.key === home || flags.key.startsWith(`${home}/`)) {
		throw refused(
			"KEY_IN_WORKER_HOME",
			`refused: the key ${flags.key} lies in the home of the worker ${flags.worker}, which the worker can write; as root, move the key to a root-owned folder outside every worker's home, then run the setup with that --key`,
		);
	}
}

/** The worker has no admin group and no non-interactive sudo, through which it could read the App's key. */
function requireNoSudo(input: GithubSetupInput, worker: string, again: string): void {
	const groups = input.run(["id", "-nG", worker]);
	if (failed(groups)) {
		throw environmentError("CHECK_FAILED", `id -nG ${worker} failed: ${why(groups)}; ${AGAIN}: ${again}`);
	}
	const admin = groups.stdout.split(/\s+/).some((group) => ADMIN_GROUPS.has(group));
	if (admin || !failed(input.run(["sudo", "-n", "-u", worker, "sudo", "-n", "-l"]))) {
		throw refused(
			"WORKER_HAS_SUDO",
			`refused: the worker ${worker} is in a sudo, wheel or admin group or has non-interactive sudo, so it could read the App's key; as root, remove ${worker}'s sudo or admin membership and its non-interactive sudo, then ${again}`,
		);
	}
}

/**
 * What `read` gives for `path`, or undefined when `path` is missing; another failure ends the setup with
 * PATH_UNREADABLE (exit 4, T-01).
 */
async function unlessMissing<T>(path: string, read: (path: string) => Promise<T>): Promise<T | undefined> {
	try {
		return await read(path);
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw unreadablePath(path, error, AGAIN);
	}
}

/**
 * What `read` gives for `path`, a path a check of the setup reads after an earlier read found it there; any failure
 * ends the setup with PATH_UNREADABLE (exit 4), naming the path, the reason and `step`, never an internal error (N6).
 */
async function readOf<T>(path: string, read: (path: string) => Promise<T>, step = AGAIN): Promise<T> {
	try {
		return await read(path);
	} catch (error) {
		throw unreadablePath(path, error, step);
	}
}

/**
 * The first of the real path `real` and the folders above it, up to the seat's root, that is not root's or that its
 * group or others can write; undefined when only root can change each.
 */
async function sharedPart(input: GithubSetupInput, real: string): Promise<string | undefined> {
	for (let entry = real; ; entry = dirname(entry)) {
		const each = await readOf(entry, (path) => stat(path));
		if (each.uid !== input.rootUid || (each.mode & 0o022) !== 0) {
			return entry;
		}
		if (entry === input.root || entry === dirname(entry)) {
			return undefined;
		}
	}
}

/**
 * Why the file at `path` could be changed by another account than root: it is missing, no regular file, or it or a
 * folder above it is not root's or is writable by its group or by others; undefined when only root can change it.
 * The folders are those above its real path, up to the seat's root.
 */
async function rootOnly(input: GithubSetupInput, path: string): Promise<string | undefined> {
	const info = await unlessMissing(path, (each) => lstat(each));
	if (info === undefined) {
		return "is missing";
	}
	if (!info.isFile()) {
		return "is no regular file";
	}
	const real = await readOf(path, (each) => realpath(each));
	const part = await sharedPart(input, real);
	if (part === undefined) {
		return undefined;
	}
	return part === real ? "is not root's alone" : `lies below ${part}, which is not root's alone`;
}

/**
 * Why root's Node at `path` could be changed by another account than root: as `rootOnly` judges a file, and through a
 * link, as phase 4 of docs/seat/agent-setup.md makes `/usr/bin/node` into root's release tree of Node (A-111). The
 * link must be root's, in a folder root's alone with every folder above its real path, since an account that writes
 * there could point it elsewhere, and it must name its real file, since a second link on the way could lie in a folder
 * another account writes, which no check here judges; then its real file is judged as `rootOnly` judges a file.
 */
async function rootNode(input: GithubSetupInput, path: string): Promise<string | undefined> {
	const info = await unlessMissing(path, (each) => lstat(each));
	if (info === undefined || !info.isSymbolicLink()) {
		return rootOnly(input, path);
	}
	if (info.uid !== input.rootUid) {
		return "is a link that root does not own";
	}
	const folder = await readOf(dirname(path), (each) => realpath(each));
	const part = await sharedPart(input, folder);
	if (part !== undefined) {
		return `is a link below ${part}, which is not root's alone`;
	}
	const target = resolve(folder, await readOf(path, (each) => readlink(each)));
	const real = await unlessMissing(target, (each) => realpath(each));
	if (real !== target) {
		return `links to ${target}, which ${real === undefined ? "is missing" : `leads through another link to ${real}`}`;
	}
	const problem = await rootOnly(input, real);
	return problem === undefined ? undefined : `links to ${real}, which ${problem}`;
}

/**
 * Refuses with ROOT_FILE_UNSAFE while root's file `path`, the release's CLI or root's Node, is missing or not root's as
 * `judge` finds it (D-008, D-010).
 */
async function requireRootFile(
	input: GithubSetupInput,
	path: string,
	what: string,
	make: string,
	judge: typeof rootOnly = rootOnly,
): Promise<void> {
	const problem = await judge(input, path);
	if (problem !== undefined) {
		throw refused(
			"ROOT_FILE_UNSAFE",
			`refused: ${what} ${path} ${problem}; the poller runs it as root installed it; as root, ${make} as docs/seat/agent-setup.md phase 4 says, then run the setup again`,
		);
	}
}

/**
 * Runs each probe of `SEAT_TOOLS`; a tool that cannot run ends the setup with MISSING_TOOL (exit 4), as the system
 * requirements name one (src/platform/requirements.ts), before any change (T-12).
 */
function requireTools(run: Runner, again: string): void {
	for (const { probe, need } of SEAT_TOOLS) {
		const ran = run(probe);
		if (failed(ran)) {
			throw environmentError(
				"MISSING_TOOL",
				`${probe[0]} cannot run (${why(ran)}); ${need}; install ${probe[0]}, then ${again}`,
			);
		}
	}
}

/**
 * The key's source is a regular file, no link, and only root can change it or a folder above it, else
 * KEY_SOURCE_UNSAFE (exit 1).
 */
async function requireKeySource(input: GithubSetupInput, key: string, again: string): Promise<void> {
	const problem = await rootOnly(input, key);
	const link = problem === "is no regular file" && (await readOf(key, (each) => lstat(each))).isSymbolicLink();
	if (problem !== undefined) {
		throw refused(
			"KEY_SOURCE_UNSAFE",
			`refused: the key source ${key} ${link ? "is a symbolic link" : problem}; as root, keep the key in a root-owned file with root-owned folders above it, none writable by others, then ${again}`,
		);
	}
}

/**
 * The lines of the worker's registry, which `limen init` writes; a missing one is refused with REGISTRY_MISSING (exit
 * 1) before any change, and one it cannot read, or a line's root it cannot read, ends with PATH_UNREADABLE (exit 4).
 */
async function registryLines(registry: string, again: string): Promise<readonly ReadLine[]> {
	const read = await readRegistry(registry);
	if (read.kind === "absent") {
		throw refused("REGISTRY_MISSING", `refused: ${registry} is missing; run limen init in each project, then ${again}`);
	}
	if (read.kind !== "read") {
		throw unreadablePath(registry, read.error, `${AGAIN}: ${again}`);
	}
	return read.lines.map((line) => {
		if (line.kind === "unreadable") {
			throw unreadablePath(line.path, line.error, `${AGAIN}: ${again}`);
		}
		return line;
	});
}

/**
 * The rights the poller needs, by the narrowest access, as the script it replaces granted them: `--x` on the worker's
 * home and its `.limen`, `r--` on the registry, and `--x` on each registered project and every folder above it but the
 * seat's root, which every account enters. The poller reads a project's github switch from its published copy, which
 * every account reads (folders 0755, files 0644, D-181 (2)), so it gets no right on the checkout's `.agents/`,
 * `.agents/limen/` or limits file, which R-044 OP 9 gave it (R-137 Change 6). A registered project must be its own
 * real path, so that no link moves a right.
 */
async function grantsOf(
	input: GithubSetupInput,
	home: string,
	registry: string,
	lines: readonly ReadLine[],
	again: string,
): Promise<Pick<Plan, "traverse" | "read">> {
	const traverse = new Set([home, join(home, ".limen")]);
	const read = new Set([registry]);
	for (const { root, kind } of lines) {
		if (kind !== "project") {
			continue;
		}
		await requireReal(root, root, again);
		for (let folder = root; folder !== input.root && folder !== dirname(folder); folder = dirname(folder)) {
			traverse.add(folder);
		}
	}
	return { traverse: [...traverse].sort(), read: [...read].sort() };
}

/**
 * Refuses with NOT_REAL_PATH a registered project's path that a symbolic link leads through: root would grant on what
 * it names; a path whose real path cannot be read ends with PATH_UNREADABLE (exit 4, N6).
 */
async function requireReal(path: string, project: string, again: string): Promise<void> {
	if ((await readOf(path, (each) => realpath(each), `${AGAIN}: ${again}`)) !== path) {
		throw refused(
			"NOT_REAL_PATH",
			`refused: the registered project ${project} has ${path}, which is not its real path; register the project by its real path (limen init in it) and remove the other line, then ${again}`,
		);
	}
}

/**
 * Refuses with NOT_REAL_PATH a path that gets a right but is not its own real path: the worker's home, its `.limen`,
 * the registry, and each path of a project, as `seat/alerts.ts` refuses them, since root would grant on what a link
 * names (A-025).
 */
async function requireRealGrants(grants: Pick<Plan, "traverse" | "read">, again: string): Promise<void> {
	for (const path of [...grants.traverse, ...grants.read]) {
		const real = await readOf(path, (each) => realpath(each), `${AGAIN}: ${again}`);
		if (real !== path) {
			throw refused(
				"NOT_REAL_PATH",
				`refused: ${path} is ${real} by its real path, and the setup grants rights only along a real path; make ${path} the folder or file itself, not a link, then ${again}`,
			);
		}
	}
}

/**
 * Refuses with POLLER_ENTRY_UNSAFE, before any change, a link or a wrong kind of entry at a path the setup makes or
 * changes below a folder the poller's account owns (review round 1, finding 1): its home, the root of its state, each
 * pinned project's folder there and each pin. That account can plant a link there, and root would change the owner or
 * the mode of what it names; the changes themselves go through descriptors that a link fails (`folder`, the pins'
 * atomic writes).
 */
async function requireNoLinks(input: GithubSetupInput, pins: readonly Pin[], again: string): Promise<void> {
	const entries: [string, "folder" | "file"][] = [
		[at(input, POLLER_HOME), "folder"],
		[at(input, STATE_ROOT), "folder"],
	];
	for (const { project } of pins) {
		const state = projectState(project, at(input, STATE_ROOT));
		entries.push([state, "folder"], [pinPath(state), "file"]);
	}
	for (const [path, kind] of entries) {
		let info: Stats;
		try {
			info = await lstat(path);
		} catch (error) {
			if (missingPath(error)) {
				continue;
			}
			throw unreadablePath(path, error, `${AGAIN}: ${again}`);
		}
		const wrong = info.isSymbolicLink()
			? "a symbolic link"
			: kind === "folder" && !info.isDirectory()
				? "no folder"
				: kind === "file" && !info.isFile()
					? "no regular file"
					: undefined;
		if (wrong !== undefined) {
			throw refused(
				"POLLER_ENTRY_UNSAFE",
				`refused: ${path} is ${wrong}, below a folder the poller's account owns, so root would change what it names; as root, remove ${path}, then ${again}`,
			);
		}
	}
}

/**
 * Each pin names a project the worker's registry lists, as root's pin of what `limen init` registered (D-170), else
 * PIN_NOT_REGISTERED (exit 1).
 */
function requirePinsRegistered(pins: readonly Pin[], registry: string, lines: readonly ReadLine[], again: string) {
	for (const { project } of pins) {
		if (!lines.some(({ root }) => root === project)) {
			throw refused(
				"PIN_NOT_REGISTERED",
				`refused: --pin names ${project}, which ${registry} does not list; run limen init in ${project} on the worker's account, then ${again}`,
			);
		}
	}
}

/** The changes, in the order of the script the setup replaces; each one in place is written again the same. */
async function apply(input: GithubSetupInput, plan: Plan, said: string[]): Promise<void> {
	stopTimer(input, said);
	const poller = await pollerAccount(input, plan, said);
	await folders(input, poller, said);
	await installKey(input, plan, poller, said);
	grant(input.run, plan, said);
	await writePins(input, plan, poller, said);
	await writeSettings(input, plan, poller, said);
	await writeSudoers(input, plan.worker, said);
	await placeUnits(input, said);
	step(input.run, ["runuser", "-u", POLLER, "--", "test", "-r", at(input, KEY_FILE)], "checking the poller's read");
	said.push(
		`Setup installed with the timer disabled and stopped. The owner switches the github module on in each project's .agents/limen/limits.json ("modules": {"github": true}) through the owner channel's land-owner, which the poller reads once it is published. Log in again as ${plan.worker}, run limen github doctor and repair every finding but the disabled timer (a missing pin: run node ${SCRIPT} install again with --pin <project root> <owner/repo>); then, as root, systemctl enable --now ${GITHUB_TIMER}, and run limen github doctor again.`,
	);
}

/**
 * Disables and stops the poller's timer and stops its service, so no poll runs before the doctor passes and a reboot
 * starts none (the script's first step); a seat with no unit file of them has neither to stop.
 */
function stopTimer(input: GithubSetupInput, said: string[]): void {
	const units = at(input, UNIT_FOLDER);
	if (existsSync(join(units, GITHUB_TIMER))) {
		step(input.run, ["systemctl", "disable", "--now", GITHUB_TIMER], "disabling the timer");
	}
	if (existsSync(join(units, GITHUB_SERVICE))) {
		step(input.run, ["systemctl", "stop", GITHUB_SERVICE], "stopping the service");
	}
	said.push(`${GITHUB_TIMER} is disabled and stopped until the doctor passes`);
}

/** Makes the poller's group and account when the seat has none, adds the worker to the group, and reads their ids. */
async function pollerAccount(input: GithubSetupInput, plan: Plan, said: string[]): Promise<Poller> {
	if (foundGroup(await requiredText(at(input, GROUP), SAME), POLLER) === undefined) {
		step(input.run, ["groupadd", POLLER], "making the group");
		said.push(`made the group ${POLLER}`);
	}
	if (foundAccount(await requiredText(at(input, PASSWD), SAME), POLLER) === undefined) {
		const shell = ["--shell", "/usr/sbin/nologin", "--gid", POLLER, POLLER] as const;
		step(
			input.run,
			["useradd", "--system", "--home-dir", POLLER_HOME, "--create-home", ...shell],
			"making the account",
		);
		said.push(`made the account ${POLLER}, home ${POLLER_HOME}`);
	}
	step(input.run, ["usermod", "-aG", POLLER, plan.worker], "adding the worker to the group");
	said.push(`added ${plan.worker} to the group ${POLLER}`);
	const uid = Number(foundAccount(await requiredText(at(input, PASSWD), SAME), POLLER)?.uid);
	const gid = Number(foundGroup(await requiredText(at(input, GROUP), SAME), POLLER));
	if (!Number.isSafeInteger(uid) || !Number.isSafeInteger(gid)) {
		throw environmentError(
			"POLLER_ACCOUNT_MISSING",
			`the account and the group ${POLLER} are not in ${PASSWD} and ${GROUP}; ${AGAIN}`,
		);
	}
	return { uid, gid };
}

/**
 * Makes the one folder `path` when it is absent, private to root until it is given its owner, its group and its mode
 * through a descriptor opened with `O_NOFOLLOW`: a link planted at `path` fails that open, so root never changes
 * what a link names, and the umask plays no part (review round 1, finding 1). Its parent must exist.
 */
async function folder(path: string, owner: number, gid: number, mode: number): Promise<void> {
	await changed(`making ${path}`, async () => {
		try {
			await mkdir(path, { mode: 0o700 });
		} catch (error) {
			if (!hasCode(error, "EEXIST")) {
				throw error;
			}
		}
		const handle = await open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
		try {
			await handle.chown(owner, gid);
			await handle.chmod(mode);
		} finally {
			await handle.close();
		}
	});
}

/**
 * The configuration folder, root's, which the poller's group enters and lists (0750), and the poller's home and the
 * root of its state, the poller's, which its group only traverses (0710), to its project's folder (D-164). The folders
 * above them are root's (`/etc`, `/var/lib`), so only those are made by path; each of these is made one at a time.
 */
async function folders(input: GithubSetupInput, poller: Poller, said: string[]): Promise<void> {
	for (const path of [CONFIG, POLLER_HOME]) {
		await changed(`making ${dirname(path)}`, () => mkdir(at(input, dirname(path)), { recursive: true }));
	}
	await folder(at(input, CONFIG), input.rootUid, poller.gid, MODES.config);
	for (const path of [POLLER_HOME, STATE_ROOT]) {
		await folder(at(input, path), poller.uid, poller.gid, MODES.state);
	}
	said.push(`made ${CONFIG} (0750, group ${POLLER}) and ${STATE_ROOT} (0710, ${POLLER}'s)`);
}

/** Installs the App's key from root's source for the poller alone (0600); no byte of it is ever printed. */
async function installKey(input: GithubSetupInput, plan: Plan, poller: Poller, said: string[]): Promise<void> {
	const target = at(input, KEY_FILE);
	const owner = { uid: poller.uid, gid: poller.gid };
	await changed(`installing the key ${KEY_FILE}`, async () => {
		await atomicWrite(target, await readFile(plan.key), { mode: MODES.key, owner });
	});
	said.push(`installed the App's key as ${KEY_FILE}, ${POLLER}'s with mode 0600`);
}

/** Grants the poller `--x` on the folders and `r--` on the files of the plan. */
function grant(run: Runner, plan: Plan, said: string[]): void {
	for (const [rights, paths] of [
		["--x", plan.traverse],
		["r--", plan.read],
	] as const) {
		if (paths.length > 0) {
			step(run, ["setfacl", "-P", "-m", `u:${POLLER}:${rights}`, ...paths], `granting ${rights}`);
		}
	}
	said.push(
		`granted ${POLLER} --x on ${counted(plan.traverse.length, "folder")} and r-- on ${counted(plan.read.length, "file")}`,
	);
}

/**
 * Root's pins (D-170): the project's folder of the poller's state, named as the poller names it, the poller's at 0750
 * for its group, holds the pin as root's file at 0640, which the group reads and only root writes. The pin gets its
 * owner and mode on its temp's descriptor before the rename, so no change by path follows in a folder the poller owns.
 */
async function writePins(input: GithubSetupInput, plan: Plan, poller: Poller, said: string[]): Promise<void> {
	const owner = { uid: input.rootUid, gid: poller.gid };
	for (const { project, repo } of plan.pins) {
		const state = projectState(project, at(input, STATE_ROOT));
		await folder(state, poller.uid, poller.gid, MODES.pins);
		await changed(`writing the pin of ${project}`, () =>
			atomicWrite(pinPath(state), `${repo}\n`, { mode: MODES.pin, owner }),
		);
		said.push(`pinned ${repo} for ${project}`);
	}
}

/**
 * Root's settings file of the poller (T-03), root's in the poller's group at 0640, through the settings module's own
 * writer; then the script's `poller.env`, which the poller no longer reads, goes, and the output names it.
 */
async function writeSettings(input: GithubSetupInput, plan: Plan, poller: Poller, said: string[]): Promise<void> {
	const settings = { version: 1, appId: plan.appId, workerUid: plan.workerUid, projectsFile: plan.registry } as const;
	await changed(`writing ${SETTINGS_FILE}`, () =>
		writeGithubSettings(at(input, SETTINGS_FILE), settings, { uid: input.rootUid, gid: poller.gid }),
	);
	said.push(
		`wrote ${SETTINGS_FILE} (root's, group ${POLLER}, 0640): App ${plan.appId}, worker uid ${plan.workerUid}, registry ${plan.registry}`,
	);
	if (existsSync(at(input, OLD_SETTINGS))) {
		await changed(`removing ${OLD_SETTINGS}`, () => rm(at(input, OLD_SETTINGS)));
		said.push(`removed ${OLD_SETTINGS}, which the poller no longer reads; ${SETTINGS_FILE} holds its settings`);
	}
}

/**
 * The narrow sudo policy: the poller may run only the CLI's `github ensure` and `github deliver` as the worker. It is
 * written beside its place under a name with a dot, which sudo skips, checked there by `visudo -cf`, and only then
 * moved into place, so a policy visudo refuses never reaches sudo. The worker traverses `/etc/sudoers.d`, so the
 * doctor reads the file's owner and mode, not its text.
 */
async function writeSudoers(input: GithubSetupInput, worker: string, said: string[]): Promise<void> {
	const target = at(input, SUDOERS);
	const candidate = `${target}.new`;
	const text = [
		`Defaults:${POLLER} secure_path="/usr/bin:/usr/local/bin"`,
		`${POLLER} ALL=(${worker}) NOPASSWD: ${RELEASE_CLI} github ensure *`,
		`${POLLER} ALL=(${worker}) NOPASSWD: ${RELEASE_CLI} github deliver *`,
		"",
	].join("\n");
	await changed(`writing ${SUDOERS}`, async () => {
		await atomicWrite(candidate, text, { mode: MODES.sudoers });
		await chmod(candidate, MODES.sudoers);
	});
	const checked = input.run(["visudo", "-cf", candidate]);
	if (failed(checked)) {
		await changed(`removing ${candidate}`, () => rm(candidate, { force: true }));
		throw environmentError("SUDO_POLICY_INVALID", `visudo -cf refused the sudo policy: ${why(checked)}; ${AGAIN}`);
	}
	await changed(`moving the sudo policy to ${SUDOERS}`, () => atomicRename(candidate, target));
	step(input.run, ["setfacl", "-P", "-m", `u:${worker}:--x`, at(input, SUDOERS_FOLDER)], "granting the worker --x");
	said.push(`wrote ${SUDOERS} (0440), checked by visudo`);
}

/**
 * Places the poller's units from their typed definitions (seat/units.ts) through the one placement policy of unit
 * files (src/platform/systemd-units.ts): only a unit whose text differs is written, both are verified with
 * `systemd-analyze verify` (D-010), and a failure puts every unit back as it was; then the manager reloads.
 */
async function placeUnits(input: GithubSetupInput, said: string[]): Promise<void> {
	const files = githubUnitFiles();
	const units = files.map((unit) => ({ path: join(at(input, UNIT_FOLDER), unit.file), text: unit.text }));
	const verify = (paths: readonly string[]): ManagerCall => {
		const result = input.run(["systemd-analyze", "verify", ...paths]);
		return failed(result) ? { kind: "failed", detail: why(result) } : { kind: "done" };
	};
	let written: readonly string[];
	try {
		written = await placeUnitFiles(units, { name: "systemd-analyze verify", verify }, null);
	} catch (error) {
		if (!(error instanceof LimenError)) {
			throw error;
		}
		const fix = error.code === "UNITS_INVALID" ? "fix the units" : "fix it";
		throw new LimenError({
			class: "environment",
			code: error.code,
			message: `${error.message}; ${fix}, then ${AGAIN}`,
			next: null,
			cause: error,
		});
	}
	step(input.run, ["systemctl", "daemon-reload"], "reloading the units");
	said.push(
		written.length === 0
			? `${GITHUB_SERVICE} and ${GITHUB_TIMER} unchanged in ${UNIT_FOLDER}; reloaded`
			: `wrote ${GITHUB_SERVICE} and ${GITHUB_TIMER} in ${UNIT_FOLDER}; verified and reloaded`,
	);
}

/**
 * Runs one change of the file system; a failure ends the setup with STEP_FAILED (exit 4), as src/operation.ts names a
 * step that fails after the checks, naming the change and its reason; a Limen error goes on as it is.
 */
async function changed(doing: string, work: () => Promise<unknown>): Promise<void> {
	try {
		await work();
	} catch (error) {
		if (error instanceof LimenError) {
			throw error;
		}
		throw environmentError("STEP_FAILED", `${doing} failed: ${reason(error)}; ${AGAIN}`);
	}
}

/**
 * Runs one system program of the setup; one that fails ends it with STEP_FAILED (exit 4), naming the step and what it
 * said.
 */
function step(run: Runner, argv: readonly [string, ...string[]], doing: string): void {
	const result = run(argv);
	if (failed(result)) {
		throw environmentError("STEP_FAILED", `${doing} failed: ${argv.join(" ")}: ${why(result)}; ${AGAIN}`);
	}
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runGithubSetup({
		args: process.argv.slice(2),
		root: "/",
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		run: (argv, options) => runProgram(argv, { env: { ...process.env, PATH: SYSTEM_PATH }, ...options }),
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
