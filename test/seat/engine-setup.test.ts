// seat/engine-setup.ts on fixtures: root's install of Pi, the bridge and Claude Code into a staging tree beside the
// install root, through a fake npm that the injected runner stands for, with Claude Code's native binary in place of its
// placeholder, the job's, the coordinator's and the research agent folders, the agents' stores of logins and, with
// --research, the research account's outside the tree, then the swap that keeps the tree before it.
import assert from "node:assert/strict";
import {
	chmodSync,
	existsSync,
	lstatSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	rmSync,
	type Stats,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { appendFile, chmod, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { runEngine } from "../../seat/engine-setup.ts";
import { atomicRename } from "../../src/atomic-write.ts";
import { withLock } from "../../src/lock.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { checkJobAgentFolder } from "../../src/platform/job-agent-folder.ts";
import { withEnvironment } from "../environment.ts";
import { writeRecord } from "../plant.ts";
import {
	AGENTS_UID,
	CLAUDE_BIN,
	type Fixture,
	fakeNpm,
	fixture,
	input,
	NATIVE,
	type Npm,
	nativeBytes,
	npmWith,
	PLACEHOLDER,
	RESEARCH_UID,
	UID,
} from "./engine-setup-fixture.ts";

const JOB = "2026-12-01-demo-1a2b3c4d";
/** The tool's words that name the fixture's research account beside its agents' account (D-251 (8)). */
const RESEARCH = ["install", "--account", "agents", "--research", "research"];
/** The usage that every usage error prints, which names both forms of the tool's words. */
const USAGE = "usage: node /opt/limen/seat/engine-setup.ts install --account <agents> [--research <research>]";

/**
 * Every path below `folder` with its kind and content, a link with its target, in order: what a test compares before
 * and after a run. A link is not followed, since the research agent folder's leads to no store until root names the
 * research account (D-251 (8)).
 */
function treeOf(folder: string): string[] {
	if (!existsSync(folder)) {
		return [];
	}
	const listed: string[] = [];
	const shown = (entry: string, info: Stats): string => {
		if (info.isDirectory()) {
			return `${entry}/`;
		}
		if (info.isSymbolicLink()) {
			return `${entry} -> ${readlinkSync(entry)}`;
		}
		return `${entry} ${(info.mode & 0o777).toString(8)} ${readFileSync(entry, "utf8")}`;
	};
	const walk = (path: string): void => {
		for (const name of readdirSync(path).sort()) {
			const entry = join(path, name);
			const info = lstatSync(entry);
			listed.push(shown(entry, info));
			if (info.isDirectory()) {
				walk(entry);
			}
		}
	};
	walk(folder);
	return listed;
}

/** The version that the package.json of `name` below the tree `root` names. */
function versionIn(root: string, name: string): string {
	const manifest: { version: string } = JSON.parse(
		readFileSync(join(root, "node_modules", name, "package.json"), "utf8"),
	);
	return manifest.version;
}

/** The words npm ran with, without its program, for each run but the probe of `--version`. */
const npmRuns = (npm: Npm) => npm.calls.filter((call) => call[1] !== "--version").map((call) => call.slice(1));

/** npm's words for the staging tree beside the install root `root`, as every run of the tool gives them. */
const flagsFor = (root: string) => ["--prefix", `${root}.new`, "--ignore-scripts", "--no-audit", "--no-fund"];

// A-025: no install script of a package runs as root; D-178 (3), (4): Pi and the bridge at their declared versions.
test("a first install runs npm install with --ignore-scripts and --save-exact of Pi and the bridge at their declared versions and Claude Code's latest", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const run = await runEngine(input(f, npm));
	assert.equal(run.code, 0, run.stderr);
	const packages = [
		`${PI.package}@${PI.version}`,
		`${BRIDGE.package}@${BRIDGE.version}`,
		`${CLAUDE_CODE.package}@latest`,
	];
	assert.deepEqual(npmRuns(npm), [["install", ...flagsFor(f.root), "--save-exact", ...packages]]);
});

// D-178 (3): npm writes the exact versions into package.json, so the pair a next run takes is npm's own.
test("a first install leaves in the tree's package.json the exact version of each package npm took", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const manifest = JSON.parse(readFileSync(join(f.root, "package.json"), "utf8"));
	assert.deepEqual(manifest.dependencies, {
		[PI.package]: PI.version,
		[BRIDGE.package]: BRIDGE.version,
		[CLAUDE_CODE.package]: "2.1.0",
	});
});

test("a first install swaps the staging tree into the install root and leaves no staging and no previous tree beside it", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	assert.deepEqual(
		[
			versionIn(f.root, PI.package),
			versionIn(f.root, BRIDGE.package),
			versionIn(f.root, CLAUDE_CODE.package),
			existsSync(`${f.root}.new`),
			existsSync(`${f.root}.previous`),
		],
		[PI.version, BRIDGE.version, "2.1.0", false, false],
	);
});

