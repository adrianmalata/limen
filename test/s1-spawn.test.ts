// S1 · Spawn, detached. A job gets its own worktree and branch from the base commit, its route from the routes file,
// the exact task bytes and an engine environment built from the allow-list, which its --prepare command gets too,
// without the caller's Herdr pane, Pi session, token or git credential helper; reading a running job leaves its index
// alone; a workspace job works in one child repository; each refusal leaves the shared snapshot identical (T-38 (4)).
// A worker's job is its ticket's, spawned by the ticket's number with the script as its lead (R-181).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { chmod, chown, mkdir, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, type TestContext, test } from "node:test";
import { ENVIRONMENT } from "../src/config.ts";
import { LEAD_HEADING } from "../src/job/spawning.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../src/platform/engine-install.ts";
import { readOutcome } from "./final-line.ts";
import {
	agentFolder,
	BRIDGED,
	CLAUDE_CODE_VERSION,
	claudeCodeIn,
	editRecord,
	engineInstallRoot,
	engineViews,
	folderWithPi,
	git,
	installedAs,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	lockReleased,
	PLANT_TASK,
	type Plant,
	plant,
	release,
	repository,
	republish,
	spawnJob,
	startedJob,
	switchModules,
	TICKET,
	waitJob,
	workspaceTicket,
	writeRoutes,
} from "./plant.ts";
import { snapshot } from "./snapshot.ts";

// The tests share one plant, and some compare its snapshots, so a job that ends done before such a test is waited for
// until the runner of its criteria, every worker's since R-181, released the job's lock (`lockReleased`).
let p: Plant;
before(async () => {
	p = await plant();
});
after(() => p.cleanup());

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
/** A worker spawn of the plant's ticket whose job would only say a word, for the checks that refuse it first. */
const NEVER = ["spawn", "worker", "F001", "--note", "say never"];

/**
 * A home folder below the plant that holds a bridge where `pi install` put it, in the account's own Pi folder, which
 * no job may load (R-127).
 */
async function homeWithBridge(): Promise<string> {
	const home = join(p.parent, "home-with-bridge");
	await mkdir(join(home, ".pi", "agent", "npm", "node_modules", "pi-claude-bridge"), { recursive: true });
	return home;
}

// The plant has no job yet, so the folder of job worktrees does not exist: a spawn that made it before its ticket
// check (before R-092) changed the snapshot. R-127: a job runs Pi and the bridge only from root's install, so a working
// pi on PATH and a bridge in the account's home meet neither check.
test("each spawn refusal exits with its class's code, names its cause and its own code, and leaves the snapshot identical", async (context) => {
	// A branch from the plant's first commit, before its ticket: a worker on it would start from a base without F001.
	git(p.root, "branch", "before-ticket", "HEAD~1");
	context.after(() => git(p.root, "branch", "-D", "before-ticket"));
	const [noCli, noBridge] = [
		await engineInstallRoot(p.parent, "engine-without-cli", ["cli"]),
		await engineInstallRoot(p.parent, "engine-without-bridge", ["bridge"]),
	];
	const withPi = `${await folderWithPi(p.parent, "own-pi")}:${p.env.PATH}`;
	// A-025: an extension in a folder that others can write is code the agents' account could swap (R-128).
	const shared = join(p.parent, "shared-extensions");
	await mkdir(shared);
	await chmod(shared, 0o777);
	const unsafe = join(shared, "entry.ts");
	await writeFile(unsafe, "export default () => {};\n", { mode: 0o644 });
	context.after(() => rm(shared, { recursive: true, force: true }));
	const clean = snapshot(p.root);
	const refusals: ReadonlyArray<readonly [readonly string[], string, number, string, Record<string, string>?]> = [
		[["worker", "F001", "--branch", "before-ticket"], TICKET, 1, "TICKET_NOT_AT_BASE"],
		[["coordinator", "work"], "coordinator", 1, "SPAWN_LEAD_ROLE"],
		[["worker", "F001"], engineInstallAt(noCli).piCli, 4, "ENGINE_MISSING", { LIMEN_ENGINE_DIR: noCli, PATH: withPi }],
		[["worker", "F001", "--extension", "missing.ts"], "missing.ts", 2, "BAD_EXTENSION"],
		[
			["worker", "F001", "--extension", unsafe],
			`${shared} is writable by its group or by others (mode 777)`,
			2,
			"BAD_EXTENSION",
		],
	];
	for (const [args, cause, status, code, env] of refusals) {
		const run = limen(p, ["spawn", ...args], env ? { env } : {});
		assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [status, code, clean], args.join(" "));
		assert.ok(run.stderr.includes(cause), `${args.join(" ")}: ${run.stderr}`);
	}
	await onBridge(async () => {
		const bridged = snapshot(p.root);
		const env = { LIMEN_ENGINE_DIR: noBridge, PATH: withPi, HOME: await homeWithBridge() };
		const run = limen(p, ["spawn", "worker", "F001"], { env });
		assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "BRIDGE_MISSING", bridged]);
		assert.ok(run.stderr.includes(engineInstallAt(noBridge).bridge), run.stderr);
	});
});

