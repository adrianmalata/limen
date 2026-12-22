/**
 * Root's install of the engine (D-017, D-178 (3), A-025): Pi and the bridge at the versions Limen supports and the
 * latest Claude Code (D-178 (4)), installed by npm into a staging tree beside the install root, never with a package's
 * install scripts, which would run as root. The first install keeps npm's lockfile in the tree, and each next run
 * installs from it with `npm ci`, then takes the latest Claude Code, so nothing else moves (D-178 (3)); but when that
 * lockfile holds Pi or the bridge at another version than Limen supports, as after a deployment that moves one of them,
 * the run builds the tree as at a first install and says what moves (T-32 (3), R-274). The tool checks the lockfile's
 * integrity of Pi and the bridge against the hashes declared with their versions (src/platform/engine-install.ts).
 * With no install script, Claude Code's package keeps the placeholder that its script replaces with the native binary,
 * so the tool hard-links the binary of the host's platform package over the file that the package's `bin.claude` names,
 * running no program, and ends with exit 4 when npm left no such binary (D-199). It checks that Claude Code names its
 * version, makes the job agent folder, the coordinator agent folder and the research agent folder, each with the
 * bridge's settings (src/platform/job-agent-folder.ts, D-166, D-179 (3), D-181 (4), D-255 (2)) and Pi's store of logins
 * as root's link to a store outside the tree, since Pi locks its store at every read (D-202): the agents' account's for
 * the first two, the research account's for the third. It sets the whole tree to root's, writable by no one else, and
 * checks it with the root-owned check (src/platform/root-owned.ts), which accepts exactly those links. It makes the
 * folder of the agents' stores that account's, with each store `{}` when it is missing and kept when it is there, and
 * with `--research` the folder of the research account's stores that account's in the same way (D-251 (8)); then it
 * swaps the tree in by rename and keeps the one tree before it beside it. A failure before the swap removes the staging
 * tree and leaves the installed tree as it was. It refuses unless root runs it, for an account that does not exist or
 * is root's, for a research account that is the agents' (G2 B2c), and while a job or the research runner runs
 * (seat/running-jobs.ts, R-210 B16), since a job and a research run load Pi's files as they run (D-008 (1)).
 *
 *   node /opt/limen/seat/engine-setup.ts install --account <agents>   root: deployment step 5.3, then for a newer
 *                                                                    Claude Code and after a release that moves Pi or
 *                                                                    the bridge; <agents> runs the engine
 *   node /opt/limen/seat/engine-setup.ts install --account <agents> --research <research>
 *                                                                    root: from deployment step 8.2 on; <research>
 *                                                                    runs research questions, outside <agents>
 */
import {
	chmodSync,
	existsSync,
	lchownSync,
	lstatSync,
	readdirSync,
	readFileSync,
	realpathSync,
	type Stats,
} from "node:fs";
import { mkdir, readFile, rm, symlink } from "node:fs/promises";
import { dirname, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicLink, atomicRename, atomicWrite } from "../src/atomic-write.ts";
import { at, object, optional, parseJson, string, type Validator } from "../src/boundary.ts";
import { lockPath, readHolder, withLock } from "../src/lock.ts";
import { environmentError, LimenError, type Refusal, refused, usageError } from "../src/outcome.ts";
import {
	BRIDGE,
	CLAUDE_CODE,
	claudeEntry,
	ENGINE_SETUP,
	type EngineInstall,
	engineInstall,
	engineInstallAt,
	installedVersion,
	PI,
} from "../src/platform/engine-install.ts";
import {
	BRIDGE_SETTINGS,
	bridgeSettings,
	COORDINATOR_SETTING_SOURCES,
	JOB_SETTING_SOURCES,
	RESEARCH_SETTING_SOURCES,
	storeLinks,
} from "../src/platform/job-agent-folder.ts";
import { rootOwnedProblem, rootOwnedTop, rootOwnedTreeProblem } from "../src/platform/root-owned.ts";
import { hasCode, missingPath } from "../src/system-error.ts";
import { accountEntry } from "./accounts.ts";
import { failed, type Runner, runProgram, why } from "./program.ts";
import { refuseWhileJobsRun, refuseWhileResearchRuns } from "./running-jobs.ts";
import { printable, reason, requiredText, type SeatOutcome, shapeOf, toolOutcome } from "./tool-outcome.ts";
import { accountName } from "./units.ts";

/** npm's lockfile, which the tree keeps from its first install (D-178 (3)). */
const LOCKFILE = "package-lock.json";
/** The file of the tree that names its packages, which npm keeps in step with the lockfile. */
const MANIFEST = "package.json";
/** npm's word for Claude Code at its latest version, which every run takes (D-178 (4)). */
const LATEST_CLAUDE_CODE = `${CLAUDE_CODE.package}@latest`;
/** The bound of one npm run, which downloads the packages. */
const NPM_TIMEOUT_MS = 15 * 60_000;
/**
 * npm's words of every install: the staging tree as its folder, no install script of any package, since npm runs as
 * root (A-025), and no audit or funding request.
 */
const NPM_FLAGS = ["--ignore-scripts", "--no-audit", "--no-fund"] as const;
/**
 * Claude Code's platform package for this host, which npm installs as an optional dependency of Claude Code: the
 * package's name with Node's platform and CPU, `@anthropic-ai/claude-code-linux-x64` on the seat, as Claude Code's
 * install script maps the host (D-199). Another libc and that script's fallbacks are not looked for: such a host ends
 * the install with exit 4 naming the binary this package would hold.
 */
