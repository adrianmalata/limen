// `limen workspace init`: what it sets up in a folder outside Git, and what it refuses before it writes anything.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { copyLayout } from "../../src/project/published-copy.ts";
import { generateBoard } from "../../src/spec/board.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import { limen, pathWithout, republish, switchModules, testProject } from "../test-project.ts";

/** The package's templates, which a setup copies into a new workspace. */
const TEMPLATES = fileURLToPath(new URL("../../templates/", import.meta.url));
/** The lane folders of a workspace's tickets, each kept by an empty file from the templates. */
const LANES = ["planned", "active", "done", "dropped"].map((lane) => `spec/features/${lane}/.gitkeep`);
/** Each file a workspace's setup copies, by its path in the workspace, with its path in the templates. */
const COPIES: Readonly<Record<string, string>> = {
	".agents/limen/styleguide.md": "styleguide.md",
	"spec/vision.md": "spec/vision.md",
	"spec/workspace.md": "spec/workspace.md",
	"spec/features/_template/ticket.md": "spec/features/_template/ticket.md",
	...Object.fromEntries(LANES.map((path) => [path, path])),
};

/** The text of each file of `COPIES`, by its path in the workspace, read from `folder` at its path `pathOf` gives. */
function copiedTexts(folder: string, pathOf: (inWorkspace: string, inTemplates: string) => string) {
	return Object.fromEntries(
		Object.entries(COPIES).map(([path, template]) => [
			path,
			readFileSync(join(folder, pathOf(path, template)), "utf8"),
		]),
	);
}

// D-076: workspace init's success test. A folder outside Git whose published copy switches the module on gets each
// project file of the templates, the board its empty ticket folders generate, its jobs folder and its line in the
// seat's registry of projects, and the output names each file in the order the setup writes it.
test("limen workspace init: a folder outside Git gets the templates' files, its board, its jobs folder and its line in the seat's registry", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	await mkdir(workspace);
	await switchModules(workspace, ["workspace"]);
	// A workspace has no published main, so only the fixture gives it a copy, for its module step to pass (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const run = limen(p, ["workspace", "init"], { cwd: workspace });
	const created = [
		".agents/limen/styleguide.md",
		"spec/vision.md",
		"spec/build.md",
		"spec/workspace.md",
		"spec/features/_template/ticket.md",
		...LANES,
	];
	assert.deepEqual(
		{
			status: run.status,
			stdout: run.stdout.split("\n"),
			copies: copiedTexts(workspace, (path) => path),
			board: readFileSync(join(workspace, "spec/build.md"), "utf8"),
			jobs: existsSync(join(workspace, ".limen/jobs")),
			projects: readFileSync(join(p.parent, ".limen/projects"), "utf8"),
		},
		{
			status: 0,
			stdout: [
				...created.map((path) => `created ${path}`),
				"ready .limen/jobs",
				'{"class":"ok","code":null,"next":null}',
				"",
			],
			copies: copiedTexts(TEMPLATES, (_path, template) => template),
			board: await generateBoard(workspace),
			jobs: true,
			projects: `${p.root}\n${workspace}\n`,
		},
		run.stderr,
	);
});

test("MISSING_TOOL: limen workspace init refuses with exit code 4 and names tar when tar is not on PATH, before it writes", async (t) => {
	const p = await testProject();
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
	const p = await testProject();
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

// T-38, T-02: the refusal was a plain error (UNTYPED) before R-232. The test project is a Git repository whose
// published copy switches the module on, so the shared step passes and the command's own check refuses.
test("WORKSPACE_IN_GIT: limen workspace init inside a Git repository exits 1, names limen init in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["workspace"] });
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