/**
 * Runs `body` with the worker's route of the plant's routes file on the Claude bridge, published, since no flag gives a
 * job its route (R-152), then puts the fixture's route back, which the plant's first commit holds.
 */
async function onBridge(body: () => void | Promise<void>): Promise<void> {
	await writeRoutes(p.root, { worker: BRIDGED });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	try {
		await body();
	} finally {
		await writeRoutes(p.root);
		await republish(p.root, p.env.LIMEN_COPY_ROOT);
	}
}

/** The names in the plant's folder of jobs, none while it does not exist. */
const plantJobs = () => {
	const folder = join(p.root, ".limen", "jobs");
	return existsSync(folder) ? readdirSync(folder).sort() : [];
};

// A-025, D-201: a spawn typed in the agents' shell runs on the account's own Node, which any job can replace, and its job
// would run Pi on that Node (`engineCommand`). The plant's knob stops the Node's walk at the Node's folder (R-142
// Decision 1); `/`, the top outside test mode, takes the walk up to a folder that the test account does not own. The uid
// accepted as root's stays the test account's, since the job agent folder's check comes first in a spawn.
test("ENGINE_UNSAFE: spawn exits 4 on a Node that is not root's alone, naming it and /usr/bin/node, makes no job folder and leaves the snapshot identical", (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root owns the folders above the Node");
		return;
	}
	const [clean, jobs] = [snapshot(p.root), plantJobs()];
	const run = limen(p, ["spawn", "worker", "F001", "--note", "say never"], { env: { LIMEN_NODE_TOP: "/" } });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			run.stderr.includes(`the Node that runs Limen, ${process.execPath}, is not root's alone: `),
			run.stderr.includes("Start Limen with root's Node, /usr/bin/node"),
			plantJobs(),
			snapshot(p.root),
		],
		[4, "ENGINE_UNSAFE", true, true, jobs, clean],
		run.stderr,
	);
});

