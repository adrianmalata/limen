// src/runtime/owner-step.ts on fixture repositories: the seat sweep's move of each commit a land-owner record names into
// the agents' `main`, its wait while a job runs, the records that wait and why, and its refusals before anything moves
// (D-182 (3), R-135 Change 3).
import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { ownerStep } from "../../src/runtime/owner-step.ts";
import { withEnvironment } from "../environment.ts";
import { git, own, repository, writeRecord } from "../test-project.ts";

const AT = "2026-12-03T10:00:00.000Z";
const LATER = "2026-12-03T11:00:00.000Z";
const LIMITS = ".agents/limen/limits.json";

/** A project with one commit on `main`, its folder of copies (LIMEN_COPY_ROOT) and its `.limen/jobs`. */
type Project = { readonly root: string; readonly copies: string };

async function project(t: TestContext): Promise<Project> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-owner-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	const copies = join(parent, "copies");
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, LIMEN_HOME: join(parent, "home") });
	await repository(root);
	await mkdir(join(root, ".limen", "jobs"), { recursive: true });
	await mkdir(copies);
	return { root, copies };
}

/** A commit of `files` on the checked-out branch of `root`; its id. */
async function commitFiles(root: string, files: Readonly<Record<string, string>>, message: string): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", path);
	}
	git(root, "commit", "-q", "-m", message);
	return git(root, "rev-parse", "HEAD");
}

/** An owner change as the coordinator prepares one: a commit of `files` on `limen/owner/<name>` from `start`; its id. */
async function ownerChange(
	root: string,
	name: string,
	files: Readonly<Record<string, string>>,
	start = "main",
): Promise<string> {
	git(root, "checkout", "-q", "-b", `limen/owner/${name}`, start);
	const sha = await commitFiles(root, files, `owner change ${name}`);
	git(root, "checkout", "-q", "main");
	return sha;
}

/** The land-owner record of `sha` beside the project's copy, as the owner channel's action writes it, recorded at `at`. */
async function record(p: Project, sha: string, at = AT): Promise<void> {
	const folder = copyLayout(p.root, p.copies).state.replace(/\.state$/, ".owner");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, sha), `${JSON.stringify({ version: 1, project: "repo", sha, at })}\n`);
}

/** The sweep's output that the step writes into, as lines. */
function output(): {
	readonly lines: string[];
	readonly out: { line: (text: string) => void; diagnostic: () => void };
} {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

const main = (root: string) => git(root, "rev-parse", "main");

/** Whether `promise` rejects with the code `code` and a message that holds `words`. */
async function rejectsWith(promise: Promise<unknown>, code: string, words = ""): Promise<void> {
	await assert.rejects(
		promise,
		(error) => error instanceof LimenError && error.code === code && error.message.includes(words),
	);
}

// §7 D3, R-135 Decision 8: an owner change moves main only when no job of the project runs.
test("the owner step waits while a job of the project runs, with a line in the sweep's output, and nothing moves", async (t) => {
	const p = await project(t);
	const before = main(p.root);
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" });
	await record(p, sha);
	const id = "2026-12-03-running-0001";
	await writeRecord(join(p.root, ".limen", "jobs", id), { state: "running", identity: await own(), startedAt: AT });
	const { lines, out } = output();
	await ownerStep(p.root, out);
	assert.deepEqual(
		[main(p.root), lines],
		[before, [`kept the owner change ${sha.slice(0, 12)} in ${p.root} for the next sweep: job ${id} runs`]],
	);
});

test("OWNER_CONFLICT: a recorded owner change whose merge onto main conflicts fails the owner step, naming the file, and nothing moves", async (t) => {
	const p = await project(t);
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: '{"modules":{}}\n' });
	const moved = await commitFiles(p.root, { [LIMITS]: "{}\n" }, "another owner change on main");
	await record(p, sha);
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_CONFLICT", `conflicts in ${LIMITS}`);
	assert.deepEqual([main(p.root), git(p.root, "status", "--porcelain")], [moved, ""]);
});

// R-135 Decision 1: the commit's parent must be on main, so a merge brings that commit and nothing a job wrote.
test("OWNER_OFF_MAIN: a recorded owner change whose parent main does not hold fails the owner step, and nothing moves", async (t) => {
	const p = await project(t);
	const before = main(p.root);
	git(p.root, "checkout", "-q", "-b", "limen/job-1");
	const off = await commitFiles(p.root, { "src/a.ts": "a\n" }, "a job's commit main does not hold");
	git(p.root, "checkout", "-q", "main");
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" }, off);
	await record(p, sha);
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_OFF_MAIN", `its parent ${off.slice(0, 12)} is not on main`);
	assert.equal(main(p.root), before);
});

test("OWNER_COMMIT_MISSING: a land-owner record of a commit the checkout lacks fails the owner step, and nothing moves", async (t) => {
	const p = await project(t);
	const before = main(p.root);
	await record(p, "0123456789abcdef0123456789abcdef01234567");
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_COMMIT_MISSING", "holds no commit 0123456789ab");
	assert.equal(main(p.root), before);
});

