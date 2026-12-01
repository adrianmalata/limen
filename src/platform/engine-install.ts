// The one module of the engine's install (R-127, D-178 (3)): root installs Pi and the bridge by npm into one root-owned
// folder, so their packages lie below its `node_modules`, and makes the job agent folder beside them (R-048, D-166).
// A job runs only this code, found by these absolute paths, never a `pi` on PATH or a bridge in the agents' home,
// which the agents' account can replace (A-025). The seat tool that installs into these paths takes them from here,
// and the tests give their own install root through one test knob, read only in test mode (T-03). A path a package of
// another version moves is a change of this module, checked with that version (R-127 Risk).
import { join } from "node:path";
import { testKnob } from "../config.ts";

/** The folder of root's install of the engine on the seat. */
const INSTALL_ROOT = "/opt/limen-engine";
/** Pi's CLI file, the `pi` binary that Pi 1.5.1's package declares (`bin` of its package.json), below the root. */
const PI_CLI = "node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js";
/** The bridge's package folder below the root, which Pi loads as an extension by its package.json. */
const BRIDGE_FOLDER = "node_modules/@vanillagreen/pi-claude-bridge";
/** The job agent folder below the root: Pi's agent folder in every job (src/platform/job-agent-folder.ts). */
const AGENT_FOLDER = "pi-agent";

/** The command of the seat step that installs the engine into these paths, which a refusal names. */
export const ENGINE_SETUP = "node /opt/limen/seat/engine.ts install";

/** The engine's install: its root folder and the paths below it. */
export type EngineInstall = {
	readonly root: string;
	readonly piCli: string;
	readonly bridge: string;
	readonly agentFolder: string;
};

/** The install below the folder `root`, as root's install lays it out. */
export function engineInstallAt(root: string): EngineInstall {
	return {
		root,
		piCli: join(root, PI_CLI),
		bridge: join(root, BRIDGE_FOLDER),
		agentFolder: join(root, AGENT_FOLDER),
	};
}

/** The install in use: `INSTALL_ROOT`, or in test mode the test knob LIMEN_ENGINE_DIR's folder. */
export function engineInstall(): EngineInstall {
	return engineInstallAt(testKnob("LIMEN_ENGINE_DIR") ?? INSTALL_ROOT);
}
