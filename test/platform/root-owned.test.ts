// src/platform/root-owned.ts: a path is root's alone when it and every folder above it up to the walk's top are owned
// by root and writable by neither group nor others; under the test knobs the test's uid stands for root's.
import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { rootOwnedProblem, rootOwnedTop } from "../../src/platform/root-owned.ts";
import { withEnvironment } from "../environment.ts";

const uid = process.getuid?.() ?? 0;

/**
 * A new folder of the test, by its real path, with mode 0700, removed after the test. The modes of mkdir and writeFile
 * pass through the process's umask, so every mode below is set after them.
 */
async function testFolder(t: TestContext): Promise<string> {
	const top = await realpath(await mkdtemp(join(tmpdir(), "limen-root-owned-")));
	t.after(() => rm(top, { recursive: true, force: true }));
	return top;
}

/** A folder `name` below `parent` with the mode `mode`. */
async function folderIn(parent: string, name: string, mode = 0o755): Promise<string> {
	const folder = join(parent, name);
	await mkdir(folder);
	await chmod(folder, mode);
	return folder;
}

/** A file `name` in the folder `parent` with the mode `mode`. */
async function fileIn(parent: string, name: string, mode = 0o644): Promise<string> {
	const file = join(parent, name);
	await writeFile(file, "export default () => {};\n");
	await chmod(file, mode);
	return file;
}

// A-025: code a job loads comes only from folders the agents' account cannot change; the test's account is root here.
test("A-025: a file and every folder above it up to the top, owned by LIMEN_ROOT_UID's uid and writable by no one else, are root's alone", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const file = await fileIn(await folderIn(top, "extensions"), "entry.ts");
	assert.equal(rootOwnedProblem(file, top), undefined);
});

test("a file another uid owns than LIMEN_ROOT_UID's is the part named, with its owner and root's", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid + 1) });
	const top = await testFolder(t);
	const file = await fileIn(await folderIn(top, "extensions"), "entry.ts");
	assert.equal(rootOwnedProblem(file, top), `${file} is owned by uid ${uid}, not by uid ${uid + 1}`);
});

test("a file its group or others can write is the part named, with its mode", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extensions");
	const [group, others] = [await fileIn(folder, "group.ts", 0o664), await fileIn(folder, "others.ts", 0o646)];
	assert.deepEqual(
		[rootOwnedProblem(group, top), rootOwnedProblem(others, top)],
		[
			`${group} is writable by its group or by others (mode 664)`,
			`${others} is writable by its group or by others (mode 646)`,
		],
	);
});

// The first part from the path up is named: one writable folder anywhere below the top lets someone else swap the file.
test("a folder above the file that its group or others can write is the part named, the top itself included", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const shared = await folderIn(top, "shared", 0o775);
	const file = await fileIn(await folderIn(shared, "inner"), "entry.ts");
	const below = await fileIn(await folderIn(top, "plain"), "entry.ts");
	const first = rootOwnedProblem(file, top);
	await chmod(top, 0o707);
	assert.deepEqual(
		[first, rootOwnedProblem(below, top)],
		[
			`${shared} is writable by its group or by others (mode 775)`,
			`${top} is writable by its group or by others (mode 707)`,
		],
	);
});

test("a link is resolved first: a link in a folder others write to a safe file passes, a link to a file in such a folder names that folder", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const [safe, open] = [await folderIn(top, "safe"), await folderIn(top, "open", 0o777)];
	const [kept, swappable] = [await fileIn(safe, "kept.ts"), await fileIn(open, "swappable.ts")];
	await symlink(kept, join(open, "to-kept.ts"));
	await symlink(swappable, join(safe, "to-swappable.ts"));
	assert.deepEqual(
		[rootOwnedProblem(join(open, "to-kept.ts"), top), rootOwnedProblem(join(safe, "to-swappable.ts"), top)],
		[undefined, `${open} is writable by its group or by others (mode 777)`],
	);
});

test("a path outside the top is walked past it: the folders above the path are checked up to /", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const file = await fileIn(await folderIn(top, "inner"), "entry.ts");
	const elsewhere = await folderIn(top, "elsewhere");
	await chmod(top, 0o757);
	assert.deepEqual(
		[rootOwnedProblem(file, join(top, "inner")), rootOwnedProblem(file, elsewhere)],
		[undefined, `${top} is writable by its group or by others (mode 757)`],
	);
});

// T-03: a test knob is read only in test mode, so an environment that holds one changes nothing on the seat.
test("outside test mode the walk stops at / and only root's uid 0 is root's, whatever LIMEN_ROOT_UID and LIMEN_ROOT_TOP say", async (t) => {
	const top = await testFolder(t);
	const file = await fileIn(top, "entry.ts");
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_ROOT_UID: String(uid), LIMEN_ROOT_TOP: top });
	assert.deepEqual(
		[rootOwnedTop(), rootOwnedProblem(file, top)],
		["/", uid === 0 ? undefined : `${file} is owned by uid ${uid}, not by root`],
	);
});

test("in test mode LIMEN_ROOT_TOP names the top in place of /, and without it the top is /", (t) => {
	withEnvironment(t, { LIMEN_ROOT_TOP: "/fixture/top" });
	const given = rootOwnedTop();
	delete process.env.LIMEN_ROOT_TOP;
	assert.deepEqual([given, rootOwnedTop()], ["/fixture/top", "/"]);
});
