// The job agent folder: Pi's agent directory in every job (`PI_CODING_AGENT_DIR`, src/config.ts), from which the
// bridge, run isolated, takes its settings file, `claude-bridge.json`, and nothing else (E-15, D-166): the path of
// Claude Code's executable, root's Claude Code (D-017, D-178 (4)), and the sources of Claude Code's own settings, the
// project's alone, so Claude Code reads no `~/.claude/settings*.json` of the agents' account, which any job can write
// (A-095, D-179 (3)). Root's seat tool (`ENGINE_SETUP`, seat/engine-setup.ts) makes it in root's install of the engine
// (D-178 (3)), and writes the settings file with `bridgeSettings`, the one shape both use; it writes the coordinator's
// agent folder beside it in that shape too, with no source of settings (A-096, D-181 (4)), and the research agent
// folder, with none either (D-255 (2)). In each folder Pi's store of logins is root's link to a store outside the tree,
// the agents' account's or, in the research agent folder, the research account's, the one link that may lead outside
// root's alone (`AUTH_STORE`, `storeLinks`, D-202, D-251 (8)). Its place comes from the one
// module of that install (src/platform/engine-install.ts), never from a file or a variable the agents' account can set,
// since either would let a job point the bridge at another program (R-048 Decision 1); the tests give their own install
// root through a test knob, read only in test mode (T-03). The folder, its settings file and every folder above them
// must be root's alone, by the one root-owned check (src/platform/root-owned.ts), up to `/`; on a bridged route the
// executable the file names must be there and root's alone too, and its setting sources exactly the project's.
// Spawn, continue and group start check it before they write anything, through `preflightEngine`
// (src/runtime/engine.ts), and refuse with exit code 4 naming it, as a missing system requirement (T-32 (3)), instead
// of falling back to `~/.pi/agent`, which the agents' account writes (R-048 Decision 2). This module is not one of the
// adapter's primitives (src/platform/platform.ts), so it may import the error module, as src/platform/requirements.ts
// does.
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { arrayOf, at, object, optional, parseJson, string } from "../boundary.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { missingPath } from "../system-error.ts";
import { ENGINE_SETUP, type EngineInstall, engineInstall } from "./engine-install.ts";
import { type AcceptedLinks, type RootOwnedProblem, rootOwnedProblem, rootOwnedTop } from "./root-owned.ts";

/** The bridge's settings file in Pi's agent directory, which names Claude Code's executable (D-017, D-166). */
export const BRIDGE_SETTINGS = "claude-bridge.json";
/**
 * Pi's store of logins in its agent directory. Pi 1.11.0 locks it at every read, also one that writes nothing, with a
 * folder `<file>.lock` made beside the file a link names (`pi@1.11.0/dist/core/auth-storage.js`, `withLock`), so in
 * each agent folder it is root's link to a store, outside the engine's tree, of the account that runs Pi from that
 * folder (`storeLinks`, D-202): a store in the root-owned folder would refuse every model call with EACCES, and only
 * the store moves, since the bridge reads its settings file from the folder at every query (A-094). The bridge's
 * provider does not use the store's logins (`bridge@5.0.3/src/native-provider.ts`).
 */
export const AUTH_STORE = "auth.json";
/**
 * The sources of settings that Claude Code under the bridge loads in a job: the project's alone, so neither the
 * agents' account's `~/.claude/settings*.json` nor a local file counts (A-095, D-179 (3)). Bridge 5.0.3 takes an
 * explicit `provider.settingSources` of its user-scope `claude-bridge.json` verbatim
 * (`bridge@5.0.3/src/connectors.ts`).
 */
export const JOB_SETTING_SOURCES = ["project"] as const;
/**
 * The sources of settings that the coordinator's Claude Code loads: none, since its working directory is the project's
 * checkout, which any job can write, so a settings file there could carry a hook that runs in the coordinator's
 * process tree; the project's `CLAUDE.md` reaches the coordinator in its context message instead (A-096, D-181 (4)).
 */
