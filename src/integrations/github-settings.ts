// The GitHub poller's settings and fixed paths (T-03, T-25 (1)). What this seat sets, the App, the worker's uid
// and the registry of projects, lives in root's settings file `/etc/limen-github/poller.json`, version 1, which this
// module alone reads and writes, through src/boundary.ts; what the setup and the release fix, the App's key, the root
// of the poller's state and Limen's CLI, are constants. No process of the agents' account can point the poller at
// another App, key, registry, state or CLI: the file is root's and no variable overrides it, and each constant's test
// knob is read only in test mode, the boundary of D-052 (3). The poller reads the file; the coordinator's commands
// read only the state root's constant (R-057 review round 2, note 1); `seat/github-setup.ts` writes the file.
import { constants } from "node:fs";
import { type FileHandle, open } from "node:fs/promises";
import { atomicWrite } from "../atomic-write.ts";
import { at, matching, numberIn, object, oneOf, parseJson } from "../boundary.ts";
import { testKnob } from "../config.ts";
import { LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";

/** Root's settings file of the poller on the seat. */
export const SETTINGS_FILE = "/etc/limen-github/poller.json";
/** The App's private key, which the setup installs for the poller's account alone. */
export const KEY_FILE = "/etc/limen-github/app.pem";
/** The root of the poller's state, which the setup makes and the poller owns. */
export const STATE_ROOT = "/var/lib/limen-github/state";
/** Limen's CLI in the root-owned release: the poller runs it as the coordinator's account and names it in its prompt. */
export const RELEASE_CLI = "/opt/limen/bin/limen";
/** The poller's account and its group, which the setup makes and adds the worker to. */
export const POLLER = "limen-github";
/** Root's step that writes the settings file, the key, the state and the units again. */
export const SETUP = "node /opt/limen/seat/github-setup.ts install";
/** The mode of the settings file: root writes it, the poller's group reads it. */
export const SETTINGS_MODE = 0o640;
const ROOT_UID = 0;
/** The file-mode bits that let a group or others write a file, so change the settings it holds. */
const SHARED_WRITE = 0o022;

/** `poller.json`, version 1: the App, the uid of the account the poller hands claims to, and that account's registry. */
export type GithubSettings = {
	readonly version: 1;
	readonly appId: number;
	readonly workerUid: number;
	readonly projectsFile: string;
};
/** The owner and the group a written settings file gets: root's and the poller's group on the seat. */
export type FileOwner = { readonly uid: number; readonly gid: number };

/** The settings file: `SETTINGS_FILE`, or in test mode the file the knob LIMEN_GITHUB_SETTINGS names. */
export const settingsFile = (): string => testKnob("LIMEN_GITHUB_SETTINGS") ?? SETTINGS_FILE;
/** The App's key: `KEY_FILE`, or in test mode the file the knob LIMEN_GITHUB_KEY_FILE names. */
export const appKeyFile = (): string => testKnob("LIMEN_GITHUB_KEY_FILE") ?? KEY_FILE;
/** The root of the poller's state: `STATE_ROOT`, or in test mode the folder the knob LIMEN_GITHUB_STATE_DIR names. */
export const pollerStateRoot = (): string => testKnob("LIMEN_GITHUB_STATE_DIR") ?? STATE_ROOT;
/** Limen's CLI: `RELEASE_CLI`, or in test mode the file the knob LIMEN_GITHUB_LIMEN_BIN names. */
export const limenCli = (): string => testKnob("LIMEN_GITHUB_LIMEN_BIN") ?? RELEASE_CLI;

/**
 * The uid that must own the settings file: root's, or in test mode, where the knob names the tests' own file, the
 * account the tests run as, which stands for root there as it does in the seat tools' tests. The poller and the doctor
 * both take it, so the doctor judges the file the poller reads by the poller's own rule.
 */
export function settingsOwner(): number {
	return testKnob("LIMEN_GITHUB_SETTINGS") === undefined ? ROOT_UID : (process.getuid?.() ?? -1);
}

/** The poller's settings, from `settingsFile()`; GITHUB_SETTINGS (exit 4) when that file cannot be used. */
export function pollerSettings(): Promise<GithubSettings> {
	return readGithubSettings(settingsFile(), settingsOwner());
}

/**
 * The settings in the file at `path`, which `owner` must own: GITHUB_SETTINGS, an environment failure (exit 4), when
 * the file is missing, cannot be read, is no regular file, is another account's, is writable by its group or by
 * others, or is not version 1 of the format. The file is opened once and checked through that open file, so what it
 * checks is what it reads; a link is not followed, and a FIFO does not hold the read.
 */
export async function readGithubSettings(path: string, owner: number): Promise<GithubSettings> {
	const text = await ownedText(path, owner);
	const settings = parseJson(path, text, settingsOf);
	if (settings instanceof LimenError) {
		throw unusable(path, `holds no settings of version 1 (${settings.message})`, settings);
	}
	return settings;
}

/** The text of the file at `path`, after the checks of `readGithubSettings` on its owner, its kind and its mode. */
async function ownedText(path: string, owner: number): Promise<string> {
	let handle: FileHandle;
	try {
		handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
	} catch (error) {
		throw unusable(path, hasCode(error, "ENOENT") ? "is missing" : `cannot be read: ${reasonOf(error)}`, error);
	}
	try {
		const info = await handle.stat();
		const mode = (info.mode & 0o777).toString(8).padStart(4, "0");
		const problem = !info.isFile()
			? "is no regular file"
			: info.uid !== owner
				? `is owned by uid ${info.uid}, not by ${owner === ROOT_UID ? "root" : `uid ${owner}`}`
				: (info.mode & SHARED_WRITE) !== 0
					? `is writable by its group or by others (mode ${mode})`
					: undefined;
		if (problem !== undefined) {
			throw unusable(path, problem);
		}
		return await handle.readFile("utf8");
	} finally {
		await handle.close();
	}
}

/** The failure of a settings file the poller cannot use, which names the file, why, and root's step that rewrites it. */
function unusable(path: string, problem: string, cause?: unknown): LimenError {
	return new LimenError({
		class: "environment",
		code: "GITHUB_SETTINGS",
		message: `the poller's settings file ${path} ${problem}; as root, run ${SETUP} again, which writes it root's, group ${POLLER}, mode 0640`,
		next: "limen github doctor",
		cause,
	});
}

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Writes `settings` to `path` in one atomic write (A-022) that gives the file the owner and group `owner` and the
 * mode 0640 before its rename, so the umask of the process that writes it cannot leave the poller's group without its
 * read, and no change by path follows the write.
 */
export async function writeGithubSettings(path: string, settings: GithubSettings, owner: FileOwner): Promise<void> {
	await atomicWrite(path, `${JSON.stringify(settings, null, "\t")}\n`, { mode: SETTINGS_MODE, owner });
}

// The validator of the format (src/boundary.ts). It is a function, not a value built when the module loads, so that
// the order in which src/boundary.ts and this module load does not matter.

function settingsOf(value: unknown, field: string): GithubSettings {
	const fields = object(["version", "appId", "workerUid", "projectsFile"])(value, field);
	const positive = numberIn({ integer: true, min: 1 });
	return {
		version: oneOf([1])(fields.get("version"), at(field, "version")),
		appId: positive(fields.get("appId"), at(field, "appId")),
		workerUid: positive(fields.get("workerUid"), at(field, "workerUid")),
		projectsFile: matching(/^\//, "an absolute path")(fields.get("projectsFile"), at(field, "projectsFile")),
	};
}
