// The system requirements that the platform adapter declares (src/platform/requirements.ts).
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { finalLine, LimenError } from "../../src/outcome.ts";
import { BRIDGE, ENGINE_SETUP, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import * as requirements from "../../src/platform/requirements.ts";
import { NODE_MAJOR, nodeFailure, REQUIREMENTS } from "../../src/platform/requirements.ts";
import { withEnvironment } from "../environment.ts";
import {
	engineInstallRoot,
	failingSystemdRun,
	fakeSystemd,
	folderWithPi,
	installedAs,
	oldGit,
} from "../test-project.ts";

// bin/limen checks Node before it can load src/, so it holds its own copy of the number; package.json holds a third.
test("bin/limen and package.json require the Node major that the adapter declares", async () => {
	const bin = await readFile(new URL("../../bin/limen", import.meta.url), "utf8");
	const manifest = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
	assert.deepEqual(
		[Number(/major < (\d+)/.exec(bin)?.[1]), Number(/requires Node\.js (\d+)/.exec(bin)?.[1]), manifest.engines.node],
		[NODE_MAJOR, NODE_MAJOR, `>=${NODE_MAJOR}`],
	);
});

test("NODE_VERSION: the Node probe refuses the major below the declared one with an environment error and passes the declared one", () => {
	const old = nodeFailure(`${NODE_MAJOR - 1}.9.0`);
	assert.deepEqual(
		[old instanceof LimenError && [old.class, old.code], nodeFailure(`${NODE_MAJOR}.0.0`)],
		[["environment", "NODE_VERSION"], undefined],
	);
});

// bin/limen checks Node before it can load src/, so it writes the Node failure itself, with the adapter's words.
test("NODE_VERSION: bin/limen prints the message and the final line of the adapter's Node failure", async () => {
	const bin = await readFile(new URL("../../bin/limen", import.meta.url), "utf8");
	const failure = nodeFailure("unknown");
	assert.ok(failure);
	const version = ["$", "{process.versions.node}"].join("");
	const message = `\`${failure.message.replace("unknown", version)}\``;
	const line = `'${finalLine({ class: failure.class, code: failure.code, next: failure.next })}'`;
	assert.deepEqual([bin.includes(message), bin.includes(line)], [true, true], `${message}\n${line}`);
});

/** The probe of the systemd user scope, which runs systemd-run as the PATH of this process finds it. */
function userScopeProbe(): () => LimenError | undefined {
	const probe = REQUIREMENTS.find(({ tool }) => tool === "systemd-run")?.probe;
	assert.ok(probe, "the requirements declare systemd-run");
	return probe;
}

/** A folder in the OS temporary folder, removed after the test. */
async function folder(t: TestContext): Promise<string> {
	const made = await mkdtemp(join(tmpdir(), "limen-requirements-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	return made;
}

// A-029: every job runs in its own systemd user scope, so a host where none starts cannot run a job.
test("MISSING_FEATURE: the user-scope probe passes when a user scope starts, and refuses with an environment error that names lingering when it fails", async (t) => {
	const made = await folder(t);
	const systemd = await fakeSystemd(made);
	withEnvironment(t, systemd);
	const started = userScopeProbe()();
	process.env.PATH = `${await failingSystemdRun(made)}:${systemd.PATH}`;
	const failed = userScopeProbe()();
	assert.deepEqual(
		[started, failed instanceof LimenError && [failed.class, failed.code], failed?.message.includes("lingering")],
		[undefined, ["environment", "MISSING_FEATURE"], true],
	);
	assert.match(failed?.message ?? "", /Failed to connect to bus: No medium found/);
});

test("MISSING_TOOL: the user-scope probe refuses with an environment error when systemd-run is not on PATH", async (t) => {
	withEnvironment(t, { PATH: await folder(t) });
	const missing = userScopeProbe()();
	assert.deepEqual(
		[
			missing instanceof LimenError && [missing.class, missing.code],
			missing?.message.startsWith("systemd-run is not on PATH"),
		],
		[["environment", "MISSING_TOOL"], true],
	);
});

// T-12 (2), R-032 review round 1, note 10: `limen seat sweep --install` runs systemd-analyze, so it is declared.
test("MISSING_TOOL: the requirements declare systemd-analyze, and its probe refuses with an environment error when it is not on PATH", async (t) => {
	const probe = REQUIREMENTS.find(({ tool }) => tool === "systemd-analyze")?.probe;
	assert.ok(probe, "the requirements declare systemd-analyze");
	withEnvironment(t, { PATH: await folder(t) });
	const missing = probe();
	assert.deepEqual(
		[
			missing instanceof LimenError && [missing.class, missing.code],
			missing?.message.startsWith("systemd-analyze is not on PATH"),
		],
		[["environment", "MISSING_TOOL"], true],
	);
});

// T-12 (2), R-122 review round 1, note 1: the seat sweep reads the check runs of the published main with gh, so a seat
// without it is refused at init and at coordinator start instead of ringing only check:unread after 15 failed reads.
test("MISSING_TOOL: the requirements declare gh, and its probe passes with gh on PATH and refuses without it, naming the check runs and the GitHub CLI", async (t) => {
	const probe = probeOf("gh");
	const [empty, withGh] = [await folder(t), await folder(t)];
	await writeFile(join(withGh, "gh"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
	withEnvironment(t, { PATH: withGh });
	const passed = probe();
	process.env.PATH = empty;
	const missing = probe();
	assert.deepEqual(
		[
			passed,
			missing instanceof LimenError && [missing.class, missing.code],
			missing?.message.startsWith("gh is not on PATH"),
			missing?.message.includes("check runs of the published main"),
			missing?.message.includes("GitHub CLI"),
		],
		[undefined, ["environment", "MISSING_TOOL"], true, true, true],
		missing?.message ?? "the probe found no failure",
	);
});

// R-228 review round 1, note 4 (T-12): limen github doctor runs getfacl, stat and test -r, which no list declared; the
// GitHub module is off by default, so they are the doctor's own list, which limen init and the coordinator's start do not
// check.
test("the GitHub doctor's tools getfacl, stat and test are declared in a list of their own, apart from the requirements every project checks", () => {
	const doctor = requirements.GITHUB_DOCTOR_TOOLS?.map(({ tool }) => tool);
	assert.deepEqual(
		[doctor, REQUIREMENTS.filter(({ tool }) => doctor?.includes(tool) === true)],
		[["getfacl", "stat", "test"], []],
	);
});

test("MISSING_TOOL: the check of the GitHub doctor's tools refuses with an environment error naming getfacl when only stat and test are on PATH", async (t) => {
	const bin = await folder(t);
	for (const tool of ["stat", "test"]) {
		await writeFile(join(bin, tool), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
	}
	withEnvironment(t, { PATH: bin });
	assert.throws(
		() => requirements.checkRequirements(requirements.GITHUB_DOCTOR_TOOLS),
		(error: unknown) => {
			assert.ok(error instanceof LimenError, String(error));
			assert.deepEqual(
				[error.class, error.code, error.message.startsWith("getfacl is not on PATH")],
				["environment", "MISSING_TOOL", true],
				error.message,
			);
			return true;
		},
	);
});

// R-127: a job runs Pi's CLI file from root's install, never a pi on PATH, so that file is the requirement.
test("MISSING_TOOL: the pi probe passes with Pi's CLI file in root's install, and without it refuses naming the file and the seat step's command, though a pi is on PATH", async (t) => {
	const probe = REQUIREMENTS.find(({ tool }) => tool === "pi")?.probe;
	assert.ok(probe, "the requirements declare pi");
	const made = await folder(t);
	const [installed, bare] = [
		await engineInstallRoot(made, "installed"),
		await engineInstallRoot(made, "bare", ["cli"]),
	];
	withEnvironment(t, { LIMEN_ENGINE_DIR: installed, PATH: await folderWithPi(made, "bin") });
	const passed = probe();
	process.env.LIMEN_ENGINE_DIR = bare;
	const missing = probe();
	const cli = engineInstallAt(bare).piCli;
	assert.deepEqual(
		[
			passed,
			missing instanceof LimenError && [missing.class, missing.code],
			missing?.message.includes(cli),
			missing?.message.includes(ENGINE_SETUP),
		],
		[undefined, ["environment", "MISSING_TOOL"], true, true],
		missing?.message ?? "the probe found no failure",
	);
});

/** The probe of the declared tool `tool`. */
function probeOf(tool: string): () => LimenError | undefined {
	const probe = REQUIREMENTS.find((requirement) => requirement.tool === tool)?.probe;
	assert.ok(probe, `the requirements declare ${tool}`);
	return probe;
}

// R-187 Decision (1): land builds its merge with git merge-tree --write-tree, which git 2.38 added, and the probe reads
// the feature, not a version number.
test("MISSING_FEATURE: the git probe refuses a git that lacks git merge-tree --write-tree with an environment error that names it and git 2.38", async (t) => {
	const made = await folder(t);
	const path = process.env.PATH ?? "";
	await oldGit(join(made, "old-git"), "--write-tree", path);
	withEnvironment(t, { PATH: `${join(made, "old-git")}:${path}` });
	const failed = probeOf("git")();
	assert.deepEqual(
		[
			failed instanceof LimenError && [failed.class, failed.code],
			failed?.message.includes('git does not run "git merge-tree --write-tree"'),
			failed?.message.includes("git 2.38"),
		],
		[["environment", "MISSING_FEATURE"], true, true],
		failed?.message ?? "the probe found no failure",
	);
});

// T-32 (3): limen init and the coordinator's start refuse another version of Pi or the bridge with exit 4, naming both.
test("ENGINE_VERSION: the pi and bridge probes refuse another version of Pi or the bridge in root's install, naming both versions and the seat step's command", async (t) => {
	const made = await folder(t);
	const [oldPi, oldBridge] = [await engineInstallRoot(made, "old-pi"), await engineInstallRoot(made, "old-bridge")];
	await installedAs(engineInstallAt(oldPi).pi, "1.4.0");
	await installedAs(engineInstallAt(oldBridge).bridge, "5.0.2");
	withEnvironment(t, { LIMEN_ENGINE_DIR: oldPi });
	const [pi, bridgeOfOldPi] = [probeOf("pi")(), probeOf("bridge")()];
	process.env.LIMEN_ENGINE_DIR = oldBridge;
	const [piOfOldBridge, bridge] = [probeOf("pi")(), probeOf("bridge")()];
	const named = (failure: LimenError | undefined, found: string, supported: string) =>
		[failure?.class, failure?.code, failure?.message.includes(found), failure?.message.includes(supported)].concat(
			failure?.message.includes(ENGINE_SETUP),
		);
	assert.deepEqual(
		[named(pi, "1.4.0", PI.version), bridgeOfOldPi, piOfOldBridge, named(bridge, "5.0.2", BRIDGE.version)],
		[
			["environment", "ENGINE_VERSION", true, true, true],
			undefined,
			undefined,
			["environment", "ENGINE_VERSION", true, true, true],
		],
		`${pi?.message}\n${bridge?.message}`,
	);
});

// T-01: a part of root's install that is missing gets its own refusal, which names the seat step.
test("MISSING_TOOL: the pi and bridge probes refuse a package of root's install whose package.json is missing, naming the file and the seat step's command", async (t) => {
	const made = await folder(t);
	const root = await engineInstallRoot(made, "engine");
	const install = engineInstallAt(root);
	await rm(join(install.pi, "package.json"));
	await rm(join(install.bridge, "package.json"));
	withEnvironment(t, { LIMEN_ENGINE_DIR: root });
	const named = (failure: LimenError | undefined, file: string) => [
		failure?.code,
		failure?.message.includes(file),
		failure?.message.includes(ENGINE_SETUP),
	];
	assert.deepEqual(
		[
			named(probeOf("pi")(), join(install.pi, "package.json")),
			named(probeOf("bridge")(), join(install.bridge, "package.json")),
		],
		[
			["MISSING_TOOL", true, true],
			["MISSING_TOOL", true, true],
		],
	);
});
