/**
 * The one module that reads Limen's names from the environment (T-03). Settings come only from the owner's files: the
 * `.agents/limen/limits.json` and `.agents/limen/routes.json` of the project's published copy, never its checkout
 * (R-137, R-152), and the seat's `start-gate.json`; no variable overrides them. What the environment still carries has
 * a kind here: `transport` (set by Limen between its own processes, a location hint and never a permission) or `test`
 * (a knob of the tests and of manual checks, read only in test mode: `LIMEN_TEST_MODE=1` where Limen's own package
 * folder is not root's, so root's release ignores the marker and every knob, A-119). A `removed` name is no longer
 * read; `limen status` names it with what replaces it, so an environment that still sets it is found (R-015).
 * Two transport names serve the hook on `main`, a mistake guard and no boundary (A-029, D-224): `LIMEN_SESSION`, which
 * the coordinator's and every job's environment carry, and `LIMEN_MAIN_BY`, which only the git call that moves `main`
 * gets (`mainMoveEnvironment`).
 * The last setting the environment gave until a ticket replaced it, `LIMEN_WORKER_MODEL`, ended with the routes file
 * (D-052 (1), R-152), and the kind of such names with it. The module also builds a job's environment from its
 * allow-list, T1 of A-004 (R-087), the coordinator's from its own (D-179 (4)) and a research run's engine's from its
 * own (R-210, B10), and names the proxy names of the
 * agents' profile, which pass into a job, into the coordinator and into the seat sweep's and usage poll's user units
 * (R-056), and which the coordinator's start requires while the egress rule is installed (A-106).
 */
import { realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LimenError } from "./outcome.ts";
import { unlessMissing } from "./system-error.ts";

type Transport = {
	readonly kind: "transport";
	/**
	 * `wrapper`: removed before the engine starts. `engine`: kept for the hooks and the commands a job runs. `git`: given
	 * only in the environment of the one git call that moves `main` (`mainMoveEnvironment`), never in a process's own,
	 * so neither list names it and no job, engine or coordinator holds it.
	 */
	readonly reader: "wrapper" | "engine" | "git";
	readonly carries: string;
};
type TestEntry = { readonly kind: "test"; readonly carries: string };
type Removed = { readonly kind: "removed"; readonly carries: string; readonly replacement: string };
type Entry = Transport | TestEntry | Removed;
export type Kind = Entry["kind"];

const LIMITS_FILE = ".agents/limen/limits.json";
const ROUTES_FILE = ".agents/limen/routes.json";
/** Root's settings file of the GitHub poller (src/integrations/github-settings.ts). */
const GITHUB_SETTINGS = "/etc/limen-github/poller.json";
const NEVER_READ = "nothing (Limen never read it)";