test("a first install prints the three versions it installed and that no tree was there before", async (t) => {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	const installed = `installed ${PI.package} ${PI.version}, ${BRIDGE.package} ${BRIDGE.version} and ${CLAUDE_CODE.package} 2.1.0 in ${f.root}`;
	assert.deepEqual(
		[run.stdout.includes(installed), run.stdout.split("\n").includes("no previous tree: this is the first install")],
		[true, true],
		run.stdout,
	);
});

// D-178 (3), (4): a next install holds every dependency by the lockfile and takes only the latest Claude Code, and it
// takes the installed tree's package.json and lockfile as the pair npm wrote.
test("a next install runs npm ci on the installed tree's package.json and lockfile, copied as a pair, then installs the latest Claude Code with --save-exact, both with --ignore-scripts", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const kept = ["package.json", "package-lock.json"].map((name) => readFileSync(join(f.root, name), "utf8"));
	npm.calls.length = 0;
	npm.latest = "2.2.0";
	const run = await runEngine(input(f, npm));
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(npmRuns(npm), [
		["ci", ...flagsFor(f.root)],
		["install", ...flagsFor(f.root), "--save-exact", `${CLAUDE_CODE.package}@latest`],
	]);
	assert.deepEqual([npm.ciManifests, npm.ciLockfiles], [[kept[0]], [kept[1]]]);
	assert.deepEqual([versionIn(f.root, CLAUDE_CODE.package), versionIn(f.root, PI.package)], ["2.2.0", PI.version]);
	assert.ok(run.stdout.includes(`${CLAUDE_CODE.package} 2.2.0`), run.stdout);
});

// Change 1 (f): the swap is two renames, and root renames the tree before it back by hand to return to it (Rollback).
test("each install keeps the one tree before it beside the install root, and names its place", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	for (const latest of ["2.1.0", "2.2.0", "2.3.0"]) {
		npm.latest = latest;
		const run = await runEngine(input(f, npm));
		assert.equal(run.code, 0, run.stderr);
	}
	const previous = `${f.root}.previous`;
	const beside = readdirSync(f.dir).filter((name) => name.startsWith("engine"));
	assert.deepEqual(
		[versionIn(f.root, CLAUDE_CODE.package), versionIn(previous, CLAUDE_CODE.package), beside.sort()],
		["2.3.0", "2.2.0", ["engine", "engine.previous"]],
	);
});

test("an install prints the place of the tree before it", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const run = await runEngine(input(f, npm));
	assert.ok(run.stdout.split("\n").includes(`previous tree: ${f.root}.previous`), run.stdout);
});

// D-178 (3): each package's integrity is checked against a hash declared in code (src/platform/engine-install.ts).
test("an integrity of Pi or the bridge in the lockfile other than the declared one exits 4 naming both, removes the staging tree and leaves the installed tree as it was", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = [...treeOf(f.root), ...treeOf(`${f.root}.previous`)];
	for (const name of [PI.package, BRIDGE.package]) {
		npm.integrity = { [PI.package]: PI.integrity, [BRIDGE.package]: BRIDGE.integrity, [name]: "sha512-other" };
		const run = await runEngine(input(f, npm));
		const declared = name === PI.package ? PI.integrity : BRIDGE.integrity;
		assert.deepEqual(
			[run.code, run.stderr.includes("sha512-other"), run.stderr.includes(declared), run.stderr.includes(name)],
			[4, true, true, true],
			run.stderr,
		);
		assert.deepEqual([...treeOf(f.root), ...treeOf(`${f.root}.previous`)], before);
		assert.equal(existsSync(`${f.root}.new`), false);
	}
});

test("a failed npm run exits 4 with what npm said, removes the staging tree and leaves the installed tree as it was", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	npm.fails = "npm error code ETARGET";
	const run = await runEngine(input(f, npm));
	assert.deepEqual([run.code, run.stderr.includes("npm error code ETARGET")], [4, true], run.stderr);
	assert.deepEqual(
		[treeOf(f.root), existsSync(`${f.root}.new`), existsSync(`${f.root}.previous`)],
		[before, false, false],
	);
});

/** A job of the fixture's project that its spawner, this process, still sets up: a running job to the check. */
const startJob = (f: Fixture) =>
	writeRecord(join(f.project, ".limen", "jobs", JOB), {
		state: "starting",
		spawnerPid: process.pid,
		label: "demo job",
	});

// D-008 (1): a job loads Pi's files as it runs, so the tree is not swapped under one.
test("a next install while a job runs is refused with exit 1, naming the job, before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	await startJob(f);
	npm.calls.length = 0;
	const run = await runEngine(input(f, npm));
	assert.deepEqual([run.code, npmRuns(npm), treeOf(f.root)], [1, [], before], run.stderr);
	assert.ok(run.stderr.split("\n").includes(`${f.project}  ${JOB}  demo job`), run.stderr);
	assert.ok(run.stdout.includes(`  ${f.project}: 1 running job`), run.stdout);
});

