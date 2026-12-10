// src/platform/job-agent-folder.ts: the one link of each agent folder that may lead outside root's alone.
import assert from "node:assert/strict";
import test from "node:test";
import { engineInstallAt } from "../../src/platform/engine-install.ts";
import { storeLinks } from "../../src/platform/job-agent-folder.ts";

// D-202: Pi locks its store of logins at every read, so each agent folder's store is the file of the account that runs
// Pi from it: the agents' for the job's and the coordinator's, the research account's for the research agent folder's.
test("D-202: in each agent folder only auth.json may lead outside root's alone, and only to that folder's own store of logins", () => {
	const install = engineInstallAt("/opt/limen-engine", "/var/lib/limen-engine-auth", "/var/lib/limen-research-auth");
	assert.deepEqual(
		[...storeLinks(install)],
		[
			["/opt/limen-engine/pi-agent/auth.json", "/var/lib/limen-engine-auth/pi-agent.json"],
			["/opt/limen-engine/coordinator-agent/auth.json", "/var/lib/limen-engine-auth/coordinator-agent.json"],
			["/opt/limen-engine/research-agent/auth.json", "/var/lib/limen-research-auth/research-agent.json"],
		],
	);
});