/** Every `LIMEN_*` name of Limen's code, with its kind and one line on what it carries. */
export const ENVIRONMENT = {
	LIMEN_INTERNAL_RUN: { kind: "transport", reader: "wrapper", carries: "1 when bin/limen runs a job's wrapper" },
	LIMEN_JOB_DIR: { kind: "transport", reader: "wrapper", carries: "the job's folder under .limen/jobs" },
	LIMEN_WORKTREE: { kind: "transport", reader: "wrapper", carries: "the worktree the engine runs in" },
	LIMEN_TASK_FILE: { kind: "transport", reader: "wrapper", carries: "the job's task file" },
	LIMEN_TIMEOUT_MS: {
		kind: "transport",
		reader: "wrapper",
		carries: "the job's time limit from its route or a group deadline, in milliseconds",
	},
	LIMEN_MODEL: { kind: "transport", reader: "wrapper", carries: "the model of the job's route" },
	LIMEN_PROVIDER: { kind: "transport", reader: "wrapper", carries: "the provider of the job's route" },
	LIMEN_THINKING: { kind: "transport", reader: "wrapper", carries: "the reasoning level of the job's route" },
	LIMEN_LABEL: { kind: "transport", reader: "wrapper", carries: "the job's label, the name of the engine's session" },
	LIMEN_SETUP: {
		kind: "transport",
		reader: "wrapper",
		carries: "1 when a spawn starts the job, which owes its setup: the log of ignored limits, then --prepare",
	},
	LIMEN_SETUP_PREPARE: { kind: "transport", reader: "wrapper", carries: "the --prepare command of a spawn" },
	LIMEN_CONTINUE: {
		kind: "transport",
		reader: "wrapper",
		carries: "1 when the engine continues the parent's session with the task as its message",
	},
	LIMEN_JOB: {
		kind: "transport",
		reader: "engine",
		carries: "1 in a job's engine, its hooks and the commands it runs",
	},
	LIMEN_JOB_ID: { kind: "transport", reader: "engine", carries: "the job's id" },
	LIMEN_CONTEXT_ROOT: { kind: "transport", reader: "engine", carries: "the project root of the job's worktree" },
	LIMEN_GROUP_ID: { kind: "transport", reader: "engine", carries: "the group of a group member" },
	LIMEN_TEAM_ID: { kind: "transport", reader: "engine", carries: "the team of a group member" },
	// The two names of the hook on `main` (src/project/main-guard.ts, T-22 (3), D-224): the variables of a mistake guard,
	// not of a boundary (A-029), since a session's own shell can unset the one and set the other; the owner channel's
	// coverage rule holds whatever the hook lets through.
	LIMEN_SESSION: {
		kind: "transport",
		reader: "engine",
		carries:
			"coordinator or job in every process of a Limen session, the model's Bash included, whose commits the hook on main refuses unless a Limen command makes them",
	},
	LIMEN_MAIN_BY: {
		kind: "transport",
		reader: "git",
		carries:
			"the Limen command that moves main, in the environment of the git call that moves it, which the hook on main lets pass",
	},
	LIMEN_HOME: { kind: "test", carries: "the folder whose .limen/ is the seat folder, in place of the home folder" },
	LIMEN_HERDR: { kind: "test", carries: "the Herdr binary, or 0 for none, in place of herdr on PATH" },
	LIMEN_HUNK: { kind: "test", carries: "the hunk binary, or 0 for none, in place of hunk on PATH" },
	LIMEN_REAP_CONFIRM_MS: { kind: "test", carries: "the wait before a dead job is reaped, in place of 10 s" },
	LIMEN_END_GATE: {
		kind: "test",
		carries:
			"a file whose creation a job's wrapper waits for once its engine ended, before it reads the record, so a test can signal it there (D-029)",
	},
	LIMEN_START_POLL_MS: { kind: "test", carries: "the start queue's poll interval, in place of 5 s" },
	LIMEN_START_READING: { kind: "test", carries: "a file with the CPU and memory reading, in place of the machine's" },
	LIMEN_STALL_TICK_MS: {
		kind: "test",
		carries: "how often a job's wrapper samples its scope's CPU time for the stall rule and its peak, in place of 3 s",
	},
	LIMEN_LOCK_WAITERS: {
		kind: "test",
		carries:
			"a folder where a call of the lock module that waits for a live owner writes the lock's path, once, in a file named by its pid, so a test sees another process wait (D-029)",
	},
	LIMEN_CGROUP_ROOT: {
		kind: "test",
		carries: "a folder in place of the system's cgroup hierarchy, where the tests' scopes keep their readings",
	},
	LIMEN_CGROUP: {
		kind: "test",
		carries:
			"the cgroup of a process in a tests' scope, in place of the one the system gives; its processes inherit it",
	},
	LIMEN_PROC_ROOT: {
		kind: "test",
		carries: "a folder in place of /proc, whose process folders the seat sweep reads for the engines it reports",
	},
	LIMEN_ALERTS_URL: { kind: "test", carries: "the ntfy server the seat's alerts post to, in place of https://ntfy.sh" },
	LIMEN_LINGER_DIR: {
		kind: "test",
		carries: "a folder in place of /var/lib/systemd/linger, where systemd marks each account whose manager lingers",
	},
	LIMEN_ENGINE_DIR: {
		kind: "test",
		carries:
			"a folder in place of /opt/limen-engine, root's install of Pi and the bridge with the job agent folder every job runs Pi with",
	},
	LIMEN_ROOT_NODE: {
		kind: "test",
		carries: "a program in place of root's Node, with which limen start runs the coordinator's start tool",
	},
	LIMEN_ROOT_UID: { kind: "test", carries: "the uid accepted as root's, in place of 0" },
	LIMEN_ROOT_TOP: { kind: "test", carries: "the folder where a root-owned check stops, in place of /" },
	LIMEN_NODE_TOP: {
		kind: "test",
		carries: "the folder where the root-owned check of the Node that runs Limen stops, in place of /",
	},
	LIMEN_GITHUB_SETTINGS: {
		kind: "test",
		carries: "a file in place of /etc/limen-github/poller.json, which the tests' own account owns in place of root",
	},
	LIMEN_GITHUB_KEY_FILE: { kind: "test", carries: "a file in place of /etc/limen-github/app.pem" },
	LIMEN_GITHUB_STATE_DIR: {
		kind: "test",
		carries: "a folder in place of /var/lib/limen-github/state, the root of the poller's state",
	},
	LIMEN_GITHUB_LIMEN_BIN: { kind: "test", carries: "a file in place of /opt/limen/bin/limen" },
	LIMEN_GITHUB_SEAT: {
		kind: "test",
		carries:
			"a folder in place of / for github doctor's fixed paths of the seat: below it the release opt/limen, the CLI link usr/local/bin/limen, Herdr usr/local/bin/herdr, root's Node usr/bin/node, the other Node usr/local/bin/node, the poller's unit in etc/systemd/system and its sudo policy in etc/sudoers.d",
	},
	LIMEN_WORKER_UID: {
		kind: "test",
		carries:
			"the uid github doctor takes as the worker's, the account it runs as, in place of its own, so the tests' account can stand for the poller beside it",
	},
	LIMEN_COPY_ROOT: {
		kind: "test",
		carries: "a folder in place of /var/lib/limen/published, where the owner channel keeps each project's copy",
	},
	LIMEN_RESEARCH_SPOOL: {
		kind: "test",
		carries: "a folder in place of /var/spool/limen-research, where research submit queues a question's request",
	},
	LIMEN_RESEARCH_STATE: {
		kind: "test",
		carries:
			"a folder in place of /var/lib/limen-research, the research account's state, where its scan queues or refuses each request",
	},
	LIMEN_RESEARCH_RUN: {
		kind: "test",
		carries:
			"a folder in place of /var/lib/limen-research-run, the research runner's state, which holds each run's work folder",
	},
	LIMEN_RESEARCH_FILE_REPOSITORIES: {
		kind: "test",
		carries:
			"a folder whose <host>/<path> the research fetch clones by git's file protocol in place of the named https://<host>/<path>",
	},
	LIMEN_PACKAGE_ROOT: {
		kind: "test",
		carries:
			"a folder in place of the Limen package that runs, whose files the context message and the leftovers read and the alerts hint names",
	},
	LIMEN_TEST_MODE: {
		kind: "test",
		carries:
			"1 in a process of the tests or of a manual check, which alone reads the knobs and passes them to a job, and only where Limen's package folder is not root's, so root's release ignores it",
	},
	// T-03 calls what affects limits a setting; this knob stays a test knob because test mode alone reads it: on the seat
	// a process whose environment holds it runs on the machine's clock (src/clock.ts, R-258).
	LIMEN_CLOCK: {
		kind: "test",
		carries:
			"a file whose number is the tests' clock, in epoch milliseconds, which Limen's own time limits run on in place of the machine's, and beside which each timer armed on it leaves its sign in the folder armed",
	},
	LIMEN_WORKER_MODEL: {
		kind: "removed",
		carries: "the model of a continue without --model, which a team job's continue read too",
		replacement: `the job role's route in ${ROUTES_FILE}`,
	},
	LIMEN_PREPARE_MS: {
		kind: "removed",
		carries: "the time limit of a --prepare command",
		replacement: `prepare in ${LIMITS_FILE}`,
	},
	LIMEN_TOOL_STALL_MS: {
		kind: "removed",
		carries: "the time a CPU-idle tool may run",
		replacement: `toolStall in ${LIMITS_FILE}`,
	},
	LIMEN_MAX_TOOL_CALLS: {
		kind: "removed",
		carries: "the tool-start cap of a job",
		replacement: `toolCalls in ${LIMITS_FILE}`,
	},
	LIMEN_START_GATE: {
		kind: "removed",
		carries: "the start gate, or off",
		replacement: "start-gate.json in the seat folder (~/.limen)",
	},
	LIMEN_PREPARE: {
		kind: "removed",
		carries: "the prepare command of a spawn without --prepare",
		replacement: "the spawn flag --prepare",
	},
	LIMEN_PREFLIGHT: {
		kind: "removed",
		carries: "auth, for a pi auth check before spawn and continue",
		replacement: "nothing (spawn and continue run no pi auth check)",
	},
	LIMEN_VIEW: {
		kind: "removed",
		carries: "the view of limen show, human or compact",
		replacement: "the terminal (limen show is for people in a terminal, compact through a pipe)",
	},
	LIMEN_WAKE: {
		kind: "removed",
		carries: "0 to keep the wake hook off in a coordinator session",
		replacement: "nothing (the wake hook always sets up)",
	},
	LIMEN_PI: { kind: "removed", carries: "the engine binary", replacement: "Pi's CLI file in /opt/limen-engine" },
	LIMEN_GITHUB_APP_ID: {
		kind: "removed",
		carries: "the GitHub App of the poller",
		replacement: `appId in ${GITHUB_SETTINGS}`,
	},
	LIMEN_GITHUB_WORKER_UID: {
		kind: "removed",
		carries: "the uid of the account that the poller hands claims to",
		replacement: `workerUid in ${GITHUB_SETTINGS}`,
	},
	LIMEN_GITHUB_PROJECTS_FILE: {
		kind: "removed",
		carries: "the poller's registry of projects",
		replacement: `projectsFile in ${GITHUB_SETTINGS}`,
	},
	LIMEN_HANDSHAKE_MS: {
		kind: "removed",
		carries: "the wait for a wrapper's handshake",
		replacement: "a constant (spawn waits 10 s for the wrapper's handshake)",
	},
	LIMEN_SEAT_RING_MS: {
		kind: "removed",
		carries: "the age at which the seat sweep rings for a job",
		replacement: "a constant (the seat sweep rings after 5 min)",
	},
	LIMEN_SEAT_NOTIFY_TIMEOUT_MS: {
		kind: "removed",
		carries: "the wait for a Herdr notification",
		replacement: "a constant (a Herdr notification waits 2 s)",
	},
	LIMEN_JOB_LABEL: { kind: "removed", carries: "the job's label, given to the engine", replacement: NEVER_READ },
	LIMEN_ROLE: { kind: "removed", carries: "a job's role", replacement: NEVER_READ },
	LIMEN_JOB_AGENT_DIR: {
		kind: "removed",
		carries: "the tests' job agent folder",
		replacement: "LIMEN_ENGINE_DIR, whose pi-agent folder is the job agent folder",
	},
	// R-264: the grace waits on the process's clock, so a test moves the tests' clock past it in place of shortening it.
	LIMEN_STOP_GRACE_MS: {
		kind: "removed",
		carries: "the grace between the TERM and the KILL of a stop, an exhaustion, a reap and a TERM the wrapper forwards",
		replacement: "the tests' clock, LIMEN_CLOCK, which a test moves past the 10 s grace",
	},
	// R-265: a Check's time limit runs on the criteria runner's clock, so a test moves the tests' clock past its minutes.
	LIMEN_CRITERIA_MINUTE_MS: {
		kind: "removed",
		carries: "the length of one minute of a criteria run's time limits, in place of 60 s",
		replacement: "the tests' clock, LIMEN_CLOCK, which a test moves past a Check's time limit, whose minute is 60 s",
	},
	// R-266: a lock's wait and the daily close of leftover tabs run on the process's clock, so a test moves the tests'
	// clock past their 60 s in place of shortening them.
	LIMEN_LOCK_WAIT_MS: {
		kind: "removed",
		carries: "the lock's wait bound, in place of 60 s",
		replacement: "the tests' clock, LIMEN_CLOCK, which a test moves past the lock's 60 s wait",
	},
	LIMEN_LEFTOVER_TABS_MS: {
		kind: "removed",
		carries: "the bound of the seat sweep's daily close of leftover Herdr tabs, in place of 60 s",
		replacement: "the tests' clock, LIMEN_CLOCK, which a test moves past the close's 60 s bound",
	},
	LIMEN_PACKAGE: {
		kind: "removed",
		carries: "the package whose hooks and templates a project uses, which a team job's spawns use too",
		replacement: "nothing (hooks load from the Limen install the coordinator's start tool belongs to)",
	},
	LIMEN_COORDINATOR: {
		kind: "removed",
		carries: "1 in the coordinator's session, which the GitHub commands and the spawner line read",
		replacement: "the project's coordinator registration, .limen/coordinator.json, which its start tool writes",
	},
} as const satisfies Readonly<Record<string, Entry>>;

