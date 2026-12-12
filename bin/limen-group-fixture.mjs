#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PLANT_LIMITS } from "../src/project/limits.ts";
import { COPY_INSTALL, projectName } from "../src/project/published-copy.ts";
import { PLANT_ROUTES } from "../src/project/routes.ts";
import { initProject } from "../src/project/setup.ts";
import { COORDINATOR_START } from "../src/runtime/coordinator-registration.ts";

// The disposable project of a group's proof on the seat (R-208 Decision 4): a ticket, its acceptance test, and the
// owner files a group start reads, the group module switched on and a team list of three routes. Its group's
// coordinator is the project's, which only root's start tool registers and which gets no LIMEN_* name (A-033, D-179
// (4)), and every start reads the project's published copy, which the owner channel makes only for a repository of
// root's entries (D-117 (3)), so the fixture prints those seat steps, the start tool's command and the coordinator's
// group start, and no export and no Pi started by hand. Its `limen init` registers the project where the account's
// other projects are, as every `limen init` does, so the seat sweep and the start queue read its jobs; a test gives it
// a test install and a folder of its own through the test mode of its environment (T-03).
const root = process.argv[2] && resolve(process.argv[2]);
if (!root || process.argv.length !== 3) {
	throw new Error("usage: node bin/limen-group-fixture.mjs /absolute/new/disposable/repository");
}
const candidate = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
if (root === candidate || root.startsWith(`${candidate}/`)) {
	throw new Error("fixture must be outside the Limen checkout");
}
await mkdir(root);
function git(...args) {
	const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
	if (result.status !== 0) {
		throw new Error(result.stderr || result.error?.message || "git failed");
	}
	return result.stdout.trim();
}
git("init", "-b", "main");
git("config", "user.name", "Limen Group Proof");
git("config", "user.email", "group-proof@example.test");
// The fixture prints init's lines as they come; it is a setup script, not a command with a final line.
await initProject(root, false, { line: (text) => console.log(text), diagnostic: (text) => console.error(text) });
/** The three teams of the proof, team-1 first, the final round's writer: a Sol and two Opus (D-254 (2)). */
const TEAMS = [
	{ provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high" },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" },
];
/** The owner file at `path` that `limen init` wrote, with `change` applied, written back as init writes it. */
async function ownerFile(path, change) {
	const file = `${root}/${path}`;
	await writeFile(file, `${JSON.stringify(change(JSON.parse(await readFile(file, "utf8"))), null, 2)}\n`);
}
// A group start refuses MODULE_OFF while the published limits file has the module off, and MAX_JOBS while its teams'
// jobs are more than maxJobs (A-014), so the three teams' first jobs need three slots.
await ownerFile(PLANT_LIMITS, (limits) => ({
	...limits,
	maxJobs: TEAMS.length,
	modules: { ...limits.modules, group: true },
}));
// A group's teams are the entries of the team list of the published routes file, in order (R-208 Change 2).
await ownerFile(PLANT_ROUTES, (routes) => ({ ...routes, team: TEAMS }));
const feature = "spec/features/active/F001-clamp";
const files = {
	"package.json": JSON.stringify(
		{
			name: "limen-group-proof",
			private: true,
			type: "module",
			scripts: { test: "node --test test/*.test.ts" },
			engines: { node: ">=24" },
		},
		null,
		2,
	),
	".gitignore": "/.limen/\n",
	"README.md":
		"# Disposable group proof\n\nNo autonomous landing. The teams implement the committed ticket; src/clamp.ts intentionally does not exist yet.\n",
	[`${feature}/ticket.md`]:
		"# F001 · clamp keeps a number inside a range\n\nWrite `clamp(value, min, max)` in `src/clamp.ts`, with no dependencies. It returns `value` when `min <= value <= max`, else the nearer bound. It throws a `RangeError` when any argument is not a finite number or when `min > max`. Run `npm test` and commit `src/clamp.ts` with a passing test run. Keep it short.\n",
	"test/clamp.test.ts": `import assert from "node:assert/strict";
import test from "node:test";
import { clamp } from "../src/clamp.ts";

test("inside, below and above the range", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp(3, 3, 3), 3);
});
test("bad ranges and non-finite numbers are refused", () => {
  for (const args of [[1, 2, 1], [Number.NaN, 0, 1], [0, Number.NEGATIVE_INFINITY, 1], [0, 0, Number.POSITIVE_INFINITY]]) {
    assert.throws(() => clamp(...args), RangeError);
  }
});
`,
};
for (const [name, content] of Object.entries(files)) {
	const path = `${root}/${name}`;
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, `${content.trimEnd()}\n`, { flag: name === ".gitignore" ? "w" : "wx" });
}
git("add", ".");
git("commit", "-m", "Prepare the group proof ticket");
const name = projectName(root);
const owner = "docs/seat/README.md#the-owner-channel";
console.log(
	[
		`Fixture: ${root}`,
		`Packet commit: ${git("rev-parse", "HEAD")}`,
		`No agents launched. No remote configured. ${PLANT_LIMITS} switches the group module on, with maxJobs ${TEAMS.length}; ${PLANT_ROUTES} gives the group ${TEAMS.length} teams in its team list.`,
		"",
		"Every start reads the project's published copy, which the owner channel makes only for a repository of root's entries, so on the seat take these steps first:",
		`  1. A remote: push this repository's main by hand to a new GitHub repository of its own; the owner channel's state starts there (${owner}, install step 1).`,
		`  2. Root's owner entries: as root, write /etc/limen/owner/${name}.checkout with ${root} and /etc/limen/owner/${name}.remote with that repository's https://github.com/ address, each root's with mode 0600 (${owner}, install step 3).`,
		`  3. The owner channel's install: as root, ${COPY_INSTALL}, which grants the owner channel this checkout and writes the published copy (${owner}, install step 4; docs/setup.md#owner-files).`,
		"",
		"Then start the project's coordinator, the group's, as the agents' account in a Herdr pane, with the start tool of root's release (docs/setup.md#start-a-coordinator-in-a-herdr-pane):",
		`  ${COORDINATOR_START} ${root}`,
		"",
		"In that coordinator's session, its bash tool runs (not a separate shell):",
		`  limen group start ${feature} --detached --timeout 30m --rounds draft,critique,final`,
		"",
		"Retain the group ID. The coordinator hears the group once, by its wake after the final round. Check the round folders, the final branch with npm test, and limen group status ID; then limen group land ID, and limen group close ID. File evidence against docs/groups.md; transport acceptance is not proof.",
	].join("\n"),
);
