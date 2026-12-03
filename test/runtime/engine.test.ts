// src/runtime/engine.ts: the program and the words a job's engine argv gives Pi, its tool list and skills from the role
// table (A-081, E-5, E-6), and the engine's checks before a job exists, against root's install (R-127).
import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { LimenError } from "../../src/outcome.ts";
import { ENGINE_SETUP, type EngineInstall, engineInstallAt } from "../../src/platform/engine-install.ts";
import { argvFor, ENGINES, engineRoute, preflightEngine, runsBridgeIsolated } from "../../src/runtime/engine.ts";
import { JOB_ROLES } from "../../src/runtime/roles.ts";
import { withEnvironment } from "../environment.ts";
import { engineInstallRoot, folderWithPi } from "../plant.ts";

const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));
const SLOTS = { jobDir: "/j", label: "l", extensions: [], taskFile: "/j/task.md" };
/** The route words of a job on the Claude bridge. */
const BRIDGED = { provider: "pi-claude", model: "claude-opus-5-5" };

/** A folder in the OS temporary folder, removed after the test. */
async function folder(t: TestContext): Promise<string> {
	const made = await realpath(await mkdtemp(join(tmpdir(), "limen-engine-")));
	t.after(() => rm(made, { recursive: true, force: true }));
	return made;
}

/** A home folder below `parent` that holds a bridge where `pi install` put it, in the account's own Pi folder. */
async function homeWithBridge(parent: string): Promise<string> {
	const home = join(parent, "home");
	await mkdir(join(home, ".pi", "agent", "npm", "node_modules", "pi-claude-bridge"), { recursive: true });
	return home;
}

/** What `run` throws, which must be a Limen error. */
function refusalOf(run: () => void): LimenError {
	let caught: unknown;
	assert.throws(run, (error) => {
		caught = error;
		return true;
	});
	assert.ok(caught instanceof LimenError, String(caught));
	return caught;
}

// R-127 Decision 2: Pi's CLI file starts with `#!/usr/bin/env node`, so `pi` by name would run on the first node of the
// job's PATH; the Node that runs Limen runs it instead, from root's install.
test("the argv starts with this process's Node and Pi's CLI file in root's install", (t) => {
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine" });
	const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: ["read"], skills: [] });
	assert.deepEqual(argv.slice(0, 2), [process.execPath, engineInstallAt("/fixture/engine").piCli]);
});

// A-025: a bridge in the account's home is code the agents' account can replace.
test("a pi-claude route names the bridge's folder in root's install as its one extension, whatever the account's home holds", async (t) => {
	const home = await homeWithBridge(await folder(t));
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine", HOME: home });
	const argv = argvFor(ENGINES.pi, { ...SLOTS, ...BRIDGED, tools: ["read"], skills: [] });
	assert.deepEqual(values(argv, "--extension"), [engineInstallAt("/fixture/engine").bridge]);
});

test("ENGINE_MISSING: the engine's check refuses when Pi's CLI file is missing from root's install, though a pi is on PATH, and names the file and the seat step's command", async (t) => {
	const made = await folder(t);
	const root = await engineInstallRoot(made, "engine", ["cli"]);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, PATH: `${await folderWithPi(made, "bin")}:${process.env.PATH ?? ""}` });
	const refusal = refusalOf(() => preflightEngine(ENGINES.pi));
	const cli = engineInstallAt(root).piCli;
	assert.deepEqual(
		[refusal.class, refusal.code, refusal.message.includes(cli), refusal.message.includes(ENGINE_SETUP)],
		["environment", "ENGINE_MISSING", true, true],
		refusal.message,
	);
});

test("BRIDGE_MISSING: the engine's check refuses a pi-claude route when the bridge's folder is missing from root's install, though the account's home holds one, and names the folder and the seat step's command", async (t) => {
	const made = await folder(t);
	const root = await engineInstallRoot(made, "engine", ["bridge"]);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, HOME: await homeWithBridge(made) });
	const refusal = refusalOf(() => preflightEngine(ENGINES.pi, BRIDGED.model, BRIDGED.provider));
	const bridge = engineInstallAt(root).bridge;
	assert.deepEqual(
		[refusal.class, refusal.code, refusal.message.includes(bridge), refusal.message.includes(ENGINE_SETUP)],
		["environment", "BRIDGE_MISSING", true, true],
		refusal.message,
	);
});

/**
 * An install root `name` below `made`, as root's install lays it out, with `open`, a part of it, made writable by its
 * group, the folder where the root-owned check stops at `made` and the test's uid counted as root's; its path.
 */
async function installWithOpen(
	t: TestContext,
	made: string,
	name: string,
	open: (install: EngineInstall) => string,
): Promise<string> {
	const root = await engineInstallRoot(made, name);
	await chmod(open(engineInstallAt(root)), 0o775);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_ROOT_UID: String(process.getuid?.() ?? 0), LIMEN_ROOT_TOP: made });
	return root;
}

/** The class and code of `refusal`, and whether its message names `part` as group-writable and the seat step. */
const unsafe = (refusal: LimenError, part: string) => [
	refusal.class,
	refusal.code,
	refusal.message.includes(`${part} is writable by its group or by others (mode 775)`),
	refusal.message.includes(ENGINE_SETUP),
];

