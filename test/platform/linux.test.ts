// src/platform/linux.ts: its parsers on fixture text (/proc/<pid>/stat, /proc/meminfo, the boot id, a process's cgroup,
// a scope's readings, a command line, a listing of timers, the files of a unit), the CPU time and the processes of one
// cgroup and the units of the user manager on a fake cgroup hierarchy, which only test mode reads, the account's
// processes on a fake process tree, the state and the signals of a user scope on the tests' systemd
// (test/test-project.ts), the linger file, the user unit folder, the user manager's answers of the seat sweep's units
// and of a unit's files, and the listings of the crontab and the `at` jobs.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	accountProcess,
	linux,
	parseBootId,
	parseCgroup,
	parseCmdline,
	parseCounter,
	parseKeyed,
	parseMeminfo,
	parseStat,
	parseTimerUnits,
	parseUnitFiles,
} from "../../src/platform/linux.ts";
import { withEnvironment } from "../environment.ts";
import {
	failingSystemctl,
	failingSystemdRun,
	fakeCgroup,
	fakeSystemd,
	scopeProcess,
	systemdCalls,
} from "../test-project.ts";

/** A stat line: the fields after the command are state, parent, group, session, then fields 7-21, start ticks last. */
const stat = (pid: number, command: string, state: string, startTicks: string) =>
	`${pid} (${command}) ${state} 77 4242 4242 0 -1 4194560 120 0 0 0 3 1 0 0 20 0 1 0 ${startTicks} 1234 56\n`;

test("a stat line whose command holds spaces and parentheses gives the parent, the group, the start ticks and the whole command", () => {
	assert.deepEqual(parseStat(4321, stat(4321, "we (i) rd) x", "S", "987654")), {
		kind: "present",
		process: { pid: 4321, ppid: 77, pgid: 4242, born: "987654", command: "we (i) rd) x" },
	});
});

test("a stat line in state Z reads as an absent process", () => {
	assert.deepEqual(parseStat(4321, stat(4321, "gone", "Z", "987654")), { kind: "absent" });
});

test("a stat line without the parenthesis that closes its command reads as unavailable", () => {
	assert.deepEqual(parseStat(4321, "4321 (cut S 77 4242"), { kind: "unavailable" });
});

test("the boot id is the one UUID line of boot_id, and nothing for an empty or other text", () => {
	assert.deepEqual(
		[parseBootId("6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d\n"), parseBootId(""), parseBootId("not a boot id\n")],
		["6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", undefined, undefined],
	);
});

test("meminfo gives MemAvailable and MemTotal in KiB, and nothing when either line is missing", () => {
	const meminfo = "MemTotal:       16303428 kB\nMemFree:         1234567 kB\nMemAvailable:    8151714 kB\n";
	assert.deepEqual(
		[parseMeminfo(meminfo), parseMeminfo("MemTotal:       16303428 kB\n")],
		[{ availableKib: 8_151_714, totalKib: 16_303_428 }, undefined],
	);
});

test("a process's cgroup is the path of the cgroup v2 line of /proc/<pid>/cgroup, and nothing without that line", () => {
	const scope = "/user.slice/user-1000.slice/user@1000.service/app.slice/limen-job-2026-11-22-f001-a-1a2b3c4d.scope";
	const hybrid = `12:memory:/user.slice\n1:name=systemd:/user.slice\n0::${scope}\n`;
	assert.deepEqual(
		[parseCgroup(`0::${scope}\n`), parseCgroup(hybrid), parseCgroup("12:memory:/user.slice\n"), parseCgroup("")],
		[scope, scope, undefined, undefined],
	);
});

test("a scope's memory peak, CPU time and OOM kills read from memory.peak, cpu.stat and memory.events", () => {
	const cpu = "usage_usec 2500000\nuser_usec 2000000\nsystem_usec 500000\n";
	const events = "low 0\nhigh 0\nmax 3\noom 1\noom_kill 2\noom_group_kill 0\n";
	assert.deepEqual(
		[parseCounter("52428800\n"), parseKeyed(cpu, "usage_usec"), parseKeyed(events, "oom_kill")],
		[52_428_800, 2_500_000, 2],
	);
});

