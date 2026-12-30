// The shared throwaway test project every scenario runs on: a temp Git repo after a real `limen init` with its
// published copy, which its prompts and settings read (`republish`, R-133, R-137), an environment built from an
// allow-list in test mode, a clock that stands at the project's creation until a test moves it (`advanceClock`,
// R-258) or breaks it (`breakClock`, R-264) and whose time a test reads (`clockNow`, R-265), an install root of the
// engine in place of root's /opt/limen-engine, whose Pi CLI file runs
// the scripted fake engine (test/fake-engine.mjs), with the bridge's and Claude Code's packages at the versions the
// engine's install declares and a job agent folder, all of the test's account (`engineInstallRoot`), and no `pi` on
// PATH, the tests' systemd-run, systemctl and systemd-analyze (`SYSTEMD_RUN`, `SYSTEMCTL`, `SYSTEMD_ANALYZE`), a gh
// that fails every call (`GH`), crontab and atq (`scheduleFakes`), an empty process tree for the seat sweep's report,
// with the writer of a process into such a tree (`treeProcess`), a fetch sink that records every request a Limen
// process makes, a seat with its start queue for the queue's tests (`queueSeat`), the writer of a test project's start
// reading, which writes it whole (`writeStartReading`, R-212), this process's identity as a job's live owner
// (`own`), a job's live process with no wrapper, which a stop or a steer finds (`liveProcess`, R-247), the folder of
// an in-process test's copies (`testCopyRoot`), the records that make a done job
// landable, a passed run and a reviewer's PASS at its tip (`landable`), the words of a spawn of a worker or a reviewer
// by its ticket's number, the project's own F001 unless the script names another, with the test's script as its lead
// (`spawnWords`, R-181), a place of the project's map whose `sources:` a test writes (`writeSeam`, R-167), and the
// project's guidance with a marker in each source (`commitGuidance`) and a coordinator session run to its end
// (`runCoordinator`), which the tests of what a model sees read (R-243), and the group packet of the project's ticket,
// a group of it run to its finish, and a feature of a group test beside the project's own (`commitGroupPacket`,
// `ranGroup`, `commitFeature`, R-244), and the files an old hosted job had beside a job's own (`HOSTED_FILES`,
// `addHostedFiles`, R-245), and the texts of a job's steer inbox as the steering hook takes its entries (`inboxSteers`,
// R-270). Scenarios wait on file events and FIFOs; nothing here sleeps, and only a process's exit, which raises no file
// event, is read again on a short interval (`waitJob` and `exitedWithin`, R-246).
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	watch,
	writeFileSync,
} from "node:fs";
import {
	chmod,
	cp,
	mkdir,
	mkdtemp,
	open,
	readdir,
	readFile,
	realpath,
	rename,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { atomicWrite, atomicWriteSync } from "../src/atomic-write.ts";
import {
	arrayOf,
	at,
	boolean,
	numberIn,
	object,
	oneOf,
	optionalFields,
	string,
	type Validator,
} from "../src/boundary.ts";
import { armedFolder } from "../src/clock.ts";
import { type RecordedCriteria, reviewCriteria } from "../src/job/criteria.ts";
import { dueFiling } from "../src/job/filing.ts";
import { isTerminal, makeJobId, repositoryOf, TERMINAL_STATES } from "../src/job/job.ts";
import { jobLabel } from "../src/job/label.ts";
import {
	type CriteriaRun,
	emptyRecord,
	type Identity,
	type JobRecord,
	jobFolders,
	readRecord,
	readRecordSync,
	serialized,
} from "../src/job/record.ts";
import { ticketNumberOf, ticketRounds } from "../src/job/rounds.ts";
import { reviewVerdict } from "../src/job/verdict.ts";
import { lockPath } from "../src/lock.ts";
import { ownerRequest } from "../src/owner/request.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../src/platform/engine-install.ts";
import { UNIT_FILES_SHOW } from "../src/platform/linux.ts";
import { platform } from "../src/platform/platform.ts";
import { branchTip } from "../src/project/git.ts";
import { PROJECT_LIMITS } from "../src/project/limits.ts";
import type { Module } from "../src/project/modules.ts";
import { COPY_FOLDER, copyFolder, copyLayout, copyTrees, readCopy, treeName } from "../src/project/published-copy.ts";
import { type BridgeView, HISTORY_REPLACED, PRESET, type ViewRecord } from "../src/runtime/bridge-view.ts";
import { registrationFile } from "../src/runtime/coordinator-registration.ts";
import { coordinatorHooks } from "../src/runtime/coordinator-session.ts";
import { runScope } from "../src/runtime/launcher.ts";
import { worktreeRootOf } from "../src/runtime/pruning.ts";
import { GATE_FILE, type Reading } from "../src/runtime/queue-reading.ts";
import { askedJudgments, GATE_ID } from "../src/spec/acceptance.ts";
import { BOARD, treeBoard } from "../src/spec/board.ts";
import { ticketTitle } from "../src/spec/tickets.ts";
import { hasCode } from "../src/system-error.ts";
import { checkedJson, stringsByName } from "./checked-json.ts";
import { withEnvironment } from "./environment.ts";
import { readOutcome } from "./final-line.ts";

export const LIMEN = fileURLToPath(new URL("../bin/limen", import.meta.url));
const FAKE_ENGINE = fileURLToPath(new URL("./fake-engine.mjs", import.meta.url));
/** How often a wait for a process reads it again: an exit raises no file event (`WAITER`, `exitedWithin`). */
const PROCESS_POLL_MS = 50;

/**
 * Whether the process `pid` has exited: gone, or a zombie that its parent has not reaped yet, as a blocked parent
 * leaves one (A-088).
 */
export function processExited(pid: number): boolean {
	try {
		const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
		return stat[stat.lastIndexOf(") ") + 2] === "Z";
	} catch {
		return true;
	}
}

/**
 * Where the wait of `waitJob` stands on a job folder: settled at the record's terminal state, or not yet, with `poll`
 * when only a read can see the change it waits for, since the change is a process's exit.
 */
export type JobWait = { readonly settled: string } | { readonly poll: boolean };

/**
 * The check of `WAITER` on the job folder `dir`, whose lock is the file `lock` (`lockPath`, src/lock.ts): settled once
 * the record's state is one of `terminal`, the process the record names has exited, no criteria run (R-159) and no
 * filing (R-070) of the record is `pending`, and the lock is gone. The wrapper writes the terminal record first and
 * then finishes, and while its process lives a reader of the job's liveness still counts it alive (A-088); a run's and
 * a filing's runners write the record, their files, a worktree and a commit on the project's `main` after the end, and
 * the criteria runner writes its outcome under the job's lock and releases the lock after it (N6 of R-083, R-246). A
 * live process or a pending run or filing asks for a `poll`; a state that is starting or running, or a lock that
 * stands, changes with a file event in the folder. The record is read by the record module's validator
 * (`readRecordSync`, T-27 (2)), so a record that does not read throws its BAD_DATA; a missing record, or a state that
 * is neither starting, running nor terminal, throws too. It is the child's code too (`WAITER`), so it names nothing
 * but Node's globals, `processExited` and the child's imports.
 */
export function jobWait(dir: string, terminal: readonly string[], lock: string): JobWait {
	const record = readRecordSync(dir);
	if (record === undefined) {
		throw new Error(`${dir} holds no job record to wait on`);
	}
	const state = record.state;
	if (state === "starting" || state === "running") {
		return { poll: false };
	}
	if (!terminal.includes(state)) {
		throw new Error(`job state ${JSON.stringify(record.state)} is neither running nor terminal`);
	}
	const pid = record.identity?.pid;
	const runs = record.criteriaRuns ?? [];
	const pending = runs.some((run) => run.outcome === "pending") || record.filing?.outcome === "pending";
	if ((pid && !processExited(pid)) || pending) {
		return { poll: true };
	}
	return existsSync(lock) ? { poll: false } : { settled: state };
}

/**
 * The child `waitJob` runs, so its caller stays synchronous: it watches the job folder (argument 1) and prints the
 * record's state once `jobWait` with the terminal states (argument 2, JSON) and the folder's lock (argument 3) settles
 * it, read again on each file event, every second, and every `PROCESS_POLL_MS` once it asks for a poll. The one-second
 * re-check closes the gap of a watch that starts late, as in `until`; a check that throws ends the child with its
 * error, which `waitJob` reports. It imports the record module by its URL, since its code runs from no file.
 */
const WAITER = `
import { existsSync, readFileSync, watch } from "node:fs";
import { readRecordSync } from ${JSON.stringify(new URL("../src/job/record.ts", import.meta.url).href)};
${processExited.toString()}
${jobWait.toString()}
const [dir, terminal, lock] = [process.argv[1], JSON.parse(process.argv[2]), process.argv[3]];
let done = false;
let poll;
const watcher = watch(dir, () => settle());
const recheck = setInterval(() => settle(), 1000);
function settle() {
	if (done) {
		return;
	}
	const wait = jobWait(dir, terminal, lock);
	if ("settled" in wait) {
		done = true;
		watcher.close();
		clearInterval(recheck);
		clearInterval(poll);
		process.stdout.write(wait.settled);
		return;
	}
	if (wait.poll) {
		poll ??= setInterval(() => settle(), ${PROCESS_POLL_MS});
	}
}
settle();
`;
/** The bound of one `waitJob`: below the suite's 180-second test timeout, which cannot fire while `spawnSync` blocks. */
const WAIT_MS = 120_000;
/** How long cleanup goes on stopping the project's processes; SIGKILL ends a process within milliseconds. */
const STOP_MS = 10_000;

export type TestProject = {
	readonly parent: string;
	readonly root: string;
	readonly bin: string;
	/** Pi's CLI file in the project's install root: the fake engine, which a test also starts as a coordinator's Pi. */
	readonly pi: string;
	readonly env: Readonly<Record<string, string>>;
	cleanup(): Promise<void>;
};
export type Run = { readonly stdout: string; readonly stderr: string; readonly status: number };
export type RunOptions = { readonly cwd?: string; readonly env?: Readonly<Record<string, string>> };

export const TICKET = "spec/features/active/F001-demo/ticket.md";
const report = `Done: ż € 🦀 stay whole.\n${"Done: one report line, long enough to count.\n".repeat(200)}Note check: not proven yet: none`;
export const FINAL = { text: report, line: report.replaceAll("\n", "\\n") };
/** The project's one ticket, its `## Acceptance` typed, since a spawn of a job of it records its criteria (R-063). */
const ticket = `---
touches:
  - demo.place
opened: 2026-10-06
---

# F001 · The demo project has one ticket

## Outcome

A throwaway project for one test file.

## Acceptance

- AC-1 Judgment: The project holds this one ticket.
`;
/**
 * The task Limen builds for a worker of the project's ticket before a seam and a lead (T-07, R-182): its path, its
 * Outcome, its criteria and who answers them, from the text above.
 */
export const PROJECT_TASK = [
	"## Ticket",
	"",
	TICKET,
	"",
	"## Outcome",
	"",
	"A throwaway project for one test file.",
	"",
	"## Criteria",
	"",
	"- AC-1 Judgment: The project holds this one ticket.",
	"",
	"The reviewer will judge the Judgments.",
].join("\n");
const node = (kind: string, id: string, parent: string) => `---
schema: architecture-map/1
kind: ${kind}
id: ${id}
project: demo
title: ${id}
status: ready
parent: ${parent}
sources:
  - README.md
---
`;

/** The map file of the place `demo.seam` of the project, which the tests of the map's ticket sources write (R-167). */
export const SEAM = ".limen/picture/nodes/demo.seam.md";

/**
 * The text of `SEAM`: a module of the project's `demo` whose `sources:` list `sources`, the first at line 10 of the
 * file.
 */
export function seamText(sources: readonly string[]): string {
	const front = ["schema: architecture-map/1", "kind: module", "id: demo.seam", "project: demo", "title: Seam"];
	return [
		"---",
		...front,
		"status: ready",
		"parent: demo",
		"sources:",
		...sources.map((s) => `  - ${s}`),
		"---",
		"",
	].join("\n");
}

/** Writes `SEAM` of the project at `root` as `seamText` gives it for `sources`. */
export async function writeSeam(root: string, sources: readonly string[]): Promise<void> {
	await writeFile(join(root, SEAM), seamText(sources));
}

/** The readings the tests' systemd-run writes into the folder of each scope it starts. */
export const SCOPE_READINGS = { memoryPeakBytes: 52_428_800, cpuMicroseconds: 2_500_000, oomKills: 0 } as const;

/**
 * The words of the seat sweep's listing of the user timers (src/platform/linux.ts), which the tests' systemctl answers.
 */
const TIMER_LISTING = "--user list-units --type=timer --all --plain --no-legend --no-pager";
/** The words of the sweep's question on a unit's files, its name after them, which the tests' systemctl answers. */
const UNIT_FILES = UNIT_FILES_SHOW.join(" ");

/** The cgroup the tests' systemd gives the scope `unit`: where a user scope of systemd's own lives. */
export function fakeCgroup(unit: string): string {
	return `${fakeManager()}/app.slice/${unit}`;
}
/**
 * The cgroup of the tests' user manager, the account's own, which `userUnits` lists (src/platform/linux.ts); a test
 * project and `fakeSystemd` make its folder, as a seat whose account lingers has it.
 */
export function fakeManager(): string {
	const uid = process.getuid?.() ?? 0;
	return `/user.slice/user-${uid}.slice/user@${uid}.service`;
}
/** The shell text of `fakeCgroup`, for the scripts below. */
const CGROUP_OF_UNIT = "/user.slice/user-$(id -u).slice/user@$(id -u).service/app.slice";

/**
 * The tests' systemd-run (T-28 (5); the seat checks the real one in `## Deployment` 3.2, 3.7, 3.8 and 11.3). It takes
 * only the form Limen runs, `--user --scope [--quiet] [--collect] [--unit=<name>.scope] [--property=CPUWeight=<n>] [--]
 * <command>…`, and any other exits 1. It logs its words, makes the scope's folder below LIMEN_CGROUP_ROOT with
 * `SCOPE_READINGS`, and runs the command in place, its pid kept, as a real scope does; the weight has no effect here.
 * The scope's processes are the command and all it starts: each inherits LIMEN_CGROUP, the scope's cgroup, which
 * `setsid` and a new parent keep and only another scope replaces.
 */
const SYSTEMD_RUN = [
	"#!/bin/sh",
	"root=$LIMEN_CGROUP_ROOT",
	`[ -n "$root" ] || { echo "systemd-run (tests): LIMEN_CGROUP_ROOT is not set" >&2; exit 1; }`,
	`printf '%s\\n' "$*" >> "$root/systemd-run.log"`,
	"user= scope= unit=run-tests$$.scope",
	"while [ $# -gt 0 ]; do",
	"\tcase $1 in",
	"\t--user) user=1 ;;",
	"\t--scope) scope=1 ;;",
	"\t--quiet|--collect) ;;",
	`\t--unit=*.scope) unit=$(printf '%s' "$1" | sed 's/^--unit=//') ;;`,
	"\t--property=CPUWeight=[0-9]*) ;;",
	"\t--) shift; break ;;",
	`\t-*) echo "systemd-run (tests): $1 is not emulated" >&2; exit 1 ;;`,
	"\t*) break ;;",
	"\tesac",
	"\tshift",
	"done",
	'if [ -z "$user" ] || [ -z "$scope" ] || [ $# -eq 0 ]; then',
	`\techo "systemd-run (tests): only --user --scope with a command is emulated" >&2`,
	"\texit 1",
	"fi",
	`cgroup=${CGROUP_OF_UNIT}/$unit`,
	'mkdir -p "$root$cgroup"',
	`printf '%s\\n' ${SCOPE_READINGS.memoryPeakBytes} > "$root$cgroup/memory.peak"`,
	`printf 'usage_usec %s\\nuser_usec 0\\nsystem_usec 0\\n' ${SCOPE_READINGS.cpuMicroseconds} > "$root$cgroup/cpu.stat"`,
	`printf 'low 0\\nhigh 0\\nmax 0\\noom 0\\noom_kill %s\\n' ${SCOPE_READINGS.oomKills} > "$root$cgroup/memory.events"`,
	"LIMEN_CGROUP=$cgroup",
	"export LIMEN_CGROUP",
	'exec "$@"',
];
/**
 * The tests' systemctl: only `--user is-active <name>.scope` and `--user kill --signal=SIGTERM|SIGKILL <name>.scope`,
 * which it logs, the seat sweep's listing of the user timers (R-060), which prints each unit named in the file
 * `user-timers` of LIMEN_CGROUP_ROOT, none when it is absent, and the sweep's question on the files of a unit (R-148),
 * which it answers for every unit as the manager does for one whose file it does not name, so the report lists each
 * timer; neither of these two is logged. Any other call is logged and exits 1, so a stop or a disable of a timer shows
 * in the log. A scope's processes are those whose environment holds its LIMEN_CGROUP and this systemd's
 * LIMEN_CGROUP_ROOT. `is-active` prints `active` and exits 0 while the scope has a
 * process. With none it prints `inactive`, and it exits 3 while the scope's folder is there, and 4 once the folder is
 * gone (a scope that never started, or one collected after a `kill`), as the seat's systemd 259 does for a unit it does
 * not hold (E-18). `kill --signal=SIGTERM` sends SIGTERM to each process of the scope and leaves its folder, since the
 * scope lives on while a process of it does. `kill --signal=SIGKILL` sends SIGKILL to each process of the scope and
 * removes its folder, as systemd collects a scope once it is empty. With no process, either `kill` finds the scope not
 * loaded, as for systemd, and removes its folder. Unlike systemd, a scope whose processes all ended by themselves keeps
 * its folder until a `kill`.
 */
const SYSTEMCTL = [
	"#!/bin/sh",
	"root=$LIMEN_CGROUP_ROOT",
	`[ -n "$root" ] || { echo "systemctl (tests): LIMEN_CGROUP_ROOT is not set" >&2; exit 1; }`,
	`if [ "$*" = "${TIMER_LISTING}" ]; then`,
	`\t[ -f "$root/user-timers" ] && sed 's/$/ loaded active waiting A timer of the tests/' "$root/user-timers"`,
	"\texit 0",
	"fi",
	'case "$*" in',
	`"${UNIT_FILES} "*) printf 'FragmentPath=\\nDropInPaths=\\n'; exit 0 ;;`,
	"esac",
	`printf '%s\\n' "$*" >> "$root/systemctl.log"`,
	'case "$#:$1:$2:$3:$4" in',
	"3:--user:is-active:*.scope:) verb=is-active unit=$3 ;;",
	"4:--user:kill:--signal=SIGTERM:*.scope) verb=term unit=$4 ;;",
	"4:--user:kill:--signal=SIGKILL:*.scope) verb=kill unit=$4 ;;",
	`*) echo "systemctl (tests): only --user is-active or kill --signal=SIGTERM|SIGKILL <name>.scope is emulated" >&2; exit 1 ;;`,
	"esac",
	`cgroup=${CGROUP_OF_UNIT}/$unit`,
	// The grep and the subshells of the listing carry the scope too; each has ended when the list is read.
	'found=$(grep -lsxzF "LIMEN_CGROUP=$cgroup" /proc/[0-9]*/environ | xargs -r grep -lsxzF "LIMEN_CGROUP_ROOT=$root" | cut -d/ -f3)',
	"members=",
	"for pid in $found; do",
	'\t[ "$pid" = $$ ] || ! kill -0 "$pid" 2>/dev/null || members="$members $pid"',
	"done",
	'if [ "$verb" = is-active ]; then',
	'\t[ -n "$members" ] && { echo active; exit 0; }',
	"\techo inactive",
	'\t[ -d "$root$cgroup" ] || exit 4',
	"\texit 3",
	"fi",
	'if [ "$verb" = term ] && [ -n "$members" ]; then',
	"\tkill -TERM $members 2>/dev/null",
	"\texit 0",
	"fi",
	'rm -rf "$root$cgroup"',
	'if [ -z "$members" ]; then',
	`\techo "Failed to kill unit $unit: Unit $unit not loaded." >&2`,
	"\texit 1",
	"fi",
	"kill -9 $members 2>/dev/null",
	"exit 0",
];

/**
 * The tests' systemd-analyze, a declared requirement (src/platform/requirements.ts): it logs its words and passes every
 * verification, so no test reaches the machine's own; a test of a failed verification puts its own first on PATH.
 */
const SYSTEMD_ANALYZE = [
	"#!/bin/sh",
	'[ -n "$LIMEN_CGROUP_ROOT" ] && printf \'%s\\n\' "$*" >> "$LIMEN_CGROUP_ROOT/systemd-analyze.log"',
	"exit 0",
];

/**
 * The tests' crontab and atq (R-060), so that no test reads the machine's own: `crontab -l` prints the file `crontab`
 * of `folder`, or says there is none, as cron says it, and `atq` prints the file `atq` of `folder`, or nothing. Each
 * logs its words, one call a line, to `crontab.log` or `atq.log` there, and any other call exits 1, so a test sees that
 * the seat sweep only lists them.
 */
function scheduleFakes(folder: string): Readonly<Record<"crontab" | "atq", string>> {
	const [crontab, atq] = [join(folder, "crontab"), join(folder, "atq")];
	return {
		crontab: [
			"#!/bin/sh",
			`printf '%s\\n' "$*" >> ${JSON.stringify(`${crontab}.log`)}`,
			`[ "$*" = "-l" ] || { echo "crontab (tests): only -l is emulated" >&2; exit 1; }`,
			`[ -f ${JSON.stringify(crontab)} ] || { echo "no crontab for $(id -un)" >&2; exit 1; }`,
			`exec cat ${JSON.stringify(crontab)}`,
		].join("\n"),
		atq: [
			"#!/bin/sh",
			`printf '%s\\n' "$*" >> ${JSON.stringify(`${atq}.log`)}`,
			`[ $# -eq 0 ] || { echo "atq (tests): only atq with no words is emulated" >&2; exit 1; }`,
			`[ -f ${JSON.stringify(atq)} ] && exec cat ${JSON.stringify(atq)}`,
			"exit 0",
		].join("\n"),
	};
}

/** Writes the tests' crontab and atq into `bin`, with their files and logs in `folder` (`scheduleFakes`). */
export async function writeScheduleFakes(bin: string, folder: string): Promise<void> {
	for (const [name, script] of Object.entries(scheduleFakes(folder))) {
		await writeFile(join(bin, name), `${script}\n`, { mode: 0o755 });
	}
}

/**
 * The tests' gh, a declared requirement (src/platform/requirements.ts), so that a test project's `limen init` passes on
 * a host without the GitHub CLI and no test reaches the machine's own, which would call GitHub with the account's
 * login. Every call fails; a test that reads check runs writes its own gh over it.
 */
const GH = [
	"#!/bin/sh",
	'echo "gh (tests): no call is emulated; a test that reads GitHub writes its own gh" >&2',
	"exit 1",
];

/** Writes the tests' systemd-run, systemctl and systemd-analyze into `bin`. */
async function writeSystemd(bin: string): Promise<void> {
	await writeFile(join(bin, "systemd-run"), `${SYSTEMD_RUN.join("\n")}\n`, { mode: 0o755 });
	await writeFile(join(bin, "systemctl"), `${SYSTEMCTL.join("\n")}\n`, { mode: 0o755 });
	await writeFile(join(bin, "systemd-analyze"), `${SYSTEMD_ANALYZE.join("\n")}\n`, { mode: 0o755 });
}

/**
 * The tests' systemd in new folders below `folder`, for a test that runs Limen in its own process: the values of PATH
 * and LIMEN_CGROUP_ROOT that put it first, in test mode, where Limen reads that knob (src/config.ts), for
 * `withEnvironment` (test/environment.ts), so that no test reaches the machine's own systemd (`## Commands`, stage 3).
 */
export async function fakeSystemd(
	folder: string,
): Promise<{ readonly PATH: string; readonly LIMEN_CGROUP_ROOT: string; readonly LIMEN_TEST_MODE: string }> {
	const [bin, cgroups] = [join(folder, "systemd-bin"), join(folder, "cgroup")];
	await Promise.all([mkdir(bin, { recursive: true }), mkdir(join(cgroups, fakeManager()), { recursive: true })]);
	await writeSystemd(bin);
	return { PATH: `${bin}:${process.env.PATH ?? ""}`, LIMEN_CGROUP_ROOT: cgroups, LIMEN_TEST_MODE: "1" };
}

/** Each call of the tests' `program` that used the cgroup folder `cgroups`, as its words. */
export function systemdCalls(cgroups: string, program: "systemd-run" | "systemctl"): string[] {
	const log = join(cgroups, `${program}.log`);
	return existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
}

/** Each call of the project's systemd-run or systemctl, as its words. */
export function scopeCalls(project: TestProject, program: "systemd-run" | "systemctl"): string[] {
	return systemdCalls(project.env.LIMEN_CGROUP_ROOT ?? "", program);
}

/** A folder below `parent` whose systemd-run fails as on a host where the account's user instance does not run. */
export async function failingSystemdRun(parent: string): Promise<string> {
	const folder = join(parent, "failing-systemd-run");
	await mkdir(folder, { recursive: true });
	const script = ["#!/bin/sh", 'echo "Failed to connect to bus: No medium found" >&2', "exit 1"];
	await writeFile(join(folder, "systemd-run"), `${script.join("\n")}\n`, { mode: 0o755 });
	return folder;
}

/** The project's PATH with a systemd-run first that fails as on a host without the account's user instance. */
export async function pathWithFailingScope(project: TestProject): Promise<string> {
	return `${await failingSystemdRun(project.parent)}:${project.env.PATH}`;
}

/** A folder below `parent` whose systemctl fails every call, as it does when the user manager cannot be reached. */
export async function failingSystemctl(parent: string): Promise<string> {
	const folder = join(parent, "failing-systemctl");
	await mkdir(folder);
	const script = ["#!/bin/sh", 'echo "Failed to connect to bus: No medium found" >&2', "exit 1"];
	await writeFile(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return folder;
}

/**
 * The project's PATH with a systemctl first that fails every call, as it does when the user manager cannot be reached.
 */
export async function pathWithFailingScopeEnd(project: TestProject): Promise<string> {
	return `${await failingSystemctl(project.parent)}:${project.env.PATH}`;
}

/** A process of a tests' scope: its pid, and how it ended, or "still running" once its test ended first. */
export type ScopeProcess = { readonly pid: number; readonly end: () => Promise<string> };

/**
 * A process of the tests' scope whose cgroup is `cgroup`, as the tests' systemd marks one (its LIMEN_CGROUP), for a
 * test that runs Limen in its own process with `fakeSystemd`. It is detached into a process group of its own, as a
 * process the engine detached is, runs the CommonJS `setup` with `args` as its words (a signal handler, say), and then
 * waits; it resolves once that setup ran. Its end is `exit <code>` or the signal that ended it; the wait for it ends
 * with the test `t` (R-246), and the test kills the process after the test.
 */
export async function scopeProcess(
	t: TestContext,
	cgroup: string,
	setup = "",
	args: readonly string[] = [],
): Promise<ScopeProcess> {
	const code = `${setup}\nsetInterval(() => {}, 1 << 30);\nprocess.stdout.write("ready\\n");\n`;
	const env = { ...process.env, LIMEN_CGROUP: cgroup };
	const child = spawn(process.execPath, ["-e", code, ...args], {
		detached: true,
		stdio: ["ignore", "pipe", "ignore"],
		env,
	});
	t.after(() => child.kill("SIGKILL"));
	const exited: Promise<string> = once(child, "exit", { signal: t.signal }).then(
		([exitCode, signal]) => (signal === null ? `exit ${exitCode}` : String(signal)),
		() => "still running",
	);
	const setUp = await Promise.race([once(child.stdout, "data").then(() => "ready"), exited]);
	if (setUp !== "ready") {
		throw new Error(`the scope's process ended before its setup ran: ${setUp}`);
	}
	return { pid: child.pid ?? 0, end: () => exited };
}

/** The project's PATH with a systemd-run first that runs the command in place in no scope at all. */
export async function pathWithUnscopedRun(project: TestProject): Promise<string> {
	const folder = join(project.parent, "unscoped-systemd-run");
	await mkdir(folder);
	const script = [
		"#!/bin/sh",
		"while [ $# -gt 0 ]; do case $1 in --) shift; break ;; -*) shift ;; *) break ;; esac; done",
		'exec "$@"',
	];
	await writeFile(join(folder, "systemd-run"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${project.env.PATH}`;
}

/**
 * The project's folder for the runner's git (D-060): a link to the first `git` on the PATH of the process that runs the
 * tests, so a test project meets the git the suite runs with, not the system's in /usr/bin. None when that git sits in
 * the node's folder `nodeFolder` (the gate's shim, which then comes first and never meets a link to itself) or there is
 * none.
 */
async function runnerGit(parent: string, nodeFolder: string): Promise<string[]> {
	const found = (process.env.PATH ?? "").split(":").find((folder) => folder !== "" && existsSync(join(folder, "git")));
	if (found === undefined || resolve(found) === resolve(nodeFolder)) {
		return [];
	}
	const folder = join(parent, "runner-git");
	await mkdir(folder);
	await symlink(resolve(found, "git"), join(folder, "git"));
	return [folder];
}

/**
 * The `maxJobs` of every limits file the fixture writes (R-062): a start refuses without one (T-03), and the tests of a
 * project run several jobs at once, so it is above what any of them starts; a test of the limit writes its own.
 */
export const PROJECT_MAX_JOBS = 100;
/**
 * The `gateCommand` of every limits file the fixture writes (R-159 Decision 13): a done job of a ticket runs the gate
 * at its tip, and `true` passes at once, so a test job's run ends with no work; the tests of the runner write their own.
 */
export const PROJECT_GATE = "true";

/**
 * Writes the limits file of the checkout of the project at `root` with `fields`, the fixture's `maxJobs`
 * (`PROJECT_MAX_JOBS`) and its `gateCommand` (`PROJECT_GATE`), each of which a field of `fields` replaces, and a field
 * whose value is undefined leaves out, replacing the file it held. Limen reads the file only from the published copy,
 * so a test publishes it with `republish` before a reader takes it (R-137).
 */
export async function writeLimits(root: string, fields: Readonly<Record<string, unknown>> = {}): Promise<void> {
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	const limits = { maxJobs: PROJECT_MAX_JOBS, gateCommand: PROJECT_GATE, ...fields };
	await writeFile(join(root, PROJECT_LIMITS), `${JSON.stringify(limits)}\n`);
}

/**
 * The `next` of MODULE_OFF for `module`: the ready request for the owner's switch (T-21 (1), R-068 Change 10), its words
 * written out here, so a test of the refusal checks them.
 */
export function moduleRequest(module: Module): string {
	return ownerRequest({
		need: `the ${module} module switched on: "modules": {"${module}": true} in .agents/limen/limits.json`,
		without: `the ${module} module stays off, and the work goes on without it`,
		question: `Do you switch the ${module} module on?`,
	});
}

/**
 * The escalation ROUNDS_SPENT names in its text for the ticket `ticket` whose rounds reached its limit (R-178 Decision
 * (9)): `limen escalate` with the ticket's number and the four parts the coordinator writes, its words written out
 * here, so a test of the refusal checks them; the refusal's `next` is null (T-37).
 */
export function roundsEscalation(ticket: string): string {
	return `limen escalate ${ticket} --problem <text> --tried <text> --why <text> --alternatives <text>`;
}

/**
 * Writes into the job archive of `p` `count` reviews of the ticket at `ticket` that ended with the verdict FAIL, each
 * one round of that ticket (A-015 L2), as the archive keeps the records of a ticket's earlier jobs (A-002).
 */
export async function spentRounds(p: TestProject, ticket: string, count: number): Promise<void> {
	const review = { verdict: "FAIL", sha: "0123456", reason: null, answers: [], findings: [] } as const;
	for (let index = 1; index <= count; index += 1) {
		const dir = join(p.root, ".limen", "archive", "2026-11", `2026-11-0${index}-review-${index}a2b3c4d`);
		await writeRecord(dir, { state: "done", role: "reviewer", ticket, review });
	}
}

/**
 * Writes the job folder `dir` with a record.json that is no JSON, as a broken disk or a hand edit leaves one, and
 * returns the folder: a record no reader takes (BAD_DATA), and whose ticket no one can tell.
 */
export async function damagedRecord(dir: string): Promise<string> {
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, "record.json"), "{ not json\n");
	return dir;
}

/** Writes a job folder of `damagedRecord` into the job archive of `p`, and returns it. */
export function damagedArchive(p: TestProject): Promise<string> {
	return damagedRecord(join(p.root, ".limen", "archive", "2026-11", "2026-11-09-review-9a2b3c4d"));
}

/** A job folder of `damagedLiveJob`, with the worktree and the branch git's worktree list names for its job. */
export type DamagedJob = { readonly dir: string; readonly worktree: string; readonly branch: string };

/**
 * Writes the job folder `id` of `.limen/jobs/` of the project at `root`, a Git repository, with the record of
 * `damagedRecord`, beside the worktree and the branch a spawn names for its job, `<worktree root>/<id>` on
 * `limen/<id>`, made by git, so that only git's worktree list, never the record, says where the job's work is.
 */
export async function damagedLiveJob(root: string, id: string): Promise<DamagedJob> {
	const branch = `limen/${id}`;
	git(root, "worktree", "add", "-q", "-b", branch, join(worktreeRootOf(root), id));
	const listed = git(root, "worktree", "list", "--porcelain")
		.split("\n")
		.find((line) => line.startsWith("worktree ") && basename(line) === id);
	const dir = await damagedRecord(join(root, ".limen", "jobs", id));
	return { dir, worktree: listed?.slice("worktree ".length) ?? "", branch };
}

/** The words of the one step of a damaged record for a job whose worktree `worktree` on `branch` git's list names. */
export function workAt(worktree: string, branch: string): string {
	return `the worktree ${worktree} on the branch ${branch} holds the job's work`;
}

/**
 * The words of the one step of a damaged record for a job whose branch `branch` of the repository `repository` still
 * holds its work while no worktree of git's list holds it, as when its worktree is gone (R-251 Change 4).
 */
export function branchAt(branch: string, repository: string): string {
	return `the branch ${branch} of ${repository} holds the job's work, and no worktree holds it`;
}

/** The words of the one step of a damaged record for the job of `dir`, whose worktree git's list does not name. */
export function noWorktreeOf(dir: string): string {
	return `git's worktree list names no worktree of job ${basename(dir)}`;
}

/**
 * The message of the BAD_DATA that every read of the record of the folder `dir` of `damagedRecord` gives: the record's
 * path and why it does not read, then the one step of a damaged record (R-237): `work`, where the job's work is, and the
 * repair of the record by hand from the job's log, the folder left where it is.
 */
export function damageMessage(dir: string, work: string): string {
	const record = join(dir, "record.json");
	const repair = `repair ${record} by hand from the job's log ${join(dir, "log")}, and leave the job folder ${dir} where it is`;
	return `${record}: expected JSON, got "{ not json\\n"; ${work}; ${repair}`;
}

/**
 * Writes the limits file of the checkout of the project at `root` with `modules` switched on and every other module
 * off (G1.10, src/project/modules.ts), and the fixture's `maxJobs` and `gateCommand` (`writeLimits`), replacing the
 * file it held.
 */
export async function switchModules(root: string, modules: readonly Module[]): Promise<void> {
	await writeLimits(root, { modules: Object.fromEntries(modules.map((name) => [name, true])) });
}

/** The routes file of a project, as src/project/routes.ts names it; written out, as the file's path is part of the fixture. */
const ROUTES_FILE = ".agents/limen/routes.json";

/** The provider, the model and the reasoning level of every role in the fixture's routes file: the fake engine runs any. */
export const PROJECT_ROUTE = { provider: "p", model: "m", thinking: "high" } as const;

/**
 * Each role's entry in the fixture's routes file (R-152): every route `PROJECT_ROUTE`, and each job role's time limit
 * the one a job had before routes came from the file, 90 minutes, so the tests' jobs run as they did.
 */
const FIXTURE_ROUTES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
	coordinator: PROJECT_ROUTE,
	worker: { ...PROJECT_ROUTE, timeout: "90m" },
	reviewer: { ...PROJECT_ROUTE, timeout: "90m" },
	researcher: { ...PROJECT_ROUTE, timeout: "90m" },
	judge: { ...PROJECT_ROUTE, timeout: "90m" },
	quality: { ...PROJECT_ROUTE, timeout: "90m" },
};

/** The fixture's team list (R-208): one team on `PROJECT_ROUTE`, so a test's group start starts one team. */
const FIXTURE_TEAMS: readonly Readonly<Record<string, unknown>>[] = [PROJECT_ROUTE];

/**
 * Writes the routes file of the checkout of the project at `root`: each role's fixture entry (`FIXTURE_ROUTES`) with
 * the fields `entries` gives that role over its own, and the team list `teams`, a group's teams in order, or no team
 * key for null, replacing the file it held. Limen reads the file only from the published copy, so a test publishes it
 * with `republish` before a start reads it (R-152, R-208).
 */
export async function writeRoutes(
	root: string,
	entries: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {},
	teams: readonly Readonly<Record<string, unknown>>[] | null = FIXTURE_TEAMS,
): Promise<void> {
	const routes = Object.fromEntries(
		Object.entries(FIXTURE_ROUTES).map(([role, entry]) => [role, { ...entry, ...entries[role] }]),
	);
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	const file = teams === null ? routes : { ...routes, team: teams };
	await writeFile(join(root, ROUTES_FILE), `${JSON.stringify(file)}\n`);
}

/**
 * Gives the project `p` the team list `teams`, or no team key for null, over the fixture's routes, and publishes it, so
 * the next group start takes its teams from it (R-208).
 */
export async function publishTeams(
	p: TestProject,
	teams: readonly Readonly<Record<string, unknown>>[] | null,
): Promise<void> {
	await writeRoutes(p.root, {}, teams);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** A team's route on the fake engine, which the team list of a group test gives each team of its group (R-208). */
export const TEAM_ROUTE = { provider: "fake", model: "fake-1", thinking: "high" } as const;

/** The settings of the group start of `ranGroup`: one worker slot per team, a half-hour deadline, no watch tab. */
export const GROUP_SETTINGS = ["--workers", "1", "--timeout", "30m", "--detached"] as const;

/** A member of a group as its run.json lists it: its job, its team, its role, its round and the job it continues. */
export type GroupRunMember = {
	readonly id: string;
	readonly team: string;
	readonly role: string;
	readonly round?: number;
	readonly parent?: string;
};

/**
 * The fields of a group's run.json that every start writes and that a test's own run does not set: what the run's reader
 * requires besides the run's id, root, feature and members (src/job/group-registry.ts, R-251 Change 2).
 */
export const RUN_STARTED = {
	startedAt: 0,
	teams: [],
	workersPerTeam: 1,
	deadline: 0,
	reserveMs: 60_000,
	stopped: false,
	closed: false,
} as const;

/** The members of the group `id` of the project `p`, in the order its run.json lists them now. */
export function groupMembers(p: TestProject, id: string): GroupRunMember[] {
	return JSON.parse(readFileSync(join(p.root, ".limen/groups", id, "run.json"), "utf8")).members;
}

/** The ids of the groups of the project `p` recorded for `feature`: a start's final line names no group (D-022). */
export function groupsOn(p: TestProject, feature: string): string[] {
	const groups = join(p.root, ".limen/groups");
	return readdirSync(groups).filter(
		(id) => JSON.parse(readFileSync(join(groups, id, "run.json"), "utf8")).feature === feature,
	);
}

/**
 * The environment of the job `id` of the team `team` of the group `group` in the project `p`, as a member's job has it.
 */
export function memberEnv(p: TestProject, group: string, id: string, team: string): Record<string, string> {
	return { LIMEN_JOB: "1", LIMEN_JOB_ID: id, LIMEN_CONTEXT_ROOT: p.root, LIMEN_GROUP_ID: group, LIMEN_TEAM_ID: team };
}

/**
 * Commits in the project `p` the group packet of its own ticket's feature, a brief and a file per team, team-1's a
 * draft that says the project's `FINAL` report, and publishes a team list of two teams on `TEAM_ROUTE` (R-208).
 */
export async function commitGroupPacket(p: TestProject): Promise<void> {
	const group = join(p.root, dirname(TICKET), "group");
	await mkdir(join(group, "teams"), { recursive: true });
	await writeFile(join(group, "brief.md"), "# brief\n");
	await writeFile(join(group, "teams/team-1.md"), `say ${FINAL.line}\n`);
	await writeFile(join(group, "teams/team-2.md"), "# teams/team-2\n");
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "group packet");
	await publishTeams(p, [TEAM_ROUTE, TEAM_ROUTE]);
}

/**
 * Commits in the project `p` a feature folder `feature`, `<code>-<name>` beside the project's own, with the group files
 * `files` by their path in the folder and a ticket with the front matter `ticket new` writes and a typed criterion, from
 * which a team's job records its criteria and which the ticket check of a spawn requires (R-063, R-065). The next
 * `publishTeams` publishes the commit.
 */
export async function commitFeature(
	p: TestProject,
	feature: string,
	files: Readonly<Record<string, string>> = {},
): Promise<void> {
	const [code, ...name] = basename(feature).split("-");
	const ticket = `---\nopened: 2026-12-04\n---\n\n# ${code} · ${name.join(" ")}\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n`;
	for (const [path, text] of Object.entries({ "ticket.md": ticket, ...files })) {
		await mkdir(dirname(join(p.root, feature, path)), { recursive: true });
		await writeFile(join(p.root, feature, path), text);
	}
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", `${code} packet`);
}

/** The ids of the jobs of a group that `ranGroup` ran: the draft's team-1 and team-2 jobs, and the final round's. */
export type RanGroup = {
	readonly id: string;
	readonly team1: string;
	readonly team2: string;
	readonly final: string;
};

/**
 * Commits the packet of `commitGroupPacket` in the project `p`, whose registered coordinator this process must be,
 * starts its group with `GROUP_SETTINGS`, and returns once the group finished: its two teams' draft jobs and its final
 * round's job ended done, and its finish left the coordinator's wake, the last step of a finish
 * (src/job/group-rounds.ts), so no process of the group writes in its folder any more. Each wait ends with an error
 * after `WAIT_MS`.
 */
export async function ranGroup(p: TestProject): Promise<RanGroup> {
	await commitGroupPacket(p);
	const feature = dirname(TICKET);
	const started = limen(p, ["group", "start", feature, ...GROUP_SETTINGS]);
	if (started.status !== 0) {
		throw new Error(`group start failed (${started.status}): ${started.stdout}${started.stderr}`);
	}
	const [id = ""] = groupsOn(p, feature);
	const ended = (job: string) => {
		const state = waitJob(p, job);
		if (state !== "done") {
			throw new Error(`job ${job} of group ${id} ended ${state}`);
		}
	};
	const [team1 = "", team2 = ""] = groupMembers(p, id).map((member) => member.id);
	ended(team1);
	ended(team2);
	// The finish follows the final round's end, so its member is in the run by then.
	await groupFinished(p, id);
	const final = groupMembers(p, id)[2]?.id ?? "";
	ended(final);
	return { id, team1, team2, final };
}

/**
 * Returns once the group `id` of the project `p` finished: its finish left the coordinator's wake, its last step, after
 * its result and its run's mark (src/job/group-rounds.ts). The wait ends with an error after `WAIT_MS`, so a hook's
 * setup, whose signal never aborts, may wait here as well.
 */
export async function groupFinished(p: TestProject, id: string): Promise<void> {
	const wake = join(p.root, ".limen", "project-wakes", `group-${id}`);
	if (!(await within(join(p.root, ".limen"), () => existsSync(wake), WAIT_MS))) {
		throw new Error(`group ${id} left no wake within ${WAIT_MS} ms`);
	}
}

/**
 * Gives the project `p` a `researcher` entry that is a list of two routes, which a question's two researchers take
 * since R-214 and a job route's reader refuses (`jobRoute`, ROUTE_MISSING), over the fixture's routes, and publishes
 * it.
 */
export async function publishResearcherList(p: TestProject): Promise<void> {
	const file = join(p.root, ROUTES_FILE);
	const routes = JSON.parse(await readFile(file, "utf8"));
	const route = { ...PROJECT_ROUTE, timeout: "90m" };
	await writeFile(file, `${JSON.stringify({ ...routes, researcher: [route, route] })}\n`);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** The version of Claude Code in a test project's install root: no test runs Claude Code, so it is a fixture's own. */
export const CLAUDE_CODE_VERSION = "2.0.0-test";

/** Claude Code's executable in the install root `root`: the `claude` entry of the `bin` of its package.json. */
export function claudeCodeIn(root: string): string {
	return join(engineInstallAt(root).claudeCode, "cli.js");
}

/**
 * The bridge's settings file that root's seat tool writes into the job agent folder of the install root `root`, in the
 * shape bridge 5.0.3 reads (`bridge@5.0.3/src/config.ts#L307-L316`): Claude Code's executable, and the project as the
 * one source of Claude Code's settings (D-179 (3)). The fixture writes it out itself, so a change of Limen's writer
 * that the bridge would not read fails a test.
 */
function rootBridgeSettings(root: string): string {
	return `${JSON.stringify({ provider: { pathToClaudeCodeExecutable: claudeCodeIn(root), settingSources: ["project"] } })}\n`;
}

/**
 * The job agent folder `folder` as the seat tool makes root's (D-166): a folder that only its owner writes, holding
 * the bridge's settings file `text`, which only its owner writes too, as a spawn requires
 * (src/platform/job-agent-folder.ts); by default the file names the Claude Code of the install root the folder is in.
 * `mode` and `settings`, the settings file's mode or null for no file, make an unsafe one for a refusal's test; the
 * owner is always the test's account.
 */
export async function agentFolder(
	folder: string,
	mode = 0o755,
	settings: number | null = 0o644,
	text = rootBridgeSettings(dirname(folder)),
): Promise<string> {
	await mkdir(folder);
	// The modes of mkdir and writeFile pass through the process's umask, so each mode is set after them.
	await chmod(folder, mode);
	if (settings !== null) {
		const file = join(folder, "claude-bridge.json");
		await writeFile(file, text);
		await chmod(file, settings);
	}
	return folder;
}

/**
 * The provider and the model of a route on the Claude bridge, whose folder every test project's install root holds: a
 * test gives a role this route in the routes file (`writeRoutes`), since no flag gives a job its route (R-152).
 */
export const BRIDGED = { provider: "pi-claude", model: "claude-opus-5-5" } as const;

/** A part of the engine's install that `engineInstallRoot` makes. */
export type EnginePart = "cli" | "bridge" | "agent";

/**
 * The package folder `folder`, made with each missing folder above it, holding `manifest` as its package.json. Each
 * folder and the file get a mode that no umask can make writable by group or others, as root's install has them.
 */
async function installedPackage(folder: string, manifest: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(folder, { recursive: true, mode: 0o755 });
	await writeFile(join(folder, "package.json"), `${JSON.stringify(manifest)}\n`, { mode: 0o644 });
}

/** Rewrites the package.json of the installed package `folder` to name `version`, as an install of another would. */
export async function installedAs(folder: string, version: string): Promise<void> {
	const file = join(folder, "package.json");
	const manifest = checkedJson(file, await readFile(file, "utf8"), object());
	await writeFile(file, `${JSON.stringify({ ...Object.fromEntries(manifest), version })}\n`);
}

/**
 * An install root of the engine, `name` below `parent`, laid out as root's /opt/limen-engine
 * (src/platform/engine-install.ts), with every part but those in `without`: Pi's package at its declared version,
 * whose CLI file is a file of the root's that runs the fake engine, which a job's wrapper runs with its own Node, since
 * a link would lead the root-owned check out of the root (A-025); the bridge's package at its declared version,
 * whose one extension adds nothing, since the fake engine serves every route itself; Claude Code's package, whose
 * executable no test runs; and a safe job agent folder (`agentFolder`). Its path is the test knob LIMEN_ENGINE_DIR's
 * value.
 */
export async function engineInstallRoot(
	parent: string,
	name: string,
	without: readonly EnginePart[] = [],
): Promise<string> {
	const root = join(parent, name);
	const install = engineInstallAt(root);
	await mkdir(root, { mode: 0o755 });
	if (!without.includes("cli")) {
		const bin = { pi: "dist/bundle/cli.js" };
		await installedPackage(install.pi, { name: PI.package, version: PI.version, type: "module", bin });
		await mkdir(dirname(install.piCli), { recursive: true, mode: 0o755 });
		const run = `#!/usr/bin/env node\nimport ${JSON.stringify(pathToFileURL(FAKE_ENGINE).href)};\n`;
		await writeFile(install.piCli, run, { mode: 0o755 });
	}
	if (!without.includes("bridge")) {
		const pi = { extensions: ["./index.js"] };
		await installedPackage(install.bridge, { name: BRIDGE.package, version: BRIDGE.version, type: "module", pi });
		await writeFile(join(install.bridge, "index.js"), "export default function bridge() {}\n", { mode: 0o644 });
	}
	const bin = { claude: "cli.js" };
	await installedPackage(install.claudeCode, { name: CLAUDE_CODE.package, version: CLAUDE_CODE_VERSION, bin });
	await writeFile(claudeCodeIn(root), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
	if (!without.includes("agent")) {
		await agentFolder(install.agentFolder);
	}
	return root;
}

/**
 * A new folder `name` below `parent` that holds a working `pi`, the fake engine, as the agents' own Pi on PATH, which
 * no job may run (R-127): a refusal's test puts it first on PATH.
 */
export async function folderWithPi(parent: string, name: string): Promise<string> {
	const folder = join(parent, name);
	await mkdir(folder);
	await symlink(FAKE_ENGINE, join(folder, "pi"));
	return folder;
}

/** What `republish` leaves out of a copy: the checkout's Git folder and Limen's state, neither of which `main` holds. */
const UNPUBLISHED = new Set([".git", ".limen"]);

/**
 * Writes the published copy of the project at `root` into `folder`, the folder of the copies that the knob
 * LIMEN_COPY_ROOT names (R-055 Decision 13), in the layout the owner channel writes (src/project/published-copy.ts):
 * the project's files as its checkout holds them now, its `.git` and `.limen` aside, in a new tree `.<id>-<sha>`, then
 * a new link renamed over `<id>`, then every older tree but the one the link named before removed, as the owner channel
 * keeps it for a reader that resolved the old link. The sha is a fresh id, not the checkout's commit, since a test's
 * edit is often not committed: in a repository with a commit, a new commit of HEAD's tree whose parent is HEAD
 * (`publishedCommit`), so every commit of HEAD is in the copy's history, as a ticket's must be for a spawn of it (T-22
 * (2), R-065 Change 8); else a random one. A test that edits an owner file or the board mid-run calls it again, as a
 * publication brings the edit to the prompts (R-133). It returns the copy's stable path, the link.
 */
export async function republish(root: string, folder = copyFolder()): Promise<string> {
	if (folder === COPY_FOLDER) {
		throw new Error(`republish: give the folder of the copies, or set LIMEN_COPY_ROOT in test mode, not ${folder}`);
	}
	const layout = copyLayout(await realpath(root), folder);
	await mkdir(folder, { recursive: true });
	const before = await readCopy(layout);
	const sha = publishedCommit(root) ?? randomBytes(20).toString("hex");
	await cp(root, join(folder, treeName(layout, sha)), {
		recursive: true,
		filter: (source) => !UNPUBLISHED.has(relative(root, source)),
	});
	const temporary = `${layout.link}.${sha}.tmp`;
	await symlink(treeName(layout, sha), temporary);
	await rename(temporary, layout.link);
	for (const older of await copyTrees(layout)) {
		if (older !== sha && older !== before?.sha) {
			await rm(join(folder, treeName(layout, older)), { recursive: true, force: true });
		}
	}
	return layout.link;
}

/**
 * A new commit in the repository at `root` of the tree of its HEAD, whose one parent is HEAD and whose message holds a
 * random word, so each publication has its own; it moves no ref. Undefined in a folder with no commit, a repository
 * with none or a workspace with no Git.
 */
function publishedCommit(root: string): string | undefined {
	const env = {
		...process.env,
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_AUTHOR_NAME: "Limen Test",
		GIT_AUTHOR_EMAIL: "limen@example.test",
		GIT_COMMITTER_NAME: "Limen Test",
		GIT_COMMITTER_EMAIL: "limen@example.test",
	};
	const head = spawnSync("git", ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"], {
		cwd: root,
		encoding: "utf8",
		env,
	});
	if (head.status !== 0) {
		return undefined;
	}
	const commit = head.stdout.trim();
	const words = ["commit-tree", `${commit}^{tree}`, "-p", commit, "-m", `published ${randomBytes(8).toString("hex")}`];
	return execFileSync("git", words, { cwd: root, encoding: "utf8", env }).trim();
}

/** The commit of the project's published copy, which its link names (`republish`); undefined while it has none. */
export async function copiedSha(project: TestProject): Promise<string | undefined> {
	return (await readCopy(copyLayout(project.root, project.env.LIMEN_COPY_ROOT)))?.sha;
}

/** The folder of the published copies of each in-process test, by the test's context (`testCopyRoot`). */
const testCopyRoots = new WeakMap<TestContext, Promise<string>>();

/**
 * The folder of the published copies of the in-process test `t`, one for the whole test, which this process's knob
 * LIMEN_COPY_ROOT names in test mode for it (`withEnvironment`) and which goes after it, so a reader of `src/` finds
 * each copy `republish` writes there (R-133, R-137).
 */
export function testCopyRoot(t: TestContext): Promise<string> {
	const known = testCopyRoots.get(t);
	if (known !== undefined) {
		return known;
	}
	const folder = (async () => {
		const made = await realpath(await mkdtemp(join(tmpdir(), "limen-copies-")));
		t.after(() => rm(made, { recursive: true, force: true }));
		withEnvironment(t, { LIMEN_COPY_ROOT: made });
		return made;
	})();
	testCopyRoots.set(t, folder);
	return folder;
}

/**
 * A fresh test project. `root` is the real path: macOS tmpdir is a /var symlink and Git reports /private/var. Every
 * module is off, as `limen init` leaves a project; a test that runs a module's command or role switches it on with
 * `modules`, in the limits file of the project's first commit, which also sets the fixture's `maxJobs`
 * (`switchModules`), since a start refuses without one (R-062). The commit holds the fixture's routes file too, since a
 * start refuses without its role's route (`writeRoutes`, R-152). The project's published copy holds that commit's
 * files, in the folder of the copies that the project's LIMEN_COPY_ROOT names (`republish`).
 */
export async function testProject(options: { readonly modules?: readonly Module[] } = {}): Promise<TestProject> {
	// The prefix keeps the 12 characters of the older one, so a line that wraps on a temporary path wraps as before
	// (R-085 Decision 2).
	const parent = await realpath(await mkdtemp(join(tmpdir(), "lim-project-")));
	const root = join(parent, "repo");
	const bin = join(parent, "bin");
	const cgroups = join(parent, "cgroup");
	await Promise.all([
		mkdir(bin),
		mkdir(join(parent, "home")),
		mkdir(join(parent, ".limen")),
		mkdir(join(parent, "proc")),
		mkdir(join(cgroups, fakeManager()), { recursive: true }),
	]);
	const clock = await projectClock(parent);
	// The seat's start gate has no settle, so the jobs of one test start one after another at once: the settle runs on
	// the project's clock, which stands until a test moves it (R-265 Decision 2).
	await writeFile(join(parent, ".limen", "start-gate.json"), '{"settle":"0s"}\n');
	await writeSystemd(bin);
	await writeScheduleFakes(bin, parent);
	await writeFile(join(bin, "gh"), `${GH.join("\n")}\n`, { mode: 0o755 });
	await writeFile(join(parent, "sink.mjs"), sinkSource(parent));
	const engine = await engineInstallRoot(parent, "engine");
	const nodeFolder = dirname(process.execPath);
	const env = {
		PATH: [bin, nodeFolder, ...(await runnerGit(parent, nodeFolder)), "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(
			":",
		),
		HOME: join(parent, "home"),
		TMPDIR: tmpdir(),
		// Test mode: every Limen process of the project reads the knobs below, and a job's environment carries them
		// (R-087).
		LIMEN_TEST_MODE: "1",
		LIMEN_HOME: parent,
		LIMEN_HERDR: "0",
		LIMEN_HUNK: "0",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		// Without start-reading.json the reading is unknown and the gate is open; a test writes the file to close it.
		LIMEN_START_READING: join(parent, "start-reading.json"),
		LIMEN_START_POLL_MS: "50",
		// A wrapper samples its scope's CPU time every 50 ms, not every 3 s, so a stall comes just after its window.
		LIMEN_STALL_TICK_MS: "50",
		// Limen's limits that take the process's clock (src/clock.ts), the spawn's handshake bound among them, run on this
		// file's number, which stands at the project's creation until a test moves it (`advanceClock`), so no load of the
		// machine passes them and no test waits one out (R-258).
		LIMEN_CLOCK: clock,
		// The tests' systemd keeps each scope's readings and its logs here.
		LIMEN_CGROUP_ROOT: cgroups,
		// The project's own processes run in a login session of the account, beside its user manager, whose units the
		// tests' systemd keeps under `cgroups` (`fakeCgroup`); a job's scope replaces it for the job's processes.
		LIMEN_CGROUP: `/user.slice/user-${process.getuid?.() ?? 0}.slice/session-tests.scope`,
		// The process tree the seat sweep reads for engines (R-060): an empty folder, so a run finds none of the machine's
		// own processes, and a test writes a process's files there.
		LIMEN_PROC_ROOT: join(parent, "proc"),
		// The engine's install root of the test's account, which the tests cannot give to root, and the account that
		// stands for root, the owner of its job agent folder and of the extensions a test selects (R-128).
		LIMEN_ENGINE_DIR: engine,
		LIMEN_ROOT_UID: String(process.getuid?.() ?? 0),
		// The folders above the project are not the test account's, so a root-owned check stops at the project's own.
		LIMEN_ROOT_TOP: parent,
		// The Node that runs the tests, and so every Limen process of the project and every job's Pi, lies outside the
		// project, below folders that are not the test account's, so the check of that Node stops at its own folder
		// (R-142).
		LIMEN_NODE_TOP: nodeFolder,
		// The folder of the projects' published copies, whose copy of the test project its prompts read (R-133).
		LIMEN_COPY_ROOT: join(parent, "published"),
		NODE_NO_WARNINGS: "1",
		NODE_OPTIONS: `--import=${join(parent, "sink.mjs")}`,
	};
	const made: TestProject = {
		parent,
		root,
		bin,
		pi: engineInstallAt(engine).piCli,
		env,
		cleanup: async () => {
			await stopProcesses(parent);
			// A process started outside the project's environment still ends here when its argv holds the project path.
			spawnSync("pkill", ["-f", parent]);
			await rm(parent, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
		},
	};
	await repository(root);
	const init = limen(made, ["init"]);
	if (init.status !== 0) {
		throw new Error(`limen init failed: ${init.stderr}`);
	}
	await mkdir(join(root, dirname(TICKET)), { recursive: true });
	await mkdir(join(root, ".limen/picture/nodes"), { recursive: true });
	await writeFile(join(root, TICKET), ticket);
	await writeFile(join(root, ".limen/picture/nodes/demo.md"), node("project", "demo", "null"));
	await writeFile(join(root, ".limen/picture/nodes/demo.place.md"), node("module", "demo.place", "demo"));
	await switchModules(root, options.modules ?? []);
	await writeRoutes(root);
	await commitWithBoard(root, "limen init");
	await republish(root, env.LIMEN_COPY_ROOT);
	return made;
}

/**
 * The clock file of a test project at `parent`, in a folder of its own, so that a clock's watch of the folder meets no
 * other file's events but the making of the folder `armed` of the clock's signs (src/clock.ts); it holds the real time
 * of the project's creation until a test moves it.
 */
async function projectClock(parent: string): Promise<string> {
	const clock = join(parent, "clock", "now");
	await mkdir(dirname(clock));
	await atomicWrite(clock, `${Date.now()}\n`);
	return clock;
}

/** The clock file of `project`, which its LIMEN_CLOCK names (src/clock.ts). */
function clockFileOf(project: TestProject): string {
	const file = project.env.LIMEN_CLOCK;
	if (file === undefined) {
		throw new Error("the test project names no clock file in LIMEN_CLOCK");
	}
	return file;
}

/** The time of the clock of `project`, the number of the file its LIMEN_CLOCK names (src/clock.ts). */
export async function clockNow(project: TestProject): Promise<number> {
	return Number(await readFile(clockFileOf(project), "utf8"));
}

/**
 * Moves the clock of `project`, the file its LIMEN_CLOCK names (src/clock.ts), on by `ms`: the file is rewritten whole
 * (src/atomic-write.ts), so no Limen process reads it empty, and each limit on the clock that the new time passes fires
 * in the process that armed it.
 */
export async function advanceClock(project: TestProject, ms: number): Promise<void> {
	const now = await clockNow(project);
	await atomicWrite(clockFileOf(project), `${now + ms}\n`);
}

/**
 * Breaks the clock of `project`: its file, rewritten whole, holds a word where its number was, as a clock file that
 * stops reading does, so each limit and grace pending on it, and each one armed on it after, ends through its owner's
 * way out (R-264 Decision 3 (a)). Gives the start of the failure that each such owner records, which names the file.
 */
export async function breakClock(project: TestProject): Promise<string> {
	const file = clockFileOf(project);
	await atomicWrite(file, "stopped\n");
	return `${file}: expected a whole number of epoch milliseconds`;
}

/**
 * Resolves once the process `pid` armed a timer of `ms` on the clock of `project`, by the line `ms` in its sign
 * (src/clock.ts); bounded by the test whose `signal` (`t.signal`) it is given.
 */
export async function armedOn(project: TestProject, pid: number, ms: number, signal: AbortSignal): Promise<void> {
	const folder = armedFolder(clockFileOf(project));
	await mkdir(folder, { recursive: true });
	const sign = join(folder, String(pid));
	await until(folder, () => endedLines(sign).includes(String(ms)), signal);
}

/**
 * Runs the real CLI with `args` beside the test, as `start` does, and gives its run once it ended: once the run armed a
 * timer of `ms` on the project's clock, which its sign shows (`armedOn`), the clock moves on by `ms`, so the limit that
 * timer bounds passes with no real wait (R-266). A run that ends before is given as it ended, with `armed` false, for
 * the test's assertions: a limit that runs on the machine's time arms no timer on the clock.
 */
export async function pastArmedLimit(
	project: TestProject,
	args: readonly string[],
	ms: number,
	signal: AbortSignal,
	options: RunOptions = {},
): Promise<Run & { readonly armed: boolean }> {
	const { child, done } = start(project, args, options);
	const signed = armedOn(project, child.pid ?? 0, ms, signal).then(() => true);
	const armed = await Promise.race([signed, done.then(() => false)]);
	await advanceClock(project, ms);
	return { ...(await done), armed };
}

/** The lock module's bound of a wait on a live owner, 60 s on the process's clock (src/lock.ts). */
export const LOCK_WAIT_MS = 60_000;

/**
 * The environment of a run that must not wait for a lock the test holds: its clock file does not exist, so a wait it
 * would arm there fails at once with the clock's BAD_DATA, where on the project's clock, which stands, it would hold
 * the test until the test's own timeout (R-266, the guard a bound cut short to 100 ms gave before). The run must arm
 * no other timer on its clock, which would fail as well.
 */
export function clockless(project: TestProject): Readonly<Record<string, string>> {
	return { LIMEN_CLOCK: join(project.parent, "no-clock", "now") };
}

/** A fresh test project with every module off, which cleanup removes after the test `t`. */
export async function fresh(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	return p;
}

/**
 * Commits every change of the checkout at `root` with `message` and the board, `spec/build.md`, that the commit's
 * ticket folders generate (src/spec/board.ts), as every Limen commit that changes ticket folders carries it, so that
 * `limen ticket check` and land find on main the board they generate (T-23, A-072).
 */
export async function commitWithBoard(root: string, message: string): Promise<void> {
	git(root, "add", "-A");
	await writeFile(join(root, BOARD), treeBoard(root, git(root, "write-tree")));
	git(root, "add", BOARD);
	git(root, "commit", "-q", "-m", message);
}

/** The capability frame and its cue as a model gets them, without the source comment under each heading (T-09). */
const [, FRAME = "", CUE = ""] = readFileSync(
	fileURLToPath(new URL("../templates/capability.md", import.meta.url)),
	"utf8",
)
	.replace(/^<!-- source: .* -->\n/gm, "")
	.split(/\s*## \w+\s*|\s+$/);

/**
 * The texts a test of a project's guidance counts in a model's view: the marker of each guidance source that
 * `commitGuidance` commits, among them a project register, which every Limen text that comes from the package leaves
 * unread (A-039); the package's capability frame and its cue; and a sentence of the package's agent register
 * (`templates/registers/agent.md`, `## Shared`), which every role gets.
 */
export const GUIDANCE = {
	style: "style-marker",
	register: "register-marker",
	vision: "vision-marker",
	board: "board-body-marker",
	frame: FRAME,
	cue: CUE,
	packaged: "Keep what you ran apart from what you believe, because the reader acts on each in a different way.",
} as const;

/**
 * Commits in the project `p` the project's guidance, a styleguide, a register, a vision and a board that each hold
 * their marker of `GUIDANCE`, with the files `files`, by path, and publishes the commit, since the prompts read a
 * project's guidance from its published copy (R-133).
 */
export async function commitGuidance(p: TestProject, files: Readonly<Record<string, string>> = {}): Promise<void> {
	const guidance: Readonly<Record<string, string>> = {
		".agents/limen/styleguide.md": `# Styleguide\n\n${GUIDANCE.style}\n`,
		".agents/limen/communication.md": `# Communication\n\n${GUIDANCE.register}\n`,
		"spec/vision.md": `# Vision\n\n${GUIDANCE.vision}\n`,
		[BOARD]: `# Build\n\n## Now\n\n- ${GUIDANCE.board}\n`,
		...files,
	};
	for (const [path, text] of Object.entries(guidance)) {
		await mkdir(dirname(join(p.root, path)), { recursive: true });
		await writeFile(join(p.root, path), text);
	}
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "project guidance");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/**
 * Runs one coordinator session of the project `p` to its end in the new folder `coord` of the project, on the fake
 * engine's task `say hi`, and returns the folder, which holds what the engine recorded. The engine gets every
 * coordinator hook of the running package by its own path, as the start tool passes them (R-130), then each extension
 * of `extensions`. It throws when the engine exits with another code than 0, or runs longer than `WAIT_MS`.
 */
export function runCoordinator(p: TestProject, extensions: readonly string[] = []): string {
	const coord = join(p.parent, "coord");
	mkdirSync(coord);
	writeFileSync(join(coord, "task.md"), "say hi\n");
	const loaded = [...coordinatorHooks(), ...extensions].flatMap((path) => ["--extension", path]);
	const run = spawnSync(p.pi, ["--session-dir", join(coord, "session"), ...loaded, `@${join(coord, "task.md")}`], {
		cwd: p.root,
		env: p.env,
		stdio: "ignore",
		timeout: WAIT_MS,
	});
	if (run.error) {
		throw new Error(`the coordinator session in ${coord} failed within ${WAIT_MS} ms: ${run.error.message}`, {
			cause: run.error,
		});
	}
	if (run.status !== 0) {
		throw new Error(`the coordinator session in ${coord} exited ${run.status ?? run.signal}`);
	}
	return coord;
}

/**
 * Stops every process of the project `parent` and returns once none is left. Each process the project starts inherits
 * the project's `LIMEN_HOME` (a test knob, src/config.ts, which a job's environment carries in the project's test
 * mode), so the environment names them all, a queued wrapper included, which has no engine yet and no path of the
 * project in its command line (D-063 (3)). The processes are listed again after each round of signals until the list is
 * empty: a process can start another one between the listing and its signal, and that one inherits the project's
 * environment too. The signal is SIGKILL: a stopped process (a test's SIGSTOP) holds a SIGTERM until it continues, and
 * a wrapper that ends normally writes into the folder that cleanup removes next. The platform adapter sends it
 * (src/platform/): a process that exited after the listing is `missing` and needs none. The rounds go through
 * `exitedWithin`, since an exit raises no file event. A process the system does not let the test signal, or one of the
 * project still running after `STOP_MS`, fails the cleanup, and the folder stays.
 */
async function stopProcesses(parent: string): Promise<void> {
	let left: number[] = [];
	const round = async (): Promise<boolean> => {
		left = await projectProcesses(parent);
		const denied = left.filter((pid) => platform.signalProcess(pid, "SIGKILL") === "denied");
		if (denied.length > 0) {
			throw new Error(`cleanup: the test may not signal processes ${denied.join(", ")} of the project ${parent}`);
		}
		return left.length === 0;
	};
	if (!(await exitedWithin(round, STOP_MS))) {
		throw new Error(`cleanup: processes ${left.join(", ")} of the project ${parent} still run after SIGKILL`);
	}
}
/**
 * The processes that carry the project's environment and have not exited, the test's own process aside. A process that
 * is gone or a zombie is absent for the platform adapter (src/platform/); one the system cannot describe still counts.
 */
async function projectProcesses(parent: string): Promise<number[]> {
	const mark = `LIMEN_HOME=${parent}`;
	const marked = (await readdir("/proc"))
		.filter((name) => /^\d+$/.test(name))
		.map(Number)
		.filter((pid) => pid !== process.pid && environment(pid).includes(mark));
	const running: number[] = [];
	for (const pid of marked) {
		if ((await platform.processInfo(pid)).kind !== "absent") {
			running.push(pid);
		}
	}
	return running;
}
/** The environment entries of the process `pid`; none for a process that is gone or that another user owns. */
function environment(pid: number): string[] {
	try {
		return readFileSync(`/proc/${pid}/environ`, "utf8").split("\0");
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ESRCH") || hasCode(error, "EACCES")) {
			return [];
		}
		throw error;
	}
}

/** A Git repo with one commit, configured for commits under GIT_CONFIG_GLOBAL=/dev/null. */
export async function repository(root: string): Promise<void> {
	await mkdir(root, { recursive: true });
	git(root, "init", "-q", "-b", "main");
	git(root, "config", "user.email", "limen@example.test");
	git(root, "config", "user.name", "Limen Test");
	await writeFile(join(root, "README.md"), "project\n");
	git(root, "add", ".");
	git(root, "commit", "-q", "-m", "initial");
}

/** Runs the real CLI in the project with the allow-listed environment plus `options.env`. */
export function limen(project: TestProject, args: readonly string[], options: RunOptions = {}): Run {
	const result = spawnSync(process.execPath, [LIMEN, ...args], {
		cwd: options.cwd ?? project.root,
		encoding: "utf8",
		env: { ...project.env, ...options.env },
	});
	if (result.error) {
		throw result.error;
	}
	return { stdout: result.stdout, stderr: result.stderr, status: result.status ?? 1 };
}

/** Runs the real CLI beside the test and other runs; `done` resolves once it exits. */
export function start(project: TestProject, args: readonly string[], options: RunOptions = {}) {
	const child: ChildProcess = spawn(process.execPath, [LIMEN, ...args], {
		cwd: options.cwd ?? project.root,
		env: { ...project.env, ...options.env },
	});
	const run = { stdout: "", stderr: "", status: 1 };
	child.stdout?.on("data", (chunk) => (run.stdout += chunk));
	child.stderr?.on("data", (chunk) => (run.stderr += chunk));
	const done = new Promise<Run>((resolve) => child.on("close", (status) => resolve({ ...run, status: status ?? 1 })));
	return { child, done };
}

/**
 * `limen spawn` of a job that runs the fake engine's script `task`, as the call `limen spawn [flags] <task>` asked it
 * before R-181 (`spawnWords`), on the route of its role in the project's routes file (`writeRoutes`); returns the job
 * id or throws with the CLI output.
 */
export function spawnJob(
	project: TestProject,
	task: string,
	flags: readonly string[] = [],
	options: RunOptions = {},
): string {
	const run = limen(project, ["spawn", ...spawnWords(project, task, flags, options)], options);
	if (run.status !== 0) {
		throw new Error(`spawn failed (${run.status}): ${run.stdout}${run.stderr}`);
	}
	return startedJob(run);
}

/** The project's own ticket, whose job a spawn of a worker or a reviewer is when nothing names another. */
export const PROJECT_TICKET = "F001";
/** The most words of a `--note` (T-07); a longer script goes into a file the note names (`script <path>`). */
const NOTE_WORDS = 120;

/**
 * The words after `limen spawn` of a job that runs the script `task`, from the flags `flags` of the form before R-181:
 * a role that takes a task, `--role <role>`, takes the script as its task words, and so does a group member's spawn,
 * whose environment `options.env` names its group, as a worker or with `--review` as a reviewer. Any other is a
 * worker's, or with `--review` a reviewer's, of a ticket by its number (R-181): the one the script's `Ticket:` line
 * names, else the one of the job whose branch `--branch` names, else the project's `PROJECT_TICKET`; its script, its
 * `Ticket:` lines left out, is its `--note`, which the fake engine runs as its task's lines, and a script over the note's
 * words goes into a file of the project that the note names, `script <path>`. A reviewer reviews its ticket's newest
 * finished worker with unlanded work, so its `--branch` goes.
 */
export function spawnWords(
	project: TestProject,
	task: string,
	flags: readonly string[],
	options: RunOptions = {},
): string[] {
	const words = [...flags];
	const at = words.indexOf("--role");
	const role = at === -1 ? undefined : words.splice(at, 2)[1];
	const reviewAt = words.indexOf("--review");
	const review = reviewAt !== -1 || role === "reviewer";
	if (reviewAt !== -1) {
		words.splice(reviewAt, 1);
	}
	if (role !== undefined && role !== "worker" && role !== "reviewer") {
		return [role, ...words, task];
	}
	const ticketRole = review ? "reviewer" : "worker";
	if (options.env?.LIMEN_GROUP_ID !== undefined) {
		return [ticketRole, ...words, task];
	}
	const branchAt = words.indexOf("--branch");
	const branch = branchAt === -1 ? undefined : words[branchAt + 1];
	if (review && branchAt !== -1) {
		words.splice(branchAt, 2);
	}
	const named = ticketPointersOf(task)[0];
	const code =
		(named === undefined ? undefined : ticketNumberOf(named)) ??
		(branch === undefined ? undefined : branchTicket(join(options.cwd ?? project.root, ".limen", "jobs"), branch)) ??
		PROJECT_TICKET;
	const script = task
		.split("\n")
		.filter((line) => !line.startsWith("Ticket: "))
		.join("\n")
		.trim();
	return [ticketRole, code, ...words, ...noteWords(project, script)];
}

/**
 * Writes the project's ticket into the workspace `workspace` as its own: a worker's job there is its ticket's (R-181),
 * and the workspace's copy, which the test's `republish` writes after it, holds it.
 */
export async function workspaceTicket(project: TestProject, workspace: string): Promise<void> {
	await mkdir(join(workspace, dirname(TICKET)), { recursive: true });
	await writeFile(join(workspace, TICKET), await readFile(join(project.root, TICKET), "utf8"));
}

/** The `Ticket:` paths that `task` names, in order. */
function ticketPointersOf(task: string): string[] {
	return [...task.matchAll(/\bTicket:\s+(\S+)/g)].flatMap(([, path]) => (path ? [path.replace(/[.,;]+$/, "")] : []));
}

/** The ticket number of the newest writing job of the jobs folder `jobs` whose record names `branch`, if any. */
function branchTicket(jobs: string, branch: string): string | undefined {
	const records = (existsSync(jobs) ? readdirSync(jobs) : [])
		.map((id) => readRecordSync(join(jobs, id)))
		.filter((record) => record !== undefined && record.branch === branch && record.role !== "reviewer");
	const ticket = records.at(-1)?.ticket;
	return ticket === undefined ? undefined : ticketNumberOf(ticket);
}

/**
 * The `--note` of the script `script`: none for no script, and a file of the project's for one over the note's words.
 */
function noteWords(project: TestProject, script: string): string[] {
	if (script === "") {
		return [];
	}
	if (script.split(/\s+/).length <= NOTE_WORDS) {
		return ["--note", script];
	}
	const file = join(project.parent, `script-${randomBytes(4).toString("hex")}.txt`);
	writeFileSync(file, `${script}\n`);
	return ["--note", `script ${file}`];
}

/** The id of the job a run of the CLI started, from `ids.job` of its final line; throws with the output without it. */
export function startedJob(run: Run): string {
	const id = readOutcome(run).ids?.job;
	if (!id) {
		throw new Error(`the final line names no job: ${run.stdout}${run.stderr}`);
	}
	return id;
}

/**
 * Blocks until the job's record is terminal, the wrapper it names has exited, its runs and its filing ended, and its
 * folder's lock is gone (`jobWait`), then returns the state, so the caller acts on a job no process owns any more and a
 * snapshot of the project after it holds still (T-38 (4), test/snapshot.ts). The job folder is under `options.cwd` when
 * given, as for a job of a workspace or of another checkout, otherwise under the project root; `options.env` plays no
 * part. A child node process watches the folder (`WAITER`), so the caller needs no `await` and nothing sleeps; the wait
 * ends with an error that names the job after `WAIT_MS`, as a test that held the job's lock meanwhile would meet it.
 */
export function waitJob(project: TestProject, id: string, options: RunOptions = {}): string {
	const dir = join(options.cwd ?? project.root, ".limen", "jobs", id);
	const terminal = JSON.stringify(TERMINAL_STATES);
	const lock = lockPath({ folder: dir });
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", WAITER, dir, terminal, lock], {
		encoding: "utf8",
		env: {},
		timeout: WAIT_MS,
	});
	if (run.error) {
		const ends = "its terminal record, its process's exit, its runs and the release of its lock";
		throw new Error(`waiting for job ${id} (${ends}) failed within ${WAIT_MS} ms: ${run.error.message}`, {
			cause: run.error,
		});
	}
	if (run.status !== 0) {
		throw new Error(`waiting for job ${id} failed: ${run.stderr}`);
	}
	return run.stdout;
}

export function jobDir(project: TestProject, id: string): string {
	return join(project.root, ".limen", "jobs", id);
}

/** A content file of a job (`log`, `result`, `task.md`, …) as trimmed text; "" when it does not exist. */
export function jobFile(project: TestProject, id: string, name: string): string {
	const path = join(jobDir(project, id), name);
	return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}

/**
 * The texts of the entries in the steer inbox of the job `id`, in the order of their numbers; none while it has no
 * inbox. An entry is a name of digits, as the steering hook takes it (hook/steering.ts): atomicWrite's exclusive write
 * links its temp onto the entry and only then removes the temp (src/atomic-write.ts), so a listing of every name can
 * hold one steer twice, or its temp alone (A-121).
 */
export function inboxSteers(project: TestProject, id: string): string[] {
	const inbox = join(jobDir(project, id), "steer", "inbox");
	if (!existsSync(inbox)) {
		return [];
	}
	return readdirSync(inbox)
		.filter((name) => /^\d+$/.test(name))
		.sort((left, right) => Number(left) - Number(right))
		.map((name) => readFileSync(join(inbox, name), "utf8"));
}

/**
 * The words the fake engine of the job `id` was started with, as it records them in the job's fake-argv.json, read as
 * a list of strings (T-27 (2)); a missing file throws.
 */
export function engineArgs(project: TestProject, id: string): string[] {
	const path = join(jobDir(project, id), "fake-argv.json");
	return checkedJson(path, readFileSync(path, "utf8"), arrayOf(string));
}

/** The time of the first Limen line of job `id`'s log whose message starts with `text`; NaN without one. */
export function loggedAt(project: TestProject, id: string, text: string): number {
	for (const entry of jobFile(project, id, "log").split("\n")) {
		const [, at = "", message = ""] = /^\[limen (\S+)\] (.*)$/.exec(entry) ?? [];
		if (message.startsWith(text)) {
			return Date.parse(at);
		}
	}
	return Number.NaN;
}

/** The job's record, read through the record module; undefined when the folder holds none. */
export function jobRecord(project: TestProject, id: string, options: RunOptions = {}): JobRecord | undefined {
	return readRecordSync(join(options.cwd ?? project.root, ".limen", "jobs", id));
}

/**
 * Writes the record of the job folder `dir` by hand, as a test that makes a job without a wrapper needs: the empty
 * record of the folder's name (src/job/record.ts) with `fields`. The write is atomicWrite's, as every write of a
 * record is, so a Limen process that reads the record meanwhile reads the old one or the new one, never a part
 * (D-063 (1)).
 */
export async function writeRecord(dir: string, fields: Partial<JobRecord> = {}): Promise<void> {
	await mkdir(dir, { recursive: true });
	await atomicWrite(join(dir, "record.json"), serialized({ ...emptyRecord(basename(dir)), ...fields }));
}

/**
 * Changes fields of the record of the job folder `dir` by hand, as a test that writes an older or odd record does;
 * written whole, as `writeRecord` writes.
 */
export async function editRecord(dir: string, fields: (record: JobRecord) => Partial<JobRecord>): Promise<void> {
	const record = readRecordSync(dir);
	if (!record) {
		throw new Error(`${dir} holds no record to edit`);
	}
	await atomicWrite(join(dir, "record.json"), serialized({ ...record, ...fields(record) }));
}

/** Writes `files`, by their path in the folder `dir`, each with the folders it lies in. */
export async function writeFiles(dir: string, files: Readonly<Record<string, string>>): Promise<void> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(dir, path)), { recursive: true });
		await writeFile(join(dir, path), text);
	}
}

