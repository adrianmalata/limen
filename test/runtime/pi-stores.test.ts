// Pi 1.5.1's own stores, run from the vendored copy with no CLI, model or network (D-203), on read-only agent folders.
import assert from "node:assert/strict";
import {
	chmodSync,
	existsSync,
	lstatSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runEngine } from "../../seat/engine-setup.ts";
import { type EngineInstall, engineInstallAt, installedVersion } from "../../src/platform/engine-install.ts";
import { AUTH_STORE } from "../../src/platform/job-agent-folder.ts";
import { withEnvironment } from "../environment.ts";
import { fixture, input, npmWith } from "../seat/engine-setup-fixture.ts";

/** The vendor copy of Pi 1.5.1 (D-055): local and untracked, so a fresh clone has none. */
const VENDOR = fileURLToPath(new URL("../../adrian-rebuild/input/vendor", import.meta.url));
/** Pi's package in the vendor copy. */
const PI = join(VENDOR, "pi-coding-agent", "package");
/**
 * The npm packages that Pi's stores import, in npm's flat layout above Pi's copy, where the bare imports of Pi's ES
 * modules find them (R-144 Decision 1).
 */
const PACKAGES = join(VENDOR, "node_modules");
/** The packages of `PACKAGES` that Pi's package.json pins to one version each and its stores import. */
const PINNED = ["proper-lockfile", "cross-spawn"] as const;

/** Why a test of the vendored copy skips, naming the folder that is missing; false when both folders are there. */
function vendorSkip(): string | false {
	if (!existsSync(join(PI, "package.json"))) {
		return "no vendor copy of Pi at adrian-rebuild/input/vendor/pi-coding-agent; a fresh clone has none";
	}
	if (!existsSync(PACKAGES)) {
		return "no npm packages of Pi's stores at adrian-rebuild/input/vendor/node_modules; a fresh clone has none";
	}
	return false;
}

const VENDOR_SKIP = vendorSkip();
/**
 * Why a test of a read-only agent folder skips: as uid 0 the test writes a folder of mode 0555 all the same, so the
 * mode stands for nothing and the test would pass on nothing.
 */
const READ_ONLY_SKIP =
	VENDOR_SKIP ||
	(process.getuid?.() === 0 ? "run as uid 0, which writes a folder of mode 0555, so no folder is read-only" : false);

/** The mode of an agent folder that is not the agents' to write: read and enter for everyone, write for no one. */
const READ_ONLY = 0o555;

/**
 * The agent folders of the agents' account that root's install makes, each with the store of logins its `auth.json`
 * links to (D-202).
 */
const AGENT_FOLDERS = [
	{ name: "job agent folder", folder: "agentFolder", store: "agentStore" },
	{ name: "coordinator agent folder", folder: "coordinatorAgentFolder", store: "coordinatorAgentStore" },
] as const;

/** A provider no provider of Pi's is, and a login of the shape Pi's store keeps, with a placeholder key. */
const PROVIDER = "limen-test";
const LOGIN = { type: "api_key", key: "dummy-not-a-secret" } as const;

/**
 * The options of a call of Pi's store of logins. Without a signal, Pi's read returns its last data when the read fails
 * (`core/auth-storage.js`, `readLatestData`), so every call here passes one and a failure reaches the test.
 */
type Signalled = { readonly signal: AbortSignal };

/** The members of Pi's `core/auth-storage.js` that the tests call. */
type AuthStorageModule = {
	readonly AuthStorage: {
		create(authPath: string): {
			read(provider: string, options: Signalled): Promise<unknown>;
			modify(provider: string, change: () => unknown, options: Signalled): Promise<unknown>;
		};
	};
};
/** The member of Pi's `core/trust-manager.js` that the tests call. */
type TrustManagerModule = {
	readonly ProjectTrustStore: new (agentDir: string) => { get(cwd: string): boolean | null };
};
/** The member of Pi's `core/models-store.js` that the tests call. */
type ModelsStoreModule = {
	readonly FileModelsStore: new (path: string) => { read(provider: string): Promise<unknown> };
};
/** The member of Pi's `config.js` that the tests call: the path of its settings file in its agent folder. */
type ConfigModule = { readonly getSettingsPath: () => string };