test("limen spawn: a detached job runs in its own worktree from the base with its ticket's sections and the exact lead as its task, and a clean engine environment", async (t) => {
	const base = git(p.root, "rev-parse", "HEAD");
	const note = `block\ncommit\nsay all done\n\n\t'quoted' $HOME \`tick\``;
	const task = `${PLANT_TASK}\n\n${LEAD_HEADING}\n\n${note}\n`;
	const caller = {
		PI_SESSION_ID: "coord",
		PI_SESSION_FILE: join(p.parent, "coord.jsonl"),
		HERDR_ENV: "1",
		HERDR_PANE_ID: "p1",
		LIMEN_JOB_ID: "2026-10-08-f001-coordinator-1a2b3c4d",
	};
	const id = startedJob(limen(p, ["spawn", "worker", "F001", "--detached", "--note", note], { env: caller }));
	const dir = jobDir(p, id);
	const tree = jobRecord(p, id)?.worktree ?? "";
	assert.deepEqual([git(tree, "branch", "--show-current"), git(tree, "rev-parse", "HEAD")], [`limen/${id}`, base]);
	// `show` below reads the picture's link to the spawner job, `spawnedBy`, alone.
	await editRecord(dir, () => ({ spawner: null }));

	// Plain `git status` on stale stat data rewrites the index under the worker's own `git add`.
	// regression: 43c01cf
	const index = join(git(tree, "rev-parse", "--absolute-git-dir"), "index");
	await utimes(join(tree, "README.md"), new Date(0), new Date(0));
	const bytes = readFileSync(index);
	for (const read of [["status", "--all"], ["status"], ["show", id]]) {
		assert.equal(limen(p, read).status, 0, read.join(" "));
	}
	assert.deepEqual(readFileSync(index), bytes);

	await release(dir, t.signal);
	assert.deepEqual([waitJob(p, id), readFileSync(join(dir, "task.md"), "utf8")], ["done", task]);
	assert.equal(readFileSync(join(dir, "fake-task.txt"), "utf8"), task);
	const argv: string[] = json(join(dir, "fake-argv.json"));
	assert.ok(!argv.some((value) => value.includes("say all done")), "the task stays out of argv");
	const leak = /^(HERDR_|PI_SESSION_)/;
	const leaked = json(join(dir, "fake-env.json")).filter((name: string) => leak.test(name));
	assert.deepEqual(leaked, []);
	const commits = git(p.root, "rev-list", `${base}..limen/${id}`).split("\n");
	assert.equal(commits.length, 1);
	assert.deepEqual([git(p.root, "rev-parse", "HEAD"), git(p.root, "status", "--porcelain")], [base, ""]);
	const shown = limen(p, ["show", id]);
	assert.ok(shown.stdout.includes(commits[0]?.slice(0, 7) ?? "?"), shown.stdout);
	assert.ok(shown.stdout.includes("all done"), shown.stdout);
	assert.ok(shown.stdout.includes(`\n  spawned-by job ${caller.LIMEN_JOB_ID}\n`), shown.stdout);

	// A served model other than the requested one shows both; a turn copied from a parent session is not counted.
	const usage = { input: 1, output: 10, cacheRead: 100, cacheWrite: 1000 };
	const turn = (timestamp: string, model: string) =>
		JSON.stringify({ type: "message", timestamp, message: { role: "assistant", provider: "p", model, usage } });
	const now = new Date().toISOString();
	const turns = [turn("2020-01-01T00:00:00.000Z", "parent"), turn(now, "other"), turn(now, "other")];
	// The fake's own transcript holds its zero-token turn on the requested route, which would join the count (D-127).
	await rm(join(dir, "session", "fake.jsonl"));
	await writeFile(join(dir, "session", "turns.jsonl"), `${turns.join("\n")}\n`);
	const detail = limen(p, ["show", id]).stdout;
	assert.ok(detail.includes(`model served p/other · requested ${jobRecord(p, id)?.route.model}`), detail);
	assert.ok(detail.includes("tokens 2 turns · input 2 · output 20 · cache read 200 · cache write 2,000"), detail);
	// The next tests of this plant spawn workers, which a finished job with unlanded work refuses (A-001).
	const abandoned = limen(p, ["abandon", id]);
	assert.equal(abandoned.status, 0, abandoned.stderr);
});

/** The names of the plant's environment, which the list passes in the plant's test mode (R-087 (b)). */
const PLANT_NAMES = [
	"PATH",
	"HOME",
	"GIT_CONFIG_GLOBAL",
	"GIT_CONFIG_NOSYSTEM",
	"NODE_NO_WARNINGS",
	"NODE_OPTIONS",
	"LIMEN_TEST_MODE",
	"LIMEN_HOME",
	"LIMEN_HERDR",
	"LIMEN_HUNK",
	"LIMEN_START_READING",
	"LIMEN_START_POLL_MS",
	"LIMEN_STALL_TICK_MS",
	"LIMEN_CGROUP_ROOT",
	"LIMEN_CGROUP",
	"LIMEN_PROC_ROOT",
	"LIMEN_ENGINE_DIR",
	"LIMEN_ROOT_UID",
	"LIMEN_ROOT_TOP",
	"LIMEN_NODE_TOP",
	"LIMEN_COPY_ROOT",
];
/**
 * What Limen sets in the environment of a job whose route does not run the bridge isolated, the session marker of the
 * hook on main among them, and the transport names a job's engine gets (R-087 (a), R-048, D-208, R-156).
 */
const LIMEN_NAMES = [
	"DISABLE_UPDATES",
	"CLAUDE_CODE_DISABLE_AUTO_MEMORY",
	"GIT_CONFIG_COUNT",
	"GIT_CONFIG_KEY_0",
	"GIT_CONFIG_VALUE_0",
	"GIT_TERMINAL_PROMPT",
	"GIT_ASKPASS",
	"GH_CONFIG_DIR",
	"TMPDIR",
	"PI_CODING_AGENT_DIR",
	"LIMEN_SESSION",
	"LIMEN_JOB",
	"LIMEN_JOB_ID",
	"LIMEN_CONTEXT_ROOT",
];

