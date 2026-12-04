import { existsSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exception } from "../config.ts";
import type { JobRecord } from "../job/record.ts";
import { refuseRemovedEngine } from "../old-names.ts";
import { environmentError, LimenError, refused, usageError } from "../outcome.ts";
import { BRIDGE, ENGINE_SETUP, type EngineInstall, engineInstall, PI, ROOT_NODE } from "../platform/engine-install.ts";
import { checkJobAgentFolder } from "../platform/job-agent-folder.ts";
import { versionFailure } from "../platform/requirements.ts";
import { rootOwnedNodeTop, rootOwnedProblem, rootOwnedTop } from "../platform/root-owned.ts";

export type EngineId = "pi";
export type EngineProfile = {
	readonly id: EngineId;
	/**
	 * The engine's CLI file in root's install (src/platform/engine-install.ts), read at each use, so a test's install
	 * root counts; no variable of the job and no folder of its PATH names another one (A-025, R-127).
	 */
	readonly cli: () => string;
	readonly sessionName: boolean;
	readonly noTitle: boolean;
};
export type EngineArgv = {
	readonly jobDir: string;
	readonly label: string;
	readonly extensions: readonly string[];
	readonly provider?: string;
	readonly model?: string;
	readonly thinking?: string;
	readonly continueValue?: string;
	readonly taskFile?: string;
	/** The job role's tools and skills from the role table (src/runtime/roles.ts), never from a settings file (T-03). */
	readonly tools: readonly string[];
	readonly skills: readonly string[];
};
/** The package's root, which a role's skill path is relative to: root-owned on the seat (A-025). */
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const ENGINES: { readonly [K in EngineId]: EngineProfile } = {
	pi: {
		id: "pi",
		cli: () => engineInstall().piCli,
		sessionName: true,
		noTitle: false,
	},
};
/**
 * The words that start the engine `profile`: the Node that runs this process, then the engine's CLI file. Pi's CLI file
 * starts with `#!/usr/bin/env node`, so run by name it would take the first `node` of the job's PATH; Limen starts its
 * own CLI the same way (src/runtime/launcher.ts), so Pi runs on the Node that runs Limen (R-127 Decision 2), which the
 * engine's check requires to be root's alone (`nodeWriter`).
 */
export function engineCommand(profile: EngineProfile): readonly [string, string] {
	return [process.execPath, profile.cli()];
}
/** The engine a job record names; a removed one refuses with its line (exit code 1, T-18). */
export function engineProfile(id: string): EngineProfile {
	if (id === "pi") {
		return ENGINES[id];
	}
	refuseRemovedEngine(id, "record");
	throw refused("ENGINE_UNKNOWN", `unknown engine ${id}`);
}
/**
 * The engine a command line names; a removed one is a usage error with its line (exit code 2, T-18). Spawn requires
 * `--engine` (D-043), so no environment variable chooses it.
 */
export function resolveSpawnEngine(flag: string): EngineProfile {
	const raw = flag.trim();
	if (raw === "pi") {
		return ENGINES[raw];
	}
	refuseRemovedEngine(raw, "argument");
	throw usageError("BAD_ENGINE", "--engine must be pi");
}
/** The engine of the job's recorded route; a record without one ran on pi. */
export function jobProfile(record: JobRecord | undefined): EngineProfile {
	return engineProfile(record?.route.engine || "pi");
}
/**
 * The model of a continuation without `--model`: `LIMEN_WORKER_MODEL`, else a package default. Spawn requires
 * `--model` and has no fallback (D-043); R-062 moves the route to an owner file.
 */
export function defaultModel(): string {
	return exception("LIMEN_WORKER_MODEL")?.trim() || "openai-codex/gpt-6-astra:high";
}
/**
 * Before a job exists: root's install holds the bridge's folder for a bridged route and the engine's CLI file, each
 * an environment failure naming its path and the seat step that installs it when missing; the job agent folder that
 * every job runs Pi with is safe (src/platform/job-agent-folder.ts, R-048), with what it names on a bridged route; the
 * Node that runs Limen, the install root, Pi's CLI file and on a bridged route the bridge's folder are root's alone up to
 * `/` (`engineWriter`);
 * and Pi, and on a bridged route the bridge, are the versions that Limen supports (T-32 (3)). Nothing is looked up
 * where the agents' account can put another program (A-025, R-127). No `pi auth check` runs (R-015): a job whose
 * engine cannot sign in fails on its own record.
 */
