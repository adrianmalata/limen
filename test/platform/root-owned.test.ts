// src/platform/root-owned.ts: a path is root's alone when it and every folder above it up to the walk's top are owned
// by root and writable by neither group nor others, and a folder with what it holds when every entry below it is too,
// but for the links the walk is given with their targets; a missing part is an answer of its own; under the test knobs
// the test's uid stands for root's.
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { chmod, chown, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import {
	type RootOwnedProblem,
	rootOwnedNodeTop,
	rootOwnedProblem,
	rootOwnedTop,
	rootOwnedTreeProblem,
} from "../../src/platform/root-owned.ts";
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

/** The answer for the part `part`, which another account can change for the reason `reason`. */
const writable = (part: string, reason: string): RootOwnedProblem => ({
	kind: "writable",
	part,
	text: `${part} ${reason}`,
});
/** The answer for the missing part `part`. */
const missing = (part: string): RootOwnedProblem => ({ kind: "missing", part, text: `${part} is missing` });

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
	assert.deepEqual(rootOwnedProblem(file, top), writable(file, `is owned by uid ${uid}, not by uid ${uid + 1}`));
});

test("a file its group or others can write is the part named, with its mode", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extensions");
	const [group, others] = [await fileIn(folder, "group.ts", 0o664), await fileIn(folder, "others.ts", 0o646)];
	assert.deepEqual(
		[rootOwnedProblem(group, top), rootOwnedProblem(others, top)],
		[
			writable(group, "is writable by its group or by others (mode 664)"),
			writable(others, "is writable by its group or by others (mode 646)"),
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
			writable(shared, "is writable by its group or by others (mode 775)"),
			writable(top, "is writable by its group or by others (mode 707)"),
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
		[undefined, writable(open, "is writable by its group or by others (mode 777)")],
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
		[undefined, writable(top, "is writable by its group or by others (mode 757)")],
	);
});

// T-03: a test knob is read only in test mode, so an environment that holds one changes nothing on the seat.
test("outside test mode the walk stops at / and only root's uid 0 is root's, whatever LIMEN_ROOT_UID and LIMEN_ROOT_TOP say", async (t) => {
	const top = await testFolder(t);
	const file = await fileIn(top, "entry.ts");
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_ROOT_UID: String(uid), LIMEN_ROOT_TOP: top });
	assert.deepEqual(
		[rootOwnedTop(), rootOwnedProblem(file, top)],
		["/", uid === 0 ? undefined : writable(file, `is owned by uid ${uid}, not by root`)],
	);
});

test("in test mode LIMEN_ROOT_TOP names the top in place of /, and without it the top is /", (t) => {
	withEnvironment(t, { LIMEN_ROOT_TOP: "/fixture/top" });
	const given = rootOwnedTop();
	delete process.env.LIMEN_ROOT_TOP;
	assert.deepEqual([given, rootOwnedTop()], ["/fixture/top", "/"]);
});

// R-142 Decision 1: the Node that runs the tests lies outside every fixture, so its walk has a top of its own, which
// LIMEN_ROOT_TOP does not move.
test("in test mode LIMEN_NODE_TOP names the top of the Node's walk in place of /, and without it the top is /", (t) => {
	withEnvironment(t, { LIMEN_NODE_TOP: "/fixture/node", LIMEN_ROOT_TOP: "/fixture/top" });
	const given = rootOwnedNodeTop();
	delete process.env.LIMEN_NODE_TOP;
	assert.deepEqual([given, rootOwnedNodeTop()], ["/fixture/node", "/"]);
});

// T-03: outside test mode nothing but / ends the walk of the Node that runs Limen, whatever the environment holds.
test("outside test mode the top of the Node's walk is /, whatever LIMEN_NODE_TOP says", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_NODE_TOP: "/fixture/node" });
	assert.equal(rootOwnedNodeTop(), "/");
});

// T-01: a missing part is a real state on the seat (a removed extension, an install not made yet, one half
// swapped), so it is an answer of its own, which each caller turns into its own refusal, never an error of exit 5.
test("a missing path is the part named as missing, apart from a part another account can write", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const gone = join(await folderIn(top, "extensions"), "gone.ts");
	assert.deepEqual(rootOwnedProblem(gone, top), missing(gone));
});

test("a missing folder above the path is the part named as missing: the first part of the path that is not there", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const gone = join(top, "install");
	assert.deepEqual(rootOwnedProblem(join(gone, "pi-agent", "claude-bridge.json"), top), missing(gone));
});

test("a link that names a missing file is the part named as missing", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const link = join(await folderIn(top, "extensions"), "dangling.ts");
	await symlink(join(top, "nowhere.ts"), link);
	assert.deepEqual(rootOwnedProblem(link, top), missing(link));
});

// R-228 Change 1: the GitHub poller's walks accept root's parts and those of the poller's own account.
test("a walk given an owner set accepts a part of any account of the set and names a part of another, with the set", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid + 1) });
	const top = await testFolder(t);
	const file = await fileIn(await folderIn(top, "state"), "app.pem", 0o600);
	assert.deepEqual(
		[
			rootOwnedProblem(file, top, { owners: [uid + 1, uid] }),
			rootOwnedProblem(file, top, { owners: [uid + 1, uid + 2] }),
		],
		[undefined, writable(file, `is owned by uid ${uid}, not by uid ${uid + 1} or uid ${uid + 2}`)],
	);
});

