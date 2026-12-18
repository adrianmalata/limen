// src/project/setup.ts: the operations of `limen init` and `limen workspace init` read their facts again under the lock.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { runOperation, validated } from "../../src/operation.ts";
import type { CommandText } from "../../src/outcome.ts";
import { withEnvironment } from "../environment.ts";
import { snapshot } from "../snapshot.ts";
import { testProject } from "../test-project.ts";

const QUIET: CommandText = { line: () => undefined, diagnostic: () => undefined };
/** Where git reads the hook on `main` in a repository with no `core.hooksPath`. */
const GUARD = ".git/hooks/reference-transaction";

// T-38 (2): before R-232 init wrote the project's files and only then read the hook's place again, so a hook of the
// project's own that came in between refused after those writes.
test("STATE_CHANGED: an init whose hook on main a hook of the project's own replaced between validate and apply exits 3, names the same init and leaves the snapshot identical", async (t) => {
	// Imported here, so that a tree without the operation fails this test by what it checks.
	const { initOperation } = await import("../../src/project/setup.ts");
	const p = await testProject();
	t.after(() => p.cleanup());
	// The requirements check runs in this process, so it reads the project's tools as the project's processes do.
	withEnvironment(t, p.env);
	const checked = await validated(initOperation(p.root, QUIET, "limen init"));
	mkdirSync(join(p.root, ".git/hooks"), { recursive: true });
	writeFileSync(join(p.root, GUARD), "#!/bin/sh\n# the project's own hook\nexit 0\n", { mode: 0o755 });
	const changed = snapshot(p.root, [".git/hooks", "../.limen"]);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: "limen init" });
	assert.deepEqual(snapshot(p.root, [".git/hooks", "../.limen"]), changed);
});

// T-38 (2): a file another process made at a project file's path after validate would be kept with a created line, or
// fail the exclusive write after the files before it.
test("STATE_CHANGED: a workspace init whose project file another process wrote between validate and apply exits 3, names the same init and leaves the snapshot identical", async (t) => {
	// Imported here, so that a tree without the operation fails this test by what it checks.
	const { workspaceInitOperation } = await import("../../src/project/setup.ts");
	const p = await testProject();
	t.after(() => p.cleanup());
	withEnvironment(t, p.env);
	const workspace = join(p.parent, "workspace");
	await mkdir(workspace);
	await runOperation(workspaceInitOperation(workspace, QUIET, null));
	await rm(join(workspace, "spec/vision.md"));
	const checked = await validated(workspaceInitOperation(workspace, QUIET, "limen workspace init"));
	writeFileSync(join(workspace, "spec/vision.md"), "# The workspace's own vision\n");
	// The workspace has no Git, so the snapshot of the test project digests it beside it.
	const also = ["../workspace", "../.limen"];
	const changed = snapshot(p.root, also);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: "limen workspace init" });
	assert.deepEqual(snapshot(p.root, also), changed);
});
