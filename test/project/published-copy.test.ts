// src/project/published-copy.ts: the layout of a project's copy and its knob, the reader of the copy's link, the state
// file's writer, its listing and its parse at the boundary (R-055, Change 4), the prompt readers' path to a project's
// copy, which refuses while there is none (R-133), the repository file, its address and its parse (R-122 Change 1), the
// escalation record's exclusive write (R-178), and the read of a file of a copy's tree, which refuses a path that
// leaves the tree or that a symbolic link leads through (R-169).
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	type CopiedTree,
	type CopyState,
	copiedText,
	copyFolder,
	copyLayout,
	copyStateFiles,
	copyTrees,
	escalationRecord,
	escalationRecordFolder,
	firstCopyState,
	githubRepository,
	promptRoot,
	readCopy,
	readCopyState,
	readRepositoryFile,
	repositoryFile,
	repositoryFilePath,
	treeName,
	writeCopyState,
	writeEscalationRecord,
	writeRepositoryFile,
} from "../../src/project/published-copy.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { hasCode } from "../../src/system-error.ts";
import { withEnvironment } from "../environment.ts";
import { repository } from "../plant.ts";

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

/** The error `read` throws, a LimenError; a read that returns fails the test. */
function thrown(read: () => unknown): LimenError {
	try {
		read();
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	assert.fail("the read returned");
}

/**
 * A folder of the test with a project, `project`, a Git repository with `.agents/limen` as `limen init` leaves one, and
 * the folder of the copies, `copies`, which the knob LIMEN_COPY_ROOT names for the test.
 */
async function promptFixture(t: TestContext): Promise<{ readonly project: string; readonly copies: string }> {
	const dir = await folder(t);
	const [project, copies] = [join(dir, "project"), join(dir, "copies")];
	await repository(project);
	await mkdir(join(project, ".agents", "limen"), { recursive: true });
	await mkdir(copies);
	withEnvironment(t, { LIMEN_COPY_ROOT: copies });
	return { project, copies };
}

// R-133 Decision 6, T-25 (1): the copy's id is the function of the root's real path, so a root that a link names finds it.
test("R-133: the prompt root of a project reached through a symbolic link is the stable path of the copy of its real path", async (t) => {
	const { project, copies } = await promptFixture(t);
	const layout = copyLayout(project, copies);
	await mkdir(join(copies, treeName(layout, SHA)));
	await symlink(treeName(layout, SHA), layout.link);
	const linked = join(copies, "..", "linked");
	await symlink(project, linked);
	assert.deepEqual([promptRoot(linked), promptRoot(project)], [layout.link, layout.link]);
});

// D-181 (3): with no copy a reader refuses with the folder and the step, never falls back to the checkout.
test("NO_PUBLISHED_COPY: a project with no copy is refused with exit code 4, naming the copy's link and step 5.1 of the deployment", async (t) => {
	const { project, copies } = await promptFixture(t);
	const error = thrown(() => promptRoot(project));
	const { link } = copyLayout(project, copies);
	assert.deepEqual(
		[error.class, error.code, error.next, error.message.includes(`${link} is missing`)],
		["environment", "NO_PUBLISHED_COPY", null, true],
	);
	assert.match(
		error.message,
		/step 5\.1 of the deployment makes it \(as root: node \/opt\/limen\/seat\/owner-channel\.ts install/,
	);
	assert.doesNotMatch(error.message, /workspace/);
});

// D-181 (3): a workspace without Git has no published main, so it has no copy, and it gets the same refusal.
test("NO_PUBLISHED_COPY: a workspace without Git is refused with the same code and a line that it has no published main", async (t) => {
	const { copies } = await promptFixture(t);
	const workspace = join(copies, "..", "workspace");
	await mkdir(join(workspace, ".agents", "limen"), { recursive: true });
	const error = thrown(() => promptRoot(workspace));
	assert.deepEqual(
		[error.class, error.code, error.message.includes(copyLayout(workspace, copies).link)],
		["environment", "NO_PUBLISHED_COPY", true],
	);
	assert.match(error.message, /is a workspace without Git, which has no published main, so it has no copy\.$/);
});

// R-137 Decision 10 F1: another account (the poller, the alerts) meets a missing copy in the worker's checkout, where
// git's ownership check makes its git fail, so the refusal tells a workspace by an entry `.git` at the root, running no
// git there, and never calls a Git project a workspace.
test("NO_PUBLISHED_COPY: a root with an entry .git, a folder or a worktree's file, is no workspace even where git fails", async (t) => {
	const dir = await folder(t);
	const [project, worktree, copies] = [join(dir, "project"), join(dir, "worktree"), join(dir, "copies")];
	await repository(project);
	for (const root of [project, worktree]) {
		await mkdir(join(root, ".agents", "limen"), { recursive: true });
	}
	await writeFile(join(worktree, ".git"), `gitdir: ${join(dir, "gone", "worktrees", "worktree")}\n`);
	await mkdir(copies);
	// GIT_DIR names no repository, so every git call fails here, as it fails for another account in the checkout.
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, GIT_DIR: join(dir, "gone") });
	const found = [project, worktree].map((root) => {
		const error = thrown(() => promptRoot(root));
		return `${error.code} ${error.message.includes("workspace")}`;
	});
	assert.deepEqual(found, ["NO_PUBLISHED_COPY false", "NO_PUBLISHED_COPY false"]);
});

