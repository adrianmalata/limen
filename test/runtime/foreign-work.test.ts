// src/runtime/foreign-work.ts: which command line is an engine's and which engine process the report lists, how much of
// a line it keeps, which user timer it lists and the owners of a unit file it reads, the report's file and format as its
// reader takes it, and the lines `limen seat sweep --status` shows of it.
import assert from "node:assert/strict";
import fs from "node:fs";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import type { UnitFiles } from "../../src/platform/platform.ts";
import {
	engineOf,
	type FileOwners,
	type ForeignWork,
	fileOwners,
	foreignWorkFile,
	foreignWorkLines,
	gatherForeignWork,
	readForeignWork,
	reportedTimers,
	type TimerReadings,
	writeForeignWork,
} from "../../src/runtime/foreign-work.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { withEnvironment } from "../environment.ts";
import {
	BORN,
	fakeCgroup,
	fakeSystemd,
	SESSION,
	STARTED_AT,
	treeProcess,
	writeScheduleFakes,
} from "../test-project.ts";

/** A report with nothing in it, of the time `at`. */
const EMPTY = {
	version: 1,
	at: "2026-12-02T10:00:00.000Z",
	timers: [],
	crontab: [],
	atJobs: [],
	engines: [],
	unread: [],
} satisfies ForeignWork;

/** A folder in the OS temporary folder for one test, removed after it. */
async function folder(t: TestContext): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "limen-foreign-work-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

// R-060 Decision 6: Pi and Claude Code, wherever installed, by the program the command line runs or the CLI file Node
// runs, so an engine the account started from its own PATH counts too.
test("an engine is a pi or claude program, or Node running Pi's or Claude Code's CLI file, wherever installed", () => {
	const lines: ReadonlyArray<readonly string[]> = [
		["pi", "--mode", "json"],
		["/home/agents/.local/bin/claude", "--print"],
		["/usr/bin/node", "/opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js", "--offline"],
		["node", "/home/agents/.npm/lib/node_modules/@anthropic-ai/claude-code/cli.js"],
	];
	assert.deepEqual(
		lines.map((argv) => engineOf(argv)),
		["pi", "claude", "pi", "claude"],
	);
});

test("a program whose name only starts with pi or claude, Node running another file, or another program naming a CLI file is no engine", () => {
	const lines: ReadonlyArray<readonly string[]> = [
		["pipe"],
		["claude-helper", "--version"],
		["node", "/opt/limen/bin/limen", "seat", "sweep"],
		["node", "/home/agents/tools/cli.js"],
		["bash", "-c", "pi --mode json"],
		["vim", "/opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"],
		[],
	];
	assert.deepEqual(
		lines.map((argv) => engineOf(argv)),
		lines.map(() => undefined),
	);
});

/** The engine's Claude Code as the bridge runs it since R-141, the native program of its npm package (D-207 (2)). */
const CLAUDE_EXE_RUN = [
	"/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe",
	"--output-format",
	"stream-json",
] as const;

// D-207 (2), R-150: since R-141 the engine's Claude Code runs as its package's `bin/claude.exe`, which block
// coordinator's check of step 5.19 found on the seat at a0.5.2.
test("Claude Code's native program claude.exe, as the engine's install names it, is Claude Code", () => {
	assert.equal(engineOf(CLAUDE_EXE_RUN), "claude");
});

// D-207 (2), R-060 Open point 3: such an engine started outside every scope is foreign work, and one in a job's scope
// is Limen's, read through the tests' systemd, crontab and atq, so that no reading reaches the machine's own.
test("the report lists a claude.exe in no job's or coordinator's scope and leaves out one in a job's scope", async (t) => {
	const dir = await folder(t);
	const systemd = await fakeSystemd(dir);
	const schedule = join(dir, "schedule-bin");
	await mkdir(schedule);
	await writeScheduleFakes(schedule, dir);
	const tree = join(dir, "proc");
	treeProcess(tree, 201, CLAUDE_EXE_RUN, fakeCgroup(jobScope("2026-12-03-work-1a2b3c4d")));
	treeProcess(tree, 202, CLAUDE_EXE_RUN, SESSION);
	withEnvironment(t, { ...systemd, PATH: `${schedule}:${systemd.PATH}`, LIMEN_PROC_ROOT: tree });
	const { report } = await gatherForeignWork([], new Date(EMPTY.at));
	assert.deepEqual(report.engines, [
		{ pid: 202, engine: "claude", born: BORN, startedAt: STARTED_AT, command: CLAUDE_EXE_RUN.join(" ") },
	]);
});