export const COORDINATOR_SETTING_SOURCES = [] as const;
/**
 * The sources of settings that a research run's Claude Code loads: none, as the coordinator's, since a research run
 * works in no project checkout, so no project's settings file belongs to it; with no source it loads no settings file
 * of the research account either (D-255 (2)).
 */
export const RESEARCH_SETTING_SOURCES = [] as const;

/**
 * The text of the bridge's settings file that names `executable` as Claude Code's and `sources` as the sources of its
 * settings, in the nested shape bridge 5.0.3 reads (`bridge@5.0.3/src/config.ts#L307-L316`), where `provider`'s keys
 * win over the flat ones: a job's agent folder and the coordinator's take the same shape.
 */
export function bridgeSettings(executable: string, sources: readonly string[]): string {
	const provider = { pathToClaudeCodeExecutable: executable, settingSources: sources };
	return `${JSON.stringify({ provider }, null, "\t")}\n`;
}

/** The job agent folder of the engine's install in use: `/opt/limen-engine/pi-agent` on the seat. */
export function jobAgentFolder(): string {
	return engineInstall().agentFolder;
}

/**
 * The links of the agent folders of `install` that may lead outside root's alone, each to the one target it must name:
 * in each agent folder only `auth.json`, to that folder's own store of logins (D-202), the research agent folder's to
 * the research account's store (D-251 (8)). The one place that says which they are: root's install makes them
 * (seat/engine-setup.ts), and its tree check and the coordinator's start (seat/coordinator.ts) accept exactly these
 * through the root-owned check (src/platform/root-owned.ts), so none of them has an exception of its own. A job's check
 * reads only the folder and its settings file, not each entry.
 */
export function storeLinks(install: EngineInstall): AcceptedLinks {
	return new Map([
		[join(install.agentFolder, AUTH_STORE), install.agentStore],
		[join(install.coordinatorAgentFolder, AUTH_STORE), install.coordinatorAgentStore],
		[join(install.researchAgentFolder, AUTH_STORE), install.researchAgentStore],
	]);
}

/** What a bridged job reads of the bridge's settings file: Claude Code's executable and its setting sources. */
type Settings = { readonly executable: string | undefined; readonly sources: readonly string[] | undefined };

/** The settings file's two fields; any other key is the bridge's own, which the check leaves to root. */
function settingsFields(value: unknown, field: string): Settings {
	const provider = optional(object())(object()(value, field).get("provider"), at(field, "provider"));
	const inside = at(field, "provider");
	return {
		executable: optional(string)(provider?.get("pathToClaudeCodeExecutable"), at(inside, "pathToClaudeCodeExecutable")),
		sources: optional(arrayOf(string))(provider?.get("settingSources"), at(inside, "settingSources")),
	};
}

/** The end of a sentence about a path a file names: the path's part that is missing, or the one not root's alone. */
function notAlone(problem: RootOwnedProblem): string {
	return problem.kind === "missing" ? `and ${problem.text}` : `which is not root's alone: ${problem.text}`;
}

/**
 * Why the settings file `settings` cannot serve a bridged job, as the end of a sentence that names the folder: it is
 * gone or is no JSON the check reads, its setting sources are not exactly the project's, or the executable it names
 * is no absolute path, is missing or is not root's alone up to `/`. Undefined when it serves.
 */