/**
 * The module `path` of Pi's `dist/` in the vendor copy, with the members the caller names. Node loads it by its file
 * URL, so its bare imports resolve to `PACKAGES`; a member it lacks fails the test that calls it.
 */
async function piModule<T>(path: string): Promise<T> {
	return await import(pathToFileURL(join(PI, "dist", path)).href);
}

/**
 * Root's install in a fixture, made by the seat tool itself with the fake npm of its tests, so the agent folders, their
 * links and the stores are those the install makes (T-25); and the fixture's project, a folder for a working directory.
 */
async function installed(t: TestContext): Promise<{ readonly install: EngineInstall; readonly project: string }> {
	const f = await fixture(t);
	const run = await runEngine(input(f, npmWith("2.1.0")));
	assert.equal(run.code, 0, run.stderr);
	return { install: engineInstallAt(f.root, f.stores), project: f.project };
}

/**
 * Runs `work` while neither agent folder of `install` has its owner's write bit, then gives each its mode back, so the
 * fixture can be removed. On the seat both folders are root's, and the agents' account, which runs Pi, cannot write
 * them (A-094, D-202). A test runs as one account, which owns its fixture (R-143), so only a mode without the owner's
 * write bit stands for a folder that is not the agents' to write.
 */
async function readOnly<T>(install: EngineInstall, work: () => Promise<T>): Promise<T> {
	const kept = [install.agentFolder, install.coordinatorAgentFolder].map(
		(folder) => [folder, lstatSync(folder).mode & 0o7777] as const,
	);
	for (const [folder] of kept) {
		chmodSync(folder, READ_ONLY);
	}
	try {
		return await work();
	} finally {
		for (const [folder, mode] of kept) {
			chmodSync(folder, mode);
		}
	}
}

/** Each entry of `folder`: its name, and where it leads for a link or its kind and mode otherwise. */
function entries(folder: string): string[] {
	return readdirSync(folder)
		.sort()
		.map((name) => {
			const path = join(folder, name);
			const info = lstatSync(path);
			if (info.isSymbolicLink()) {
				return `${name} -> ${readlinkSync(path)}`;
			}
			return `${name} ${info.isDirectory() ? "folder" : "file"} ${(info.mode & 0o777).toString(8)}`;
		});
}

/** The `.lock` folders in `folder`, which proper-lockfile makes beside a file it locks and removes when it lets go. */
function locks(folder: string): string[] {
	return readdirSync(folder).filter((name) => name.endsWith(".lock"));
}

/** The versions that Pi's package.json pins its dependencies to, by name. */
function piPins(): Readonly<Record<string, string | undefined>> {
	const manifest: { dependencies: Record<string, string | undefined> } = JSON.parse(
		readFileSync(join(PI, "package.json"), "utf8"),
	);
	return manifest.dependencies;
}

// A copy of another version may lock otherwise than the seat's Pi, so a copy that is there but wrong fails, not skips.
test("the vendored proper-lockfile and cross-spawn are the versions that Pi's package.json pins", {
	skip: VENDOR_SKIP,
}, () => {
	const pins = piPins();
	const differ = PINNED.flatMap((name) => {
		const found = installedVersion(join(PACKAGES, name));
		const vendored = typeof found === "string" ? found : (found?.message ?? "missing");
		const pinned = pins[name] ?? "nothing";
		return vendored === pinned ? [] : [`${name}: Pi's package.json pins ${pinned}, the vendored copy is ${vendored}`];
	});
	assert.deepEqual(differ, []);
});

