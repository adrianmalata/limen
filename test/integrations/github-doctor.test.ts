// The checks of `limen github doctor` (src/integrations/github-doctor.ts), each on a seat in a temporary folder.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmod, lstat, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { githubUnitFiles } from "../../seat/units.ts";
import {
	checkAlternateNode,
	checkGithubFolder,
	checkPin,
	checkPollerSettings,
	checkPollerState,
	checkPollLock,
	checkProjectState,
	checkRegisteredCoordinator,
	checkRootNode,
	githubDoctor,
	pollerServiceText,
} from "../../src/integrations/github-doctor.ts";
import { withLock } from "../../src/lock.ts";
import { failureOf } from "../../src/outcome.ts";
import { NODE_MAJOR } from "../../src/platform/requirements.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { hasCode } from "../../src/system-error.ts";
import { doctorSeat, SEAT_SUDOERS } from "../doctor-seat.ts";
import { teardown, withEnvironment } from "../environment.ts";
import { own, testProject } from "../test-project.ts";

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
	const binding = { repo: REPO, user: "worker", connectedAt: "2026-11-19T00:00:00Z" };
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

/** Root's release tree of Node below the folder that stands for `/`, as phase 4 of docs/seat/agent-setup.md installs it. */
const NODE_TREE = "opt/node-v26.15.0-linux-x64";
const NODE_ROW = `root-owned Node ${NODE_MAJOR} or newer interpreter`;
const ALTERNATE_ROW = "alternate Node path is not worker-controlled";

/**
 * Root's Node as phase 4 of docs/seat/agent-setup.md lays it out (A-111), in a new temporary folder that stands for
 * `/`: the tree's `bin/node`, which prints the version `version`, and `/usr/bin/node` and `/usr/local/bin/node`, links
 * to it, every folder at 0755. The test's account stands for root's (LIMEN_ROOT_UID) and the folder for `/`, where the
 * walk of root's Node stops (LIMEN_NODE_TOP), the knobs the module of root ownership reads in test mode (R-228).
 */
async function nodeLayout(t: TestContext, version: string) {
	const top = await realpath(await mkdtemp(join(tmpdir(), "limen-doctor-node-")));
	t.after(() => rm(top, { recursive: true, force: true }));
	const folders = ["opt", NODE_TREE, `${NODE_TREE}/bin`, "usr", "usr/bin", "usr/local", "usr/local/bin"];
	for (const folder of folders) {
		await mkdir(join(top, folder));
		await chmod(join(top, folder), 0o755);
	}
	const binary = join(top, NODE_TREE, "bin/node");
	await writeFile(binary, `#!/bin/sh\necho ${version}\n`);
	await chmod(binary, 0o755);
	const seat = { node: join(top, "usr/bin/node"), alternateNode: join(top, "usr/local/bin/node") };
	await symlink(binary, seat.node);
	await symlink(binary, seat.alternateNode);
	withEnvironment(t, { LIMEN_ROOT_UID: String(process.getuid?.() ?? -1), LIMEN_NODE_TOP: top });
	return { top, binary, seat };
}

/** The rows of root's Node and of the alternate Node on the layout `layout`. */
async function nodeRows(layout: Awaited<ReturnType<typeof nodeLayout>>) {
	const lines: Array<readonly [boolean, string]> = [];
	const report = (ok: boolean, label: string) => {
		lines.push([ok, label]);
	};
	await checkRootNode({ seat: layout.seat, report });
	await checkAlternateNode({ seat: layout.seat, report });
	return lines;
}

// A-111: since step 7.11 root's Node on the seat is phase 4's release tree, and /usr/bin/node a link into it.
test("the Node line passes root's link into root's release tree of a Node of major NODE_MAJOR or newer", async (t) => {
	const layout = await nodeLayout(t, `${NODE_MAJOR}.0.0`);
	const rows: boolean[] = [];
	for (const version of [`${NODE_MAJOR}.0.0`, `${NODE_MAJOR + 2}.15.0`]) {
		await writeFile(layout.binary, `#!/bin/sh\necho ${version}\n`);
		const [node] = await nodeRows(layout);
		rows.push(node?.[0] === true && node[1] === NODE_ROW);
	}
	assert.deepEqual(rows, [true, true]);
});

