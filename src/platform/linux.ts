// The Linux implementation of the platform adapter (src/platform/platform.ts): /proc for a process's identity, its
// cgroup, the memory reading and the boot id, ps for a program's name, kill(2) for liveness and signals, Node's
// per-core times for the CPU reading, and systemd: for scopes of the user manager, systemd-run starts one, `systemctl
// --user is-active` reads its state, `kill` signals it, the two together end it, and /sys/fs/cgroup holds its readings,
// the CPU time of its `cpu.stat` alone, and those of every unit of that manager; `systemctl` also says what the system
// manager knows of a unit; for the seat sweep's user units, the linger file under /var/lib/systemd/linger says whether
// the account's manager runs with no login, `systemd-analyze --user verify` checks a unit file, and `systemctl --user`
// reloads the manager, enables or disables a timer, lists its timers and says what it knows of a unit; for the sweep's
// report of foreign work (R-060), /proc lists the account's processes, `crontab -l` its crontab and `atq` its `at`
// jobs, and the user manager's `show` names the files of a unit (R-148); `getfacl` and `setfacl` copy one file's
// access ACL onto another (R-153). A program is found on PATH, whose folders a
// colon separates. This is the only code that runs those programs or reads that hierarchy (A-083,
// test/structure.test.ts). The parsers, and the reader of one folder of the process tree, are exported so that tests
// read fixture text instead of the machine.
import { type SpawnSyncReturns, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { cpus, homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { testKnob } from "../config.ts";
import { environmentError } from "../outcome.ts";
import { readOptional } from "../project/limen-package.ts";
import { hasCode, missingPath } from "../system-error.ts";
import type {
	AccountProcess,
	AclCopy,
	CgroupContent,
	CgroupProcesses,
	CoreTimes,
	CpuTime,
	ListedLines,
	ManagerCall,
	MemoryReading,
	Platform,
	ProcessEnd,
	ProcessQueryOutcome,
	ScopedProcess,
	ScopedStart,
	ScopeEnd,
	ScopeProbe,
	ScopeReadings,
	ScopeSignal,
	ScopeSignalResult,
	ScopeState,
	SignalResult,
	UnitFiles,
	UnitUsage,
} from "./platform.ts";

const COMMAND_NAME_TIMEOUT_MS = 2_000;
/** The program that starts a command in a new systemd user scope, in place, so that the command keeps its pid. */
const SYSTEMD_RUN = "systemd-run";
/**
 * The CPU weight of every scope Limen starts in the background; a coordinator's scope keeps systemd's default of 100. It
 * is a priority under contention, so that a coordinator still answers its owner while a job's tests run (D-310), and no
 * budget (T-43): while a core is free it takes nothing from the scope.
 */
const BACKGROUND_CPU_WEIGHT = 20;
/** The program that asks the user manager to end a scope. */
const SYSTEMCTL = "systemctl";
/** The cgroup v2 hierarchy, where a scope's readings are; the test knob LIMEN_CGROUP_ROOT names another folder. */
const CGROUP_ROOT = "/sys/fs/cgroup";
/** How long a call to the user manager may take before Limen takes it as failed. */
const SCOPE_CALL_TIMEOUT_MS = 10_000;
/** How often a start in a new scope reads its process again until the command runs: an exec raises no event. */
const SCOPE_START_POLL_MS = 10;
/**
 * The exit statuses of `systemctl is-active` for a unit that is not active: 3 (LSB "program is not running"), and 4
 * (LSB "status is unknown"), which the seat's systemd 259 gives for a unit it does not hold, a name that never existed
 * or a scope that ended and was collected (E-18). Both read alike, by the word printed with them.
 */
const NOT_ACTIVE: ReadonlySet<number> = new Set([3, 4]);
/**
 * The states `systemctl is-active` prints for a unit with no process left. It exits `NOT_ACTIVE` for every state but
 * `active` and `reloading`, a `deactivating` scope included, which may still hold processes, so the printed word
 * decides.
 */
const ENDED_STATES: ReadonlySet<string> = new Set(["inactive", "failed"]);
/**
 * How long a question to a manager about one of its units may take, as the GitHub doctor and `limen status` ask it,
 * the probes of the alerts' units and of the sweep's.
 */
const UNIT_QUESTION_TIMEOUT_MS = 3_000;
/** How long the verification of unit files may take: it loads each one and every unit it names. */
const VERIFY_TIMEOUT_MS = 30_000;
/** The folder where systemd marks each account whose user manager runs with no login session (`loginctl`). */
const LINGER_FOLDER = "/var/lib/systemd/linger";
/** The process tree, one folder per pid; the test knob LIMEN_PROC_ROOT names another, in test mode only. */
const PROCESS_TREE = "/proc";
/**
 * The clock ticks a second in which the kernel gives a process's start time (USER_HZ): 100 on every architecture the
 * seat can run, x86-64 and arm64.
 */
const TICKS_PER_SECOND = 100;
/** The words of the user manager's listing of its timers: one line each, its unit first, no header or footer. */
const TIMER_LISTING = ["--user", "list-units", "--type=timer", "--all", "--plain", "--no-legend", "--no-pager"];
/**
 * The words of the user manager's answer on the files that make one of its units, the unit's name after them (R-148):
 * its own file, its drop-ins and, for a timer, the unit it triggers, one `Name=value` line each; `--` keeps a name that
 * starts with a dash from reading as an option. The seat check of step 5.19 asks the same
 * (adrian-rebuild/tools/seat-check.mjs).
 */
export const UNIT_FILES_SHOW = ["--user", "show", "-p", "FragmentPath,DropInPaths,Unit", "--"] as const;
/** What cron says on stderr, with exit 1, for an account that has no crontab. */
const NO_CRONTAB = /^no crontab for /m;
/** The program that prints a file's ACL, and the one that sets it: both come with the package `acl`. */
const GETFACL = "getfacl";
const SETFACL = "setfacl";

/**
 * The identity in `/proc/<pid>/stat`. The command sits in parentheses and may hold spaces and parentheses itself, so
 * the fields start after the last ") "; a zombie is absent, since its pid no longer runs anything.
 */
export function parseStat(pid: number, stat: string): ProcessQueryOutcome {
	const close = stat.lastIndexOf(") ");
	if (close < 0) {
		return { kind: "unavailable" };
	}
	const fields = stat
		.slice(close + 2)
		.trim()
		.split(/\s+/);
	const ppid = Number(fields[1]);
	const pgid = Number(fields[2]);
	const born = fields[19];
	if (fields[0] === "Z") {
		return { kind: "absent" };
	}
	if (!Number.isSafeInteger(ppid) || !Number.isSafeInteger(pgid) || !born || !/^\d+$/.test(born)) {
		return { kind: "unavailable" };
	}
	return { kind: "present", process: { pid, ppid, pgid, born, command: stat.slice(stat.indexOf("(") + 1, close) } };
}

/** MemAvailable and MemTotal of `/proc/meminfo`; undefined when either is missing. */
export function parseMeminfo(text: string): MemoryReading | undefined {
	const kib = (name: string) => Number(new RegExp(`^${name}:\\s+(\\d+)`, "m").exec(text)?.[1]);
	const availableKib = kib("MemAvailable");
	const totalKib = kib("MemTotal");
	return Number.isFinite(availableKib) && Number.isFinite(totalKib) ? { availableKib, totalKib } : undefined;
}

/** The shape of a boot id: a UUID in lower-case hexadecimal, as the kernel writes it. */
export const BOOT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The boot id of `/proc/sys/kernel/random/boot_id`: its one line, a UUID; undefined for an empty or any other text. */
export function parseBootId(text: string): string | undefined {
	const id = text.trim();
	return BOOT_ID.test(id) ? id : undefined;
}

/**
 * The cgroup of `/proc/<pid>/cgroup`: the path of its cgroup v2 line, `0::<path>`; undefined when it has none, as on a
 * host with the older hierarchy only.
 */
export function parseCgroup(text: string): string | undefined {
	return /^0::(\/.*)$/m.exec(text)?.[1];
}

/** The one number of a cgroup file such as `memory.peak`; null for a missing file or any other text. */
export function parseCounter(text: string | undefined): number | null {
	const value = text?.trim() ?? "";
	return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

/** The number of the line `<key> <number>` of a cgroup file such as `cpu.stat`; null when it has none. */
export function parseKeyed(text: string | undefined, key: string): number | null {
	const value = new RegExp(`^${key} (\\d+)$`, "m").exec(text ?? "")?.[1];
	return value !== undefined && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

/**
 * The argv of `/proc/<pid>/cmdline`: its words between NUL bytes, an empty word inside kept. The NULs after the last
 * word go, those that end it and those a title the process gave itself leaves; a kernel thread's and a zombie's is
 * empty, so it has no word.
 */
export function parseCmdline(text: string): string[] {
	const words = text.split("\0");
	while (words.length > 0 && words.at(-1) === "") {
		words.pop();
	}
	return words;
}

/**
 * The timer units of the user manager's listing `text`: the first word of each line that names one, each once, sorted.
 */
export function parseTimerUnits(text: string): string[] {
	const units = text.split("\n").map((line) => line.trim().split(/\s+/)[0] ?? "");
	return [...new Set(units.filter((unit) => unit.endsWith(".timer")))].sort();
}

/**
 * The files of a unit in the user manager's answer `text` to `UNIT_FILES_SHOW` (R-148): one `Name=value` line for each
 * property, in the manager's order, not the order asked. The unit's own file is `FragmentPath`'s, its drop-ins the
 * paths `DropInPaths` separates by spaces, and the unit a timer triggers `Unit`'s; a property the answer does not hold,
 * as `Unit` of a unit that is no timer, is empty.
 */
export function parseUnitFiles(text: string): UnitFiles {
	const values = new Map<string, string>();
	for (const line of text.split("\n")) {
		const at = line.indexOf("=");
		if (at > 0) {
			values.set(line.slice(0, at), line.slice(at + 1).trim());
		}
	}
	return {
		kind: "read",
		fragment: values.get("FragmentPath") ?? "",
		dropIns: (values.get("DropInPaths") ?? "").split(/\s+/).filter(Boolean),
		triggers: values.get("Unit") ?? "",
	};
}

/**
 * The identity in `/proc/<pid>/stat`: absent when the process tree has no such folder, or the process ended while it
 * was read (ESRCH); any other failure of the read goes on (T-01), where it read as unavailable.
 */
async function processInfo(pid: number): Promise<ProcessQueryOutcome> {
	if (!Number.isSafeInteger(pid) || pid <= 0) {
		return { kind: "unavailable" };
	}
	const text = await readFile(`/proc/${pid}/stat`, "utf8").catch((error: unknown) => {
		if (missingPath(error) || hasCode(error, "ESRCH")) {
			return undefined;
		}
		throw error;
	});
	return text === undefined ? { kind: "absent" } : parseStat(pid, text);
}

/**
 * The name `ps` gives the program of `pid`; "" when it cannot say, as its exit code tells: a process that is gone, or
 * a `ps` that did not run (the platform's contract, src/platform/platform.ts). The one caller names the spawner's
 * parent with it, a description that holds no part when it is "" (src/job/creation.ts).
 */
function commandName(pid: number): string {
	const shown = spawnSync("ps", ["-o", "comm=", "-p", String(pid)], {
		encoding: "utf8",
		timeout: COMMAND_NAME_TIMEOUT_MS,
	});
	return shown.status === 0 ? (shown.stdout.trim().split("\n", 1)[0]?.trim() ?? "") : "";
}

/**
 * kill(2) on `target`: a pid, or a process group as its negative id. kill(2) says that no such process is left only by
 * ESRCH, and that one is there and another account owns it only by EPERM, so both are its answers; any other failure
 * goes on (test/structure.test.ts lists this handler among the exceptions of R-240 Decision 1).
 */
function signalTarget(target: number, signal: NodeJS.Signals | 0): SignalResult {
	try {
		process.kill(target, signal);
		return "sent";
	} catch (error) {
		if (hasCode(error, "ESRCH")) {
			return "missing";
		}
		if (hasCode(error, "EPERM")) {
			return "denied";
		}
		throw error;
	}
}

/**
 * The words of systemd-run that run a command in place in the new user scope `unit`, quietly, and collect the scope
 * once it ends, a failed one too, so a later start may take the same name; `properties` are the words that set the
 * scope's properties, and the command follows them all.
 */
function scopeWords(unit: string, ...properties: readonly string[]): string[] {
	return ["--user", "--scope", "--quiet", "--collect", `--unit=${unit}`, ...properties, "--"];
}

/**
 * The argv that runs `command` in place in the new user scope `unit`: systemd-run, as this process's or the given
 * environment's PATH finds it, with `scopeWords` and no property, then the command. Its caller runs it and waits for
 * it.
 */
function scopedCommand(unit: string, command: readonly [string, ...string[]]): readonly [string, ...string[]] {
	return [SYSTEMD_RUN, ...scopeWords(unit), ...command];
}

/**
 * A start in the new user scope `start.unit`: systemd-run asks the user manager for the scope, moves itself into it and
 * runs the command in place, so the command keeps the pid and the process group that `detached` gives it, and
 * `--collect` removes the scope once it ends, a failed one too. The scope's CPU weight is `BACKGROUND_CPU_WEIGHT`. It
 * resolves only once the command runs, so in its new scope: until then the process sits in its starter's cgroup, and the
 * end of a job's scope would end it there. A host whose user manager does not run fails here. The command's output goes
 * to `start.output` when given, else nowhere.
 */
async function startInScope(start: ScopedStart): Promise<ScopedProcess> {
	const words = scopeWords(start.unit, `--property=CPUWeight=${BACKGROUND_CPU_WEIGHT}`);
	const child = spawn(SYSTEMD_RUN, [...words, start.command, ...start.args], {
		...(start.cwd === undefined ? {} : { cwd: start.cwd }),
		detached: true,
		stdio: start.output === undefined ? "ignore" : ["ignore", start.output, start.output],
		env: start.env,
	});
	const ended = new Promise<ProcessEnd>((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
	await new Promise<void>((resolve, reject) => {
		child.once("spawn", resolve);
		child.once("error", reject);
	});
	child.unref();
	const pid = child.pid ?? 0;
	const failure = pid > 0 ? await commandRuns(pid, ended, start.ran) : "it has no pid";
	if (failure !== undefined) {
		// The host's user manager or systemd-run did not make the scope: the environment's failure (T-02, exit 4).
		throw environmentError(
			"SCOPE_START_FAILED",
			`${SYSTEMD_RUN} did not run ${start.command} in the user scope ${start.unit}: ${failure}`,
		);
	}
	return { pid, ended };
}

/**
 * Why the process `pid` did not come to run its command, or undefined once it does: its program is no longer
 * systemd-run, or it ended before a read saw the change with exit code 0 or after `ran` says it ran. One that passes
 * the bound is ended.
 */
async function commandRuns(
	pid: number,
	ended: Promise<ProcessEnd>,
	ran: (() => boolean) | undefined,
): Promise<string | undefined> {
	let end: ProcessEnd | undefined;
	void ended.then((value) => {
		end = value;
	});
	const deadline = Date.now() + SCOPE_CALL_TIMEOUT_MS;
	for (;;) {
		const info = await processInfo(pid);
		if (info.kind === "present" && info.process.command !== SYSTEMD_RUN) {
			return;
		}
		if (end !== undefined) {
			return end.code === 0 || ran?.()
				? undefined
				: `it ended with ${end.signal ?? `exit code ${end.code ?? "unknown"}`}`;
		}
		if (Date.now() >= deadline) {
			signalTarget(-pid, "SIGKILL");
			return `it did not start the scope within ${SCOPE_CALL_TIMEOUT_MS / 1000} s`;
		}
		await new Promise((resolve) => setTimeout(resolve, SCOPE_START_POLL_MS));
	}
}

/**
 * The folder of the cgroup `cgroup` in the cgroup v2 hierarchy, or in test mode in the tests' folder of the test knob
 * LIMEN_CGROUP_ROOT, which only test mode reads (T-03, R-087).
 */
function cgroupFolder(cgroup: string): string {
	return `${testKnob("LIMEN_CGROUP_ROOT") ?? CGROUP_ROOT}${cgroup}`;
}

/**
 * Whether a process is left in the scope `unit`. A scope with no process left is `gone`: its cgroup folder no longer
 * exists (the manager collected it), or `is-active` exits 3 or 4 (`NOT_ACTIVE`) and prints `inactive` or `failed`, as
 * for a scope that ended, or one that never started, such as the scope of a job whose launch failed. Every other state
 * printed with either exit, `deactivating` first, is not ended, since the scope may still hold processes; the job is
 * attempted again at the next sweep (R-027 review round 1, finding 4). Exit 0 is `active`, and any other exit a call
 * that failed, with its detail (T-01). This is the one place of that rule; the end of a scope reads it here too.
 */
function scopeState(unit: string, cgroup: string | undefined): ScopeState {
	if (cgroup !== undefined && statSync(cgroupFolder(cgroup), { throwIfNoEntry: false }) === undefined) {
		return { kind: "gone" };
	}
	const active = systemctl(["--user", "is-active", unit]);
	if (active.status !== null && NOT_ACTIVE.has(active.status)) {
		return ENDED_STATES.has(active.stdout.trim()) ? { kind: "gone" } : { kind: "active" };
	}
	const failure = callFailure(active);
	return failure === undefined ? { kind: "active" } : { kind: "failed", detail: failure };
}

/**
 * The user manager sends `signal` to every process of the scope `unit`, wherever it was re-parented and whatever group
 * it leads; a caller inside the scope gets it too.
 */
function signalScope(unit: string, signal: ScopeSignal): ScopeSignalResult {
	const failure = callFailure(systemctl(["--user", "kill", `--signal=${signal}`, unit]));
	return failure === undefined ? { kind: "sent" } : { kind: "failed", detail: failure };
}

/** SIGKILL to every process of the scope `unit` while one is left; a caller inside the scope ends with it. */
function endScope(unit: string, cgroup: string | undefined): ScopeEnd {
	const state = scopeState(unit, cgroup);
	if (state.kind !== "active") {
		return state;
	}
	const killed = signalScope(unit, "SIGKILL");
	return killed.kind === "sent" ? { kind: "ended" } : killed;
}

/** A call of systemctl, bounded as every call to a manager is. */
function systemctl(args: readonly string[], timeout = SCOPE_CALL_TIMEOUT_MS): SpawnSyncReturns<string> {
	return spawnSync(SYSTEMCTL, args, { encoding: "utf8", timeout });
}

/** What a manager prints for `args` about one of its units, trimmed; undefined for a call that fails. */
function unitAnswer(args: readonly string[]): string | undefined {
	const result = systemctl(args, UNIT_QUESTION_TIMEOUT_MS);
	return result.status === 0 ? result.stdout.trim() : undefined;
}

/** A call of `systemctl --user` with `args`, bounded as every call to a manager is. */
function userManager(args: readonly string[]): ManagerCall {
	const failure = callFailure(systemctl(["--user", ...args]));
	return failure === undefined ? { kind: "done" } : { kind: "failed", detail: failure };
}

/** `systemd-analyze --user verify` of `paths`, by its exit status, as the alerts' install reads it (seat/alerts.ts). */
function verifyUserUnits(paths: readonly string[]): ManagerCall {
	const result = spawnSync("systemd-analyze", ["--user", "verify", ...paths], {
		encoding: "utf8",
		timeout: VERIFY_TIMEOUT_MS,
	});
	const failure = callFailure(result);
	return failure === undefined ? { kind: "done" } : { kind: "failed", detail: failure };
}

/**
 * The folder of the user manager's own unit files, as systemd reads it first: `$XDG_CONFIG_HOME/systemd/user` when
 * that variable holds an absolute path, else `~/.config/systemd/user`.
 */
function userUnitFolder(): string {
	const config = process.env.XDG_CONFIG_HOME;
	return join(config && isAbsolute(config) ? config : join(homedir(), ".config"), "systemd", "user");
}

/** The linger file of `account`, which `loginctl enable-linger` makes; the test knob LIMEN_LINGER_DIR names its folder.
 */
function lingers(account: string): boolean {
	const file = join(testKnob("LIMEN_LINGER_DIR") ?? LINGER_FOLDER, account);
	return statSync(file, { throwIfNoEntry: false }) !== undefined;
}

/** systemd-run runs `true` in a new user scope, which needs the account's user manager and its bus. */
function probeUserScope(): ScopeProbe {
	const result = spawnSync(SYSTEMD_RUN, ["--user", "--scope", "--quiet", "true"], {
		encoding: "utf8",
		timeout: SCOPE_CALL_TIMEOUT_MS,
	});
	if (result.error && hasCode(result.error, "ENOENT")) {
		return { kind: "missing" };
	}
	const failure = callFailure(result);
	return failure === undefined ? { kind: "started" } : { kind: "failed", detail: failure };
}

/** Why a call did not succeed: its start's error, its first stderr line, or how it ended; none on exit 0. */
function callFailure(result: SpawnSyncReturns<string>): string | undefined {
	if (result.error) {
		return result.error.message;
	}
	if (result.status === 0) {
		return;
	}
	const said = (result.stderr ?? "").trim().split("\n", 1)[0];
	return said || (result.signal ? `ended by ${result.signal}` : `exit code ${result.status ?? "unknown"}`);
}

/**
 * This process's cgroup. A test's scope cannot move a process into a cgroup, so the tests' systemd-run gives the
 * cgroup in the test knob LIMEN_CGROUP, which every process of its scope inherits. Only test mode reads it (T-03,
 * R-087), so on the seat a spawner's environment that held it passes no wrapper outside its scope as in it.
 */
function ownCgroup(): string | undefined {
	return testKnob("LIMEN_CGROUP") ?? parseCgroup(readOptional("/proc/self/cgroup") ?? "");
}

/**
 * The processes of the cgroup `cgroup` alone: the pids its `cgroup.procs` lists, one a line, which the kernel keeps. A
 * folder or a file that is gone, or a file that holds no pid, is unreadable with why, since the reader then cannot tell
 * that no other process is left; any other failure of the read goes on (T-01).
 */
function cgroupProcesses(cgroup: string): CgroupProcesses {
	const path = `${cgroupFolder(cgroup)}/cgroup.procs`;
	const text = cgroupTextSync(path);
	if (text === undefined) {
		return { kind: "unreadable", detail: `${path} is missing` };
	}
	const lines = text.split("\n").filter((line) => line.trim() !== "");
	const pids = lines.map((line) => Number(line.trim()));
	if (pids.some((pid) => !Number.isSafeInteger(pid) || pid <= 0)) {
		return { kind: "unreadable", detail: `${path} holds a line that is no pid` };
	}
	return { kind: "read", pids };
}

/**
 * Whether a process is in the cgroup `cgroup` or below it: the `populated` line of its `cgroup.events`, which the
 * kernel keeps; a folder that is gone holds none, and a folder whose file is gone, or holds no such line, is
 * unreadable with why. Any other failure of the read goes on (T-01).
 */
function cgroupPopulated(cgroup: string): CgroupContent {
	const folder = cgroupFolder(cgroup);
	if (statSync(folder, { throwIfNoEntry: false }) === undefined) {
		return { kind: "empty" };
	}
	const events = cgroupTextSync(`${folder}/cgroup.events`);
	if (events === undefined) {
		return { kind: "unreadable", detail: `${folder}/cgroup.events is missing` };
	}
	const populated = parseKeyed(events, "populated");
	if (populated === 1 || populated === 0) {
		return { kind: populated === 1 ? "populated" : "empty" };
	}
	return { kind: "unreadable", detail: `${folder}/cgroup.events holds no populated line` };
}

/** The peak memory, the CPU time and the OOM kills of the cgroup `cgroup`, from its own files. */
async function scopeReadings(cgroup: string): Promise<ScopeReadings> {
	const folder = cgroupFolder(cgroup);
	const [peak, cpu, events] = await Promise.all(
		["memory.peak", "cpu.stat", "memory.events"].map((name) => cgroupText(`${folder}/${name}`)),
	);
	return {
		memoryPeakBytes: parseCounter(peak),
		cpuMicroseconds: parseKeyed(cpu, "usage_usec"),
		oomKills: parseKeyed(events, "oom_kill"),
	};
}

/**
 * The `usage_usec` of the cgroup `cgroup`'s own `cpu.stat`, the one file a job's wrapper reads at every tick (A-059):
 * a file that is gone and one that holds no such line are each unreadable, with why; any other failure of the read
 * goes on (T-01), to the wrapper's side channel of the scope's samples (src/runtime/wrapper.ts).
 */
async function cpuTime(cgroup: string): Promise<CpuTime> {
	const path = `${cgroupFolder(cgroup)}/cpu.stat`;
	const text = await cgroupText(path);
	if (text === undefined) {
		return { kind: "unreadable", detail: `${path} is missing` };
	}
	const microseconds = parseKeyed(text, "usage_usec");
	return microseconds === null
		? { kind: "unreadable", detail: `${path} holds no usage_usec line` }
		: { kind: "read", microseconds };
}

/**
 * The cgroup of the systemd user manager of this process's own account (R-032 review round 1, note 6):
 * `user@<uid>.service` in the slice `user-<uid>.slice`, `uid` the process's own, never another slice's, whether the
 * process runs in that manager (the sweep's timer, a job's scope) or in a login session beside it (a sweep run by
 * hand, R-032 Decision 2). The path above the slice is the one the process's own cgroup holds when it lies in that
 * slice, else systemd's `/user.slice`; undefined for a process with no uid.
 */
function userManagerOf(cgroup: string | undefined, uid: number | undefined): string | undefined {
	if (uid === undefined) {
		return undefined;
	}
	const slice = `user-${uid}.slice`;
	const above = cgroup === undefined ? undefined : new RegExp(`^(.*)/${slice}(?:/|$)`).exec(cgroup)?.[1];
	return `${above ?? "/user.slice"}/${slice}/user@${uid}.service`;
}

/** A cgroup folder's name that is a unit's, a scope or a service; a slice holds units, and any other name a unit's child. */
const UNIT_NAME = /\.(?:scope|service)$/;

/**
 * The units of the user manager of this process's account (A-036): every scope and service below the manager's cgroup,
 * in its slices too, by name, with `memory.current` and the `usage_usec` of `cpu.stat`. A unit's child cgroups are
 * counted in the unit's own files, so the walk does not enter a unit. A manager whose folder does not exist is no
 * manager, never an empty listing, so no reader takes a missing manager for one with no unit (T-01). A folder below it
 * that is gone holds no unit, since a unit can end while the walk reads; any other failure goes on.
 */
async function userUnits(): Promise<readonly UnitUsage[] | undefined> {
	const manager = userManagerOf(ownCgroup(), process.getuid?.());
	if (manager === undefined || statSync(cgroupFolder(manager), { throwIfNoEntry: false }) === undefined) {
		return undefined;
	}
	const units: UnitUsage[] = [];
	const walk = async (folder: string): Promise<void> => {
		const entries = await readdir(folder, { withFileTypes: true }).catch((error: unknown) => {
			if (hasCode(error, "ENOENT")) {
				return [];
			}
			throw error;
		});
		for (const entry of entries.filter((each) => each.isDirectory())) {
			const path = `${folder}/${entry.name}`;
			if (!UNIT_NAME.test(entry.name)) {
				await walk(path);
				continue;
			}
			const [memory, cpu] = await Promise.all([cgroupText(`${path}/memory.current`), cgroupText(`${path}/cpu.stat`)]);
			units.push({
				unit: entry.name,
				memoryBytes: parseCounter(memory),
				cpuMicroseconds: parseKeyed(cpu, "usage_usec"),
			});
		}
	};
	await walk(cgroupFolder(manager));
	return units.sort((a, b) => a.unit.localeCompare(b.unit));
}

/** A file of a cgroup; undefined when it is missing, as every file of a scope is once the scope is gone. */
async function cgroupText(path: string): Promise<string | undefined> {
	return readFile(path, "utf8").catch((error: unknown) => {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	});
}

/** `cgroupText` with no wait, for a reader whose caller takes its answer at once. */
function cgroupTextSync(path: string): string | undefined {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT")) {
			return undefined;
		}
		throw error;
	}
}

function coreTimes(): readonly CoreTimes[] {
	return cpus().map(({ times }) => ({
		idle: times.idle,
		total: Object.values(times).reduce((sum, value) => sum + value, 0),
	}));
}

/** The path of `name` in the first folder of this process's PATH that holds it, an empty entry skipped. */
function programOnPath(name: string): string | undefined {
	for (const folder of (process.env.PATH ?? "").split(":")) {
		const candidate = `${folder}/${name}`;
		if (folder !== "" && existsSync(candidate)) {
			return candidate;
		}
	}
	return undefined;
}

/** The process tree: `/proc`, or in test mode the folder of the test knob LIMEN_PROC_ROOT (T-03). */
function processTree(): string {
	return testKnob("LIMEN_PROC_ROOT") ?? PROCESS_TREE;
}

/**
 * Every process of this process's account (R-060): each numbered folder of the process tree that the account owns,
 * read from its `cmdline`, `cgroup` and `stat`, with its start time from the boot time (`btime`) of the tree's `stat`.
 * A process with no command line (a kernel thread) and one that has exited (a zombie, or one gone while the walk reads
 * it) is no process to list; any other failure to read the tree goes on (T-01).
 */
async function accountProcesses(): Promise<readonly AccountProcess[]> {
	const tree = processTree();
	const boot = parseKeyed(readOptional(join(tree, "stat")), "btime");
	const uid = process.getuid?.();
	const found: AccountProcess[] = [];
	for (const name of await readdir(tree)) {
		const read = /^\d+$/.test(name) ? await accountProcess(join(tree, name), Number(name), uid, boot) : undefined;
		if (read !== undefined) {
			found.push(read);
		}
	}
	return found.sort((a, b) => a.pid - b.pid);
}

/**
 * The process of the tree's folder `folder`, pid `pid`, when the account `uid` owns it, with its start time from the
 * boot time `boot` in seconds since the epoch; undefined for another account's process, a kernel thread, a zombie and a
 * process that ended while it was read. Exported for its test, which cannot chown a folder, so it gives an account
 * other than the folder's owner.
 */
export async function accountProcess(
	folder: string,
	pid: number,
	uid: number | undefined,
	boot: number | null,
): Promise<AccountProcess | undefined> {
	try {
		if ((await stat(folder)).uid !== uid) {
			return undefined;
		}
		const [cmdline, cgroup, status] = await Promise.all(
			["cmdline", "cgroup", "stat"].map((file) => readFile(join(folder, file), "utf8")),
		);
		const argv = parseCmdline(cmdline ?? "");
		const info = parseStat(pid, status ?? "");
		if (argv.length === 0 || info.kind !== "present") {
			return undefined;
		}
		const { born } = info.process;
		const since = (Number(born) * 1000) / TICKS_PER_SECOND;
		const startedAt = boot === null ? null : new Date(boot * 1000 + since).toISOString();
		return { pid, born, startedAt, argv, cgroup: parseCgroup(cgroup ?? "") };
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ESRCH")) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The timer units of this account's user manager, from its listing of loaded units of type timer in every state, so a
 * transient one and one that is not running count too; a call that fails says why (T-01).
 */
function userTimers(): ListedLines {
	const listed = systemctl(TIMER_LISTING);
	const failure = callFailure(listed);
	return failure === undefined
		? { kind: "listed", lines: parseTimerUnits(listed.stdout) }
		: { kind: "failed", detail: failure };
}

/**
 * What the user manager of this account says of the files of its unit `unit` (R-148), bounded as every call to a
 * manager is; a call that fails says why (T-01).
 */
function userUnitFiles(unit: string): UnitFiles {
	const shown = systemctl([...UNIT_FILES_SHOW, unit]);
	const failure = callFailure(shown);
	return failure === undefined ? parseUnitFiles(shown.stdout) : { kind: "failed", detail: failure };
}

/** The lines `program` with `args` prints; none when the host has no such program; a call that fails says why. */
function programLines(program: string, args: readonly string[]): ListedLines | SpawnSyncReturns<string> {
	const result = spawnSync(program, args, { encoding: "utf8", timeout: SCOPE_CALL_TIMEOUT_MS });
	if (result.error && hasCode(result.error, "ENOENT")) {
		return { kind: "listed", lines: [] };
	}
	return result;
}

/** The lines of a call that succeeded, empty ones dropped; why one that did not failed (`callFailure`). */
function linesOf(result: SpawnSyncReturns<string>): ListedLines {
	const failure = callFailure(result);
	return failure === undefined
		? { kind: "listed", lines: result.stdout.split("\n").filter(Boolean) }
		: { kind: "failed", detail: failure };
}

/** `crontab -l`: the lines of the account's crontab; none when cron says it has none, or when the host has no cron. */
function crontabLines(): ListedLines {
	const result = programLines("crontab", ["-l"]);
	if ("kind" in result) {
		return result;
	}
	return result.status === 1 && NO_CRONTAB.test(result.stderr ?? "") ? { kind: "listed", lines: [] } : linesOf(result);
}

/** `atq`: one line for each `at` job of the account; none when it has none, or when the host has no `at`. */
function atJobs(): ListedLines {
	const result = programLines("atq", []);
	return "kind" in result ? result : linesOf(result);
}

/**
 * `getfacl -cp <source>`, the entries of the access ACL of `source` with no header and no warning about its absolute
 * path, piped into `setfacl -P --set-file=- <target>`, which gives `target` the same entries (R-153). No getfacl on PATH
 * is `missing`; either program that does not succeed is `failed`, named with what it says.
 */
function copyAccessAcl(source: string, target: string): AclCopy {
	const read = spawnSync(GETFACL, ["-cp", source], { encoding: "utf8", timeout: SCOPE_CALL_TIMEOUT_MS });
	if (read.error && hasCode(read.error, "ENOENT")) {
		return { kind: "missing" };
	}
	const unread = callFailure(read);
	if (unread !== undefined) {
		return { kind: "failed", detail: `${GETFACL} -cp ${source} failed: ${unread}` };
	}
	const set = spawnSync(SETFACL, ["-P", "--set-file=-", target], {
		encoding: "utf8",
		input: read.stdout,
		timeout: SCOPE_CALL_TIMEOUT_MS,
	});
	const unset = callFailure(set);
	return unset === undefined
		? { kind: "copied" }
		: { kind: "failed", detail: `${SETFACL} -P --set-file=- ${target} failed: ${unset}` };
}

export const linux: Platform = {
	processInfo,
	commandName,
	signalProcess: (pid, signal) => signalTarget(pid, signal),
	signalProcessGroup: (pgid, signal) => signalTarget(-pgid, signal),
	processAlive: (pid) => signalTarget(pid, 0) !== "missing",
	processGroupAlive: (pgid) => signalTarget(-pgid, 0) !== "missing",
	coreTimes,
	memory: () => parseMeminfo(readOptional("/proc/meminfo") ?? ""),
	bootId: () => parseBootId(readOptional("/proc/sys/kernel/random/boot_id") ?? ""),
	startInScope,
	scopedCommand,
	scopeState,
	signalScope,
	endScope,
	probeUserScope,
	ownCgroup,
	cgroupPopulated,
	cgroupProcesses,
	scopeReadings,
	cpuTime,
	userUnits,
	lingers,
	userUnitFolder,
	verifyUserUnits,
	reloadUserManager: () => userManager(["daemon-reload"]),
	enableUserTimer: (timer) => userManager(["enable", "--now", timer]),
	disableUserTimer: (timer) => userManager(["disable", "--now", timer]),
	userUnitState: (unit, query) => unitAnswer(["--user", query, unit]),
	systemUnitProperty: (unit, property) => unitAnswer(["show", "-P", property, unit]),
	systemUnitState: (unit, query) => unitAnswer([query, unit]),
	programOnPath,
	accountProcesses,
	userTimers,
	userUnitFiles,
	crontabLines,
	atJobs,
	copyAccessAcl,
};