/**
 * The files a hosted job had beside the ones every job has, as its supervisor and its Pi hook wrote them before R-005;
 * every reader ignores them.
 */
export const HOSTED_FILES: Readonly<Record<string, string>> = {
	hosted:
		"Hosted job: weaker guarantees. No 90-minute timeout, no tool-call cap, no process-group containment (stop cannot kill child processes the agent started). Herdr owns the process tree. Closing the tab ends the worker.\n",
	"agent-name": "limen-commit-1a2b3c4d\n",
	"herdr/workspace": "w1\n",
	"herdr/tab": "w1:t2\n",
	"herdr/pane": "w1:p2\n",
	"herdr/agent": "w1:p2\n",
	"herdr/mode": "hosted\n",
	"engine-binding": `${JSON.stringify({ pid: 4242, born: "1", boot: "boot" })}\n`,
	"ownership-uncertainty": `${JSON.stringify({ since: 1, root: true, child: false })}\n`,
};

/** Turns a finished job's folder `dir` into an old hosted one: its files, and the receipt of an ownership wake. */
export async function addHostedFiles(dir: string): Promise<void> {
	await writeFiles(dir, HOSTED_FILES);
	await mkdir(join(dir, "notify/delivered/_uncertainty.1._fallback"), { recursive: true });
}

