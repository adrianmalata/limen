// seat/coordinator.ts on fixtures: the start of a project's coordinator through the injected runner, which stands for
// systemd-run and Herdr: Pi's argv and environment, each refusal class, the proxy names the egress rule needs, the
// published copy it needs, Pi's end, the registration and its takeover, the tab.
import assert from "node:assert/strict";
import fs, { existsSync, type PathLike } from "node:fs";
import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { type CoordinatorInput, runCoordinator } from "../../seat/coordinator.ts";
import type { Ran, RunOptions } from "../../seat/program.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import { LimenError, type Outcome } from "../../src/outcome.ts";
import { engineInstallAt } from "../../src/platform/engine-install.ts";
import { platform } from "../../src/platform/platform.ts";
import { COPY_INSTALL, copyLayout } from "../../src/project/published-copy.ts";
import {
	COORDINATOR_START,
	lastRegistration,
	type Registration,
	registrationFile,
} from "../../src/runtime/coordinator-registration.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { engineInstallRoot, OTHER_BOOT, repository, republish } from "../test-project.ts";

const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));
/** The user id the tests run with; the fixtures count it as root's, so the files they make are root's. */
const UID = process.getuid?.() ?? 1000;
/** A pid above every Linux pid_max, so no process ever has it. */
const GONE_PID = 999_999_999;
/** The coordinator's route of the project's routes file in these tests. */
const ROUTE = { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" } as const;
/** The project's routes file, as src/project/routes.ts names it. */
const ROUTES_FILE = ".agents/limen/routes.json";
/** The PATH the coordinator gets: Ubuntu's system folders, which the sweep's service declares (R-128). */
const DECLARED_PATH = "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin";

type Fixture = {
	readonly dir: string;
	/** Root's install of the engine, in place of /opt/limen-engine. */
	readonly engine: string;
	/** The home folder whose .limen/ is the seat folder. */
	readonly home: string;
	/** The routes file of the project's published copy, which holds the coordinator's route. */
	readonly route: string;
	/** A project: a Git repository with .agents/limen at its top-level. */
	readonly project: string;
	/** The folder of the copies, in place of /var/lib/limen/published, which holds the project's published copy. */
	readonly copies: string;
	/** The egress rules file, in place of /etc/limen-egress/rules.nft, which only `installRule` writes. */
	readonly rules: string;
};

/**
 * A folder of the test, root's alone as far as the root-owned check goes (LIMEN_ROOT_UID, LIMEN_ROOT_TOP), holding an
 * install of the engine as root lays it out, with Pi's CLI file, the bridge and a coordinator agent folder that is
 * root's with its two files, a seat folder, a project whose routes file holds `route` as the coordinator's entry, and
 * the folder of the copies (LIMEN_COPY_ROOT) with the project's published copy. The Node that runs the tests lies
 * outside it, so the Node's walk stops at that Node's folder (LIMEN_NODE_TOP, R-142 Decision 1).
 */
async function fixture(t: TestContext, route: Readonly<Record<string, string>> = ROUTE): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-coordinator-tool-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const engine = await engineInstallRoot(dir, "engine");
	const home = join(dir, "home");
	const project = join(dir, "project");
	const copies = join(dir, "published");
	withEnvironment(t, {
		LIMEN_ROOT_UID: String(UID),
		LIMEN_ROOT_TOP: dir,
		LIMEN_NODE_TOP: dirname(process.execPath),
		LIMEN_ENGINE_DIR: engine,
		LIMEN_HOME: home,
		LIMEN_COPY_ROOT: copies,
	});
	const folder = engineInstallAt(engine).coordinatorAgentFolder;
	await mkdir(folder);
	await chmod(folder, 0o755);
	for (const [name, text] of [
		["claude-bridge.json", '{ "provider": { "settingSources": [] } }\n'],
		["auth.json", "{}\n"],
	] as const) {
		await writeFile(join(folder, name), text);
		await chmod(join(folder, name), 0o644);
	}
	await repository(project);
	await mkdir(join(project, ".agents", "limen"), { recursive: true });
	await writeFile(join(project, ROUTES_FILE), `${JSON.stringify({ coordinator: route })}\n`);
	const link = await republish(project, copies);
	return {
		dir,
		engine,
		home,
		route: join(link, ROUTES_FILE),
		project,
		copies,
		rules: join(dir, "limen-egress", "rules.nft"),
	};
}

/** Writes the fixture's egress rules file, as root's `seat/egress.ts install` writes it with the rule. */
async function installRule(f: Fixture): Promise<void> {
	await mkdir(dirname(f.rules), { recursive: true });
	await writeFile(f.rules, "table inet limen_egress {}\n");
}

/** A call of the runner: the program's words and the options the tool gave. */
type Call = { readonly argv: readonly string[]; readonly options: RunOptions | undefined };

/** A runner that keeps each call and answers `ran`, whatever program it is given. */
function recording(ran: Ran = { status: 0, stdout: "", stderr: "" }) {
	const calls: Call[] = [];
	return {
		calls,
		run: (argv: readonly [string, ...string[]], options?: RunOptions): Ran => {
			calls.push({ argv: [...argv], options });
			return ran;
		},
	};
}

