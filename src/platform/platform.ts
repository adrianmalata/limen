// The operating-system primitives Limen uses, as one interface (A-083): a process's identity and the name of the
// program it runs, liveness and signals of a process and of a process group, the CPU and memory readings of the start
// gate, the boot id that a lock's owner record carries (D-056 (1)), and the systemd user scopes every job and the
// coordinator run in (A-029): a start in a new scope, the argv of a run in a new scope that its caller waits for, a
// scope's state, a signal to a whole scope, the end of a scope, a process's own cgroup, a scope's readings, the CPU
// time of one cgroup alone, which a job's wrapper reads at every tick for the stall rule and the peak CPU share
// (A-059, M-09), the units of the user manager with their memory and CPU time, which the start queue's diagnosis ranks
// (A-036) and the seat sweep reads for the scopes of finished jobs, and the probe of
// `limen init`; what the system manager says of a unit, which the GitHub doctor and the alerts' warning of `limen
// status` read; and the user units of the seat sweep (R-032): whether the account lingers, the folder of its unit
// files, their verification, the manager's reload, a timer's enable and disable, and what the user manager says of a
// unit, which the sweep's warning of `limen status` reads; the account's processes, its user timers, the files of a
// user unit, its crontab and its `at` jobs, which the sweep's report of foreign work lists (R-060, R-148); the copy of
// one file's access ACL onto another, through which a rewrite of the seat's project registry keeps the read grants
// root's installs gave on it (R-153); and the one
// lookup of a program on PATH, through which the declared requirements, Herdr and Hunk are found (R-127), while a
// job's engine is never looked up there (src/platform/engine-install.ts). The policies built on them (birth checks,
// the stall rule, the start gate's thresholds, the lock's owner check, the names of Limen's scopes, when one ends and
// the grace before its KILL, what the sweep's install writes, src/platform/systemd-units.ts, which process is an engine
// and which work is foreign, src/runtime/foreign-work.ts) stay with their callers. Whether a cgroup holds a process
// is read from the hierarchy alone, so root's deployment gets the answer an agents' process gets. Linux is the one
// implementation; another operating system is another implementation with its own tests. A member exists only with an
// implementation: notifications stay Herdr's (src/integrations/herdr.ts).
import { linux } from "./linux.ts";

/** A process as the system reports it; `born` is its start time in clock ticks since boot, which a reused pid lacks. */
export type ProcessInfo = {
	readonly pid: number;
	readonly ppid: number;
	readonly pgid: number;
	readonly born: string;
	readonly command: string;
};
/** `absent`: no such process, or one that has exited and waits for its parent; `unavailable`: the system did not say. */
export type ProcessQueryOutcome =
	| { readonly kind: "present"; readonly process: ProcessInfo }
	| { readonly kind: "absent" }
	| { readonly kind: "unavailable" };
/** What a signal did: delivered, no such process, or not permitted (the process exists). */
export type SignalResult = "sent" | "missing" | "denied";
/** One core's cumulative time since boot, in milliseconds: idle and in total. */
export type CoreTimes = { readonly idle: number; readonly total: number };
/** The memory the system can give to new work without swapping, and all of it, in KiB. */
export type MemoryReading = { readonly availableKib: number; readonly totalKib: number };
/** How a process ended: its exit code, or the signal that ended it. */
export type ProcessEnd = { readonly code: number | null; readonly signal: NodeJS.Signals | null };
/**
 * What runs in a new user scope: the scope's unit, the program with its words, and its environment and folder; `output`
 * is the descriptor of an open file that takes its standard output and error, which are ignored without one. `ran`
 * tells, for a command that can end before a read sees it run, whether it ran: a mark the command itself left, since
 * its exit code alone cannot tell its own failure from the start's.
 */