/** The scope of a review filing's runner that no process runs in, which the tests' systemctl reads as gone (R-070). */
export const LOST_FILER = "limen-run-0badf11e.scope";

/** A reviewer's reply to the project's ticket F001 at the commit `sha`, with trailing white space a filing strips. */
export function reviewReply(verdict: "PASS" | "FAIL", sha: string): string {
	const pass = ["AC-1: met: the project holds its one ticket  ", "AC-tests: met: no test changed"];
	const fail = [
		"AC-1: not met: the ticket says nothing",
		"AC-tests: met: no test changed",
		"blocking · proven · the ticket says nothing · spec/features/active/F001-demo/ticket.md:9",
	];
	return `${verdict} ${sha.slice(0, 12)}\n${(verdict === "PASS" ? pass : fail).join("\n")}\n\n`;
}

/**
 * A reviewer `id` of the project's ticket F001 that ended done with `verdict` at the project's HEAD, its record written
 * by hand as its end writes it, with the review round `round` and a pending filing whose runner is `LOST_FILER`,
 * started now, and `reviewReply` as its result (R-070); `fields` changes the record. Its folder holds a task and a log,
 * as `limen show` needs.
 */
export async function reviewToFile(
	p: TestProject,
	id: string,
	options: { readonly verdict?: "PASS" | "FAIL"; readonly round?: number; readonly fields?: Partial<JobRecord> } = {},
): Promise<string> {
	const { verdict = "PASS", round = 1, fields = {} } = options;
	const candidate = git(p.root, "rev-parse", "HEAD");
	const answers = [
		{ id: "AC-1", answer: verdict === "PASS" ? "met" : "not met", evidence: "the project" },
		{ id: "AC-tests", answer: "met", evidence: "no test changed" },
	] as const;
	const findings =
		verdict === "PASS"
			? []
			: [
					{
						weight: "blocking",
						certainty: "proven",
						text: "the ticket says nothing",
						evidence: "ticket.md:9",
					} as const,
				];
	const dir = jobDir(p, id);
	const at = new Date().toISOString();
	await writeRecord(dir, {
		state: "done",
		role: "reviewer",
		label: `demo review ${round} · F001`,
		candidate,
		startedAt: at,
		finishedAt: at,
		ticket: TICKET,
		criteria: [
			{ id: "AC-1", kind: "judgment", text: "The project holds this one ticket." },
			{ id: "AC-tests", kind: "judgment", text: "No test was weakened." },
		],
		round,
		review: { verdict, sha: candidate.slice(0, 12), reason: null, answers, findings },
		filing: { outcome: "pending", reason: null, runner: { unit: LOST_FILER, starts: 1, at } },
		...fields,
	});
	await writeFile(join(dir, "result"), reviewReply(verdict, candidate));
	await writeFile(join(dir, "task.md"), "Review F001.\n");
	await writeFile(join(dir, "log"), `[limen ${at}] done: pi exited 0\n`);
	return candidate;
}

