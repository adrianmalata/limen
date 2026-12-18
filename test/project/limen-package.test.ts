// src/project/limen-package.ts: the removal of an older Limen's hook copies, and the read of a file that may be absent.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { readOptional, removeHookCopies } from "../../src/project/limen-package.ts";

/** A new folder in the OS temporary folder, removed after the test. */
async function folder(t: TestContext): Promise<string> {
	const path = await mkdtemp(join(tmpdir(), "limen-package-"));
	t.after(() => rm(path, { recursive: true, force: true }));
	return path;
}

test("removeHookCopies removes each hook copy of an older Limen that is there, names it, and passes over one that is absent", async (t) => {
	const root = await folder(t);
	await mkdir(join(root, ".pi", "extensions"), { recursive: true });
	await writeFile(join(root, ".pi", "extensions", "limen-wake.ts"), "export {};\n");
	assert.deepEqual(
		[removeHookCopies(root), existsSync(join(root, ".pi", "extensions", "limen-wake.ts"))],
		[[".pi/extensions/limen-wake.ts"], false],
	);
});

// T-01: an expected absence is an explicit condition; a copy that could not be removed for another reason was passed
// over as if absent, and stayed where Pi loads it.
test("removeHookCopies fails with the removal's failure when a hook copy's place holds a folder", async (t) => {
	const root = await folder(t);
	await mkdir(join(root, ".pi", "extensions", "limen-wake.ts"), { recursive: true });
	assert.throws(() => removeHookCopies(root), { code: "EISDIR" });
});

// T-01: a file that could not be read for another reason than its absence read as an absent one.
test("readOptional gives a file's text, nothing for a missing file, and fails with the read's failure for a folder", async (t) => {
	const root = await folder(t);
	await writeFile(join(root, "file"), "text\n");
	await mkdir(join(root, "folder"));
	assert.deepEqual([readOptional(join(root, "file")), readOptional(join(root, "missing"))], ["text\n", undefined]);
	assert.throws(() => readOptional(join(root, "folder")), { code: "EISDIR" });
});