const NATIVE_PACKAGE = `${CLAUDE_CODE.package}-${process.platform}-${process.arch}`;
/** The file at the top of the platform package that is Claude Code's native binary (D-199). */
const NATIVE_BINARY = "claude";
/** The permission bits a tree entry keeps: no write by group or others, and no setuid, setgid or sticky bit. */
const ROOTS_ALONE = 0o755;
/** The permission bits of the install's lock: root writes it, everyone reads which run holds it. */
const LOCK_MODE = 0o644;
/** The permission bits that let everyone read a file. */
const READ = 0o444;
/** The permission bits that let everyone list a folder and enter it. */
const READ_AND_ENTER = 0o555;
/** The permission bits of a folder of stores of logins: its account's alone, as Pi makes its agent folder. */
const STORES_MODE = 0o700;
/** The permission bits of a store of logins, as Pi 1.11.0 writes one (`pi@1.11.0/dist/core/auth-storage.js`). */
const STORE_MODE = 0o600;
/** Pi's empty store of logins: the object Pi writes when the file is missing. */
const EMPTY_STORE = "{}\n";
/** Why the install waits for every running job, the end of the running-job check's refusal. */
const UNDER_A_JOB =
	"an install now would change the files of Pi, the bridge or Claude Code under a job that loads them";
/** Why the install waits for the research runner, the end of the refusal while it runs (R-210, B16). */
const UNDER_A_RUN =
	"an install now would change the files of Pi, the bridge or Claude Code under the research run that loads them";
/** Why the research account is an account of its own, the end of each refusal of one that is not (G2 B2c). */
const APART =
	"a research run has an open network and its own Claude login and must reach neither the repos nor the agents' home, so it runs as an account of its own";

export type EngineInput = {
	/**
	 * The command-line arguments: `install --account <name>`, the account that runs the engine, optionally followed by
	 * `--research <name>`, the account that runs research questions.
	 */
	readonly args: readonly string[];
	/** The user id this runs as, and the user and group ids that count as root's: 0 on the seat; a test gives its own. */
	readonly uid: number;
	readonly rootUid: number;
	readonly rootGid: number;
	/** The password file whose home directories hold the project registries (seat/running-jobs.ts). */
	readonly passwd: string;
	readonly now: () => number;
	/** Runs npm, which a test replaces. */
	readonly run: Runner;
	/** Renames a tree in one step, `atomicRename` (src/atomic-write.ts); a test makes one rename fail. */
	readonly move: (from: string, to: string) => Promise<void>;
	/**
	 * The uid that the folder of stores or the store `path` is given for the account of uid `uid`, the one way every
	 * change of a store's owner goes: `uid` itself on the seat; a test, which runs as an ordinary account and can give
	 * a file to no other uid, records the request and gives its own (R-209 Decision 4).
	 */
	readonly owner: (path: string, uid: number) => number;
	/** The install root: /opt/limen-engine on the seat (src/platform/engine-install.ts). */
	readonly root: string;
	/** The folder of the agents' stores of logins: /var/lib/limen-engine-auth on the seat (the same module). */
	readonly stores: string;
	/** The folder of the research account's stores of logins: /var/lib/limen-research-auth on the seat (the same module). */
	readonly researchStores: string;
};

/** The install root, the staging tree beside it that a run builds, and the place of the tree before it. */
type Trees = { readonly root: string; readonly staging: string; readonly previous: string };

/** An account whose stores of logins the install makes: its name and its uid. */
type Account = { readonly name: string; readonly uid: number };

/**
 * The accounts the tool's words name: the one that runs the engine, named by `--account`, and the one that runs
 * research questions, named by `--research`, or undefined without the flag.
 */
type Accounts = { readonly agents: Account; readonly research: Account | undefined };

/** The names the tool's words give, before the password file is read. */
type Names = { readonly agents: string; readonly research: string | undefined };

/** A folder of stores of logins, the stores in it, and the account they are given to. */
type Stores = { readonly folder: string; readonly files: readonly string[]; readonly account: Account };

/** The tool's exit code and its text, with every control character escaped; only the entry point sets the code. */
export async function runEngine(input: EngineInput): Promise<SeatOutcome> {
	const said: string[] = [];
	const stdout = () => said.map((line) => `${printable(line, "escape")}\n`).join("");
	return toolOutcome(
		async () => {
			await perform(input, said);
			return { code: 0, stdout: stdout(), stderr: "" };
		},
		(failure) => ({ ...failure, stdout: stdout() }),
	);
}

async function perform(input: EngineInput, said: string[]): Promise<void> {
	const names = accountArguments(input.args);
	if (input.uid !== input.rootUid) {
		throw refused(
			"NOT_ROOT",
			`refused: install writes ${input.root} and runs npm, so it runs only as root; as root: ${ENGINE_SETUP}`,
		);
	}
	const accounts = await namedAccounts(input, names);
	// One run at a time holds the install, by the one lock module (A-018), beside the install root: a second run would
	// remove the staging tree the first one builds.
	const guarded = { file: input.root };
	const done = await withLock(guarded, () => install(input, accounts, said), { mode: "skip", fileMode: LOCK_MODE });
	if (done === undefined) {
		const holder = await readHolder(guarded);
		const run = holder.kind === "free" || holder.pid === undefined ? "another run" : `another run (pid ${holder.pid})`;
		throw environmentError(
			"LOCK_HELD",
			`${run} of the tool holds ${lockPath(guarded)} and builds ${input.root}.new; this run changed nothing; wait until that run ends, then run ${ENGINE_SETUP}`,
		);
	}
}