export type ScopedStart = {
	readonly unit: string;
	readonly command: string;
	readonly args: readonly string[];
	readonly env: NodeJS.ProcessEnv;
	readonly cwd?: string;
	readonly output?: number;
	readonly ran?: () => boolean;
};
/** A process started in a new user scope: its pid, which the scope keeps as it runs the command in place; its end. */
export type ScopedProcess = { readonly pid: number; readonly ended: Promise<ProcessEnd> };
/**
 * `ended`: every process left in the scope got SIGKILL; `gone`: no process is left in the scope, which ended or never
 * started; `failed`: the system did not end it, as it says.
 */
export type ScopeEnd =
	| { readonly kind: "ended" }
	| { readonly kind: "gone" }
	| { readonly kind: "failed"; readonly detail: string };
/**
 * `active`: a process is left in the scope, or may be, as in one systemd is still stopping (`deactivating`); `gone`: no
 * process is left in it, which ended or never started; `failed`: the system did not say, as it says.
 */
export type ScopeState =
	| { readonly kind: "active" }
	| { readonly kind: "gone" }
	| { readonly kind: "failed"; readonly detail: string };
/** The signals a whole scope gets: the TERM that starts a grace, and the KILL after it. */
export type ScopeSignal = "SIGTERM" | "SIGKILL";
/** `sent`: the system sent the signal to every process of the scope; `failed`: it did not, as it says. */
export type ScopeSignalResult = { readonly kind: "sent" } | { readonly kind: "failed"; readonly detail: string };
/**
 * `started`: a new user scope ran `true`; `missing`: the program that starts one is not on PATH; `failed`: it ran and
 * failed, as it says.
 */
export type ScopeProbe =
	| { readonly kind: "started" }
	| { readonly kind: "missing" }
	| { readonly kind: "failed"; readonly detail: string };
/** A scope's readings from its cgroup (M-09, A-052): each null when its file is gone or holds no number. */
export type ScopeReadings = {
	readonly memoryPeakBytes: number | null;
	readonly cpuMicroseconds: number | null;
	readonly oomKills: number | null;
};
/**
 * The CPU time of one cgroup (A-059): `read`, the `usage_usec` of its `cpu.stat` in microseconds, or `unreadable`, as
 * it says, a `cpu.stat` that is gone or holds no such line included.
 */
export type CpuTime =
	| { readonly kind: "read"; readonly microseconds: number }
	| { readonly kind: "unreadable"; readonly detail: string };
/**
 * A unit of the user manager as its cgroup reads now (A-036): its name, its current memory and its CPU time since it
 * started, each null when its file is gone or holds no number.
 */
export type UnitUsage = {
	readonly unit: string;
	readonly memoryBytes: number | null;
	readonly cpuMicroseconds: number | null;
};
/**
 * Whether a process is in a cgroup, as the kernel's `cgroup.events` says: `populated`, `empty` (also a cgroup whose
 * folder is gone), or `unreadable`, as it says.
 */
export type CgroupContent =
	| { readonly kind: "populated" }
	| { readonly kind: "empty" }
	| { readonly kind: "unreadable"; readonly detail: string };
/**
 * The processes of one cgroup alone, by pid, from its `cgroup.procs`, which the kernel keeps; or why it does not read
 * (T-01).
 */
export type CgroupProcesses =
	| { readonly kind: "read"; readonly pids: readonly number[] }
	| { readonly kind: "unreadable"; readonly detail: string };
/** `done`: the call to the user manager, or its verification, succeeded; `failed`: it did not, as it says. */
export type ManagerCall = { readonly kind: "done" } | { readonly kind: "failed"; readonly detail: string };
/**
 * A process of this process's account, as the process tree shows it now (R-060): its pid; its start time in clock ticks
 * since boot, which a reused pid lacks, and that time as an ISO time, null when the system gives no boot time; its argv
 * as its command line holds it, a title the process gave itself included; and its cgroup, a path of the cgroup v2
 * hierarchy, when it has one.
 */
export type AccountProcess = {
	readonly pid: number;
	readonly born: string;
	readonly startedAt: string | null;
	readonly argv: readonly string[];
	readonly cgroup: string | undefined;
};
/** What a listing of the account's scheduled work gave: its lines, none when there is nothing, or why it failed. */
export type ListedLines =
	| { readonly kind: "listed"; readonly lines: readonly string[] }
	| { readonly kind: "failed"; readonly detail: string };
