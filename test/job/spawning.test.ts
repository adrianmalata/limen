// src/job/spawning.ts: the versions a spawn records, the engine's read as a job runs it (R-127).
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { capturedVersions } from "../../src/job/spawning.ts";
import { ENGINES } from "../../src/runtime/engine.ts";
import { withEnvironment } from "../environment.ts";
import { engineInstallRoot } from "../plant.ts";

// R-127 Decision 2: the version probe runs the program a job runs, so a record never names a pi of PATH.
test("the engine's version comes from Pi's CLI file in root's install, run by this process's Node, with no pi and no node on PATH", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0", PATH: join(made, "none") });
	assert.equal(await capturedVersions(ENGINES.pi), "pi 0.0.0-test\n");
});