/**
 * The accounts the tool's words name, in one of their two forms, `install --account <name>` and `install --account
 * <name> --research <name>`, as the owner channel's and the egress installs take the account they serve; any other
 * words are a usage error BAD_ARGUMENT, and a name that is no system account's name BAD_ACCOUNT_NAME (exit 2 each),
 * since only root knows which account runs the engine (D-202) and which runs research questions (D-251 (8)).
 */
function accountArguments(args: readonly string[]): Names {
	const [command, flag, agents, researchFlag, research, ...rest] = args;
	const given = args.length === 0 ? "nothing" : args.join(" ");
	const form =
		command === "install" &&
		flag === "--account" &&
		agents !== undefined &&
		rest.length === 0 &&
		(researchFlag === undefined || (researchFlag === "--research" && research !== undefined));
	if (!form) {
		throw engineUsage("BAD_ARGUMENT", `usage: ${ENGINE_SETUP} (given: ${given})`);
	}
	for (const name of research === undefined ? [agents] : [agents, research]) {
		if (!accountName(name)) {
			throw engineUsage(
				"BAD_ACCOUNT_NAME",
				`usage: ${ENGINE_SETUP}: ${JSON.stringify(name)} is not a system account name (lower-case letters, digits, - and _)`,
			);
		}
	}
	return { agents, research };
}

/** A usage error (exit 2) with the code `code` and the message `why`, whose step is the install by root. */
function engineUsage(code: string, why: string): Refusal {
	return usageError(code, `${why}; as root: ${ENGINE_SETUP}`);
}

/** The accounts `names` gives, each by its line of the password file, all checked before npm runs. */
async function namedAccounts(input: EngineInput, names: Names): Promise<Accounts> {
	const research = names.research === undefined ? "" : ` --research ${names.research}`;
	const again = `node /opt/limen/seat/engine-setup.ts install --account ${names.agents}${research}`;
	const passwd = await requiredText(input.passwd, again);
	const agents = agentsAccount(input.passwd, passwd, names.agents);
	return {
		agents,
		research: names.research === undefined ? undefined : researchAccount(input.passwd, passwd, names.research, agents),
	};
}

/**
 * The uid of the account `name` in the text `passwd` of the password file `path`, by the seat's one lookup
 * (seat/accounts.ts): one that does not exist is refused with ACCOUNT_MISSING (exit 1), its message ending with
 * `step`, and a line with no uid ends the install with ACCOUNT_NO_UID (exit 4).
 */
function accountUid(path: string, passwd: string, name: string, step: string): number {
	const field = accountEntry(passwd, name, path, step).uid;
	const uid = Number(field);
	if (!/^\d+$/.test(field) || !Number.isSafeInteger(uid)) {
		throw environmentError("ACCOUNT_NO_UID", `the line of ${name} in ${path} holds no uid; check ${path}`);
	}
	return uid;
}

/**
 * The agents' account `name`: one that does not exist, or root's, ACCOUNT_NOT_OWN, is refused (exit 1), since its
 * stores of logins are the account's to write and a job's to lock, never root's.
 */
function agentsAccount(path: string, passwd: string, name: string): Account {
	const step = `as root, name the account that runs the engine, the owner of the project checkouts: ${ENGINE_SETUP}`;
	const uid = accountUid(path, passwd, name, step);
	if (uid === 0) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${name} has uid 0, root's; the stores of logins are written by the account that runs the engine; ${step}`,
		);
	}
	return { name, uid };
}

/**
 * The research account `name` (D-251 (8)): one that does not exist, or root's or the agents' account `agents` by its
 * name or its uid, ACCOUNT_NOT_OWN, is refused (exit 1), since a research run reaches the open network with a login of
 * its own and must reach neither the repos nor the agents' home (G2 B2c).
 */
function researchAccount(path: string, passwd: string, name: string, agents: Account): Account {
	const step = `as root, create an account for research runs alone (useradd --system), then node /opt/limen/seat/engine-setup.ts install --account ${agents.name} --research <research>`;
	const uid = accountUid(path, passwd, name, step);
	if (uid === 0) {
		throw refused("ACCOUNT_NOT_OWN", `refused: ${name} has uid 0, root's; ${APART}; ${step}`);
	}
	if (name === agents.name || uid === agents.uid) {
		throw refused(
			"ACCOUNT_NOT_OWN",
			`refused: ${name} is the agents' account (${agents.name}, uid ${agents.uid}); ${APART}; ${step}`,
		);
	}
	return { name, uid };
}

/**
 * The install, while this run holds the install's lock: the running-job check, and the check that the research runner
 * does not run (B16), when a tree is installed, npm's build of the staging tree, both checks again just before the
 * swap, the stores of logins of `accounts`, and the swap. Without
 * an installed tree no job runs, since a spawn refuses without root's install (R-127), and `limen init`, which
 * registers a project, refuses without root's Pi, so a first install checks no job. Returns once the new tree is in
 * place.
 */
