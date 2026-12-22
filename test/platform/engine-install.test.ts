// src/platform/engine-install.ts: the packages of root's install of the engine, the paths below it and of the agents' and
// the research account's stores of logins at the constants and under the test knob, and the version an installed
// package's package.json names.
import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	BRIDGE,
	engineInstall,
	engineInstallAt,
	installedVersion,
	PI,
	rootNode,
} from "../../src/platform/engine-install.ts";
import { withEnvironment } from "../environment.ts";

/**
 * The paths below the install root `root`, written out with the package names, so a renamed package shows as a moved
 * path here (T-25 (1)), the agents' stores of logins in the folder `stores` and the research account's in the folder
 * `researchStores`, each named after its agent folder.
 */
function pathsBelow(root: string, stores: string, researchStores: string) {
	return {
		root,
		pi: `${root}/node_modules/@earendil-works/pi-coding-agent`,
		piCli: `${root}/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`,
		bridge: `${root}/node_modules/@vanillagreen/pi-claude-bridge`,
		claudeCode: `${root}/node_modules/@anthropic-ai/claude-code`,
		agentFolder: `${root}/pi-agent`,
		coordinatorAgentFolder: `${root}/coordinator-agent`,
		researchAgentFolder: `${root}/research-agent`,
		stores,
		agentStore: `${stores}/pi-agent.json`,
		coordinatorAgentStore: `${stores}/coordinator-agent.json`,
		researchStores,
		researchAgentStore: `${researchStores}/research-agent.json`,
	};
}

// T-03: a test knob is read only in test mode, so a spawner's environment that holds one changes nothing on the seat.
// D-202: Pi locks its store of logins beside it at every read, so the stores lie outside root's tree; D-251 (8): the
// research account's lie in a folder of its own, since the agents' folder is the agents' account's alone.
test("the install is /opt/limen-engine with the packages of Pi, the bridge and Claude Code and the job's, the coordinator's and the research agent folders below it, the agents' stores of logins in /var/lib/limen-engine-auth and the research account's in /var/lib/limen-research-auth, also when LIMEN_ENGINE_DIR is set outside test mode", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_ENGINE_DIR: "/elsewhere" });
	assert.deepEqual(
		engineInstall(),
		pathsBelow("/opt/limen-engine", "/var/lib/limen-engine-auth", "/var/lib/limen-research-auth"),
	);
});

test("in test mode LIMEN_ENGINE_DIR names the folder in place of /opt/limen-engine, with the same paths below it and both folders of stores of logins beside it", (t) => {
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine" });
	assert.deepEqual(
		engineInstall(),
		pathsBelow("/fixture/engine", "/fixture/engine-auth", "/fixture/engine-research-auth"),
	);
});

test("an install laid out below another root, as the staging tree, keeps both folders of stores of logins it is given", () => {
	assert.deepEqual(
		engineInstallAt("/opt/limen-engine.new", "/var/lib/limen-engine-auth", "/var/lib/limen-research-auth"),
		pathsBelow("/opt/limen-engine.new", "/var/lib/limen-engine-auth", "/var/lib/limen-research-auth"),
	);
});

// T-03, D-201: the coordinator runs only on root's Node, so a variable of the owner's shell chooses no other one.
test("root's Node is /usr/bin/node also when LIMEN_ROOT_NODE is set outside test mode, and in test mode the program it names", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_ROOT_NODE: "/elsewhere/node" });
	const outside = rootNode();
	process.env.LIMEN_TEST_MODE = "1";
	assert.deepEqual([outside, rootNode()], ["/usr/bin/node", "/elsewhere/node"]);
});

// T-32 (3), D-178 (3): the seat tool checks each tarball against the hash npm's registry gave for the declared version.
test("Pi and the bridge are declared with their supported versions and the integrity of those versions' tarballs", () => {
	assert.deepEqual(
		[PI.version, PI.integrity.startsWith("sha512-"), BRIDGE.version, BRIDGE.integrity.startsWith("sha512-")],
		["1.11.0", true, "5.0.3", true],
	);
});

/** A folder in the OS temporary folder, removed after the test. */
async function folder(t: TestContext): Promise<string> {
	const made = await mkdtemp(join(tmpdir(), "limen-engine-install-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	return made;
}

/** A package folder `name` below `parent` whose package.json holds `text`. */
async function packageWith(parent: string, name: string, text: string): Promise<string> {
	const made = join(parent, name);
	await mkdir(made);
	await writeFile(join(made, "package.json"), text);
	await chmod(join(made, "package.json"), 0o644);
	return made;
}

// D-178 (4): a version is read from the installed package.json, so no process starts for it.
test("an installed package's version is the version field of its package.json, and a missing package.json or package folder is no version", async (t) => {
	const made = await folder(t);
	const pi = await packageWith(made, "pi", `${JSON.stringify({ name: PI.package, version: "1.4.0" })}\n`);
	const bare = join(made, "bare");
	await mkdir(bare);
	assert.deepEqual(
		[installedVersion(pi), installedVersion(bare), installedVersion(join(made, "gone"))],
		["1.4.0", undefined, undefined],
	);
});

test("BAD_DATA: a package.json that is no JSON object with a version string is a typed error naming the file and the field", async (t) => {
	const made = await folder(t);
	const broken = await packageWith(made, "broken", `${JSON.stringify({ name: PI.package, version: 151 })}\n`);
	const read = installedVersion(broken);
	assert.ok(read instanceof LimenError, String(read));
	assert.deepEqual(
		[read.class, read.code, read.message.startsWith(`${join(broken, "package.json")}: version: expected a string`)],
		["environment", "BAD_DATA", true],
		read.message,
	);
});
