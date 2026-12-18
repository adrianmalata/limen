// `limen init`: its requirements check, the files it writes, keeps and removes, and its hook on main.
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BRIDGE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { maxJobs, projectLimits } from "../../src/project/limits.ts";
import { mainGuardState } from "../../src/project/main-guard.ts";
import { coordinatorRoute, ignoredRoutes, jobRoute } from "../../src/project/routes.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	commitGuidance,
	engineInstallRoot,
	firstView,
	folderWithPi,
	GUIDANCE,
	git,
	installedAs,
	limen,
	occurrences,
	pathWithFailingScope,
	pathWithOldGit,
	pathWithout,
	repository,
	republish,
	runCoordinator,
	type TestProject,
	testProject,
} from "../test-project.ts";

const template = (name: string) => fileURLToPath(new URL(`../../templates/${name}`, import.meta.url));

/** `limen init` in a new repository with `env`: its exit code, its code, its text and whether it wrote `.limen/`. */
async function initFresh(p: TestProject, env: Readonly<Record<string, string>> = {}) {
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh, env });
	return {
		status: run.status,
		code: readOutcome(run).code,
		text: outputText(run),
		wrote: existsSync(join(fresh, ".limen")),
	};
}

test("limen init passes its requirements check when every declared tool is in its place", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p);
	assert.deepEqual([run.status, run.code, run.wrote], [0, null, true], run.text);
});

test("MISSING_TOOL: limen init refuses with exit code 4 and names tar when tar is not on PATH, before it writes", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { PATH: await pathWithout(p, "tar") });
	assert.deepEqual(
		[run.status, run.code, /^tar is not on PATH/m.test(run.text), run.wrote],
		[4, "MISSING_TOOL", true, false],
	);
});

test("MISSING_FEATURE: limen init refuses with exit code 4 and names git worktree list -z when git lacks it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { PATH: await pathWithOldGit(p) });
	const named = run.text.includes("git worktree list --porcelain -z");
	assert.deepEqual([run.status, run.code, named, run.wrote], [4, "MISSING_FEATURE", true, false], run.text);
});

// R-187 Decision (1): land builds its merge with git merge-tree --write-tree, which git 2.38 added.
test("MISSING_FEATURE: limen init refuses with exit code 4 and names git merge-tree --write-tree and git 2.38 when git lacks it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { PATH: await pathWithOldGit(p, "--write-tree") });
	const named = run.text.includes("git merge-tree --write-tree") && run.text.includes("git 2.38");
	assert.deepEqual([run.status, run.code, named, run.wrote], [4, "MISSING_FEATURE", true, false], run.text);
});

test("MISSING_TOOL: limen init refuses with exit code 4 and names ps when ps is not on PATH", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { PATH: await pathWithout(p, "ps") });
	assert.deepEqual(
		[run.status, run.code, /^ps is not on PATH/m.test(run.text), run.wrote],
		[4, "MISSING_TOOL", true, false],
	);
});

// A git that refuses to find a bare repository by itself (as from -C) still uses one named with --git-dir.
test("limen init passes its git probe when the environment sets safe.bareRepository to explicit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const explicit = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "safe.bareRepository", GIT_CONFIG_VALUE_0: "explicit" };
	const run = await initFresh(p, explicit);
	assert.deepEqual([run.status, run.code, run.wrote], [0, null, true], run.text);
});

// R-127: every job runs Pi's CLI file from root's install, so a pi on PATH does not meet the requirement.
test("MISSING_TOOL: limen init refuses with exit code 4 and names Pi's CLI file when root's install lacks it, though a pi is on PATH", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const bare = await engineInstallRoot(p.parent, "engine-without-cli", ["cli"]);
	const path = `${await folderWithPi(p.parent, "own-pi")}:${p.env.PATH}`;
	const run = await initFresh(p, { LIMEN_ENGINE_DIR: bare, PATH: path });
	const named = run.text.includes(`Pi's CLI file ${engineInstallAt(bare).piCli} is missing`);
	assert.deepEqual([run.status, run.code, named, run.wrote], [4, "MISSING_TOOL", true, false], run.text);
});