async function install(input: EngineInput, accounts: Accounts, said: string[]): Promise<"installed"> {
	const trees = { root: input.root, staging: `${input.root}.new`, previous: `${input.root}.previous` };
	const installed = existsSync(trees.root);
	const check = async () => {
		await refuseWhileJobsRun({
			passwd: input.passwd,
			now: input.now(),
			retry: ENGINE_SETUP,
			why: UNDER_A_JOB,
			checked: said,
		});
		refuseWhileResearchRuns(input.run, ENGINE_SETUP, UNDER_A_RUN);
	};
	if (installed) {
		await check();
	} else {
		said.push(`no running job is checked: ${trees.root} does not exist, and no job runs without it`);
	}
	const probe = input.run(["npm", "--version"]);
	if (failed(probe)) {
		throw environmentError(
			"MISSING_TOOL",
			`npm cannot run (${why(probe)}); root installs the engine with it; install npm, then ${ENGINE_SETUP}`,
		);
	}
	if (existsSync(trees.staging)) {
		await rm(trees.staging, { recursive: true, force: true });
		said.push(`removed ${trees.staging}, which a run that did not end left`);
	}
	try {
		await build(input, trees, said);
		// npm runs for minutes, and a job that started meanwhile must not have its tree swapped under it (D-008 (1)).
		if (installed) {
			await check();
		}
		// The stores outlive every tree, so they are made last, and a refusal before leaves none behind.
		await makeStores(input, storeFolders(input, accounts), said);
	} catch (error) {
		await rm(trees.staging, { recursive: true, force: true });
		throw error;
	}
	const versions = [PI, BRIDGE, CLAUDE_CODE].map(({ package: name }) => {
		const version = installedVersion(join(trees.staging, "node_modules", name));
		return `${name} ${typeof version === "string" ? version : "of no version"}`;
	});
	const previous = await swap(trees, input.move);
	said.push(`installed ${versions.slice(0, -1).join(", ")} and ${versions.at(-1)} in ${trees.root}`);
	said.push(previous ? `previous tree: ${trees.previous}` : "no previous tree: this is the first install");
	return "installed";
}

/**
 * Builds the staging tree: its package.json and npm's install of the packages (`installPackages`), the integrity check,
 * Claude Code's native binary in place of its placeholder, the agent folders, and the owner and modes of every entry,
 * checked.
 */
async function build(input: EngineInput, trees: Trees, said: string[]): Promise<void> {
	const { root, staging } = trees;
	await mkdir(staging, { mode: ROOTS_ALONE });
	await installPackages(input.run, trees, said);
	checkIntegrity(staging, root);
	const executable = claudeCodeExecutable(staging, root, input.rootUid);
	await placeNativeBinary(staging, executable, root, input.rootUid, said);
	checkClaudeCodeVersion(staging, root);
	const laidOut = engineInstallAt(staging, input.stores, input.researchStores);
	await makeAgentFolders(laidOut, executable.installed);
	makeRootsAlone(staging, input.rootUid, input.rootGid);
	const problem = rootOwnedTreeProblem(staging, rootOwnedTop(), storeLinks(laidOut));
	if (problem !== undefined) {
		throw environmentError(
			"ENGINE_UNSAFE",
			`the staging tree ${staging} is not root's alone, with every folder above it: ${problem.text}; ${root} stays as it was; make the folders above ${staging} root's and writable by no one else, then run ${ENGINE_SETUP}`,
		);
	}
}

/**
 * npm's install of the three packages into the staging tree. A tree whose lockfile holds Pi and the bridge at the
 * declared versions keeps every dependency by `npm ci`, and only Claude Code moves (D-178 (3)). Without a tree, and
 * over one whose lockfile holds Pi or the bridge at another version, npm installs the declared versions and the latest
 * Claude Code anew, since `npm ci` would install that other version again (T-32 (3)); each package that moves is said
 * with its two versions before npm runs, so a failed run says it too.
 */
async function installPackages(run: Runner, { root, staging }: Trees, said: string[]): Promise<void> {
	const flags = ["--prefix", staging, ...NPM_FLAGS, "--save-exact"];
	const pair = await installedPair(root);
	const moves = pair === undefined ? [] : movesFrom(root, pair.lockfile.toString("utf8"));
	if (pair !== undefined && moves.length === 0) {
		await atomicWrite(join(staging, MANIFEST), pair.manifest);
		await atomicWrite(join(staging, LOCKFILE), pair.lockfile);
		npm(run, ["ci", "--prefix", staging, ...NPM_FLAGS], root);
		npm(run, ["install", ...flags, LATEST_CLAUDE_CODE], root);
		said.push(`installed from the ${MANIFEST} and ${LOCKFILE} of ${root}, with the latest ${CLAUDE_CODE.package}`);
		return;
	}
	said.push(...moves);
	await atomicWrite(join(staging, MANIFEST), manifest());
	const packages = [`${PI.package}@${PI.version}`, `${BRIDGE.package}@${BRIDGE.version}`, LATEST_CLAUDE_CODE];
	npm(run, ["install", ...flags, ...packages], root);
	said.push(
		pair === undefined
			? `first install: ${root} holds no ${MANIFEST} and ${LOCKFILE}`
			: `installed as at a first install, with the latest ${CLAUDE_CODE.package}, since the ${LOCKFILE} of ${root} holds another version than Limen supports`,
	);
}

