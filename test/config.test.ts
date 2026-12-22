// src/config.ts: the one reader of Limen's environment names, its registry of kinds, and the environments it builds.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import test, { type TestContext } from "node:test";
import {
	coordinatorEnvironment,
	ENVIRONMENT,
	engineEnvironment,
	ignoredSettings,
	type Kind,
	type Name,
	researchEnvironment,
	setTestKnob,
	testKnob,
	transport,
	wrapperEnvironment,
} from "../src/config.ts";
import { withEnvironment } from "./environment.ts";
import { knownFiles } from "./known-files.ts";

// The scan's git must not depend on the laptop's own git configuration.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";

const root = new URL("..", import.meta.url).pathname;
/** The folders whose code runs as Limen, where only src/config.ts reads the environment by a Limen name. */
const FOLDERS = ["src", "hook", "bin", "seat"] as const;
/** The three ways to read a name from the environment that the scan forbids outside src/config.ts. */
const READS = [
	["process.env.LIMEN_", /process\.env\.LIMEN_/g],
	["process.env[", /process\.env\[/g],
	["a destructuring of process.env", /\}\s*=\s*process\.env\b/g],
] as const;

/**
 * Each read of the environment by a Limen name outside src/config.ts, and each `LIMEN_*` name that the registry does
 * not hold, in the files git knows below `FOLDERS` of the repository at `repo`, as `<file>:<line>: <what>`.
 */
async function configScan(repo: string): Promise<string[]> {
	const findings: string[] = [];
	for (const path of await knownFiles(repo)) {
		const file = relative(repo, path);
		if (!FOLDERS.some((folder) => file.startsWith(`${folder}/`))) {
			continue;
		}
		const text = await readFile(path, "utf8");
		const line = (index: number) => text.slice(0, index).split("\n").length;
		if (file !== "src/config.ts") {
			for (const [form, pattern] of READS) {
				for (const match of text.matchAll(pattern)) {
					findings.push(`${file}:${line(match.index)}: ${form}`);
				}
			}
		}
		for (const match of text.matchAll(/LIMEN_[A-Z0-9_]+/g)) {
			if (!Object.hasOwn(ENVIRONMENT, match[0])) {
				findings.push(`${file}:${line(match.index)}: unregistered ${match[0]}`);
			}
		}
	}
	return findings;
}

test("T-03: in src/, hook/, bin/ and seat/ only src/config.ts reads the environment by a Limen name, and every LIMEN_ name is registered", async () => {
	assert.deepEqual(await configScan(root), []);
});

test("the configuration scan finds each read form and an unregistered name, but nothing in src/config.ts, an ignored file or another folder", async (t) => {
	const repo = await realpath(await mkdtemp(join(tmpdir(), "limen-config-")));
	t.after(() => rm(repo, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q"], { cwd: repo });
	const files = {
		".gitignore": "src/ignored.ts\n",
		"src/config.ts":
			"const a = process.env.LIMEN_JOB;\nconst b = process.env[name];\nconst { LIMEN_JOB_ID } = process.env;\n",
		"src/dotted.ts": "export const job = process.env.LIMEN_JOB;\n",
		"hook/computed.ts": "\nexport const value = process.env[name];\n",
		"bin/destructured.mjs": "const {\n\tLIMEN_JOB,\n} = process.env;\n",
		"seat/unknown.ts": 'export const name = "LIMEN_NOT_REGISTERED";\n',
		"src/ignored.ts": "export const job = process.env.LIMEN_JOB;\n",
		"docs/outside.ts": "export const job = process.env.LIMEN_JOB;\n",
	};
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(repo, path)), { recursive: true });
		await writeFile(join(repo, path), text);
	}
	assert.deepEqual((await configScan(repo)).sort(), [
		"bin/destructured.mjs:3: a destructuring of process.env",
		"hook/computed.ts:2: process.env[",
		"seat/unknown.ts:1: unregistered LIMEN_NOT_REGISTERED",
		"src/dotted.ts:1: process.env.LIMEN_",
	]);
});

/**
 * The inventory of R-015's ticket (`## Decisions`): every name Limen's code held when that ticket was written, by kind,
 * and the names added since: LIMEN_LOCK_WAIT_MS, the lock module's wait bound (R-019), removed once the wait ran on the
 * tests' clock (R-266), LIMEN_CGROUP_ROOT and
 * LIMEN_CGROUP, the tests' systemd user scopes (R-026), LIMEN_ALERTS_URL, the ntfy server of the alerts' tests (R-033),
 * LIMEN_STOP_GRACE_MS, the one grace of stop, exhaustion and the reaper (R-027), removed once the grace ran on the
 * tests' clock (R-264), LIMEN_END_GATE, the tests' hold of a
 * wrapper's end (R-028), LIMEN_LINGER_DIR, the folder of the linger files the sweep's install reads (R-032),
 * LIMEN_STALL_TICK_MS, the tick of a wrapper's samples of its scope's CPU time (R-036), and LIMEN_TEST_MODE, the
 * marker of test mode, in which alone the knobs are read (R-087). LIMEN_SETUP, the mark of a spawn's start that owes its
 * setup, replaced LIMEN_SETUP_KEEP when the setup prune went (R-101, Decision 7). LIMEN_LEFTOVER_TABS_MS, the bound of
 * the seat sweep's daily close of leftover Herdr tabs (R-103, Decision 23), removed once that bound ran on the tests'
 * clock (R-266). LIMEN_PREAMBLE, the file of the role's
 * preamble, went when the role's text moved into the job's context message (R-039). LIMEN_JOB_AGENT_DIR, the tests'
 * job agent folder (R-048). LIMEN_ENGINE_DIR, the tests' install root of the engine, with the job agent folder below
 * it, replaced LIMEN_JOB_AGENT_DIR (R-127). LIMEN_ROOT_UID, the uid the tests accept as root's, replaced R-048's knob
 * of the job agent folder's owner, and LIMEN_ROOT_TOP is the folder where the tests' root-owned check stops (R-128).
 * LIMEN_NODE_TOP is the folder where the tests' check of the Node that runs Limen stops (R-142). LIMEN_COPY_ROOT is the folder of the owner channel's copies in the tests (R-055, Decision 13). LIMEN_PROC_ROOT is
 * the process tree the seat sweep reads for engines in the tests (R-060). LIMEN_PACKAGE ended with the project stub,
 * and LIMEN_PACKAGE_ROOT is the package whose texts the tests read in place of the running one (R-130).
 * LIMEN_WORKER_MODEL, the last exception, ended with the routes file, and the kind of exceptions with it (R-152).
 * LIMEN_CRITERIA_MINUTE_MS was the length of a minute of a Check's time limit in the tests of Limen's runs (R-159),
 * removed once that limit ran on the tests' clock (R-265).
 * LIMEN_SESSION, the marker of a session's processes, and LIMEN_MAIN_BY, which only the git call that moves main gets,
 * are the two names of the hook on main (R-156). LIMEN_LOCK_WAITERS is the folder where a call of the lock module that
 * waits for a live owner writes its sign, the cross-process form of the `busy` pause (R-244, Decision 4).
 * LIMEN_GITHUB_SEAT is the folder below which the tests lay out the fixed paths of `github doctor`'s seat, and
 * LIMEN_WORKER_UID the uid the doctor takes as its worker's, so the tests' account stands for the poller (R-253).
 * LIMEN_CLOCK is the file of the tests' clock, which Limen's own time limits run on in test mode (R-258).
 * LIMEN_ROOT_NODE is the program that stands for root's Node in the tests of `limen start` (R-275).
 */