// R-133 Decision 10 (a), AC-6: a link whose tree is gone would read as a copy with no files, so every project part
// would be left out silently; it is a missing copy instead.
test("NO_PUBLISHED_COPY: a link whose tree is gone is refused as a missing copy, naming the link and the tree it names", async (t) => {
	const { project, copies } = await promptFixture(t);
	const layout = copyLayout(project, copies);
	await symlink(treeName(layout, SHA), layout.link);
	const error = thrown(() => promptRoot(project));
	assert.deepEqual(
		[
			error.class,
			error.code,
			error.message.includes(`${layout.link} names ${treeName(layout, SHA)}, which is no folder`),
		],
		["environment", "NO_PUBLISHED_COPY", true],
	);
});

// R-133 Decision 11 F2: `readlink` fails with EINVAL on an entry that is no link, which is damaged data in the folder
// of the copies, refused by the one check of the link that both readers share.
test("BAD_DATA: an <id> that is a plain file or a folder is refused by the prompt root and by the reader, naming its path", async (t) => {
	const { project, copies } = await promptFixture(t);
	const layout = copyLayout(project, copies);
	const found: string[] = [];
	for (const make of [() => writeFile(layout.link, "a file\n"), () => mkdir(layout.link)]) {
		await rm(layout.link, { recursive: true, force: true });
		await make();
		for (const error of [thrown(() => promptRoot(project)), await rejection(readCopy(layout))]) {
			found.push(`${error.code} ${error.message}`);
		}
	}
	const refusal = `BAD_DATA ${layout.link}: expected a link to .${layout.id}-<commit>, got "another kind of file"`;
	assert.deepEqual(found, [refusal, refusal, refusal, refusal]);
});

// R-133 Decision 6: one check of the link serves the owner channel's reader and the prompt readers.
test("BAD_DATA: the prompt root refuses a link that names no tree of the project, naming the link, as the reader does", async (t) => {
	const { project, copies } = await promptFixture(t);
	const layout = copyLayout(project, copies);
	await symlink("/etc", layout.link);
	const error = thrown(() => promptRoot(project));
	assert.deepEqual([error.code, error.message.startsWith(`${layout.link}: expected a link to .`)], ["BAD_DATA", true]);
});

// R-122 Change 1: the repository file sits beside the state file, which a reader of state files leaves out.
test("the repository file is <folder>/<id>.repository, reads back as written with mode 0644, and is no state file", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const path = repositoryFilePath(layout.state);
	const none = readRepositoryFile(path);
	await writeRepositoryFile(path, repositoryFile("synchronizer", "example/synchronizer"));
	assert.deepEqual(
		[path, none, readRepositoryFile(path), (await stat(path)).mode & 0o777, await copyStateFiles(layout.folder)],
		[
			`${layout.folder}/${layout.id}.repository`,
			undefined,
			{ version: 1, project: "synchronizer", repository: "example/synchronizer" },
			0o644,
			[],
		],
	);
});