/** The environment of the shell that runs the tool in these tests, outside a Herdr pane. Every value is a dummy. */
const SHELL_ENVIRONMENT: Readonly<Record<string, string>> = {
	HOME: "/home/agents",
	USER: "agents",
	LOGNAME: "agents",
	SHELL: "/bin/bash",
	PATH: "/home/agents/.local/bin:/usr/local/bin:/usr/bin:/bin",
	LANG: "C.UTF-8",
	LC_TIME: "en_GB.UTF-8",
	TERM: "xterm-256color",
	COLORTERM: "truecolor",
	TZ: "Europe/Warsaw",
	XDG_RUNTIME_DIR: "/run/user/1001",
	DBUS_SESSION_BUS_ADDRESS: "unix:path=/run/user/1001/bus",
	HTTPS_PROXY: "http://127.0.0.1:3128",
	NO_PROXY: "localhost,127.0.0.1",
	TMPDIR: "/tmp",
	SSH_AUTH_SOCK: "/run/user/1001/ssh-agent.sock",
	DEMO_API_TOKEN: "dummy-not-a-secret",
	PI_CODING_AGENT_DIR: "/home/agents/.pi/agent",
	NODE_OPTIONS: "--import=/home/agents/hook.mjs",
	GIT_CONFIG_GLOBAL: "/home/agents/.gitconfig",
	LIMEN_TEST_MODE: "1",
	LIMEN_HOME: "/home/agents/elsewhere",
	LIMEN_ENGINE_DIR: "/home/agents/engine",
	LIMEN_CGROUP: "/user.slice/elsewhere.scope",
	LIMEN_PACKAGE: "/home/agents/limen",
	LIMEN_WORKER_MODEL: "p/m",
	LIMEN_COORDINATOR: "0",
};
/** The Herdr pane's names of the shell in a pane. */
const PANE = { HERDR_ENV: "1", HERDR_PANE_ID: "pane-7", HERDR_TAB_ID: "tab-3" } as const;
/** The seven proxy names that the agents' profile exports (docs/seat/README.md → Egress). Every value is a dummy. */
const PROFILE_PROXY: Readonly<Record<string, string>> = {
	HTTPS_PROXY: "http://127.0.0.1:3128",
	https_proxy: "http://127.0.0.1:3128",
	HTTP_PROXY: "http://127.0.0.1:3128",
	http_proxy: "http://127.0.0.1:3128",
	NO_PROXY: "127.0.0.1,localhost,::1",
	no_proxy: "127.0.0.1,localhost,::1",
	NODE_USE_ENV_PROXY: "1",
};

/** The environment `environment` without the names `names`. */
function without(environment: Readonly<Record<string, string>>, names: readonly string[]): Record<string, string> {
	return Object.fromEntries(Object.entries(environment).filter(([name]) => !names.includes(name)));
}

/**
 * The tool's input for the fixture `f`: `start` of the project by the account that owns it, outside a Herdr pane, every
 * requirement met, with no egress rule installed.
 */
function input(
	f: Fixture,
	run: CoordinatorInput["run"],
	args: readonly string[] = ["start", f.project],
): CoordinatorInput {
	return {
		args,
		environment: SHELL_ENVIRONMENT,
		egressRulesFile: f.rules,
		requirements: () => {},
		run,
		uid: UID,
	};
}

/**
 * The final line of the tool's run `run` (T-02), read as every caller of Limen reads it, which checks its class against
 * the exit code; a failure without one fails the test.
 */
const ended = (run: SeatOutcome): Outcome => readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr });

/** The last line of the failure's message of the run `run`, which ends with the step that sets it right. */
const lastLine = (run: SeatOutcome): string | undefined =>
	outputText({ status: run.code, stdout: run.stdout, stderr: run.stderr }).trimEnd().split("\n").at(-1);

/** The run of systemd-run among `calls`. */
function scopeRun(calls: readonly Call[]): Call {
	const call = calls.find(({ argv }) => argv[0] === "systemd-run");
	assert.ok(call, JSON.stringify(calls));
	return call;
}

/** The registration the fixture's project holds, read by the registration module's reader (T-27 (2)). */
async function registration(f: Fixture): Promise<Registration> {
	const last = await lastRegistration(f.project);
	return last?.registration ?? assert.fail(`${registrationFile(f.project)} holds no registration`);
}

/** This process's start time in clock ticks, as the system reports it. */
async function ownBorn(): Promise<string> {
	const own = await platform.processInfo(process.pid);
	assert.equal(own.kind, "present");
	return own.kind === "present" ? own.process.born : "";
}

/** The boot id field of a registration written on this boot, when the system gives one. */
function thisBoot(): { readonly bootId?: string } {
	const bootId = platform.bootId();
	return bootId === undefined ? {} : { bootId };
}

/** Writes `record` as the fixture project's registration. */
async function register(f: Fixture, record: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(join(f.project, ".limen"), { recursive: true });
	await writeFile(registrationFile(f.project), `${JSON.stringify(record)}\n`);
}

// A-029, A-094: Pi runs from root's install as a job's engine does, in a user scope of the project's coordinator, with
// no project trust, no package install, the coordinator session's tools, every coordinator hook and the bridge.
test("the start runs Pi from root's install through systemd-run in the project's coordinator scope, with the coordinator's words, in the project root, on the terminal", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.equal(run.code, 0, run.stderr);
	const id = coordinatorId(f.project);
	const install = engineInstallAt(f.engine);
	const call = scopeRun(runner.calls);
	assert.deepEqual(
		[call.argv, call.options?.cwd, call.options?.terminal],
		[
			[
				"systemd-run",
				"--user",
				"--scope",
				"--quiet",
				"--collect",
				`--unit=limen-coordinator-${id}.scope`,
				"--",
				process.execPath,
				install.piCli,
				"--offline",
				"--no-extensions",
				"--no-approve",
				"--tools",
				"read,bash,edit,write,handoff",
				"--no-skills",
				"--extension",
				join(PACKAGE, "hook", "entry", "wake-entry.ts"),
				"--extension",
				join(PACKAGE, "hook", "entry", "communication-entry.ts"),
				"--extension",
				join(PACKAGE, "hook", "entry", "statusline-entry.ts"),
				"--extension",
				join(PACKAGE, "hook", "entry", "handoff-entry.ts"),
				"--extension",
				install.bridge,
				"--session-dir",
				join(f.home, ".limen", "coordinator-sessions", id),
				"--provider",
				ROUTE.provider,
				"--model",
				ROUTE.model,
				"--thinking",
				ROUTE.thinking,
			],
			f.project,
			true,
		],
	);
});

