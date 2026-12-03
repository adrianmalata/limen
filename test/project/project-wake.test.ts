// src/project/project-wake.ts on fixture projects: the writer of a project's wake, once per kind and commit, its
// folders taken only as folders and its file only as a regular file (R-052 Decision 8), the reader the coordinator's
// hook lists them with, the header of the hold wake, computed from git alone (R-134 Change 4), and the header of the
// check wake, from the check's record and the repository file beside the copy (R-122 Change 3).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	leaveProjectWake,
	projectWakeHeader,
	projectWakes,
	projectWakesFolder,
} from "../../src/project/project-wake.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { withEnvironment } from "../environment.ts";
import { git, repository } from "../plant.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";

/** A project folder in the OS temporary folder, removed after the test. */
async function project(t: TestContext): Promise<string> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-project-wake-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await mkdir(join(root, ".limen"), { recursive: true });
	return root;
}

test("a project's wake is left once per kind and commit, its kind and full commit in a regular file of its folder", async (t) => {
	const root = await project(t);
	const left = [await leaveProjectWake(root, "hold", SHA), await leaveProjectWake(root, "hold", SHA)];
	const folder = join(projectWakesFolder(root), `hold-${SHA.slice(0, 12)}`);
	assert.deepEqual(
		[left, await readdir(projectWakesFolder(root)), await readFile(join(folder, "wake"), "utf8")],
		[[true, false], [`hold-${SHA.slice(0, 12)}`], `hold ${SHA}\n`],
	);
	assert.ok((await lstat(join(folder, "wake"))).isFile());
});

// R-052 Decision 8: a job can write `.limen/`, so a link there would lead the writer out of the project.
test("a symbolic link at the folder of the project's wakes is refused with BAD_DATA, and nothing is written through it", async (t) => {
	const root = await project(t);
	const elsewhere = join(root, "..", "elsewhere");
	await mkdir(elsewhere);
	await symlink(elsewhere, projectWakesFolder(root));
	await assert.rejects(
		leaveProjectWake(root, "hold", SHA),
		(error) => error instanceof LimenError && error.code === "BAD_DATA",
	);
	assert.deepEqual(await readdir(elsewhere), []);
});

test("the reader gives each wake by its folder, kind and commit, and names an entry that is a link or holds another commit", async (t) => {
	const root = await project(t);
	await leaveProjectWake(root, "hold", SHA);
	const folder = projectWakesFolder(root);
	const other = "fedcba9876543210fedcba9876543210fedcba98";
	await mkdir(join(folder, `hold-${other.slice(0, 12)}`));
	await writeFile(join(folder, `hold-${other.slice(0, 12)}`, "wake"), `hold ${SHA}\n`);
	await symlink(join(folder, `hold-${SHA.slice(0, 12)}`), join(folder, "hold-aaaaaaaaaaaa"));
	const found = projectWakes(root);
	assert.deepEqual(
		[found.wakes, found.damaged.map((line) => line.slice(folder.length + 1))],
		[
			[{ folder: join(folder, `hold-${SHA.slice(0, 12)}`), kind: "hold", sha: SHA }],
			[
				"hold-aaaaaaaaaaaa: a symbolic link, not a folder",
				`hold-${other.slice(0, 12)}: its wake names no kind and commit of the folder's name`,
			],
		],
	);
});

test("a project with no folder of wakes has none, and the reader writes nothing", async (t) => {
	const root = await project(t);
	assert.deepEqual([projectWakes(root), existsSync(projectWakesFolder(root))], [{ wakes: [], damaged: [] }, false]);
});