test("a scope's reading is null for a file that is gone or holds no number of its own", () => {
	assert.deepEqual(
		[
			parseCounter(undefined),
			parseCounter("max\n"),
			parseKeyed(undefined, "usage_usec"),
			parseKeyed("oom_group_kill 4\n", "oom_kill"),
			parseKeyed("usage_usec -1\n", "usage_usec"),
		],
		[null, null, null, null, null],
	);
});

/** The cgroup of the user manager in the fake hierarchies of the tests of `userUnits`. */
/** The account the tests run as, whose user manager `userUnits` reads (R-032 review round 1, note 6). */
const UID = process.getuid?.() ?? 0;
const MANAGER = `/user.slice/user-${UID}.slice/user@${UID}.service`;

/**
 * A fake cgroup hierarchy for one test, which this process reads in place of the system's, as one that runs in the
 * cgroup `own`; each of `files` is written below it with its text.
 */
async function cgroupTree(t: TestContext, own: string, files: Readonly<Record<string, string>>): Promise<string> {
	const root = mkdtempSync(join(tmpdir(), "limen-units-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(join(root, path, ".."), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	withEnvironment(t, { LIMEN_CGROUP_ROOT: root, LIMEN_CGROUP: own });
	return root;
}

// T-03, R-087 (b): on the seat a spawner's environment that held either knob would pass an unscoped wrapper as in its
// scope, or read and end a scope in a folder of its own (the note of `plan.md` on R-087 and the coordinator's start).
test("ownCgroup and the cgroup folder ignore LIMEN_CGROUP and LIMEN_CGROUP_ROOT outside test mode", async (t) => {
	const cgroup = `${MANAGER}/app.slice/limen-job-2026-11-25-mode-1a2b3c4d.scope`;
	const root = await cgroupTree(t, cgroup, { [`${cgroup}/cpu.stat`]: "usage_usec 7\nuser_usec 0\nsystem_usec 0\n" });
	process.env.LIMEN_TEST_MODE = "0";
	const own = existsSync("/proc/self/cgroup") ? parseCgroup(readFileSync("/proc/self/cgroup", "utf8")) : undefined;
	assert.deepEqual(
		[linux.ownCgroup(), await linux.cpuTime(cgroup)],
		[own, { kind: "unreadable", detail: `/sys/fs/cgroup${cgroup}/cpu.stat is missing` }],
		root,
	);
});

// A-036: the start queue's diagnosis ranks the units of the agents' user manager by memory and CPU.
test("userUnits lists each unit of this process's user manager with its current memory and CPU time, by name", async (t) => {
	const cpu = (usec: number) => `usage_usec ${usec}\nuser_usec 0\nsystem_usec 0\n`;
	await cgroupTree(t, `${MANAGER}/app.slice/limen-job-2026-11-23-units-1a2b3c4d.scope`, {
		[`${MANAGER}/memory.current`]: "999999999\n",
		[`${MANAGER}/init.scope/memory.current`]: "1048576\n",
		[`${MANAGER}/init.scope/cpu.stat`]: cpu(100),
		[`${MANAGER}/app.slice/memory.current`]: "888888888\n",
		[`${MANAGER}/app.slice/limen-job-2026-11-23-units-1a2b3c4d.scope/memory.current`]: "52428800\n",
		[`${MANAGER}/app.slice/limen-job-2026-11-23-units-1a2b3c4d.scope/cpu.stat`]: cpu(2_500_000),
		// A unit's own child cgroups are counted in the unit, so they are no units of their own.
		[`${MANAGER}/app.slice/herdr.service/memory.current`]: "10485760\n",
		[`${MANAGER}/app.slice/herdr.service/cpu.stat`]: cpu(7),
		[`${MANAGER}/app.slice/herdr.service/payload/memory.current`]: "777\n",
		[`${MANAGER}/session.slice/dbus.service/memory.current`]: "max\n",
		// A login session sits beside the user manager, not in it.
		[`/user.slice/user-${UID}.slice/session-3.scope/memory.current`]: "123456789\n",
	});
	assert.deepEqual(await linux.userUnits(), [
		{ unit: "dbus.service", memoryBytes: null, cpuMicroseconds: null },
		{ unit: "herdr.service", memoryBytes: 10_485_760, cpuMicroseconds: 7 },
		{ unit: "init.scope", memoryBytes: 1_048_576, cpuMicroseconds: 100 },
		{ unit: "limen-job-2026-11-23-units-1a2b3c4d.scope", memoryBytes: 52_428_800, cpuMicroseconds: 2_500_000 },
	]);
});

test("userUnits gives nothing for a process outside a user manager", async (t) => {
	await cgroupTree(t, "/system.slice/limen-alerts.service", {});
	assert.equal(await linux.userUnits(), undefined);
});

// R-032 review round 1, note 6: an empty listing read as "no leftover scope" would clear what the sweep counts.
test("userUnits gives nothing, not an empty listing, when the user manager of the process's account has no cgroup folder", async (t) => {
	await cgroupTree(t, `${MANAGER}/app.slice/gone.scope`, {});
	assert.equal(await linux.userUnits(), undefined);
});

// A unit can end while the walk reads, and a folder that is gone holds no unit.
test("userUnits lists no unit for a user manager whose cgroup folder holds none", async (t) => {
	await cgroupTree(t, `${MANAGER}/app.slice/gone.scope`, { [`${MANAGER}/memory.current`]: "4096\n" });
	assert.deepEqual(await linux.userUnits(), []);
});

// R-032 review round 1, note 6: the manager is the account's own, never the one a cgroup's slice names.
test("userUnits of a process in a login session of another uid lists nothing of that uid's manager", async (t) => {
	const other = UID + 1;
	const theirs = `/user.slice/user-${other}.slice/user@${other}.service`;
	await cgroupTree(t, `/user.slice/user-${other}.slice/session-3.scope`, {
		[`${theirs}/app.slice/limen-job-2026-11-24-theirs-1a2b3c4d.scope/memory.current`]: "4096\n",
	});
	assert.equal(await linux.userUnits(), undefined);
});

// A-059: the stall rule and the peak CPU share read the job scope's CPU time at every tick, so only `cpu.stat` is read.
test("cpuTime gives the usage_usec of the cgroup's own cpu.stat", async (t) => {
	const cgroup = `${MANAGER}/app.slice/limen-job-2026-11-24-cpu-1a2b3c4d.scope`;
	await cgroupTree(t, cgroup, {
		[`${cgroup}/cpu.stat`]: "usage_usec 2500000\nuser_usec 2000000\nsystem_usec 500000\n",
		[`${cgroup}/memory.peak`]: "52428800\n",
	});
	assert.deepEqual(await linux.cpuTime(cgroup), { kind: "read", microseconds: 2_500_000 });
});

// T-01: a read that fails is never a number, so the stall rule takes it for no evidence and names it.
test("cpuTime of a cgroup whose cpu.stat is gone, or holds no usage_usec line, is unreadable and names the file", async (t) => {
	const gone = `${MANAGER}/app.slice/limen-job-2026-11-24-gone-1a2b3c4d.scope`;
	const other = `${MANAGER}/app.slice/limen-job-2026-11-24-other-5e6f7a8b.scope`;
	const root = await cgroupTree(t, gone, { [`${other}/cpu.stat`]: "user_usec 2000000\nsystem_usec 500000\n" });
	assert.deepEqual(
		[await linux.cpuTime(gone), await linux.cpuTime(other)],
		[
			{ kind: "unreadable", detail: `${root}${gone}/cpu.stat is missing` },
			{ kind: "unreadable", detail: `${root}${other}/cpu.stat holds no usage_usec line` },
		],
	);
});

// R-210 B8: the research runner writes a run's end only while its own cgroup holds its process alone.
test("cgroupProcesses gives the pids of a cgroup's cgroup.procs, and is unreadable for a file that is gone or holds no pid", async (t) => {
	const own = "/system.slice/limen-research-run.service";
	const gone = "/system.slice/gone.service";
	const odd = "/system.slice/odd.service";
	await cgroupTree(t, own, { [`${own}/cgroup.procs`]: "4242\n4343\n", [`${odd}/cgroup.procs`]: "4242\nnot a pid\n" });
	assert.deepEqual(linux.cgroupProcesses(own), { kind: "read", pids: [4242, 4343] });
	assert.equal(linux.cgroupProcesses(gone).kind, "unreadable");
	assert.match(JSON.stringify(linux.cgroupProcesses(odd)), /odd\.service\/cgroup\.procs holds a line that is no pid/);
});

// T-01: an expected absence is an explicit condition, so a cgroup file that does not read for another reason, here a
// folder in its place, fails the read, where each read made it the same value as a file that is gone.
test("cpuTime, cgroupProcesses and cgroupPopulated fail with the read's failure when a cgroup's file is a folder", async (t) => {
	const own = `${MANAGER}/app.slice/limen-job-2026-12-16-folders-1a2b3c4d.scope`;
	const root = await cgroupTree(t, own, {});
	for (const name of ["cpu.stat", "cgroup.procs", "cgroup.events"]) {
		mkdirSync(join(root, own, name), { recursive: true });
	}
	await assert.rejects(linux.cpuTime(own), { code: "EISDIR" });
	assert.throws(() => linux.cgroupProcesses(own), { code: "EISDIR" });
	assert.throws(() => linux.cgroupPopulated(own), { code: "EISDIR" });
});

// T-02: a start that systemd-run did not make is the environment's (exit 4), where it was an untyped refusal (exit 1).
test("SCOPE_START_FAILED: a start whose systemd-run fails before the command runs is the environment's failure and names the unit", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-linux-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	withEnvironment(t, { PATH: `${await failingSystemdRun(folder)}:${process.env.PATH ?? ""}` });
	const start = { unit: "limen-run-2026-12-16.scope", command: "true", args: [], env: process.env };
	const failure = await linux.startInScope(start).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.ok(failure instanceof LimenError, String(failure));
	assert.deepEqual([failure.class, failure.code, failure.next], ["environment", "SCOPE_START_FAILED", null]);
	assert.match(failure.message, /^systemd-run did not run true in the user scope limen-run-2026-12-16\.scope: /);
});

const UNIT = "limen-job-2026-11-22-scope-1a2b3c4d.scope";

/**
 * The tests' systemd for this test, in a new folder of the OS temporary folder removed after it, with the folder of the
 * scope `UNIT`: its cgroup, the folder of the tests' cgroups, and the test's own folder.
 */
async function scopeFolder(
	t: TestContext,
): Promise<{ readonly cgroup: string; readonly cgroups: string; readonly folder: string }> {
	const folder = mkdtempSync(join(tmpdir(), "limen-linux-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const systemd = await fakeSystemd(folder);
	withEnvironment(t, systemd);
	const cgroup = fakeCgroup(UNIT);
	mkdirSync(join(systemd.LIMEN_CGROUP_ROOT, cgroup), { recursive: true });
	return { cgroup, cgroups: systemd.LIMEN_CGROUP_ROOT, folder };
}

test("scopeState reads a scope that holds a process as active and sends its process no signal", async (t) => {
	const { cgroup, cgroups } = await scopeFolder(t);
	const member = await scopeProcess(t, cgroup);
	assert.deepEqual(
		[linux.scopeState(UNIT, cgroup), systemdCalls(cgroups, "systemctl"), linux.processAlive(member.pid)],
		[{ kind: "active" }, [`--user is-active ${UNIT}`], true],
	);
});

test("scopeState reads a scope with no process left as gone, and one whose cgroup folder is gone with no call", async (t) => {
	const { cgroup, cgroups } = await scopeFolder(t);
	const empty = linux.scopeState(UNIT, cgroup);
	rmSync(join(cgroups, cgroup), { recursive: true });
	assert.deepEqual(
		[empty, linux.scopeState(UNIT, cgroup), systemdCalls(cgroups, "systemctl")],
		[{ kind: "gone" }, { kind: "gone" }, [`--user is-active ${UNIT}`]],
	);
});

test("scopeState gives the user manager's first line of error when it cannot read the scope", async (t) => {
	const { cgroup, folder } = await scopeFolder(t);
	process.env.PATH = `${await failingSystemctl(folder)}:${process.env.PATH ?? ""}`;
	assert.deepEqual(linux.scopeState(UNIT, cgroup), {
		kind: "failed",
		detail: "Failed to connect to bus: No medium found",
	});
});

test("signalScope sends SIGTERM to every process of the scope, which then holds none and reads as gone", async (t) => {
	const { cgroup, cgroups } = await scopeFolder(t);
	const [first, second] = [await scopeProcess(t, cgroup), await scopeProcess(t, cgroup)];
	assert.deepEqual(linux.signalScope(UNIT, "SIGTERM"), { kind: "sent" });
	assert.deepEqual(
		[await first.end(), await second.end(), existsSync(join(cgroups, cgroup)), linux.scopeState(UNIT, cgroup)],
		["SIGTERM", "SIGTERM", true, { kind: "gone" }],
	);
	assert.equal(systemdCalls(cgroups, "systemctl").at(0), `--user kill --signal=SIGTERM ${UNIT}`);
});

test("signalScope gives the user manager's words for a scope with no process left", async (t) => {
	const { cgroup } = await scopeFolder(t);
	assert.deepEqual(linux.signalScope(UNIT, "SIGKILL"), {
		kind: "failed",
		detail: `Failed to kill unit ${UNIT}: Unit ${UNIT} not loaded.`,
	});
	assert.deepEqual(linux.scopeState(UNIT, cgroup), { kind: "gone" });
});

/**
 * A folder below `parent` whose systemctl answers `--user is-active` of every unit with `word` and exit code `status`,
 * as systemd answers for a unit in that state, and fails every other call; for one test of the user manager's answers.
 * Its name holds both, so one test can put a word with two exit codes side by side.
 */
function answeringSystemctl(parent: string, word: string, status: number): string {
	const folder = join(parent, `systemctl-${word}-${status}`);
	mkdirSync(folder);
	const script = [
		"#!/bin/sh",
		`[ "$1 $2" = "--user is-active" ] && { echo ${word}; exit ${status}; }`,
		'echo "systemctl (tests): only --user is-active is emulated" >&2',
		"exit 1",
	];
	writeFileSync(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return folder;
}

// R-027 review round 1, finding 4: `is-active` exits 3 for a scope systemd is still stopping, which may hold processes.
test("scopeState reads a scope systemd is still stopping (deactivating) as active, not as gone", async (t) => {
	const { cgroup, folder } = await scopeFolder(t);
	process.env.PATH = `${answeringSystemctl(folder, "deactivating", 3)}:${process.env.PATH ?? ""}`;
	assert.deepEqual(linux.scopeState(UNIT, cgroup), { kind: "active" });
});

test("scopeState reads a scope that is-active calls inactive or failed, with exit 3, as gone", async (t) => {
	const { cgroup, folder } = await scopeFolder(t);
	const path = process.env.PATH ?? "";
	const states = ["inactive", "failed"].map((word) => {
		process.env.PATH = `${answeringSystemctl(folder, word, 3)}:${path}`;
		return linux.scopeState(UNIT, cgroup);
	});
	assert.deepEqual(states, [{ kind: "gone" }, { kind: "gone" }]);
});

// E-18: the seat's systemd 259 exits 4, not 3, for a unit it does not hold, such as the scope of a job that ended
// before its wrapper ran, whose record names no cgroup; the end of that job read the scope's state as a failed call.
test("scopeState of a scope with no recorded cgroup reads exits 3 and 4 of is-active alike, by the printed word", async (t) => {
	const { folder } = await scopeFolder(t);
	const path = process.env.PATH ?? "";
	const states = [3, 4].map((status) =>
		["inactive", "failed", "deactivating"].map((word) => {
			process.env.PATH = `${answeringSystemctl(folder, word, status)}:${path}`;
			return linux.scopeState(UNIT, undefined);
		}),
	);
	const byWord = [{ kind: "gone" }, { kind: "gone" }, { kind: "active" }];
	assert.deepEqual(states, [byWord, byWord]);
});

// A-024: the sweep's install reads the linger state from the file systemd keeps, with no call.
test("lingers reads whether the account's linger file exists, and runs no program", async (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-linger-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	writeFileSync(join(folder, "agents"), "");
	withEnvironment(t, { LIMEN_LINGER_DIR: folder, PATH: "/nonexistent" });
	assert.deepEqual([linux.lingers("agents"), linux.lingers("other")], [true, false]);
});

// R-127: the declared requirements, Herdr and Hunk share this one lookup. An empty entry of PATH names no folder, so it
// does not turn `tmp` into the root's /tmp.
test("programOnPath gives the program in the first folder of PATH that holds it, skips an empty entry, and gives nothing when no folder holds it", (t) => {
	const folder = mkdtempSync(join(tmpdir(), "limen-path-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const [first, second] = [join(folder, "first"), join(folder, "second")];
	for (const bin of [first, second]) {
		mkdirSync(bin);
		writeFileSync(join(bin, "tool"), "");
	}
	withEnvironment(t, { PATH: `:${join(folder, "none")}:${first}:${second}` });
	assert.deepEqual(
		[linux.programOnPath("tool"), linux.programOnPath("tmp"), linux.programOnPath("absent")],
		[join(first, "tool"), undefined, undefined],
	);
});

test("the user unit folder is $XDG_CONFIG_HOME/systemd/user, and ~/.config/systemd/user when it is unset or relative", (t) => {
	withEnvironment(t, { HOME: "/home/agents", XDG_CONFIG_HOME: "/srv/config" });
	const set = linux.userUnitFolder();
	process.env.XDG_CONFIG_HOME = "relative/config";
	const relative = linux.userUnitFolder();
	delete process.env.XDG_CONFIG_HOME;
	assert.deepEqual(
		[set, relative, linux.userUnitFolder()],
		["/srv/config/systemd/user", "/home/agents/.config/systemd/user", "/home/agents/.config/systemd/user"],
	);
});

// R-032 (f): `limen status` names a sweep that does not run from two probes of the user manager.
test("userUnitState gives what the user manager prints for a unit in the state asked, and nothing when it says no", async (t) => {
	const { folder } = await scopeFolder(t);
	const path = process.env.PATH ?? "";
	process.env.PATH = `${answeringSystemctl(folder, "active", 0)}:${path}`;
	const active = linux.userUnitState("limen-sweep.timer", "is-active");
	process.env.PATH = `${answeringSystemctl(folder, "inactive", 3)}:${path}`;
	assert.deepEqual([active, linux.userUnitState("limen-sweep.timer", "is-active")], ["active", undefined]);
});

test("a command line is the words between the NUL bytes of cmdline, with the NULs after the last word dropped", () => {
	assert.deepEqual(
		[parseCmdline("node\0/opt/cli.js\0\0--x\0"), parseCmdline("pi\0\0\0\0"), parseCmdline("")],
		[["node", "/opt/cli.js", "", "--x"], ["pi"], []],
	);
});

test("the timers of a listing are the first word of each line that names a timer, each once, by name", () => {
	const listed = [
		"limen-sweep.timer loaded active waiting Run the Limen seat sweep every minute",
		"backup.timer      loaded inactive dead  Back up",
		"backup.timer      loaded inactive dead  Back up",
		"",
	].join("\n");
	assert.deepEqual(parseTimerUnits(listed), ["backup.timer", "limen-sweep.timer"]);
});

// R-148: the manager prints the properties asked in its own order, a timer's Unit first, and a service has no Unit.
test("a unit's files are its FragmentPath, the paths of DropInPaths, and the Unit a timer triggers, each empty when the answer lacks it", () => {
	const timer = [
		"Unit=backup.service",
		"FragmentPath=/usr/lib/systemd/user/backup.timer",
		"DropInPaths=/etc/systemd/user/backup.timer.d/a.conf /home/agents/.config/systemd/user/backup.timer.d/b.conf",
		"",
	].join("\n");
	assert.deepEqual(
		[parseUnitFiles(timer), parseUnitFiles("FragmentPath=\nDropInPaths=\n"), parseUnitFiles("")],
		[
			{
				kind: "read",
				fragment: "/usr/lib/systemd/user/backup.timer",
				dropIns: ["/etc/systemd/user/backup.timer.d/a.conf", "/home/agents/.config/systemd/user/backup.timer.d/b.conf"],
				triggers: "backup.service",
			},
			{ kind: "read", fragment: "", dropIns: [], triggers: "" },
			{ kind: "read", fragment: "", dropIns: [], triggers: "" },
		],
	);
});

/** A process tree for one test, read in place of /proc as the test knob LIMEN_PROC_ROOT names it, and its folder. */
function processTree(t: TestContext): string {
	const root = mkdtempSync(join(tmpdir(), "limen-tree-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_PROC_ROOT: root });
	return root;
}

/** Writes the process `pid` into the tree `root`: its command line, its cgroup and a stat whose start is `born`. */
function treeProcess(root: string, pid: number, argv: readonly string[], cgroup: string, born = "250"): void {
	mkdirSync(join(root, String(pid)));
	writeFileSync(join(root, String(pid), "cmdline"), argv.length === 0 ? "" : `${argv.join("\0")}\0`);
	writeFileSync(join(root, String(pid), "cgroup"), `0::${cgroup}\n`);
	writeFileSync(join(root, String(pid), "stat"), stat(pid, argv[0] ?? "kthread", "S", born));
}

// R-060: the seat sweep reports engines from every process of its account, with the start time the kernel counts in
// 100 ticks a second from the boot time of the tree's stat.
test("accountProcesses gives each process of the tree with its argv, its cgroup and its start, a kernel thread and a zombie aside", async (t) => {
	const root = processTree(t);
	writeFileSync(join(root, "stat"), "cpu  1 2 3 4\nbtime 1764662400\n");
	treeProcess(root, 7, ["pi", "--mode", "json"], `${MANAGER}/app.slice/x.scope`);
	treeProcess(root, 8, [], "/");
	treeProcess(root, 9, ["claude"], `${MANAGER}/app.slice/y.scope`);
	writeFileSync(join(root, "9", "stat"), stat(9, "claude", "Z", "250"));
	mkdirSync(join(root, "self"));
	assert.deepEqual(await linux.accountProcesses(), [
		{
			pid: 7,
			born: "250",
			startedAt: "2025-12-02T08:00:02.500Z",
			argv: ["pi", "--mode", "json"],
			cgroup: `${MANAGER}/app.slice/x.scope`,
		},
	]);
});

test("accountProcesses gives no start time when the tree's stat names no boot time", async (t) => {
	const root = processTree(t);
	treeProcess(root, 7, ["pi"], "/");
	assert.deepEqual(
		(await linux.accountProcesses()).map(({ startedAt }) => startedAt),
		[null],
	);
});

// R-060: the sweep reports the engines of its own account, so another account's process is none of its work. A test
// cannot chown a folder, so it reads a folder it owns as an account that does not; read as its owner, the same folder
// gives its process, so only the account decides.
test("accountProcess gives nothing for a process folder that another account owns", async (t) => {
	const root = processTree(t);
	treeProcess(root, 7, ["pi", "--mode", "json"], `${MANAGER}/app.slice/x.scope`);
	const folder = join(root, "7");
	const owner = statSync(folder).uid;
	assert.deepEqual(
		[await accountProcess(folder, 7, owner + 1, null), (await accountProcess(folder, 7, owner, null))?.pid],
		[undefined, 7],
	);
});

/** A folder first on PATH whose `name` prints `stdout` and `stderr` and exits `status`, for one test. */
function answeringProgram(t: TestContext, name: string, answer: string): void {
	const folder = mkdtempSync(join(tmpdir(), "limen-program-"));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	writeFileSync(join(folder, name), `#!/bin/sh\n${answer}\n`, { mode: 0o755 });
	withEnvironment(t, { PATH: `${folder}:${process.env.PATH ?? ""}` });
}

test("crontabLines gives the lines of the account's crontab, and none when cron says it has none", (t) => {
	answeringProgram(t, "crontab", 'printf "MAILTO=\\"\\"\\n* * * * * make\\n"');
	const listed = linux.crontabLines();
	answeringProgram(t, "crontab", 'echo "no crontab for agents" >&2; exit 1');
	assert.deepEqual(
		[listed, linux.crontabLines()],
		[
			{ kind: "listed", lines: ['MAILTO=""', "* * * * * make"] },
			{ kind: "listed", lines: [] },
		],
	);
});

test("crontabLines and atJobs give none on a host with no cron and no at, and a failure with its first line of error", (t) => {
	withEnvironment(t, { PATH: "/nonexistent" });
	const none = [linux.crontabLines(), linux.atJobs()];
	answeringProgram(t, "atq", 'echo "Cannot open lockfile /var/spool/cron/atjobs/.SEQ" >&2; exit 1');
	assert.deepEqual(
		[...none, linux.atJobs()],
		[
			{ kind: "listed", lines: [] },
			{ kind: "listed", lines: [] },
			{ kind: "failed", detail: "Cannot open lockfile /var/spool/cron/atjobs/.SEQ" },
		],
	);
});

// R-148: the report asks the user manager which files make a timer and its service, the unit's name after `--`.
test("userUnitFiles gives what the user manager shows of a unit's files, and a failure with its first line of error", (t) => {
	const asked = "--user show -p FragmentPath,DropInPaths,Unit -- backup.timer";
	answeringProgram(
		t,
		"systemctl",
		`[ "$*" = "${asked}" ] || { echo "not asked: $*" >&2; exit 9; }\nprintf 'Unit=backup.service\\nFragmentPath=/home/agents/.config/systemd/user/backup.timer\\nDropInPaths=\\n'`,
	);
	const shown = linux.userUnitFiles("backup.timer");
	answeringProgram(t, "systemctl", 'echo "Failed to connect to bus: No medium found" >&2; exit 1');
	assert.deepEqual(
		[shown, linux.userUnitFiles("backup.timer")],
		[
			{
				kind: "read",
				fragment: "/home/agents/.config/systemd/user/backup.timer",
				dropIns: [],
				triggers: "backup.service",
			},
			{ kind: "failed", detail: "Failed to connect to bus: No medium found" },
		],
	);
});

// R-032 Decision 2: a sweep run by hand from a login shell lists the units its timer lists.
test("userUnits of a process in a login session lists the units of the user manager of that session's account", async (t) => {
	await cgroupTree(t, `/user.slice/user-${UID}.slice/session-3.scope`, {
		[`${MANAGER}/app.slice/limen-job-2026-11-24-session-1a2b3c4d.scope/memory.current`]: "4096\n",
		[`/user.slice/user-${UID}.slice/session-3.scope/memory.current`]: "123456789\n",
	});
	assert.deepEqual(await linux.userUnits(), [
		{ unit: "limen-job-2026-11-24-session-1a2b3c4d.scope", memoryBytes: 4096, cpuMicroseconds: null },
	]);
});