/**
 * The line of each of Pi and the bridge that the installed tree's lockfile, whose text is `text`, holds at another
 * version than the declared one, older or newer: the package, that version and the declared one. An entry that is
 * missing is no version to move from, and the integrity check names it after `npm ci`.
 */
function movesFrom(root: string, text: string): string[] {
	const file = join(root, LOCKFILE);
	return [PI, BRIDGE].flatMap(({ package: name, version }) => {
		const held = locked(file, text, name, asideStep(root))?.version;
		return held === undefined || held === version ? [] : [`moves ${name} from ${held} to ${version}`];
	});
}

/** The step of an installed tree whose npm files no install can start from: root moves the tree aside. */
const asideStep = (root: string) =>
	`as root, move ${root} aside (mv ${root} ${root}.broken), then run ${ENGINE_SETUP} for a first install`;

/**
 * The package.json of a first install: Pi and the bridge at their declared versions, and Claude Code's latest, which
 * npm's `--save-exact` install of the three replaces with the exact version it took, so the file and the lockfile that
 * a next install takes are a pair npm wrote, which `npm ci` accepts (D-178 (3)).
 */
function manifest(): string {
	const dependencies = { [PI.package]: PI.version, [BRIDGE.package]: BRIDGE.version, [CLAUDE_CODE.package]: "latest" };
	return `${JSON.stringify({ name: "limen-engine", private: true, dependencies }, null, "\t")}\n`;
}

/**
 * The installed tree's package.json and lockfile, which npm wrote as a pair and a next install takes whole; undefined
 * when the tree holds neither, as before a first install. One without the other ends the install with NPM_PAIR_MISSING
 * (exit 4), since `npm ci` needs both.
 */
async function installedPair(root: string): Promise<{ manifest: Buffer; lockfile: Buffer } | undefined> {
	const [manifestFile, lockFile] = [join(root, MANIFEST), join(root, LOCKFILE)];
	const [manifest, lockfile] = [
		existsSync(manifestFile) ? await readFile(manifestFile) : undefined,
		existsSync(lockFile) ? await readFile(lockFile) : undefined,
	];
	if (manifest === undefined && lockfile === undefined) {
		return undefined;
	}
	if (manifest === undefined || lockfile === undefined) {
		const [held, lacked] = manifest === undefined ? [lockFile, manifestFile] : [manifestFile, lockFile];
		throw environmentError(
			"NPM_PAIR_MISSING",
			`${root} holds ${held} without ${lacked}, which npm writes as a pair, so npm ci cannot install from it; ${asideStep(root)}`,
		);
	}
	return { manifest, lockfile };
}

/** Runs npm with `args`; a failure ends the install with STEP_FAILED (exit 4) and what npm said. */
function npm(run: Runner, args: readonly string[], root: string): void {
	const result = run(["npm", ...args], { timeoutMs: NPM_TIMEOUT_MS });
	if (failed(result)) {
		throw environmentError(
			"STEP_FAILED",
			`npm ${args.join(" ")} failed: ${why(result)}; ${root} stays as it was; fix the cause, then run ${ENGINE_SETUP}`,
		);
	}
}

/** A lockfile entry of one package: its version and the integrity of its tarball. */
type Locked = { readonly version: string; readonly integrity: string | undefined };

/** The lockfile's entry of the package `name`, as npm 7 and later write it: `packages["node_modules/<name>"]`. */
function lockedEntry(name: string): Validator<Locked | undefined> {
	return (value, field) => {
		const packages = object()(object()(value, field).get("packages"), at(field, "packages"));
		const key = `node_modules/${name}`;
		const entry = optional(object())(packages.get(key), at(at(field, "packages"), key));
		if (entry === undefined) {
			return undefined;
		}
		const place = at(at(field, "packages"), key);
		return {
			version: string(entry.get("version"), at(place, "version")),
			integrity: optional(string)(entry.get("integrity"), at(place, "integrity")),
		};
	};
}

/**
 * The entry of `name` in the lockfile `file`, whose text is `text`; a lockfile npm did not write ends the install with
 * the reader's BAD_DATA (exit 4) and the step `step`.
 */
function locked(file: string, text: string, name: string, step: string): Locked | undefined {
	const read = parseJson(file, text, lockedEntry(name));
	if (read instanceof LimenError) {
		throw withEngineStep(read, step);
	}
	return read;
}

/**
 * The reader's failure `error` of a file npm wrote, with its code, BAD_DATA, as class environment (exit 4), and the
 * step `step` at its message's end; `said` replaces the reader's message when it is given.
 */
function withEngineStep(error: LimenError, step: string, said = error.message): LimenError {
	return new LimenError({
		class: "environment",
		code: error.code,
		message: `${said}; ${step}`,
		next: null,
		cause: error,
	});
}

/**
 * Checks the staging tree's lockfile: npm checked each tarball against its entry's integrity, so Pi and the bridge
 * must stand there at their declared versions with their declared integrity (D-178 (3)); another one ends the install
 * with INTEGRITY_MISMATCH (exit 4), naming both, and the installed tree `root` stays as it was.
 */