// R-210 B16, Decision 9: a research run loads Pi's files as it runs; the runner is a oneshot, so while it runs systemd
// prints activating and exits 3, and the printed state decides.
test("a next install while the research runner is active or activating is refused with exit 1, naming its unit, before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	for (const active of [
		{ status: 0, stdout: "active\n", stderr: "" },
		{ status: 3, stdout: "activating\n", stderr: "" },
	]) {
		npm.active = active;
		npm.calls.length = 0;
		npm.systemctl.length = 0;
		const run = await runEngine(input(f, npm));
		assert.deepEqual([run.code, npmRuns(npm), treeOf(f.root)], [1, [], before], run.stderr);
		assert.match(run.stderr, /refused: limen-research-run\.service is activ(e|ating), so a research run runs/);
		assert.deepEqual(npm.systemctl, [["systemctl", "is-active", "limen-research-run.service"]]);
	}
});

test("a next install goes on while the research runner is inactive or failed with exit 3, or inactive with exit 4, and asks again before the swap", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	for (const active of [
		{ status: 3, stdout: "inactive\n", stderr: "" },
		{ status: 3, stdout: "failed\n", stderr: "" },
		{ status: 4, stdout: "inactive\n", stderr: "" },
	]) {
		npm.active = active;
		npm.systemctl.length = 0;
		const run = await runEngine(input(f, npm));
		assert.equal(run.code, 0, run.stderr);
		assert.equal(npm.systemctl.length, 2);
	}
});

test("an is-active of the research runner that exits 1 ends a next install with exit 4 before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	npm.active = { status: 1, stdout: "", stderr: "Failed to connect to bus" };
	npm.calls.length = 0;
	const run = await runEngine(input(f, npm));
	assert.deepEqual([run.code, npmRuns(npm)], [4, []], run.stderr);
	assert.match(run.stderr, /systemctl is-active limen-research-run\.service failed: Failed to connect to bus/);
});

// No job runs before root's tree exists (R-127), and `limen init`, which registers a project,
// refuses without root's Pi, so a fresh seat has no project to check yet.
test("a first install, with no installed tree, runs where no project registry exists", async (t) => {
	const f = await fixture(t, { registry: false });
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual([run.code, existsSync(f.root)], [0, true], run.stderr);
});

test("a next install where no project registry exists refuses with exit 4, as a deployment does, and leaves the tree", async (t) => {
	const f = await fixture(t, { registry: false });
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	const run = await runEngine(input(f, npm));
	assert.deepEqual([run.code, treeOf(f.root)], [4, before], run.stderr);
	assert.match(run.stderr, /no project registry under any home directory/);
});

// D-008 (1): npm runs for minutes, so a job may start while the tree is built.
test("a job that starts while a next install builds stops the swap with exit 1, removes the staging tree and leaves the installed tree", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	// The runner is synchronous, so the job's record is written aside first and copied in while npm runs.
	const spare = join(f.dir, "spare", JOB);
	await writeRecord(spare, { state: "starting", spawnerPid: process.pid, label: "demo job" });
	const fake = fakeNpm(npm);
	const run = await runEngine({
		...input(f, npm),
		run: (argv, options) => {
			const ran = fake(argv, options);
			if (argv[1] === "install") {
				mkdirSync(join(f.project, ".limen", "jobs", JOB), { recursive: true });
				const record = readFileSync(join(spare, "record.json"), "utf8");
				writeFileSync(join(f.project, ".limen", "jobs", JOB, "record.json"), record);
			}
			return ran;
		},
	});
	assert.deepEqual([run.code, treeOf(f.root), existsSync(`${f.root}.new`)], [1, before, false], run.stderr);
	assert.ok(run.stderr.split("\n").includes(`${f.project}  ${JOB}  demo job`), run.stderr);
});

// A-018: a second run would remove the tree the first one builds.
test("a run while another run holds the install refuses with exit 4 naming it, runs no npm, and leaves the staging tree that run builds", async (t) => {
	const f = await fixture(t);
	const staging = `${f.root}.new`;
	await mkdir(staging);
	await writeFile(join(staging, "being-built"), "another run's tree\n");
	const npm = npmWith("2.1.0");
	const run = await withLock({ file: f.root }, () => runEngine(input(f, npm)));
	assert.deepEqual([run.code, npm.calls, existsSync(join(staging, "being-built"))], [4, [], true], run.stderr);
	assert.ok(run.stderr.includes(`pid ${process.pid}`), run.stderr);
});

test("a staging tree that a run which did not end left is removed when no run holds the install", async (t) => {
	const f = await fixture(t);
	const staging = `${f.root}.new`;
	await mkdir(staging);
	await writeFile(join(staging, "left"), "a run that did not end\n");
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual([run.code, existsSync(join(staging, "left"))], [0, false], run.stderr);
	assert.ok(run.stdout.split("\n").includes(`removed ${staging}, which a run that did not end left`), run.stdout);
});

