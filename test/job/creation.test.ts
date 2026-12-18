// src/job/creation.ts: the line a new job's record keeps on who ran its spawn, which names the coordinator only when
// the spawn runs in the project's registered coordinator (R-131).
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { spawnerLine } from "../../src/job/creation.ts";
import { withEnvironment } from "../environment.ts";
import { registerThisProcess } from "../test-project.ts";

/**
 * A project in the OS temporary folder, removed after `t`, for a spawner outside every job, in a login session of the
 * account, whose environment holds `marker` as the old marker of a coordinator and no Pi session or Herdr pane.
 */
async function project(t: TestContext, marker: string): Promise<string> {
	withEnvironment(t, {
		LIMEN_JOB_ID: "",
		LIMEN_COORDINATOR: marker,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		LIMEN_CGROUP: `/user.slice/user-${process.getuid?.() ?? 0}.slice/session-tests.scope`,
	});
	const root = await mkdtemp(join(tmpdir(), "limen-spawner-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

test("the spawner line starts with coordinator for a spawn that the project's registered coordinator runs", async (t) => {
	const root = await project(t, "");
	await registerThisProcess(root);
	assert.match(await spawnerLine(root), /^coordinator, user /);
});

// A-061: the marker any process of the account can export no longer names a coordinator.
test("the spawner line names no coordinator for a spawn of a project with no registration, whatever LIMEN_COORDINATOR holds", async (t) => {
	const root = await project(t, "1");
	assert.match(await spawnerLine(root), /^user /);
});