// R-134 Change 4: the header comes from git alone: the held commit, its branch, its commits not on main, the command.
test("the hold wake's header names the held commit, its branch, its commits not on main and the replay command", async (t) => {
	const root = await project(t);
	await repository(root);
	const copy = git(root, "rev-parse", "HEAD");
	git(root, "commit", "-q", "--allow-empty", "-m", "uncovered U");
	const held = git(root, "rev-parse", "HEAD");
	git(root, "commit", "-q", "--allow-empty", "-m", "covered B");
	const branch = `limen/held/${held.slice(0, 12)}`;
	git(root, "branch", branch);
	git(root, "reset", "-q", "--hard", copy);
	const folder = join(projectWakesFolder(root), `hold-${held.slice(0, 12)}`);
	assert.equal(
		projectWakeHeader(root, { folder, kind: "hold", sha: held }),
		[
			`Limen held commit ${held.slice(0, 12)}, which held the publication of main: main went back to the published commit, and ${branch} holds 2 commits that main does not.`,
			`Run limen replay ${branch} to put its covered commits back on main; the uncovered change becomes a ticket or is dropped.`,
		].join("\n"),
	);
});

test("the hold wake has no header once a person deleted its held branch", async (t) => {
	const root = await project(t);
	await repository(root);
	const held = git(root, "rev-parse", "HEAD");
	const folder = join(projectWakesFolder(root), `hold-${held.slice(0, 12)}`);
	assert.equal(projectWakeHeader(root, { folder, kind: "hold", sha: held }), undefined);
});

/** The record of `SHA` in the project at `root`, where the seat sweep's checks step writes it (R-122 Change 2). */
const recordPath = (root: string) => join(root, ".limen", "checks", SHA);

/**
 * The project at `root` as the seat sweep's checks step leaves a failed commit: the record of `SHA` with two failed
 * runs, the owner channel's repository file `example/repo` beside its copy in a folder of copies of the test; the
 * repository file's path and the wake's folder.
 */
async function failedCheck(t: TestContext, root: string): Promise<{ readonly file: string; readonly folder: string }> {
	const copies = join(root, "..", "copies");
	await mkdir(copies);
	withEnvironment(t, { LIMEN_COPY_ROOT: copies });
	const file = copyLayout(root, copies).state.replace(/\.state$/, ".repository");
	await writeFile(file, `${JSON.stringify({ version: 1, project: "repo", repository: "example/repo" })}\n`);
	await mkdir(join(root, ".limen", "checks"));
	const record = { version: 1, sha: SHA, at: "2026-12-03T01:00:00.000Z", failed: 2 };
	await writeFile(recordPath(root), `${JSON.stringify(record)}\n`);
	return { file, folder: join(projectWakesFolder(root), `check-${SHA.slice(0, 12)}`) };
}

// R-122 Change 3, Decision 5: the header holds Limen's validated fields alone and the URL Limen builds.
test("the check wake's header names the commit, its failed runs, its checks page from the repository file, and a fix ticket", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	assert.equal(
		projectWakeHeader(root, { folder, kind: "check", sha: SHA }),
		`check runs failed on the published main ${SHA.slice(0, 12)}: 2 failed; https://github.com/example/repo/commit/${SHA}/checks; open a fix ticket`,
	);
});

test("the check wake has no header while its record is damaged", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	await writeFile(recordPath(root), '{"version":1}\n');
	assert.equal(projectWakeHeader(root, { folder, kind: "check", sha: SHA }), undefined);
});

test("the check wake has no header while the repository file beside the copy is damaged", async (t) => {
	const root = await project(t);
	const { file, folder } = await failedCheck(t, root);
	await writeFile(file, "not json\n");
	assert.equal(projectWakeHeader(root, { folder, kind: "check", sha: SHA }), undefined);
});

// R-052 Decision 8: a job can write `.limen/`, so a link in place of the record is no record.
test("the check wake has no header while its record is a symbolic link to a record elsewhere", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	const elsewhere = join(root, "..", "elsewhere");
	await writeFile(elsewhere, await readFile(recordPath(root), "utf8"));
	await rm(recordPath(root));
	await symlink(elsewhere, recordPath(root));
	assert.equal(projectWakeHeader(root, { folder, kind: "check", sha: SHA }), undefined);
});
