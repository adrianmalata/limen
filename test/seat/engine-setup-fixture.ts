// The fixture of root's install of the engine (seat/engine-setup.ts) for the tests that run it: a folder that counts as
// root's alone, with a password file, a project registry and the folders of the stores of logins, and a fake npm that
// unpacks Pi, the bridge and Claude Code into the staging tree, so a test gets the layout the install itself makes, and
// answers the install's question whether the research runner runs.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import type { EngineInput } from "../../seat/engine-setup.ts";
import type { Ran, Runner } from "../../seat/program.ts";
import { atomicRename } from "../../src/atomic-write.ts";
import { at, object, optional, string } from "../../src/boundary.ts";
import { BRIDGE, CLAUDE_CODE, PI } from "../../src/platform/engine-install.ts";
import { checkedJson, stringsByName } from "../checked-json.ts";
import { withEnvironment } from "../environment.ts";

/** The user and group ids the tests run with; the fixtures count them as root's, so the files they make are root's. */
export const UID = process.getuid?.() ?? 1000;
const GID = process.getgid?.() ?? 1000;
/**
 * The uid of the fixtures' agents' account: the test's own, the one other owner an ordinary account may give a file,
 * or nobody's when the tests run as root, so the account is never root's.
 */
export const AGENTS_UID = UID === 0 ? 65_534 : UID;
/**
 * The uid of the fixtures' research account, which must differ from the agents' and from root's (D-251 (8)): an
 * ordinary account cannot give a file to it, so the fixture's owner seam gives the test's own uid in its place.
 */
export const RESEARCH_UID = AGENTS_UID === 65_534 ? 65_533 : AGENTS_UID + 1;
const NOW = Date.parse("2026-12-01T12:00:00Z");

export type Fixture = {
	readonly dir: string;
	/** The install root the tool installs into, in place of /opt/limen-engine. */
	readonly root: string;
	/** The folder of the agents' stores of logins, in place of /var/lib/limen-engine-auth. */
	readonly stores: string;
	/** The folder of the research account's stores of logins, in place of /var/lib/limen-research-auth. */
	readonly researchStores: string;
	readonly passwd: string;
	/** A project of the agents' registry, with no running job until a test gives it one. */
	readonly project: string;
	/** Each path the tool gave an owner through the owner seam, with the uid it asked for, in order. */
	readonly owned: Array<readonly [string, number]>;
};

/**
 * A folder of the test, root's alone as far as the root-owned check goes (LIMEN_ROOT_UID, LIMEN_ROOT_TOP), holding a
 * password file with root's account, the agents' account, whose home has a registry that names one project, or with
 * `registry` false none, as on a seat where no project is registered yet, and the research account, the folder that
 * holds the folders of the stores of logins in place of /var/lib, and no install root yet.
 */
export async function fixture(t: TestContext, { registry = true } = {}): Promise<Fixture> {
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
	// Root's home and the research account's lie in the fixture, with no registry, since the running-job check reads
	// every home's.
	const accounts = [
		`root:x:0:0:root:${join(dir, "root")}:/bin/sh`,
		`agents:x:${AGENTS_UID}:${GID}::${home}:/bin/sh`,
		`research:x:${RESEARCH_UID}:${GID}::${join(dir, "research")}:/bin/sh`,
	];
	await writeFile(passwd, `${accounts.join("\n")}\n`);
	const lib = join(dir, "lib");
	await mkdir(lib);
	await chmod(lib, 0o755);
	return {
		dir,
		root: join(dir, "engine"),
		stores: join(lib, "limen-engine-auth"),
		researchStores: join(lib, "limen-research-auth"),
		passwd,
		project,
		owned: [],
	};
}

/** What the fake npm did, and what it answers: the latest Claude Code, and the integrity it gives each package. */
export type Npm = {
	readonly calls: string[][];
	/** The lockfile in the staging tree when `npm ci` ran, as text. */
	readonly ciLockfiles: string[];
	/** The package.json in the staging tree when `npm ci` ran, as text. */
	readonly ciManifests: string[];
	latest: string;
	integrity: Readonly<Record<string, string>>;
	/** The stderr of a run of npm that fails, for every run but `--version`. */
	fails?: string;
	/** Each `systemctl is-active` of the research runner's unit the tool ran (R-210, B16), apart from npm's calls. */
	readonly systemctl: string[][];
	/** What `systemctl is-active` answers: by default `inactive` with exit 4, a unit systemd does not hold (E-18). */
	active: Ran;
};

