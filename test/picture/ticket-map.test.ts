// src/picture/ticket-map.ts: the map's sources that name a ticket's folder, each rewritten to the folder HEAD holds
// after a move, and each that HEAD holds elsewhere or nowhere named for the land check (R-167, A-045, A-072).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { rewriteSources, sourceProblems } from "../../src/picture/ticket-map.ts";
import { git, repository } from "../test-project.ts";

/**
 * A repository whose HEAD holds the ticket F001 in `active/` with a notes file, and F002 in `done/2026-12/`; its map
 * folder is not made, so each test writes the map files it reads.
 */
async function project(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-ticket-map-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await repository(root);
	const files: Readonly<Record<string, string>> = {
		"spec/features/active/F001-demo/ticket.md": "# F001 · The demo works\n",
		"spec/features/active/F001-demo/notes.md": "notes\n",
		"spec/features/done/2026-12/F002-past/ticket.md": "# F002 · The past landed\n",
	};
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
	}
	git(root, "add", "-A");
	git(root, "commit", "-qm", "two tickets");
	return root;
}

/** The text of the map file of the module `id` whose front matter ends with `sources`, so its line 8 is their first. */
function mapText(id: string, sources: readonly string[]): string {
	const front = [
		"schema: architecture-map/1",
		"kind: module",
		`id: ${id}`,
		"project: demo",
		"title: T",
		"status: ready",
	];
	return ["---", ...front, ...sources, "---", "The place.", ""].join("\n");
}

/** Writes the map file `nodes/<id>.md` of the project at `root` as `mapText` gives it, and returns its path. */
async function mapFile(root: string, id: string, sources: readonly string[]): Promise<string> {
	const path = join(root, ".limen", "picture", "nodes", `${id}.md`);
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, mapText(id, sources));
	return path;
}

test("rewriteSources rewrites each source at a ticket's old folder to the folder HEAD holds, keeping the path inside it, and names each with its file and line", async (t) => {
	const root = await project(t);
	const core = await mapFile(root, "demo.core", [
		"sources:",
		"  - spec/features/planned/F001-demo/",
		"  - spec/features/planned/F001-demo/notes.md # the seam",
		"  - README.md",
	]);
	const ui = await mapFile(root, "demo.ui", ["sources: [spec/features/active/F002-past/ticket.md, docs/ui.md]"]);
	const rootNode = await mapFile(root, "demo", ['sources: "spec/features/planned/F001-demo"']);
	const lines = await rewriteSources(root);
	assert.deepEqual(
		[lines, await readFile(core, "utf8"), await readFile(ui, "utf8"), await readFile(rootNode, "utf8")],
		[
			[
				"map: .limen/picture/nodes/demo.core.md:9: spec/features/planned/F001-demo/ → spec/features/active/F001-demo/",
				"map: .limen/picture/nodes/demo.core.md:10: spec/features/planned/F001-demo/notes.md → spec/features/active/F001-demo/notes.md",
				"map: .limen/picture/nodes/demo.md:8: spec/features/planned/F001-demo → spec/features/active/F001-demo",
				"map: .limen/picture/nodes/demo.ui.md:8: spec/features/active/F002-past/ticket.md → spec/features/done/2026-12/F002-past/ticket.md",
			],
			mapText("demo.core", [
				"sources:",
				"  - spec/features/active/F001-demo/",
				"  - spec/features/active/F001-demo/notes.md # the seam",
				"  - README.md",
			]),
			mapText("demo.ui", ["sources: [spec/features/done/2026-12/F002-past/ticket.md, docs/ui.md]"]),
			mapText("demo", ['sources: "spec/features/active/F001-demo"']),
		],
	);
});