/**
 * Makes the done job `id` of the project landable under D-243's readings of A-012 and A-013, the land conditions R-071
 * added (src/job/land-conditions.ts): the newest reviewer record on the job's branch holds a PASS at exactly the
 * branch's tip (A-013 V3) that answers every Judgment met, and the job's run of its Checks and the gate at that tip
 * passed (A-031 (7)). A land test that expects to get past those conditions calls it first. The job's record gains a
 * `passed` run at the tip (`passedAt`), unless Limen's runner wrote one there already; then a reviewer of the tip is
 * written beside it (`writeReviewer`). Returns the reviewer's id.
 */
export async function landable(p: TestProject, id: string): Promise<string> {
	const record = jobRecord(p, id);
	if (record?.state !== "done" || !record.branch) {
		throw new Error(
			`job ${id} is ${record?.state ?? "not recorded"}, with branch ${record?.branch}: only a done job lands`,
		);
	}
	const repository = repositoryOf(p.root, record);
	const tip = branchTip(repository, record.branch);
	if (tip === undefined) {
		throw new Error(`the tip of branch ${record.branch} of job ${id} could not be read in ${repository}`);
	}
	await passedAt(jobDir(p, id), record, tip);
	return writeReviewer(p, { id, branch: record.branch, record, repository, tip });
}

