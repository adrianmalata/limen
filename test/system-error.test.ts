// src/system-error.ts: the one check of the code of a thrown object, a system error's or a tool's.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { hasCode, missingPath } from "../src/system-error.ts";

test("hasCode reads the code of a Node system error, such as ENOENT for a file that does not exist", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-system-error-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const error = await readFile(join(dir, "missing")).then(
		() => assert.fail("a file that does not exist was read"),
		(caught: unknown) => caught,
	);
	assert.deepEqual([hasCode(error, "ENOENT"), hasCode(error, "EEXIST")], [true, false]);
});

test("hasCode reads the code of a tool's coded error, such as Herdr's tab_not_found", () => {
	const error = Object.assign(new Error("tab not found"), { code: "tab_not_found" });
	assert.deepEqual([hasCode(error, "tab_not_found"), hasCode(error, "ENOENT")], [true, false]);
});

test("hasCode finds no code on a value that is no object: a string, a number, null or undefined", () => {
	for (const value of ["ENOENT", 2, null, undefined]) {
		assert.equal(hasCode(value, "ENOENT"), false, String(value));
	}
});

/** What a read of `path` throws. */
async function readError(path: string): Promise<unknown> {
	return readFile(path).then(
		() => assert.fail(`${path} was read`),
		(caught: unknown) => caught,
	);
}

// T-25 (2): the rule of a missing path had three copies (the seat's registries, the root-owned check, the version read).
test("missingPath takes a path that is not there, ENOENT, and one that passes through a file, ENOTDIR, and no other error", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-system-error-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	await writeFile(join(dir, "file"), "a file\n");
	const [gone, through] = [await readError(join(dir, "missing")), await readError(join(dir, "file", "below"))];
	const denied = Object.assign(new Error("permission denied"), { code: "EACCES" });
	assert.deepEqual(
		[missingPath(gone), missingPath(through), missingPath(denied), missingPath("ENOENT")],
		[true, true, false, false],
	);
});
