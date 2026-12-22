// The one module of the engine's install (R-127, D-178 (3)): root installs Pi, the bridge and Claude Code by npm into
// one root-owned folder, so their packages lie below its `node_modules`, and makes the job agent folder beside them
// (R-048, D-166), the coordinator's agent folder beside that (A-094, D-179 (2)) and the research agent folder
// (D-255 (2)); Pi's store of logins of each agent folder lies outside that folder, in a folder of the account that runs
// Pi from it, the agents' or the research account's, since Pi locks it at every read (D-202, D-251 (8)). The
// packages are declared here once, with the versions and the integrity of Pi and the bridge that Limen supports
// (T-32 (3)), and every path below the folder is built from their names (T-25 (1)): the system requirements
// (src/platform/requirements.ts) check what they declare, and the seat tool (seat/engine-setup.ts) installs it. A job
// and the coordinator run only this code, found by these absolute paths, never a `pi` on PATH or a bridge in the agents'
// home, which the agents' account can replace (A-025). Pi runs on the Node that runs Limen, which must be root's too, so
// root's Node, which a refusal of another Node names, is declared here beside the install (D-201). The tests give their
// own install root through one test knob, whose stores lie beside it, and a stand-in for root's Node through another, both
// read only in test mode (T-03). A path a package of another version moves is a change of this module, checked with that
// version (R-127 Risk).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { at, type BadData, object, parseJson, string } from "../boundary.ts";
import { testKnob } from "../config.ts";
import { missingPath } from "../system-error.ts";

/**
 * The engine Limen supports, with the integrity npm's registry gives the tarball of that version, which is the SHA-512
 * of the tarball whose sources the comments that name Pi 1.11.0 cite (D-300, R-274).
 */
export const PI = {
	package: "@earendil-works/pi-coding-agent",
	version: "1.11.0",
	integrity: "sha512-fbrXgetaUwe5gn6rU4KUe5kzqZOzuupjmerbTNCa+0KPtkdJpVUkQEMC1WF93T1zT6qC+oOk961uUFKv24WbPA==",
} as const;
/**
 * The engine's provider for Claude models, in the version Limen supports, with the integrity of its tarball
 * (`adrian-rebuild/evidence/engine-sources/bridge-5.0.3.md`, from `npm view`).
 */
export const BRIDGE = {
	package: "@vanillagreen/pi-claude-bridge",
	version: "5.0.3",
	integrity: "sha512-px2GBWKnB84VD4XLIZAsja32Zu4DJ5E/yInfERti0ENFCfmXvhWSAGYuUO2QH82nQd3s/KhsHXsjqV2rRetMWQ==",
} as const;
/**
 * The Claude Code the bridge runs. It has no declared version: the seat tool installs its latest each time root runs
 * it, and each job's record keeps the version it ran (D-178 (4)).
 */
export const CLAUDE_CODE = { package: "@anthropic-ai/claude-code" } as const;

/** The folder of root's install of the engine on the seat. */
const INSTALL_ROOT = "/opt/limen-engine";
/**
 * The folder of the agents' stores of logins on the seat, the agents' account's, outside the engine's tree, which stays
 * root's alone, and outside the agents' home, so its place does not hang on the home's layout: Pi locks its store at
 * every read with a folder beside the file (src/platform/job-agent-folder.ts, `AUTH_STORE`), which only a folder the
 * account writes allows (D-202).
 */
const STORES = "/var/lib/limen-engine-auth";
/**
 * The folder of the research account's stores of logins on the seat, beside the agents' and a folder of its own, since
 * that one is the agents' account's alone with mode 0700 and the research account runs outside it (G2 B2c, D-251 (8)).
 * The research runner's unit names it as the one folder outside its state that it writes (seat/units.ts, R-210), since
 * Pi locks its store at every read.
 */
export const RESEARCH_STORES = "/var/lib/limen-research-auth";
/** What a test's install root takes after its name for the folder of its stores, which lies beside it. */
const BESIDE_ROOT = "-auth";
/** What a test's install root takes after its name for the folder of its research stores, beside it too. */
const RESEARCH_BESIDE_ROOT = "-research-auth";
/** What an agent folder's name takes for the name of its store, so each agent folder locks a store of its own. */
const STORE_SUFFIX = ".json";
/** Pi's CLI file in its package: the `pi` binary that Pi 1.11.0's package declares (`bin` of its package.json). */
const PI_CLI = "dist/bundle/cli.js";
/** The job agent folder below the root: Pi's agent folder in every job (src/platform/job-agent-folder.ts). */
const AGENT_FOLDER = "pi-agent";
/**
 * The coordinator agent folder below the root: Pi's agent folder of the owner's coordinator, which its start tool
 * gives it (seat/coordinator.ts), so the coordinator reads no agent folder that a job can write (A-094).
 */
const COORDINATOR_AGENT_FOLDER = "coordinator-agent";
/**
 * The research agent folder below the root: Pi's agent folder of a research run, which runs in no project checkout
 * (D-255 (2), B16), so every install makes it, whether or not the run names the research account.
 */
const RESEARCH_AGENT_FOLDER = "research-agent";
/** The file of an installed package that names its version. */
const MANIFEST = "package.json";

/**
 * The command of the seat step that installs the engine into these paths, which a refusal names, with the account that
 * runs the engine, whose stores of logins the install makes (D-202), and, optionally, the research account, whose store
 * it makes too (D-251 (8)).
 */