type Registry = typeof ENVIRONMENT;
/** The registered names of kind `K`. */
export type Name<K extends Kind> = { [N in keyof Registry]: Registry[N]["kind"] extends K ? N : never }[keyof Registry];
export type TransportName = Name<"transport">;
/** The transport names that a job's engine keeps. */
export type EngineName = {
	[N in TransportName]: Registry[N]["reader"] extends "engine" ? N : never;
}[TransportName];
export type TestKnob = Name<"test">;

const ENTRIES: ReadonlyMap<string, Entry> = new Map(Object.entries(ENVIRONMENT));
const NOUNS: Readonly<Record<Kind, string>> = {
	transport: "a transport name",
	test: "a test knob",
	removed: "a removed name",
};

/**
 * The value of `name` in the environment. The types give each reader only names of its kind, so a name of another
 * kind, or none, is a defect of Limen's code: an internal error (T-02, exit 5) with no next.
 */
function read(name: string, kind: Kind): string | undefined {
	if (ENTRIES.get(name)?.kind !== kind) {
		throw new LimenError({
			class: "internal",
			code: "CONFIG_NAME_UNKNOWN",
			message: `${name} is not ${NOUNS[kind]} of src/config.ts`,
			next: null,
		});
	}
	return process.env[name];
}

/** A name that one Limen process sets for another: where a job's folder, worktree or project is, never a permission. */
export function transport(name: TransportName): string | undefined {
	return read(name, "transport");
}