for (const { name, folder, store } of AGENT_FOLDERS) {
	// Pi locks its store at every read with a folder beside the file the link names, so the lock lies in the stores'
	// folder, which the agents' account writes, and nothing is written in the agent folder.
	test(`D-202: Pi's store of logins reads, saves a login and reads it back through the link in the read-only ${name}, and leaves no lock`, {
		skip: READ_ONLY_SKIP,
	}, async (t) => {
		const { install } = await installed(t);
		const { AuthStorage } = await piModule<AuthStorageModule>("core/auth-storage.js");
		const signal = new AbortController().signal;
		const seen = await readOnly(install, async () => {
			const before = entries(install[folder]);
			const storage = AuthStorage.create(join(install[folder], AUTH_STORE));
			const first = await storage.read(PROVIDER, { signal });
			await storage.modify(PROVIDER, () => LOGIN, { signal });
			const again = await storage.read(PROVIDER, { signal });
			return { before, first, again, after: entries(install[folder]) };
		});
		const saved: unknown = JSON.parse(readFileSync(install[store], "utf8"));
		assert.deepEqual(
			[seen.first, seen.again, saved, seen.after, [...locks(install[folder]), ...locks(install.stores)]],
			[undefined, LOGIN, { [PROVIDER]: LOGIN }, seen.before, []],
		);
	});
}

// The store as a plain file in the agent folder, as before R-143, puts the lock in the agent folder: the seat's failure,
// which shows that these tests see a write in a read-only agent folder.
test("D-202: a store of logins that is a plain file in the read-only job agent folder fails Pi's read with EACCES on its lock", {
	skip: READ_ONLY_SKIP,
}, async (t) => {
	const { install } = await installed(t);
	const plain = join(install.agentFolder, AUTH_STORE);
	rmSync(plain);
	writeFileSync(plain, "{}", { mode: 0o600 });
	const { AuthStorage } = await piModule<AuthStorageModule>("core/auth-storage.js");
	const signal = new AbortController().signal;
	await readOnly(install, async () => {
		await assert.rejects(AuthStorage.create(plain).read(PROVIDER, { signal }), {
			code: "EACCES",
			syscall: "mkdir",
			path: `${plain}.lock`,
		});
	});
});

// Pi reads its trust store, under a lock made in the agent folder, unless an override says what to trust; so a job
// passes --no-approve (R-147).
test("D-205: Pi's trust store of the read-only job agent folder throws EACCES on its lock at a read", {
	skip: READ_ONLY_SKIP,
}, async (t) => {
	const { install, project } = await installed(t);
	const { ProjectTrustStore } = await piModule<TrustManagerModule>("core/trust-manager.js");
	await readOnly(install, async () => {
		assert.throws(() => new ProjectTrustStore(install.agentFolder).get(project), {
			code: "EACCES",
			syscall: "mkdir",
			path: join(install.agentFolder, "trust.json.lock"),
		});
	});
});

// At each model refresh Pi makes and locks its models store in the agent folder, and pi-ai catches the failure (R-147
// Decision 1); pi-ai's packages are not vendored, so the test runs Pi's store alone.
test("R-147: Pi's models store in the read-only job agent folder rejects a read with EACCES and makes nothing there", {
	skip: READ_ONLY_SKIP,
}, async (t) => {
	const { install } = await installed(t);
	const { FileModelsStore } = await piModule<ModelsStoreModule>("core/models-store.js");
	const path = join(install.agentFolder, "models-store.json");
	await readOnly(install, async () => {
		const before = entries(install.agentFolder);
		await assert.rejects(new FileModelsStore(path).read(PROVIDER), { code: "EACCES", path });
		assert.deepEqual(entries(install.agentFolder), before);
	});
});

for (const { name, folder } of AGENT_FOLDERS) {
	// Pi locks its settings file at every start when the file is there (`core/settings-manager.js:155-158`), and in a
	// folder that is root's alone the lock would fail every start (R-147).
	test(`R-147: the ${name} that the install makes holds no settings file of Pi's, which Pi would lock at every start`, {
		skip: VENDOR_SKIP,
	}, async (t) => {
		const { install } = await installed(t);
		withEnvironment(t, { PI_CODING_AGENT_DIR: install[folder] });
		const { getSettingsPath } = await piModule<ConfigModule>("config.js");
		const settings = getSettingsPath();
		assert.deepEqual([dirname(settings), existsSync(settings)], [install[folder], false]);
	});
}
