// src/runtime/engine.ts: the tool list and the skills a job's engine argv gives Pi, from the role table (A-081, E-5,
// E-6).
import assert from "node:assert/strict";
import { resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { argvFor, ENGINES, engineRoute, runsBridgeIsolated } from "../../src/runtime/engine.ts";
import { JOB_ROLES } from "../../src/runtime/roles.ts";

const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));
const SLOTS = { jobDir: "/j", label: "l", extensions: [], taskFile: "/j/task.md" };

/** The value of each `flag` in `argv`, in order. */
function values(argv: readonly string[], flag: string): string[] {
	return argv.flatMap((arg, index) => (arg === flag ? [argv[index + 1] ?? ""] : []));
}

// A-081: Pi's `--tools` replaces its defaults, and `--no-skills` loads only the `--skill` paths, so each role's argv
// names its own list and no skill Pi would find.
test("the argv of each role names its tool list once in --tools and holds --no-skills", () => {
	const argvs = JOB_ROLES.map((role) => {
		const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: role.tools, skills: role.skills });
		return { role: role.name, tools: values(argv, "--tools"), noSkills: argv.includes("--no-skills") };
	});
	assert.deepEqual(
		argvs,
		JOB_ROLES.map((role) => ({ role: role.name, tools: [role.tools.join(",")], noSkills: true })),
	);
});

// E-6, A-025: a role's skill is a package path, so the argv names it absolute, below the package root.
test("a skill entry gives --skill with its absolute path below the package root", () => {
	const skill = "test/fixtures/skills/fixture/SKILL.md";
	const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: ["read", "finish"], skills: [skill] });
	assert.deepEqual(values(argv, "--skill"), [resolve(PACKAGE, skill)]);
});

// E-5: with zero Pi tools the bridge gives Claude Code its own Bash, Read and Write back.
test("E-5: an empty tool list throws before any argv is built", () => {
	assert.throws(() => argvFor(ENGINES.pi, { ...SLOTS, tools: [], skills: [] }), /no tool/);
});

// E-3: --approve trusts the worktree's .pi/ files, which can install packages and name the Claude Code executable, and
// Pi has no --auto-approve; E-4: --no-extensions does not stop the installs of a settings file's packages, --offline
// does.
test("E-3: a job's argv holds --offline and neither --approve nor --auto-approve", () => {
	const argv = argvFor(ENGINES.pi, { ...SLOTS, tools: ["read", "finish"], skills: [] });
	assert.deepEqual(
		["--offline", "--approve", "--auto-approve"].map((flag) => argv.includes(flag)),
		[true, false, false],
	);
});

// E-15: an isolated bridge forwards no AGENTS* file and takes the Claude Code path only from Pi's agent directory.
test("D-005: a route runs the bridge isolated exactly when it is bridged, by its provider or by its model id", () => {
	const routes = [
		engineRoute("pi-claude", "claude-opus-5-5"),
		engineRoute(undefined, "pi-claude/claude-opus-5-5"),
		engineRoute("openai-codex", "gpt-6-astra"),
		engineRoute("p", "m"),
	];
	assert.deepEqual(
		routes.map((route) => runsBridgeIsolated(route)),
		[true, true, false, false],
	);
});