// R-178 review round 1 (3): one owner action per escalation holds in code, not by timing: of two writes of one
// question's record, only the first takes its name, and the second changes nothing.
test("writeEscalationRecord onto a question's existing record fails with EEXIST and leaves the record byte for byte", async (t) => {
	const layout = copyLayout(ROOT, await folder(t));
	const at = "2026-12-07T10:00:00.000Z";
	await writeEscalationRecord(layout.state, escalationRecord("synchronizer", "Q-003", "round", at));
	const path = join(escalationRecordFolder(layout.state), "Q-003");
	const before = await readFile(path);
	const other = escalationRecord("synchronizer", "Q-003", "abandon", at);
	const second = await writeEscalationRecord(layout.state, other).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.deepEqual(
		[hasCode(second, "EEXIST"), await readFile(path), await readdir(escalationRecordFolder(layout.state))],
		[true, before, ["Q-003"]],
	);
});

test("a GitHub address names its repository with or without .git, and another address or a path in it names none", () => {
	assert.deepEqual(
		[
			"https://github.com/example/synchronizer.git",
			"https://github.com/example-org/my.repo",
			"https://example.test/example/synchronizer.git",
			"https://github.com/example/synchronizer/extra",
			"https://github.com/example/..",
			"https://github.com/-example/synchronizer",
			"/srv/git/synchronizer.git",
		].map(githubRepository),
		["example/synchronizer", "example-org/my.repo", undefined, undefined, undefined, undefined, undefined],
	);
});