/**
 * Adds to the record of the done job in `dir` a `passed` run at `tip`, written through `editRecord` as Limen's runner
 * ends one (src/job/criteria-runs.ts): a result of exit 0 for each Check the record holds, in the order of its ID's
 * number, then, for a job of a ticket, for the gate as `AC-gate`, the project's `PROJECT_GATE`, since a real run that
 * passed always holds the gate's result; none for a job that recorded no criteria. A run already at `tip` stays when
 * it passed; any other one throws, since a review of that tip could not start and no land of it may pass.
 */
async function passedAt(dir: string, record: JobRecord, tip: string): Promise<void> {
	const held = record.criteriaRuns?.find((run) => run.tip === tip);
	if (held?.outcome === "passed") {
		return;
	}
	if (held !== undefined) {
		throw new Error(`the run of job ${record.id} at ${tip.slice(0, 12)} is ${held.outcome}, so no review of it starts`);
	}
	const number = (id: string) => Number(id.slice(id.lastIndexOf("-") + 1));
	const checks = (record.criteria ?? [])
		.flatMap((criterion) => (criterion.kind === "check" ? [{ id: criterion.id, command: criterion.text }] : []))
		.sort((left, right) => number(left.id) - number(right.id));
	const ran = record.ticket === undefined ? checks : [...checks, { id: GATE_ID, command: PROJECT_GATE }];
	const cut = { lines: 0, bytes: 0 };
	const results = ran.map(({ id, command }) => ({
		id,
		command,
		exit: 0,
		signal: null,
		timedOut: false,
		ms: 0,
		tail: "",
		cut,
	}));
	const at = new Date().toISOString();
	const runner = { unit: runScope(), starts: 1, at };
	const run: CriteriaRun = { tip, startedAt: at, endedAt: at, outcome: "passed", reason: null, results, runner };
	await editRecord(dir, (current) => ({ criteriaRuns: [...(current.criteriaRuns ?? []), run] }));
}

