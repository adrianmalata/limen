// The checks of `limen github doctor` (src/integrations/github-doctor.ts) on the poller's state, root's pin and the
// project's .limen/github, each called on folders in the OS temporary folder with the test's account as the poller.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import {
	checkGithubFolder,
	checkPin,
	checkPollerState,
	checkPollLock,
	checkProjectState,
} from "../../src/integrations/github-doctor.ts";
import { withLock } from "../../src/lock.ts";

const REPO = "acme/widget";
const LABEL = "project p";

/**
 * A seat in a new temporary folder: a project bound to `REPO` with its `.limen/github` at 2750, the root of the
 * poller's state at 0710, and the project's folder of that state (not made), named by the SHA-256 of its root.
 */
async function seat(t: TestContext) {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-doctor-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const project = join(parent, "project");
	const state = join(parent, "state");
	await mkdir(join(project, ".limen/github"), { recursive: true });
	await chmod(join(project, ".limen/github"), 0o2750);
	const binding = { repo: REPO, coordinator: "coord:p1", user: "worker", connectedAt: "2026-11-19T00:00:00Z" };
	await writeFile(join(project, ".limen/github/binding.json"), JSON.stringify(binding));
	await mkdir(state);
	await chmod(state, 0o710);
	const folder = join(state, createHash("sha256").update(project).digest("hex"));
	return { project, state, folder };
}

/** The project's folder of the poller's state as the setup makes it, 0750, with root's pin of `repo`. */
async function pinned(folder: string, repo: string): Promise<void> {
	await mkdir(folder, { recursive: true });
	await chmod(folder, 0o750);
	await writeFile(join(folder, "repo"), `${repo}\n`, { mode: 0o640 });
}

/** A doctor over the state root `state` whose poller and limen-github group are the test's account, and its lines. */
function doctor(state: string) {
	const lines: Array<readonly [boolean, string]> = [];
	const report = (ok: boolean, label: string) => {
		lines.push([ok, label]);
	};
	return {
		lines,
		doctor: { seat: { state }, report, pollerUid: process.getuid?.() ?? -1, gid: process.getgid?.() ?? -1 },
	};
}

// R-057 Decision 3: the group traverses the state's root to its project's folder and lists no other project's.
test("the private poller state line passes a root of the state at 0710 or 0700 and asks to repair one at 0750", async (t) => {
	const { state } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	for (const mode of [0o710, 0o700, 0o750]) {
		await chmod(state, mode);
		await checkPollerState(checks);
	}
	assert.deepEqual(lines, [
		[true, "private poller state"],
		[true, "private poller state"],
		[false, "private poller state"],
	]);
});

// A-062: the poller writes nothing in the project, so connect leaves .limen/github writable by its owner alone.
test("the .limen/github line passes the folder at 2750 and asks to repair one its group may write", async (t) => {
	const { project, state } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	await checkGithubFolder(checks, project, LABEL);
	await chmod(join(project, ".limen/github"), 0o2770);
	await checkGithubFolder(checks, project, LABEL);
	const label = `${LABEL} .limen/github not writable by the limen-github group`;
	assert.deepEqual(lines, [
		[true, label],
		[false, label],
	]);
});

// D-170: the poller polls a project only when root's pin names the repository its binding names.
test("the pin line passes root's pin of the binding's repository and asks to repair a missing pin and another repository", async (t) => {
	const { project, state, folder } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	await checkPin(checks, project, LABEL);
	await pinned(folder, REPO);
	await checkPin(checks, project, LABEL);
	await pinned(folder, "acme/other");
	await checkPin(checks, project, LABEL);
	const label = `${LABEL} root's pin of its repository`;
	assert.deepEqual(lines, [
		[false, label],
		[true, label],
		[false, label],
	]);
});

// D-164: the group reads a project's folder and its readable copies, and the poller's private claims stay its own.
test("the state folder line passes the setup's 0750 with claims at 0700 and readable copies at 0750, and asks to repair a folder at 0700", async (t) => {
	const { project, state, folder } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	await pinned(folder, REPO);
	await checkProjectState(checks, project, LABEL);
	await mkdir(join(folder, "claims"), { mode: 0o700 });
	await mkdir(join(folder, "readable"));
	await chmod(join(folder, "readable"), 0o750);
	await checkProjectState(checks, project, LABEL);
	await chmod(folder, 0o700);
	await checkProjectState(checks, project, LABEL);
	const label = `${LABEL} folder of the poller's state`;
	assert.deepEqual(lines, [
		[true, label],
		[true, label],
		[false, label],
	]);
});

// A-018, R-057 Decision 5: an abandoned lock heals at the next poll, so it is an OK line that names it, not a repair.
test("the poll lock line is OK for a free lock, a live poller's and an abandoned one, and names which", async (t) => {
	const { project, state, folder } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	await pinned(folder, REPO);
	await checkPollLock(checks, project, LABEL);
	await withLock({ file: join(folder, "poll") }, () => checkPollLock(checks, project, LABEL));
	const dead = { pid: 999_999_999, born: "1", token: "a".repeat(32), since: "2026-11-20T00:00:00.000Z" };
	await writeFile(join(folder, "poll.lock"), `${JSON.stringify(dead)}\n`);
	await checkPollLock(checks, project, LABEL);
	assert.deepEqual(lines, [
		[true, `${LABEL} poll lock: free`],
		[true, `${LABEL} poll lock: held by a live poller (pid ${process.pid})`],
		[true, `${LABEL} poll lock: abandoned by pid 999999999, which the next poll takes over`],
	]);
});
