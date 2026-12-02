// The manual group fixture, bin/limen-group-fixture.mjs: the shell exports and the Pi command it prints for the
// interactive lead.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { ENVIRONMENT } from "../../src/config.ts";
import { coordinatorHooks } from "../../src/runtime/coordinator-session.ts";
import { engineInstallRoot, fakeSystemd } from "../plant.ts";

const FIXTURE = fileURLToPath(new URL("../../bin/limen-group-fixture.mjs", import.meta.url));
const KINDS = new Map<string, string>(Object.entries(ENVIRONMENT).map(([name, entry]) => [name, entry.kind]));

/** What the fixture prints for a new repository in a temporary folder that is removed after `t`. */
async function fixtureOutput(t: TestContext): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-group-fixture-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	// The fixture's `limen init` checks the system requirements: the tests' systemd and an install root whose Pi CLI
	// file is the fake engine, which the fixture reads in the test mode it turns on itself.
	const systemd = await fakeSystemd(folder);
	const run = spawnSync(process.execPath, [FIXTURE, join(folder, "repository")], {
		encoding: "utf8",
		env: {
			...systemd,
			LIMEN_ENGINE_DIR: await engineInstallRoot(folder, "engine"),
			HOME: folder,
			TMPDIR: tmpdir(),
			GIT_CONFIG_GLOBAL: "/dev/null",
			GIT_CONFIG_NOSYSTEM: "1",
		},
	});
	assert.equal(run.status, 0, run.stderr);
	return run.stdout;
}

/** The `export NAME=value` lines of `output`, by name. */
function exportsOf(output: string): Map<string, string> {
	return new Map(
		[...output.matchAll(/^\s*export ([A-Z_][A-Z0-9_]*)=(.*)$/gm)].map(([, name = "", value = ""]) => [name, value]),
	);
}

// T-03, R-087 (b): Limen reads a knob only in test mode, so a lead whose shell holds the fixture's LIMEN_HOME without
// the marker would register the throwaway fixture, and queue its jobs, in the account's own seat folder.
test("T-03: the group fixture's exports for the interactive lead set LIMEN_TEST_MODE=1 whenever they set a test knob", async (t) => {
	const output = await fixtureOutput(t);
	const exported = exportsOf(output);
	assert.ok(exported.size > 0, `no export line in:\n${output}`);
	const knobs = [...exported.keys()].filter((name) => KINDS.get(name) === "test" && name !== "LIMEN_TEST_MODE");
	assert.ok(
		knobs.length === 0 || exported.get("LIMEN_TEST_MODE") === "1",
		`${knobs.join(", ")} without LIMEN_TEST_MODE=1 in:\n${output}`,
	);
});

// R-130 Decision 2, A-025: the fixture's lead runs on a laptop without the start tool's root-owned install, so its Pi
// command passes the coordinator hooks itself, by their absolute paths in the candidate package, as the start tool
// does, and no variable chooses the package they load from.
test("A-025: the group fixture's lead loads each coordinator hook of the candidate package by its own --extension, with no LIMEN_PACKAGE export", async (t) => {
	const output = await fixtureOutput(t);
	const command = output.split("\n").find((line) => /^\s*pi /.test(line)) ?? "";
	const words = [...command.matchAll(/"((?:[^"\\]|\\.)*)"|(\S+)/g)].map(([word = "", quoted]) =>
		quoted === undefined ? word : JSON.parse(`"${quoted}"`),
	);
	const extensions = words.flatMap((word, index) => (word === "--extension" ? [words[index + 1]] : []));
	assert.deepEqual(
		[words.slice(0, 2), extensions, exportsOf(output).has("LIMEN_PACKAGE")],
		[["pi", "--no-extensions"], [...coordinatorHooks()], false],
		output,
	);
});