/** The done job a reviewer reviews: its id, its branch, its record, the repository of its branch and the branch's tip. */
type Reviewed = {
	readonly id: string;
	readonly branch: string;
	readonly record: JobRecord;
	readonly repository: string;
	readonly tip: string;
};

/**
 * Writes the folder of a reviewer of the job `job` at its tip, its record as a reviewer's spawn and its `done` end
 * write it: on the job's branch and route, its candidate and base the tip, started after the job, so it is the newest
 * reviewer on the branch; its criteria those Limen's review spawn reads (`reviewCriteria`: the job's, then the fixed
 * judgments, the one on `docs/` when the job's change touches it); its review Limen's parse (src/job/verdict.ts) of the
 * reply in its `result`, a PASS at the tip that answers each of those judgments met; for a job of a ticket, the round
 * the ticket's count gives and the pending filing its end writes (src/job/filing.ts). Its worktree is a path that no
 * checkout holds, as after the daily prune. Its folder holds a task and a log, as `limen show` needs. Returns its id.
 */
async function writeReviewer(p: TestProject, job: Reviewed): Promise<string> {
	const { id, branch, record, repository, tip } = job;
	const reader = { jobs: jobFolders, record: readRecord };
	const place = { root: p.root, repo: record.repo ?? undefined, repository };
	const { reviewed, criteria } = await reviewCriteria(reader, place, branch, tip, null);
	if (reviewed !== id) {
		throw new Error(`the newest job on branch ${branch} is ${reviewed}, not ${id}, so a review would be of that job`);
	}
	const number = criteria.ticket === undefined ? undefined : ticketNumberOf(criteria.ticket);
	const round = number === undefined ? undefined : (await ticketRounds(p.root, number)) + 1;
	const task = `Review job ${id}.\n\nCandidate commit: ${tip}.\n`;
	const label = reviewLabel(p, criteria, round, task);
	const reviewer = makeJobId(label);
	const asked = askedJudgments(criteria.criteria).map((judgment) => judgment.id);
	const met = asked.map((judgment) => `${judgment}: met: the project's landable job\n`).join("");
	const reply = `PASS ${tip.slice(0, 12)}\n${met}`;
	const review = reviewVerdict(reply, tip, asked);
	if (review.verdict !== "PASS") {
		throw new Error(`the reviewer's reply at ${tip.slice(0, 12)} is no PASS: ${review.reason}`);
	}
	const jobStart = Date.parse(record.startedAt ?? record.transitions[0]?.at ?? "");
	const at = new Date(Math.max(Date.now(), Number.isNaN(jobStart) ? 0 : jobStart + 1)).toISOString();
	const ended: JobRecord = {
		...emptyRecord(reviewer),
		state: "done",
		transitions: [
			{ from: null, to: "starting", at },
			{ from: "starting", to: "running", at },
			{ from: "running", to: "done", at },
		],
		label,
		branch,
		worktree: join(worktreeRootOf(repository), reviewer),
		base: tip,
		role: "reviewer",
		repo: record.repo,
		candidate: tip,
		route: record.route,
		startedAt: at,
		finishedAt: at,
		commits: [],
		...criteria,
		...(round === undefined ? {} : { round }),
		review,
	};
	const filing = dueFiling(ended);
	const dir = jobDir(p, reviewer);
	await writeRecord(dir, filing === undefined ? ended : { ...ended, filing });
	await writeFile(join(dir, "task.md"), task);
	await writeFile(join(dir, "result"), reply);
	await writeFile(join(dir, "log"), `[limen ${at}] done: pi exited 0\n`);
	return reviewer;
}

/**
 * The label a reviewer's spawn builds (src/job/label.ts): for criteria of a ticket, its number with its title at the
 * commit the criteria came from and the reviewer's round; for none, the first line of its task.
 */
function reviewLabel(p: TestProject, criteria: RecordedCriteria, round: number | undefined, task: string): string {
	const { ticket, criteriaCommit } = criteria;
	const number = ticket === undefined ? undefined : ticketNumberOf(ticket);
	if (ticket === undefined || number === undefined || criteriaCommit === undefined) {
		return jobLabel({ role: "reviewer", subject: task.split("\n", 1)[0] ?? "" });
	}
	const title = ticketTitle(git(p.root, "show", `${criteriaCommit}:${ticket}`), basename(dirname(ticket)));
	return jobLabel({ role: "reviewer", round, ticket: number, title });
}

/** This process's identity, as the transition to running records it: a live owner for the tests of liveness. */
export async function own(): Promise<Identity> {
	const info = await platform.processInfo(process.pid);
	if (info.kind !== "present") {
		throw new Error(`this process ${process.pid} is not present: ${info.kind}`);
	}
	return { pid: process.pid, born: info.process.born, bootId: platform.bootId() ?? null };
}

/** A job's live process that a stop or a steer finds, with no wrapper: an idle child in its own process group. */
export async function liveProcess(
	t: TestContext,
): Promise<{ readonly child: ChildProcess; readonly identity: Identity }> {
	const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)"], { detached: true, stdio: "ignore" });
	t.after(() => child.kill("SIGKILL"));
	const info = await platform.processInfo(child.pid ?? 0);
	if (info.kind !== "present") {
		throw new Error(`the live process ${child.pid} is not present: ${info.kind}`);
	}
	return { child, identity: { pid: info.process.pid, born: info.process.born, bootId: platform.bootId() ?? null } };
}

/** A boot id that is not the current boot's, for a record whose owner ran before a reboot. */
export const OTHER_BOOT = "00000000-0000-4000-8000-000000000000";

/**
 * Registers this process as the coordinator of the project at `root`, started in the Herdr pane `pane` when given, as
 * the start tool writes `.limen/coordinator.json` (seat/coordinator.ts): every `limen` a test runs descends from this
 * process, so its coordinator-only commands are the registered coordinator's (gate 2 §2, R-131).
 */
export async function registerThisProcess(root: string, pane?: string): Promise<void> {
	const { born, bootId } = await own();
	const registration = {
		root,
		pid: process.pid,
		...(born === null ? {} : { born }),
		...(bootId === null ? {} : { bootId }),
		startedAt: "2026-12-02T01:00:00.000Z",
		...(pane === undefined ? {} : { pane }),
	};
	await mkdir(join(root, ".limen"), { recursive: true });
	await writeFile(registrationFile(root), `${JSON.stringify(registration)}\n`);
}

/**
 * Writes the start reading `reading` of the project `p`, the file its LIMEN_START_READING names, whole: a temp and a
 * rename, so a queued job's poll while a test changes the reading reads the old one or the new one, never the empty
 * file that a write in place leaves for a moment (A-112, R-212). A value it leaves out is unknown and does not hold the
 * gate.
 */
export function writeStartReading(p: TestProject, reading: Partial<Reading>): void {
	atomicWriteSync(join(p.parent, "start-reading.json"), JSON.stringify(reading));
}