export const ENGINE_SETUP = "node /opt/limen/seat/engine-setup.ts install --account <agents> [--research <research>]";

/**
 * Root's Node on the seat, which the seat's units run and the seat's setup installs (docs/seat/agent-setup.md): the Node
 * a refusal of the Node that runs Limen names (src/runtime/engine.ts), and the one the coordinator's start tool is run
 * with (D-201). It is the one constant of that path (T-25 (1), R-227 Change 3): the units of the sweep and the usage
 * poll (src/platform/systemd-units.ts), of the alerts, the owner channel, the GitHub poller and the research account
 * (seat/units.ts) and of the egress proxy (seat/egress.ts), the owner channel's credential helper, the GitHub setup's
 * check and the GitHub doctor's seat read it here, so a move of root's Node is one change; a scan of
 * test/structure.test.ts finds a copy elsewhere.
 */
export const ROOT_NODE = "/usr/bin/node";

/**
 * Root's Node as `limen start` runs it (src/runtime/coordinator-start.ts): `ROOT_NODE`, or in test mode the program
 * the test knob LIMEN_ROOT_NODE names, since a machine of the tests may have no Node there.
 */
export function rootNode(): string {
	return testKnob("LIMEN_ROOT_NODE") ?? ROOT_NODE;
}

/**
 * The engine's install: its root folder, the package folders and Pi's CLI file below it, the job, the coordinator and
 * the research agent folders, and outside it the folder of the agents' stores of logins with the store of the job's and
 * the coordinator's agent folder, and the folder of the research account's stores with the research agent folder's
 * store, each of which that folder's `auth.json` links to (D-202).
 */
export type EngineInstall = {
	readonly root: string;
	readonly pi: string;
	readonly piCli: string;
	readonly bridge: string;
	readonly claudeCode: string;
	readonly agentFolder: string;
	readonly coordinatorAgentFolder: string;
	readonly researchAgentFolder: string;
	readonly stores: string;
	readonly agentStore: string;
	readonly coordinatorAgentStore: string;
	readonly researchStores: string;
	readonly researchAgentStore: string;
};

/** The folder npm installs the package `name` into, below the install root `root`. */
function packageFolder(root: string, name: string): string {
	return join(root, "node_modules", name);
}

/**
 * The install below the folder `root`, as root's install lays it out, with the agents' stores of logins in the folder
 * `stores` and the research account's in the folder `researchStores`: by default the folders beside the root,
 * `<root>-auth` and `<root>-research-auth`, where a test's install has them. The seat's install has them in `STORES`
 * and `RESEARCH_STORES` (`engineInstall`), and the seat tool lays its staging tree out with the folders it installs
 * them in.
 */
export function engineInstallAt(
	root: string,
	stores = `${root}${BESIDE_ROOT}`,
	researchStores = `${root}${RESEARCH_BESIDE_ROOT}`,
): EngineInstall {
	const pi = packageFolder(root, PI.package);
	return {
		root,
		pi,
		piCli: join(pi, PI_CLI),
		bridge: packageFolder(root, BRIDGE.package),
		claudeCode: packageFolder(root, CLAUDE_CODE.package),
		agentFolder: join(root, AGENT_FOLDER),
		coordinatorAgentFolder: join(root, COORDINATOR_AGENT_FOLDER),
		researchAgentFolder: join(root, RESEARCH_AGENT_FOLDER),
		stores,
		agentStore: join(stores, `${AGENT_FOLDER}${STORE_SUFFIX}`),
		coordinatorAgentStore: join(stores, `${COORDINATOR_AGENT_FOLDER}${STORE_SUFFIX}`),
		researchStores,
		researchAgentStore: join(researchStores, `${RESEARCH_AGENT_FOLDER}${STORE_SUFFIX}`),
	};
}

/**
 * The install in use: `INSTALL_ROOT` with its stores in `STORES` and `RESEARCH_STORES`, or in test mode the test knob
 * LIMEN_ENGINE_DIR's folder with its stores beside it.
 */
export function engineInstall(): EngineInstall {
	const root = testKnob("LIMEN_ENGINE_DIR");
	return root === undefined ? engineInstallAt(INSTALL_ROOT, STORES, RESEARCH_STORES) : engineInstallAt(root);
}

/**
 * The `claude` entry of a package.json's `bin`: Claude Code's executable, as a path inside its package folder. Root's
 * seat tool reads it to place the native binary (seat/engine-setup.ts), and the usage poll to name the command that
 * renews the account's login (seat/usage-poll.ts, R-192).
 */
export function claudeEntry(value: unknown, field: string): string {
	const bin = object()(object()(value, field).get("bin"), at(field, "bin"));
	return string(bin.get("claude"), at(at(field, "bin"), "claude"));
}

/** A package.json's version field, which is all a version read needs of it. */
function versionField(value: unknown, field: string): string {
	return string(object()(value, field).get("version"), at(field, "version"));
}

/**
 * The version that the package.json of the installed package in the folder `folder` names, read from the file, so no
 * process starts for it (D-178 (4)); undefined when the file or a folder above it is missing, an expected state
 * of an install not made yet, and the typed error of a file that is no JSON object with a version string (T-27). Any
 * other read error propagates (T-01).
 */
export function installedVersion(folder: string): string | BadData | undefined {
	const file = join(folder, MANIFEST);
	let text: string;
	try {
		text = readFileSync(file, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
	return parseJson(file, text, versionField);
}