test("rewriteSources leaves a path outside the lanes, a folder no lane of HEAD holds, a file the moved folder lacks and a current folder, and writes no file it does not change", async (t) => {
	const root = await project(t);
	const path = await mapFile(root, "demo.core", [
		"sources:",
		"  - docs/F001-demo/notes.md",
		"  - spec/features/planned/F009-gone/",
		"  - spec/features/planned/F001-demo/missing.md",
		"  - spec/features/active/F001-demo/ticket.md",
	]);
	const [text, before] = [await readFile(path, "utf8"), await stat(path)];
	const lines = await rewriteSources(root);
	const after = await stat(path);
	assert.deepEqual(
		[lines, await readFile(path, "utf8"), after.ino, after.mtimeMs],
		[[], text, before.ino, before.mtimeMs],
	);
});

test("rewriteSources and sourceProblems find nothing in a project with no map, and make no map folder", async (t) => {
	const root = await project(t);
	assert.deepEqual(
		[await rewriteSources(root), await sourceProblems(root), existsSync(join(root, ".limen", "picture"))],
		[[], [], false],
	);
});

test("sourceProblems names a source at a ticket's old folder as map.source-moved, with its file, its line and limen spec fix", async (t) => {
	const root = await project(t);
	await mapFile(root, "demo.core", ["sources:", "  - README.md", "  - spec/features/planned/F001-demo/notes.md"]);
	assert.deepEqual(await sourceProblems(root), [
		{
			code: "map.source-moved",
			line: 'error .limen/picture/nodes/demo.core.md:10: map.source-moved: "spec/features/planned/F001-demo/notes.md"; F001-demo is at spec/features/active/F001-demo; fix: limen spec fix',
		},
	]);
});

test("sourceProblems names as map.source-gone a source whose folder no lane of HEAD holds, and one whose file the moved folder lacks, each with the fix to edit it", async (t) => {
	const root = await project(t);
	await mapFile(root, "demo.core", [
		"sources:",
		"  - spec/features/active/F009-gone/",
		"  - spec/features/planned/F001-demo/missing.md",
	]);
	const fix = "fix: edit or remove the source in the map";
	assert.deepEqual(await sourceProblems(root), [
		{
			code: "map.source-gone",
			line: `error .limen/picture/nodes/demo.core.md:9: map.source-gone: "spec/features/active/F009-gone/"; HEAD holds no ticket folder F009-gone; ${fix}`,
		},
		{
			code: "map.source-gone",
			line: `error .limen/picture/nodes/demo.core.md:10: map.source-gone: "spec/features/planned/F001-demo/missing.md"; F001-demo is at spec/features/active/F001-demo, and HEAD holds no spec/features/active/F001-demo/missing.md; ${fix}`,
		},
	]);
});

test("sourceProblems names nothing for a source at the folder HEAD holds, or at a path outside the lanes that holds a ticket's number", async (t) => {
	const root = await project(t);
	await mapFile(root, "demo.core", [
		"sources:",
		"  - spec/features/active/F001-demo/notes.md",
		"  - spec/features/done/2026-12/F002-past/",
		"  - docs/F007-design.md",
	]);
	assert.deepEqual(await sourceProblems(root), []);
});

// "Fixed" and "passes land" are one check (A-072): a source the rewrite cannot reach is never one spec fix is named for.
test("a source at a ticket's old folder whose line does not hold its path as written is map.source-gone, and rewriteSources leaves it", async (t) => {
	const root = await project(t);
	const path = await mapFile(root, "demo.core", ['sources: "spec\\/features\\/planned\\/F001-demo"']);
	const text = await readFile(path, "utf8");
	assert.deepEqual(
		[await rewriteSources(root), await readFile(path, "utf8"), await sourceProblems(root)],
		[
			[],
			text,
			[
				{
					code: "map.source-gone",
					line: 'error .limen/picture/nodes/demo.core.md:8: map.source-gone: "spec/features/planned/F001-demo"; F001-demo is at spec/features/active/F001-demo, but line 8 does not hold the path as written, so no command rewrites it; fix: edit or remove the source in the map',
				},
			],
		],
	);
});