function checkIntegrity(staging: string, root: string): void {
	const file = join(staging, LOCKFILE);
	const text = readFileSync(file, "utf8");
	for (const declared of [PI, BRIDGE]) {
		const entry = locked(file, text, declared.package, `remove ${file} for a first install, then run ${ENGINE_SETUP}`);
		if (entry?.version === declared.version && entry.integrity === declared.integrity) {
			continue;
		}
		const found = entry === undefined ? "no entry" : `${entry.version} with integrity ${entry.integrity ?? "none"}`;
		throw environmentError(
			"INTEGRITY_MISMATCH",
			`the ${LOCKFILE} npm wrote holds ${declared.package} ${found}, and Limen declares ${declared.version} with integrity ${declared.integrity}; ${root} stays as it was; check which registry npm used (npm config get registry), then run ${ENGINE_SETUP}`,
		);
	}
}

/**
 * Claude Code's executable, the file that its package.json's `bin.claude` names: that entry, inside the package, the
 * file in the staging tree, and its path once the tree is swapped in at the install root.
 */
type Executable = { readonly entry: string; readonly staged: string; readonly installed: string };

/**
 * Claude Code's executable: the `claude` entry of the `bin` of its installed package.json, inside its package, so the
 * tool follows the package's own layout rather than a fixed path in it (D-017). npm leaves there a placeholder that the
 * native binary's link replaces by its name (D-199), so the entry must name a file of the staging tree at its own real
 * path. A package without that entry ends the install with the reader's BAD_DATA, and one whose entry names a file
 * outside the package, missing, of another kind or reached through a link with CLAUDE_CODE_LAYOUT (exit 4 each),
 * naming it.
 */
function claudeCodeExecutable(staging: string, root: string, rootUid: number): Executable {
	const folder = engineInstallAt(staging).claudeCode;
	const file = join(folder, "package.json");
	const read = parseJson(file, readText(file, root), claudeEntry);
	const step = reportStep(root);
	if (read instanceof LimenError) {
		throw withEngineStep(read, step, `${read.message}, so the tool cannot name Claude Code's executable`);
	}
	const inside = relative(folder, join(folder, read));
	if (inside.startsWith("..") || isAbsolute(inside)) {
		throw environmentError(
			"CLAUDE_CODE_LAYOUT",
			`${file}: bin.claude names ${read}, outside the package ${folder}; ${step}`,
		);
	}
	const staged = join(folder, inside);
	const problem = notTreeFile(staging, staged, rootUid);
	if (problem !== undefined) {
		throw environmentError(
			"CLAUDE_CODE_LAYOUT",
			`Claude Code's executable ${staged}, which ${file} names, ${problem}; ${root} stays as it was; ${step}`,
		);
	}
	return { entry: inside, staged, installed: join(engineInstallAt(root).claudeCode, inside) };
}

/** The step of a Claude Code package of a layout the tool does not know, which a new release of the tool reads. */
const reportStep = (root: string) => `report it in a ticket; ${root} keeps the Claude Code it has`;

/**
 * Why `path`, below the staging tree `staging`, is no file of the tree at its own real path, as the end of a sentence:
 * it is missing, it is of another kind than a file (a link included), or a link above it leads elsewhere, where a link
 * or rename at its name would change a file outside the tree; undefined when it is such a file. So root's link and
 * rename stay in the tree whatever a package holds (A-025).
 */
function notTreeFile(staging: string, path: string, rootUid: number): string | undefined {
	let found: Stats;
	try {
		found = lstatSync(path);
	} catch (error) {
		if (missingPath(error)) {
			return "is missing";
		}
		throw error;
	}
	if (!found.isFile()) {
		return `is ${shapeOf(found, rootUid)}`;
	}
	const real = realpathSync(path);
	const own = join(realpathSync(staging), relative(staging, path));
	return real === own ? undefined : `is reached through a link: its real path is ${real}`;
}

/**
 * Puts Claude Code's native binary where its package's `bin.claude` names the placeholder that npm unpacked, which only
 * Claude Code's install script replaces (D-199): the binary of the host's platform package below the staging tree's
 * `node_modules` takes the placeholder's name as well, a hard link made at a temp beside it and renamed onto it, so the
 * name never names nothing (src/atomic-write.ts). It runs no program, so no code of a package runs as root (A-025). A
 * platform package or binary that is missing, or no file of the tree at its own real path, ends the install with
 * CLAUDE_CODE_LAYOUT (exit 4) naming the path it expected, before the swap, so the installed tree keeps the Claude Code
 * it has (T-01).
 */
async function placeNativeBinary(
	staging: string,
	executable: Executable,
	root: string,
	rootUid: number,
	said: string[],
): Promise<void> {
	const binary = join(staging, "node_modules", NATIVE_PACKAGE, NATIVE_BINARY);
	const problem = notTreeFile(staging, binary, rootUid);
	if (problem !== undefined) {
		throw environmentError(
			"CLAUDE_CODE_LAYOUT",
			`after npm ran, Claude Code's native binary for this host (${process.platform} ${process.arch}), ${binary}, ${problem}, so ${executable.staged} would stay the placeholder that only Claude Code's install script replaces; ${root} stays as it was; ${reportStep(root)}`,
		);
	}
	await atomicLink(binary, executable.staged);
	said.push(
		`placed Claude Code's native binary ${NATIVE_PACKAGE}/${NATIVE_BINARY} at ${CLAUDE_CODE.package}/${executable.entry}, by a hard link`,
	);
}