function bridgedProblem(settings: string, top: string): string | undefined {
	let text: string;
	try {
		text = readFileSync(settings, "utf8");
	} catch (error) {
		if (missingPath(error)) {
			return `holds no ${BRIDGE_SETTINGS}`;
		}
		throw error;
	}
	const read = parseJson(settings, text, settingsFields);
	if (read instanceof LimenError) {
		return `holds ${BRIDGE_SETTINGS} that the bridge's settings cannot be read from: ${read.message}`;
	}
	const sources = read.sources;
	if (
		sources?.length !== JOB_SETTING_SOURCES.length ||
		sources.some((source, index) => source !== JOB_SETTING_SOURCES[index])
	) {
		const found = sources === undefined ? "not set" : JSON.stringify(sources);
		return `holds ${BRIDGE_SETTINGS}, whose provider.settingSources is ${found} where ${JSON.stringify(JOB_SETTING_SOURCES)} must be, so Claude Code would load the settings files of the agents' account`;
	}
	// The bridge trims the path it takes (`bridge@5.0.3/src/claude-executable.ts`), so the check reads the same one.
	const executable = read.executable?.trim();
	if (executable === undefined || !isAbsolute(executable)) {
		return `holds ${BRIDGE_SETTINGS}, whose provider.pathToClaudeCodeExecutable is ${JSON.stringify(read.executable ?? null)}, not the absolute path of root's Claude Code`;
	}
	const problem = rootOwnedProblem(executable, top);
	return problem === undefined
		? undefined
		: `holds ${BRIDGE_SETTINGS}, which names Claude Code's executable ${executable}, ${notAlone(problem)}`;
}

/**
 * Why the folder `folder` cannot be a job's agent folder, as the end of a sentence that names it; undefined when it
 * can. The folder, its settings file and every folder above them up to `/` must be root's alone; the settings file is
 * read through a link, as the bridge reads it, so the root-owned check resolves the link and names the first part of
 * the target that is not root's alone. On a bridged route the file's contents count too (`bridgedProblem`). A missing
 * part is the one expected absence; any other error of a read propagates (T-01).
 */
function folderProblem(folder: string, bridged: boolean): string | undefined {
	const stats = statSync(folder, { throwIfNoEntry: false });
	if (stats === undefined) {
		return "is missing";
	}
	if (!stats.isDirectory()) {
		return "is no folder";
	}
	const top = rootOwnedTop();
	const folderWriter = rootOwnedProblem(folder, top);
	if (folderWriter !== undefined) {
		return folderWriter.kind === "missing"
			? `is missing: ${folderWriter.text}`
			: `is not root's alone: ${folderWriter.text}`;
	}
	const settings = join(folder, BRIDGE_SETTINGS);
	if (statSync(settings, { throwIfNoEntry: false })?.isFile() !== true) {
		return `holds no ${BRIDGE_SETTINGS}`;
	}
	const settingsWriter = rootOwnedProblem(settings, top);
	if (settingsWriter !== undefined) {
		return settingsWriter.kind === "missing"
			? `holds no ${BRIDGE_SETTINGS}: ${settingsWriter.text}`
			: `holds ${BRIDGE_SETTINGS}, which is not root's alone: ${settingsWriter.text}`;
	}
	return bridged ? bridgedProblem(settings, top) : undefined;
}

/**
 * Refuses with JOB_AGENT_FOLDER, an environment failure (exit code 4), while the job agent folder is missing, is no
 * folder, or is not root's alone with every folder above it, or holds no `claude-bridge.json` that is root's alone,
 * and on a bridged route (`bridged`) while that file's setting sources are not exactly the project's or the Claude Code
 * executable it names is missing or is not root's alone (R-048 Decision 4, A-095); the message names the
 * folder, what it found, and the seat step that makes them. It reads only, so a spawn or a continuation it refuses has
 * written nothing.
 */
export function checkJobAgentFolder(bridged: boolean): void {
	const folder = jobAgentFolder();
	const problem = folderProblem(folder, bridged);
	if (problem !== undefined) {
		throw environmentError(
			"JOB_AGENT_FOLDER",
			`the job agent folder ${folder} ${problem}; every job runs Pi with it as its agent folder, from which the bridge takes Claude Code's path and the sources of its settings. Root makes it, its ${BRIDGE_SETTINGS} and Claude Code, each owned by root and writable by no one else, with every folder above them, with ${ENGINE_SETUP}.`,
		);
	}
}