test("the Node line asks to repair a Node of a major below NODE_MAJOR behind the same link", async (t) => {
	const [node] = await nodeRows(await nodeLayout(t, `${NODE_MAJOR - 1}.9.0`));
	assert.deepEqual(node, [false, NODE_ROW]);
});

test("the alternate Node line passes root's link into root's release tree of Node", async (t) => {
	const [, alternate] = await nodeRows(await nodeLayout(t, `${NODE_MAJOR + 2}.15.0`));
	assert.deepEqual(alternate, [true, ALTERNATE_ROW]);
});

// A-111, AC-6: an account that writes the tree could swap the Node the poller runs, and one that writes the link's
// folder could point the link elsewhere.
for (const [what, part] of [
	["a folder of the tree the link names", `${NODE_TREE}/bin`],
	["the folder that holds the link", "usr/bin"],
] as const) {
	test(`the Node line asks to repair a link when ${what} is writable by others`, async (t) => {
		const layout = await nodeLayout(t, `${NODE_MAJOR + 2}.15.0`);
		await chmod(join(layout.top, part), 0o777);
		const [node] = await nodeRows(layout);
		assert.deepEqual(node, [false, NODE_ROW]);
	});
}

// A-111, AC-6: a second link on the way could lie in a folder another account writes, and only the first link's
// folder is judged, so the doctor takes a link only to the real file itself.
test("the Node line asks to repair a link that leads through another link in a folder writable by others", async (t) => {
	const layout = await nodeLayout(t, `${NODE_MAJOR + 2}.15.0`);
	const home = join(layout.top, "home");
	await mkdir(home);
	await chmod(home, 0o777);
	const hop = join(home, "node");
	await symlink(layout.binary, hop);
	await rm(layout.seat.node);
	await symlink(hop, layout.seat.node);
	const [node] = await nodeRows(layout);
	assert.deepEqual(node, [false, NODE_ROW]);
});