// A-025: a folder of Pi's that another account can write lets it change the code that every job runs; spawn's check
// covers the install root and the entry points, the seat tool the rest (D-178 (3)).
test("ENGINE_UNSAFE: the engine's check refuses when a folder of Pi's CLI file is writable by its group, naming it and the seat step's command", async (t) => {
	const made = await folder(t);
	const root = await installWithOpen(t, made, "pi-open", (install) => join(install.pi, "dist"));
	const refusal = refusalOf(() => preflightEngine(ENGINES.pi));
	const dist = join(engineInstallAt(root).pi, "dist");
	assert.deepEqual(unsafe(refusal, dist), ["environment", "ENGINE_UNSAFE", true, true]);
});

test("ENGINE_UNSAFE: the engine's check refuses a pi-claude route when the bridge's folder is writable by its group, naming it and the seat step's command", async (t) => {
	const made = await folder(t);
	const root = await installWithOpen(t, made, "bridge-open", (install) => install.bridge);
	const refusal = refusalOf(() => preflightEngine(ENGINES.pi, BRIDGED.model, BRIDGED.provider));
	assert.deepEqual(unsafe(refusal, engineInstallAt(root).bridge), ["environment", "ENGINE_UNSAFE", true, true]);
});

// A route that is not bridged loads no bridge, so its folder is not what the job runs.
test("the engine's check passes a route that is not bridged when only the bridge's folder is writable by its group", async (t) => {
	const made = await folder(t);
	await installWithOpen(t, made, "bridge-open", (install) => install.bridge);
	assert.doesNotThrow(() => preflightEngine(ENGINES.pi));
});

/** The value of each `flag` in `argv`, in order. */
function values(argv: readonly string[], flag: string): string[] {
	return argv.flatMap((arg, index) => (arg === flag ? [argv[index + 1] ?? ""] : []));
}

// A-081: Pi's `--tools` replaces its defaults, and `--no-skills` loads only the `--skill` paths, so each role's argv
// names its own list and no skill Pi would find.
test("the argv of each role names its tool list once in --tools and holds --no-skills", () => {
	const argvs = JOB_ROLES.map((role) => {
		const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: role.tools, skills: role.skills });
		return { role: role.name, tools: values(argv, "--tools"), noSkills: argv.includes("--no-skills") };
	});
	assert.deepEqual(
		argvs,
		JOB_ROLES.map((role) => ({ role: role.name, tools: [role.tools.join(",")], noSkills: true })),
	);
});

// E-6, A-025: a role's skill is a package path, so the argv names it absolute, below the package root.
test("a skill entry gives --skill with its absolute path below the package root", () => {
	const skill = "test/fixtures/skills/fixture/SKILL.md";
	const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: ["read", "finish"], skills: [skill] });
	assert.deepEqual(values(argv, "--skill"), [resolve(PACKAGE, skill)]);
});

// E-5: with zero Pi tools the bridge gives Claude Code its own Bash, Read and Write back.
test("E-5: an empty tool list throws before any argv is built", () => {
	assert.throws(() => argvFor(ENGINES.pi, { ...SLOTS, tools: [], skills: [] }), /no tool/);
});

/** Every word of Pi 1.5.1 that sets project trust (`cli/args.js`), and `--auto-approve`, which Pi does not have. */
const TRUST_WORDS = ["--approve", "-a", "--no-approve", "-na", "--auto-approve"];

// E-3, D-205: --approve trusts the worktree's .pi/ files, which can install packages and name the Claude Code
// executable; with neither --approve nor --no-approve, Pi reads its trust store under a lock in the agent folder, which
// is root's alone, so the job fails before its first turn.
test("E-3: every role's argv on both routes holds --no-approve once and no other trust word", (t) => {
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine" });
	const routes = [BRIDGED, { provider: "openai-codex", model: "gpt-6-astra" }];
	const words = JOB_ROLES.flatMap((role) =>
		routes.map((route) => {
			const argv = argvFor(ENGINES.pi, { ...SLOTS, ...route, tools: role.tools, skills: role.skills });
			return { role: role.name, route: route.provider, words: argv.filter((arg) => TRUST_WORDS.includes(arg)) };
		}),
	);
	assert.deepEqual(
		words,
		JOB_ROLES.flatMap((role) =>
			routes.map((route) => ({ role: role.name, route: route.provider, words: ["--no-approve"] })),
		),
	);
});

// E-4: --no-extensions does not stop the installs of a settings file's packages, --offline does.
test("E-4: a job's argv holds --offline", () => {
	const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: ["read", "finish"], skills: [] });
	assert.ok(argv.includes("--offline"), argv.join(" "));
});

// E-15: an isolated bridge forwards no AGENTS* file and takes the Claude Code path only from Pi's agent directory.
test("D-005: a route runs the bridge isolated exactly when it is bridged, by its provider or by its model id", () => {
	const routes = [
		engineRoute("pi-claude", "claude-opus-5-5"),
		engineRoute(undefined, "pi-claude/claude-opus-5-5"),
		engineRoute("openai-codex", "gpt-6-astra"),
		engineRoute("p", "m"),
	];
	assert.deepEqual(
		routes.map((route) => runsBridgeIsolated(route)),
		[true, true, false, false],
	);
});
