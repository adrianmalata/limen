// The system requirements of Limen, declared in the platform adapter (T-12 (2), A-083), each with a probe whose
// failure names the tool or the feature. `limen init` and `limen workspace init` run the check first, and the
// coordinator's start tool (seat/coordinator.ts) runs the same function. A failure is an environment error (exit code
// 4, T-02).
// Pi and the bridge are declared with their versions in the module of the engine's install
// (src/platform/engine-install.ts, T-25 (1)), and this module checks them: another version than the declared
// one refuses with ENGINE_VERSION, naming both (T-32 (3)), here and in the engine's check before a job exists
// (`preflightEngine`, src/runtime/engine.ts). Pi is the CLI file of root's install, never a `pi` on PATH (R-127); the
// other tools are found on PATH, and Herdr's version is data.
// Every job runs in its own systemd user scope (A-029), so a host where no user scope starts is refused here, before
// a spawn would fail on it; the seat sweep's install verifies its units with systemd-analyze (R-032), and the sweep
// reads the check runs of the published main with gh (R-122), so a seat without gh is refused here rather than its
// check runs going unread until the alerts ring check:unread.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { herdrBinary } from "../integrations/herdr.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { hasCode } from "../system-error.ts";
import { BRIDGE, ENGINE_SETUP, engineInstall, installedVersion, PI } from "./engine-install.ts";
import { platform } from "./platform.ts";

/** The oldest Node major Limen runs on; `bin/limen` checks the same number before it can load this module. */
export const NODE_MAJOR = 24;
/** The terminal multiplexer of the seat; Limen uses it only inside a Herdr pane. */
export const HERDR = { version: "0.9.3" } as const;
/**
 * The call by which Limen reads a repository's worktrees (`listWorktrees` in src/project/git.ts). git 2.36 added
 * `-z`; git is declared by this feature, not by a version number, so a shim that provides it passes too.
 */
const GIT_FEATURE = ["worktree", "list", "--porcelain", "-z"] as const;
const GIT_PROBE_TIMEOUT_MS = 10_000;
const NEWER_GIT = "Install git 2.36 or newer.";

/** One declared tool and its probe, which returns the failure or undefined when the tool is there. */
export type Requirement = { readonly tool: string; readonly probe: () => LimenError | undefined };

/** A declared tool that is not on PATH or cannot start. */
function missingTool(message: string, cause?: unknown): LimenError {
	return new LimenError({ class: "environment", code: "MISSING_TOOL", message, next: null, cause });
}

/** A git that cannot start, from the error of its spawn: not on PATH (`ENOENT`), or another reason it names. */
export function gitStartFailure(error: Error): LimenError {
	if (hasCode(error, "ENOENT")) {
		return missingTool(`git is not on PATH; Limen keeps each job in a git worktree. ${NEWER_GIT}`, error);
	}
	return missingTool(`git cannot start: ${error.message}. ${NEWER_GIT}`, error);
}

/**
 * The failure of a Node older than `NODE_MAJOR`, from `version` as `process.versions.node` gives it. `bin/limen` prints
 * the same message and final line before it can load this module (a test compares them).
 */
export function nodeFailure(version: string): LimenError | undefined {
	const major = Number.parseInt(version, 10);
	if (Number.isFinite(major) && major >= NODE_MAJOR) {
		return;
	}
	const message = `limen requires Node.js ${NODE_MAJOR} or newer (this is ${version})`;
	return new LimenError({ class: "environment", code: "NODE_VERSION", message, next: null });
}

/** The probe of a tool that only has to be on PATH, found by the adapter's one lookup, as Herdr and Hunk are. */
function present(tool: string, use: string): Requirement["probe"] {
	return () => (platform.programOnPath(tool) === undefined ? missingTool(`${tool} is not on PATH; ${use}`) : undefined);
}

/** A package of the engine whose version Limen supports: Pi or the bridge (src/platform/engine-install.ts). */
export type Supported = typeof PI | typeof BRIDGE;

/** The code of a caller's own refusal of a package whose package.json is missing (T-01). */
export type MissingCode = "MISSING_TOOL" | "ENGINE_MISSING" | "BRIDGE_MISSING";

/**
 * Why the installed package of `supported` in the folder `folder` does not meet the requirement: its package.json names
 * another version than the supported one, ENGINE_VERSION (exit code 4), naming both versions and the seat step (T-32
 * (3)); its package.json or a folder above it is missing, `missingPackage` with the caller's own code `missing` (T-01);
 * or the file is no package.json with a version, BAD_DATA. Undefined for the supported version.
 */
export function versionFailure(supported: Supported, folder: string, missing: MissingCode): LimenError | undefined {
	const version = installedVersion(folder);
	const file = join(folder, "package.json");
	if (version === undefined) {
		return missingPackage(supported, file, missing);
	}
	if (version instanceof LimenError) {
		return version;
	}
	if (version === supported.version) {
		return undefined;
	}
	return environmentError(
		"ENGINE_VERSION",
		`${supported.package} in root's install is ${version} (${file}), and Limen supports ${supported.version} only. Root installs ${supported.version} with ${ENGINE_SETUP}.`,
	);
}