// The install root is never left empty: a job started then would find no engine.
test("a failed rename of the staging tree into the install root puts the installed tree back, exits 4 and names both trees", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	npm.latest = "2.2.0";
	const staging = `${f.root}.new`;
	const busy = Object.assign(new Error(`EBUSY: resource busy or locked, rename '${staging}'`), { code: "EBUSY" });
	const run = await runEngine({
		...input(f, npm),
		move: (from, to) => (from === staging && to === f.root ? Promise.reject(busy) : atomicRename(from, to)),
	});
	assert.deepEqual([run.code, treeOf(f.root)], [4, before], run.stderr);
	assert.ok(
		run.stderr.includes(staging) && run.stderr.includes(`${f.root} holds the installed tree again`),
		run.stderr,
	);
});

// D-166, D-017, A-095, D-179 (3): the bridge takes Claude Code's path and its setting sources from this folder alone.
test("the job agent folder holds claude-bridge.json naming the installed Claude Code's claude entry with the project as its one settings source, and an empty auth.json, which a bridged spawn's check accepts", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root);
	const settings = JSON.parse(readFileSync(join(install.agentFolder, "claude-bridge.json"), "utf8"));
	assert.deepEqual(
		[settings, readFileSync(join(install.agentFolder, "auth.json"), "utf8")],
		[
			{ provider: { pathToClaudeCodeExecutable: join(install.claudeCode, CLAUDE_BIN), settingSources: ["project"] } },
			"{}\n",
		],
	);
	withEnvironment(t, { LIMEN_ENGINE_DIR: f.root });
	assert.doesNotThrow(() => checkJobAgentFolder(true));
});

// A-094, A-096, D-181 (4): the coordinator's Claude Code loads no project file, while a job's loads the project's.
test("the coordinator agent folder beside the job agent folder holds claude-bridge.json naming the installed Claude Code's claude entry with no settings source, and an empty auth.json", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root);
	const settings = JSON.parse(readFileSync(join(install.coordinatorAgentFolder, "claude-bridge.json"), "utf8"));
	assert.deepEqual(
		[
			install.coordinatorAgentFolder,
			readdirSync(install.coordinatorAgentFolder).sort(),
			settings,
			readFileSync(join(install.coordinatorAgentFolder, "auth.json"), "utf8"),
		],
		[
			join(f.root, "coordinator-agent"),
			["auth.json", "claude-bridge.json"],
			{ provider: { pathToClaudeCodeExecutable: join(install.claudeCode, CLAUDE_BIN), settingSources: [] } },
			"{}\n",
		],
	);
});

// D-255 (2): a research run works in no project checkout, so its Claude Code loads no settings file; every install
// makes the folder, so the research runner finds it whether or not root has named the research account yet.
test("every install, one without --research too, makes the research agent folder beside the coordinator's, holding claude-bridge.json naming the installed Claude Code's claude entry with no settings source, and auth.json", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root);
	const settings = JSON.parse(readFileSync(join(install.researchAgentFolder, "claude-bridge.json"), "utf8"));
	assert.deepEqual(
		[install.researchAgentFolder, readdirSync(install.researchAgentFolder).sort(), settings],
		[
			join(f.root, "research-agent"),
			["auth.json", "claude-bridge.json"],
			{ provider: { pathToClaudeCodeExecutable: join(install.claudeCode, CLAUDE_BIN), settingSources: [] } },
		],
	);
});

test("the job agent folder's settings name the project as Claude Code's one settings source and the coordinator agent folder's none", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root);
	const sources = (folder: string) =>
		JSON.parse(readFileSync(join(folder, "claude-bridge.json"), "utf8")).provider.settingSources;
	assert.deepEqual([sources(install.agentFolder), sources(install.coordinatorAgentFolder)], [["project"], []]);
});

// R-049 review round 2, note 2 (D-092): a Claude Code without a version would install, and every job would record its
// version as unavailable.
test("BAD_DATA: a Claude Code package whose package.json names no version ends the install with exit 4 naming the file, before the swap", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = treeOf(f.root);
	const fake = fakeNpm(npm);
	const run = await runEngine({
		...input(f, npm),
		run: (argv, options) => {
			const ran = fake(argv, options);
			const prefix = argv[argv.indexOf("--prefix") + 1];
			if (prefix !== undefined && argv[1] === "install") {
				const manifest = join(engineInstallAt(prefix).claudeCode, "package.json");
				writeFileSync(manifest, `${JSON.stringify({ name: CLAUDE_CODE.package, bin: { claude: CLAUDE_BIN } })}\n`);
			}
			return ran;
		},
	});
	const manifest = join(engineInstallAt(`${f.root}.new`).claudeCode, "package.json");
	assert.deepEqual(
		[
			run.code,
			run.stderr.includes(`${manifest}: version: expected a string`),
			treeOf(f.root),
			existsSync(`${f.root}.new`),
		],
		[4, true, before, false],
		run.stderr,
	);
});