/**
 * What the user manager says of the files that make one of its units (R-148): `read`, the unit's own file
 * (`fragment`, "" when it names none), the paths of its drop-ins, and for a timer the unit it triggers (`triggers`, ""
 * for a unit of another type); `failed`, as it says.
 */
export type UnitFiles =
	| {
			readonly kind: "read";
			readonly fragment: string;
			readonly dropIns: readonly string[];
			readonly triggers: string;
	  }
	| { readonly kind: "failed"; readonly detail: string };
/**
 * What a copy of one file's access ACL onto another did (R-153): `copied`; `missing`, the program that reads an ACL is
 * not on PATH, so the host has none of the programs that set one; `failed`, as the program that failed says.
 */
export type AclCopy =
	| { readonly kind: "copied" }
	| { readonly kind: "missing" }
	| { readonly kind: "failed"; readonly detail: string };

export interface Platform {
	/** The identity of the process `pid`. */
	processInfo(pid: number): Promise<ProcessQueryOutcome>;
	/** The name of the program `pid` runs, or "" when the system cannot say. */
	commandName(pid: number): string;
	/** Sends `signal` to the process `pid`; 0 only checks that it exists. */
	signalProcess(pid: number, signal: NodeJS.Signals | 0): SignalResult;
	/** Sends `signal` to every process of the group `pgid`; 0 only checks that one exists. */
	signalProcessGroup(pgid: number, signal: NodeJS.Signals | 0): SignalResult;
	/** Whether the process `pid` exists, also when it belongs to another user. */
	processAlive(pid: number): boolean;
	/** Whether a process of the group `pgid` exists, also when it belongs to another user. */
	processGroupAlive(pgid: number): boolean;
	/** The cumulative times of each core, in the order the system lists them. */
	coreTimes(): readonly CoreTimes[];
	/** The memory reading, or undefined when the system does not give it. */
	memory(): MemoryReading | undefined;
	/** The id of the current boot, which a reboot changes; undefined when the system does not give it. */
	bootId(): string | undefined;
	/**
	 * Starts `start.command` detached, as the leader of its own process group, in the new systemd user scope
	 * `start.unit`, which is collected once it ends; resolves once the command runs in that scope, and rejects when it
	 * could not start there. The scope has a lower CPU weight than one of `scopedCommand`, so that work in the background
	 * gives way to a coordinator while both want the CPU (D-310).
	 */
	startInScope(start: ScopedStart): Promise<ScopedProcess>;
	/**
	 * The argv that runs `command` in place in the new systemd user scope `unit`, which is collected once it ends, for a
	 * caller that runs it itself on its own terminal and waits for it, as the coordinator's start tool does
	 * (seat/coordinator.ts). The scope keeps systemd's default CPU weight, above that of one of `startInScope`.
	 */
	scopedCommand(unit: string, command: readonly [string, ...string[]]): readonly [string, ...string[]];
	/**
	 * Whether a process is left in the user scope `unit`, read without a signal; `cgroup`, when known, lets a scope
	 * already gone answer with no call.
	 */
	scopeState(unit: string, cgroup: string | undefined): ScopeState;
	/** Sends `signal` to every process of the user scope `unit`, `setsid` and re-parented ones included. */
	signalScope(unit: string, signal: ScopeSignal): ScopeSignalResult;
	/**
	 * Sends SIGKILL to every process of the user scope `unit` that `scopeState` finds active; a scope already gone ends
	 * with nothing to do.
	 */
	endScope(unit: string, cgroup: string | undefined): ScopeEnd;
	/** Whether a new user scope starts here, as `limen init` checks it (T-12). */
	probeUserScope(): ScopeProbe;
	/** The cgroup this process runs in, as a path of the cgroup v2 hierarchy; undefined when the system gives none. */
	ownCgroup(): string | undefined;
	/**
	 * Whether a process is in the cgroup `cgroup` or below it, from the hierarchy alone: no manager is asked, so every
	 * account that can read the hierarchy, root's deployment included, gets the same answer (R-032 review round 1,
	 * note 7).
	 */
	cgroupPopulated(cgroup: string): CgroupContent;
	/**
	 * The processes of the cgroup `cgroup` alone, a path of the cgroup v2 hierarchy as `ownCgroup` gives it, which the
	 * research runner reads after its engine's exit to write a run's end only once no other process is left (R-210, B8).
	 */
	cgroupProcesses(cgroup: string): CgroupProcesses;
	/** The readings of the cgroup `cgroup`, a path of the cgroup v2 hierarchy as `ownCgroup` gives it. */
	scopeReadings(cgroup: string): Promise<ScopeReadings>;
	/** The CPU time of the cgroup `cgroup` alone, from its `cpu.stat`, which a job's wrapper reads at every tick. */
	cpuTime(cgroup: string): Promise<CpuTime>;
	/**
	 * Each unit of the systemd user manager of this process's account, by name, as its cgroup reads now: the scopes and
	 * services in its slices, a unit's own child cgroups counted in the unit. The manager is the one of the process's
	 * own uid, whether the process runs under it or in a login session beside it; undefined when that manager has no
	 * cgroup folder, as when it does not run.
	 */
	userUnits(): Promise<readonly UnitUsage[] | undefined>;
	/** Whether systemd keeps the user manager of `account` running with no login session (its linger file). */
	lingers(account: string): boolean;
	/** The folder whose unit files the user manager of this account reads first. */
	userUnitFolder(): string;
	/** Verifies the user unit files `paths`, as the user manager would load them, before they are loaded. */
	verifyUserUnits(paths: readonly string[]): ManagerCall;
	/** Makes the user manager read its unit files again. */
	reloadUserManager(): ManagerCall;
	/** Enables the user timer `timer` and starts it at once. */
	enableUserTimer(timer: string): ManagerCall;
	/** Disables the user timer `timer` and stops it at once. */
	disableUserTimer(timer: string): ManagerCall;
	/**
	 * What the user manager prints for `is-active` or `is-failed` of its unit `unit`; undefined when it says no, so
	 * `is-failed` gives `failed` only for a unit that failed.
	 */
	userUnitState(unit: string, query: "is-active" | "is-failed"): string | undefined;
	/** The property `property` of the system manager's unit `unit` as it prints it; undefined when the call fails. */
	systemUnitProperty(unit: string, property: string): string | undefined;
	/**
	 * What the system manager prints for `is-enabled`, `is-active` or `is-failed` of its unit `unit`; undefined when it
	 * says no, so `is-failed` gives `failed` only for a unit that failed.
	 */
	systemUnitState(unit: string, query: "is-enabled" | "is-active" | "is-failed"): string | undefined;
	/** The path of the program `name` in the first folder of this process's PATH that holds it; undefined when none does. */
	programOnPath(name: string): string | undefined;
	/** Every process of this process's account, a kernel thread and a zombie aside, by pid; it signals none. */
	accountProcesses(): Promise<readonly AccountProcess[]>;
	/** The timer units the user manager of this account has loaded, in any state, transient ones included, by name. */
	userTimers(): ListedLines;
	/** What the user manager of this account says of the files of its unit `unit`, within the bound of a call to it. */
	userUnitFiles(unit: string): UnitFiles;
	/** The lines of this account's crontab; none when it has none, or when the host has no cron. */
	crontabLines(): ListedLines;
	/** The lines `atq` prints of this account's `at` jobs; none when it has none, or when the host has no `at`. */
	atJobs(): ListedLines;
	/** Gives the file `target` the access ACL of the file `source`, its mode bits among its entries. */
	copyAccessAcl(source: string, target: string): AclCopy;
}

/** The implementation in use. */
export const platform: Platform = linux;

/**
 * The shape of the id that `bootId()` gives, for a reader of a stored boot id (the lock's owner record). It comes from
 * the implementation in use, which parses the id with it.
 */
export { BOOT_ID } from "./linux.ts";