/**
 * Limen's own package folder, two levels up from this module's own location: never `packageRoot()`, which a knob
 * moves, nor any variable, since test mode depends on it (R-268).
 */
const PACKAGE_FOLDER = fileURLToPath(new URL("..", import.meta.url));
/** Root's uid, written out: the check of test mode reads no knob, so never `rootOwnedUid()`'s (R-268). */
const ROOT_UID = 0;
/** Whether each package folder asked about lies outside root's, by the path asked; each read once per process. */
const OUTSIDE_ROOT = new Map<string, boolean>();

/**
 * Whether the Limen package in `folder` lies outside root's: root does not own its real path. A folder that is not
 * there answers no, and any other failure of the read is thrown on (T-01), so neither turns test mode on (R-268
 * Decision 1). The owner alone decides, not a walk of root ownership: a release with a part that a group can write
 * would then turn test mode back on.
 */
function outsideRoot(folder: string): boolean {
	let outside = OUTSIDE_ROOT.get(folder);
	if (outside === undefined) {
		const stats = unlessMissing(() => statSync(realpathSync(folder)));
		outside = stats !== undefined && stats.uid !== ROOT_UID;
		OUTSIDE_ROOT.set(folder, outside);
	}
	return outside;
}

/**
 * Whether `environment`, a process's own, is in test mode, which every reader of it asks here (T-03, R-087): its
 * `LIMEN_TEST_MODE` is 1 and Limen's package in `packageFolder` lies outside root's, so root's release ignores the
 * marker and every knob, whoever sets it (A-119).
 */
function testMode(environment: NodeJS.ProcessEnv, packageFolder: string): boolean {
	return environment.LIMEN_TEST_MODE === "1" && outsideRoot(packageFolder);
}

/**
 * A knob that the tests and manual checks set, read only in this process's test mode (T-03), which holds only where
 * Limen's package is not root's: outside it every knob is undefined, so in root's release a caller's environment that
 * holds one changes nothing, and a job's environment carries the knobs only from a spawner in test mode
 * (`wrapperEnvironment`); the coordinator's environment carries none, even from a shell in test mode
 * (`coordinatorEnvironment`). `packageFolder` is Limen's own unless a test gives another.
 */
export function testKnob(name: TestKnob, packageFolder = PACKAGE_FOLDER): string | undefined {
	const value = read(name, "test");
	return testMode(process.env, packageFolder) ? value : undefined;
}

/**
 * Sets a test knob for this process and the processes it starts, and the marker that turns test mode on for them where
 * Limen's package is not root's, as a fixture that runs Limen in-process does.
 */
export function setTestKnob(name: TestKnob, value: string): void {
	read(name, "test");
	process.env[name] = value;
	process.env.LIMEN_TEST_MODE = "1";
}

/** `environment` without every registered name whose entry `drop` selects. */
function without(environment: NodeJS.ProcessEnv, drop: (entry: Entry) => boolean): NodeJS.ProcessEnv {
	const kept = { ...environment };
	for (const [name, entry] of ENTRIES) {
		if (drop(entry)) {
			delete kept[name];
		}
	}
	return kept;
}

/** `values` with each key checked to be a transport name, so a caller cannot hand a setting to another process. */
function transportValues(values: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
	for (const name of Object.keys(values)) {
		read(name, "transport");
	}
	return values;
}

/**
 * The Limen commands that move `main`, each the value of `LIMEN_MAIN_BY` in the git call that moves it (T-22 (3),
 * D-224): `land` its merge and its closing commit, the ticket commands, the tickets step of `migrate` and `spec fix`
 * their commits, `file-review` the commit of a review's file in its ticket's folder (R-070), `file-research` the
 * seat sweep's commit of a research question's file (R-202), `replay` and the seat sweep's owner step (`land-owner`)
 * their moves, and the seat sweep's hold step (`hold`) the one move of `main` back, which the hook on `main` lets pass
 * for no other command.
 */
export const MAIN_MOVERS = [
	"land",
	"ticket start",
	"ticket drop",
	"ticket renumber",
	"ticket commit",
	"ticket done",
	"migrate",
	"spec fix",
	"file-review",
	"file-research",
	"replay",
	"hold",
	"land-owner",
] as const;
export type MainMover = (typeof MAIN_MOVERS)[number];

/**
 * The environment of the git call by which the Limen command `by` moves `main`: this process's own with
 * `LIMEN_MAIN_BY`, which the hook on `main` reads (src/project/main-guard.ts), so it lets that one call pass. The name
 * is given here alone, in no process's own environment and by neither list (A-029: the variable of a mistake guard).
 */
export function mainMoveEnvironment(by: MainMover): NodeJS.ProcessEnv {
	return { ...process.env, LIMEN_MAIN_BY: by };
}

/** A name a job's environment takes from its spawner, unchanged. */
type Passed = {
	/** `job`: every process of the job. `wrapper`: the job's wrapper alone, never its engine (`engineEnvironment`). */
	readonly reaches: "job" | "wrapper";
	/** `test`: only from a spawner in test mode, as the test knobs (T-03). */
	readonly only?: "test";
	readonly carries: string;
};

/**
 * The proxy names of the agents' profile (D-175, R-056): the seat's rule leaves the agents' account only loopback, so
 * each of its network users reaches the listed hosts only through the egress proxy these names point at. Pi and Claude
 * Code read the first six, and Node's own `fetch`, which the usage poll uses, follows them only with the seventh.
 */
const PROXY_PASSES = {
	HTTPS_PROXY: { reaches: "job", carries: "the egress proxy that a job's HTTPS requests tunnel through (D-175)" },
	https_proxy: { reaches: "job", carries: "the same proxy, in the lower case that curl and git read" },
	HTTP_PROXY: { reaches: "job", carries: "the egress proxy of a job's plain HTTP requests, which the proxy refuses" },
	http_proxy: { reaches: "job", carries: "the same proxy, in the lower case that curl and git read" },
	NO_PROXY: { reaches: "job", carries: "the hosts a job reaches without the proxy, loopback on the seat" },
	no_proxy: { reaches: "job", carries: "the same hosts, in the lower case that curl and git read" },
	NODE_USE_ENV_PROXY: { reaches: "job", carries: "1, so the fetch of a job's Node processes follows the proxy names" },
} as const satisfies Readonly<Record<string, Passed>>;
export type ProxyName = keyof typeof PROXY_PASSES;
/**
 * The proxy names in the order of the list, which the units write them in, and every one of which the coordinator's
 * start requires while the egress rule is installed (seat/coordinator.ts, A-106).
 */
