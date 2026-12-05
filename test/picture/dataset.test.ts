// src/picture/dataset.ts: the map files a picture check reads, within the registry's bound of files (T-10).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readDataset } from "../../src/picture/dataset.ts";

/** The files of the map the test writes: one more than the bound. */
const WRITTEN = 10_001;

test("a map of more than 10000 files is read up to 10000 of them, with an error that names the bound", async (t) => {
	const map = await mkdtemp(join(tmpdir(), "limen-dataset-"));
	t.after(() => rm(map, { recursive: true, force: true }));
	await mkdir(join(map, "nodes"));
	for (let index = 0; index < WRITTEN; index++) {
		await writeFile(join(map, "nodes", `n${String(index).padStart(5, "0")}.md`), "");
	}
	const { files, diagnostics } = await readDataset(map);
	assert.deepEqual(
		[files.length, files.at(-1)?.source, diagnostics.map(({ level, code, message }) => [level, code, message])],
		[10_000, "nodes/n09999.md", [["error", "read.too-many", "more than 10000 files; only the first 10000 are read"]]],
	);
});