// D-179 (4), T-03: the coordinator's environment is an allow-list, and no setting or test knob reaches it; since R-131
// no LIMEN_ name of the shell reaches it, the old marker LIMEN_COORDINATOR=0 included, and since R-156 Limen's one
// LIMEN_ name there is the session marker of the hook on main (D-224 (1)).
test("the coordinator's environment holds the allow-list's names of the shell and Limen's values, the session marker its one LIMEN_ name, and no test knob", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	assert.equal((await runCoordinator(input(f, runner.run))).code, 0);
	assert.deepEqual(scopeRun(runner.calls).options?.env, {
		HOME: "/home/agents",
		USER: "agents",
		LOGNAME: "agents",
		SHELL: "/bin/bash",
		LANG: "C.UTF-8",
		LC_TIME: "en_GB.UTF-8",
		TERM: "xterm-256color",
		COLORTERM: "truecolor",
		TZ: "Europe/Warsaw",
		XDG_RUNTIME_DIR: "/run/user/1001",
		DBUS_SESSION_BUS_ADDRESS: "unix:path=/run/user/1001/bus",
		HTTPS_PROXY: "http://127.0.0.1:3128",
		NO_PROXY: "localhost,127.0.0.1",
		DISABLE_UPDATES: "1",
		CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
		PATH: DECLARED_PATH,
		PI_CODING_AGENT_DIR: engineInstallAt(f.engine).coordinatorAgentFolder,
		CLAUDE_BRIDGE_ISOLATED: "1",
		JITI_FS_CACHE: "0",
		NODE_DISABLE_COMPILE_CACHE: "1",
		LIMEN_SESSION: "coordinator",
	});
});

// D-208: a memory note that a coordinator's model writes would load into its next session, outside the owner files; the
// start sets the switch over the shell's own value, since the coordinator's bridge loads no settings file (A-096).
test("D-208: the coordinator's Pi runs with CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 from a shell that holds 0", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const shell = { ...SHELL_ENVIRONMENT, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" };
	assert.equal((await runCoordinator({ ...input(f, runner.run), environment: shell })).code, 0);
	assert.equal(scopeRun(runner.calls).options?.env?.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1");
});

test("the tool ends with Pi's exit code", async (t) => {
	const f = await fixture(t);
	const run = await runCoordinator(input(f, recording({ status: 3, stdout: "", stderr: "" }).run));
	assert.equal(run.code, 3, run.stderr);
});

// T-02, R-275: the tool ends `limen start`, a registry command, so its success ends stdout with the final line too.
test("a Pi that exits 0 ends the tool with the final line of class ok alone on stdout", async (t) => {
	const f = await fixture(t);
	const run = await runCoordinator(input(f, recording().run));
	assert.deepEqual([run.code, run.stdout, run.stderr], [0, '{"class":"ok","code":null,"next":null}\n', ""]);
});

test("SCOPE_FAILED: a systemd-run that cannot start ends the tool with exit 4 naming why", async (t) => {
	const f = await fixture(t);
	const runner = recording({ status: null, stdout: "", stderr: "", error: "spawnSync systemd-run ENOENT" });
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual([run.code, ended(run)], [4, { class: "environment", code: "SCOPE_FAILED", next: null }], run.stderr);
	assert.match(run.stderr, /spawnSync systemd-run ENOENT/);
});

// T-02: the scope ran Pi, so a signal that ended Pi is no scope failure; its end is a class of T-02, never 126-255.
test("PI_SIGNALLED: Pi ended by a signal ends the tool with exit 4 naming the signal, with the start again in next", async (t) => {
	const f = await fixture(t);
	const run = await runCoordinator(
		input(f, recording({ status: null, signal: "SIGTERM", stdout: "", stderr: "" }).run),
	);
	assert.deepEqual(
		[run.code, ended(run), run.stderr.includes("SIGTERM")],
		[4, { class: "environment", code: "PI_SIGNALLED", next: `limen start ${f.project}` }, true],
		run.stderr,
	);
});

// N9, E-17: Pi's own handlers of TERM and HUP exit with 128 plus the signal's number, an exit T-02 forbids, so the
// tool gives the status a class, naming the signal and the status, with the start again as its step.
test("PI_SIGNALLED: a Pi that exits 143 or 129, 128 plus the number of SIGTERM or SIGHUP, ends the tool with exit 4 naming the signal and the status", async (t) => {
	const runs: { readonly status: number; readonly signal: string; readonly run: SeatOutcome; readonly f: Fixture }[] =
		[];
	for (const [status, signal] of [
		[143, "SIGTERM"],
		[129, "SIGHUP"],
	] as const) {
		// Each start registers this process, which lives on, so each status gets a project of its own.
		const f = await fixture(t);
		runs.push({
			status,
			signal,
			f,
			run: await runCoordinator(input(f, recording({ status, stdout: "", stderr: "" }).run)),
		});
	}
	assert.deepEqual(
		runs.map(({ run }) => run.code),
		[4, 4],
	);
	assert.deepEqual(
		runs.map(({ status, signal, run, f }) => [
			ended(run).code,
			run.stderr.includes(signal),
			run.stderr.includes(String(status)),
			ended(run).next === `limen start ${f.project}`,
		]),
		[
			["PI_SIGNALLED", true, true, true],
			["PI_SIGNALLED", true, true, true],
		],
	);
});

// N9, Decision 4: 126 and 127 are the shell's "cannot run" and "not found", and 128 is no signal's, so the scope did
// not run Pi to its end.
test("SCOPE_FAILED: a scope that exits 126 ends the tool with exit 4 naming the status, with the start again in next", async (t) => {
	const f = await fixture(t);
	const run = await runCoordinator(input(f, recording({ status: 126, stdout: "", stderr: "" }).run));
	assert.equal(run.code, 4, run.stderr);
	assert.deepEqual(
		[ended(run), run.stderr.includes("126")],
		[{ class: "environment", code: "SCOPE_FAILED", next: `limen start ${f.project}` }, true],
		run.stderr,
	);
});

// T-02: the name only shows the owner which tab it is, so a rename that fails is said and the coordinator starts still.
test("in a Herdr pane a tab rename that fails is said on stderr with Herdr's reason, and Pi starts still", async (t) => {
	const f = await fixture(t);
	const programs: string[] = [];
	const run = await runCoordinator({
		...input(f, (argv) => {
			programs.push(argv[0]);
			const failing = argv[0] === "herdr";
			return { status: failing ? 1 : 0, stdout: "", stderr: failing ? "no tab tab-3\n" : "" };
		}),
		environment: { ...SHELL_ENVIRONMENT, ...PANE },
	});
	assert.deepEqual(
		[run.code, run.stderr, programs],
		[0, "the tab tab-3 keeps its name: herdr tab rename failed: no tab tab-3\n", ["herdr", "systemd-run"]],
	);
});

// T-02: an exception that no step expects is an internal error, exit code 5, with the error on stderr and the final line
// of class internal.
test("an unexpected exception ends the tool with exit 5, the error on stderr and the final line of class internal, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const run = await runCoordinator({
		...input(f, runner.run),
		requirements: () => {
			throw new TypeError("an unexpected fault");
		},
	});
	assert.deepEqual(
		[
			run.code,
			run.stderr.startsWith("internal error: TypeError: an unexpected fault"),
			ended(run),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[5, true, { class: "internal", code: "INTERNAL", next: null }, [], false],
		run.stderr,
	);
});