// T-32 (3): the system requirements declare the versions of Pi and the bridge, and init refuses any other one.
test("ENGINE_VERSION: limen init refuses with exit code 4, before it writes, when root's install holds another version of Pi or of the bridge, naming both versions", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const [oldPi, oldBridge] = [
		await engineInstallRoot(p.parent, "engine-old-pi"),
		await engineInstallRoot(p.parent, "engine-old-bridge"),
	];
	await installedAs(engineInstallAt(oldPi).pi, "1.4.0");
	await installedAs(engineInstallAt(oldBridge).bridge, "5.0.2");
	const runs = [await initFresh(p, { LIMEN_ENGINE_DIR: oldPi })];
	await rm(join(p.parent, "fresh"), { recursive: true, force: true });
	runs.push(await initFresh(p, { LIMEN_ENGINE_DIR: oldBridge }));
	const [pi, bridge] = runs.map((run) => [run.status, run.code, run.wrote]);
	assert.deepEqual(
		[
			pi,
			runs[0]?.text.includes(`is 1.4.0`) && runs[0]?.text.includes(PI.version),
			bridge,
			runs[1]?.text.includes(`is 5.0.2`) && runs[1]?.text.includes(BRIDGE.version),
		],
		[[4, "ENGINE_VERSION", false], true, [4, "ENGINE_VERSION", false], true],
		runs.map((run) => run.text).join("\n"),
	);
});

// A-029: every job runs in its own systemd user scope, and a host without the account's user instance starts none.
test("MISSING_FEATURE: limen init refuses with exit code 4 and names lingering when no systemd user scope starts", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { PATH: await pathWithFailingScope(p) });
	const named = /^systemd-run --user --scope --quiet true failed: .+ \(loginctl enable-linger <account>\)/m.test(
		run.text,
	);
	assert.deepEqual([run.status, run.code, named, run.wrote], [4, "MISSING_FEATURE", true, false], run.text);
});

// The test project turns Herdr off (LIMEN_HERDR=0), which is how a pane without the herdr binary looks to Limen.
test("MISSING_TOOL: limen init inside a Herdr pane refuses with exit code 4 and names herdr when herdr is missing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = await initFresh(p, { HERDR_ENV: "1" });
	assert.deepEqual(
		[run.status, run.code, /^herdr is not/m.test(run.text), run.wrote],
		[4, "MISSING_TOOL", true, false],
	);
});

// R-130: the coordinator's start tool passes every hook by its absolute path under --no-extensions, so a project holds
// no file that loads them.
test("limen init: in a new repository it writes no .pi/extensions/limen.ts and no .omp/ folder, and no line names the file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			existsSync(join(fresh, ".pi/extensions/limen.ts")),
			existsSync(join(fresh, ".omp")),
			outputText(run)
				.split("\n")
				.filter((line) => line.includes(".pi/extensions")),
		],
		[false, false, []],
	);
});

/** The entry of this package's communication hook. */
const COMMUNICATION_HOOK = fileURLToPath(new URL("../../hook/communication.ts", import.meta.url));
/** A copy an old `limen init` wrote; a Pi started without --no-extensions loads every .ts in `.pi/extensions`. */
const OLD_HOOK_COPY = `export { default } from ${JSON.stringify(COMMUNICATION_HOOK)};\n`;

// A-086: under the bridge the system prompt reaches no model, so the guidance rides the context message; the board
// rides the run as its digest, which a session's first run gets (A-037).
test("a second init removes old hook copies, so a coordinator's model gets each guidance source once, the package's register and not the project's", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await commitGuidance(p, { ".pi/extensions/limen-communication.ts": OLD_HOOK_COPY });
	const init = limen(p, ["init"]);
	assert.equal(init.status, 0, init.stderr);
	// The coordinator gets every coordinator hook of the running package by its own path, as its start tool passes them
	// (R-130), and whatever .ts the project's .pi/extensions still holds, as a Pi started by hand would load it.
	const extensions = join(p.root, ".pi/extensions");
	const loaded = readdirSync(extensions).map((name) => join(extensions, name));
	const coord = runCoordinator(p, loaded);
	const { style, register, packaged, vision, board, frame } = GUIDANCE;
	assert.deepEqual(
		[style, register, packaged, vision, board, frame].map((marker) => occurrences(firstView(coord), marker)),
		[1, 0, 1, 1, 1, 1],
		"styleguide, project register, package register, vision, board, capability frame",
	);
	assert.deepEqual(readdirSync(extensions), []);
});

// R-066 Change 8, T-23: before it, init copied a board of prose, TRACK and PARKED among its sections.
test("limen init in a new repository writes the generated board of its ticket folders, - none in each section, and prints a created line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	const board = readFileSync(join(fresh, "spec/build.md"), "utf8");
	assert.deepEqual(
		[
			run.status,
			outputText(run).split("\n").includes("created spec/build.md"),
			board.split("\n").filter((line) => line.startsWith("## ")),
			board.split("\n").filter((line) => line === "- none").length,
			board.includes("<!-- Generated by limen spec fix from spec/features/ at this commit."),
			existsSync(template("spec/build.md")),
		],
		[0, true, ["## Milestone", "## Now", "## Next", "## Proven", "## Dropped"], 5, true, false],
		run.stderr,
	);
});