// T-10: the report keeps each line in a bound, so a long line someone else's crontab holds cannot swell it.
test("the report keeps the first 300 characters of a longer crontab line, its last one an ellipsis", async (t) => {
	const dir = await folder(t);
	const systemd = await fakeSystemd(dir);
	const schedule = join(dir, "schedule-bin");
	await mkdir(schedule);
	await writeScheduleFakes(schedule, dir);
	const line = `* * * * * ${"x".repeat(400)}`;
	await writeFile(join(dir, "crontab"), `${line}\n`);
	withEnvironment(t, { ...systemd, PATH: `${schedule}:${systemd.PATH}`, LIMEN_PROC_ROOT: join(dir, "proc") });
	const { report } = await gatherForeignWork([], new Date(EMPTY.at));
	assert.deepEqual(report.crontab, [`${line.slice(0, 299)}…`]);
});

/** The uid of the agents' account in the rule's readings below, which owns its home and its runtime folder. */
const AGENTS_UID = 1001;
/** The distribution's user timer the seat showed (D-206), and the service it triggers. */
const DISTRIBUTION_TIMER = "launchpadlib-cache-clean.timer";
const DISTRIBUTION_SERVICE = "launchpadlib-cache-clean.service";
/** The folder of the user units a package installs, and the agents' own folder of user units. */
const PACKAGE_UNITS = "/usr/lib/systemd/user";
const ACCOUNT_UNITS = "/home/agents/.config/systemd/user";

/** What the user manager says of a unit's files: its own file, the unit it triggers, and its drop-ins. */
const named = (fragment: string, triggers = "", dropIns: readonly string[] = []): UnitFiles => ({
	kind: "read",
	fragment,
	dropIns,
	triggers,
});
/** A reading of the user manager that failed, as it says. */
const failedWith = (detail: string): UnitFiles => ({ kind: "failed", detail });
/** A file of the uid `atPath` at its path and of the uid `atRealPath` at its real path. */
const ownedBy = (atPath: number, atRealPath = atPath): FileOwners => ({ kind: "read", atPath, atRealPath });

/**
 * The rule's readings on a fake seat: the user manager's answer for each unit of `units`, one it does not hold naming
 * no file, and the owners of each file of `owners`, one it does not hold being nowhere.
 */
function seat(units: Readonly<Record<string, UnitFiles>>, owners: Readonly<Record<string, FileOwners>>): TimerReadings {
	return {
		unitFiles: (unit) => units[unit] ?? named(""),
		owners: (path) => owners[path] ?? { kind: "read", atPath: undefined, atRealPath: undefined },
	};
}

