// src/project/published-copy.ts: the layout of a project's copy and its knob, the reader of the copy's link, and the
// state file's writer, its listing and its parse at the boundary (R-055, Change 4).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	type CopyState,
	copyFolder,
	copyLayout,
	copyStateFiles,
	copyTrees,
	firstCopyState,
	readCopy,
	readCopyState,
	treeName,
	writeCopyState,
} from "../../src/project/published-copy.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";

const ROOT = "/home/agents/synchronizer";
const SHA = "0123456789abcdef0123456789abcdef01234567";
const STATE: CopyState = {
	version: 1,
	project: "synchronizer",
	sha: SHA,
	blocked: {
		sha: "89abcdef0123456789abcdef0123456789abcdef",
		reason: "uncovered",
		since: "2026-12-02T10:00:00.000Z",
		runs: 2,
	},
	failures: { runs: 3, since: "2026-12-02T10:01:00.000Z", last: "git fetch failed: the remote hung up" },
};

async function folder(t: TestContext): Promise<string> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-copy-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

/** The failure `promise` ends with, a LimenError; a promise that succeeds fails the test. */
async function rejection(promise: Promise<unknown>): Promise<LimenError> {
	try {
		await promise;
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	assert.fail("the read succeeded");
}

test("the folder of the copies is /var/lib/limen/published, and LIMEN_COPY_ROOT names another only in test mode", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_COPY_ROOT: "/fixture/copies" });
	const seat = copyFolder();
	// withEnvironment gives the marker back its earlier value after the test.
	process.env.LIMEN_TEST_MODE = "1";
	assert.deepEqual([seat, copyFolder()], ["/var/lib/limen/published", "/fixture/copies"]);
});

test("a project's copy is the link <folder>/<id>, its state <folder>/<id>.state and its tree .<id>-<sha>, the id its coordinator's", () => {
	const layout = copyLayout(ROOT, "/copies");
	const id = coordinatorId(ROOT);
	assert.deepEqual(
		[layout, treeName(layout, SHA)],
		[{ folder: "/copies", id, link: `/copies/${id}`, state: `/copies/${id}.state` }, `.${id}-${SHA}`],
	);
});

test("the reader gives undefined with no link, and the link's path and the commit of the tree it names with one", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const before = await readCopy(layout);
	await mkdir(join(layout.folder, treeName(layout, SHA)));
	await symlink(treeName(layout, SHA), layout.link);
	assert.deepEqual([before, await readCopy(layout)], [undefined, { path: layout.link, sha: SHA }]);
});

test("BAD_DATA: a link that names no tree of the project is refused, naming the link", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	await symlink("/etc", layout.link);
	const error = await rejection(readCopy(layout));
	assert.deepEqual([error.code, error.message.startsWith(`${layout.link}: expected a link to .`)], ["BAD_DATA", true]);
});

test("the trees of a project are the commits of its .<id>-<sha> folders, other names and projects left out", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const other = copyLayout("/home/agents/ledger", layout.folder);
	const older = "fedcba9876543210fedcba9876543210fedcba98";
	for (const name of [treeName(layout, SHA), treeName(layout, older), treeName(other, SHA), `.${layout.id}-x`]) {
		await mkdir(join(layout.folder, name));
	}
	assert.deepEqual(await copyTrees(layout), [SHA, older].sort());
});

test("the state file reads back as written, readable by every account, and a project with none reads undefined", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const none = await readCopyState(layout.state);
	await writeCopyState(layout.state, STATE);
	const mode = (await stat(layout.state)).mode & 0o044;
	assert.deepEqual([none, await readCopyState(layout.state), mode], [undefined, STATE, 0o044]);
});

test("a first state names the project with no commit, no block and no failure", () => {
	assert.deepEqual(firstCopyState("ledger"), {
		version: 1,
		project: "ledger",
		sha: null,
		blocked: null,
		failures: null,
	});
});

test("BAD_DATA: a malformed state file is refused at the boundary, naming the file and the field", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const cases: ReadonlyArray<readonly [string, string]> = [
		["not json", ""],
		[JSON.stringify({ ...STATE, sha: "0123" }), "sha"],
		[JSON.stringify({ ...STATE, blocked: { ...STATE.blocked, reason: "forgotten" } }), "blocked.reason"],
		[JSON.stringify({ ...STATE, blocked: { ...STATE.blocked, runs: 0 } }), "blocked.runs"],
		[JSON.stringify({ ...STATE, failures: { ...STATE.failures, runs: 0 } }), "failures.runs"],
		[JSON.stringify({ ...STATE, project: "../etc" }), "project"],
		[JSON.stringify({ ...STATE, extra: true }), "extra"],
	];
	const found: string[] = [];
	for (const [text] of cases) {
		await writeFile(layout.state, text);
		const error = await rejection(readCopyState(layout.state));
		found.push(`${error.code} ${"field" in error ? String(error.field) : ""}`);
	}
	assert.deepEqual(
		found,
		cases.map(([, field]) => `BAD_DATA ${field}`),
	);
});

test("the listing of state files names each <id>.state of the folder, and none when the folder does not exist", async (t) => {
	const dir = await folder(t);
	const layout = copyLayout(ROOT, dir);
	const missing = await copyStateFiles(join(dir, "missing"));
	await writeCopyState(layout.state, STATE);
	await writeFile(join(dir, "notes.state"), "");
	await writeFile(join(dir, `${layout.id}.state.123.abc.tmp`), "");
	assert.deepEqual([missing, await copyStateFiles(dir)], [[], [layout.state]]);
});