// A-025: what a job runs is root's alone; the tool is the tree's only writer, so it sets and checks every entry. A link
// has no mode of its own, so only its owner counts.
test("every entry of the installed tree is owned by root, writable by neither group nor others and readable by everyone, the folders and files npm left open or closed included", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const open = treeOf(f.root).filter((line) => {
		const path = line.endsWith("/") ? line.slice(0, -1) : (line.split(" ")[0] ?? "");
		const info = lstatSync(path);
		return info.uid !== UID || (!info.isSymbolicLink() && (info.mode & 0o022) !== 0);
	});
	const install = engineInstallAt(f.root);
	assert.deepEqual(
		[
			open,
			lstatSync(join(install.pi, "dist")).mode & 0o777,
			lstatSync(join(install.claudeCode, CLAUDE_BIN)).mode & 0o777,
			lstatSync(join(install.bridge, "index.js")).mode & 0o777,
		],
		[[], 0o755, 0o755, 0o644],
	);
});

test("a folder above the staging tree that its group can write ends the install with exit 4 naming it, before the swap", async (t) => {
	const f = await fixture(t);
	await chmod(f.dir, 0o770);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual([run.code, existsSync(f.root), existsSync(`${f.root}.new`)], [4, false, false], run.stderr);
	assert.ok(run.stderr.includes(`${f.dir} is writable by its group or by others (mode 770)`), run.stderr);
});

// R-049's Risk 1: a Claude Code package of another layout ends the install, so no tree without an executable is installed.
test("a Claude Code package whose package.json has no claude entry in its bin ends the install with exit 4 naming the file", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const fake = fakeNpm(npm);
	const run = await runEngine({
		...input(f, npm),
		run: (argv, options) => {
			const ran = fake(argv, options);
			const prefix = argv[argv.indexOf("--prefix") + 1];
			if (prefix !== undefined && argv[1] === "install") {
				const manifest = join(engineInstallAt(prefix).claudeCode, "package.json");
				writeFileSync(manifest, `${JSON.stringify({ name: CLAUDE_CODE.package, version: "2.1.0", bin: "cli.js" })}\n`);
			}
			return ran;
		},
	});
	const manifest = join(engineInstallAt(`${f.root}.new`).claudeCode, "package.json");
	assert.deepEqual([run.code, run.stderr.includes(manifest), existsSync(f.root)], [4, true, false], run.stderr);
});

/** The file that Claude Code's `bin.claude` names in the installed tree: its bytes, its owner and its shared write bits. */
function placed(root: string): [string, number, number] {
	const file = join(engineInstallAt(root).claudeCode, CLAUDE_BIN);
	const info = lstatSync(file);
	return [readFileSync(file, "utf8"), info.uid, info.mode & 0o022];
}

// D-199: npm runs with --ignore-scripts, so Claude Code's install script, which puts the native binary in place of the
// placeholder, never runs as root; the tool puts it there, running no program of the packages.
test("D-199: after a first install and after a next one, the file that Claude Code's bin.claude names in the installed tree holds the bytes of the host's platform binary and is root's alone", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const first = await runEngine(input(f, npm));
	assert.equal(first.code, 0, first.stderr);
	const afterFirst = placed(f.root);
	npm.latest = "2.2.0";
	const next = await runEngine(input(f, npm));
	assert.equal(next.code, 0, next.stderr);
	assert.deepEqual(
		[afterFirst, placed(f.root)],
		[
			[nativeBytes("2.1.0"), UID, 0],
			[nativeBytes("2.2.0"), UID, 0],
		],
	);
});

// The binary is about 420 MB on the seat (D-199): a hard link gives it the second name without a copy.
test("in the installed tree the file that Claude Code's bin.claude names and the platform package's claude are one file with two names", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const [bin, binary] = [
		lstatSync(join(engineInstallAt(f.root).claudeCode, CLAUDE_BIN)),
		lstatSync(join(f.root, "node_modules", NATIVE, "claude")),
	];
	assert.deepEqual([bin.ino, bin.nlink, binary.nlink], [binary.ino, 2, 2]);
});

test("an install prints one line naming the native binary it placed and the file of Claude Code it placed it at", async (t) => {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	const line = `placed Claude Code's native binary ${NATIVE}/claude at ${CLAUDE_CODE.package}/${CLAUDE_BIN}, by a hard link`;
	assert.deepEqual(
		run.stdout.split("\n").filter((said) => said.startsWith("placed ")),
		[line],
		run.stdout,
	);
});

// D-199: another host, or a Claude Code release that renames its platform package or binary, keeps the Claude Code the
// seat has, never a tree with the placeholder (T-01).
test("a next install whose npm left no platform package for the host, or no binary in it, exits 4 naming the binary's expected path, removes the staging tree and leaves the installed tree as it was", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const before = [...treeOf(f.root), ...treeOf(`${f.root}.previous`)];
	const expected = join(`${f.root}.new`, "node_modules", NATIVE, "claude");
	for (const lost of [join(`${f.root}.new`, "node_modules", NATIVE), expected]) {
		const fake = fakeNpm(npm);
		const run = await runEngine({
			...input(f, npm),
			run: (argv, options) => {
				const ran = fake(argv, options);
				if (argv[1] === "install") {
					rmSync(lost, { recursive: true, force: true });
				}
				return ran;
			},
		});
		assert.deepEqual(
			[
				run.code,
				run.stderr.includes(`${expected}, is missing`),
				run.stderr.includes(`report it in a ticket; ${f.root} keeps the Claude Code it has`),
			],
			[4, true, true],
			run.stderr,
		);
		assert.deepEqual(
			[[...treeOf(f.root), ...treeOf(`${f.root}.previous`)], existsSync(`${f.root}.new`)],
			[before, false],
		);
	}
});