// R-065 Change 11: Limen writes a ticket's outcome.md when it closes or drops the ticket, so no template of it is copied.
test("limen init in a new repository writes the ticket template and no outcome template", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[
			run.status,
			existsSync(join(fresh, "spec/features/_template/ticket.md")),
			existsSync(join(fresh, "spec/features/_template/outcome.md")),
		],
		[0, true, false],
		run.stderr,
	);
});

/** The limits file `limen init` proposes, written out (R-153 Change 1): one job at a time and every module off. */
const PROPOSED_LIMITS = [
	"{",
	'  "maxJobs": 1,',
	'  "modules": {',
	'    "github": false,',
	'    "group": false,',
	'    "picture": false,',
	'    "workspace": false,',
	'    "research": false,',
	'    "quality": false',
	"  }",
	"}",
	"",
].join("\n");

/**
 * The routes file `limen init` proposes, written out (R-153 Change 1): three roles, each on pi-claude/claude-opus-5-5,
 * and no route of the spec role, which R-165 cut.
 */
const PROPOSED_ROUTES = [
	"{",
	'  "coordinator": {',
	'    "provider": "pi-claude",',
	'    "model": "claude-opus-5-5",',
	'    "thinking": "high"',
	"  },",
	'  "worker": {',
	'    "provider": "pi-claude",',
	'    "model": "claude-opus-5-5",',
	'    "thinking": "high",',
	'    "timeout": "90m"',
	"  },",
	'  "reviewer": {',
	'    "provider": "pi-claude",',
	'    "model": "claude-opus-5-5",',
	'    "thinking": "xhigh",',
	'    "timeout": "60m"',
	"  }",
	"}",
	"",
].join("\n");

/** The line of each proposal that `limen init` writes, with the values it holds. */
const CREATED_LIMITS = "created .agents/limen/limits.json (maxJobs 1, every module off)";
const CREATED_ROUTES =
	"created .agents/limen/routes.json (pi-claude/claude-opus-5-5: coordinator high, worker high 90m, reviewer xhigh 60m)";

/** The text of the owner settings files of the project at `root`: its limits file, then its routes file. */
function ownerSettings(root: string): string[] {
	return [".agents/limen/limits.json", ".agents/limen/routes.json"].map((path) =>
		readFileSync(join(root, path), "utf8"),
	);
}

// D-214 1 (b): init asks nothing; it writes its proposals after the styleguide and prints each value it writes.
test("limen init in a new repository writes limits.json and routes.json with its proposals and prints each value after the styleguide's line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[run.status, outputText(run).split("\n").slice(0, 3), ownerSettings(fresh)],
		[0, ["created .agents/limen/styleguide.md", CREATED_LIMITS, CREATED_ROUTES], [PROPOSED_LIMITS, PROPOSED_ROUTES]],
		run.stderr,
	);
});

// The project's init wrote both files and the fixture replaced them, as an owner's edit does.
test("a second limen init keeps limits.json and routes.json byte for byte, with a kept line each", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = ownerSettings(p.root);
	const run = limen(p, ["init"]);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[run.status, lines.slice(1, 3), ownerSettings(p.root)],
		[0, ["kept .agents/limen/limits.json", "kept .agents/limen/routes.json"], before],
		run.stderr,
	);
});

test("limen init keeps a limits.json that is there and creates the routes.json that is not", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	mkdirSync(join(fresh, ".agents/limen"), { recursive: true });
	const own = '{"maxJobs": 2}\n';
	writeFileSync(join(fresh, ".agents/limen/limits.json"), own);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[run.status, outputText(run).split("\n").slice(1, 3), ownerSettings(fresh)],
		[0, ["kept .agents/limen/limits.json", CREATED_ROUTES], [own, PROPOSED_ROUTES]],
		run.stderr,
	);
});

