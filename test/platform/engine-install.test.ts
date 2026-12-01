// src/platform/engine-install.ts: the paths of root's install of the engine, at the constant and under the test knob.
import assert from "node:assert/strict";
import { test } from "node:test";
import { engineInstall } from "../../src/platform/engine-install.ts";
import { BRIDGE, PI } from "../../src/platform/requirements.ts";
import { withEnvironment } from "../environment.ts";

/** The paths below the install root `root`, as R-127's ticket names them. */
function pathsBelow(root: string) {
	return {
		root,
		piCli: `${root}/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`,
		bridge: `${root}/node_modules/@vanillagreen/pi-claude-bridge`,
		agentFolder: `${root}/pi-agent`,
	};
}

// T-03: a test knob is read only in test mode, so a spawner's environment that holds one changes nothing on the seat.
test("the install is /opt/limen-engine with Pi's CLI file, the bridge's folder and the job agent folder below it, also when LIMEN_ENGINE_DIR is set outside test mode", (t) => {
	withEnvironment(t, { LIMEN_TEST_MODE: "0", LIMEN_ENGINE_DIR: "/elsewhere" });
	assert.deepEqual(engineInstall(), pathsBelow("/opt/limen-engine"));
});

test("in test mode LIMEN_ENGINE_DIR names the folder in place of /opt/limen-engine, with the same paths below it", (t) => {
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine" });
	assert.deepEqual(engineInstall(), pathsBelow("/fixture/engine"));
});

// npm installs a package into the folder of its name below node_modules, so a renamed package is a moved path.
test("Pi's CLI file and the bridge's folder lie in the folders of the packages that the system requirements declare", (t) => {
	withEnvironment(t, { LIMEN_ENGINE_DIR: "/fixture/engine" });
	const { piCli, bridge } = engineInstall();
	assert.deepEqual(
		[piCli.startsWith(`/fixture/engine/node_modules/${PI.package}/`), bridge],
		[true, `/fixture/engine/node_modules/${BRIDGE.package}`],
	);
});