// A-004 (T1): a coordinator's pane may hold a token for its own use; a job never sees it, nor LIMEN_COORDINATOR
// (A-061).
test("A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with only the list's names and Limen's, and its log names the dropped ones", async (t) => {
	const caller = { DEMO_API_TOKEN: "dummy-not-a-secret", LIMEN_COORDINATOR: "1" };
	const id = spawnJob(p, "say listed", [], { env: caller });
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, t.signal);
	const names: string[] = json(join(jobDir(p, id), "fake-env.json"));
	const dropped = jobFile(p, id, "log")
		.split("\n")
		.filter((line) => line.includes("] environment: "));
	// The tests' systemd-run is a shell script, and the shell exports PWD to the wrapper; systemd's own adds no name.
	assert.deepEqual(
		[names, dropped.map((line) => line.slice(line.indexOf("] ") + 2))],
		[
			[...PLANT_NAMES, ...LIMEN_NAMES, "PWD"].sort(),
			["environment: dropped 2 names of the spawner: DEMO_API_TOKEN, LIMEN_COORDINATOR"],
		],
	);
});

// E-4: jiti's transpile cache of the `-e` extensions sits in the temporary folder; a shared one lets a job change the
// code another process of the account loads.
test("E-4: a spawned job's own temporary folder, tmp in its job folder, exists with mode 0700, which only the account opens", async (t) => {
	const id = spawnJob(p, "say temporary");
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, t.signal);
	assert.equal(statSync(join(jobDir(p, id), "tmp")).mode & 0o777, 0o700);
});

/** The uid that `foreignSettings` gives the settings file when the test runs as root: nobody's. */
const NOBODY = 65_534;

/**
 * Makes the job agent folder `folder` with a claude-bridge.json that another uid owns, and returns that uid. Only root
 * can give away a file it makes; any other account links the file to one that root owns, and the check follows the
 * link, as the bridge reads the file the link names.
 */
async function foreignSettings(folder: string): Promise<number> {
	await agentFolder(folder, 0o755, null);
	const settings = join(folder, "claude-bridge.json");
	if (process.getuid?.() === 0) {
		await writeFile(settings, "{}\n");
		await chown(settings, NOBODY, NOBODY);
	} else {
		await symlink("/etc/passwd", settings);
	}
	return statSync(settings).uid;
}

/**
 * A new install root `name` below `parent` whose job agent folder `make` makes in place of a safe one, and the test
 * knob that names that root (src/platform/engine-install.ts).
 */
async function installWith(
	parent: string,
	name: string,
	make: (folder: string) => Promise<unknown>,
): Promise<Record<string, string>> {
	const root = await engineInstallRoot(parent, name, ["agent"]);
	await make(engineInstallAt(root).agentFolder);
	return { LIMEN_ENGINE_DIR: root };
}