// T-03: the files init writes pass both readers of the published copy, so a job start and the coordinator's start find
// every setting they need, and no entry is ignored.
test("the limits and routes files limen init writes, read from a published copy, give maxJobs 1, no module on, the three routes and no ignored entry", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	assert.equal(limen(p, ["init"], { cwd: fresh }).status, 0);
	// The project's folder of published copies (test/test-project.ts), which this process reads as the project's
	// processes do.
	withEnvironment(t, { LIMEN_COPY_ROOT: join(p.parent, "published") });
	await republish(fresh);
	const route = (thinking: string) => ({ provider: "pi-claude", model: "claude-opus-5-5", thinking });
	const minutes = (count: number) => count * 60_000;
	assert.deepEqual(
		{
			maxJobs: maxJobs(fresh),
			modules: [...projectLimits(fresh).modules],
			ignored: [...projectLimits(fresh).ignored, ...ignoredRoutes(fresh)],
			coordinator: coordinatorRoute(fresh),
			jobs: ["worker", "reviewer"].map((role) => jobRoute(fresh, role)),
		},
		{
			maxJobs: 1,
			modules: [],
			ignored: [],
			coordinator: route("high"),
			jobs: [
				{ ...route("high"), timeout: minutes(90) },
				{ ...route("xhigh"), timeout: minutes(60) },
			],
		},
	);
});

test("limen init ends its text with a next line that says to check both settings files before the commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.equal(
		outputText(run).trimEnd().split("\n").at(-1),
		"next: check .agents/limen/limits.json and .agents/limen/routes.json, write spec/vision.md and .agents/limen/styleguide.md, and commit them; Limen reads all four only from the published copy the owner channel writes after it publishes main; then start a coordinator for this folder (docs/setup.md)",
		run.stderr,
	);
});

/** The place of the hook on main in a repository whose configuration names no hooks folder. */
const GUARD = ".git/hooks/reference-transaction";

// R-156 Change 4: init writes one git hook, the hook on main, where git reads it, and names it.
test("limen init: in a new repository it writes the hook on main where git reads it and prints a created line for it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[
			run.status,
			mainGuardState(fresh).state,
			outputText(run).split("\n").includes(`created ${GUARD} (the hook on main)`),
		],
		[0, "installed", true],
		run.stderr,
	);
});

test("a second limen init keeps the hook on main byte for byte, with a kept line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = readFileSync(join(p.root, GUARD), "utf8");
	const run = limen(p, ["init"]);
	assert.deepEqual(
		[run.status, readFileSync(join(p.root, GUARD), "utf8"), outputText(run).split("\n").includes(`kept ${GUARD}`)],
		[0, before, true],
		run.stderr,
	);
});

// R-156 Change 5: the map watch's hook (R-007) is Limen's own file, which the hook on main takes the place of.
test("limen init replaces the map watch's hook with the hook on main and names the replacement", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeFileSync(join(p.root, GUARD), '#!/bin/sh\n# limen picture watch {"branch":"main"}\nexit 0\n', { mode: 0o755 });
	const run = limen(p, ["init"]);
	assert.deepEqual(
		[
			run.status,
			mainGuardState(p.root).state,
			outputText(run).split("\n").includes(`replaced ${GUARD} (the hook on main)`),
		],
		[0, "installed", true],
		run.stderr,
	);
});

// T-38, z. 29: the hook's place is checked before init writes anything, and a hook of the project's own stays.
test("MAIN_HOOK_FOREIGN: limen init refuses a reference-transaction hook of the project's own, keeps it, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	mkdirSync(join(fresh, ".git/hooks"), { recursive: true });
	writeFileSync(join(fresh, GUARD), "#!/bin/sh\n# the project's own hook\nexit 0\n", { mode: 0o755 });
	const before = snapshot(fresh, [".git/hooks", "../.limen"]);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(fresh, [".git/hooks", "../.limen"])],
		[1, { class: "refused", code: "MAIN_HOOK_FOREIGN", next: "limen init" }, before],
		run.stderr,
	);
	assert.match(outputText(run), /chain or move your own reference-transaction hook, then run limen init$/m);
});

test("MAIN_HOOK_IN_TREE: limen init refuses a core.hooksPath inside the working tree, writes nothing there, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	git(fresh, "config", "core.hooksPath", ".githooks");
	const before = snapshot(fresh, ["../.limen"]);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(fresh, ["../.limen"]), existsSync(join(fresh, ".githooks"))],
		[1, { class: "refused", code: "MAIN_HOOK_IN_TREE", next: "limen init" }, before, false],
		run.stderr,
	);
});

/**
 * A folder beside the test project, outside every Git repository and every workspace, and the folders the snapshot
 * of the project digests beside it: that folder and the seat's, which a setup would write.
 */
async function outsideFolder(p: TestProject): Promise<{ readonly folder: string; readonly also: readonly string[] }> {
	const folder = join(p.parent, "outside");
	mkdirSync(folder);
	return { folder, also: ["../outside", "../.limen"] };
}