/** A start reading below the default gate's 25 % CPU idle, so the gate holds a job in the start queue. */
export const HELD: Partial<Reading> = { cpuIdle: 10, memoryFree: 80 };
/** A start reading above the default gate, so a job's turn comes once it is first and no start is settling. */
export const OPEN: Partial<Reading> = { cpuIdle: 90, memoryFree: 80 };

/**
 * A seat in the OS temporary folder for one test of the start queue, made this process's seat (`LIMEN_HOME`), its gate
 * file holding `gate` (none when undefined), with one registered project, `<seat>/repo`, whose jobs the tests queue;
 * its path. The tests of the queue's read half and of its waiting wrappers share it.
 */
export async function queueSeat(t: TestContext, gate?: string): Promise<string> {
	const home = await mkdtemp(join(tmpdir(), "limen-start-gate-"));
	t.after(() => rm(home, { recursive: true, force: true }));
	await mkdir(join(home, ".limen"));
	await writeFile(join(home, ".limen", "projects"), `${join(home, "repo")}\n`);
	if (gate !== undefined) {
		await writeFile(join(home, ".limen", GATE_FILE), gate);
	}
	withEnvironment(t, { LIMEN_HOME: home });
	return home;
}

/**
 * The start queue of a seat for one test with three entries: a live one, whose wrapper is this process and whose job
 * runs; a dead one, whose wrapper is gone; and a malformed one. Returns the folder of the entries.
 */
