// seat/engine-setup.ts on fixtures: root's install of Pi, the bridge and Claude Code into a staging tree beside the
// install root, through a fake npm that the injected runner stands for, with Claude Code's native binary in place of its
// placeholder, the job's and the coordinator's agent folders and the agents' stores of logins outside the tree, then
// the swap that keeps the tree before it.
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
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { type EngineInput, runEngine } from "../../seat/engine-setup.ts";
import type { Ran, Runner } from "../../seat/program.ts";
import { atomicRename } from "../../src/atomic-write.ts";
import { withLock } from "../../src/lock.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { checkJobAgentFolder } from "../../src/platform/job-agent-folder.ts";
import { withEnvironment } from "../environment.ts";
import { writeRecord } from "../plant.ts";

/** The user and group ids the tests run with; the fixtures count them as root's, so the files they make are root's. */
const UID = process.getuid?.() ?? 1000;
const GID = process.getgid?.() ?? 1000;
/**
 * The uid of the fixtures' agents' account: the test's own, the one other owner an ordinary account may give a file,
 * or nobody's when the tests run as root, so the account is never root's.
 */
const AGENTS_UID = UID === 0 ? 65_534 : UID;
const NOW = Date.parse("2026-12-01T12:00:00Z");
const JOB = "2026-12-01-demo-1a2b3c4d";

type Fixture = {
	readonly dir: string;
	/** The install root the tool installs into, in place of /opt/limen-engine. */
	readonly root: string;
	/** The folder of the agents' stores of logins, in place of /var/lib/limen-engine-auth. */
	readonly stores: string;
	readonly passwd: string;
	/** A project of the agents' registry, with no running job until a test gives it one. */
	readonly project: string;
};

/**
 * A folder of the test, root's alone as far as the root-owned check goes (LIMEN_ROOT_UID, LIMEN_ROOT_TOP), holding a
 * password file with root's account and the agents' account, whose home has a registry that names one project, or with
 * `registry` false none, as on a seat where no project is registered yet, the folder that holds the stores of logins
 * in place of /var/lib, and no install root yet.
 */
async function fixture(t: TestContext, { registry = true } = {}): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-engine-tool-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_ROOT_UID: String(UID), LIMEN_ROOT_TOP: dir });
	const [home, project] = [join(dir, "agents"), join(dir, "project")];
	await mkdir(join(home, ".limen"), { recursive: true });
	await mkdir(join(project, ".limen", "jobs"), { recursive: true });
	if (registry) {
		await writeFile(join(home, ".limen", "projects"), `${project}\n`);
	}
	const passwd = join(dir, "passwd");
	// Root's home lies in the fixture, with no registry, since the running-job check reads every home's.
	const accounts = [`root:x:0:0:root:${join(dir, "root")}:/bin/sh`, `agents:x:${AGENTS_UID}:${GID}::${home}:/bin/sh`];
	await writeFile(passwd, `${accounts.join("\n")}\n`);
	const lib = join(dir, "lib");
	await mkdir(lib);
	await chmod(lib, 0o755);
	return { dir, root: join(dir, "engine"), stores: join(lib, "limen-engine-auth"), passwd, project };
}

/** What the fake npm did, and what it answers: the latest Claude Code, and the integrity it gives each package. */
type Npm = {
	readonly calls: string[][];
	/** The lockfile in the staging tree when `npm ci` ran, as text. */
	readonly ciLockfiles: string[];
	/** The package.json in the staging tree when `npm ci` ran, as text. */
	readonly ciManifests: string[];
	latest: string;
	integrity: Readonly<Record<string, string>>;
	/** The stderr of a run of npm that fails, for every run but `--version`. */
	fails?: string;
};

/** A fake npm whose latest Claude Code is `latest`, which gives Pi and the bridge their declared integrity. */
function npmWith(latest: string): Npm {
	return {
		calls: [],
		ciLockfiles: [],
		ciManifests: [],
		latest,
		integrity: { [PI.package]: PI.integrity, [BRIDGE.package]: BRIDGE.integrity },
	};
}

const ok = (stdout = ""): Ran => ({ status: 0, stdout, stderr: "" });

/** The file that Claude Code's `bin.claude` names in its npm package, as on the seat (D-199). */
const CLAUDE_BIN = "bin/claude.exe";
/**
 * The text of Claude Code's placeholder at `CLAUDE_BIN`, which only its install script replaces and which exits 1 when
 * run (D-199); the tests never run it.
 */