// A-025: root renames the link onto the name that bin.claude gives, so that name must stay in root's tree.
test("a Claude Code whose bin folder is a link out of the staging tree ends the install with exit 4 naming the file, and the file it leads to stays as it was", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const elsewhere = join(f.dir, "elsewhere");
	mkdirSync(elsewhere);
	writeFileSync(join(elsewhere, "claude.exe"), PLACEHOLDER);
	const fake = fakeNpm(npm);
	const run = await runEngine({
		...input(f, npm),
		run: (argv, options) => {
			const ran = fake(argv, options);
			const prefix = argv[argv.indexOf("--prefix") + 1];
			if (prefix !== undefined && argv[1] === "install") {
				const bin = join(engineInstallAt(prefix).claudeCode, "bin");
				rmSync(bin, { recursive: true });
				symlinkSync(elsewhere, bin);
			}
			return ran;
		},
	});
	const named = join(engineInstallAt(`${f.root}.new`).claudeCode, CLAUDE_BIN);
	assert.deepEqual(
		[
			run.code,
			run.stderr.includes(`${named}, which`),
			readdirSync(elsewhere),
			readFileSync(join(elsewhere, "claude.exe"), "utf8"),
			existsSync(f.root),
			existsSync(`${f.root}.new`),
		],
		[4, true, ["claude.exe"], PLACEHOLDER, false, false],
		run.stderr,
	);
});

test("an install by another account than root is refused with exit 1 before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const run = await runEngine({ ...input(f, npm), uid: UID + 1 });
	assert.deepEqual([run.code, npm.calls, existsSync(f.root)], [1, [], false], run.stderr);
	assert.match(run.stderr, /runs only as root/);
});

// D-202: the install makes the stores of logins for the account that runs the engine, which only root names.
test("any other words than install --account <name> exit 2 with the usage", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const words = [
		[],
		["install"],
		["install", "--now"],
		["install", "--account"],
		["install", "--account", "agents", "--now"],
		["install", "--account", "Agents!"],
	];
	const runs = await Promise.all(words.map((args) => runEngine(input(f, npm, args))));
	assert.deepEqual(
		runs.map((run) => [run.code, run.stderr.includes(USAGE)]),
		words.map(() => [2, true]),
	);
	assert.deepEqual([npm.calls, existsSync(f.root), existsSync(f.stores)], [[], false, false]);
});

// D-251 (8): the research account is the one more account root names, by the one flag after --account.
test("--research with no name, with a name that is no system account name, before --account or with words after it exits 2 with the usage, before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const words = [
		["install", "--account", "agents", "--research"],
		["install", "--account", "agents", "--research", "Research!"],
		["install", "--research", "research", "--account", "agents"],
		[...RESEARCH, "--now"],
	];
	const runs = await Promise.all(words.map((args) => runEngine(input(f, npm, args))));
	assert.deepEqual(
		runs.map((run) => [run.code, run.stderr.includes(USAGE)]),
		words.map(() => [2, true]),
	);
	assert.deepEqual([npm.calls, existsSync(f.root), existsSync(f.researchStores)], [[], false, false]);
});

// G2 B2c: a research run has an open network and its own Claude login and reaches neither the repos nor the agents'
// home, so the research account is neither root's nor the agents', by its name or its uid.
for (const { what, name, said } of [
	{ what: "root's account", name: "root", said: "refused: root has uid 0, root's; " },
	{
		what: "the agents' account",
		name: "agents",
		said: `refused: agents is the agents' account (agents, uid ${AGENTS_UID}); `,
	},
	{
		what: "an account with the agents' uid",
		name: "twin",
		said: `refused: twin is the agents' account (agents, uid ${AGENTS_UID}); `,
	},
	{
		what: "no account of the password file",
		name: "nobody-here",
		said: "refused: the account nobody-here does not exist",
	},
]) {
	test(`a --research that names ${what} is refused with exit 1 before npm runs`, async (t) => {
		const f = await fixture(t);
		await appendFile(f.passwd, `twin:x:${AGENTS_UID}:0::${join(f.dir, "twin")}:/bin/sh\n`);
		const npm = npmWith("2.1.0");
		const run = await runEngine(input(f, npm, ["install", "--account", "agents", "--research", name]));
		assert.deepEqual(
			[run.code, npm.calls, existsSync(f.root), existsSync(f.stores), existsSync(f.researchStores)],
			[1, [], false, false, false],
			run.stderr,
		);
		assert.ok(run.stderr.includes(said), run.stderr);
	});
}