export function preflightEngine(profile: EngineProfile, model?: string, provider?: string): void {
	const route = engineRoute(provider, model);
	const bridge = bridgePath();
	if (route.bridged && !existsSync(bridge)) {
		throw environmentError(
			"BRIDGE_MISSING",
			`--model ${route.model} needs the Claude bridge, whose folder ${bridge} is missing. Root installs it with ${ENGINE_SETUP}.`,
		);
	}
	const cli = profile.cli();
	if (!existsSync(cli)) {
		throw environmentError("ENGINE_MISSING", `Pi's CLI file ${cli} is missing. Root installs it with ${ENGINE_SETUP}.`);
	}
	checkJobAgentFolder(route.bridged);
	const install = engineInstall();
	const failure =
		engineWriter(install, route.bridged) ??
		versionFailure(PI, install.pi, "ENGINE_MISSING") ??
		(route.bridged ? versionFailure(BRIDGE, install.bridge, "BRIDGE_MISSING") : undefined);
	if (failure !== undefined) {
		throw failure;
	}
}

/**
 * The failure of the Node that runs Limen, `process.execPath`, while it is not root's alone with every folder above it
 * up to `/`: ENGINE_UNSAFE, or ENGINE_MISSING for a part that went missing, each naming the Node's path and the part, and
 * root's Node to start Limen with, since installing the engine again would not help (T-01). Pi runs on that Node
 * (`engineCommand`), so a Node of the agents' account would let any job change what the coordinator and every job run;
 * it is refused, never replaced by root's in silence (A-025, D-201, R-128 Decision 3). The tests' Node lies outside
 * every fixture, so its walk has a top of its own (`rootOwnedNodeTop`, R-142 Decision 1).
 */
export function nodeWriter(): LimenError | undefined {
	const node = process.execPath;
	const problem = rootOwnedProblem(node, rootOwnedNodeTop());
	if (problem === undefined) {
		return undefined;
	}
	const fix = `Start Limen with root's Node, ${ROOT_NODE}, by its absolute path.`;
	if (problem.kind === "missing") {
		return environmentError("ENGINE_MISSING", `the Node that runs Limen, ${node}, is missing: ${problem.text}. ${fix}`);
	}
	return environmentError(
		"ENGINE_UNSAFE",
		`the Node that runs Limen, ${node}, is not root's alone: ${problem.text}, so an account other than root could change the program that runs Pi for every job and the coordinator. ${fix}`,
	);
}

/**
 * The failure of the first of the Node that runs Limen (`nodeWriter`), the install root, Pi's CLI file and on a bridged
 * route the bridge's folder that is not root's alone with every folder above it up to `/`: ENGINE_UNSAFE, naming its
 * part, or for a part that went missing ENGINE_MISSING or BRIDGE_MISSING (T-01); each part of the install names the seat
 * step. The check covers these entry points, not every file below them: the seat tool, the tree's only writer, sets and
 * checks the whole tree (D-178 (3)). Spawn runs it before a job, and the coordinator's start tool (seat/coordinator.ts)
 * before each start (A-025).
 */
export function engineWriter(install: EngineInstall, bridged: boolean): LimenError | undefined {
	const node = nodeWriter();
	if (node !== undefined) {
		return node;
	}
	const parts: ReadonlyArray<{ name: string; path: string; missing: "ENGINE_MISSING" | "BRIDGE_MISSING" }> = [
		{ name: "the engine's install folder", path: install.root, missing: "ENGINE_MISSING" },
		{ name: "Pi's CLI file", path: install.piCli, missing: "ENGINE_MISSING" },
		...(bridged ? [{ name: "the bridge's folder", path: install.bridge, missing: "BRIDGE_MISSING" as const }] : []),
	];
	const top = rootOwnedTop();
	for (const { name, path, missing } of parts) {
		const problem = rootOwnedProblem(path, top);
		if (problem?.kind === "missing") {
			return environmentError(
				missing,
				`${name} ${path} is missing: ${problem.text}. Root installs it with ${ENGINE_SETUP}.`,
			);
		}
		if (problem !== undefined) {
			return environmentError(
				"ENGINE_UNSAFE",
				`${name} ${path} is not root's alone: ${problem.text}, so an account other than root could change the code that every job and the coordinator run. Root installs the engine, owned by root and writable by no one else, with ${ENGINE_SETUP}.`,
			);
		}
	}
	return undefined;
}