test("BAD_DATA: a malformed repository file is refused at the boundary, naming the file and the field", async (t) => {
	const path = repositoryFilePath(copyLayout(ROOT, await folder(t)).state);
	const file = repositoryFile("synchronizer", "example/synchronizer");
	const cases: ReadonlyArray<readonly [string, string]> = [
		["not json", ""],
		[JSON.stringify({ ...file, repository: "example/synchronizer?head_sha=x" }), "repository"],
		[JSON.stringify({ ...file, repository: "https://github.com/example/synchronizer" }), "repository"],
		[JSON.stringify({ ...file, project: "../etc" }), "project"],
		[JSON.stringify({ ...file, version: 2 }), "version"],
		[JSON.stringify({ ...file, url: "https://example.test" }), "url"],
	];
	const found: string[] = [];
	for (const [text] of cases) {
		await writeFile(path, text);
		const error = thrown(() => readRepositoryFile(path));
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

/** The text of the file the reads of a copy's tree take. */
const DECISIONS = "# Decisions\nDates are exported in UTC.\n";
/** What `copiedText` expects of a path that a symbolic link leads through. */
const UNLINKED = "a path of the published copy that no symbolic link leads through";

/**
 * A tree of a published copy in a folder of the test, as `copiedTree` gives it, which holds `docs/decisions.md`, and the
 * folder `outside` beside it, which holds a file of the same name and text; removed after the test.
 */
async function copiedFixture(t: TestContext): Promise<{ readonly tree: CopiedTree; readonly outside: string }> {
	const dir = await folder(t);
	const [tree, outside] = [join(dir, "tree"), join(dir, "outside")];
	await mkdir(join(tree, "docs"), { recursive: true });
	await mkdir(outside);
	await writeFile(join(tree, "docs", "decisions.md"), DECISIONS);
	await writeFile(join(outside, "decisions.md"), DECISIONS);
	return { tree: { commit: SHA, folder: tree }, outside };
}

/** The code and the message of the refusal of each of `paths` in `tree`, as `copiedText` throws it. */
function refusals(tree: CopiedTree, paths: readonly string[]): string[] {
	return paths.map((path) => {
		const error = thrown(() => copiedText(tree, path));
		return `${error.code} ${error.message}`;
	});
}

test("copiedText gives the text of a regular file of the copy's tree", async (t) => {
	const { tree } = await copiedFixture(t);
	assert.equal(copiedText(tree, "docs/decisions.md"), DECISIONS);
});

// T-01: a path the tree does not hold is an expected absence; a file where a folder of the path should be is one too.
test("copiedText gives undefined for a path the copy's tree does not hold: a missing file, a missing folder or a path under a file", async (t) => {
	const { tree } = await copiedFixture(t);
	assert.deepEqual(
		["docs/missing.md", "missing/decisions.md", "docs/decisions.md/more.md"].map((path) => copiedText(tree, path)),
		[undefined, undefined, undefined],
	);
});

// D-230 (2): the copy keeps a link that a job's branch landed, and the text it leads to is no text a review saw, wherever
// the link points.
test("BAD_DATA: copiedText refuses a file that is a symbolic link, to a file inside the tree or outside it, naming the path and the link", async (t) => {
	const { tree, outside } = await copiedFixture(t);
	await symlink("decisions.md", join(tree.folder, "docs", "inside.md"));
	await symlink(join(outside, "decisions.md"), join(tree.folder, "docs", "outside.md"));
	assert.deepEqual(refusals(tree, ["docs/inside.md", "docs/outside.md"]), [
		`BAD_DATA ${tree.folder}/docs/inside.md: expected ${UNLINKED}, got "a symbolic link at docs/inside.md"`,
		`BAD_DATA ${tree.folder}/docs/outside.md: expected ${UNLINKED}, got "a symbolic link at docs/outside.md"`,
	]);
});

// D-230 (2): a linked folder leads every path under it to text no review saw, as a linked file does.
test("BAD_DATA: copiedText refuses a file under a folder that is a symbolic link, inside the tree or outside it, naming the folder's part of the path", async (t) => {
	const { tree, outside } = await copiedFixture(t);
	await symlink("docs", join(tree.folder, "inside"));
	await symlink(outside, join(tree.folder, "docs", "outside"));
	assert.deepEqual(refusals(tree, ["inside/decisions.md", "docs/outside/decisions.md"]), [
		`BAD_DATA ${tree.folder}/inside: expected ${UNLINKED}, got "a symbolic link at inside"`,
		`BAD_DATA ${tree.folder}/docs/outside: expected ${UNLINKED}, got "a symbolic link at docs/outside"`,
	]);
});

// R-169 Decisions: a continuation's ticket path comes from its parent's record, which no check of an argument guards,
// so the read itself keeps every path inside the tree.
test("BAD_DATA: copiedText refuses a path with a .. part and an absolute path, naming it", async (t) => {
	const { tree, outside } = await copiedFixture(t);
	const absolute = join(outside, "decisions.md");
	const expected = "expected a path of the published copy, relative and with no .. part";
	assert.deepEqual(refusals(tree, ["../outside/decisions.md", "docs/../../outside/decisions.md", absolute]), [
		`BAD_DATA ../outside/decisions.md: ${expected}, got "a .. part"`,
		`BAD_DATA docs/../../outside/decisions.md: ${expected}, got "a .. part"`,
		`BAD_DATA ${absolute}: ${expected}, got "an absolute path"`,
	]);
});

test("BAD_DATA: copiedText refuses a folder or a FIFO at the path, which is no regular file", async (t) => {
	const { tree } = await copiedFixture(t);
	const fifo = join(tree.folder, "docs", "pipe");
	execFileSync("mkfifo", [fifo]);
	// A read that opens the FIFO waits for a writer; this one lets such a read end, so the test fails instead of hanging.
	const writer = spawn("sh", ["-c", 'printf x > "$0"', fifo], { stdio: "ignore" });
	t.after(() => writer.kill("SIGKILL"));
	assert.deepEqual(refusals(tree, ["docs", "docs/pipe"]), [
		`BAD_DATA ${tree.folder}/docs: expected a regular file, got "a folder"`,
		`BAD_DATA ${tree.folder}/docs/pipe: expected a regular file, got "another kind of file"`,
	]);
});
