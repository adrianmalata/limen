// `limen workspace init` checks the system requirements before it sets up a folder outside Git, refuses a folder inside
// one, and its module step reads the switch of the folder's published copy, which a workspace without Git never has.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { copyLayout } from "../../src/project/published-copy.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { limen, pathWithout, plant, republish, switchModules } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

test("MISSING_TOOL: limen workspace init refuses with exit code 4 and names tar when tar is not on PATH, before it writes", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	await mkdir(workspace);
	await switchModules(workspace, ["workspace"]);
	// A workspace has no published main, so only the fixture gives it a copy, for its module step to pass (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const run = limen(p, ["workspace", "init"], { cwd: workspace, env: { PATH: await pathWithout(p, "tar") } });
	const named = /^tar is not on PATH/m.test(outputText(run));
	assert.deepEqual(
		[run.status, readOutcome(run).code, named, existsSync(join(workspace, ".limen"))],
		[4, "MISSING_TOOL", true, false],
	);
});

// D-181 (3), R-137 Change 5: the module step reads the switch from the published copy alone, and a folder outside Git
// has no published main, so its own limits file switches nothing on and the init ends before it writes.
test("NO_PUBLISHED_COPY: limen workspace init in a folder whose own limits file switches the module on exits 4, names the missing copy and that a workspace has none, and writes nothing", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	await mkdir(workspace);
	await switchModules(workspace, ["workspace"]);
	const run = limen(p, ["workspace", "init"], { cwd: workspace });
	const { link } = copyLayout(workspace, p.env.LIMEN_COPY_ROOT);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${link} is missing`),
			outputText(run).includes(`${workspace} is a workspace without Git, which has no published main`),
			existsSync(join(workspace, ".limen")) || existsSync(join(workspace, "spec")),
		],
		[4, { class: "environment", code: "NO_PUBLISHED_COPY", next: null }, true, true, false],
		run.stderr,
	);
});

// T-38, T-02: the refusal was a plain error (UNTYPED) before R-232. The plant's project is a Git repository whose
// published copy switches the module on, so the shared step passes and the command's own check refuses.
test("WORKSPACE_IN_GIT: limen workspace init inside a Git repository exits 1, names limen init in next, and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["workspace"] });
	t.after(() => p.cleanup());
	const before = snapshot(p.root, ["../.limen"]);
	const run = limen(p, ["workspace", "init"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${p.root} is in a Git repository`),
			snapshot(p.root, ["../.limen"]),
		],
		[1, { class: "refused", code: "WORKSPACE_IN_GIT", next: "limen init" }, true, before],
		run.stderr,
	);
});