/** The engine's whole argv for a job: `engineCommand`, then the words that tell Pi how to run it. */
export function argvFor(profile: EngineProfile, slots: EngineArgv): readonly [string, ...string[]] {
	// E-5: with no Pi tool the bridge gives Claude Code its own Bash, Read and Write back, so no role runs without one.
	if (slots.tools.length === 0) {
		throw new LimenError({
			class: "internal",
			code: "NO_TOOLS",
			message: "the job's role names no tool, so the engine would run with Claude Code's own tools",
			next: null,
		});
	}
	// E-3: `--no-approve` keeps the worktree's `.pi/` files untrusted, as the coordinator's argv does, so Pi and the bridge
	// read none of them; they can install packages and name the Claude Code executable. With no override Pi reads its
	// trust store under a lock made in the agent folder, which is root's alone, so the job would fail first (D-205).
	// E-4: `--no-extensions` keeps the project's extensions out but not a settings file's installs; `--offline` does.
	const args: string[] = ["--mode", "json", "--offline", "--no-extensions", "--no-approve"];
	args.push("--session-dir", `${slots.jobDir}/session`);
	// A-081, E-6: `--tools` replaces Pi's defaults and a settings file's `defaultTools` and filters the tools a hook
	// or an extension registers; `--no-skills` loads only the `--skill` paths, the role's own.
	args.push("--tools", slots.tools.join(","), "--no-skills");
	for (const skill of slots.skills) {
		args.push("--skill", resolve(PACKAGE_ROOT, skill));
	}
	if (profile.sessionName) {
		args.push("--name", `limen: ${slots.label}`);
	}
	if (profile.noTitle) {
		args.push("--no-title");
	}
	// The role's text rides the job's context message, never Pi's system prompt, which the bridge drops (A-086, E-1).
	const route = engineRoute(slots.provider, slots.model);
	const bridge = route.bridged ? bridgePath() : undefined;
	const named = [...slots.extensions, ...(bridge ? [bridge] : [])];
	const seen = new Set<string>();
	for (const path of named) {
		const key = existsSync(path) ? realpathSync(path) : path;
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		args.push("--extension", path);
	}
	if (route.provider) {
		args.push("--provider", route.provider);
	}
	if (route.model) {
		args.push("--model", route.model);
	}
	if (slots.thinking) {
		args.push("--thinking", slots.thinking);
	}
	if (slots.continueValue !== undefined) {
		args.push("--continue", slots.continueValue);
	} else {
		args.push(`@${slots.taskFile}`);
	}
	const [node, cli] = engineCommand(profile);
	return [node, cli, ...args];
}

const BRIDGE_PROVIDER = "pi-claude";

// Pi reaches Claude Code through a bridge extension that serves `pi-claude/…` ids, and takes the provider as given.
export function engineRoute(
	provider: string | undefined,
	model: string | undefined,
): { readonly provider: string | undefined; readonly model: string | undefined; readonly bridged: boolean } {
	return { provider, model, bridged: provider === BRIDGE_PROVIDER || !!model?.startsWith(`${BRIDGE_PROVIDER}/`) };
}

/**
 * Whether a job on `route` runs the bridge isolated (`CLAUDE_BRIDGE_ISOLATED=1`): every bridged route does (D-005,
 * E-15), so the bridge forwards no `AGENTS*` file, reads no project `.pi/` settings and takes the Claude Code path only
 * from the job agent folder. The one value decides both that variable in the job's environment
 * (src/runtime/launcher.ts) and the project's `AGENTS.md` part of the job's context message (src/runtime/roles.ts), so
 * the file reaches the model once (A-042).
 */
export function runsBridgeIsolated(route: { readonly bridged: boolean }): boolean {
	return route.bridged;
}

// `--no-extensions` hides the bridge. Name it explicitly so the model resolves while other extensions stay off. Pi
// loads the bridge's package folder by its package.json; root installs that folder (src/platform/engine-install.ts).
function bridgePath(): string {
	return engineInstall().bridge;
}