// T-32 (3): a missing system requirement exits 4 naming it; D-166: a job agent folder the agents' account can write
// would let a job point the bridge at another program, and so would a settings file it can write (R-048 Decision 4).
test("JOB_AGENT_FOLDER: spawn exits 4 naming a job agent folder that is missing, no folder, not root's, writable by its group or others, or without claude-bridge.json, or whose claude-bridge.json is not root's or is writable by its group or others, and leaves the snapshot identical", async (context) => {
	const folders = join(p.parent, "agent-folders");
	await mkdir(folders);
	context.after(() => rm(folders, { recursive: true, force: true }));
	const uid = process.getuid?.() ?? 0;
	const foreignRoot = await engineInstallRoot(folders, "foreign-settings", ["agent"]);
	const foreignFolder = engineInstallAt(foreignRoot).agentFolder;
	const foreign = await foreignSettings(foreignFolder);
	// The settings file of `foreignSettings` by its real path, the part the check names: a link is resolved first.
	const foreignReal = realpathSync(join(foreignFolder, "claude-bridge.json"));
	const root = uid === 0 ? "root" : `uid ${uid}`;
	const alone = "is not root's alone:";
	const settings = (folder: string) => `holds claude-bridge.json, which ${alone} ${join(folder, "claude-bridge.json")}`;
	// Each cause follows the folder's name in the message; the shared check names the first part that fails (R-128).
	const cases: ReadonlyArray<readonly [Record<string, string>, (folder: string) => string]> = [
		[await installWith(folders, "missing", () => Promise.resolve()), () => "is missing"],
		[await installWith(folders, "file", (folder) => writeFile(folder, "")), () => "is no folder"],
		[
			{ LIMEN_ROOT_UID: String(uid + 1) },
			(folder) => `${alone} ${folder} is owned by uid ${uid}, not by uid ${uid + 1}`,
		],
		[
			await installWith(folders, "group", (folder) => agentFolder(folder, 0o775)),
			(folder) => `${alone} ${folder} is writable by its group or by others (mode 775)`,
		],
		[
			await installWith(folders, "others", (folder) => agentFolder(folder, 0o757)),
			(folder) => `${alone} ${folder} is writable by its group or by others (mode 757)`,
		],
		[
			await installWith(folders, "bare", (folder) => agentFolder(folder, 0o755, null)),
			() => "holds no claude-bridge.json",
		],
		[
			await installWith(folders, "settings-group", (folder) => agentFolder(folder, 0o755, 0o664)),
			(folder) => `${settings(folder)} is writable by its group or by others (mode 664)`,
		],
		[
			await installWith(folders, "settings-others", (folder) => agentFolder(folder, 0o755, 0o646)),
			(folder) => `${settings(folder)} is writable by its group or by others (mode 646)`,
		],
		[
			{ LIMEN_ENGINE_DIR: foreignRoot },
			() => `holds claude-bridge.json, which ${alone} ${foreignReal} is owned by uid ${foreign}, not by ${root}`,
		],
	];
	const clean = snapshot(p.root);
	for (const [env, causeOf] of cases) {
		const folder = engineInstallAt(env.LIMEN_ENGINE_DIR ?? p.env.LIMEN_ENGINE_DIR ?? "").agentFolder;
		const cause = causeOf(folder);
		const run = limen(p, NEVER, { env });
		assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "JOB_AGENT_FOLDER", clean], cause);
		assert.ok(run.stderr.includes(`job agent folder ${folder} ${cause}`), `${cause}: ${run.stderr}`);
	}
});

/**
 * A new install root `name` below `parent` whose job agent folder holds the bridge's settings `settings`, in place of
 * those root's seat tool writes, and the test knob that names that root.
 */
async function installWithSettings(
	parent: string,
	name: string,
	settings: (root: string) => unknown,
): Promise<Record<string, string>> {
	const root = await engineInstallRoot(parent, name, ["agent"]);
	await agentFolder(engineInstallAt(root).agentFolder, 0o755, 0o644, `${JSON.stringify(settings(root))}\n`);
	return { LIMEN_ENGINE_DIR: root };
}

/**
 * A new folder `name` below the plant for the install roots of one test, removed after it.
 */
async function bridgedFolders(context: TestContext, name: string): Promise<string> {
	const folders = join(p.parent, name);
	await mkdir(folders);
	context.after(() => rm(folders, { recursive: true, force: true }));
	return folders;
}

/** Spawns on a bridged route once per case, each with the install root `env` names, and checks the refusal. */
async function refusesBridged(cases: ReadonlyArray<readonly [Record<string, string>, string]>): Promise<void> {
	await onBridge(() => {
		const clean = snapshot(p.root);
		for (const [env, cause] of cases) {
			const folder = engineInstallAt(env.LIMEN_ENGINE_DIR ?? "").agentFolder;
			const run = limen(p, NEVER, { env });
			assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "JOB_AGENT_FOLDER", clean], cause);
			assert.ok(
				run.stderr.includes(`job agent folder ${folder} `) && run.stderr.includes(cause),
				`${cause}: ${run.stderr}`,
			);
		}
	});
}

// A-025: a folder above the job agent folder that another account can write lets it swap the folder.
test("JOB_AGENT_FOLDER: a spawn exits 4 naming a folder above the job agent folder that its group can write, and leaves the snapshot identical", async (context) => {
	const open = await engineInstallRoot(await bridgedFolders(context, "open-above-agent-folder"), "open");
	await chmod(open, 0o775);
	await refusesBridged([
		[{ LIMEN_ENGINE_DIR: open }, `is not root's alone: ${open} is writable by its group or by others (mode 775)`],
	]);
});