export const PROXY_NAMES: readonly ProxyName[] = Object.keys(PROXY_PASSES).filter((name): name is ProxyName =>
	Object.hasOwn(PROXY_PASSES, name),
);
/** The proxy names an environment holds, each with its value, in the list's order. */
export type ProxyValues = readonly (readonly [ProxyName, string])[];

/**
 * The proxy names `environment` holds, each with its value, in the list's order: what the seat sweep's install writes
 * into its user services from the installing shell (R-034 Decision 2, R-056); its PATH is declared instead (R-128).
 */
export function proxyValues(environment: NodeJS.ProcessEnv): ProxyValues {
	return PROXY_NAMES.flatMap((name) => {
		const value = environment[name];
		return value === undefined ? [] : [[name, value] as const];
	});
}

/**
 * T1 of A-004 (R-087): the allow-list of what a job's processes see of their spawner's environment, the one filter of
 * it, since the bridge forwards Pi's whole environment to Claude Code (E-4). A key ending in `*` stands for every name
 * with that prefix. Every other name of the spawner stays out: a token, `SSH_*`, `GIT_*`, `PI_*`, `SHELL`, `TERM`, and
 * of Limen's own names the spawner's transport values and every removed name, the coordinator's old marker and
 * `LIMEN_WORKER_MODEL` among them (A-061). A job's `TMPDIR` is its own, which Limen sets (`JOB_SETS`, R-048). The proxy
 * names pass, so a job reaches the network through the egress proxy its spawner's profile names (R-056).
 */
export const JOB_PASSES = {
	HOME: {
		reaches: "job",
		carries: "the account's home folder, where Pi, the bridge and Claude Code find their logins (E-4)",
	},
	PATH: { reaches: "job", carries: "where a job finds its programs: Pi's bash, git, node and a project's toolchains" },
	USER: { reaches: "job", carries: "the account's name" },
	LOGNAME: { reaches: "job", carries: "the account's name, as a login sets it" },
	LANG: { reaches: "job", carries: "the locale of the tools' text" },
	"LC_*": { reaches: "job", carries: "the locale of one category of the tools' text" },
	TZ: { reaches: "job", carries: "the time zone of the tools' times" },
	XDG_RUNTIME_DIR: {
		reaches: "job",
		carries: "the account's runtime folder, where a job's own spawns and its finisher find the user manager (R-026)",
	},
	DBUS_SESSION_BUS_ADDRESS: {
		reaches: "job",
		carries: "the user bus, through which a job's own spawns and its finisher start and end scopes (R-026)",
	},
	"HERDR_*": {
		reaches: "wrapper",
		carries: "the spawner's Herdr server and pane, through which the wrapper's end wake runs herdr status",
	},
	NODE_OPTIONS: {
		reaches: "job",
		only: "test",
		carries: "the tests' network sink, which every Node process of a test project loads",
	},
	NODE_NO_WARNINGS: { reaches: "job", only: "test", carries: "1, so Node's warnings stay out of the tests' output" },
	GIT_CONFIG_GLOBAL: {
		reaches: "job",
		only: "test",
		carries: "the tests' global git configuration, in place of the account's",
	},
	GIT_CONFIG_NOSYSTEM: { reaches: "job", only: "test", carries: "1, so the tests' git reads no system configuration" },
	...PROXY_PASSES,
} as const satisfies Readonly<Record<string, Passed>>;

/**
 * What a job's own values depend on beyond its folder, from its engine's side (R-048): the job agent folder, which the
 * platform adapter names (src/platform/job-agent-folder.ts), and whether the job's route runs the bridge isolated
 * (`runsBridgeIsolated`, src/runtime/engine.ts), the value that also decides the AGENTS.md part of its context message.
 */
export type JobEngine = { readonly agentFolder: string; readonly bridgeIsolated: boolean };
/** A job as its values see it: its folder and its engine's side. */
type JobFacts = JobEngine & { readonly jobDir: string };
/** A name Limen sets in a job's environment, with its value for the job `job`; undefined leaves the name out. */
type LimenValue = { readonly value: (job: JobFacts) => string | undefined; readonly carries: string };

/**
 * T1 of A-004 (R-087): what Limen sets in a job's environment, over any value the spawner holds; a name whose value is
 * undefined for the job is left out of it, whatever the spawner holds.
 */