export async function threeQueueEntries(t: TestContext): Promise<string> {
	const home = await queueSeat(t);
	const entries = join(home, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const job = (id: string) => join(home, "repo", ".limen", "jobs", id);
	await writeRecord(job("2026-11-24-live-1a2b3c4d"), { state: "running" });
	const entry = (id: string, pid: number) => ({ id, jobDir: job(id), label: id, priority: 2, queuedAt: 1, pid });
	await writeFile(join(entries, "live.json"), JSON.stringify(entry("2026-11-24-live-1a2b3c4d", process.pid)));
	await writeFile(join(entries, "dead.json"), JSON.stringify(entry("2026-11-24-dead-5e6f7a8b", 2_147_483_646)));
	await writeFile(join(entries, "malformed.json"), "{ not json\n");
	return entries;
}

/** The test's folder that holds the seat whose start queue keeps its entries in `entries`. */
export const seatOfQueueEntries = (entries: string): string => dirname(dirname(dirname(entries)));

/**
 * Writes, into the start queue of the seat at `home`, the entry of a job whose wrapper is this process, whose record
 * runs and whose folder is no job of a project the seat registers (`<seat>/elsewhere`), first in start order (priority
 * 1, queued at 1); its file's name.
 */
export async function foreignQueueEntry(home: string): Promise<string> {
	const foreign = "2026-11-26-foreign-9a8b7c6d";
	const dir = join(home, "elsewhere", ".limen", "jobs", foreign);
	await writeRecord(dir, { state: "running" });
	const entries = join(home, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const entry = { id: foreign, jobDir: dir, label: foreign, priority: 1, queuedAt: 1, pid: process.pid };
	await writeFile(join(entries, `${foreign}.json`), JSON.stringify(entry));
	return `${foreign}.json`;
}

/** The boot time of a process tree the tests write, in seconds since the epoch, from which a process's start counts. */
export const BOOT_SECONDS = 1_764_662_400;
/** The start of each process the tests write into a process tree, in clock ticks since boot: 123.45 s. */
export const BORN = "12345";
/** That start as an ISO time: the kernel counts 100 ticks a second, so 12345 ticks are 123,450 ms. */
export const STARTED_AT = new Date(BOOT_SECONDS * 1000 + 123_450).toISOString();
/** The cgroup of a login session of the test's account, a scope that is neither a job's nor a coordinator's. */
export const SESSION = `/user.slice/user-${process.getuid?.() ?? 0}.slice/session-3.scope`;

/**
 * A process of the test's account in the process tree `tree`, the folder of LIMEN_PROC_ROOT (a test project's, or an
 * in-process test's), as the kernel shows it: its argv, its cgroup and its stat, which names it after its program and
 * starts it `BORN` ticks after the boot the tree's stat names.
 */
export function treeProcess(tree: string, pid: number, argv: readonly string[], cgroup: string): void {
	const folder = join(tree, String(pid));
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(tree, "stat"), `cpu  1 2 3 4 5\nbtime ${BOOT_SECONDS}\n`);
	writeFileSync(join(folder, "cmdline"), `${argv.join("\0")}\0`);
	writeFileSync(join(folder, "cgroup"), `0::${cgroup}\n`);
	const fields = `S 1 ${pid} ${pid} 0 -1 4194560 120 0 0 0 3 1 0 0 20 0 1 0 ${BORN} 1234 56`;
	writeFileSync(join(folder, "stat"), `${pid} (${basename(argv[0] ?? "")}) ${fields}\n`);
}

/** The state of the job's record, or "" while it has none. */
export function jobState(project: TestProject, id: string, options: RunOptions = {}): string {
	return jobRecord(project, id, options)?.state ?? "";
}

/** Resolves once the job's record is terminal, the commit point of its end; the wait ends with the test of `signal`. */
export function jobEnded(project: TestProject, id: string, signal: AbortSignal): Promise<void> {
	return until(jobDir(project, id), () => isTerminal(jobState(project, id)), signal);
}

/**
 * Resolves once `check()` holds, re-checked on every file event below `dir`; bounded by the test whose `signal`
 * (`t.signal`) it is given. macOS starts a directory watch asynchronously, so a file made just after `watch()` can
 * raise no event; the one-second re-check closes that gap, as the watcher of `waitJob` does. Nothing here waits for
 * time to pass. Node aborts a test's signal when the test ends, also when it timed out or failed; the wait then ends
 * its watch and interval and never settles, so no handle of a finished test keeps the file's process open (A-098).
 */
export function until(dir: string, check: () => boolean, signal: AbortSignal): Promise<void> {
	signal.throwIfAborted();
	const { promise, resolve } = Promise.withResolvers<void>();
	const end = () => {
		watcher.close();
		clearInterval(fallback);
		signal.removeEventListener("abort", end);
	};
	const settle = () => {
		if (!check()) {
			return;
		}
		end();
		resolve();
	};
	const watcher = watch(dir, { recursive: true }, settle);
	const fallback = setInterval(settle, 1_000);
	signal.addEventListener("abort", end);
	settle();
	return promise;
}

/**
 * Whether `check()` holds within `boundMs`, read again on every file event below `dir` and every second, as `until`
 * does; its watch and timers end with the wait, so a check that never holds ends the test instead of holding it open.
 */
export async function within(dir: string, check: () => boolean, boundMs: number): Promise<boolean> {
	const { promise, resolve } = Promise.withResolvers<boolean>();
	const settle = () => {
		if (check()) {
			resolve(true);
		}
	};
	const watcher = watch(dir, { recursive: true }, settle);
	const recheck = setInterval(settle, 1_000);
	const bound = setTimeout(() => resolve(false), boundMs);
	settle();
	const held = await promise;
	watcher.close();
	clearInterval(recheck);
	clearTimeout(bound);
	return held;
}

/**
 * Whether `check`, a reading of processes, holds within `boundMs`: read at once and again every `PROCESS_POLL_MS`, as
 * `WAITER` reads a job's process, since a process's exit raises no file event that `until` or `within` could wait on
 * (R-246 Decision 1). It is the one poll of processes in test/, which cleanup and the tests of a wrapper's end use.
 */
export async function exitedWithin(check: () => boolean | Promise<boolean>, boundMs: number): Promise<boolean> {
	const deadline = Date.now() + boundMs;
	while (!(await check())) {
		if (Date.now() >= deadline) {
			return false;
		}
		await new Promise((resolve) => setTimeout(resolve, PROCESS_POLL_MS));
	}
	return true;
}

/**
 * Waits until the fake engine reaches its `n`th `block` in `dir`, then releases it; the wait ends with the test whose
 * `signal` it is given, as `until` does. The FIFO `fake-gate` is opened to read and write, so the open returns at once,
 * where a write-only open waits for a reader with no bound and an engine that died would hold the test (N4 of R-083,
 * R-242); the engine keeps its own end open until it read the line, so the line waits for it in the FIFO.
 */
export async function release(dir: string, signal: AbortSignal, n = 1): Promise<void> {
	await until(dir, () => existsSync(join(dir, `fake-blocked-${n}`)), signal);
	const gate = await open(join(dir, "fake-gate"), "r+");
	try {
		await gate.write("go\n");
	} finally {
		await gate.close();
	}
}

/**
 * The code of a child that serves the reads of a job scope's `cpu.stat`, its first argument, through FIFOs: each read
 * gives a CPU time `step` microseconds, its third argument, above the one before, from its second argument on, and once
 * a read is served the child writes how many it served into the file of its fourth argument, whole, so a test sees each
 * tick of the job's wrapper by a file event. Its open to write returns once the wrapper opens the FIFO to read, and
 * before it ends that write it puts a new FIFO at the path for the next read, so the read it serves reaches its end
 * while the next one waits for the next write. A step that fails, as when the scope's folder went with its job's end,
 * ends the child with its error. The scope reads by the order of the wrapper's reads, with no clock (T-31 (4), R-246).
 */
const SCOPE_SERVER = `import { execFileSync } from "node:child_process";
import { closeSync, openSync, renameSync, writeFileSync, writeSync } from "node:fs";
const [stat, start, step, count] = [process.argv[1], Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
for (let usage = start + step, read = 1; ; usage += step, read += 1) {
	const fd = openSync(stat, "w");
	writeSync(fd, "usage_usec " + usage + "\\nuser_usec 0\\nsystem_usec 0\\n");
	execFileSync("mkfifo", [stat + "." + read]);
	renameSync(stat + "." + read, stat);
	closeSync(fd);
	writeFileSync(count + ".next", String(read));
	renameSync(count + ".next", count);
}
`;

/**
 * Serves the reads of the `cpu.stat` of the job `id`'s scope in `project` from a child (`SCOPE_SERVER`), a CPU time
 * `step` microseconds above the one before at each read, from the tests' reading; the child ends with the test `t`.
 * `ticked` resolves once a tick of the job's wrapper that read the scope after its call has ended: the read after the
 * one that may run at the call begins after it, since its write follows the count the call read, and its tick has ended
 * once the read after it begins, as a wrapper's ticks never overlap (src/runtime/wrapper.ts). So that tick read the
 * pending tools and the clock after the call, and its stall step is done.
 */
export function servedScope(t: TestContext, project: TestProject, id: string, step: number) {
	const cgroup = jobRecord(project, id)?.scope?.cgroup;
	if (!cgroup) {
		throw new Error(`the record of job ${id} names no scope`);
	}
	const stat = join(project.env.LIMEN_CGROUP_ROOT ?? "", cgroup, "cpu.stat");
	const folder = mkdtempSync(join(project.parent, "served-"));
	const count = join(folder, "reads");
	execFileSync("mkfifo", [`${stat}.fifo`]);
	renameSync(`${stat}.fifo`, stat);
	const start = String(SCOPE_READINGS.cpuMicroseconds);
	const child = spawn(
		process.execPath,
		["--input-type=module", "--eval", SCOPE_SERVER, stat, start, String(step), count],
		{
			stdio: "ignore",
		},
	);
	t.after(() => child.kill("SIGKILL"));
	const reads = () => (existsSync(count) ? Number(readFileSync(count, "utf8")) : 0);
	return {
		ticked: async () => {
			const seen = reads();
			await until(folder, () => reads() >= seen + 3, t.signal);
		},
	};
}

/** One event of the fake engine: its name, and the text, the exit code or the pid its kind carries. */
type EngineEvent = {
	readonly event: string;
	readonly text?: string;
	readonly code?: number;
	readonly pid?: number;
};

/** An event as the fake engine writes it to fake-events.jsonl, with no field but those of `EngineEvent`. */
function engineEvent(value: unknown, field: string): EngineEvent {
	const fields = object(["event", "text", "code", "pid"])(value, field);
	const carried = optionalFields(fields, field, {
		text: string,
		code: numberIn({ integer: true }),
		pid: numberIn({ integer: true, min: 1 }),
	});
	return { event: string(fields.get("event"), at(field, "event")), ...carried };
}

/**
 * What the fake engine received through the extension API: steers, follow-ups, messages, notices, its exit; and the pid
 * of each engine process at its start (event `pid`).
 */
export function engineEvents(dir: string): EngineEvent[] {
	return engineLines(dir, "fake-events.jsonl", engineEvent);
}

/** The mark of the bridge's notice in a record of a view. */
const NOTICE = oneOf([HISTORY_REPLACED]);

/** A record of a view as the fake engine writes it (`ViewRecord`), with no field but those the view declares. */
function viewRecord(value: unknown, field: string): ViewRecord {
	const fields = object(["role", "text", "tools", "notice"])(value, field);
	const marks = optionalFields(fields, field, { tools: arrayOf(string), notice: NOTICE });
	const role = oneOf(["user", "assistant", "tool"])(fields.get("role"), at(field, "role"));
	return { role, text: arrayOf(string)(fields.get("text"), at(field, "text")), ...marks };
}

/** A view as the fake engine writes it to fake-view.jsonl (`BridgeView`), with no field but those the view declares. */
function engineView(value: unknown, field: string): BridgeView {
	const fields = object(["system", "path", "messages", "tools"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	const system = read("system", object(["preset", "append"]));
	const place = at(field, "system");
	return {
		system: {
			preset: oneOf([PRESET])(system.get("preset"), at(place, "preset")),
			append: arrayOf(string)(system.get("append"), at(place, "append")),
		},
		path: read("path", oneOf(["fresh", "reuse", "rebuild"])),
		messages: read("messages", arrayOf(viewRecord)),
		tools: read("tools", arrayOf(string)),
	};
}

/**
 * What the model received in each call the fake engine made in `dir`, in order: the view under the bridge that
 * src/runtime/bridge-view.ts declares (T-31 (1)).
 */
export function engineViews(dir: string): BridgeView[] {
	return engineLines(dir, "fake-view.jsonl", engineView);
}

/**
 * Whether a call the fake engine made in `dir` gave the model `text` as a message of its own: a user record whose text
 * is `text`, or ends with it after a blank line, where the bridge joined it to the request it sent again after a
 * compaction in a run (E-13). A task that holds `text` before its own words is no such record.
 */
export function viewedAlone(dir: string, text: string): boolean {
	return engineViews(dir).some((view) =>
		view.messages.some(
			(record) => record.role === "user" && record.text.some((one) => one === text || one.endsWith(`\n\n${text}`)),
		),
	);
}

/** The text of every record of the model's first call in the fake engine's folder `dir`, under the bridge (T-31 (1)). */
export function firstView(dir: string): string {
	return (engineViews(dir)[0]?.messages ?? []).flatMap((record) => record.text).join("\n");
}

/** How many times `text` holds `part`. */
export function occurrences(text: string, part: string): number {
	return text.split(part).length - 1;
}

/**
 * The JSON lines of the file `name` in `dir` that a fake appends to, the fake engine, a test's extension in it or the
 * fetch sink; none when it wrote no such file. They are read through `endedLines`, so a line the fake is still writing
 * waits for the next read (R-242, R-246). Each line is read by `validator` (T-27 (2)), or with none as a JSON value of
 * no claimed type, which a test compares whole; a line that does not read fails the test with its typed error, which
 * names the file and the line.
 */
export function engineLines(dir: string, name: string): unknown[];
export function engineLines<T>(dir: string, name: string, validator: Validator<T>): T[];
export function engineLines<T>(dir: string, name: string, validator?: Validator<T>): unknown[] {
	const path = join(dir, name);
	const read: Validator<unknown> = validator ?? ((value) => value);
	return endedLines(path).map((line, index) => checkedJson(`${path}:${index + 1}`, line, read));
}

/**
 * An entry of a fake session's transcript (test/fake-session.mjs) as tests read it: its type, its custom type, a custom
 * message's content and display, and a message entry's role, content and error mark. A content is kept as the file
 * holds it, since a test compares it whole; the entry's other fields are not read.
 */
export type TranscriptEntry = {
	readonly type: string;
	readonly customType?: string;
	readonly content?: unknown;
	readonly display?: boolean;
	readonly message?: { readonly role: string; readonly content?: unknown; readonly isError?: boolean };
};

/** A field a test compares whole, kept as the file holds it. */
const KEPT: Validator<unknown> = (value) => value;

/** The message of a transcript's message entry, with the fields `TranscriptEntry` reads. */
function transcriptMessage(value: unknown, field: string): NonNullable<TranscriptEntry["message"]> {
	const fields = object()(value, field);
	const rest = optionalFields(fields, field, { content: KEPT, isError: boolean });
	return { role: string(fields.get("role"), at(field, "role")), ...rest };
}

/** An entry of a fake session's transcript, as `TranscriptEntry` reads it; for `engineLines` of its `fake.jsonl`. */
export function transcriptEntry(value: unknown, field: string): TranscriptEntry {
	const fields = object()(value, field);
	const rest = optionalFields(fields, field, {
		customType: string,
		content: KEPT,
		display: boolean,
		message: transcriptMessage,
	});
	return { type: string(fields.get("type"), at(field, "type")), ...rest };
}

/** How `nestedJob` makes its job and the nested repository in the job's worktree. */
export type Nested = {
	/** The job's branch records the nested repository at its commit as a gitlink. */
	readonly committed: boolean;
	/** A clone of the project, so its commit is in the project's object store too; else a commit of its own. */
	readonly known?: true;
	/** It holds an untracked file, `wip.txt`. */
	readonly untracked: boolean;
	/** The job ends `done`, so it can land; else it ends `failed`. */
	readonly done?: true;
};

/**
 * A finished job of the project with a nested repository at `name` below its worktree, made as `how` says (R-030: what
 * abandon, prune and land must not lose). Returns the job's id, its worktree, the nested repository's folder and the
 * commit it has checked out.
 */
export async function nestedJob(p: TestProject, name: string, how: Nested) {
	const id = spawnJob(p, how.done ? "say done" : "fail 3");
	const state = waitJob(p, id);
	if (state !== (how.done ? "done" : "failed")) {
		throw new Error(`job ${id} ended ${state}`);
	}
	const worktree = jobRecord(p, id)?.worktree ?? "";
	const nested = join(worktree, name);
	await mkdir(how.known ? dirname(nested) : nested, { recursive: true });
	if (how.known) {
		git(p.root, "clone", "-q", p.root, nested);
	} else {
		git(nested, "init", "-q", "-b", "main");
		await writeFile(join(nested, "lib.txt"), "the nested repository's own commit\n");
		git(nested, "add", "lib.txt");
		git(nested, "-c", "user.name=Nested", "-c", "user.email=nested@example.test", "commit", "-q", "-m", "lib");
	}
	if (how.committed) {
		git(worktree, "add", name);
		git(worktree, "commit", "-q", "-m", "record the nested repository");
	}
	if (how.untracked) {
		await writeFile(join(nested, "wip.txt"), "half-done edit\n");
	}
	return { id, worktree, nested, head: git(nested, "rev-parse", "HEAD") };
}

/**
 * Makes `body` the project's git hook `name`, a shell script in a folder beside the repository that `core.hooksPath`
 * names, so the hook is no file of the tree and `git status` stays as it was. Installing it again replaces it.
 */
export async function installHook(p: TestProject, name: string, body: string): Promise<void> {
	const folder = join(p.parent, "hooks");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
	git(p.root, "config", "core.hooksPath", folder);
}

/**
 * A fake Herdr: `workspace list` lists the role spaces of the state file, none at first, and `workspace create` adds
 * one, `w<N>`; `tab create` opens the tab `t<N>` with its pane `p<N>`; `tab get <tab>` answers the tab and its label
 * from the state file, or `tab_not_found` once it is closed or unknown, or fails with the state's `unread` text for
 * the tab, or answers a line that is no JSON, with exit code 0, for a tab of the state's `garbled`; `tab close <tab>`
 * closes it, or refuses with `busy` while the state's `refuse` holds it; `status --json`
 * names the socket `h.sock` beside it, which a test may serve; with `hang` set every call waits until it is killed,
 * and with `hang` set to "ignoring SIGTERM" no SIGTERM ends it, only SIGKILL does, and it adds its pid as a line of
 * `pids` beside it. Every call is a line of `calls.jsonl` beside it. A call that changes the state file writes it
 * whole, by a rename, so a call that reads it meanwhile, as a job's start and the closer of another job's tab may at
 * once, reads the old state or the new one, never a part; it does not serialize two calls that change the file, so of
 * two such calls at once only the change of the later rename stays (R-246).
 */
const HERDR_FAKE = `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2), file = path.join(__dirname, "state.json");
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify(args) + "\\n");
const state = JSON.parse(fs.readFileSync(file, "utf8"));
const save = () => { fs.writeFileSync(file + process.pid, JSON.stringify(state)); fs.renameSync(file + process.pid, file); };
const ok = (result) => { console.log(JSON.stringify({ result })); process.exit(0); };
const fail = (code, message = code) => { console.log(JSON.stringify({ error: { code, message } })); process.exit(1); };
const flag = (name) => args[args.indexOf(name) + 1];
const [noun, verb, tab] = args;
const row = state.tabs[tab], unread = (state.unread ?? {})[tab], workspaces = state.workspaces ?? [];
if (state.hang === "ignoring SIGTERM") {
	process.on("SIGTERM", () => {});
	fs.appendFileSync(path.join(__dirname, "pids"), process.pid + "\\n");
}
if (state.hang) setInterval(() => {}, 1000);
else if (noun + " " + verb === "workspace list") ok({ workspaces });
else if (noun + " " + verb === "workspace create") {
	state.workspaces = [...workspaces, { workspace_id: "w" + (workspaces.length + 1), label: flag("--label") }];
	save();
	ok({ workspace: state.workspaces.at(-1) });
} else if (noun + " " + verb === "tab create") {
	const n = Object.keys(state.tabs).length + 1;
	state.tabs["t" + n] = { pane: "p" + n, cwd: flag("--cwd"), label: flag("--label") };
	save();
	ok({ tab: { tab_id: "t" + n }, root_pane: { pane_id: "p" + n } });
} else if (noun + " " + verb === "tab get" && unread !== undefined) fail("unavailable", unread);
else if (noun + " " + verb === "tab get" && (state.garbled ?? []).includes(tab)) console.log("tab " + tab + " is fine");
else if (noun + " " + verb === "tab get") row && !row.closed ? ok({ tab: { tab_id: tab, label: row.label } }) : fail("tab_not_found");
else if (noun + " " + verb === "tab close") {
	if (!row || row.closed) fail("tab_not_found");
	if ((state.refuse ?? []).includes(tab)) fail("busy");
	row.closed = true;
	save();
	ok({});
} else if (noun + " " + verb === "status --json") {
	console.log(JSON.stringify({ server: { running: true, socket: path.join(__dirname, "h.sock") } }));
	process.exit(0);
} else ok({});
`;

/** What the fake Herdr starts with: its tabs by id with their labels, and how it misbehaves (`HERDR_FAKE`). */
export type HerdrState = {
	readonly tabs: Readonly<Record<string, { readonly label: string }>>;
	readonly refuse?: readonly string[];
	readonly unread?: Readonly<Record<string, string>>;
	readonly garbled?: readonly string[];
	readonly hang?: true | "ignoring SIGTERM";
};

/** The fake Herdr of `herdrFake`: its binary, the calls it got, the tabs it was asked to close, and its pids. */
export type HerdrFake = {
	readonly binary: string;
	readonly calls: () => string[][];
	readonly closes: () => string[];
	readonly pids: () => number[];
};

/**
 * Writes the fake Herdr into `folder`, a new folder, with `state`; returns its binary, for `LIMEN_HERDR`, the calls it
 * got, the ids of the tabs it was asked to close, in order, and the pid of each call that ignores SIGTERM.
 */
export async function herdrFake(folder: string, state: HerdrState): Promise<HerdrFake> {
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "state.json"), JSON.stringify(state));
	await writeFile(join(folder, "herdr"), HERDR_FAKE, { mode: 0o755 });
	const calls = (): string[][] =>
		endedLines(join(folder, "calls.jsonl")).map((line): string[] => {
			const words: unknown = JSON.parse(line);
			return Array.isArray(words) ? words.map(String) : [];
		});
	const closes = () => calls().flatMap(([noun, verb, tab]) => (noun === "tab" && verb === "close" && tab ? [tab] : []));
	const pids = (): number[] => endedLines(join(folder, "pids")).map(Number);
	return { binary: join(folder, "herdr"), calls, closes, pids };
}

/**
 * The lines of the file at `path` that a fake has ended, none when it made no such file. The fake appends while a test
 * reads, and a wait reads again on each file event, also on the one the file's creation raises before its first write,
 * so the text after the last line break is a line still being written and is left for the next read (R-242). Every
 * reader of a file a fake appends to reads through it (`engineLines`, R-246).
 */
function endedLines(path: string): string[] {
	return existsSync(path) ? readFileSync(path, "utf8").split("\n").slice(0, -1) : [];
}

/**
 * Records `tab` as the job's Herdr tab of `place`, as Limen records one: its log tab in `herdr/`, its diff tab in
 * `herdr/diff/`.
 */
export async function recordTab(jobDir: string, place: "log" | "diff", tab: string): Promise<void> {
	const folder = place === "log" ? join(jobDir, "herdr") : join(jobDir, "herdr", "diff");
	await mkdir(folder, { recursive: true });
	for (const [name, value] of Object.entries({ workspace: "w1", tab, pane: `${tab}:p`, mode: place })) {
		await writeFile(join(folder, name), `${value}\n`);
	}
}

/**
 * One fetch a Limen process of a test project made, as the fetch sink records it in `fetch.jsonl` beside the project.
 */
type Fetched = {
	readonly url: string;
	readonly method: string;
	readonly headers: Record<string, string>;
	readonly body: string;
};

/** A fetch as the sink records it, with no field but those of `Fetched`, each header a string. */
function fetched(value: unknown, field: string): Fetched {
	const fields = object(["url", "method", "headers", "body"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		url: read("url", string),
		method: read("method", string),
		headers: read("headers", stringsByName),
		body: read("body", string),
	};
}

/**
 * Every fetch any Limen process in this project made, read through `engineLines`, since the sink appends while a test
 * reads; `respond` rows answer the first request whose URL contains `match`.
 */
export function requests(project: TestProject): Fetched[] {
	return engineLines(project.parent, "fetch.jsonl", fetched);
}
/**
 * A row answers at once, with its `headers` beside the JSON content type, and only the first `upTo` requests to its
 * URL; later ones fall to the next row or 200.
 */
export async function respond(
	project: TestProject,
	rows: ReadonlyArray<{
		match: string;
		status?: number;
		body: unknown;
		headers?: Readonly<Record<string, string>>;
		upTo?: number;
	}>,
): Promise<void> {
	await writeFile(join(project.parent, "fetch-responses.json"), JSON.stringify(rows));
}

/**
 * The project's PATH without `tool`: each folder that holds it gives way to a new folder of links to its other entries,
 * so every other program stays where the project finds it, the runner's git and the gate's git shim included.
 */
export async function pathWithout(project: TestProject, tool: string): Promise<string> {
	const folders = (project.env.PATH ?? "").split(":");
	const kept: string[] = [];
	for (const [index, folder] of folders.entries()) {
		if (!existsSync(join(folder, tool))) {
			kept.push(folder);
			continue;
		}
		const links = join(project.parent, `path-without-${tool}-${index}`);
		await mkdir(links);
		const names = (await readdir(folder)).filter((name) => name !== tool);
		await Promise.all(names.map((name) => symlink(join(folder, name), join(links, name))));
		kept.push(links);
	}
	return kept.join(":");
}

/**
 * A PATH whose `git` refuses `option` as a git older than the one that added it does and passes every other call to the
 * project's git (`oldGit`): `-z`, which `git worktree list` takes since git 2.36, or `--write-tree`, which `git
 * merge-tree` takes since git 2.38 (R-187).
 */
export async function pathWithOldGit(project: TestProject, option = "-z"): Promise<string> {
	const folder = join(project.parent, `old-git${option}`);
	await oldGit(folder, option, project.env.PATH ?? "");
	return `${folder}:${project.env.PATH}`;
}

/**
 * Makes the new folder `folder` hold a `git` that refuses each call with the argument `option` as a git that lacks it
 * does (exit 129) and passes every other call to the git that `path` finds, under that PATH, so a git shim on it never
 * finds this one again.
 */
export async function oldGit(folder: string, option: string, path: string): Promise<void> {
	await mkdir(folder);
	const unknown = option.startsWith("--") ? `option '${option.slice(2)}'` : `switch '${option.slice(1)}'`;
	const script = [
		"#!/bin/sh",
		'for arg in "$@"; do',
		`\tif [ "$arg" = ${option} ]; then`,
		`\t\techo "error: unknown ${unknown}" >&2`,
		"\t\texit 129",
		"\tfi",
		"done",
		`PATH='${path}' exec git "$@"`,
	].join("\n");
	await writeFile(join(folder, "git"), `${script}\n`, { mode: 0o755 });
}

/**
 * Pull request `pr` of the project as GitHub serves it, from a local remote in GitHub's place: a clone of the project
 * whose `refs/pull/<pr>/head` is one commit past `main`. Returns the base, the head and a PATH whose first `git` reads
 * `origin` in `ls-remote` and `fetch` as that remote, so a review's checks reach no network, and passes every call to
 * the project's git; `git remote get-url origin` still names what the project set.
 */
export async function pullRequestOrigin(
	project: TestProject,
	pr: number,
): Promise<{ readonly base: string; readonly head: string; readonly path: string }> {
	const remote = join(project.parent, "remote");
	git(project.parent, "clone", "-q", project.root, remote);
	git(remote, "checkout", "-qb", "pull");
	const identity = ["-c", "user.name=Limen Test", "-c", "user.email=limen@example.test"];
	git(remote, ...identity, "commit", "-q", "--allow-empty", "-m", "the pull request");
	const head = git(remote, "rev-parse", "pull");
	git(remote, "update-ref", `refs/pull/${pr}/head`, head);
	const base = git(remote, "rev-parse", "main");
	const folder = join(project.parent, "pull-request-origin");
	await mkdir(folder);
	const script = [
		"#!/bin/sh",
		'if [ "$1" = ls-remote ] || [ "$1" = fetch ]; then',
		"\tfor arg do",
		"\t\tshift",
		`\t\tif [ "$arg" = origin ]; then set -- "$@" '${remote}'; else set -- "$@" "$arg"; fi`,
		"\tdone",
		"fi",
		`PATH='${project.env.PATH}' exec git "$@"`,
	].join("\n");
	await writeFile(join(folder, "git"), `${script}\n`, { mode: 0o755 });
	return { base, head, path: `${folder}:${project.env.PATH}` };
}

export function git(cwd: string, ...args: readonly string[]): string {
	return execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
	}).trim();
}

function sinkSource(parent: string): string {
	return `import { appendFileSync, existsSync, readFileSync } from "node:fs";
globalThis.fetch = async (input, init = {}) => {
	const url = String(input instanceof Request ? input.url : input);
	const body = typeof init.body === "string" ? init.body : init.body ? String(init.body) : "";
	const log = ${JSON.stringify(join(parent, "fetch.jsonl"))};
	appendFileSync(log, JSON.stringify({ url, method: init.method ?? "GET", headers: Object.fromEntries(new Headers(init.headers)), body }) + "\\n");
	const file = ${JSON.stringify(join(parent, "fetch-responses.json"))};
	const count = readFileSync(log, "utf8").split("\\n").filter((line) => line.includes(JSON.stringify(url))).length;
	const row = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).find((candidate) => url.includes(candidate.match) && count <= (candidate.upTo ?? count)) : undefined;
	return new Response(JSON.stringify(row?.body ?? {}), { status: row?.status ?? 200, headers: { ...row?.headers, "content-type": "application/json" } });
};
`;
}