// T-12 (2): the requirements are checked at coordinator start too.
test("MISSING_TOOL: a requirement that fails refuses with exit 4 naming the tool, before any folder is read, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const missing = new LimenError({
		class: "environment",
		code: "MISSING_TOOL",
		message: "tar is not on PATH",
		next: null,
	});
	const run = await runCoordinator({
		...input(f, runner.run),
		requirements: () => {
			throw missing;
		},
	});
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(
				`tar is not on PATH; install or fix what it names, then run ${COORDINATOR_START} ${f.project}\n`,
			),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[4, { class: "environment", code: "MISSING_TOOL", next: null }, true, [], false],
		run.stderr,
	);
});

// A-106: the egress rule leaves the agents' account only the proxy, and only a login shell reads the profile that
// exports the proxy names, so a coordinator started from a plain shell, as Herdr restores a tab after a reboot, would
// start and then fail every turn; the start refuses it instead and names the login shell.
test("PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks proxy names exits 4 naming each and the file, with exec bash -l and the start as its step, and writes and runs nothing", async (t) => {
	const f = await fixture(t);
	await installRule(f);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	const [message, end] = outputText({ status: run.code, stdout: run.stdout, stderr: run.stderr }).split("\n");
	assert.deepEqual(
		[
			run.code,
			ended(run),
			message?.startsWith(
				`the egress rule is installed (${f.rules} exists), and this shell lacks 5 proxy names: https_proxy, HTTP_PROXY, http_proxy, no_proxy, NODE_USE_ENV_PROXY; `,
			),
			message?.endsWith(`; exec bash -l, then ${COORDINATOR_START} ${f.project}`),
			end,
			runner.calls,
			existsSync(join(f.project, ".limen")),
			existsSync(join(f.home, ".limen")),
		],
		[4, { class: "environment", code: "PROXY_NAMES_MISSING", next: null }, true, true, "", [], false, false],
		run.stderr,
	);
});

// R-175 Decision: each of the seven names serves one of the account's network users, so each one is required.
test("PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks any one of the seven proxy names exits 4 naming that one, and runs nothing", async (t) => {
	const f = await fixture(t);
	await installRule(f);
	const runner = recording();
	const names = Object.keys(PROFILE_PROXY);
	const runs: (readonly [string, number, boolean])[] = [];
	for (const name of names) {
		const environment = without({ ...SHELL_ENVIRONMENT, ...PROFILE_PROXY }, [name]);
		const run = await runCoordinator({ ...input(f, runner.run), environment });
		runs.push([name, run.code, run.stderr.includes(`, and this shell lacks 1 proxy name: ${name}; `)]);
	}
	assert.deepEqual([runs, runner.calls], [names.map((name) => [name, 4, true]), []]);
});

test("PROXY_NAMES_MISSING: the start checks the proxy names before it reads the project folder", async (t) => {
	const f = await fixture(t);
	await installRule(f);
	const run = await runCoordinator(input(f, recording().run, ["start", join(f.dir, "gone")]));
	assert.deepEqual([run.code, ended(run).code], [4, "PROXY_NAMES_MISSING"], run.stderr);
});

test("while the egress rules file exists, a shell with all seven proxy names starts the coordinator", async (t) => {
	const f = await fixture(t);
	await installRule(f);
	const runner = recording();
	const environment = { ...SHELL_ENVIRONMENT, ...PROFILE_PROXY };
	const run = await runCoordinator({ ...input(f, runner.run), environment });
	assert.deepEqual([run.code, runner.calls.map(({ argv }) => argv[0])], [0, ["systemd-run"]], run.stderr);
});