/**
 * The environment failure `code` (exit code 4) of the package of `supported` whose package.json `file` is missing,
 * the one for the requirements' check and the engine's check before a job exists, naming the file and the seat step.
 */
function missingPackage(supported: Supported, file: string, code: MissingCode): LimenError {
	return environmentError(
		code,
		`${file} is missing, so root's install holds no ${supported.package} ${supported.version}. Root installs it with ${ENGINE_SETUP}.`,
	);
}

/**
 * Pi counts only as its CLI file in root's install, which every job runs (src/platform/engine-install.ts), at the
 * version its package.json names; a `pi` on PATH is not the program a job runs, so it does not meet the requirement
 * (A-025, R-127).
 */
function piFailure(): LimenError | undefined {
	const { pi, piCli } = engineInstall();
	if (!existsSync(piCli)) {
		return missingTool(
			`Pi's CLI file ${piCli} is missing; every job runs on Pi ${PI.version} (${PI.package}) from root's install. Root installs it with ${ENGINE_SETUP}.`,
		);
	}
	return versionFailure(PI, pi, "MISSING_TOOL");
}

/** The bridge counts only as its package in root's install, at the version its package.json names. */
function bridgeFailure(): LimenError | undefined {
	return versionFailure(BRIDGE, engineInstall().bridge, "MISSING_TOOL");
}

/**
 * The git on PATH runs `git worktree list --porcelain -z` in a new empty bare repository of the temporary folder, named
 * with `--git-dir`, so `safe.bareRepository=explicit` does not refuse it as it refuses one found from `-C`.
 */
function gitFailure(): LimenError | undefined {
	const repository = mkdtempSync(join(tmpdir(), "limen-git-probe-"));
	try {
		for (const args of [
			["init", "-q", "--bare", "--template=", repository],
			[`--git-dir=${repository}`, ...GIT_FEATURE],
		]) {
			const result = spawnSync("git", args, { encoding: "utf8", timeout: GIT_PROBE_TIMEOUT_MS });
			if (result.error) {
				return gitStartFailure(result.error);
			}
			if (result.status !== 0) {
				const said = result.stderr.trim().split("\n", 1)[0] || `exit code ${result.status}`;
				const message = `git does not run "git ${GIT_FEATURE.join(" ")}", which Limen reads worktrees with: ${said}. ${NEWER_GIT}`;
				return new LimenError({ class: "environment", code: "MISSING_FEATURE", message, next: null });
			}
		}
		return;
	} finally {
		rmSync(repository, { recursive: true, force: true });
	}
}

/** Herdr counts only inside a Herdr pane, where Limen opens tabs with it; its binary is found as Limen finds it. */
function herdrFailure(): LimenError | undefined {
	if (process.env.HERDR_ENV !== "1" || herdrBinary()) {
		return;
	}
	return missingTool(
		`herdr is not on PATH, and this is a Herdr pane (HERDR_ENV=1); Limen opens job tabs with Herdr ${HERDR.version}. Install it, or run limen outside the pane.`,
	);
}

/** What a user scope is for and how a host gets one, for both failures of its probe. */
const USER_SCOPE =
	"every job runs in its own systemd user scope, which needs the account's systemd user instance; root keeps it running with lingering (loginctl enable-linger <account>).";

/** A new user scope runs `true`: a host without the account's user instance runs no job (no unscoped run, A-029). */
function userScopeFailure(): LimenError | undefined {
	const probe = platform.probeUserScope();
	if (probe.kind === "started") {
		return;
	}
	if (probe.kind === "missing") {
		return missingTool(`systemd-run is not on PATH; ${USER_SCOPE}`);
	}
	const message = `systemd-run --user --scope --quiet true failed: ${probe.detail}. Limen needs it: ${USER_SCOPE}`;
	return new LimenError({ class: "environment", code: "MISSING_FEATURE", message, next: null });
}

/** The declared tools, each with its probe, in the order the check runs them. */
export const REQUIREMENTS: readonly Requirement[] = [
	{ tool: "node", probe: () => nodeFailure(process.versions.node) },
	{ tool: "git", probe: gitFailure },
	{ tool: "tar", probe: present("tar", "limen land unpacks the tickets of a job's branch with tar. Install tar.") },
	{ tool: "ps", probe: present("ps", "Limen reads the name of a process's program with ps. Install ps (procps).") },
	{ tool: "systemd-run", probe: userScopeFailure },
	{
		tool: "systemd-analyze",
		probe: present(
			"systemd-analyze",
			"limen seat sweep --install verifies the sweep's units with it. Install systemd.",
		),
	},
	{
		tool: "gh",
		probe: present(
			"gh",
			"the seat sweep reads the check runs of the published main with it. Install the GitHub CLI (Ubuntu's gh) and log in with it on the agents' account (gh auth login).",
		),
	},
	{ tool: "pi", probe: piFailure },
	{ tool: "bridge", probe: bridgeFailure },
	{ tool: "herdr", probe: herdrFailure },
];

/** Runs every probe in order and throws the first failure, so the refusal names one tool and exits with code 4. */
export function checkRequirements(): void {
	for (const { probe } of REQUIREMENTS) {
		const failure = probe();
		if (failure) {
			throw failure;
		}
	}
}