const PLACEHOLDER = "#!/bin/sh\necho 'reinstall without --ignore-scripts / --omit=optional' >&2\nexit 1\n";
/**
 * Claude Code's platform package for this host, which npm installs as an optional dependency of Claude Code: on the
 * seat `@anthropic-ai/claude-code-linux-x64`, the package name with Node's platform and CPU (D-199).
 */
const NATIVE = `${CLAUDE_CODE.package}-${process.platform}-${process.arch}`;
/** The bytes of the native binary of Claude Code `version` that the fake npm unpacks; the tests never run it. */
const nativeBytes = (version: string) => `native claude ${version} for ${process.platform} ${process.arch}\n`;

/**
 * Claude Code's platform package at `version` below the tree `prefix`, with its native binary `claude` at its top, as
 * npm unpacks it beside Claude Code, in a mode the tool must set right.
 */
function unpackNative(prefix: string, version: string): void {
	const folder = join(prefix, "node_modules", NATIVE);
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "package.json"), `${JSON.stringify({ name: NATIVE, version })}\n`);
	writeFileSync(join(folder, "claude"), nativeBytes(version));
	chmodSync(join(folder, "claude"), 0o777);
}

/**
 * The package `name` at `version` below the tree `prefix`, as npm unpacks it, with modes the umask or a tarball could
 * leave group- or others-writable, which the tool must set right: Pi with its CLI file, Claude Code with the placeholder
 * its `bin.claude` names and, as an optional dependency, its platform package for this host.
 */
function unpack(prefix: string, name: string, version: string): void {
	const folder = join(prefix, "node_modules", name);
	mkdirSync(folder, { recursive: true });
	const manifest: Record<string, unknown> = { name, version };
	if (name === PI.package) {
		manifest.bin = { pi: "dist/bundle/cli.js" };
		mkdirSync(join(folder, "dist", "bundle"), { recursive: true });
		writeFileSync(join(folder, "dist", "bundle", "cli.js"), "#!/usr/bin/env node\n");
		chmodSync(join(folder, "dist"), 0o777);
	}
	if (name === BRIDGE.package) {
		writeFileSync(join(folder, "index.js"), "export default function bridge() {}\n");
		chmodSync(join(folder, "index.js"), 0o600);
	}
	if (name === CLAUDE_CODE.package) {
		manifest.bin = { claude: CLAUDE_BIN };
		mkdirSync(join(folder, "bin"), { recursive: true });
		writeFileSync(join(folder, CLAUDE_BIN), PLACEHOLDER);
		chmodSync(join(folder, CLAUDE_BIN), 0o777);
		unpackNative(prefix, version);
	}
	writeFileSync(join(folder, "package.json"), `${JSON.stringify(manifest)}\n`);
	chmodSync(join(folder, "package.json"), 0o666);
}

/** The lockfile of `versions` (package name → version) as npm 7+ writes it, with each package's integrity. */
function lockfile(npm: Npm, versions: Readonly<Record<string, string>>): string {
	const packages: Record<string, unknown> = { "": { name: "limen-engine" } };
	for (const [name, version] of Object.entries(versions)) {
		packages[`node_modules/${name}`] = { version, integrity: npm.integrity[name] ?? `sha512-${name}@${version}` };
	}
	return `${JSON.stringify({ name: "limen-engine", lockfileVersion: 3, requires: true, packages })}\n`;
}

/** The versions in the lockfile of the tree `prefix`. */
function lockedVersions(prefix: string): Record<string, string> {
	const lock: { packages: Record<string, { version: string }> } = JSON.parse(
		readFileSync(join(prefix, "package-lock.json"), "utf8"),
	);
	return Object.fromEntries(
		Object.entries(lock.packages)
			.filter(([key]) => key.startsWith("node_modules/"))
			.map(([key, entry]) => [key.slice("node_modules/".length), entry.version]),
	);
}

/**
 * The packages `npm install` names after its flags, each as its name and the version it resolves to: an exact version
 * as given, and `latest` as the fake's latest Claude Code.
 */