// Without the rule the account's network is open, so the proxy names are not needed.
test("with no egress rules file, a shell with no proxy name starts the coordinator", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const environment = without(SHELL_ENVIRONMENT, Object.keys(PROFILE_PROXY));
	const run = await runCoordinator({ ...input(f, runner.run), environment });
	assert.deepEqual([run.code, runner.calls.map(({ argv }) => argv[0])], [0, ["systemd-run"]], run.stderr);
});

test("any other words than start and one folder exit 2 with the usage, and run nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const runs = [
		await runCoordinator(input(f, runner.run, [])),
		await runCoordinator(input(f, runner.run, ["start"])),
		await runCoordinator(input(f, runner.run, ["start", f.project, "--now"])),
		await runCoordinator(input(f, runner.run, ["begin", f.project])),
	];
	assert.deepEqual(
		runs.map((run) => [run.code, ended(run).code, run.stderr.startsWith("usage: limen start <project folder> (")]),
		runs.map(() => [2, "BAD_ARGUMENT", true]),
	);
	assert.deepEqual(runner.calls, []);
});

// D-179 (1): the folder the owner names is the project, or the start refuses; it never moves to another root.
test("BAD_PROJECT_ROOT: a folder that does not exist exits 2 naming it, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const gone = join(f.dir, "gone");
	const run = await runCoordinator(input(f, runner.run, ["start", gone]));
	assert.deepEqual(
		[run.code, ended(run).code, run.stderr.includes(gone), runner.calls],
		[2, "BAD_PROJECT_ROOT", true, []],
		run.stderr,
	);
});

test("BAD_PROJECT_ROOT: a Git top-level without .agents/limen exits 2 naming it, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	await rm(join(f.project, ".agents"), { recursive: true });
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[run.code, ended(run).code, run.stderr.includes(`${f.project} holds no .agents/limen`), runner.calls],
		[2, "BAD_PROJECT_ROOT", true, []],
		run.stderr,
	);
});

// D-179 (1), R-044 OP 7: a session's switches and its hooks would read two roots for a session started below the top.
test("BAD_PROJECT_ROOT: a folder with .agents/limen below its Git top-level exits 2 naming the top-level it found, with its start in next, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const below = join(f.project, "app");
	await mkdir(join(below, ".agents", "limen"), { recursive: true });
	const run = await runCoordinator(input(f, runner.run, ["start", below]));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.includes(`${below} is not its own project root: its Git top-level is ${f.project}`),
			runner.calls,
		],
		[2, { class: "usage", code: "BAD_PROJECT_ROOT", next: `limen start ${f.project}` }, true, []],
		run.stderr,
	);
});

// The coordinator is the project account's: a run by another account would register that account's process and run Pi
// with that account's home, root's included.
test("COORDINATOR_ACCOUNT: a run by an account that does not own the project root, root's included, exits 4 naming both uids, and writes and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const other = UID === 0 ? 1 : 0;
	const run = await runCoordinator({ ...input(f, runner.run), uid: other });
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.includes(`${f.project} belongs to uid ${UID}`),
			run.stderr.includes(`runs as uid ${other}`),
			runner.calls,
			existsSync(join(f.project, ".limen")),
			existsSync(join(f.home, ".limen")),
		],
		[4, { class: "environment", code: "COORDINATOR_ACCOUNT", next: null }, true, true, [], false, false],
		run.stderr,
	);
});

// Git refuses a repository that another account owns, whose settings can name commands git runs, so the account check
// reads the folder's real path before any git call on it (GIT_TRACE logs each git that starts).
test("COORDINATOR_ACCOUNT: a run by an account that does not own the folder is refused before any git call on it", async (t) => {
	const f = await fixture(t);
	const trace = join(f.dir, "git-trace");
	withEnvironment(t, { GIT_TRACE: trace });
	const run = await runCoordinator({ ...input(f, recording().run), uid: UID === 0 ? 1 : 0 });
	assert.deepEqual([run.code, ended(run).code, existsSync(trace)], [4, "COORDINATOR_ACCOUNT", false], run.stderr);
});

/**
 * Makes the call `name` of node:fs fail with EACCES for the path `denied` from its call number `from` for that path on,
 * the first being 0, and passes every other call to the real one, until the test `t` ends. A folder whose modes let
 * one read pass lets the next read of it pass too, so the failure is made where the tool calls it; the tool imports
 * the call by name, so it sees the mock only after the named exports are synced.
 */
function deniedSync(t: TestContext, name: "realpathSync" | "statSync", denied: string, from = 0): void {
	const real = fs[name];
	const failure = Object.assign(new Error(`EACCES: permission denied, ${name.slice(0, -4)} '${denied}'`), {
		code: "EACCES",
	});
	let calls = 0;
	const mocked = t.mock.method(fs, name, (path: PathLike) => {
		if (path === denied && calls++ >= from) {
			throw failure;
		}
		return real(path);
	});
	syncBuiltinESMExports();
	t.after(() => {
		mocked.mock.restore();
		syncBuiltinESMExports();
	});
}

// R-226, T-01: a read of the folder the owner named that fails for another reason than a missing path is the
// environment's failure, named by its path, never an internal error.
test("PATH_UNREADABLE: a project folder whose real path fails with EACCES exits 4 naming the folder, with the start again as its step, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	deniedSync(t, "realpathSync", f.project);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(`cannot read ${f.project}: EACCES: permission denied, realpath '${f.project}'; `),
			lastLine(run)?.endsWith(
				`; make ${f.project} readable for this account, then run ${COORDINATOR_START} ${f.project}`,
			),
			runner.calls,
		],
		[4, { class: "environment", code: "PATH_UNREADABLE", next: null }, true, true, []],
		run.stderr,
	);
});