/** A fake npm whose latest Claude Code is `latest`, which gives Pi and the bridge their declared integrity. */
export function npmWith(latest: string): Npm {
	return {
		calls: [],
		ciLockfiles: [],
		ciManifests: [],
		latest,
		integrity: { [PI.package]: PI.integrity, [BRIDGE.package]: BRIDGE.integrity },
		systemctl: [],
		active: { status: 4, stdout: "inactive\n", stderr: "" },
	};
}

const ok = (stdout = ""): Ran => ({ status: 0, stdout, stderr: "" });

/** The file that Claude Code's `bin.claude` names in its npm package, as on the seat (D-199). */
export const CLAUDE_BIN = "bin/claude.exe";
/**
 * The text of Claude Code's placeholder at `CLAUDE_BIN`, which only its install script replaces and which exits 1 when
 * run (D-199); the tests never run it.
 */
export const PLACEHOLDER = "#!/bin/sh\necho 'reinstall without --ignore-scripts / --omit=optional' >&2\nexit 1\n";
/**
 * Claude Code's platform package for this host, which npm installs as an optional dependency of Claude Code: on the
 * seat `@anthropic-ai/claude-code-linux-x64`, the package name with Node's platform and CPU (D-199).
 */
export const NATIVE = `${CLAUDE_CODE.package}-${process.platform}-${process.arch}`;
/** The bytes of the native binary of Claude Code `version` that the fake npm unpacks; the tests never run it. */
export const nativeBytes = (version: string) => `native claude ${version} for ${process.platform} ${process.arch}\n`;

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

/**
 * A lockfile's version of each package below node_modules/, by its name, read by the validators of src/boundary.ts
 * (T-27 (2)); the entry of the tree itself, which names no version, is not read.
 */
function packageVersions(value: unknown, field: string): Record<string, string> {
	const place = at(field, "packages");
	const packages = [...object()(object()(value, field).get("packages"), place)];
	const version = (entry: unknown, key: string) =>
		string(object()(entry, at(place, key)).get("version"), at(at(place, key), "version"));
	return Object.fromEntries(
		packages
			.filter(([key]) => key.startsWith("node_modules/"))
			.map(([key, entry]) => [key.slice("node_modules/".length), version(entry, key)]),
	);
}

/** The versions in the lockfile of the tree `prefix`. */
function lockedVersions(prefix: string): Record<string, string> {
	const file = join(prefix, "package-lock.json");
	return checkedJson(file, readFileSync(file, "utf8"), packageVersions);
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
 * The runner of the tool: `systemctl is-active` answers `npm.active` (R-210, B16), and npm acts in the tree that
 * `--prefix` names: `ci` installs the lockfile's versions and records the pair of package.json and lockfile it met;
 * `install` of named packages installs them over the lockfile's and, with `--save-exact`, writes their exact versions
 * into package.json; each writes the lockfile.
 */
export function fakeNpm(npm: Npm): Runner {
	return (argv) => {
		if (argv[0] === "systemctl" && argv[1] === "is-active") {
			npm.systemctl.push([...argv]);
			return npm.active;
		}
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
				const manifest = checkedJson(manifestFile, readFileSync(manifestFile, "utf8"), object());
				const pinned = optional(stringsByName)(manifest.get("dependencies"), "dependencies");
				const dependencies = { ...pinned, ...given };
				writeFileSync(manifestFile, `${JSON.stringify({ ...Object.fromEntries(manifest), dependencies }, null, 2)}\n`);
			}
		}
		for (const [name, version] of Object.entries(versions)) {
			unpack(prefix, name, version);
		}
		writeFileSync(lockFile, lockfile(npm, versions));
		return ok();
	};
}

/**
 * The tool's input for the fixture `f`, run by root for the agents' account, with the fake npm `npm`. Its owner seam
 * records each path and the uid the tool asks for in `f.owned` and gives that uid only when the test runs as root,
 * else the test's own, the one other owner an ordinary account may give a file (R-209 Decision 4).
 */
export function input(f: Fixture, npm: Npm, args: readonly string[] = ["install", "--account", "agents"]): EngineInput {
	return {
		args,
		uid: UID,
		rootUid: UID,
		rootGid: GID,
		passwd: f.passwd,
		now: () => NOW,
		run: fakeNpm(npm),
		move: atomicRename,
		owner: (path, uid) => {
			f.owned.push([path, uid]);
			return UID === 0 ? uid : UID;
		},
		root: f.root,
		stores: f.stores,
		researchStores: f.researchStores,
	};
}