const INVENTORY = {
	"transport wrapper": [
		"LIMEN_INTERNAL_RUN",
		"LIMEN_JOB_DIR",
		"LIMEN_WORKTREE",
		"LIMEN_TASK_FILE",
		"LIMEN_TIMEOUT_MS",
		"LIMEN_MODEL",
		"LIMEN_PROVIDER",
		"LIMEN_THINKING",
		"LIMEN_LABEL",
		"LIMEN_SETUP",
		"LIMEN_SETUP_PREPARE",
		"LIMEN_CONTINUE",
	],
	"transport engine": [
		"LIMEN_JOB",
		"LIMEN_JOB_ID",
		"LIMEN_CONTEXT_ROOT",
		"LIMEN_GROUP_ID",
		"LIMEN_TEAM_ID",
		"LIMEN_SESSION",
	],
	"transport git": ["LIMEN_MAIN_BY"],
	test: [
		"LIMEN_HOME",
		"LIMEN_HERDR",
		"LIMEN_HUNK",
		"LIMEN_REAP_CONFIRM_MS",
		"LIMEN_END_GATE",
		"LIMEN_START_POLL_MS",
		"LIMEN_START_READING",
		"LIMEN_STALL_TICK_MS",
		"LIMEN_LOCK_WAITERS",
		"LIMEN_CGROUP_ROOT",
		"LIMEN_CGROUP",
		"LIMEN_PROC_ROOT",
		"LIMEN_ALERTS_URL",
		"LIMEN_LINGER_DIR",
		"LIMEN_ENGINE_DIR",
		"LIMEN_ROOT_NODE",
		"LIMEN_ROOT_UID",
		"LIMEN_ROOT_TOP",
		"LIMEN_NODE_TOP",
		"LIMEN_GITHUB_SETTINGS",
		"LIMEN_GITHUB_KEY_FILE",
		"LIMEN_GITHUB_STATE_DIR",
		"LIMEN_GITHUB_LIMEN_BIN",
		"LIMEN_GITHUB_SEAT",
		"LIMEN_WORKER_UID",
		"LIMEN_COPY_ROOT",
		"LIMEN_RESEARCH_SPOOL",
		"LIMEN_RESEARCH_STATE",
		"LIMEN_RESEARCH_RUN",
		"LIMEN_RESEARCH_FILE_REPOSITORIES",
		"LIMEN_PACKAGE_ROOT",
		"LIMEN_TEST_MODE",
		"LIMEN_CLOCK",
	],
	removed: [
		"LIMEN_PREPARE_MS",
		"LIMEN_TOOL_STALL_MS",
		"LIMEN_MAX_TOOL_CALLS",
		"LIMEN_START_GATE",
		"LIMEN_PREPARE",
		"LIMEN_PREFLIGHT",
		"LIMEN_VIEW",
		"LIMEN_WAKE",
		"LIMEN_PI",
		"LIMEN_GITHUB_APP_ID",
		"LIMEN_GITHUB_WORKER_UID",
		"LIMEN_GITHUB_PROJECTS_FILE",
		"LIMEN_HANDSHAKE_MS",
		"LIMEN_SEAT_RING_MS",
		"LIMEN_SEAT_NOTIFY_TIMEOUT_MS",
		"LIMEN_JOB_LABEL",
		"LIMEN_ROLE",
		"LIMEN_JOB_AGENT_DIR",
		"LIMEN_PACKAGE",
		"LIMEN_COORDINATOR",
		"LIMEN_WORKER_MODEL",
		"LIMEN_STOP_GRACE_MS",
		"LIMEN_CRITERIA_MINUTE_MS",
		"LIMEN_LOCK_WAIT_MS",
		"LIMEN_LEFTOVER_TABS_MS",
	],
} as const;

test("the registry holds every name of R-015's inventory with the kind it gives, and no other name", () => {
	const kinds = Object.fromEntries(
		Object.entries(ENVIRONMENT).map(([name, entry]) => [
			name,
			entry.kind === "transport" ? `transport ${entry.reader}` : entry.kind,
		]),
	);
	const listed = Object.entries(INVENTORY).flatMap(([kind, names]) => names.map((name) => [name, kind]));
	assert.deepEqual(kinds, Object.fromEntries(listed));
});

