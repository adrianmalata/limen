// src/job/spawning.ts: the versions a spawn records, those of the engine read from root's install (D-178 (4)).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { capturedVersions } from "../../src/job/spawning.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { withEnvironment } from "../environment.ts";
import { CLAUDE_CODE_VERSION, engineInstallRoot } from "../plant.ts";

// D-178 (4): the versions come from the package.json files of root's install, so no process starts for them,
// and the fake engine, which prints 0.0.0-test when run with --version, is not run.
test("the versions of Pi, the bridge and Claude Code come from their package.json files in root's install, with no process started and no pi or node on PATH", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0", PATH: join(made, "none") });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} ${CLAUDE_CODE_VERSION}\n`,
	);
});

// T-01, R-049 review round 2, note 3 (D-092): the versions are a side channel, so a read that fails says why in the
// record and never rejects the promise, which a spawn starts before it awaits it.
test("a package of root's install whose package.json cannot be read is recorded as unreadable with the error's code, and the versions still resolve", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	const manifest = join(engineInstallAt(root).claudeCode, "package.json");
	await rm(manifest);
	await mkdir(manifest);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} unreadable (EISDIR)\n`,
	);
});

test("a package of root's install whose package.json is missing is recorded as unavailable", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine", ["bridge"]);
	await rm(join(engineInstallAt(root).claudeCode, "package.json"));
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} unavailable\n${CLAUDE_CODE.package} unavailable\n`,
	);
});