// D-017: the bridge runs the Claude Code that the file names, which must be there and be root's alone.
test("JOB_AGENT_FOLDER: a bridged spawn exits 4 naming a Claude Code executable that claude-bridge.json names when it is missing or another account's, and leaves the snapshot identical", async (context) => {
	const folders = await bridgedFolders(context, "claude-code-executables");
	const uid = process.getuid?.() ?? 0;
	const noClaude = await engineInstallRoot(folders, "no-claude");
	await rm(claudeCodeIn(noClaude));
	const foreignRoot = await engineInstallRoot(folders, "foreign-claude");
	const foreign = await foreignFile(claudeCodeIn(foreignRoot));
	const foreignReal = realpathSync(claudeCodeIn(foreignRoot));
	const root = uid === 0 ? "root" : `uid ${uid}`;
	const executable = (install: string) => `names Claude Code's executable ${claudeCodeIn(install)}`;
	await refusesBridged([
		[{ LIMEN_ENGINE_DIR: noClaude }, `${executable(noClaude)}, and ${claudeCodeIn(noClaude)} is missing`],
		[
			{ LIMEN_ENGINE_DIR: foreignRoot },
			`${executable(foreignRoot)}, which is not root's alone: ${foreignReal} is owned by uid ${foreign}, not by ${root}`,
		],
	]);
});

// A-095, D-179 (3): Claude Code under the bridge loads the agents' account's ~/.claude settings, which any job can
// write, unless the bridge's settings file limits its sources to the project.
test('JOB_AGENT_FOLDER: a bridged spawn exits 4 naming a claude-bridge.json whose provider.settingSources is not ["project"], and leaves the snapshot identical', async (context) => {
	const folders = await bridgedFolders(context, "setting-sources");
	const sources = (found: string) => `whose provider.settingSources is ${found} where ["project"] must be`;
	await refusesBridged([
		[
			await installWithSettings(folders, "no-sources", (install) => ({
				provider: { pathToClaudeCodeExecutable: claudeCodeIn(install) },
			})),
			sources("not set"),
		],
		[
			await installWithSettings(folders, "user-sources", (install) => ({
				provider: { pathToClaudeCodeExecutable: claudeCodeIn(install), settingSources: ["user", "project"] },
			})),
			sources('["user","project"]'),
		],
	]);
});

// T-32 (3): spawn refuses any other version of Pi or the bridge than the system requirements declare, naming both.
test("ENGINE_VERSION: spawn exits 4 when root's install holds another version of Pi, or of the bridge on a bridged route, naming both versions, and leaves the snapshot identical", async (context) => {
	const folders = join(p.parent, "old-engines");
	await mkdir(folders);
	context.after(() => rm(folders, { recursive: true, force: true }));
	const [oldPi, oldBridge] = [
		await engineInstallRoot(folders, "old-pi"),
		await engineInstallRoot(folders, "old-bridge"),
	];
	await installedAs(engineInstallAt(oldPi).pi, "1.4.0");
	await installedAs(engineInstallAt(oldBridge).bridge, "5.0.2");
	/** A spawn with the install root `root`, which must refuse naming the version `found` and the one `supported`. */
	const refusesVersion = (root: string, found: string, supported: string) => {
		const clean = snapshot(p.root);
		const run = limen(p, NEVER, { env: { LIMEN_ENGINE_DIR: root } });
		assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "ENGINE_VERSION", clean], run.stderr);
		assert.ok(run.stderr.includes(`is ${found}`) && run.stderr.includes(supported), run.stderr);
	};
	refusesVersion(oldPi, "1.4.0", PI.version);
	await onBridge(() => refusesVersion(oldBridge, "5.0.2", BRIDGE.version));
});