// R-057 Decision 3: the group traverses the state's root to its project's folder and lists no other project's.
test("the private poller state line passes a root of the state at 0710 or 0700 and asks to repair one at 0750", async (t) => {
	const { state } = await seat(t);
	// The folders above the fixture are the OS temporary folder's, which everyone may write (/tmp at 1777), so the walk
	// of the folders above the state stops at the fixture's own (R-228 Change 5).
	withEnvironment(t, { LIMEN_ROOT_TOP: dirname(state) });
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

// R-228 Change 2: the doctor reads the top of the walk above the state from the module's knob, `/` on the seat.
test("the private poller state line judges the folders above the state up to LIMEN_ROOT_TOP and none above it", async (t) => {
	const open = await realpath(await mkdtemp(join(tmpdir(), "limen-doctor-open-")));
	t.after(() => rm(open, { recursive: true, force: true }));
	await chmod(open, 0o777);
	const top = join(open, "top");
	const state = join(top, "state");
	await mkdir(state, { recursive: true });
	await chmod(top, 0o755);
	await chmod(state, 0o710);
	withEnvironment(t, { LIMEN_ROOT_TOP: top });
	const { lines, doctor: checks } = doctor(state);
	await checkPollerState(checks);
	await chmod(top, 0o777);
	await checkPollerState(checks);
	assert.deepEqual(lines, [
		[true, "private poller state"],
		[false, "private poller state"],
	]);
});

// R-228 Change 4, T-01: only a missing path is an absence; the doctor read any failure of its stat as a repair.
test("the private poller state line fails with an error of its stat other than a missing path, and writes no line", async (t) => {
	const { state } = await seat(t);
	const parent = dirname(state);
	withEnvironment(t, { LIMEN_ROOT_TOP: parent });
	const { lines, doctor: checks } = doctor(state);
	await chmod(parent, 0o000);
	try {
		await assert.rejects(checkPollerState(checks), { code: "EACCES" });
	} finally {
		await chmod(parent, 0o700);
	}
	assert.deepEqual(lines, []);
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

/** The settings line of a doctor whose limen-github group is the test's group, over the settings file `settings`. */
async function settingsLines(settings: string): Promise<boolean> {
	const lines: boolean[] = [];
	const report = (ok: boolean) => {
		lines.push(ok);
	};
	await checkPollerSettings(
		{ seat: { settings }, report, gid: process.getgid?.() ?? -1 },
		"worker",
		process.getuid?.(),
	);
	return lines[0] ?? false;
}

// T-03: the poller's settings come from root's file alone, so the doctor asks to repair one another account could
// change or one the poller cannot parse.
test("the settings line passes root's file at 0640 that parses, and asks to repair a missing, group-writable or malformed one", async (t) => {
	const { state } = await seat(t);
	const settings = join(state, "poller.json");
	const valid = { version: 1, appId: 7, workerUid: 1001, projectsFile: "/home/worker/.limen/projects" };
	const missing = await settingsLines(settings);
	await writeFile(settings, JSON.stringify(valid), { mode: 0o640 });
	await chmod(settings, 0o640);
	const placed = await settingsLines(settings);
	await chmod(settings, 0o660);
	const writable = await settingsLines(settings);
	await chmod(settings, 0o640);
	await writeFile(settings, JSON.stringify({ ...valid, appId: "7" }));
	const malformed = await settingsLines(settings);
	assert.deepEqual([missing, placed, writable, malformed], [false, true, false, false]);
});

// T-03: an EnvironmentFile= would give the poller settings from a file other than root's settings file.
test("the poller's unit as the setup renders it passes the service check, and the same unit with an EnvironmentFile= does not", () => {
	const service = githubUnitFiles().find(({ file }) => file === "limen-github.service")?.text ?? "";
	const seatPaths = { node: "/usr/bin/node", release: "/opt/limen", poller: "limen-github" };
	const old = service.replace("[Service]\n", "[Service]\nEnvironmentFile=/etc/limen-github/poller.env\n");
	assert.deepEqual([pollerServiceText(service, seatPaths), pollerServiceText(old, seatPaths)], [true, false]);
});

/** The version-1 settings a test writes, root's for the poller's group. */
const VALID = { version: 1, appId: 7, workerUid: 1001, projectsFile: "/home/worker/.limen/projects" };

// Review round 1, finding 4: the doctor took any failure of its lstat of the settings file for a missing file (T-01).
test("the settings line names an error of its read other than a missing file", async (t) => {
	const { state } = await seat(t);
	const notFolder = join(state, "not-a-folder");
	await writeFile(notFolder, "");
	const settings = join(notFolder, "poller.json");
	const read = await lstat(settings).then(
		() => "",
		(error: Error) => error.message,
	);
	const fixes: string[] = [];
	const report = (ok: boolean, _label: string, fix: string) => {
		fixes.push(ok ? "" : fix);
	};
	await checkPollerSettings(
		{ seat: { settings }, report, gid: process.getgid?.() ?? -1 },
		"worker",
		process.getuid?.(),
	);
	assert.match(read, /^ENOTDIR: .*lstat/);
	assert.ok(fixes[0]?.includes(read), fixes[0]);
});

// R-250 review round 1, note 2 (T-02): the doctor took any error with a code for the environment's, so Node's own
// coded error, a defect of the code that makes the call, was a FIX line where it ends the doctor as itself.
test("the settings line fails with Node's own coded error of its read, a defect, as an internal error, and writes no line", async () => {
	const lines: string[] = [];
	const report = (_ok: boolean, label: string) => {
		lines.push(label);
	};
	const settings = "/etc/limen-github/poller\0.json";
	await assert.rejects(
		checkPollerSettings({ seat: { settings }, report, gid: process.getgid?.() ?? -1 }, "worker", process.getuid?.()),
		(error: unknown) => {
			assert.deepEqual([failureOf(error).class, hasCode(error, "ERR_INVALID_ARG_VALUE")], ["internal", true]);
			return true;
		},
	);
	assert.deepEqual(lines, []);
});

/**
 * Stubs, in a new folder `bin` below `parent`, of the system programs a full doctor run calls: the limen-github group
 * is the test's own, `id` names no account's uid, sudo refuses, systemctl answers nothing and getfacl, which the doctor
 * requires on PATH (R-228 note), reads no ACL; the PATH that finds them first.
 */
async function stubbedPath(parent: string): Promise<string> {
	const bin = join(parent, "bin");
	await mkdir(bin);
	const tools = {
		getent: `#!/bin/sh\necho 'limen-github:x:${process.getgid?.() ?? 0}:'\n`,
		id: "#!/bin/sh\necho staff\n",
		sudo: "#!/bin/sh\nexit 1\n",
		systemctl: "#!/bin/sh\nexit 1\n",
		getfacl: "#!/bin/sh\nexit 1\n",
	};
	for (const [name, script] of Object.entries(tools)) {
		await writeFile(join(bin, name), script, { mode: 0o755 });
	}
	return `${bin}:${process.env.PATH ?? ""}`;
}

// Review round 1, finding 3: the doctor read the settings file's owner as root's even in test mode, where the poller
// takes the tests' own account in root's place, so every doctor run there asked to repair a file the poller reads.
test("a full doctor run in test mode passes the settings line for the tests' own settings file, as the poller reads it", async (t) => {
	const { project, state } = await seat(t);
	const parent = join(state, "..");
	const settings = join(state, "poller.json");
	await writeFile(settings, JSON.stringify(VALID), { mode: 0o640 });
	await chmod(settings, 0o640);
	withEnvironment(t, {
		LIMEN_GITHUB_SETTINGS: settings,
		LIMEN_GITHUB_STATE_DIR: state,
		LIMEN_GITHUB_KEY_FILE: join(parent, "app.pem"),
		LIMEN_HOME: parent,
		LIMEN_HERDR: "0",
		PATH: await stubbedPath(parent),
	});
	const lines: string[] = [];
	await assert.rejects(
		githubDoctor(project, { line: (line) => lines.push(line), diagnostic: () => {} }),
		/need repair/,
	);
	assert.ok(lines.includes("OK root's poller settings file"), lines.join("\n"));
});

/**
 * A seat in a new temporary folder (`seat`) with a release of Limen below it, root's alone up to that folder with the
 * test's account as root's (LIMEN_ROOT_UID, LIMEN_ROOT_TOP): its CLI `bin/limen` at 0755 and a package's file below
 * `node_modules/` at 0644, each folder at 0755; the stubs of a full doctor run on the PATH.
 */
async function releaseSeat(t: TestContext) {
	const fixture = await seat(t);
	const parent = dirname(fixture.state);
	const release = join(parent, "opt", "limen");
	for (const folder of ["opt", "opt/limen", "opt/limen/bin", "opt/limen/node_modules", "opt/limen/node_modules/pkg"]) {
		await mkdir(join(parent, folder));
		await chmod(join(parent, folder), 0o755);
	}
	for (const [file, mode] of [
		["bin/limen", 0o755],
		["node_modules/pkg/index.js", 0o644],
	] as const) {
		await writeFile(join(release, file), "#!/bin/sh\n");
		await chmod(join(release, file), mode);
	}
	withEnvironment(t, {
		LIMEN_ROOT_UID: String(process.getuid?.() ?? -1),
		LIMEN_ROOT_TOP: parent,
		LIMEN_HOME: parent,
		LIMEN_HERDR: "0",
		PATH: await stubbedPath(parent),
	});
	return { ...fixture, parent, release };
}

const RELEASE_ROW = "root-owned poller release";

/** The word of the release row, OK or FIX, of a full doctor run over the seat `fixture` with its own paths. */
async function releaseRow(fixture: Awaited<ReturnType<typeof releaseSeat>>): Promise<string | undefined> {
	const { parent } = fixture;
	const seatPaths = {
		release: fixture.release,
		key: join(parent, "app.pem"),
		settings: join(parent, "poller.json"),
		state: fixture.state,
		registry: join(parent, "projects"),
		timer: "limen-github.timer",
		poller: "limen-github",
		node: join(parent, "node"),
		herdr: join(parent, "herdr"),
	};
	const lines: string[] = [];
	await assert.rejects(
		githubDoctor(fixture.project, { line: (line) => lines.push(line), diagnostic: () => {} }, seatPaths),
		/need repair/,
	);
	return lines.find((line) => line.replace(/^\S+ /, "").startsWith(RELEASE_ROW))?.split(" ")[0];
}

// R-228 Change 3: the release is judged by the module's tree walk, which judges a link below the folder at its target,
// as root's seat tools judge theirs, where the doctor refused every link.
test("the release line passes a link below the release to a file of root's and asks to repair one to a file in a folder others may write", async (t) => {
	const fixture = await releaseSeat(t);
	const open = join(fixture.parent, "open");
	await mkdir(open);
	await chmod(open, 0o777);
	await writeFile(join(open, "tool.js"), "export {};\n");
	await chmod(join(open, "tool.js"), 0o644);
	await symlink(join(fixture.release, "bin", "limen"), join(fixture.release, "cli"));
	const kept = await releaseRow(fixture);
	await symlink(join(open, "tool.js"), join(fixture.release, "node_modules", "tool.js"));
	assert.deepEqual([kept, await releaseRow(fixture)], ["OK", "FIX"]);
});

// R-228 Change 3: the tree walk judges every entry of the release, where the doctor skipped node_modules and .git.
test("the release line passes a release root's alone and asks to repair one whose node_modules holds a file its group may write", async (t) => {
	const fixture = await releaseSeat(t);
	const kept = await releaseRow(fixture);
	await chmod(join(fixture.release, "node_modules", "pkg", "index.js"), 0o664);
	assert.deepEqual([kept, await releaseRow(fixture)], ["OK", "FIX"]);
});

// R-131 Change 2: the GitHub module prompts the pane of the project's live registered coordinator, so the doctor reads
// the registration where it asked Herdr for the bound pane's agent status.
test("the coordinator line is OK for a live registration in a Herdr pane, and a repair for none, a gone one and one in no pane", async (t) => {
	const { project, state } = await seat(t);
	const { lines, doctor: checks } = doctor(state);
	const { born, bootId } = await own();
	const live = {
		root: project,
		pid: process.pid,
		born,
		...(bootId ? { bootId } : {}),
		startedAt: "2026-12-02T01:00:00.000Z",
	};
	const registrations = [
		undefined,
		{ ...live, pid: 999_999_999, born: "1", pane: "coord:p1" },
		live,
		{ ...live, pane: "coord:p1" },
	];
	for (const registration of registrations) {
		if (registration !== undefined) {
			await writeFile(registrationFile(project), JSON.stringify(registration));
		}
		await checkRegisteredCoordinator(checks, project, LABEL);
	}
	const label = `${LABEL} live registered coordinator in a Herdr pane`;
	assert.deepEqual(lines, [
		[false, label],
		[false, label],
		[false, label],
		[true, label],
	]);
});

// R-228 review round 1, note 5 (T-01): the doctor ended with a registration it could not read, a failure of the
// environment, as an error of its own where its line names the repair.
test("the coordinator line names a registration file it cannot read as its repair, where the doctor ended with the read's error", async (t) => {
	const { project } = await seat(t);
	await mkdir(registrationFile(project));
	const fixes: string[] = [];
	const report = (ok: boolean, _label: string, fix: string) => {
		fixes.push(ok ? "" : fix);
	};
	await checkRegisteredCoordinator({ report }, project, LABEL);
	assert.deepEqual(
		[fixes.length, fixes[0]?.includes("EISDIR"), fixes[0]?.includes("start the coordinator again")],
		[1, true, true],
		fixes.join("\n"),
	);
});

// R-228 review round 1, note 4 (T-12): the doctor ran getfacl, stat and test -r with no declaration, and read a
// getfacl that is not there as an ACL that grants nothing.
test("MISSING_TOOL: github doctor on a seat whose PATH holds no getfacl fails with exit class environment naming it, and writes no line", async (t) => {
	const { project, state } = await seat(t);
	withEnvironment(t, { PATH: state });
	const lines: string[] = [];
	await assert.rejects(
		githubDoctor(project, { line: (line) => lines.push(line), diagnostic: () => {} }),
		(error: Error & { class?: string; code?: string }) => {
			assert.deepEqual(
				[error.class, error.code, error.message.startsWith("getfacl is not on PATH")],
				["environment", "MISSING_TOOL", true],
				error.message,
			);
			return true;
		},
	);
	assert.deepEqual(lines, []);
});

/**
 * The report of a doctor run in this process on the project at `root`, with its seat from the environment, which ends
 * as `ends` says: it passes, or it fails with GITHUB_DOCTOR_FAILED, the end of a report with a line to repair.
 */
async function report(root: string, ends: "passes" | "fails"): Promise<string[]> {
	const lines: string[] = [];
	const run = githubDoctor(root, { line: (line) => lines.push(line), diagnostic: () => {} });
	if (ends === "passes") {
		await run;
	} else {
		await assert.rejects(run, { code: "GITHUB_DOCTOR_FAILED" });
	}
	return lines;
}

/** The lines of `lines` that are not OK. */
const notOk = (lines: readonly string[]) => lines.filter((line) => !line.startsWith("OK "));

// R-253 Change 5, T-03: the knobs of the doctor's test seat change what a security check reads, so only test mode
// reads them, and outside it the seat's run reads root's paths, uid 0 as root's and its own uid as the worker's.
test("T-03: github doctor reads its test seat's knobs in test mode alone, and outside it reports as with none of them set", async (t) => {
	const p = await testProject({ modules: ["github"] });
	t.after(() => p.cleanup());
	const env = await doctorSeat(p, REPO);
	withEnvironment(t, { ...env, LIMEN_TEST_MODE: "0" });
	const outside = await report(p.root, "fails");
	const knobs = Object.keys(env).filter((name) => name.startsWith("LIMEN_"));
	for (const name of knobs) {
		delete process.env[name];
	}
	const unset = await report(p.root, "fails");
	Object.assign(process.env, env, { LIMEN_TEST_MODE: "1" });
	const inside = await report(p.root, "passes");
	assert.deepEqual([outside, notOk(inside)], [unset, []]);
});

/** The label of the line of the poller's sudo policy. */
const SUDO_ROW = "root-owned narrow sudo policy file";
/** The labels of the lines of the poller's unit and of its sudo policy. */
const UNIT_ROWS = ["safe poller service command and PATH", SUDO_ROW];

// R-253 Change 2: the doctor asked uid 0 for the owner of the poller's unit and its sudo policy, where its other
// checks of root's files ask the uid that stands for root's (R-228), so no seat a test builds passed those two.
test("the poller's unit and sudo policy lines take the files of LIMEN_ROOT_UID's account as root's, and ask to repair them for uid 0", async (t) => {
	const p = await testProject({ modules: ["github"] });
	t.after(() => p.cleanup());
	withEnvironment(t, await doctorSeat(p, REPO));
	const rows = (lines: readonly string[]) => lines.filter((line) => UNIT_ROWS.some((row) => line.includes(row)));
	const testsUid = rows(await report(p.root, "passes"));
	process.env.LIMEN_ROOT_UID = "0";
	const uidZero = rows(await report(p.root, "fails"));
	assert.deepEqual(
		[testsUid, uidZero.map((line) => line.split(" ")[0])],
		[UNIT_ROWS.map((row) => `OK ${row}`), ["FIX", "FIX"]],
	);
});

// A-123 (T-01): the doctor read the sudo policy file outside `checkRead`, so on GitHub's runner, whose account cannot
// search /etc/sudoers.d, the read's EACCES ended the doctor SYSTEM_FAILED before any check after it.
test("the sudo policy line names the read's EACCES of a file below a folder the doctor's account cannot search, and the checks after it still report", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root searches a folder whatever its mode");
		return;
	}
	const p = await testProject({ modules: ["github"] });
	teardown(t, () => p.cleanup());
	const env = await doctorSeat(p, REPO);
	withEnvironment(t, env);
	const sudoers = join(env.LIMEN_GITHUB_SEAT ?? "", SEAT_SUDOERS);
	const healthy = await report(p.root, "passes");
	await chmod(dirname(sudoers), 0o600);
	teardown(t, () => chmod(dirname(sudoers), 0o755));
	const closed = await report(p.root, "fails");
	const unread = `FIX ${SUDO_ROW} — cannot read ${sudoers}: EACCES: permission denied, stat '${sudoers}'`;
	assert.deepEqual(
		closed,
		healthy.map((line) => (line === `OK ${SUDO_ROW}` ? unread : line)),
	);
});
