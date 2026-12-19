// src/runtime/coordinator-registration.ts: the one read of a project's registered coordinator, which gives the live
// registration and nothing for a gone one, none or a damaged one's typed error (A-033), the one function that says
// whether the caller is that coordinator (gate 2 §2, A-061), with its table, and the write of a session id into it.
import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { withLock } from "../../src/lock.ts";
import { LimenError } from "../../src/outcome.ts";
import { platform } from "../../src/platform/platform.ts";
import {
	addCoordinatorSession,
	liveRegistration,
	registeredCoordinator,
	registrationFile,
} from "../../src/runtime/coordinator-registration.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { withEnvironment, withoutClock } from "../environment.ts";
import { fakeCgroup, OTHER_BOOT } from "../test-project.ts";

/** A pid above every Linux pid_max, so no process ever has it. */
const GONE_PID = 999_999_999;
const STARTED_AT = "2026-12-02T01:00:00.000Z";

/** A project folder in the OS temporary folder, removed after `t`. */
async function project(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-registration-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

/** Writes `record` as the registration of the project at `root`. */
async function register(root: string, record: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(join(root, ".limen"), { recursive: true });
	await writeFile(registrationFile(root), `${JSON.stringify(record)}\n`);
}

/** This process as a registration names it: its pid, its start time in clock ticks and, when known, its boot. */
async function ownProcess(): Promise<{ readonly pid: number; readonly born: string; readonly bootId?: string }> {
	const own = await platform.processInfo(process.pid);
	assert.equal(own.kind, "present");
	const bootId = platform.bootId();
	return {
		pid: process.pid,
		born: own.kind === "present" ? own.process.born : "",
		...(bootId === undefined ? {} : { bootId }),
	};
}

test("the read gives the registration whose process lives, with every field it holds", async (t) => {
	const root = await project(t);
	const record = { root, ...(await ownProcess()), startedAt: STARTED_AT, pane: "pane-7" };
	await register(root, record);
	assert.deepEqual(await liveRegistration(root), record);
});

test("the read gives nothing for a registration whose pid no process has", async (t) => {
	const root = await project(t);
	await register(root, { root, pid: GONE_PID, born: "1", startedAt: STARTED_AT });
	assert.equal(await liveRegistration(root), undefined);
});

// A-017: a reboot ends the coordinator, so a pid and start time that match a live process of this boot do not count.
test("the read gives nothing for a registration written on another boot", async (t) => {
	const root = await project(t);
	await register(root, { root, ...(await ownProcess()), bootId: OTHER_BOOT, startedAt: STARTED_AT });
	assert.equal(await liveRegistration(root), undefined);
});

test("the read gives nothing for a project with no registration", async (t) => {
	assert.equal(await liveRegistration(await project(t)), undefined);
});

// T-01: a damaged registration is no registration Limen wrote, so the read names it instead of guessing.
test("BAD_DATA: the read of a registration that is no registration throws its typed error, naming the file and the field", async (t) => {
	const root = await project(t);
	await register(root, { root, pid: process.pid, startedAt: "yesterday" });
	await assert.rejects(
		liveRegistration(root),
		(error) =>
			error instanceof LimenError &&
			error.code === "BAD_DATA" &&
			error.message.startsWith(`${registrationFile(root)}: startedAt: expected`),
	);
});

/** The cgroup of a process of the account's own login session, no job's scope. */
const OUTSIDE_JOBS = `/user.slice/user-${process.getuid?.() ?? 0}.slice/session-tests.scope`;
/** The cgroup of a process in the scope of a job. */
const IN_JOB = fakeCgroup(jobScope("2026-12-02-runner-5e6f7a8b"));

/** A project whose registration names this process, the coordinator itself, which runs in the cgroup `cgroup`. */
async function registeredHere(t: TestContext, cgroup = OUTSIDE_JOBS): Promise<string> {
	withEnvironment(t, { LIMEN_CGROUP: cgroup });
	const root = await project(t);
	await register(root, { root, ...(await ownProcess()), startedAt: STARTED_AT, pane: "pane-7" });
	return root;
}

/** The message of the refusal `found`, which must be a NOT_COORDINATOR refusal, exit code 1, with no next. */
function refusalOf(found: unknown): string {
	assert.ok(found instanceof LimenError, `a refusal, not ${JSON.stringify(found)}`);
	assert.deepEqual([found.class, found.code, found.next], ["refused", "NOT_COORDINATOR", null]);
	return found.message;
}

test("the function refuses the caller of a project with no registration, naming that none is live and the start tool", async (t) => {
	withEnvironment(t, { LIMEN_CGROUP: OUTSIDE_JOBS });
	const root = await project(t);
	const message = refusalOf(await registeredCoordinator(root));
	assert.match(message, /has no live registered coordinator/);
	assert.ok(message.includes(`node /opt/limen/seat/coordinator.ts start ${root}`), message);
});

test("the function refuses the caller of a project whose registration names a process that is gone", async (t) => {
	withEnvironment(t, { LIMEN_CGROUP: OUTSIDE_JOBS });
	const root = await project(t);
	await register(root, { root, pid: GONE_PID, born: "1", startedAt: STARTED_AT });
	assert.match(refusalOf(await registeredCoordinator(root)), /has no live registered coordinator/);
});

// A-061: a job may descend from the coordinator while its spawn runs, so the scope decides before the ancestry.
test("the function refuses the registered coordinator itself when it runs in a job's scope, naming that scope", async (t) => {
	const root = await registeredHere(t, IN_JOB);
	const message = refusalOf(await registeredCoordinator(root));
	assert.ok(message.includes(`runs in the scope ${jobScope("2026-12-02-runner-5e6f7a8b")} of a job`), message);
});

/** A live process that is no ancestor of this one: a child that sleeps until the test ends. */
async function sibling(t: TestContext): Promise<ChildProcess> {
	const child = spawn("sleep", ["60"], { stdio: "ignore" });
	t.after(() => {
		child.kill("SIGKILL");
	});
	await new Promise((resolve) => child.once("spawn", resolve));
	return child;
}

test("the function refuses a caller that does not descend from the registered process, naming its pid", async (t) => {
	withEnvironment(t, { LIMEN_CGROUP: OUTSIDE_JOBS });
	const root = await project(t);
	const { pid = 0 } = await sibling(t);
	const own = await platform.processInfo(pid);
	assert.equal(own.kind, "present");
	const born = own.kind === "present" ? own.process.born : "";
	await register(root, { root, pid, born, startedAt: STARTED_AT });
	const message = refusalOf(await registeredCoordinator(root));
	assert.ok(message.includes(`does not descend from the registered coordinator of ${root}, pid ${pid}`), message);
});

test("the function gives the registration to the registered coordinator itself", async (t) => {
	const root = await registeredHere(t);
	const found = await registeredCoordinator(root);
	assert.ok(!(found instanceof LimenError), found instanceof LimenError ? found.message : "");
	assert.deepEqual([found.pid, found.pane], [process.pid, "pane-7"]);
});

const MODULE = fileURLToPath(new URL("../../src/runtime/coordinator-registration.ts", import.meta.url));
const PLATFORM = fileURLToPath(new URL("../../src/platform/platform.ts", import.meta.url));

// The coordinator's commands run in its bash tool, below Pi, below the start tool's registered process.
test("the function holds for a grandchild of the registered coordinator, a process two links below it", async (t) => {
	const root = await registeredHere(t);
	const probe = join(root, "probe.mjs");
	const lines = [
		`const { registeredCoordinator } = await import(${JSON.stringify(MODULE)});`,
		`const { platform } = await import(${JSON.stringify(PLATFORM)});`,
		`const found = await registeredCoordinator(${JSON.stringify(root)});`,
		"const parent = await platform.processInfo(process.ppid);",
		'const grandparent = parent.kind === "present" ? parent.process.ppid : null;',
		"console.log(JSON.stringify({ grandparent, code: found.code ?? null, registered: found.pid ?? null }));",
	];
	await writeFile(probe, `${lines.join("\n")}\n`);
	// The shell stays the probe's parent: it runs the probe and then its own `exit`, so it never execs into it.
	const run = spawnSync("sh", ["-c", '"$1" "$2"; exit $?', "sh", process.execPath, probe], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(JSON.parse(run.stdout), { grandparent: process.pid, code: null, registered: process.pid });
});

// R-131 review round 1, finding 8: every reader refuses the whole registration for one session id that is no Pi
// session id, so the one writer checks it first; while another process holds the registration's lock, a check made
// only under that lock would end in LOCK_TIMEOUT instead, here at once with the clock's BAD_DATA, since this process's
// clock does not read (`withoutClock`, R-266).
test("BAD_DATA: adding a session id that is no Pi session id refuses before the registration's lock and writes nothing", async (t) => {
	const root = await registeredHere(t);
	withoutClock(t, root);
	const before = await readFile(registrationFile(root), "utf8");
	await withLock({ file: registrationFile(root) }, () =>
		assert.rejects(
			addCoordinatorSession(root, "../not a session"),
			(error) =>
				error instanceof LimenError &&
				error.code === "BAD_DATA" &&
				error.message.startsWith(`${registrationFile(root)}: sessions: expected a Pi session id`),
		),
	);
	assert.equal(await readFile(registrationFile(root), "utf8"), before);
});