// R-249 Change 2: the folder check reads the kind of the real path after the real path passed, which only a race
// fails, and that failure is the environment's too, named by its path, never an internal error.
test("PATH_UNREADABLE: a project folder whose kind the folder check cannot read after its real path passed exits 4 naming the folder, with the start again as its step, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	deniedSync(t, "statSync", f.project);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(`cannot read ${f.project}: EACCES: permission denied, stat '${f.project}'; `),
			lastLine(run)?.endsWith(
				`; make ${f.project} readable for this account, then run ${COORDINATOR_START} ${f.project}`,
			),
			runner.calls,
		],
		[4, { class: "environment", code: "PATH_UNREADABLE", next: null }, true, true, []],
		run.stderr,
	);
});

// R-226: the account check reads the folder again, after the folder check's read of it passed.
test("PATH_UNREADABLE: a project folder whose owner the account check cannot read exits 4 naming the folder, with the start again as its step, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	deniedSync(t, "statSync", f.project, 1);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(`cannot read ${f.project}: EACCES: permission denied, stat '${f.project}'; `),
			lastLine(run)?.endsWith(
				`; make ${f.project} readable for this account, then run ${COORDINATOR_START} ${f.project}`,
			),
			runner.calls,
		],
		[4, { class: "environment", code: "PATH_UNREADABLE", next: null }, true, true, []],
		run.stderr,
	);
});

test("a folder named through a link starts the project at the folder's real path", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const link = join(f.dir, "link");
	await symlink(f.project, link);
	assert.equal((await runCoordinator(input(f, runner.run, ["start", link]))).code, 0);
	assert.equal(scopeRun(runner.calls).options?.cwd, f.project);
});

// D-181 (3), R-133 Decision 7: the coordinator's hooks read its prompts' project files from the published copy, so a
// start with none refuses after git's check and before it registers anything, naming the copy and the step that makes it.
test("NO_PUBLISHED_COPY: a start with no published copy exits 4 naming its link and step 5.1's install, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	await rm(f.copies, { recursive: true, force: true });
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code,
			run.stderr.includes(`${copyLayout(f.project, f.copies).link} is missing`),
			lastLine(run)?.endsWith(
				`; as root: ${COPY_INSTALL} (step 5.1 of the deployment), then run ${COORDINATOR_START} ${f.project}`,
			),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[4, "NO_PUBLISHED_COPY", true, true, [], false],
		run.stderr,
	);
});

// A-094, A-025: the coordinator's agent folder is root's, so no job can write what Pi and the bridge read there.
test("COORDINATOR_AGENT_FOLDER: a coordinator agent folder that its group can write exits 4 naming it and the seat step, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const folder = engineInstallAt(f.engine).coordinatorAgentFolder;
	await chmod(folder, 0o775);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "COORDINATOR_AGENT_FOLDER",
			run.stderr.includes(`${folder} is writable by its group or by others (mode 775)`),
			run.stderr.includes("node /opt/limen/seat/engine-setup.ts install"),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[4, true, true, true, [], false],
		run.stderr,
	);
});

test("COORDINATOR_AGENT_FOLDER: a bridge settings file of the coordinator agent folder that others can write exits 4 naming it", async (t) => {
	const f = await fixture(t);
	const settings = join(engineInstallAt(f.engine).coordinatorAgentFolder, "claude-bridge.json");
	await chmod(settings, 0o666);
	const run = await runCoordinator(input(f, recording().run));
	assert.deepEqual(
		[run.code, run.stderr.includes(`${settings} is writable by its group or by others (mode 666)`)],
		[4, true],
		run.stderr,
	);
});

/**
 * The store of logins `which` of the fixture `f`, in the folder of stores beside the engine as root's install lays it
 * out, holding `{}`, which its group and others can write, so the root-owned check finds it not root's alone, as it
 * finds the agents' account's store on the seat.
 */
async function storeOf(f: Fixture, which: "agentStore" | "coordinatorAgentStore"): Promise<string> {
	const install = engineInstallAt(f.engine);
	await mkdir(install.stores, { recursive: true });
	await chmod(install.stores, 0o700);
	await writeFile(install[which], "{}\n");
	await chmod(install[which], 0o666);
	return install[which];
}

/** Replaces the entry `name` of the fixture's coordinator agent folder with a link to `target`. */
async function linkIn(f: Fixture, name: string, target: string): Promise<void> {
	const link = join(engineInstallAt(f.engine).coordinatorAgentFolder, name);
	await rm(link, { force: true });
	await symlink(target, link);
}

// D-202: Pi locks its store of logins beside it at every read, so the store is the agents' account's file outside
// root's tree, and the start accepts the one link to it that root's install makes.
test("D-202: a coordinator agent folder whose auth.json links to the coordinator's store of logins, which the agents' account may write, starts the coordinator", async (t) => {
	const f = await fixture(t);
	await linkIn(f, "auth.json", await storeOf(f, "coordinatorAgentStore"));
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual([run.code, runner.calls.length], [0, 1], run.stderr);
});

test("COORDINATOR_AGENT_FOLDER: a link of another name than auth.json to the coordinator's store of logins exits 4 naming the store", async (t) => {
	const f = await fixture(t);
	const store = await storeOf(f, "coordinatorAgentStore");
	await linkIn(f, "auth.json", store);
	await linkIn(f, "logins.json", store);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "COORDINATOR_AGENT_FOLDER",
			run.stderr.includes(`${store} is writable by its group or by others (mode 666)`),
			runner.calls,
		],
		[4, true, true, []],
		run.stderr,
	);
});