test("a --research whose line in the password file holds no uid ends the install with exit 4 naming the file, before npm runs", async (t) => {
	const f = await fixture(t);
	await appendFile(f.passwd, `broken:x:none:0::${join(f.dir, "broken")}:/bin/sh\n`);
	const npm = npmWith("2.1.0");
	const run = await runEngine(input(f, npm, ["install", "--account", "agents", "--research", "broken"]));
	assert.deepEqual([run.code, npm.calls, existsSync(f.root)], [4, [], false], run.stderr);
	assert.ok(run.stderr.includes(`the line of broken in ${f.passwd} holds no uid`), run.stderr);
});

test("an --account that names no account of the password file is refused with exit 1 before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const run = await runEngine(input(f, npm, ["install", "--account", "nobody-here"]));
	assert.deepEqual([run.code, npm.calls, existsSync(f.root), existsSync(f.stores)], [1, [], false, false]);
	assert.ok(run.stderr.includes("the account nobody-here does not exist"), run.stderr);
});

test("an --account that names root's account is refused with exit 1 before npm runs", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	const run = await runEngine(input(f, npm, ["install", "--account", "root"]));
	assert.deepEqual([run.code, npm.calls, existsSync(f.root), existsSync(f.stores)], [1, [], false, false]);
	assert.match(run.stderr, /refused: root has uid 0, root's/);
});

// D-202: Pi 1.5.1 locks its store of logins at every read with a folder beside the file a link names, so the store
// lies where the agents' account writes, outside root's tree, which stays root's alone.
test("D-202: in each agent folder auth.json is a link, root's, to that folder's store of logins outside the tree, the research agent folder's to the research account's store", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root, f.stores, f.researchStores);
	const link = (folder: string) => {
		const path = join(folder, "auth.json");
		return [lstatSync(path).isSymbolicLink(), lstatSync(path).uid, readlinkSync(path)];
	};
	assert.deepEqual(
		[link(install.agentFolder), link(install.coordinatorAgentFolder), link(install.researchAgentFolder)],
		[
			[true, UID, join(f.stores, "pi-agent.json")],
			[true, UID, join(f.stores, "coordinator-agent.json")],
			[true, UID, join(f.researchStores, "research-agent.json")],
		],
	);
});

test("D-202: the folder of the stores of logins is the agents' account's with mode 0700, and each store is the account's with mode 0600, holding {}", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const shape = (path: string) => [lstatSync(path).uid, lstatSync(path).mode & 0o7777];
	assert.deepEqual(
		[
			shape(f.stores),
			readdirSync(f.stores).sort(),
			shape(join(f.stores, "pi-agent.json")),
			shape(join(f.stores, "coordinator-agent.json")),
			readFileSync(join(f.stores, "pi-agent.json"), "utf8"),
			readFileSync(join(f.stores, "coordinator-agent.json"), "utf8"),
		],
		[
			[AGENTS_UID, 0o700],
			["coordinator-agent.json", "pi-agent.json"],
			[AGENTS_UID, 0o600],
			[AGENTS_UID, 0o600],
			"{}\n",
			"{}\n",
		],
	);
});

// D-202: a store holds the logins Pi saved, which a next install must not lose.
test("a store of logins that is there already is kept as it is by the next install", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm))).code, 0);
	const store = join(f.stores, "coordinator-agent.json");
	writeFileSync(store, '{"other":{"type":"api_key","key":"dummy-not-a-secret"}}');
	chmodSync(store, 0o640);
	npm.latest = "2.2.0";
	const run = await runEngine(input(f, npm));
	assert.deepEqual(
		[run.code, readFileSync(store, "utf8"), lstatSync(store).mode & 0o7777],
		[0, '{"other":{"type":"api_key","key":"dummy-not-a-secret"}}', 0o640],
		run.stderr,
	);
});

test("a file where the folder of the stores of logins belongs ends the install with exit 4 naming it, before the swap", async (t) => {
	const f = await fixture(t);
	await writeFile(f.stores, "not a folder\n");
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual(
		[run.code, existsSync(f.root), existsSync(`${f.root}.new`), readFileSync(f.stores, "utf8")],
		[4, false, false, "not a folder\n"],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`${f.stores}, the folder of the stores of logins, is a file`), run.stderr);
});

test("an --account whose line in the password file holds no uid ends the install with exit 4 naming the file, before npm runs", async (t) => {
	const f = await fixture(t);
	await writeFile(f.passwd, `broken:x:none:0::${join(f.dir, "broken")}:/bin/sh\n`);
	const npm = npmWith("2.1.0");
	const run = await runEngine(input(f, npm, ["install", "--account", "broken"]));
	assert.deepEqual([run.code, npm.calls, existsSync(f.root)], [4, [], false], run.stderr);
	assert.ok(run.stderr.includes(`the line of broken in ${f.passwd} holds no uid`), run.stderr);
});

test("a folder above the stores of logins that others can write ends the install with exit 4 naming it, before the swap", async (t) => {
	const f = await fixture(t);
	const lib = dirname(f.stores);
	await chmod(lib, 0o777);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual(
		[run.code, existsSync(f.root), existsSync(`${f.root}.new`), existsSync(f.stores)],
		[4, false, false, false],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`${lib} is writable by its group or by others (mode 777)`), run.stderr);
});

