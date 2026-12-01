// The job agent folder: Pi's agent directory in every job (`PI_CODING_AGENT_DIR`, src/config.ts), from which the
// bridge, run isolated, takes the Claude Code executable's path, `claude-bridge.json`, and nothing else (E-15, D-166).
// Root's seat script makes it (step 5.3, R-049) beside the root directory where Pi, the bridge and Claude Code are
// installed (D-017). Its place is a constant of the platform adapter, never a file or a variable the agents' account
// can set, since either would let a job point the bridge at another program (R-048 Decision 1); the tests give their
// own folder and its owner through two test knobs, read only in test mode (T-03). Spawn, continue and group start
// check it and its settings file before they write anything, through `preflightEngine` (src/runtime/engine.ts), and
// refuse with exit code 4 naming it, as a missing system requirement (T-32 (3)), instead of falling back to
// `~/.pi/agent`, which the agents' account writes (R-048 Decision 2). This module is not one of the adapter's
// primitives (src/platform/platform.ts), so it may import the error module, as src/platform/requirements.ts does.
import { type Stats, statSync } from "node:fs";
import { join } from "node:path";
import { testKnob } from "../config.ts";
import { environmentError } from "../outcome.ts";

/** The job agent folder on the seat; R-049 may rename it, in this one place. */
const JOB_AGENT_FOLDER = "/opt/limen-engine/pi-agent";
/** The bridge's settings file in Pi's agent directory, which holds the pinned Claude Code path (D-017, D-166). */
const BRIDGE_SETTINGS = "claude-bridge.json";
/** The uid that owns the job agent folder and its settings file: root's. */
const ROOT_UID = 0;
/**
 * The file-mode bits that let a group or others write: in the folder, which lets them replace its settings file, or
 * in the settings file, which lets them change the Claude Code path it names.
 */
const SHARED_WRITE = 0o022;

/** The job agent folder: `JOB_AGENT_FOLDER`, or in test mode the test knob LIMEN_JOB_AGENT_DIR's folder. */
export function jobAgentFolder(): string {
	return testKnob("LIMEN_JOB_AGENT_DIR") ?? JOB_AGENT_FOLDER;
}

/** The uid that must own the job agent folder: root's, or in test mode the test knob LIMEN_JOB_AGENT_UID's. */
function requiredOwner(): number {
	const knob = testKnob("LIMEN_JOB_AGENT_UID");
	return knob === undefined ? ROOT_UID : Number(knob);
}

/**
 * Why the folder or file whose stats are `stats` lets someone other than the owner `owner` change it, as the end of a
 * sentence that names it; undefined when only that owner can.
 */
function writerProblem(stats: Stats, owner: number): string | undefined {
	if (stats.uid !== owner) {
		return `is owned by uid ${stats.uid}, not by ${owner === ROOT_UID ? "root" : `uid ${owner}`}`;
	}
	if ((stats.mode & SHARED_WRITE) !== 0) {
		return `is writable by its group or by others (mode ${(stats.mode & 0o777).toString(8)})`;
	}
	return undefined;
}

/**
 * Why the folder `folder` cannot be a job's agent folder for the owner `owner`, as the end of a sentence that names it;
 * undefined when it can. Its settings file is read through a link, as the bridge reads it, so a link's target must be
 * the owner's too. A missing path is the one expected absence; any other error of a read propagates (T-01).
 */
function folderProblem(folder: string, owner: number): string | undefined {
	const stats = statSync(folder, { throwIfNoEntry: false });
	if (stats === undefined) {
		return "is missing";
	}
	if (!stats.isDirectory()) {
		return "is no folder";
	}
	const folderWriter = writerProblem(stats, owner);
	if (folderWriter !== undefined) {
		return folderWriter;
	}
	const settings = statSync(join(folder, BRIDGE_SETTINGS), { throwIfNoEntry: false });
	if (settings?.isFile() !== true) {
		return `holds no ${BRIDGE_SETTINGS}`;
	}
	const settingsWriter = writerProblem(settings, owner);
	return settingsWriter === undefined ? undefined : `holds ${BRIDGE_SETTINGS}, which ${settingsWriter}`;
}

/**
 * Refuses with JOB_AGENT_FOLDER, an environment failure (exit code 4), while the job agent folder is missing, is no
 * folder, is not root's, is writable by its group or by others, or holds no `claude-bridge.json`, and while that file
 * is not root's or is writable by its group or by others (R-048 Decision 4); the message names the folder, the file
 * when it is the cause, and the seat step that makes them. It reads only, so a spawn or a continuation it refuses has
 * written nothing.
 */
export function checkJobAgentFolder(): void {
	const folder = jobAgentFolder();
	const problem = folderProblem(folder, requiredOwner());
	if (problem !== undefined) {
		throw environmentError(
			"JOB_AGENT_FOLDER",
			`the job agent folder ${folder} ${problem}; every job runs Pi with it as its agent folder, from which the bridge takes the Claude Code path. Root's seat script makes it and its ${BRIDGE_SETTINGS}, both owned by root and writable by no one else (step 5.3, R-049)`,
		);
	}
}