// T-38, T-02: the refusals of init were plain errors (UNTYPED) before R-232; each now comes before any write.
test("NOT_A_REPOSITORY: limen init outside a Git repository exits 1, names limen workspace init in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { folder, also } = await outsideFolder(p);
	const before = snapshot(p.root, also);
	const run = limen(p, ["init"], { cwd: folder });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(`${folder} is no Git repository`), snapshot(p.root, also)],
		[1, { class: "refused", code: "NOT_A_REPOSITORY", next: "limen workspace init" }, true, before],
		run.stderr,
	);
});

test("NOT_A_PROJECT: limen init --drop-leftovers outside every project and workspace exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { folder, also } = await outsideFolder(p);
	const before = snapshot(p.root, also);
	const run = limen(p, ["init", "--drop-leftovers"], { cwd: folder });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${folder} is in no Limen project`),
			snapshot(p.root, also),
		],
		[1, { class: "refused", code: "NOT_A_PROJECT", next: null }, true, before],
		run.stderr,
	);
});

test("LEGACY_CONTROL_PATH: limen init in a repository that holds a path Control left exits 1, names the path, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const fresh = join(p.parent, "fresh");
	await repository(fresh);
	mkdirSync(join(fresh, ".agents/control"), { recursive: true });
	writeFileSync(join(fresh, ".agents/control/rules.md"), "the rules of an older Control\n");
	const before = snapshot(fresh, ["../.limen"]);
	const run = limen(p, ["init"], { cwd: fresh });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(".agents/control"), snapshot(fresh, ["../.limen"])],
		[1, { class: "refused", code: "LEGACY_CONTROL_PATH", next: "limen init" }, true, before],
		run.stderr,
	);
});

// R-130 Decision 1: no copy loads under --no-extensions, edited or not, so the drop takes the file whatever it holds
// and leaves the project's own files beside it.
test("limen init --drop-leftovers drops an edited .pi/extensions/limen.ts as the cut project stub and keeps the project's other extension", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const folder = join(p.root, ".pi/extensions");
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "limen.ts"), "// The project's edit of the loader an older limen init wrote.\n");
	writeFileSync(join(folder, "own.ts"), "export default () => {};\n");
	const run = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[existsSync(join(folder, "limen.ts")), existsSync(join(folder, "own.ts")), outputText(run)],
		[false, true, "dropped .pi/extensions/limen.ts (the project stub (R-130))\n"],
	);
});

test("limen init --drop-leftovers drops an AGENTS.md identical to the coordinator manual and names the drop", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	copyFileSync(template("manual.md"), join(p.root, "AGENTS.md"));
	const run = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[existsSync(join(p.root, "AGENTS.md")), outputText(run)],
		[false, "dropped AGENTS.md (identical copy of the package's templates/manual.md)\n"],
	);
});

// A-042: role prompts always come from the package, so a project's changed worker prompt is read by nothing.
test("limen init --drop-leftovers drops a changed .agents/limen/worker.md and names the drop", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const worker = join(p.root, ".agents/limen/worker.md");
	writeFileSync(worker, `${readFileSync(template("worker.md"), "utf8")}\nA project rule.\n`);
	const run = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[existsSync(worker), outputText(run)],
		[false, "dropped .agents/limen/worker.md (role texts from the package (R-040))\n"],
	);
});

// A-042: a changed AGENTS.md is the project's own context, which the owner keeps.
test("limen init --drop-leftovers keeps a changed AGENTS.md", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const agents = join(p.root, "AGENTS.md");
	writeFileSync(agents, `${readFileSync(template("manual.md"), "utf8")}\nA project rule.\n`);
	const run = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual([existsSync(agents), outputText(run)], [true, "no leftover files\n"]);
});

// A-042: drift tracking is cut; a leftover copy is listed once by limen status, not at every init.
test("a plain limen init prints no drift line when the project holds a changed register", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeFileSync(join(p.root, ".agents/limen/communication.md"), "# Communication\n\nThe project's own register.\n");
	const run = limen(p, ["init"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		outputText(run)
			.split("\n")
			.filter((line) => /drift|overlay/i.test(line)),
		[],
	);
});

test("a second limen init --drop-leftovers prints no leftover files and exits 0", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	copyFileSync(template("manual.md"), join(p.root, "AGENTS.md"));
	const first = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(first.status, 0, first.stderr);
	const second = limen(p, ["init", "--drop-leftovers"]);
	assert.equal(second.status, 0, second.stderr);
	assert.equal(outputText(second), "no leftover files\n");
});
