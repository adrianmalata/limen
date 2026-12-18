// src/job/migration.ts: the operation of `limen migrate` reads the job folders it moves again under the jobs lock.
import assert from "node:assert/strict";
import { test } from "node:test";
import { validated } from "../../src/operation.ts";
import { withEnvironment } from "../environment.ts";
import { snapshot } from "../snapshot.ts";
import { jobDir, testProject, writeRecord } from "../test-project.ts";

// T-38 (2): validate holds the project's job folders and that none of their jobs runs, and apply reads both again under
// the lock a spawn makes its job's folder under, so a folder that came in between ends the run before it writes.
test("STATE_CHANGED: a migrate whose job folders another process changed between validate and apply exits 3, names the same migrate and leaves the snapshot identical", async (t) => {
	// Imported here, so that a tree without the operation fails this test by what it checks.
	const { migrationOperation } = await import("../../src/job/migration.ts");
	const p = await testProject();
	t.after(() => p.cleanup());
	// The liveness of the jobs and the published copy are read in this process, as the project's processes read them.
	withEnvironment(t, p.env);
	const checked = await validated(migrationOperation(p.root, false, "limen migrate"));
	await writeRecord(jobDir(p, "2026-12-16-late-1a2b3c4d"), { state: "done", label: "late" });
	const changed = snapshot(p.root);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: "limen migrate" });
	assert.deepEqual(snapshot(p.root), changed);
});