function named(npm: Npm, words: readonly string[]): Record<string, string> {
	const specs = words.filter((word, index) => !word.startsWith("-") && words[index - 1] !== "--prefix");
	return Object.fromEntries(
		specs.map((spec) => {
			const at = spec.lastIndexOf("@");
			const version = spec.slice(at + 1);
			return [spec.slice(0, at), version === "latest" ? npm.latest : version];
		}),
	);
}

/**
 * The runner of the tool, as npm would act in the tree that `--prefix` names: `ci` installs the lockfile's versions
 * and records the pair of package.json and lockfile it met; `install` of named packages installs them over the
 * lockfile's and, with `--save-exact`, writes their exact versions into package.json; each writes the lockfile.
 */
function fakeNpm(npm: Npm): Runner {
	return (argv) => {
		npm.calls.push([...argv]);
		const [program, command, ...rest] = argv;
		if (program !== "npm") {
			return { status: null, stdout: "", stderr: "", error: `spawnSync ${program} ENOENT` };
		}
		if (command === "--version") {
			return ok("11.6.2\n");
		}
		if (npm.fails !== undefined) {
			return { status: 1, stdout: "", stderr: npm.fails };
		}
		const prefix = rest[rest.indexOf("--prefix") + 1] ?? "";
		const [manifestFile, lockFile] = [join(prefix, "package.json"), join(prefix, "package-lock.json")];
		let versions: Record<string, string>;
		if (command === "ci") {
			npm.ciManifests.push(readFileSync(manifestFile, "utf8"));
			npm.ciLockfiles.push(readFileSync(lockFile, "utf8"));
			versions = lockedVersions(prefix);
		} else {
			const given = named(npm, rest);
			versions = { ...(existsSync(lockFile) ? lockedVersions(prefix) : {}), ...given };
			if (rest.includes("--save-exact")) {
				const manifest: { dependencies?: Record<string, string> } = JSON.parse(readFileSync(manifestFile, "utf8"));
				const dependencies = { ...manifest.dependencies, ...given };
				writeFileSync(manifestFile, `${JSON.stringify({ ...manifest, dependencies }, null, 2)}\n`);
			}
		}
		for (const [name, version] of Object.entries(versions)) {
			unpack(prefix, name, version);
		}
		writeFileSync(lockFile, lockfile(npm, versions));
		return ok();
	};
}

/** The tool's input for the fixture `f`, run by root for the agents' account, with the fake npm `npm`. */
function input(f: Fixture, npm: Npm, args: readonly string[] = ["install", "--account", "agents"]): EngineInput {
	return {
		args,
		uid: UID,
		rootUid: UID,
		rootGid: GID,
		passwd: f.passwd,
		now: () => NOW,
		run: fakeNpm(npm),
		move: atomicRename,
		root: f.root,
		stores: f.stores,
	};
}

/** Every path below `folder` with its kind and content, in order: what a test compares before and after a run. */
function treeOf(folder: string): string[] {
	if (!existsSync(folder)) {
		return [];
	}
	const listed: string[] = [];
	const walk = (path: string): void => {
		for (const name of readdirSync(path).sort()) {
			const entry = join(path, name);
			const info = lstatSync(entry);
			listed.push(
				info.isDirectory() ? `${entry}/` : `${entry} ${(info.mode & 0o777).toString(8)} ${readFileSync(entry, "utf8")}`,
			);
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
	const usage = "usage: node /opt/limen/seat/engine-setup.ts install --account <agents>";
	assert.deepEqual(
		runs.map((run) => [run.code, run.stderr.includes(usage)]),
		words.map(() => [2, true]),
	);
	assert.deepEqual([npm.calls, existsSync(f.root), existsSync(f.stores)], [[], false, false]);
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
test("D-202: in each agent folder auth.json is a link, root's, to that folder's store of logins outside the tree", async (t) => {
	const f = await fixture(t);
	assert.equal((await runEngine(input(f, npmWith("2.1.0")))).code, 0);
	const install = engineInstallAt(f.root, f.stores);
	const link = (folder: string) => {
		const path = join(folder, "auth.json");
		return [lstatSync(path).isSymbolicLink(), lstatSync(path).uid, readlinkSync(path)];
	};
	assert.deepEqual(
		[link(install.agentFolder), link(install.coordinatorAgentFolder)],
		[
			[true, UID, join(f.stores, "pi-agent.json")],
			[true, UID, join(f.stores, "coordinator-agent.json")],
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
