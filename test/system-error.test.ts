// src/system-error.ts: the one check of the code of a thrown object, a system error's or a tool's.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import * as systemError from "../src/system-error.ts";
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

/** A folder in the OS temporary folder with one file, `file`, removed after the test. */
async function folderWithFile(t: TestContext): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "limen-system-error-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	await writeFile(join(dir, "file"), "a file\n");
	return dir;
}

// R-228 review round 1, note 5 (T-25 (1)): the root-owned walk, root's GitHub setup, the migration, the GitHub doctor
// and the foreign-work rule each had a helper of their own that read a missing path as none.
test("unlessMissing gives what a synchronous read gives, undefined for a path that is not there or that passes through a file, and throws any other failure", async (t) => {
	const dir = await folderWithFile(t);
	const read = (path: string) => systemError.unlessMissing(() => readFileSync(path, "utf8"));
	assert.deepEqual(
		[read(join(dir, "file")), read(join(dir, "missing")), read(join(dir, "file", "below"))],
		["a file\n", undefined, undefined],
	);
	assert.throws(
		() => read(dir),
		(error: unknown) => hasCode(error, "EISDIR"),
	);
});

test("unlessMissing gives what an asynchronous read resolves to, undefined for a path that is not there or that passes through a file, and rejects with any other failure", async (t) => {
	const dir = await folderWithFile(t);
	const read = (path: string) => systemError.unlessMissing(() => readFile(path, "utf8"));
	assert.deepEqual(
		[await read(join(dir, "file")), await read(join(dir, "missing")), await read(join(dir, "file", "below"))],
		["a file\n", undefined, undefined],
	);
	await assert.rejects(read(dir), (error: unknown) => hasCode(error, "EISDIR"));
});

// R-250 review round 1, note 2 (T-02): the GitHub doctor took any error with a code for the environment's, Node's own
// coded errors, which are defects of the code that makes the call, too.
test("isSystemError takes an error that names its system call or has a code that is no Node ERR_ code, and no Node coded error", async (t) => {
	const dir = await folderWithFile(t);
	const [folder, defect] = [await readError(dir), await readError(join(dir, "file\0"))];
	const tool = Object.assign(new Error("tab not found"), { code: "tab_not_found" });
	assert.deepEqual(
		[folder, tool, defect, new Error("a plain error"), "EISDIR"].map((each) => systemError.isSystemError(each)),
		[true, true, false, false, false],
	);
});