/**
 * Checks that Claude Code's installed package.json names its version as a string, which each job's record keeps, since
 * Claude Code has no declared version (D-178 (4)): another one ends the install with the reader's BAD_DATA (exit 4),
 * naming the file, before the swap, as a missing `claude` entry does, or every job would record its version as
 * unavailable (R-049 review round 2, note 2); a package.json that is missing ends it with CLAUDE_CODE_LAYOUT.
 */
function checkClaudeCodeVersion(staging: string, root: string): void {
	const folder = engineInstallAt(staging).claudeCode;
	const version = installedVersion(folder);
	if (typeof version === "string") {
		return;
	}
	const why = "so no job could record which Claude Code it ran";
	if (version === undefined) {
		throw environmentError(
			"CLAUDE_CODE_LAYOUT",
			`${join(folder, "package.json")} is missing after npm ran, ${why}; ${root} stays as it was; ${reportStep(root)}`,
		);
	}
	throw withEngineStep(version, reportStep(root), `${version.message}, ${why}; ${root} stays as it was`);
}

/**
 * The text of the file `file` that npm made; a missing one ends the install with CLAUDE_CODE_LAYOUT (exit 4), since
 * the tool reads only Claude Code's package.json so.
 */
function readText(file: string, root: string): string {
	try {
		return readFileSync(file, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			throw environmentError(
				"CLAUDE_CODE_LAYOUT",
				`${file} is missing after npm ran; ${root} stays as it was; run ${ENGINE_SETUP} again`,
			);
		}
		throw error;
	}
}

/**
 * The three agent folders of the staging tree laid out as `install`, each with the bridge's settings file naming Claude
 * Code's `executable`: the job agent folder, with the project as the one source of Claude Code's settings
 * (D-179 (3)), the coordinator agent folder, with none (A-094, A-096, D-181 (4)), and the research agent folder, with
 * none either, made by every run, `--research` or not, so a research run finds it (D-255 (2)). In each, Pi's store of
 * logins is a link to that folder's store outside the tree (`storeLinks`), which Pi can lock (D-202).
 */
async function makeAgentFolders(install: EngineInstall, executable: string): Promise<void> {
	for (const [folder, sources] of [
		[install.agentFolder, JOB_SETTING_SOURCES],
		[install.coordinatorAgentFolder, COORDINATOR_SETTING_SOURCES],
		[install.researchAgentFolder, RESEARCH_SETTING_SOURCES],
	] as const) {
		await mkdir(folder, { mode: ROOTS_ALONE });
		await atomicWrite(join(folder, BRIDGE_SETTINGS), bridgeSettings(executable, sources));
	}
	for (const [link, store] of storeLinks(install)) {
		await symlink(store, link);
	}
}

/**
 * The folders of stores of logins this run makes: the agents' (D-202), with the store of the job's and the
 * coordinator's agent folder, and with `--research` the research account's (D-251 (8)), with the research agent
 * folder's store. Without the flag the research account's folder is left as it is, made or not.
 */
function storeFolders(input: EngineInput, accounts: Accounts): readonly Stores[] {
	const install = engineInstallAt(input.root, input.stores, input.researchStores);
	const agents = {
		folder: install.stores,
		files: [install.agentStore, install.coordinatorAgentStore],
		account: accounts.agents,
	};
	return accounts.research === undefined
		? [agents]
		: [agents, { folder: install.researchStores, files: [install.researchAgentStore], account: accounts.research }];
}

/**
 * The stores of logins of each of `folders` (D-202): first every folder is checked, so a refusal makes none of them;
 * then each folder is made its account's with mode 0700, as Pi makes its own agent folder, below folders that are
 * root's alone, so only root can put something else at its path, which root then changes by that path; and in it each
 * store, made when it is missing as `{}`, the account's with mode 0600, as Pi writes it, and kept as it is when it is
 * there, since it holds the logins Pi saved. A store is written as a temp linked to its name, which follows no link the
 * account may have put in the folder and fails on a name that is there (src/atomic-write.ts, `exclusive`), so root never
 * writes through a name the account controls. Every owner goes through `input.owner`; the group stays root's: with
 * these modes no group reads either.
 */
async function makeStores(input: EngineInput, folders: readonly Stores[], said: string[]): Promise<void> {
	for (const { folder } of folders) {
		refuseStoresFolder(input, folder);
	}
	for (const { folder, files, account } of folders) {
		if (lstatSync(folder, { throwIfNoEntry: false }) === undefined) {
			await mkdir(folder, { mode: STORES_MODE });
		}
		lchownSync(folder, input.owner(folder, account.uid), input.rootGid);
		chmodSync(folder, STORES_MODE);
		said.push(`the stores of logins: ${folder}, ${account.name}'s with mode 0700`);
		for (const store of files) {
			const owner = { uid: input.owner(store, account.uid), gid: input.rootGid };
			said.push((await madeStore(store, owner)) ? `made ${store}, {} with mode 0600` : `kept ${store} as it was`);
		}
	}
}

/**
 * Ends the install with STORES_FOLDER_UNSAFE (exit 4) while a folder above the folder of stores `folder` is not root's
 * alone, or with STORES_FOLDER_INVALID (exit 4) while something other than a folder has its name, which root moves
 * aside by hand.
 */
