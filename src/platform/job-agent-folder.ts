// The job agent folder: Pi's agent directory in every job (`PI_CODING_AGENT_DIR`, src/config.ts), from which the
// bridge, run isolated, takes the Claude Code executable's path, `claude-bridge.json`, and nothing else (E-15, D-166).
// Root's seat script makes it (step 5.3, R-049) in root's install of Pi and the bridge (D-017, D-178 (3)). Its place
// comes from the one module of that install (src/platform/engine-install.ts), never from a file or a variable the
// agents' account can set, since either would let a job point the bridge at another program (R-048 Decision 1); the
// tests give their own install root through a test knob, read only in test mode (T-03). The folder and its settings
// file must be root's alone, by the one root-owned check (src/platform/root-owned.ts, R-128), whose walk stops at the
// folder: the folders above it are R-049's install tree. Spawn, continue and group start check it and its settings file
// before they write anything, through `preflightEngine` (src/runtime/engine.ts), and refuse with exit code 4 naming it,
// as a missing system requirement (T-32 (3)), instead of falling back to `~/.pi/agent`, which the agents' account
// writes (R-048 Decision 2). This module is not one of the adapter's primitives (src/platform/platform.ts), so it may
// import the error module, as src/platform/requirements.ts does.
import { statSync } from "node:fs";
import { join } from "node:path";
import { environmentError } from "../outcome.ts";
import { engineInstall } from "./engine-install.ts";
import { rootOwnedProblem } from "./root-owned.ts";

/** The bridge's settings file in Pi's agent directory, which holds the pinned Claude Code path (D-017, D-166). */
const BRIDGE_SETTINGS = "claude-bridge.json";

/** The job agent folder of the engine's install in use: `/opt/limen-engine/pi-agent` on the seat. */
export function jobAgentFolder(): string {
	return engineInstall().agentFolder;
}

/**
 * Why the folder `folder` cannot be a job's agent folder, as the end of a sentence that names it; undefined when it
 * can. Its settings file is read through a link, as the bridge reads it, so the root-owned check resolves the link and
 * names the first part of the target that is not root's alone. A missing path is the one expected absence; any other
 * error of a read propagates (T-01).
 */
function folderProblem(folder: string): string | undefined {
	const stats = statSync(folder, { throwIfNoEntry: false });
	if (stats === undefined) {
		return "is missing";
	}
	if (!stats.isDirectory()) {
		return "is no folder";
	}
	const folderWriter = rootOwnedProblem(folder, folder);
	if (folderWriter !== undefined) {
		return `is not root's alone: ${folderWriter}`;
	}
	const settings = join(folder, BRIDGE_SETTINGS);
	if (statSync(settings, { throwIfNoEntry: false })?.isFile() !== true) {
		return `holds no ${BRIDGE_SETTINGS}`;
	}
	const settingsWriter = rootOwnedProblem(settings, folder);
	return settingsWriter === undefined
		? undefined
		: `holds ${BRIDGE_SETTINGS}, which is not root's alone: ${settingsWriter}`;
}

/**
 * Refuses with JOB_AGENT_FOLDER, an environment failure (exit code 4), while the job agent folder is missing, is no
 * folder, is not root's, is writable by its group or by others, or holds no `claude-bridge.json`, and while that file
 * is not root's or is writable by its group or by others (R-048 Decision 4); the message names the folder, and the
 * first part that is not root's alone when that is the cause, and the seat step that makes them. It reads only, so a
 * spawn or a continuation it refuses has written nothing.
 */
export function checkJobAgentFolder(): void {
	const folder = jobAgentFolder();
	const problem = folderProblem(folder);
	if (problem !== undefined) {
		throw environmentError(
			"JOB_AGENT_FOLDER",
			`the job agent folder ${folder} ${problem}; every job runs Pi with it as its agent folder, from which the bridge takes the Claude Code path. Root's seat script makes it and its ${BRIDGE_SETTINGS}, both owned by root and writable by no one else (step 5.3, R-049)`,
		);
	}
}
