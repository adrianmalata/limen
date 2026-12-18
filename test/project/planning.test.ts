// src/project/planning.ts: a job's worktree inherits its project's root and workspace repository from the record of
// the job its environment names, and only for an id of a job's form.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { inheritedPlanning } from "../../src/project/planning.ts";
import { withEnvironment } from "../environment.ts";
import { writeRecord } from "../test-project.ts";

/** A project root in the OS temporary folder, removed after `t`, and a job worktree in it. */
async function project(t: TestContext): Promise<{ readonly root: string; readonly worktree: string }> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-planning-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	const worktree = join(root, "worktree");
	await mkdir(worktree);
	return { root, worktree };
}

/**
 * What `worktree` inherits in a job's environment of the project at `root`, for each id of `ids` in turn. The
 * environment is set once for the test, so its end restores every name, and only the job's id changes between calls.
 */
function inheritedAs(t: TestContext, root: string, worktree: string, ids: readonly string[]) {
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_CONTEXT_ROOT: root, LIMEN_JOB_ID: "" });
	return ids.map((id) => {
		process.env.LIMEN_JOB_ID = id;
		return inheritedPlanning(worktree);
	});
}

test("a job of each form of a job id, its token or the older 4 hex digits, inherits its record's root and repository", async (t) => {
	const { root, worktree } = await project(t);
	const ids = ["2026-12-16-f001-demo-1a2b3c4d", "2026-11-01-f001-demo-1a2b"];
	for (const id of ids) {
		await writeRecord(join(root, ".limen", "jobs", id), { worktree, repo: "app" });
	}
	assert.deepEqual(
		inheritedAs(t, root, worktree, ids),
		ids.map(() => ({ root, repo: "app" })),
	);
});

test("a job id with a path separator, .. alone, or a name of no job's form inherits nothing, though the folders two of them name hold a record of the worktree", async (t) => {
	const { root, worktree } = await project(t);
	await writeRecord(join(root, ".limen", "escape"), { worktree });
	await writeRecord(join(root, ".limen", "jobs", "escape"), { worktree });
	const ids = ["../escape", "..", "escape"];
	assert.deepEqual(
		inheritedAs(t, root, worktree, ids),
		ids.map(() => undefined),
	);
});