/** The research agent folder's store of logins in the fixture `f`'s folder of the research account's stores. */
const researchStore = (f: Fixture) => join(f.researchStores, "research-agent.json");

// D-251 (8), D-202: the research account runs Pi with a login of its own, which Pi locks beside its store, so the
// store lies in a folder that account alone writes. The tests run as an ordinary account, which can give a file to no
// other uid, so they read the uid the tool asked for from the owner seam, and the owner itself only as root.
test("D-251: --research makes the research stores folder with mode 0700 and in it the research agent folder's store, {} with mode 0600, both given to the research account", async (t) => {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0"), RESEARCH));
	assert.equal(run.code, 0, run.stderr);
	const mode = (path: string) => lstatSync(path).mode & 0o7777;
	assert.deepEqual(
		[
			mode(f.researchStores),
			readdirSync(f.researchStores),
			mode(researchStore(f)),
			readFileSync(researchStore(f), "utf8"),
		],
		[0o700, ["research-agent.json"], 0o600, "{}\n"],
	);
	assert.deepEqual(f.owned, [
		[f.stores, AGENTS_UID],
		[join(f.stores, "pi-agent.json"), AGENTS_UID],
		[join(f.stores, "coordinator-agent.json"), AGENTS_UID],
		[f.researchStores, RESEARCH_UID],
		[researchStore(f), RESEARCH_UID],
	]);
	if (UID === 0) {
		assert.deepEqual([lstatSync(f.researchStores).uid, lstatSync(researchStore(f)).uid], [RESEARCH_UID, RESEARCH_UID]);
	}
});

test("an install with --research says the research stores folder and the store it made, a line each", async (t) => {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0"), RESEARCH));
	const lines = run.stdout.split("\n");
	assert.deepEqual(
		[
			lines.includes(`the stores of logins: ${f.researchStores}, research's with mode 0700`),
			lines.includes(`made ${researchStore(f)}, {} with mode 0600`),
		],
		[true, true],
		run.stdout,
	);
});

// D-202: the research store holds the login the owner gives the research account, which a next install must not lose.
test("a research store that is there already is kept as it is by the next install with --research", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm, RESEARCH))).code, 0);
	writeFileSync(researchStore(f), '{"other":{"type":"api_key","key":"dummy-not-a-secret"}}');
	chmodSync(researchStore(f), 0o640);
	npm.latest = "2.2.0";
	const run = await runEngine(input(f, npm, RESEARCH));
	assert.deepEqual(
		[run.code, readFileSync(researchStore(f), "utf8"), lstatSync(researchStore(f)).mode & 0o7777],
		[0, '{"other":{"type":"api_key","key":"dummy-not-a-secret"}}', 0o640],
		run.stderr,
	);
	assert.ok(run.stdout.split("\n").includes(`kept ${researchStore(f)} as it was`), run.stdout);
});

test("an install without --research makes no research stores folder and asks for no owner of the research account", async (t) => {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.deepEqual(
		[run.code, existsSync(f.researchStores), f.owned.some(([, uid]) => uid === RESEARCH_UID)],
		[0, false, false],
		run.stderr,
	);
});

test("an install without --research leaves a research stores folder that is there as it was", async (t) => {
	const f = await fixture(t);
	const npm = npmWith("2.1.0");
	assert.equal((await runEngine(input(f, npm, RESEARCH))).code, 0);
	chmodSync(f.researchStores, 0o750);
	chmodSync(researchStore(f), 0o640);
	const before = [lstatSync(f.researchStores).mode, ...treeOf(f.researchStores)];
	npm.latest = "2.2.0";
	const run = await runEngine(input(f, npm));
	assert.deepEqual(
		[run.code, lstatSync(f.researchStores).mode, ...treeOf(f.researchStores)],
		[0, ...before],
		run.stderr,
	);
});

test("with --research, a folder above the research stores folder that others can write ends the install with exit 4 naming it, before any store is made", async (t) => {
	const f = await fixture(t);
	const open = join(f.dir, "open");
	await mkdir(open);
	await chmod(open, 0o777);
	const researchStores = join(open, "limen-research-auth");
	const run = await runEngine({ ...input(f, npmWith("2.1.0"), RESEARCH), researchStores });
	assert.deepEqual(
		[run.code, existsSync(f.root), existsSync(`${f.root}.new`), existsSync(f.stores), existsSync(researchStores)],
		[4, false, false, false, false],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`${open} is writable by its group or by others (mode 777)`), run.stderr);
});

test("with --research, a file where the research stores folder belongs ends the install with exit 4 naming it, before the swap", async (t) => {
	const f = await fixture(t);
	await writeFile(f.researchStores, "not a folder\n");
	const run = await runEngine(input(f, npmWith("2.1.0"), RESEARCH));
	assert.deepEqual(
		[run.code, existsSync(f.root), existsSync(`${f.root}.new`), readFileSync(f.researchStores, "utf8")],
		[4, false, false, "not a folder\n"],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`${f.researchStores}, the folder of the stores of logins, is a file`), run.stderr);
});
