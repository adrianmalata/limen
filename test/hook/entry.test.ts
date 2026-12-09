// hook/entry/: the file Pi gets for each hook, which loads the hook module by Node's own require, so that jiti
// transpiles only the entry (R-194, A-107), and the one function that names it (src/runtime/hook-set.ts).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { engineInstall } from "../../src/platform/engine-install.ts";
import { coordinatorArgv } from "../../src/runtime/coordinator-session.ts";
import { type HookSession, hookEntry, hookSet } from "../../src/runtime/hook-set.ts";
import { importsOf } from "../imports.ts";
import { jobFile, plant, spawnJob, waitJob } from "../plant.ts";

const HOOKS = fileURLToPath(new URL("../../hook", import.meta.url));
const ENTRIES = join(HOOKS, "entry");
/** Every kind of session, each with the hooks Pi loads in it. */
const SESSIONS: readonly HookSession[] = [
	{ session: "coordinator", group: false },
	{ session: "coordinator", group: true },
	{ session: "job", member: false },
	{ session: "job", member: true },
];
/** Every hook that some session loads. */
const EVERY_HOOK = [...new Set(SESSIONS.flatMap((session) => hookSet(session)))];
/**
 * A CommonJS script for a fresh Node process: it requires the entry and then the hook module whose paths follow it, and
 * prints the type of the module's default export and whether the entry's default export is that same function.
 */
const NATIVE_LOAD = [
	"const entry = require(process.argv[1]);",
	"const hook = require(process.argv[2]);",
	"process.stdout.write(JSON.stringify([typeof hook.default, entry.default === hook.default]));",
].join("\n");

/** The entry of `hook` in this package, as the test expects it. */
function entryOf(hook: string): string {
	return join(ENTRIES, `${hook}-entry.ts`);
}

/** The value of each `--extension` in `argv`, in order. */
function extensions(argv: readonly string[]): string[] {
	return argv.flatMap((word, index) => (argv[index - 1] === "--extension" ? [word] : []));
}

// Fact 1 of R-194: whatever an entry imports goes through Pi's jiti, with no module cache, so an entry imports nothing
// but the module that gives it Node's own require.
test("every hook of a coordinator's and a job's session has an entry in hook/entry/ that imports node:module alone", async () => {
	const imports = await Promise.all(
		EVERY_HOOK.map(async (hook) => {
			const path = entryOf(hook);
			const modules = existsSync(path)
				? importsOf(path, await readFile(path, "utf8")).map(({ module }) => module ?? "a computed module")
				: ["no entry"];
			return [hook, modules] as const;
		}),
	);
	assert.deepEqual(Object.fromEntries(imports), Object.fromEntries(EVERY_HOOK.map((hook) => [hook, ["node:module"]])));
});

// R-194 Risk 1: a module of a hook's graph that Node cannot strip or require (a top-level await) would stop the session's
// start; a fresh process holds no module the test runner loaded before, so each hook's whole graph loads here.
for (const hook of EVERY_HOOK) {
	test(`a fresh Node process that requires the ${hook} entry natively gets the default export of hook/${hook}.ts`, () => {
		const module = join(HOOKS, `${hook}.ts`);
		const run = spawnSync(process.execPath, ["--input-type=commonjs", "-e", NATIVE_LOAD, entryOf(hook), module], {
			encoding: "utf8",
		});
		assert.deepEqual([run.status, run.stdout], [0, JSON.stringify(["function", true])], run.stderr);
	});
}

test("hookEntry names each hook's entry by its absolute path, hook/entry/<hook>-entry.ts of this package", () => {
	assert.deepEqual(
		EVERY_HOOK.map((hook) => hookEntry(hook)),
		EVERY_HOOK.map((hook) => entryOf(hook)),
	);
});

test("the coordinator's engine argv names every coordinator hook by its entry, then the bridge, and no hook module", () => {
	const argv = coordinatorArgv("0123456789ab", { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" });
	assert.deepEqual(extensions(argv), [
		...hookSet({ session: "coordinator", group: true }).map((hook) => hookEntry(hook)),
		engineInstall().bridge,
	]);
});

test("a job's engine argv names every hook of its set by its entry, and no hook module", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
	const argv: string[] = JSON.parse(jobFile(p, id, "fake-argv.json"));
	assert.deepEqual(
		extensions(argv),
		hookSet({ session: "job", member: false }).map((hook) => hookEntry(hook)),
	);
});