function refuseStoresFolder(input: EngineInput, folder: string): void {
	const above = rootOwnedProblem(dirname(folder), rootOwnedTop());
	if (above !== undefined) {
		throw environmentError(
			"STORES_FOLDER_UNSAFE",
			`the folder above the stores of logins ${folder} is not root's alone: ${above.text}; ${input.root} stays as it was; make the folders above ${folder} root's and writable by no one else, then run ${ENGINE_SETUP}`,
		);
	}
	const found = lstatSync(folder, { throwIfNoEntry: false });
	if (found !== undefined && !found.isDirectory()) {
		throw environmentError(
			"STORES_FOLDER_INVALID",
			`${folder}, the folder of the stores of logins, is ${shapeOf(found, input.rootUid)}; ${input.root} stays as it was; as root, move ${folder} aside, then run ${ENGINE_SETUP}`,
		);
	}
}

/** Whether the store `store` was made, as `{}` given to `owner` with mode 0600; false when a file has its name. */
async function madeStore(store: string, owner: { readonly uid: number; readonly gid: number }): Promise<boolean> {
	try {
		await atomicWrite(store, EMPTY_STORE, { mode: STORE_MODE, exclusive: true, owner });
		return true;
	} catch (error) {
		if (hasCode(error, "EEXIST")) {
			return false;
		}
		throw error;
	}
}

/**
 * Gives `path` and every entry below it the owner `uid` and group `gid` and, but for a link, which has no mode of its
 * own, the mode bits of `ROOTS_ALONE` it has, plus read for everyone and, for a folder, the right to enter it: no write
 * by group or others, whatever npm unpacked, and every file readable by the agents' account, which runs the engine,
 * whatever root's umask. A link stays as it is but for its owner, so the link of an agent folder to its store of
 * logins is root's and leads where it led (D-202).
 */
function makeRootsAlone(path: string, uid: number, gid: number): void {
	const stats = lstatSync(path);
	lchownSync(path, uid, gid);
	if (stats.isSymbolicLink()) {
		return;
	}
	chmodSync(path, (stats.mode & ROOTS_ALONE) | (stats.isDirectory() ? READ_AND_ENTER : READ));
	if (stats.isDirectory()) {
		for (const name of readdirSync(path)) {
			makeRootsAlone(join(path, name), uid, gid);
		}
	}
}

/**
 * Swaps the staging tree in with `move`: the tree before it, when there is one, replaces the one kept before, and the
 * staging tree takes the install root's name. Returns whether a tree was there before. Between the two renames the
 * install root is missing, which spawn refuses as a missing part (T-01); when the second rename fails, the tree before
 * goes back to the install root's name, so the root is never left empty.
 */
async function swap(trees: Trees, move: EngineInput["move"]): Promise<boolean> {
	const { root, staging, previous } = trees;
	const had = existsSync(root);
	if (had) {
		await rm(previous, { recursive: true, force: true });
		await move(root, previous);
	}
	try {
		await move(staging, root);
	} catch (error) {
		throw await swapFailure(trees, had, move, error);
	}
	return had;
}

/**
 * The failure of a swap whose rename of the staging tree into the install root failed with `error`, after the tree
 * before, if `had`, went back to the install root's name: SWAP_FAILED (exit 4), naming both trees and what each holds
 * now. A failed return of the tree before is thrown as that SWAP_FAILED, the root missing.
 */
async function swapFailure(trees: Trees, had: boolean, move: EngineInput["move"], error: unknown): Promise<LimenError> {
	const { root, staging, previous } = trees;
	const cause = `the new tree ${staging} could not take the name ${root}: ${reason(error)}`;
	if (!had) {
		return environmentError(
			"SWAP_FAILED",
			`${cause}; no tree was installed, and the new one stays at ${staging}; as root, mv ${staging} ${root}, or run ${ENGINE_SETUP} again`,
		);
	}
	try {
		await move(previous, root);
	} catch (back) {
		throw environmentError(
			"SWAP_FAILED",
			`${cause}, and the installed tree could not go back from ${previous}: ${reason(back)}; ${root} is missing; as root, mv ${previous} ${root}, then run ${ENGINE_SETUP} again`,
		);
	}
	return environmentError(
		"SWAP_FAILED",
		`${cause}; ${root} holds the installed tree again, with no previous tree beside it, and the new tree stays at ${staging} until the next run removes it; find why the rename failed, then run ${ENGINE_SETUP} again`,
	);
}

// As in seat/deploy.ts: the entry point compares the real path of the script Node started, so a start through a
// symlinked path runs the tool too, and an import by a test runs nothing.
const started = process.argv[1];
if (started !== undefined && existsSync(started) && realpathSync(started) === fileURLToPath(import.meta.url)) {
	const outcome = await runEngine({
		args: process.argv.slice(2),
		uid: process.getuid?.() ?? -1,
		rootUid: 0,
		rootGid: 0,
		passwd: "/etc/passwd",
		now: () => Date.now(),
		run: runProgram,
		move: atomicRename,
		owner: (_path, uid) => uid,
		root: engineInstall().root,
		stores: engineInstall().stores,
		researchStores: engineInstall().researchStores,
	});
	process.stdout.write(outcome.stdout);
	process.stderr.write(outcome.stderr);
	process.exitCode = outcome.code;
}