export const JOB_SETS = {
	DISABLE_UPDATES: {
		value: () => "1",
		carries: "1, so Claude Code does not update itself (D-017); the boundary is the owner of its binary",
	},
	// Claude Code's settings key of auto memory would reach a job's Claude Code only from the project's own settings, an
	// owner file, since its bridge loads that source alone (A-095); the environment reaches it from Limen.
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: {
		value: () => "1",
		carries:
			"1, so Claude Code keeps no notes of a model in the account's ~/.claude/projects/<folder>/memory/ and loads none into the next session of the job's worktree, which limen continue reuses; such a note is an instruction outside the owner files and the published copy (D-208)",
	},
	GIT_CONFIG_COUNT: {
		value: () => "1",
		carries: "one git configuration entry, which git reads after every configuration file",
	},
	GIT_CONFIG_KEY_0: { value: () => "credential.helper", carries: "that entry's name" },
	GIT_CONFIG_VALUE_0: {
		value: () => "",
		carries: "empty, which resets every credential helper a system, global, repository or URL-scoped entry names",
	},
	GIT_TERMINAL_PROMPT: { value: () => "0", carries: "0, so git fails instead of asking for a name or a password" },
	// Git asks an askpass program before it reads GIT_TERMINAL_PROMPT: GIT_ASKPASS, else core.askPass from any
	// configuration file, else SSH_ASKPASS. A set GIT_ASKPASS, even an empty one, is the only one git reads.
	GIT_ASKPASS: {
		value: () => "",
		carries: "empty, so git runs no askpass program that a configuration file or SSH_ASKPASS names",
	},
	GH_CONFIG_DIR: {
		value: (job) => join(job.jobDir, "gh-config"),
		carries:
			"a folder of the job's folder that Limen does not create, which hides gh's configuration files, so gh finds no login in them; gh would still find a login it keeps in a system keyring through the user bus (R-026)",
	},
	TMPDIR: {
		value: (job) => jobTemporaryFolder(job.jobDir),
		carries:
			"the job's own temporary folder, which the launcher makes 0700 before the wrapper starts, so Pi's transpile cache of the extensions and every temporary file of the job stay out of the folder the account's processes share (E-4)",
	},
	PI_CODING_AGENT_DIR: {
		value: (job) => job.agentFolder,
		carries:
			"the job agent folder, root's, from which the isolated bridge takes the Claude Code path; Pi's agent folder of the account, which a job can write, stays unused (D-166)",
	},
	CLAUDE_BRIDGE_ISOLATED: {
		value: (job) => (job.bridgeIsolated ? "1" : undefined),
		carries:
			"1 when the job's route runs the bridge isolated, so the bridge forwards no AGENTS* file and reads no project .pi/ settings (E-15, D-005)",
	},
	LIMEN_SESSION: {
		value: () => "job",
		carries: "job, the marker of a Limen session's processes, whose hand commits the hook on main refuses (D-224 (1))",
	},
} as const satisfies Readonly<Record<string, LimenValue>>;

/**
 * The temporary folder of the job folder `jobDir`, which goes with the folder when it is archived or pruned (R-048).
 */
export function jobTemporaryFolder(jobDir: string): string {
	return join(jobDir, "tmp");
}

/** The PATH of a research run's engine: root's folders of programs alone (B10). */
const RESEARCH_PATH = "/usr/local/bin:/usr/bin:/bin";

/**
 * B10 (R-210): the allow-list of what a research run's engine sees of the environment of its runner, the research
 * account's unit, which systemd sets: the locale and the time zone. A key ending in `*` stands for every name with that
 * prefix. Every other name stays out: a proxy name, since the research account reaches the network without one (G2
 * B2c), a token, every `LIMEN_*` name of the runner, the coordinator's old marker among them, and its PATH and HOME,
 * which the run's own values replace.
 */
export const RESEARCH_PASSES = {
	LANG: { carries: "the locale of the tools' text" },
	"LC_*": { carries: "the locale of one category of the tools' text" },
	TZ: { carries: "the time zone of the tools' times" },
} as const satisfies Readonly<Record<string, { readonly carries: string }>>;

/**
 * What a research run's values depend on: the research agent folder of root's install, the runner's home and Claude
 * folders (src/research/runs.ts, B10, B11), the run's work folder, which is its engine's working folder and its hooks'
 * project root, the run's temporary folder in it, and the id of the job-shaped folder its hooks write (B9 (b)).
 */
export type ResearchFacts = {
	readonly agentFolder: string;
	readonly home: string;
	readonly claude: string;
	readonly root: string;
	readonly temporary: string;
	readonly jobId: string;
};
/** A name Limen sets in a research run's environment, with its value for `facts`. */
type ResearchValue = { readonly value: (facts: ResearchFacts) => string; readonly carries: string };

/** B10, B11: what Limen sets in a research run's environment, over any value its runner holds. */
export const RESEARCH_SETS = {
	PATH: {
		value: () => RESEARCH_PATH,
		carries: "root's folders of programs, never a folder the research account writes",
	},
	HOME: {
		value: (facts) => facts.home,
		carries: "an empty folder of the runner's state, since the runner's unit hides every home (ProtectHome=yes)",
	},
	TMPDIR: {
		value: (facts) => facts.temporary,
		carries: "the run's own temporary folder in its work folder, which goes with the work folder",
	},
	DISABLE_UPDATES: {
		value: () => "1",
		carries: "1, so Claude Code does not update itself (D-017); the boundary is the owner of its binary",
	},
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: {
		value: () => "1",
		carries: "1, so Claude Code keeps no notes of a model that a later run of the research account would load (D-208)",
	},
	CLAUDE_BRIDGE_ISOLATED: {
		value: () => "1",
		carries: "1, so the bridge forwards no AGENTS* file and reads no project .pi/ settings (E-15)",
	},
	PI_CODING_AGENT_DIR: {
		value: (facts) => facts.agentFolder,
		carries: "the research agent folder, root's, whose bridge settings load no settings source (D-255 (2))",
	},
	CLAUDE_CONFIG_DIR: {
		value: (facts) => facts.claude,
		carries:
			"the folder of the runner's state that holds the research account's Claude login, outside every home (B11)",
	},
} as const satisfies Readonly<Record<string, ResearchValue>>;

const RESEARCH_PASSED: ReadonlyMap<string, { readonly carries: string }> = new Map(Object.entries(RESEARCH_PASSES));

/**
 * The environment of a research run's engine, built from the allow-list alone, never from a copy of `unit`, its
 * runner's own (B10, T1 of A-004): the names of `unit` that `RESEARCH_PASSES` lists, then Limen's `RESEARCH_SETS` for
 * `facts`, then the transport names the run's hooks read (`LIMEN_JOB`, `LIMEN_JOB_ID`, `LIMEN_CONTEXT_ROOT`, B9 (b)).
 * The bridge forwards the whole environment to Claude Code (E-4), so nothing else is there: no proxy name, no
 * `LIMEN_COORDINATOR`, no test knob and no token.
 */
export function researchEnvironment(unit: NodeJS.ProcessEnv, facts: ResearchFacts): NodeJS.ProcessEnv {
	const environment: NodeJS.ProcessEnv = {};
	for (const [name, value] of Object.entries(unit)) {
		if (value !== undefined && !ENTRIES.has(name) && listedEntry(RESEARCH_PASSED, name) !== undefined) {
			environment[name] = value;
		}
	}
	for (const [name, own] of Object.entries(RESEARCH_SETS)) {
		environment[name] = own.value(facts);
	}
	const hooks = { LIMEN_JOB: "1", LIMEN_JOB_ID: facts.jobId, LIMEN_CONTEXT_ROOT: facts.root };
	return { ...environment, ...transportValues(hooks) };
}