// R-130: LIMEN_PACKAGE ended with the project stub, whose hooks the start tool now loads from its own install. R-131:
// LIMEN_COORDINATOR ended when the coordinator's commands began to ask its registration instead. R-152:
// LIMEN_WORKER_MODEL ended when the routes file began to give every route.
test("each removed name names the place that replaces it", () => {
	const places = new Map<string, RegExp>([
		["LIMEN_PREPARE_MS", /^prepare in \.agents\/limen\/limits\.json$/],
		["LIMEN_TOOL_STALL_MS", /^toolStall in \.agents\/limen\/limits\.json$/],
		["LIMEN_MAX_TOOL_CALLS", /^toolCalls in \.agents\/limen\/limits\.json$/],
		["LIMEN_START_GATE", /^start-gate\.json in the seat folder/],
		["LIMEN_PREPARE", /^the spawn flag --prepare$/],
		["LIMEN_PREFLIGHT", /^nothing /],
		["LIMEN_VIEW", /^the terminal /],
		["LIMEN_WAKE", /^nothing /],
		["LIMEN_PI", /^Pi's CLI file in \/opt\/limen-engine$/],
		["LIMEN_GITHUB_APP_ID", /^appId in \/etc\/limen-github\/poller\.json$/],
		["LIMEN_GITHUB_WORKER_UID", /^workerUid in \/etc\/limen-github\/poller\.json$/],
		["LIMEN_GITHUB_PROJECTS_FILE", /^projectsFile in \/etc\/limen-github\/poller\.json$/],
		["LIMEN_HANDSHAKE_MS", /^a constant .*10 s/],
		["LIMEN_SEAT_RING_MS", /^a constant .*5 min/],
		["LIMEN_SEAT_NOTIFY_TIMEOUT_MS", /^a constant .*2 s/],
		["LIMEN_JOB_LABEL", /^nothing \(Limen never read it\)$/],
		["LIMEN_ROLE", /^nothing \(Limen never read it\)$/],
		["LIMEN_JOB_AGENT_DIR", /^LIMEN_ENGINE_DIR, whose pi-agent folder is the job agent folder$/],
		["LIMEN_PACKAGE", /^nothing \(hooks load from the Limen install the coordinator's start tool belongs to\)$/],
		[
			"LIMEN_COORDINATOR",
			/^the project's coordinator registration, \.limen\/coordinator\.json, which its start tool writes$/,
		],
		["LIMEN_WORKER_MODEL", /^the job role's route in \.agents\/limen\/routes\.json$/],
		["LIMEN_STOP_GRACE_MS", /^the tests' clock, LIMEN_CLOCK, /],
		["LIMEN_CRITERIA_MINUTE_MS", /^the tests' clock, LIMEN_CLOCK, /],
		["LIMEN_LOCK_WAIT_MS", /^the tests' clock, LIMEN_CLOCK, /],
		["LIMEN_LEFTOVER_TABS_MS", /^the tests' clock, LIMEN_CLOCK, /],
	]);
	for (const [name, entry] of Object.entries(ENVIRONMENT)) {
		if (entry.kind === "removed") {
			assert.match(entry.replacement, places.get(name) ?? /^$/, name);
		}
	}
});

/** The registered names of one kind. */
function namesOf<K extends Kind>(kind: K): Name<K>[] {
	const kinds = new Map<string, string>(Object.entries(ENVIRONMENT).map(([name, entry]) => [name, entry.kind]));
	return Object.keys(ENVIRONMENT).filter((name): name is Name<K> => kinds.get(name) === kind);
}

/** What every reader returns for every name of its kind. */
function everyReading(): Record<string, string | undefined> {
	return {
		...Object.fromEntries(namesOf("transport").map((name) => [name, transport(name)])),
		...Object.fromEntries(namesOf("test").map((name) => [name, testKnob(name)])),
	};
}

test("T-03: a removed name set in the environment changes nothing a reader returns, and every reader refuses it", (t) => {
	const before = everyReading();
	// In the test mode the test found, so only the removed names change.
	const mode = process.env.LIMEN_TEST_MODE === "1" ? "1" : "0";
	withEnvironment(t, { ...Object.fromEntries(namesOf("removed").map((name) => [name, "1"])), LIMEN_TEST_MODE: mode });
	assert.deepEqual(everyReading(), before);
	for (const name of namesOf("removed")) {
		const refusal = new RegExp(`^${name} is not a`);
		// @ts-expect-error a removed name is no transport name
		assert.throws(() => transport(name), { message: refusal });
		// @ts-expect-error a removed name is no test knob
		assert.throws(() => testKnob(name), { message: refusal });
	}
});

test("setTestKnob sets a test knob that testKnob reads, and refuses a name of any other kind with the environment unchanged", (t) => {
	// The helper puts the test process's LIMEN_HOME back after the test.
	withEnvironment(t, { LIMEN_HOME: "/before" });
	setTestKnob("LIMEN_HOME", "/fixture");
	assert.equal(testKnob("LIMEN_HOME"), "/fixture");
	const before = { ...process.env };
	const others: string[] = [...namesOf("transport"), ...namesOf("removed"), "LIMEN_NOT_A_NAME"];
	for (const name of others) {
		// @ts-expect-error only a test knob is a valid name
		assert.throws(() => setTestKnob(name, "set"), { message: new RegExp(`^${name} is not a test knob`) });
	}
	assert.deepEqual({ ...process.env }, before);
});

// T-03, R-087 (b): on the seat a spawner's environment that holds a knob changes nothing; LIMEN_CGROUP, say, would pass
// an unscoped wrapper, and LIMEN_END_GATE hold every job's end.
test("T-03: testKnob returns nothing for a set knob outside test mode, which only LIMEN_TEST_MODE=1 turns on", (t) => {
	const knobs = namesOf("test").filter((name) => name !== "LIMEN_TEST_MODE");
	withEnvironment(t, Object.fromEntries(knobs.map((name) => [name, `set ${name}`])));
	const readings = ["", "0", "true", "1"].map((mode) => {
		process.env.LIMEN_TEST_MODE = mode;
		return knobs.filter((name) => testKnob(name) === `set ${name}`).length;
	});
	assert.deepEqual(readings, [0, 0, 0, knobs.length]);
});

test("setTestKnob turns test mode on for its process, so the knob it sets is read", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_HOME: "/before" });
	const before = testKnob("LIMEN_HOME");
	setTestKnob("LIMEN_HOME", "/fixture");
	assert.deepEqual([before, testKnob("LIMEN_HOME"), process.env.LIMEN_TEST_MODE], [undefined, "/fixture", "1"]);
});

/** A folder below the OS temporary folder that is not there, whose parent goes after the test `t`. */
async function missingFolder(t: TestContext): Promise<string> {
	const parent = await mkdtemp(join(tmpdir(), "limen-config-"));
	t.after(() => rm(parent, { recursive: true, force: true }));
	return join(parent, "missing");
}

// A-119, R-268: root's release ignores LIMEN_TEST_MODE, so a caller that sets it for one limen command relaxes no walk
// of root ownership and moves no clock of Limen's limits; a package folder that is missing turns test mode off too.
test("A-119: testKnob reads every knob in test mode under a package folder its own account owns, and none under one root owns or one that is missing", async (t) => {
	const knobs = namesOf("test").filter((name) => name !== "LIMEN_TEST_MODE");
	withEnvironment(t, Object.fromEntries(knobs.map((name) => [name, `set ${name}`])));
	const read = (folder: string) => knobs.filter((name) => testKnob(name, folder) === `set ${name}`).length;
	assert.deepEqual([root, "/", await missingFolder(t)].map(read), [knobs.length, 0, 0]);
});

// T-02: a name of another kind, which the types refuse, can reach a reader only by a defect of Limen's code, so its
// refusal is an internal error (exit 5) with no next, where it was an untyped refusal (exit 1).
test("CONFIG_NAME_UNKNOWN: each reader returns the value of a name of its kind and refuses a name of another kind or an unknown name as an internal error", (t) => {
	withEnvironment(t, { LIMEN_JOB_ID: "job", LIMEN_HOME: "/home", LIMEN_NOT_A_NAME: "1" });
	assert.deepEqual([transport("LIMEN_JOB_ID"), testKnob("LIMEN_HOME")], ["job", "/home"]);
	const refusal = (message: RegExp) => ({ class: "internal", code: "CONFIG_NAME_UNKNOWN", next: null, message });
	// @ts-expect-error LIMEN_HOME is a test knob
	assert.throws(() => transport("LIMEN_HOME"), refusal(/^LIMEN_HOME is not a transport name of src\/config\.ts$/));
	// @ts-expect-error LIMEN_JOB_ID is a transport name
	assert.throws(() => testKnob("LIMEN_JOB_ID"), refusal(/^LIMEN_JOB_ID is not a test knob/));
	// @ts-expect-error LIMEN_NOT_A_NAME is not registered
	assert.throws(() => transport("LIMEN_NOT_A_NAME"), refusal(/^LIMEN_NOT_A_NAME is not a transport name/));
});

test("ignoredSettings lists a removed name and an unknown LIMEN_ name, and nothing for transport or test names", () => {
	const env = {
		LIMEN_PREPARE: "pnpm install",
		LIMEN_NOT_A_NAME: "1",
		LIMEN_JOB: "1",
		LIMEN_TIMEOUT_MS: "1000",
		LIMEN_HOME: "/home",
		PATH: "/bin",
	};
	assert.deepEqual(ignoredSettings(env), [
		{ name: "LIMEN_NOT_A_NAME", replacement: "nothing (not a Limen name)" },
		{ name: "LIMEN_PREPARE", replacement: "the spawn flag --prepare" },
	]);
	assert.deepEqual(ignoredSettings({ LIMEN_JOB: "1", LIMEN_HOME: "/home", LIMEN_TEST_MODE: "1" }), []);
});

// R-131 Migration: a pane whose shell still exports the old coordinator marker gets it named for removal, with what
// decides instead.
test("ignoredSettings lists a LIMEN_COORDINATOR left in an environment as removed, with the registration that replaces it", () => {
	assert.deepEqual(ignoredSettings({ LIMEN_COORDINATOR: "1" }), [
		{
			name: "LIMEN_COORDINATOR",
			replacement: "the project's coordinator registration, .limen/coordinator.json, which its start tool writes",
		},
	]);
});

// R-152 Change 3, step 6.1: an environment that still sets the old model variable gets it named for removal, with the
// routes file that gives every route now.
test("ignoredSettings lists a LIMEN_WORKER_MODEL left in an environment as removed, with the routes file that replaces it", () => {
	assert.deepEqual(ignoredSettings({ LIMEN_WORKER_MODEL: "openai-codex/gpt-6-astra:high" }), [
		{
			name: "LIMEN_WORKER_MODEL",
			replacement: "the job role's route in .agents/limen/routes.json",
		},
	]);
});

/**
 * A spawner's environment, a coordinator's shell (R-087 (e)): the names the list passes (the account, the locale, the
 * user bus, the Herdr pane), a token-shaped dummy, an agent socket, a git configuration, a temporary folder and a Pi
 * session and agent folder of its own, three knobs and the tests' names, a transport name and removed names of its own,
 * `LIMEN_PACKAGE` (R-130) and `LIMEN_WORKER_MODEL` (R-152) among them. Every value is a dummy.
 */
const SPAWNER: Readonly<Record<string, string>> = {
	HOME: "/home/agents",
	PATH: "/usr/local/bin:/usr/bin:/bin",
	USER: "agents",
	LOGNAME: "agents",
	LANG: "C.UTF-8",
	LC_TIME: "en_GB.UTF-8",
	TZ: "Europe/Warsaw",
	TMPDIR: "/tmp",
	XDG_RUNTIME_DIR: "/run/user/1001",
	DBUS_SESSION_BUS_ADDRESS: "unix:path=/run/user/1001/bus",
	HERDR_ENV: "1",
	HERDR_PANE_ID: "pane",
	SHELL: "/bin/bash",
	DEMO_API_TOKEN: "dummy-not-a-secret",
	SSH_AUTH_SOCK: "/run/user/1001/ssh-agent.sock",
	GIT_CONFIG_COUNT: "1",
	GIT_CONFIG_KEY_0: "credential.helper",
	GIT_CONFIG_VALUE_0: "!gh auth git-credential",
	PI_SESSION_ID: "coordinator",
	PI_CODING_AGENT_DIR: "/home/agents/.pi/agent",
	LIMEN_COORDINATOR: "1",
	LIMEN_GITHUB_KEY_FILE: "/keys/app.pem",
	LIMEN_PACKAGE: "/opt/limen",
	LIMEN_WORKER_MODEL: "p/m",
	LIMEN_END_GATE: "/gate",
	LIMEN_CLOCK: "/clock",
	NODE_OPTIONS: "--import=/sink.mjs",
	GIT_CONFIG_GLOBAL: "/dev/null",
	LIMEN_TIMEOUT_MS: "1000",
	LIMEN_PREPARE: "pnpm install",
};
/** The spawner's names that the list passes in and out of test mode. */
const ALWAYS = ["HOME", "PATH", "USER", "LOGNAME", "LANG", "LC_TIME", "TZ"] as const;
const USER_BUS = ["XDG_RUNTIME_DIR", "DBUS_SESSION_BUS_ADDRESS"] as const;
/** The spawner's names that the list passes only in test mode: three knobs, and the tests' Node and git names. */
const TESTS_ONLY = [
	"LIMEN_END_GATE",
	"LIMEN_CLOCK",
	"LIMEN_GITHUB_KEY_FILE",
	"NODE_OPTIONS",
	"GIT_CONFIG_GLOBAL",
] as const;
/** What a spawn passes to its job's wrapper. */
const PASSED = {
	LIMEN_JOB_DIR: "/jobs/a",
	LIMEN_LABEL: "a",
	LIMEN_INTERNAL_RUN: "1",
	LIMEN_JOB_ID: "job-a",
	LIMEN_CONTEXT_ROOT: "/project",
} as const;
/** The job agent folder these tests give a job, which the platform adapter names (src/platform/job-agent-folder.ts). */
const AGENT_FOLDER = "/engine/pi-agent";
/** What a job on a route that does not run the bridge isolated gets from its engine's side (R-048). */
const UNISOLATED = { agentFolder: AGENT_FOLDER, bridgeIsolated: false } as const;
/** What Limen sets in every job's environment (R-087 (a), R-048, D-208), for the job folder `jobDir`. */
const limenSets = (jobDir: string) => ({
	DISABLE_UPDATES: "1",
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
	GIT_CONFIG_COUNT: "1",
	GIT_CONFIG_KEY_0: "credential.helper",
	GIT_CONFIG_VALUE_0: "",
	GIT_TERMINAL_PROMPT: "0",
	GIT_ASKPASS: "",
	GH_CONFIG_DIR: `${jobDir}/gh-config`,
	TMPDIR: `${jobDir}/tmp`,
	PI_CODING_AGENT_DIR: AGENT_FOLDER,
	LIMEN_SESSION: "job",
});
/** The spawner's values of `names`. */
const spawners = (names: readonly string[]): Record<string, string> =>
	Object.fromEntries(names.map((name) => [name, SPAWNER[name] ?? ""]));

// A-004 (T1): a job's environment is built from the allow-list alone, never from a copy of the spawner's.
test("A-004: outside test mode a job's wrapper gets only the list's names of its spawner, Limen's values and what the spawn passes, and the rest is named as dropped", () => {
	assert.deepEqual(wrapperEnvironment(PASSED, UNISOLATED, SPAWNER), {
		environment: {
			...spawners([...ALWAYS, ...USER_BUS, "HERDR_ENV", "HERDR_PANE_ID"]),
			...limenSets("/jobs/a"),
			...PASSED,
		},
		dropped: [
			"DEMO_API_TOKEN",
			"GIT_CONFIG_GLOBAL",
			"LIMEN_CLOCK",
			"LIMEN_COORDINATOR",
			"LIMEN_END_GATE",
			"LIMEN_GITHUB_KEY_FILE",
			"LIMEN_PACKAGE",
			"LIMEN_PREPARE",
			"LIMEN_TIMEOUT_MS",
			"LIMEN_WORKER_MODEL",
			"NODE_OPTIONS",
			"PI_SESSION_ID",
			"SHELL",
			"SSH_AUTH_SOCK",
		],
	});
});

test("A-004: in its spawner's test mode a job's wrapper gets the knobs, the marker and the tests' Node and git names too", () => {
	assert.deepEqual(wrapperEnvironment(PASSED, UNISOLATED, { ...SPAWNER, LIMEN_TEST_MODE: "1" }), {
		environment: {
			...spawners([...ALWAYS, ...USER_BUS, "HERDR_ENV", "HERDR_PANE_ID", ...TESTS_ONLY]),
			LIMEN_TEST_MODE: "1",
			...limenSets("/jobs/a"),
			...PASSED,
		},
		dropped: [
			"DEMO_API_TOKEN",
			"LIMEN_COORDINATOR",
			"LIMEN_PACKAGE",
			"LIMEN_PREPARE",
			"LIMEN_TIMEOUT_MS",
			"LIMEN_WORKER_MODEL",
			"PI_SESSION_ID",
			"SHELL",
			"SSH_AUTH_SOCK",
		],
	});
});

// A-119, R-268: a spawner of root's release passes no knob into a job, whatever its own environment holds.
test("A-119: a spawner with LIMEN_TEST_MODE=1 gives a job every knob, the marker and the tests' Node and git names under a package folder its own account owns, and none under one root owns", () => {
	const knobs = namesOf("test").filter((name) => name !== "LIMEN_TEST_MODE");
	const tests = ["NODE_OPTIONS", "NODE_NO_WARNINGS", "GIT_CONFIG_GLOBAL", "GIT_CONFIG_NOSYSTEM"];
	const extra = [...knobs, ...tests, "LIMEN_TEST_MODE"].sort();
	const spawner = {
		...SPAWNER,
		...Object.fromEntries(extra.map((name) => [name, `set ${name}`])),
		LIMEN_TEST_MODE: "1",
	};
	const carried = (folder: string) =>
		Object.keys(wrapperEnvironment(PASSED, UNISOLATED, spawner, folder).environment)
			.filter((name) => extra.includes(name))
			.sort();
	assert.deepEqual([carried(root), carried("/")], [extra, []]);
});

test("A-004: a job's engine gets the wrapper's names without the wrapper's transport and Herdr names, in and out of test mode", () => {
	const engine = (spawner: Readonly<Record<string, string>>) =>
		Object.keys(
			engineEnvironment(wrapperEnvironment(PASSED, UNISOLATED, spawner).environment, {
				LIMEN_JOB: "1",
				LIMEN_JOB_ID: "job-a",
			}),
		).sort();
	const names = [
		...ALWAYS,
		...USER_BUS,
		...Object.keys(limenSets("")),
		"LIMEN_JOB",
		"LIMEN_JOB_ID",
		"LIMEN_CONTEXT_ROOT",
	];
	assert.deepEqual(
		[engine(SPAWNER), engine({ ...SPAWNER, LIMEN_TEST_MODE: "1" })],
		[[...names].sort(), [...names, ...TESTS_ONLY, "LIMEN_TEST_MODE"].sort()],
	);
});

// R-087 (a), Decision 11: a job's own spawn goes through the list again.
test("A-004: the list applied to an engine's environment, a nested spawn, keeps the account and the user bus and drops the parent's transport", () => {
	const parent = engineEnvironment(wrapperEnvironment(PASSED, UNISOLATED, SPAWNER).environment, {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: "job-a",
	});
	const nested = { LIMEN_JOB_DIR: "/jobs/b", LIMEN_JOB_ID: "job-b", LIMEN_CONTEXT_ROOT: "/project" } as const;
	assert.deepEqual(wrapperEnvironment(nested, UNISOLATED, parent), {
		environment: { ...spawners([...ALWAYS, ...USER_BUS]), ...limenSets("/jobs/b"), ...nested },
		dropped: ["LIMEN_JOB"],
	});
});

test("A-004: a spawner with no name of its own gives a job Limen's values and what the spawn passes, and drops nothing", () => {
	assert.deepEqual(wrapperEnvironment({ LIMEN_JOB_DIR: "/jobs/c" }, UNISOLATED, {}), {
		environment: { ...limenSets("/jobs/c"), LIMEN_JOB_DIR: "/jobs/c" },
		dropped: [],
	});
});

// E-4: jiti's transpile cache of the `-e` extensions sits in the OS temporary folder, which every process of the
// account shares; D-166: in isolated mode the bridge takes the Claude Code path only from Pi's agent directory.
test("E-4: a job's environment holds its own folder's tmp as TMPDIR and the job agent folder as PI_CODING_AGENT_DIR, never its spawner's", () => {
	const { environment } = wrapperEnvironment(PASSED, UNISOLATED, SPAWNER);
	assert.deepEqual(
		[
			environment.TMPDIR,
			environment.PI_CODING_AGENT_DIR,
			Object.keys(environment).filter((name) => name.startsWith("PI_")),
		],
		["/jobs/a/tmp", AGENT_FOLDER, ["PI_CODING_AGENT_DIR"]],
	);
});

// E-15: the switch reaches the bridge through the job's environment; the same value decides whether the job's context
// message carries the project's AGENTS.md (src/runtime/roles.ts), so the file never reaches the model twice or not at
// all.
test("D-005: a job's environment holds CLAUDE_BRIDGE_ISOLATED=1 exactly when its route runs the bridge isolated, whatever its spawner holds", () => {
	const spawner = { ...SPAWNER, CLAUDE_BRIDGE_ISOLATED: "1" };
	const isolated = (bridgeIsolated: boolean) =>
		wrapperEnvironment(PASSED, { agentFolder: AGENT_FOLDER, bridgeIsolated }, spawner).environment
			.CLAUDE_BRIDGE_ISOLATED;
	assert.deepEqual([isolated(true), isolated(false)], ["1", undefined]);
});

// D-208: Claude Code keeps a model's notes below the account's ~/.claude/projects/<cwd>/memory/ and loads them into the
// next session of that folder, outside the owner files; only the environment reaches a job's Claude Code (E-15). A
// job's role reaches its environment only through its route's isolation, so the two routes stand for every role.
test("D-208: a job's wrapper and engine hold CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 on either route, in and out of test mode, whatever its spawner holds", () => {
	const held = (spawner: Readonly<Record<string, string>>) =>
		[false, true].flatMap((bridgeIsolated) => {
			const { environment } = wrapperEnvironment(PASSED, { agentFolder: AGENT_FOLDER, bridgeIsolated }, spawner);
			const engine = engineEnvironment(environment, { LIMEN_JOB: "1", LIMEN_JOB_ID: "job-a" });
			return [environment.CLAUDE_CODE_DISABLE_AUTO_MEMORY, engine.CLAUDE_CODE_DISABLE_AUTO_MEMORY];
		});
	const spawners = [
		SPAWNER,
		{ ...SPAWNER, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" },
		{ ...SPAWNER, LIMEN_TEST_MODE: "1", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "" },
	];
	assert.deepEqual(
		spawners.map(held),
		spawners.map(() => ["1", "1", "1", "1"]),
	);
});

/** The proxy names of the agents' profile (R-056), with the egress proxy's values, as seat step 5.16 sets them. */
const PROXY = {
	HTTPS_PROXY: "http://127.0.0.1:3128",
	https_proxy: "http://127.0.0.1:3128",
	HTTP_PROXY: "http://127.0.0.1:3128",
	http_proxy: "http://127.0.0.1:3128",
	NO_PROXY: "127.0.0.1,localhost,::1",
	no_proxy: "127.0.0.1,localhost,::1",
	NODE_USE_ENV_PROXY: "1",
} as const;

// D-175: the rule leaves the agents' account only loopback, so a job reaches its model and its registries only through
// the proxy its spawner's profile names; the allow-list passes those names into the job and on to its engine.
test("the seven proxy names pass from the spawner into a job's wrapper and its engine, in and out of test mode", () => {
	const names = Object.keys(PROXY).sort();
	const passed = (spawner: Readonly<Record<string, string>>) => {
		const wrapper = wrapperEnvironment(PASSED, UNISOLATED, { ...spawner, ...PROXY });
		const engine = engineEnvironment(wrapper.environment, { LIMEN_JOB: "1", LIMEN_JOB_ID: "job-a" });
		return {
			wrapper: Object.keys(wrapper.environment).filter((name) => Object.hasOwn(PROXY, name)),
			engine: Object.fromEntries(Object.entries(engine).filter(([name]) => Object.hasOwn(PROXY, name))),
			dropped: wrapper.dropped.filter((name) => Object.hasOwn(PROXY, name)),
		};
	};
	const expected = { wrapper: names, engine: PROXY, dropped: [] };
	const sorted = (seen: ReturnType<typeof passed>) => ({ ...seen, wrapper: [...seen.wrapper].sort() });
	assert.deepEqual(
		[sorted(passed(SPAWNER)), sorted(passed({ ...SPAWNER, LIMEN_TEST_MODE: "1" }))],
		[expected, expected],
	);
});

/** What the coordinator's environment depends on beyond the shell: its agent folder and the declared PATH. */
const COORDINATOR_FACTS = { agentFolder: "/engine/coordinator-agent", path: "/usr/sbin:/usr/bin" } as const;
/** What Limen sets in the coordinator's environment (D-017, D-179 (4), E-4, E-15, D-208). */
const COORDINATOR_VALUES = {
	DISABLE_UPDATES: "1",
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
	PATH: COORDINATOR_FACTS.path,
	PI_CODING_AGENT_DIR: COORDINATOR_FACTS.agentFolder,
	CLAUDE_BRIDGE_ISOLATED: "1",
	JITI_FS_CACHE: "0",
	NODE_DISABLE_COMPILE_CACHE: "1",
	LIMEN_SESSION: "coordinator",
} as const;

// D-179 (4): the coordinator's Pi gets an allow-list of the shell's environment, as T1 gives a job (A-004), since the
// bridge forwards Pi's whole environment to Claude Code (E-4).
test("D-179: the coordinator's environment holds the list's names of the shell, the terminal's and the shell's among them, then Limen's values, and nothing else of the shell", () => {
	const shell = { ...SPAWNER, TERM: "xterm-256color", COLORTERM: "truecolor", HERDR_TAB_ID: "tab", ...PROXY };
	const passed = [...ALWAYS.filter((name) => name !== "PATH"), "SHELL", ...USER_BUS, "HERDR_ENV", "HERDR_PANE_ID"];
	assert.deepEqual(coordinatorEnvironment(shell, COORDINATOR_FACTS), {
		...spawners(passed),
		TERM: "xterm-256color",
		COLORTERM: "truecolor",
		HERDR_TAB_ID: "tab",
		...PROXY,
		...COORDINATOR_VALUES,
	});
});

// T-03: the start tool passes no test knob and no setting, even from a shell in test mode; since R-131 its commands ask
// the coordinator's registration, and since R-156 its one LIMEN_ name is the session marker of the hook on main, a
// mistake guard's variable (A-029), never a permission.
test("T-03: the coordinator's only LIMEN_ name is its session marker, whatever test mode, knobs, removed names and old marker its shell holds", () => {
	const shell = {
		...SPAWNER,
		LIMEN_TEST_MODE: "1",
		LIMEN_HOME: "/elsewhere",
		LIMEN_COORDINATOR: "0",
		LIMEN_SESSION: "job",
	};
	const limen = Object.entries(coordinatorEnvironment(shell, COORDINATOR_FACTS)).filter(([name]) =>
		name.startsWith("LIMEN_"),
	);
	assert.deepEqual(limen, [["LIMEN_SESSION", "coordinator"]]);
});

// A-029, R-156: the pass of the hook on main is given only in the environment of the git call that moves main, so no
// process of a session holds it, whatever the shell or the spawner holds.
test("A-029: LIMEN_MAIN_BY reaches no job's wrapper or engine and no coordinator, and only the git call that moves main gets it", async () => {
	const { mainMoveEnvironment } = await import("../src/config.ts");
	const held = { ...SPAWNER, LIMEN_MAIN_BY: "land" };
	const wrapper = wrapperEnvironment(PASSED, UNISOLATED, held).environment;
	const engine = engineEnvironment({ ...wrapper, LIMEN_MAIN_BY: "land" }, { LIMEN_JOB: "1" });
	const coordinator = coordinatorEnvironment(held, COORDINATOR_FACTS);
	assert.deepEqual(
		[wrapper.LIMEN_MAIN_BY, engine.LIMEN_MAIN_BY, coordinator.LIMEN_MAIN_BY, mainMoveEnvironment("hold").LIMEN_MAIN_BY],
		[undefined, undefined, undefined, "hold"],
	);
});

// R-156: a session's processes carry the marker that the hook on main reads, and a job's own spawn sets it again.
test("D-224: a job's wrapper and engine hold LIMEN_SESSION=job whatever their spawner holds, the coordinator's marker included", () => {
	const spawner = { ...SPAWNER, LIMEN_SESSION: "coordinator" };
	const wrapper = wrapperEnvironment(PASSED, UNISOLATED, spawner).environment;
	const engine = engineEnvironment(wrapper, { LIMEN_JOB: "1" });
	assert.deepEqual([wrapper.LIMEN_SESSION, engine.LIMEN_SESSION], ["job", "job"]);
});

// D-208: the coordinator's bridge loads no settings source (A-096), so the settings key of auto memory never reaches
// its Claude Code; only the environment does.
test("D-208: the coordinator's environment holds CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 whatever its shell holds", () => {
	const shells = [
		SPAWNER,
		{ ...SPAWNER, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" },
		{ ...SPAWNER, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "" },
	];
	assert.deepEqual(
		shells.map((shell) => coordinatorEnvironment(shell, COORDINATOR_FACTS).CLAUDE_CODE_DISABLE_AUTO_MEMORY),
		["1", "1", "1"],
	);
});

test("the coordinator's PATH, agent folder and bridge isolation are Limen's values, whatever the shell holds", () => {
	const shell = { ...SPAWNER, CLAUDE_BRIDGE_ISOLATED: "0", JITI_FS_CACHE: "1", DISABLE_UPDATES: "0" };
	const environment = coordinatorEnvironment(shell, COORDINATOR_FACTS);
	assert.deepEqual(
		Object.fromEntries(Object.keys(COORDINATOR_VALUES).map((name) => [name, environment[name]])),
		COORDINATOR_VALUES,
	);
});

// R-210 Change 1: the runner's state folder moves for a test, as the scan's does, and only in test mode (T-03).
test("LIMEN_RESEARCH_RUN is a test knob, read only in test mode, that names the runner's state folder", (t) => {
	assert.equal(ENVIRONMENT.LIMEN_RESEARCH_RUN.kind, "test");
	withEnvironment(t, { LIMEN_RESEARCH_RUN: "/elsewhere/run", LIMEN_TEST_MODE: "0" });
	assert.equal(testKnob("LIMEN_RESEARCH_RUN"), undefined);
	process.env.LIMEN_TEST_MODE = "1";
	assert.equal(testKnob("LIMEN_RESEARCH_RUN"), "/elsewhere/run");
});

// R-211 Change 1, B13, T-03: the research fetch clones a named repository by https alone; a test's local repository
// takes git's file protocol, which only this knob, in test mode, allows.
test("LIMEN_RESEARCH_FILE_REPOSITORIES is a test knob, read only in test mode, that names the folder of the fetch's local repositories", (t) => {
	assert.equal(ENVIRONMENT.LIMEN_RESEARCH_FILE_REPOSITORIES.kind, "test");
	withEnvironment(t, { LIMEN_RESEARCH_FILE_REPOSITORIES: "/elsewhere/repositories", LIMEN_TEST_MODE: "0" });
	assert.equal(testKnob("LIMEN_RESEARCH_FILE_REPOSITORIES"), undefined);
	process.env.LIMEN_TEST_MODE = "1";
	assert.equal(testKnob("LIMEN_RESEARCH_FILE_REPOSITORIES"), "/elsewhere/repositories");
});

/** A research run's facts (src/research/engine-run.ts). */
const RESEARCH_FACTS = {
	agentFolder: "/opt/limen-engine/research-agent",
	home: "/var/lib/limen-research-run/home",
	claude: "/var/lib/limen-research-run/claude",
	root: "/var/lib/limen-research-run/work/0a1b",
	temporary: "/var/lib/limen-research-run/work/0a1b/tmp",
	jobId: "2026-12-11-researcher-0a1b2c3d",
} as const;

// R-210 B10, A-004 T1: the bridge forwards the whole environment to Claude Code (E-4), so a research run holds the
// list's names and Limen's values alone: no proxy name, no token, no removed marker and no test knob, even in test
// mode.
test("A-004: a research run's environment holds the runner's locale and time zone, Limen's values and the hooks' three names, and nothing else", () => {
	const unit = {
		...SPAWNER,
		...PROXY,
		LIMEN_COORDINATOR: "1",
		LIMEN_TEST_MODE: "1",
		LIMEN_RESEARCH_RUN: "/elsewhere",
		CLAUDE_CONFIG_DIR: "/home/research/.claude",
		PI_CODING_AGENT_DIR: "/home/research/.pi/agent",
	};
	assert.deepEqual(researchEnvironment(unit, RESEARCH_FACTS), {
		LANG: "C.UTF-8",
		LC_TIME: "en_GB.UTF-8",
		TZ: "Europe/Warsaw",
		PATH: "/usr/local/bin:/usr/bin:/bin",
		HOME: RESEARCH_FACTS.home,
		TMPDIR: RESEARCH_FACTS.temporary,
		DISABLE_UPDATES: "1",
		CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
		CLAUDE_BRIDGE_ISOLATED: "1",
		PI_CODING_AGENT_DIR: RESEARCH_FACTS.agentFolder,
		CLAUDE_CONFIG_DIR: RESEARCH_FACTS.claude,
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: RESEARCH_FACTS.jobId,
		LIMEN_CONTEXT_ROOT: RESEARCH_FACTS.root,
	});
});

test("engineEnvironment drops every wrapper or git transport name and every Herdr name of its base, and keeps the rest", () => {
	const wrapperNames = namesOf("transport").filter((name) => ENVIRONMENT[name].reader !== "engine");
	const base = {
		...Object.fromEntries(wrapperNames.map((name) => [name, "1"])),
		LIMEN_JOB_ID: "job",
		LIMEN_CONTEXT_ROOT: "/project",
		LIMEN_GROUP_ID: "group",
		LIMEN_HOME: "/home",
		HERDR_PANE_ID: "pane",
		HERDR_ENV: "1",
		PATH: "/bin",
	};
	assert.ok(wrapperNames.includes("LIMEN_CONTINUE") && wrapperNames.includes("LIMEN_MAIN_BY"));
	assert.deepEqual(engineEnvironment(base, { LIMEN_JOB: "1" }), {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: "job",
		LIMEN_CONTEXT_ROOT: "/project",
		LIMEN_GROUP_ID: "group",
		LIMEN_HOME: "/home",
		PATH: "/bin",
	});
});

// R-159 Decision 3: `limen criteria` starts at a job's end as `limen group advance` does, so both take this one.
test("endedJobEnvironment drops every transport name and the job's Pi session and Herdr pane and tab", async (t) => {
	// Imported here, so that the file's other tests run on a configuration module that has no such function.
	const { endedJobEnvironment } = await import("../src/config.ts");
	withEnvironment(t, {
		...Object.fromEntries(namesOf("transport").map((name) => [name, "1"])),
		PI_SESSION_ID: "session",
		HERDR_PANE_ID: "pane",
		HERDR_TAB_ID: "tab",
		LIMEN_HOME: "/home",
	});
	const built = endedJobEnvironment();
	const names = [...namesOf("transport"), "PI_SESSION_ID", "HERDR_PANE_ID", "HERDR_TAB_ID"];
	assert.deepEqual(
		Object.keys(built).filter((name) => names.includes(name)),
		[],
	);
	assert.deepEqual([built.LIMEN_HOME, built.PATH], ["/home", process.env.PATH]);
});