test("COORDINATOR_AGENT_FOLDER: an auth.json that links to another store of logins than the coordinator's exits 4 naming that store", async (t) => {
	const f = await fixture(t);
	await storeOf(f, "coordinatorAgentStore");
	const jobs = await storeOf(f, "agentStore");
	await linkIn(f, "auth.json", jobs);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "COORDINATOR_AGENT_FOLDER",
			run.stderr.includes(`${jobs} is writable by its group or by others (mode 666)`),
			runner.calls,
		],
		[4, true, true, []],
		run.stderr,
	);
});

test("COORDINATOR_AGENT_FOLDER: a missing coordinator agent folder exits 4 naming it and the seat step", async (t) => {
	const f = await fixture(t);
	const folder = engineInstallAt(f.engine).coordinatorAgentFolder;
	await rm(folder, { recursive: true });
	const run = await runCoordinator(input(f, recording().run));
	assert.deepEqual(
		[
			run.code,
			run.stderr.includes(`${folder} is missing`),
			run.stderr.includes("node /opt/limen/seat/engine-setup.ts install"),
		],
		[4, true, true],
		run.stderr,
	);
});

// A-025, D-201: the coordinator's Pi runs on the Node that runs the tool, so a start typed with the agents' own `node`
// would run the coordinator on a Node any job can replace; the start refuses it, as spawn does, and names `limen start`,
// which runs the tool with root's Node, never the engine's install, which would not help.
test("ENGINE_UNSAFE: a Node that the uid accepted as root's does not own exits 4 naming it and /usr/bin/node, with limen start in next, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	// A uid that owns neither the Node nor any part of the fixture; the fixture's restore removes it after the test.
	process.env.LIMEN_ROOT_UID = String(UID + 1);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(`the Node that runs Limen, ${process.execPath}, is not root's alone: `),
			run.stderr.includes("Start Limen with root's Node, /usr/bin/node"),
			run.stderr.includes("engine-setup.ts install"),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[
			4,
			{ class: "environment", code: "ENGINE_UNSAFE", next: `limen start ${f.project}` },
			true,
			true,
			false,
			[],
			false,
		],
		run.stderr,
	);
});

// A-025, A-094: the coordinator runs Pi and the bridge of root's install, so each start checks them as spawn does before
// a job (src/runtime/engine.ts), not only the seat tool when root installs them.
test("ENGINE_UNSAFE: a folder of Pi's CLI file that its group can write exits 4 naming it and the seat step, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const dist = join(engineInstallAt(f.engine).pi, "dist");
	await chmod(dist, 0o775);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "ENGINE_UNSAFE",
			run.stderr.includes(`${dist} is writable by its group or by others (mode 775)`),
			run.stderr.includes("node /opt/limen/seat/engine-setup.ts install"),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[4, true, true, true, [], false],
		run.stderr,
	);
});

test("ENGINE_UNSAFE: a bridge folder of root's install that its group can write exits 4 naming it, since every coordinator loads the bridge", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const bridge = engineInstallAt(f.engine).bridge;
	await chmod(bridge, 0o775);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "ENGINE_UNSAFE",
			run.stderr.includes(`${bridge} is writable by its group or by others (mode 775)`),
			runner.calls,
		],
		[4, true, true, []],
		run.stderr,
	);
});

// Spawn checks the bridge's folder only on a bridged route (src/runtime/engine.ts), but the coordinator loads the bridge
// whatever its route names (src/runtime/coordinator-session.ts), so its check does not depend on the route.
test("ENGINE_UNSAFE: a bridge folder of root's install that its group can write exits 4 on a route that is not bridged too", async (t) => {
	const f = await fixture(t, { ...ROUTE, provider: "anthropic" });
	const runner = recording();
	const bridge = engineInstallAt(f.engine).bridge;
	await chmod(bridge, 0o775);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "ENGINE_UNSAFE",
			run.stderr.includes(`${bridge} is writable by its group or by others (mode 775)`),
			runner.calls,
		],
		[4, true, true, []],
		run.stderr,
	);
});

// A-030, T-03, Change 5: the coordinator's route is the coordinator entry of the project's published routes file, an
// owner file, never a flag, a variable or a seat file; with no route there, the start refuses and starts nothing.
test("COORDINATOR_ROUTE: a published copy with no routes file exits 4 naming the copy's file and the fields, and runs and registers nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	await rm(join(f.project, ROUTES_FILE));
	await republish(f.project, f.copies);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[run.code, run.stderr, runner.calls, existsSync(registrationFile(f.project))],
		[
			4,
			[
				`${f.route} does not exist; every coordinator start refuses until the owner sets coordinator's provider, model and thinking in that file through the owner channel's land-owner; the owner sets the coordinator entry of ${f.route} through the owner channel's land-owner, then run ${COORDINATOR_START} ${f.project}`,
				'{"class":"environment","code":"COORDINATOR_ROUTE","next":null}',
				"",
			].join("\n"),
			[],
			false,
		],
	);
});

// N12, Decision 3: the coordinator's account reads the routes file of the copy that root's owner channel writes, so a
// file it cannot read is set right by root writing the copy again, not by the owner's change of the entry; the start
// tells the case by the read's system error, never by the message's words.
test("COORDINATOR_ROUTE: a routes file of the copy that the account cannot read exits 4 naming it, with root's new write of the copy and the start as its step, and runs nothing", {
	skip: UID === 0 && "root reads a file of mode 0000",
}, async (t) => {
	const f = await fixture(t);
	const runner = recording();
	await chmod(f.route, 0o000);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run),
			run.stderr.startsWith(`${f.route} cannot be read: EACCES`),
			lastLine(run)?.endsWith(
				`; as root, write the project's published copy again so this account can read ${f.route} (${COPY_INSTALL}, step 5.1 of the deployment), then run ${COORDINATOR_START} ${f.project}`,
			),
			runner.calls,
			existsSync(registrationFile(f.project)),
		],
		[4, { class: "environment", code: "COORDINATOR_ROUTE", next: null }, true, true, [], false],
		run.stderr,
	);
});