/** A name the coordinator's environment takes from the shell that runs its start tool, unchanged. */
type CoordinatorPassed = { readonly carries: string };

/**
 * D-179 (4): the allow-list of what the coordinator's Pi sees of the environment of the shell that runs its start tool
 * (seat/coordinator.ts), as T1 gives a job one (A-004), since the bridge forwards Pi's whole environment to Claude Code
 * (E-4). A key ending in `*` stands for every name with that prefix. Every other name of the shell stays out: a token,
 * `SSH_*`, `GIT_*`, `PI_*`, `NODE_*`, `TMPDIR`, the shell's PATH, and every `LIMEN_*` name, the test knobs included,
 * even from a shell in test mode (T-03). The proxy names pass, so the coordinator reaches the
 * network through the egress proxy its shell's profile names (R-056).
 */
export const COORDINATOR_PASSES = {
	HOME: { carries: "the account's home folder, where Pi, the bridge and Claude Code find their logins (E-4)" },
	USER: { carries: "the account's name" },
	LOGNAME: { carries: "the account's name, as a login sets it" },
	SHELL: { carries: "the account's shell, which Pi's bash tool runs commands with" },
	LANG: { carries: "the locale of the tools' text" },
	"LC_*": { carries: "the locale of one category of the tools' text" },
	TERM: { carries: "the terminal the interactive session draws in" },
	COLORTERM: { carries: "the colours the terminal shows" },
	TZ: { carries: "the time zone of the tools' times" },
	XDG_RUNTIME_DIR: {
		carries:
			"the account's runtime folder, where the start finds the user manager for the coordinator's scope and the coordinator's spawns find it for theirs (A-029)",
	},
	DBUS_SESSION_BUS_ADDRESS: {
		carries: "the user bus, through which the coordinator's scope and its spawns' scopes start (A-029)",
	},
	"HERDR_*": { carries: "the Herdr pane the coordinator runs in, its server, tab and workspace" },
	...PROXY_PASSES,
} as const satisfies Readonly<Record<string, CoordinatorPassed>>;

/** What the coordinator's own values depend on beyond the shell: its agent folder and the declared PATH (R-128). */
export type CoordinatorFacts = { readonly agentFolder: string; readonly path: string };
/** A name Limen sets in the coordinator's environment, with its value for `facts`. */
type CoordinatorValue = { readonly value: (facts: CoordinatorFacts) => string; readonly carries: string };

/** D-179 (4): what Limen sets in the coordinator's environment, over any value the shell holds. */
export const COORDINATOR_SETS = {
	DISABLE_UPDATES: {
		value: () => "1",
		carries: "1, so Claude Code does not update itself (D-017); the boundary is the owner of its binary",
	},
	// Claude Code's settings key of auto memory reaches no coordinator's Claude Code, whose bridge loads no settings
	// source (A-096); the environment does.
	CLAUDE_CODE_DISABLE_AUTO_MEMORY: {
		value: () => "1",
		carries:
			"1, so Claude Code keeps no notes of a model in the account's ~/.claude/projects/<folder>/memory/ and loads none into the coordinator's next session; such a note is an instruction outside the owner files and the published copy (D-208)",
	},
	PATH: {
		value: (facts) => facts.path,
		carries:
			"the declared PATH of root's folders (R-128), so the coordinator and every job it spawns find no program the agents' account can replace (A-025)",
	},
	PI_CODING_AGENT_DIR: {
		value: (facts) => facts.agentFolder,
		carries:
			"the coordinator agent folder, root's, from which Pi and the isolated bridge read their settings; Pi's agent folder of the account, which a job can write, stays unused (A-094)",
	},
	CLAUDE_BRIDGE_ISOLATED: {
		value: () => "1",
		carries:
			"1, so the bridge forwards no AGENTS* file and reads no project .pi/ settings, and the context message carries the project's AGENTS.md (E-15, D-179 (2))",
	},
	JITI_FS_CACHE: {
		value: () => "0",
		carries:
			"0, so jiti keeps no transpile cache of the hooks in the temporary folder every process of the account shares (E-4)",
	},
	NODE_DISABLE_COMPILE_CACHE: {
		value: () => "1",
		carries:
			"1, so the compile cache Pi turns on keeps no code in the temporary folder every process of the account shares (E-4)",
	},
	LIMEN_SESSION: {
		value: () => "coordinator",
		carries:
			"coordinator, the marker of a Limen session's processes, whose hand commits the hook on main refuses (D-224 (1))",
	},
} as const satisfies Readonly<Record<string, CoordinatorValue>>;

const PASSES: ReadonlyMap<string, Passed> = new Map(Object.entries(JOB_PASSES));
const COORDINATOR_PASSED: ReadonlyMap<string, CoordinatorPassed> = new Map(Object.entries(COORDINATOR_PASSES));

/** The entry of `name` in the allow-list `entries`: its own, or the one of a prefix `<prefix>*` it starts with. */
function listedEntry<T>(entries: ReadonlyMap<string, T>, name: string): T | undefined {
	for (const [key, entry] of entries) {
		if (key === name || (key.endsWith("*") && name.startsWith(key.slice(0, -1)))) {
			return entry;
		}
	}
	return undefined;
}

/** The job allow-list's entry of `name`. */
function passedEntry(name: string): Passed | undefined {
	return listedEntry(PASSES, name);
}

/**
 * The environment of the coordinator's Pi, built from the allow-list alone, never from a copy of `shell`, the
 * environment of the shell that runs the start tool (D-179 (4)): the names of `shell` that `COORDINATOR_PASSES` lists,
 * then Limen's `COORDINATOR_SETS` for `facts`. Every process of the coordinator's scope descends from Pi, so the list
 * applies to all of them; a job the coordinator spawns goes through the job's list.
 */
export function coordinatorEnvironment(shell: NodeJS.ProcessEnv, facts: CoordinatorFacts): NodeJS.ProcessEnv {
	const environment: NodeJS.ProcessEnv = {};
	for (const [name, value] of Object.entries(shell)) {
		if (value !== undefined && !ENTRIES.has(name) && listedEntry(COORDINATOR_PASSED, name) !== undefined) {
			environment[name] = value;
		}
	}
	for (const [name, own] of Object.entries(COORDINATOR_SETS)) {
		environment[name] = own.value(facts);
	}
	return environment;
}