/** The distribution's timer and its service as its package installs them: each root's file, neither with a drop-in. */
const DISTRIBUTION_UNITS = {
	[DISTRIBUTION_TIMER]: named(`${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`, DISTRIBUTION_SERVICE),
	[DISTRIBUTION_SERVICE]: named(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`),
};
const DISTRIBUTION_FILES = {
	[`${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`]: ownedBy(0),
	[`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`]: ownedBy(0),
};

// D-206, R-060 Open point 8: a timer a root's package installs for every user runs nothing the account wrote, so the
// report leaves it out; seen on the seat at a0.5.1.
test("D-206: a root's timer whose service is root's, at path and real path, with no drop-in on either, is left out", () => {
	assert.deepEqual(reportedTimers([DISTRIBUTION_TIMER], seat(DISTRIBUTION_UNITS, DISTRIBUTION_FILES)), {
		timers: [],
		unread: [],
	});
});

// D-206: a drop-in the account writes for the timer or for its service changes what the root's timer runs.
test("a root's timer is listed when its service or the timer itself has a drop-in the account owns", () => {
	const dropIn = (unit: string) => `${ACCOUNT_UNITS}/${unit}.d/run.conf`;
	const service = named(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, "", [dropIn(DISTRIBUTION_SERVICE)]);
	const timer = named(`${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`, DISTRIBUTION_SERVICE, [dropIn(DISTRIBUTION_TIMER)]);
	const files = {
		...DISTRIBUTION_FILES,
		[dropIn(DISTRIBUTION_SERVICE)]: ownedBy(AGENTS_UID),
		[dropIn(DISTRIBUTION_TIMER)]: ownedBy(AGENTS_UID),
	};
	assert.deepEqual(
		[
			reportedTimers([DISTRIBUTION_TIMER], seat({ ...DISTRIBUTION_UNITS, [DISTRIBUTION_SERVICE]: service }, files)),
			reportedTimers([DISTRIBUTION_TIMER], seat({ ...DISTRIBUTION_UNITS, [DISTRIBUTION_TIMER]: timer }, files)),
		],
		[
			{ timers: [DISTRIBUTION_TIMER], unread: [] },
			{ timers: [DISTRIBUTION_TIMER], unread: [] },
		],
	);
});

// R-148 Decision 1: a drop-in counts by its owner, as a unit file does; a distribution may ship root's drop-ins for
// every user service.
test("a root's timer whose service has a root's drop-in, at path and real path, is left out", () => {
	const dropIn = `${PACKAGE_UNITS}/service.d/10-timeout-abort.conf`;
	const service = named(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, "", [dropIn]);
	const files = { ...DISTRIBUTION_FILES, [dropIn]: ownedBy(0) };
	assert.deepEqual(
		reportedTimers([DISTRIBUTION_TIMER], seat({ ...DISTRIBUTION_UNITS, [DISTRIBUTION_SERVICE]: service }, files)),
		{ timers: [], unread: [] },
	);
});

test("a root's timer whose service's drop-in's owners do not read is listed, and the failure is named under unread", () => {
	const dropIn = `${PACKAGE_UNITS}/service.d/10-timeout-abort.conf`;
	const denied = `EACCES: permission denied, lstat '${dropIn}'`;
	const service = named(`${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`, "", [dropIn]);
	const files = { ...DISTRIBUTION_FILES, [dropIn]: { kind: "failed", detail: denied } satisfies FileOwners };
	assert.deepEqual(
		reportedTimers([DISTRIBUTION_TIMER], seat({ ...DISTRIBUTION_UNITS, [DISTRIBUTION_SERVICE]: service }, files)),
		{
			timers: [DISTRIBUTION_TIMER],
			unread: [{ what: `the files of ${DISTRIBUTION_SERVICE}, which ${DISTRIBUTION_TIMER} triggers`, detail: denied }],
		},
	);
});

test("a timer whose unit file the account owns is listed, though the service it triggers is root's", () => {
	const units = { "backup.timer": named(`${ACCOUNT_UNITS}/backup.timer`, DISTRIBUTION_SERVICE), ...DISTRIBUTION_UNITS };
	const files = { [`${ACCOUNT_UNITS}/backup.timer`]: ownedBy(AGENTS_UID), ...DISTRIBUTION_FILES };
	assert.deepEqual(reportedTimers(["backup.timer"], seat(units, files)), { timers: ["backup.timer"], unread: [] });
});

// R-148 Problem 4: a transient timer's file lies in the account's runtime folder, which the account owns.
test("a transient timer, whose unit file lies in the account's runtime folder, is listed", () => {
	const fragment = `/run/user/${AGENTS_UID}/systemd/transient/run-r1.timer`;
	const units = { "run-r1.timer": named(fragment, "run-r1.service") };
	assert.deepEqual(reportedTimers(["run-r1.timer"], seat(units, { [fragment]: ownedBy(AGENTS_UID) })), {
		timers: ["run-r1.timer"],
		unread: [],
	});
});

// D-206: the account controls a link it made to root's file, and the file root's link leads to.
test("a root's timer is listed when its file or its service's is root's at only one of its path and its real path", () => {
	const timerFile = `${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`;
	const serviceFile = `${PACKAGE_UNITS}/${DISTRIBUTION_SERVICE}`;
	assert.deepEqual(
		[
			reportedTimers(
				[DISTRIBUTION_TIMER],
				seat(DISTRIBUTION_UNITS, { ...DISTRIBUTION_FILES, [timerFile]: ownedBy(AGENTS_UID, 0) }),
			),
			reportedTimers(
				[DISTRIBUTION_TIMER],
				seat(DISTRIBUTION_UNITS, { ...DISTRIBUTION_FILES, [serviceFile]: ownedBy(0, AGENTS_UID) }),
			),
		],
		[
			{ timers: [DISTRIBUTION_TIMER], unread: [] },
			{ timers: [DISTRIBUTION_TIMER], unread: [] },
		],
	);
});

test("a timer whose unit file the user manager does not name is listed", () => {
	assert.deepEqual(
		reportedTimers(["generated.timer"], seat({ "generated.timer": named("", "generated.service") }, {})),
		{
			timers: ["generated.timer"],
			unread: [],
		},
	);
});

test("Limen's own two timers are never listed", () => {
	assert.deepEqual(reportedTimers(["limen-sweep.timer", "limen-usage.timer"], seat({}, {})), {
		timers: [],
		unread: [],
	});
});

// T-01: a reading that fails keeps the timer in the report and names why, as the other listings' failures are named.
test("a timer whose files or whose service's files do not read is listed, and each failure is named under unread", () => {
	const units = {
		"backup.timer": failedWith("Failed to connect to bus: No medium found"),
		...DISTRIBUTION_UNITS,
		[DISTRIBUTION_SERVICE]: failedWith("Access denied"),
	};
	assert.deepEqual(reportedTimers(["backup.timer", DISTRIBUTION_TIMER], seat(units, DISTRIBUTION_FILES)), {
		timers: ["backup.timer", DISTRIBUTION_TIMER],
		unread: [
			{ what: "the files of backup.timer", detail: "Failed to connect to bus: No medium found" },
			{ what: `the files of ${DISTRIBUTION_SERVICE}, which ${DISTRIBUTION_TIMER} triggers`, detail: "Access denied" },
		],
	});
});

test("a root's timer whose unit file's owners do not read is listed, and the failure is named under unread", () => {
	const denied = "EACCES: permission denied, lstat '/usr/lib/systemd/user/launchpadlib-cache-clean.timer'";
	const files = {
		...DISTRIBUTION_FILES,
		[`${PACKAGE_UNITS}/${DISTRIBUTION_TIMER}`]: { kind: "failed", detail: denied } satisfies FileOwners,
	};
	assert.deepEqual(reportedTimers([DISTRIBUTION_TIMER], seat(DISTRIBUTION_UNITS, files)), {
		timers: [DISTRIBUTION_TIMER],
		unread: [{ what: `the files of ${DISTRIBUTION_TIMER}`, detail: denied }],
	});
});

// D-206: "as a path" is the owner of the path itself, a link not followed; "at its real path" the owner of what it
// leads to. A test cannot chown, so every file here is the test's account's; a link that leads nowhere tells them
// apart.
test("fileOwners gives the owner at a path, its link not followed, and at its real path, and none where nothing is", async (t) => {
	const dir = await folder(t);
	const [file, link, dangling] = [join(dir, "x.timer"), join(dir, "link.timer"), join(dir, "dangling.timer")];
	await writeFile(file, "[Timer]\n");
	await symlink(file, link);
	await symlink(join(dir, "gone.timer"), dangling);
	const uid = process.getuid?.();
	assert.deepEqual(
		[file, link, dangling, join(dir, "none.timer"), join(file, "below")].map((path) => fileOwners(path)),
		[
			{ kind: "read", atPath: uid, atRealPath: uid },
			{ kind: "read", atPath: uid, atRealPath: uid },
			{ kind: "read", atPath: uid, atRealPath: undefined },
			{ kind: "read", atPath: undefined, atRealPath: undefined },
			{ kind: "read", atPath: undefined, atRealPath: undefined },
		],
	);
});

// T-01: a path that is there but does not read is a failure that says why, never a file of no one. Root reads every
// folder, so the test needs an ordinary account.
test("fileOwners gives a failure with its reason for a path below a folder the account may not search", {
	skip: process.getuid?.() === 0,
}, async (t) => {
	const locked = join(await folder(t), "locked");
	await mkdir(locked, { mode: 0o000 });
	let owners: FileOwners;
	try {
		owners = fileOwners(join(locked, "x.timer"));
	} finally {
		await chmod(locked, 0o700);
	}
	assert.deepEqual([owners.kind, owners.kind === "failed" && owners.detail.startsWith("EACCES: ")], ["failed", true]);
});

// R-255 Decision 1: a reading that failed names the system's failure; a defect of the code is no reading, so it ends
// the sweep as itself instead of a line of the report.
test("fileOwners throws a defect of its read on, a TypeError of lstat, rather than giving it back as a reading that failed", async (t) => {
	const file = join(await folder(t), "x.timer");
	await writeFile(file, "[Timer]\n");
	const original = fs.lstatSync;
	const lstat = t.mock.method(fs, "lstatSync", (path: fs.PathLike, options?: fs.StatSyncOptions) => {
		if (String(path) === file) {
			throw new TypeError("a defect of the read");
		}
		return original(path, options);
	});
	syncBuiltinESMExports();
	try {
		assert.throws(() => fileOwners(file), { name: "TypeError", message: "a defect of the read" });
	} finally {
		lstat.mock.restore();
		syncBuiltinESMExports();
	}
});

test("the report's file is foreign-work.json in the Limen home it is given", () => {
	assert.equal(foreignWorkFile("/home/agents/.limen"), "/home/agents/.limen/foreign-work.json");
});

test("a report written whole reads back as it was written, and no report reads as nothing", async (t) => {
	const dir = await folder(t);
	const path = foreignWorkFile(dir);
	const before = await readForeignWork(path);
	const engine = { pid: 4242, engine: "claude", born: "12345", startedAt: null, command: "claude" } as const;
	const report: ForeignWork = { ...EMPTY, timers: ["backup.timer"], engines: [engine] };
	await writeForeignWork(path, report);
	assert.deepEqual([before, await readForeignWork(path)], [undefined, report]);
});

// T-27 (2): the alerts read the file on their own account, so a damaged one is a typed error that names the field.
test("BAD_DATA: a report of another version reads as the typed error that names the file and the field", async (t) => {
	const path = foreignWorkFile(await folder(t));
	await writeFile(path, `${JSON.stringify({ ...EMPTY, version: 2 })}\n`);
	const read = await readForeignWork(path);
	assert.ok(read instanceof LimenError, String(read));
	assert.deepEqual([read.code, read.message.startsWith(`${path}: version: expected 1`)], ["BAD_DATA", true]);
});

// T-01: only a missing file is the expected absence; a path that holds no readable file is the environment's failure.
test("REPORT_UNREADABLE: a report path that holds a folder reads as the environment's typed error that names it", async (t) => {
	const path = foreignWorkFile(await folder(t));
	await mkdir(path);
	const read = await readForeignWork(path);
	assert.ok(read instanceof LimenError, String(read));
	assert.deepEqual([read.code, read.message.startsWith(`cannot read ${path}: `)], ["REPORT_UNREADABLE", true]);
});

test("--status says no report is there before a run wrote one, and no foreign work when a run found none", () => {
	assert.deepEqual(
		[foreignWorkLines(undefined), foreignWorkLines(EMPTY)],
		[
			["No report of foreign work yet; the next run of the sweep writes it"],
			["No foreign work found at 2026-12-02T10:00:00.000Z"],
		],
	);
});

// T-01, T-10: a listing the run could not read is named, and a control character a line holds is escaped, so a crontab
// line cannot add a line to what the owner reads.
test("--status names each listing the run could not read, and escapes a control character of a line", () => {
	const report: ForeignWork = {
		...EMPTY,
		crontab: ["* * * * * echo a\u001b[2Jb"],
		unread: ["the at jobs: atq failed"],
	};
	assert.deepEqual(foreignWorkLines(report), [
		"Foreign work (1) found at 2026-12-02T10:00:00.000Z; Limen stops and removes none of it:",
		"  crontab entry: * * * * * echo a\\u001b[2Jb",
		"  not read: the at jobs: atq failed",
	]);
});