// D-178 (4): a job names the Pi, the bridge and the Claude Code it ran, from their package.json files.
test("a spawned job's record holds the versions of Pi, the bridge and Claude Code that root's install holds, read from their package.json files", async (t) => {
	const id = spawnJob(p, "say versions");
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, t.signal);
	assert.equal(
		jobRecord(p, id)?.versions,
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} ${CLAUDE_CODE_VERSION}\n`,
	);
});

/**
 * Makes `path` a file another account owns, and returns that account's uid: only root can give away a file it makes;
 * any other account links the file to one that root owns, which the check follows.
 */
async function foreignFile(path: string): Promise<number> {
	await rm(path, { force: true });
	if (process.getuid?.() === 0) {
		await writeFile(path, "#!/bin/sh\n");
		await chown(path, NOBODY, NOBODY);
	} else {
		await symlink("/etc/passwd", path);
	}
	return statSync(path).uid;
}

// A-025: root copies an extension folder by hand, and a copy that keeps owners leaves files the
// agents' account can rewrite in place below a folder only root writes.
test("BAD_EXTENSION: a spawn that selects a folder exits 2 naming a file below it that its group can write, or a link below it to a file another account owns, and leaves the snapshot identical", async (context) => {
	const uid = process.getuid?.() ?? 0;
	const selected = join(p.parent, "selected-folders");
	await mkdir(selected);
	await chmod(selected, 0o755);
	context.after(() => rm(selected, { recursive: true, force: true }));
	const [grouped, linked] = [join(selected, "grouped"), join(selected, "linked")];
	for (const folder of [grouped, linked, join(grouped, "src")]) {
		await mkdir(folder);
		await chmod(folder, 0o755);
	}
	const shared = join(grouped, "src", "index.ts");
	await writeFile(shared, "export default () => {};\n");
	await chmod(shared, 0o664);
	const foreign = await foreignFile(join(linked, "index.ts"));
	const foreignReal = realpathSync(join(linked, "index.ts"));
	const root = uid === 0 ? "root" : `uid ${uid}`;
	const cases: ReadonlyArray<readonly [string, string]> = [
		[grouped, `${shared} is writable by its group or by others (mode 664)`],
		[linked, `${foreignReal} is owned by uid ${foreign}, not by ${root}`],
	];
	const clean = snapshot(p.root);
	for (const [folder, cause] of cases) {
		const run = limen(p, [...NEVER, "--extension", folder]);
		assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [2, "BAD_EXTENSION", clean], run.stderr);
		assert.ok(run.stderr.includes(cause), `${cause}: ${run.stderr}`);
	}
});

// E-15: an isolated bridge forwards no AGENTS* file, so the job's context message carries the project's; the one value
// of `runsBridgeIsolated` decides both, so the model gets the file once (D-005).
test("D-005: a bridged job's model gets the project's AGENTS.md once, as the last part of its context message, and not from the bridge", async (context) => {
	const own = await plant();
	context.after(() => own.cleanup());
	const marker = "project-agents-marker";
	await writeFile(join(own.root, "AGENTS.md"), `# Project rules\n\n${marker}\n`);
	git(own.root, "add", "AGENTS.md");
	git(own.root, "commit", "-q", "-m", "project rules");
	await writeRoutes(own.root, { worker: BRIDGED });
	await republish(own.root, own.env.LIMEN_COPY_ROOT);
	const id = spawnJob(own, "say isolated");
	assert.equal(waitJob(own, id), "done");
	const [view] = engineViews(jobDir(own, id));
	const first = view?.messages[0]?.text.join("\n") ?? "";
	assert.deepEqual(
		[JSON.stringify(view).split(marker).length - 1, first.includes("## Project context (AGENTS.md)\n# Project rules")],
		[1, true],
	);
});

/** The transport names only a job's wrapper reads, which its engine never gets (src/config.ts). */
const WRAPPER_READS = Object.entries(ENVIRONMENT).flatMap(([name, entry]) =>
	entry.kind === "transport" && entry.reader === "wrapper" ? [name] : [],
);

// R-087 (c), review round 2 (G1): the prepare command is the project's code, as the engine's tools are, so the wrapper
// hands it the engine's environment; before, it ran with the wrapper's own, the spawner's Herdr pane included.
test("a spawn's --prepare command runs with its engine's environment: no Herdr name, no transport name only the wrapper reads, and the engine's LIMEN_JOB", () => {
	const recorded = join(p.parent, "prepare-names.json");
	const names = `require("node:fs").writeFileSync(${JSON.stringify(recorded)}, JSON.stringify(Object.keys(process.env)))`;
	const prepare = `${JSON.stringify(process.execPath)} -e ${JSON.stringify(names)}`;
	const id = spawnJob(p, "say prepared", ["--prepare", prepare], { env: { HERDR_ENV: "1", HERDR_PANE_ID: "p1" } });
	assert.equal(waitJob(p, id), "done");
	const got: string[] = json(recorded);
	assert.deepEqual(
		[got.filter((name) => name.startsWith("HERDR_") || WRAPPER_READS.includes(name)), got.includes("LIMEN_JOB")],
		[[], true],
		got.join(", "),
	);
});