test("COORDINATOR_ROUTE: a coordinator entry without thinking exits 4 naming the copy's file and the field, and runs nothing", async (t) => {
	const f = await fixture(t, { provider: ROUTE.provider, model: ROUTE.model });
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code,
			run.stderr.startsWith(`${f.route}: coordinator.thinking: expected one word`),
			runner.calls,
		],
		[4, "COORDINATOR_ROUTE", true, []],
		run.stderr,
	);
});

// The checkout is the agents' account's to write, so a route read there would be one a job chose.
test("the start takes the coordinator's route from the published copy while the checkout's routes file names another model", async (t) => {
	const f = await fixture(t);
	await writeFile(join(f.project, ROUTES_FILE), `${JSON.stringify({ coordinator: { ...ROUTE, model: "other" } })}\n`);
	const runner = recording();
	const run = await runCoordinator(input(f, runner.run));
	const argv = scopeRun(runner.calls).argv;
	assert.deepEqual([run.code, argv[argv.indexOf("--model") + 1]], [0, ROUTE.model], run.stderr);
});

// A-033: a project has one coordinator; a second start names the live one's pid and start time.
test("COORDINATOR_LIVE: a start while the registered coordinator's process lives refuses with exit 1 naming its pid and start time, and leaves the registration and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const live = {
		root: f.project,
		pid: process.pid,
		born: await ownBorn(),
		...thisBoot(),
		startedAt: "2026-12-02T01:00:00.000Z",
	};
	await register(f, live);
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[
			run.code,
			ended(run).code === "COORDINATOR_LIVE",
			run.stderr.includes(`pid ${process.pid}`),
			run.stderr.includes("2026-12-02T01:00:00.000Z"),
			runner.calls,
			await registration(f),
		],
		[1, true, true, true, [], live],
		run.stderr,
	);
});

// A-033, A-017: a reboot ends every coordinator, so a registration of another boot is gone.
test("a registration written on another boot is taken over, though its pid and start time match a live process", async (t) => {
	const f = await fixture(t);
	await register(f, {
		root: f.project,
		pid: process.pid,
		born: await ownBorn(),
		bootId: OTHER_BOOT,
		startedAt: "2026-12-01T01:00:00.000Z",
	});
	const run = await runCoordinator(input(f, recording().run));
	assert.deepEqual([run.code, (await registration(f)).bootId === OTHER_BOOT], [0, false], run.stderr);
});

test("a registration whose pid no process has is taken over", async (t) => {
	const f = await fixture(t);
	await register(f, {
		root: f.project,
		pid: GONE_PID,
		born: "1",
		...thisBoot(),
		startedAt: "2026-12-01T01:00:00.000Z",
	});
	const run = await runCoordinator(input(f, recording().run));
	assert.deepEqual([run.code, (await registration(f)).pid], [0, process.pid], run.stderr);
});

test("BAD_DATA: a registration that is no registration exits 4 naming its file, and runs nothing", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	await register(f, { root: f.project, pid: "many" });
	const run = await runCoordinator(input(f, runner.run));
	assert.deepEqual(
		[run.code, ended(run).code, run.stderr.startsWith(`${registrationFile(f.project)}: pid: expected`), runner.calls],
		[4, "BAD_DATA", true, []],
		run.stderr,
	);
});

// A-033: the registration names the project, the tool's own process, the parent of the scope, and when it started.
test("the registration holds the project root, the tool's own pid with its start time in clock ticks and its boot, when it started, and the Herdr pane", async (t) => {
	const f = await fixture(t);
	const before = Date.now();
	const run = await runCoordinator({ ...input(f, recording().run), environment: { ...SHELL_ENVIRONMENT, ...PANE } });
	assert.equal(run.code, 0, run.stderr);
	const { startedAt, ...rest } = await registration(f);
	assert.deepEqual(rest, {
		root: f.project,
		pid: process.pid,
		born: await ownBorn(),
		...thisBoot(),
		pane: PANE.HERDR_PANE_ID,
	});
	assert.ok(typeof startedAt === "string" && Date.parse(startedAt) >= before - 1_000, String(startedAt));
});

test("a start outside a Herdr pane registers no pane", async (t) => {
	const f = await fixture(t);
	assert.equal((await runCoordinator(input(f, recording().run))).code, 0);
	assert.equal(Object.hasOwn(await registration(f), "pane"), false);
});

// T-24, D-179 (6): the start tool names the coordinator's tab with the project's folder name.
test("in a Herdr pane the tab is renamed to the project folder's name before Pi starts", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	const run = await runCoordinator({ ...input(f, runner.run), environment: { ...SHELL_ENVIRONMENT, ...PANE } });
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(
		runner.calls.map(({ argv }) => argv[0]),
		["herdr", "systemd-run"],
	);
	assert.deepEqual(runner.calls[0]?.argv, ["herdr", "tab", "rename", PANE.HERDR_TAB_ID, basename(f.project)]);
});

test("outside a Herdr pane no tab is renamed", async (t) => {
	const f = await fixture(t);
	const runner = recording();
	assert.equal((await runCoordinator(input(f, runner.run))).code, 0);
	assert.deepEqual(
		runner.calls.map(({ argv }) => argv[0]),
		["systemd-run"],
	);
});