// R-228 Change 1: a caller whose own rule judges its file, such as the poller's of its key, walks only the folders above.
test("a walk that starts above its path judges the folders above the real path and not the file itself", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "state");
	const file = await fileIn(folder, "app.pem", 0o666);
	const kept = rootOwnedProblem(file, top, { start: "above" });
	await chmod(folder, 0o777);
	assert.deepEqual(
		[kept, rootOwnedProblem(file, top, { start: "above" })],
		[undefined, writable(folder, "is writable by its group or by others (mode 777)")],
	);
});

/** The uid that `foreignFile` gives its file when the test runs as root: nobody's. */
const NOBODY = 65_534;

/**
 * A file that another account than the test's owns: one in the folder `top` given to nobody when the test runs as
 * root, else root's own /etc/passwd. Its path and its owner.
 */
async function foreignFile(top: string): Promise<{ readonly path: string; readonly owner: number }> {
	if (uid !== 0) {
		return { path: "/etc/passwd", owner: statSync("/etc/passwd").uid };
	}
	const path = await fileIn(top, "foreign.ts");
	await chown(path, NOBODY, NOBODY);
	return { path, owner: NOBODY };
}

// A-025: root copies an extension folder by hand, and a copy that keeps owners leaves files the agents'
// account can rewrite in place below a folder that only root writes.
test("A-025: a folder whose every entry below it is root's alone, a link to a file inside it included, is root's alone with what it holds", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extension");
	const entry = await fileIn(await folderIn(folder, "src"), "index.ts");
	await symlink(entry, join(folder, "main.ts"));
	assert.equal(rootOwnedTreeProblem(folder, top), undefined);
});

test("a file below the folder that its group can write is the entry named, though the folder and every folder above it are root's alone", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extension");
	const shared = await fileIn(await folderIn(folder, "src"), "index.ts", 0o664);
	assert.deepEqual(
		[rootOwnedProblem(folder, top), rootOwnedTreeProblem(folder, top)],
		[undefined, writable(shared, "is writable by its group or by others (mode 664)")],
	);
});

test("a folder below the folder that others can write is the entry named", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extension");
	const open = await folderIn(folder, "lib", 0o757);
	await fileIn(open, "index.ts");
	assert.deepEqual(
		rootOwnedTreeProblem(folder, top),
		writable(open, "is writable by its group or by others (mode 757)"),
	);
});

test("a link below the folder is checked at its target: a link to a file another account owns names that file", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const folder = await folderIn(top, "extension");
	const foreign = await foreignFile(top);
	await symlink(foreign.path, join(folder, "index.ts"));
	const root = uid === 0 ? "root" : `uid ${uid}`;
	assert.deepEqual(
		rootOwnedTreeProblem(folder, top),
		writable(foreign.path, `is owned by uid ${foreign.owner}, not by ${root}`),
	);
});

test("a link below the folder to another folder is walked as the folder itself is, and a link back to the folder is walked once", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const [folder, target] = [await folderIn(top, "extension"), await folderIn(top, "target")];
	const shared = await fileIn(target, "index.ts", 0o646);
	await symlink(folder, join(folder, "self"));
	await symlink(target, join(folder, "lib"));
	assert.deepEqual(
		rootOwnedTreeProblem(folder, top),
		writable(shared, "is writable by its group or by others (mode 646)"),
	);
});

test("a folder that is missing is the part named as missing by the walk of its tree", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	assert.deepEqual(rootOwnedTreeProblem(join(top, "gone"), top), missing(join(top, "gone")));
});

/**
 * An agent folder below `top` and, beside it, a folder of stores that others can write, with a store in it that others
 * can write, as the agents' account's store of logins stands to the check: not root's alone.
 */
async function agentAndStore(top: string): Promise<{ readonly folder: string; readonly store: string }> {
	const folder = await folderIn(top, "agent");
	const store = await fileIn(await folderIn(top, "stores", 0o777), "agent.json", 0o666);
	return { folder, store };
}

// D-202: Pi locks its store of logins beside the file a link names at every read, so that one link leads outside.
test("D-202: a link below the folder at a path the check is given, naming exactly the target given with it, is accepted as it is, though its target is not root's alone", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const { folder, store } = await agentAndStore(top);
	await symlink(store, join(folder, "auth.json"));
	assert.equal(rootOwnedTreeProblem(folder, top, new Map([[join(folder, "auth.json"), store]])), undefined);
});

test("a link of another name than the given one, to the given target, is checked at its target", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const { folder, store } = await agentAndStore(top);
	await symlink(store, join(folder, "logins.json"));
	assert.deepEqual(
		rootOwnedTreeProblem(folder, top, new Map([[join(folder, "auth.json"), store]])),
		writable(store, "is writable by its group or by others (mode 666)"),
	);
});

test("a link at the given path that names another target than the given one is checked at its target", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const { folder, store } = await agentAndStore(top);
	const other = await fileIn(await folderIn(top, "other"), "other.json", 0o646);
	await symlink(other, join(folder, "auth.json"));
	assert.deepEqual(
		rootOwnedTreeProblem(folder, top, new Map([[join(folder, "auth.json"), store]])),
		writable(other, "is writable by its group or by others (mode 646)"),
	);
});

test("a link given by a path through a link to its folder is accepted where the walk finds it, below the folder's real path", async (t) => {
	withEnvironment(t, { LIMEN_ROOT_UID: String(uid) });
	const top = await testFolder(t);
	const { folder, store } = await agentAndStore(top);
	await symlink(store, join(folder, "auth.json"));
	const alias = join(top, "alias");
	await symlink(folder, alias);
	assert.equal(rootOwnedTreeProblem(alias, top, new Map([[join(alias, "auth.json"), store]])), undefined);
});