// R-135 Change 3: a record that waits does not hold back the owner's later decisions.
test("the owner step brings a later recorded owner change into main though an earlier one waits on a conflict", async (t) => {
	const p = await project(t);
	const waits = await ownerChange(p.root, "limits", { [LIMITS]: '{"modules":{}}\n' });
	await commitFiles(p.root, { [LIMITS]: "{}\n" }, "another owner change on main");
	const later = await ownerChange(p.root, "style", { ".agents/limen/styleguide.md": "- short\n" });
	await record(p, waits, AT);
	await record(p, later, LATER);
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_CONFLICT");
	assert.equal(main(p.root), later);
});

// A failure's remedy repairs it (R-133 Decision 12): the coordinator's change prepared again on main ends the wait.
test("a recorded owner change waits no more once a newer record's commit on main changes every file it changes", async (t) => {
	const p = await project(t);
	const waits = await ownerChange(p.root, "limits", { [LIMITS]: '{"modules":{}}\n' });
	await commitFiles(p.root, { [LIMITS]: "{}\n" }, "another owner change on main");
	const again = await ownerChange(p.root, "limits-again", { [LIMITS]: '{"modules":{"group":false}}\n' });
	await record(p, waits, AT);
	await record(p, again, LATER);
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_CONFLICT");
	const { lines, out } = output();
	await ownerStep(p.root, out);
	assert.deepEqual([main(p.root), lines], [again, []]);
});

/** Two land-owner records of one change, as two commits of the same files from `main`, the second recorded later. */
async function sameChangeTwice(p: Project): Promise<{ readonly first: string; readonly same: string }> {
	const first = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" });
	const same = await ownerChange(p.root, "limits-again", { [LIMITS]: "{}\n" });
	await record(p, first, AT);
	await record(p, same, LATER);
	return { first, same };
}

// R-135 Decision 12 (F1): a merge that changes nothing would hold publication, since no rule covers it.
test("the owner step brings nothing into main for a recorded owner change whose change main has already, and says so", async (t) => {
	const p = await project(t);
	const { first, same } = await sameChangeTwice(p);
	const { lines, out } = output();
	await ownerStep(p.root, out);
	assert.deepEqual(
		[main(p.root), lines],
		[
			first,
			[
				`brought the owner change ${first.slice(0, 12)} into main of ${p.root} by fast-forward`,
				`main of ${p.root} has each file the owner change ${same.slice(0, 12)} changes as it has it already, so nothing moves`,
			],
		],
	);
});

// T-28 (3): run again, the step does nothing for a record whose change main has.
test("a recorded owner change whose change main has already needs nothing at the next owner step, which moves nothing and says nothing", async (t) => {
	const p = await project(t);
	const { first } = await sameChangeTwice(p);
	await ownerStep(p.root, output().out);
	const { lines, out } = output();
	await ownerStep(p.root, out);
	assert.deepEqual([main(p.root), lines], [first, []]);
});

// T-22 (1): the one mover of main refuses uncommitted work on a path the move changes before anything moves.
test("OWNER_UNCOMMITTED: an uncommitted change of the owner file the move changes fails the owner step, and nothing moves", async (t) => {
	const p = await project(t);
	const before = main(p.root);
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" });
	await record(p, sha);
	await mkdir(join(p.root, ".agents", "limen"), { recursive: true });
	await writeFile(join(p.root, LIMITS), "the coordinator's own\n");
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_UNCOMMITTED", LIMITS);
	assert.deepEqual([main(p.root), await readFile(join(p.root, LIMITS), "utf8")], [before, "the coordinator's own\n"]);
});

// R-134 Decision 7: a move of main takes the branch HEAD names, so HEAD must be main.
test("OWNER_NOT_ON_MAIN: a checkout whose HEAD is another branch fails the owner step, and no branch moves", async (t) => {
	const p = await project(t);
	const before = main(p.root);
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" });
	await record(p, sha);
	git(p.root, "checkout", "-q", "-b", "elsewhere");
	await rejectsWith(ownerStep(p.root, output().out), "OWNER_NOT_ON_MAIN");
	assert.deepEqual([main(p.root), git(p.root, "rev-parse", "elsewhere")], [before, before]);
});

// R-135 Decision 7: a hook that edits the tree or the message would make the merge more than the owner change.
test("the owner step's merge runs no hook of the project, so its message is its own with the one land-owner trailer", async (t) => {
	const p = await project(t);
	const sha = await ownerChange(p.root, "limits", { [LIMITS]: "{}\n" });
	await commitFiles(p.root, { "src/a.ts": "a\n" }, "a land on main");
	await record(p, sha);
	for (const hook of ["pre-commit", "prepare-commit-msg", "commit-msg"]) {
		const path = join(p.root, ".git", "hooks", hook);
		await writeFile(path, "#!/bin/sh\necho 'Limen-Command: land nothing' >> \"$1\"\nexit 1\n");
		await chmod(path, 0o755);
	}
	await ownerStep(p.root, output().out);
	assert.equal(
		git(p.root, "log", "-1", "--format=%B", "main"),
		`Land owner change ${sha.slice(0, 12)}\n\nLimen-Command: land-owner ${sha}`,
	);
});