/**
 * Whether the spawner's `name` passes into a job's environment, `test` the spawner's test mode: a name of the list (its
 * test-only ones in test mode), and in test mode every test knob and the marker.
 */
function passes(name: string, test: boolean): boolean {
	const entry = ENTRIES.get(name);
	if (entry !== undefined) {
		return entry.kind === "test" && test;
	}
	const passed = passedEntry(name);
	return passed !== undefined && (passed.only === undefined || test);
}

/** The transport names a process's own environment may hold: each but the one that only a git call gets. */
type ProcessName = { [N in TransportName]: Registry[N]["reader"] extends "git" ? never : N }[TransportName];

/** What a spawner passes to its job's wrapper: transport values, the job's folder among them. */
export type WrapperValues = Partial<Record<ProcessName, string>> & { readonly LIMEN_JOB_DIR: string };

/** A job's environment, and the names of its spawner's environment that it does not hold, sorted (R-087 (d)). */
export type JobEnvironment = { readonly environment: NodeJS.ProcessEnv; readonly dropped: readonly string[] };

/**
 * The environment of a new job wrapper, built from the allow-list alone, never from a copy of the spawner's (T1 of
 * A-004, R-087): the names of `spawner` that `JOB_PASSES` lists, in the spawner's test mode the test knobs too, then
 * Limen's own `JOB_SETS` for the job's folder and its engine's side `engine`, and the transport values the spawner
 * passes. Every process of the job's scope descends from the wrapper, so the list applies to all of them; a job's own
 * spawn goes through it again. `dropped` names each name of `spawner` that the environment does not hold, never a
 * value. The spawner's test mode is `testMode`'s for `spawner` and `packageFolder`, Limen's own package unless a test
 * gives another, so a spawner of root's release passes no knob (A-119).
 */
export function wrapperEnvironment(
	values: Readonly<WrapperValues>,
	engine: JobEngine,
	spawner: NodeJS.ProcessEnv = process.env,
	packageFolder = PACKAGE_FOLDER,
): JobEnvironment {
	const test = testMode(spawner, packageFolder);
	const environment: NodeJS.ProcessEnv = {};
	for (const [name, value] of Object.entries(spawner)) {
		if (value !== undefined && passes(name, test)) {
			environment[name] = value;
		}
	}
	const job = { ...engine, jobDir: values.LIMEN_JOB_DIR };
	for (const [name, own] of Object.entries(JOB_SETS)) {
		const value = own.value(job);
		if (value === undefined) {
			delete environment[name];
		} else {
			environment[name] = value;
		}
	}
	Object.assign(environment, transportValues(values));
	const dropped = Object.keys(spawner)
		.filter((name) => spawner[name] !== undefined && !Object.hasOwn(environment, name))
		.sort();
	return { environment, dropped };
}

/**
 * The environment of a job's engine and of the project's code that runs before it, its `--prepare` command (R-087
 * (c)): the wrapper's `base` without the transport names only the wrapper reads or only a git call gets and the names
 * the allow-list gives the wrapper alone, every Herdr name (a detached job must not inherit the coordinator's pane), plus
 * `values`.
 */
export function engineEnvironment(
	base: NodeJS.ProcessEnv,
	values: Readonly<Partial<Record<EngineName, string>>>,
): NodeJS.ProcessEnv {
	const kept = without(base, (entry) => entry.kind === "transport" && entry.reader !== "engine");
	for (const name of Object.keys(kept)) {
		if (passedEntry(name)?.reaches === "wrapper") {
			delete kept[name];
		}
	}
	return { ...kept, ...transportValues(values) };
}

/**
 * The environment of each command of a criteria run of the job folder `jobDir` (R-159 Decision 6): built from the
 * allow-list as the engine's is, never a copy of `spawner`, the runner's own, which differs by who ended the job (its
 * wrapper, `limen stop` in the coordinator's environment, the seat sweep): `wrapperEnvironment` with the job's
 * `JOB_SETS` for its engine's side `engine`, then `engineEnvironment`'s removals, since the commands are the project's
 * code, as the engine's tools are (R-087 (c)). Its `TMPDIR` is `temporary`, the run's own folder, not the job's.
 */
export function criteriaEnvironment(
	jobDir: string,
	engine: JobEngine,
	temporary: string,
	spawner: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
	const { environment } = wrapperEnvironment({ LIMEN_JOB_DIR: jobDir }, engine, spawner);
	return { ...engineEnvironment(environment, {}), TMPDIR: temporary };
}

/**
 * The environment of a Limen command that a job's end starts outside the job's scope: `limen group advance`, which a
 * team job that ended starts, and `limen criteria`, the runner of a done job's criteria (R-159). Without any transport
 * name, the job's Pi session or its Herdr pane and tab, a child would act as the finished job (claim its membership,
 * run it again, or wake its pane). The runner builds each command's environment from the allow-list again
 * (`criteriaEnvironment`), so none of it reaches a project's code.
 */
export function endedJobEnvironment(): NodeJS.ProcessEnv {
	const kept = without(process.env, (entry) => entry.kind === "transport");
	for (const name of ["PI_SESSION_ID", "HERDR_PANE_ID", "HERDR_TAB_ID"]) {
		delete kept[name];
	}
	return kept;
}

export type Ignored = { readonly name: string; readonly replacement: string };

/**
 * The `LIMEN_*` names in `env` that Limen does not read, a removed one or one it never had, each with what replaces it,
 * sorted by name. Transport names and test knobs are not listed.
 */
export function ignoredSettings(env: NodeJS.ProcessEnv = process.env): readonly Ignored[] {
	const ignored: Ignored[] = [];
	for (const name of Object.keys(env).sort()) {
		if (!name.startsWith("LIMEN_")) {
			continue;
		}
		const entry = ENTRIES.get(name);
		if (!entry) {
			ignored.push({ name, replacement: "nothing (not a Limen name)" });
		} else if (entry.kind === "removed") {
			ignored.push({ name, replacement: entry.replacement });
		}
	}
	return ignored;
}