// A-004 (T1): git reads Limen's empty credential.helper after every configuration file, the repository's own too.
test("A-004: a job's git credential fill gets no password from a URL-scoped helper in the repository's own .git/config, and fails without asking", (context) => {
	const key = "credential.https://github.com.helper";
	git(p.root, "config", key, "!f() { echo username=agents; echo password=dummy-not-a-secret; }; f");
	context.after(() => git(p.root, "config", "--unset", key));
	const id = spawnJob(p, "credential");
	assert.equal(waitJob(p, id), "done");
	const fill = json(join(jobDir(p, id), "fake-credential.json"));
	assert.deepEqual(
		[
			fill.status === 0,
			fill.signal,
			fill.stdout.includes("password="),
			fill.stderr.includes("terminal prompts disabled"),
		],
		[false, null, false, true],
		fill.stderr,
	);
});

// A-004 (T1): git asks an askpass program before it reads GIT_TERMINAL_PROMPT, and a configuration file can name one;
// Limen's empty GIT_ASKPASS is set, so git skips core.askPass and SSH_ASKPASS.
test("A-004: a job's git credential fill gets no password from a core.askPass program in the repository's own .git/config, which never runs", async (context) => {
	const ran = join(p.parent, "askpass-ran");
	const program = join(p.parent, "askpass");
	await writeFile(program, `#!/bin/sh\n: > ${JSON.stringify(ran)}\necho dummy-not-a-secret\n`, { mode: 0o755 });
	git(p.root, "config", "core.askPass", program);
	context.after(() => git(p.root, "config", "--unset", "core.askPass"));
	const id = spawnJob(p, "credential");
	assert.equal(waitJob(p, id), "done");
	const fill = json(join(jobDir(p, id), "fake-credential.json"));
	assert.deepEqual([fill.stdout.includes("password="), existsSync(ran)], [false, false], fill.stderr);
});

test("a detached spawn says to end the turn, then ends with the golden final line, whose ids.job names its job folder", () => {
	const before = new Set(readdirSync(join(p.root, ".limen/jobs")));
	const run = limen(p, ["spawn", "worker", "F001", "--note", "say golden"]);
	assert.equal(run.status, 0, run.stderr);
	const made = readdirSync(join(p.root, ".limen/jobs")).filter((name) => !before.has(name));
	assert.equal(made.length, 1, made.join(", "));
	assert.equal(readOutcome(run).ids?.job, made[0]);
	// The raw lines, not a re-serialised object, so the key order counts; the sentence is text before the line (D-046).
	const golden = `{"class":"ok","code":null,"next":null,"ids":{"job":"${made[0]}"}}`;
	const lines = run.stdout.trimEnd().split("\n").slice(-2);
	assert.deepEqual(lines, ["End your turn; Limen wakes you when the job ends.", golden]);
	assert.equal(waitJob(p, made[0] ?? ""), "done");
});

// D-061 (3): the wrapper prints a command's text at its end, so spawn no longer prints the id before the worktree
// exists; the text names the job once, after its start line, and the final line carries it in ids.job.
test("a spawn prints no early id line: its id is one line of text, after the start line and before the sentence", () => {
	const run = limen(p, ["spawn", "worker", "F001", "--note", "say once"]);
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	const lines = run.stdout.trimEnd().split("\n");
	assert.deepEqual(
		[lines.filter((line) => line === id).length, lines.at(-4), lines.at(-3)],
		[1, `started ${jobRecord(p, id)?.label}`, id],
	);
	assert.equal(waitJob(p, id), "done");
});

test("a workspace job works in one child repository", async () => {
	const workspace = join(p.parent, "workspace");
	await Promise.all(["api", "web"].map((name) => repository(join(workspace, name))));
	await switchModules(workspace, ["workspace"]);
	await writeRoutes(workspace);
	await workspaceTicket(p, workspace);
	// A workspace has no published main, so only the fixture gives it a copy, which holds its switches, its routes and
	// the files its job's message reads (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	assert.equal(limen(p, ["workspace", "init"], { cwd: workspace }).status, 0);
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "commit", ["--repo", "api"], { cwd: workspace });
	assert.equal(waitJob(p, id, { cwd: workspace }), "done");
	assert.equal(jobRecord(p, id, { cwd: workspace })?.repo, "api");
	assert.match(limen(p, ["show", id], { cwd: workspace }).stdout, /\n {2}spawned-by user \S+, parent .+ \(pid \d+\)\n/);
	assert.equal(git(join(workspace, "api"), "rev-list", "--count", `main..limen/${id}`), "1");
	assert.equal(git(join(workspace, "web"), "branch", "--list", `limen/${id}`), "");
});
