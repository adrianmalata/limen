// The table of old names: a removed command, engine value, flag or role refuses with one line that names its replacement.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { commandOf } from "../src/main.ts";
import { OLD_FLAGS, OLD_NAMES, OLD_ROLES } from "../src/old-names.ts";
import { LimenError } from "../src/outcome.ts";
import type { Module } from "../src/project/modules.ts";
import { checkNext, outputText, readOutcome, shellWords } from "./final-line.ts";
import {
	editRecord,
	engineEvents,
	jobDir,
	limen,
	lockReleased,
	type Plant,
	plant,
	registerThisProcess,
	spawnJob,
	TICKET,
	waitJob,
} from "./plant.ts";
import { snapshot } from "./snapshot.ts";

const WAKE = fileURLToPath(new URL("../hook/wake.ts", import.meta.url));
const REFUSAL = "limen webhook was removed with finish webhooks (R-002); the coordinator gets a wake when a job ends";
const LINEAR_REFUSAL =
	"limen linear was removed with the Linear mirror (R-003); spec/features/ is the only record of ticket state";
// Each removed engine value with its refusal, written out so that a change of wording fails here.
const ENGINE_REFUSALS = {
	devin: "engine devin was removed with Devin cloud jobs (R-003); Pi is the only engine",
	omp: "engine omp was removed with the OMP engine (R-004); Pi is the only engine",
};
/** The refusal of `--tab` on one command, written out so that a change of wording fails here. */
const tabRefusal = (command: string) =>
	`limen ${command} --tab was removed with hosted jobs (R-005); jobs run detached with a Herdr log tab; correct one with limen steer`;
/** The refusal of `--label` on one command (T-24, R-067), written out so that a change of wording fails here. */
const labelRefusal = (command: string) =>
	`limen ${command} --label was removed with labels built from the record (R-067); Limen builds a job's label from its record, <title> · <role> r<round> · FNNN; run the command again without --label`;
// Each name R-006 removed with its refusal, written out so that a change of wording fails here.
const R006_REFUSALS = {
	planning: "limen planning was removed with private planning (R-006); planning files are committed to Git",
	highlight: "limen highlight was removed with the Herdr highlight (R-006); Herdr shows Limen's tabs without a mark",
	"ticket-author":
		"limen ticket-author was removed with ticket authorship (R-006); git log --diff-filter=A --follow -- <ticket path>",
	wait: "limen wait was removed with waiting on a job (R-006); the coordinator gets a wake when a job ends",
	"ticket series": "limen ticket series was removed with ticket series (R-006); each project numbers its own tickets",
	"continue --review":
		"limen continue --review was removed with reviews in a continued session (R-006); a re-review is a new review job: limen spawn reviewer FNNN",
	"group status --json":
		"limen group status --json was removed with the JSON group status (R-006); limen group status shows the run",
};
// Each name R-007 removed with its refusal, written out so that a change of wording fails here.
const R007_REFUSALS = {
	"picture tick":
		"limen picture tick was removed with the map jobs (R-007); no job refreshes the map; limen picture build checks it",
	"picture watch":
		"limen picture watch was removed with the map watch (R-007); limen status names a leftover watch hook and limen migrate replaces it with the hook on main",
	"picture build --out":
		"limen picture build --out was removed with the Picture viewer (R-007); picture build writes no page; --json F writes the model",
	"picture serve --dir":
		"limen picture serve --dir was removed with the Picture viewer (R-007); picture serve serves the jobs of the project it runs in, at /activity.json and /events",
	"role picture": "role picture was removed with the map jobs (R-007); no role maintains the map",
};
// Each name R-132 removed with its refusal, written out so that a change of wording fails here.
const R132_REFUSALS = {
	watch:
		"limen watch was removed with per-session wake subscriptions (R-132); every job of the project wakes the project's registered coordinator",
	unwatch:
		"limen unwatch was removed with per-session wake subscriptions (R-132); every job of the project wakes the project's registered coordinator",
	"steer --running":
		'limen steer --running was removed with per-session wake subscriptions (R-132); steer each job by its id: limen steer <job> "text"',
};
// The role R-009 removed with its refusal, written out so that a change of wording fails here.
const SCOUT_REFUSAL =
	"role scout was removed with the scout role (R-009); the coordinator answers a short question itself; a long one is a survey ticket, whose deliverable is a notes file";
/** The four route flags that `picture tick` and `picture watch on` took, which their old words keep. */
const ROUTE = ["--engine", "pi", "--provider", "p", "--model", "m", "--thinking", "t"];
/** A job id that names no job: a refusal reads no job record, so the id need not exist. */
const NO_JOB = "2026-11-18-none-1a2b3c4d";

/**
 * Resolves once the job's record is terminal and its wrapper has exited, after the last change the wrapper makes to
 * the job's folder, and once the runner of its criteria (R-159) released the job's lock (`lockReleased`), bounded by
 * the test's `signal`, so a snapshot of `.limen/` taken after it holds still.
 */
async function settled(p: Plant, id: string, signal: AbortSignal): Promise<void> {
	waitJob(p, id);
	await lockReleased(p, id, signal);
}

test("limen webhook test and limen webhook deliver refuse with one removal line and leave .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	// An old hook or supervisor still runs `limen webhook deliver <receipt folder>`; the folder need not exist.
	for (const args of [
		["webhook", "test"],
		["webhook", "deliver", join(p.parent, "receipt")],
	]) {
		const run = limen(p, args);
		assert.notEqual(run.status, 0, args.join(" "));
		assert.equal(outputText(run), `${REFUSAL}\n`, args.join(" "));
	}
	assert.deepEqual(snapshot(p.root), before);
});

test("limen linear status and limen linear off refuse with one removal line and leave .limen/ and spec/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// A project that still has its mirror config: the removed `off` renamed it to spec/linear.md.off.
	writeFileSync(join(p.root, "spec/linear.md"), "# Linear mirror\nTeam: T\nProject: P\n");
	const before = snapshot(p.root);
	for (const args of [
		["linear", "status"],
		["linear", "off"],
	]) {
		const run = limen(p, args);
		assert.notEqual(run.status, 0, args.join(" "));
		assert.equal(outputText(run), `${LINEAR_REFUSAL}\n`, args.join(" "));
	}
	assert.deepEqual(snapshot(p.root), before);
});

test("spawn, continue and group start refuse --tab with one removal line and leave no job, worktree, branch or group", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	// What a half-made start would leave (a job folder, a worktree, a branch, a group folder) changes the snapshot.
	const before = snapshot(p.root);
	const commands = {
		spawn: ["spawn", "--tab", "work"],
		continue: ["continue", parent, "--tab"],
		"group start": ["group", "start", dirname(TICKET), "--tab"],
	};
	const refused = Object.entries(commands).map(([command, args]) => {
		const run = limen(p, args);
		return [command, run.status !== 0, outputText(run)];
	});
	assert.deepEqual(
		refused,
		Object.keys(commands).map((command) => [command, true, `${tabRefusal(command)}\n`]),
	);
	assert.deepEqual(snapshot(p.root), before);
});

// T-24: code builds a job's label, so the flag that named it refuses with its line, as --tab does (R-067).
test("spawn and continue refuse --label with one removal line, exit 2 and leave no job, worktree or branch", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	const before = snapshot(p.root);
	const commands = {
		spawn: ["spawn", "--label", "my label", "work"],
		continue: ["continue", parent, "--label", "my label", "work"],
	};
	const refused = Object.entries(commands).map(([command, args]) => {
		const run = limen(p, args);
		return [command, run.status, outputText(run)];
	});
	assert.deepEqual(
		refused,
		Object.keys(commands).map((command) => [command, 2, `${labelRefusal(command)}\n`]),
	);
	assert.deepEqual(snapshot(p.root), before);
});

// The research runner alone starts a researcher, whose spawn refuses before its task file is read (R-215), so a role
// whose spawn reads that file shows how the parser takes the word: a group's team.
test("spawn --task-file --tab reads --tab as the file's name, which names no file, not as the removed flag", async (t) => {
	const p = await plant({ modules: ["group"] });
	t.after(() => p.cleanup());
	const run = limen(p, ["spawn", "team", "--task-file", "--tab"]);
	assert.deepEqual([run.status, readOutcome(run).code], [2, "BAD_TASK_FILE"], run.stderr);
});

test("limen planning, highlight, ticket-author and wait refuse with one removal line each and leave .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const commands = [
		["planning", ["planning", "private"]],
		["highlight", ["highlight", "on"]],
		["ticket-author", ["ticket-author", TICKET]],
		["wait", ["wait", NO_JOB]],
	] as const;
	const refused = commands.map(([name, args]) => {
		const run = limen(p, args);
		return [name, run.status !== 0, outputText(run)];
	});
	assert.deepEqual(
		refused,
		commands.map(([name]) => [name, true, `${R006_REFUSALS[name]}\n`]),
	);
	assert.deepEqual(snapshot(p.root), before);
});

// A-033: a job's wake belongs to the project's coordinator, so no session subscribes to a job or leaves one.
test("limen watch, limen unwatch and limen steer --running refuse with one removal line each, exit 2 and leave .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const commands = [
		["watch", ["watch", NO_JOB]],
		["watch", ["watch", "--running"]],
		["unwatch", ["unwatch", NO_JOB]],
		["unwatch", ["unwatch", "--all"]],
		["steer --running", ["steer", "--running", "fix the test first"]],
	] as const;
	const refused = commands.map(([name, args]) => {
		const run = limen(p, args);
		return [name, run.status, outputText(run)];
	});
	assert.deepEqual(
		refused,
		commands.map(([name]) => [name, 2, `${R132_REFUSALS[name]}\n`]),
	);
	assert.deepEqual(snapshot(p.root), before);
});

test("limen ticket series refuses with one removal line, with or without names, and leaves .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	for (const args of [
		["ticket", "series"],
		["ticket", "series", "a", "b"],
	]) {
		const run = limen(p, args);
		assert.notEqual(run.status, 0, args.join(" "));
		assert.equal(outputText(run), `${R006_REFUSALS["ticket series"]}\n`, args.join(" "));
	}
	assert.deepEqual(snapshot(p.root), before);
});

test("limen continue --review refuses a finished job with one removal line and leaves .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "--review", "x"]);
	assert.deepEqual([run.status !== 0, outputText(run)], [true, `${R006_REFUSALS["continue --review"]}\n`]);
	assert.deepEqual(snapshot(p.root), before);
});

test("continue --priority --review reads --review as the priority's value, which the parser refuses, not as the removed flag", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const run = limen(p, ["continue", NO_JOB, "--priority", "--review", "x"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).split("\n")[0]],
		[2, "BAD_ARGUMENT", 'limen continue: --priority takes 1, 2, 3, not "--review"'],
		run.stderr,
	);
});

test("limen group status --json refuses with one removal line before a group id is read and leaves .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	// Without a group id the coordinator's first word would be read as the id, so `--json` alone must refuse too.
	for (const args of [
		["group", "status", "--json"],
		["group", "status", "1a2b3c4d", "--json"],
	]) {
		const run = limen(p, args);
		assert.notEqual(run.status, 0, args.join(" "));
		assert.equal(outputText(run), `${R006_REFUSALS["group status --json"]}\n`, args.join(" "));
	}
	assert.deepEqual(snapshot(p.root), before);
});

test("limen picture tick and limen picture watch refuse with one removal line, whatever words follow, and leave .limen/ and .git/hooks/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// `picture watch on` wrote its hook here; a Git without hook templates makes no such folder at init.
	mkdirSync(join(p.root, ".git/hooks"), { recursive: true });
	const state = () => snapshot(p.root, [".git/hooks"]);
	const before = state();
	const commands = [
		["picture tick", ["picture", "tick", ...ROUTE]],
		["picture watch", ["picture", "watch"]],
		["picture watch", ["picture", "watch", "on", ...ROUTE]],
		["picture watch", ["picture", "watch", "off"]],
	] as const;
	const refused = commands.map(([name, args]) => {
		const run = limen(p, args);
		return [name, run.status !== 0, outputText(run)];
	});
	assert.deepEqual(
		refused,
		commands.map(([name]) => [name, true, `${R007_REFUSALS[name]}\n`]),
	);
	assert.deepEqual(state(), before);
});

test("picture build --out and picture serve --dir refuse with one removal line before anything is read or written", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	mkdirSync(join(p.root, ".git/hooks"), { recursive: true });
	const state = () => snapshot(p.root, [".git/hooks"]);
	const before = state();
	// The serve's `--dir` names a folder with no map, so a serve that read it would fail with another line.
	const commands = [
		["picture build --out", ["picture", "build", "--out", "x.html"]],
		["picture serve --dir", ["picture", "serve", "--dir", "x"]],
	] as const;
	const refused = commands.map(([name, args]) => {
		const run = limen(p, args);
		return [name, run.status !== 0, outputText(run)];
	});
	assert.deepEqual(
		refused,
		commands.map(([name]) => [name, true, `${R007_REFUSALS[name]}\n`]),
	);
	assert.deepEqual(state(), before);
});

test("resolvePreamble throws the removal line of the role picture in a project without .agents/limen/picture.md", async (t) => {
	const { resolvePreamble } = await import("../src/runtime/roles.ts");
	const root = mkdtempSync(join(tmpdir(), "limen-role-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	assert.throws(() => resolvePreamble(root, "picture"), { message: R007_REFUSALS["role picture"] });
});

// A-042: role prompts always come from the package, so a project file of a removed role's name brings it back no more.
test("resolvePreamble throws the removal line of the role picture although the project holds .agents/limen/picture.md", async (t) => {
	const { resolvePreamble } = await import("../src/runtime/roles.ts");
	const root = mkdtempSync(join(tmpdir(), "limen-role-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	mkdirSync(join(root, ".agents/limen"), { recursive: true });
	writeFileSync(join(root, ".agents/limen/picture.md"), "# The project's own picture role\n");
	assert.throws(() => resolvePreamble(root, "picture"), { message: R007_REFUSALS["role picture"] });
});

test("spawn picture refuses with the removal line and leaves no job, worktree or branch", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "picture", "work"]);
	assert.deepEqual([run.status !== 0, outputText(run)], [true, `${R007_REFUSALS["role picture"]}\n`]);
	assert.deepEqual(snapshot(p.root), before);
});

test("continue refuses a job whose record names the role picture, and leaves .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// No spawn starts a picture job any more, so a job recorded before the cut is planted: a finished one, renamed.
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	await editRecord(jobDir(p, parent), () => ({ role: "picture" }));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "x"]);
	assert.deepEqual([run.status !== 0, outputText(run)], [true, `${R007_REFUSALS["role picture"]}\n`]);
	assert.deepEqual(snapshot(p.root), before);
});

test("resolvePreamble throws the removal line of the role scout in a project without .agents/limen/scout.md", async (t) => {
	const { resolvePreamble } = await import("../src/runtime/roles.ts");
	const root = mkdtempSync(join(tmpdir(), "limen-role-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	assert.throws(() => resolvePreamble(root, "scout"), { message: SCOUT_REFUSAL });
});

// A-042: role prompts always come from the package, so a project file of a removed role's name brings it back no more.
test("resolvePreamble throws the removal line of the role scout although the project holds .agents/limen/scout.md", async (t) => {
	const { resolvePreamble } = await import("../src/runtime/roles.ts");
	const root = mkdtempSync(join(tmpdir(), "limen-role-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	mkdirSync(join(root, ".agents/limen"), { recursive: true });
	writeFileSync(join(root, ".agents/limen/scout.md"), "# The project's own scout role\n");
	assert.throws(() => resolvePreamble(root, "scout"), { message: SCOUT_REFUSAL });
});

test("spawn scout refuses with the removal line and leaves no job, worktree or branch", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "scout", "work"]);
	assert.deepEqual([run.status !== 0, outputText(run)], [true, `${SCOUT_REFUSAL}\n`]);
	assert.deepEqual(snapshot(p.root), before);
});

test("continue refuses a job whose record names the role scout, and leaves .limen/ unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// No spawn starts a scout job any more, so a job recorded before the cut is planted: a finished one, renamed.
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	await editRecord(jobDir(p, parent), () => ({ role: "scout" }));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "x"]);
	assert.deepEqual([run.status !== 0, outputText(run)], [true, `${SCOUT_REFUSAL}\n`]);
	assert.deepEqual(snapshot(p.root), before);
});

test("/limen highlight on in a coordinator session notifies the removal line and leaves the wake mute state unchanged", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// The fake engine runs the real wake hook and types each `/limen` line as a user would.
	const dir = join(p.parent, "coordinator");
	mkdirSync(dir);
	// A bare `/limen` toggles the mute state, so its notice shows the state the line before it left: off means unmuted.
	writeFileSync(join(dir, "task.md"), "/limen highlight on\n/limen\n");
	const args = ["--session-dir", join(dir, "session"), "--extension", WAKE, `@${join(dir, "task.md")}`];
	const env = { ...p.env, PI_SESSION_ID: "coord" };
	const session = spawn(p.pi, args, { cwd: p.root, env, stdio: "ignore" });
	await once(session, "exit");
	const notices = engineEvents(dir)
		.filter((event) => event.event === "notify")
		.map((event) => event.text ?? "");
	assert.equal(notices.length, 2, notices.join("\n"));
	assert.equal(notices[0], R006_REFUSALS.highlight);
	assert.match(notices[1] ?? "", /^limen wake off\b/);
});

test("every old flag has a feature, a ticket and a pointer, and --detached is not an old flag", async () => {
	const { OLD_FLAGS, removedFlag } = await import("../src/old-names.ts");
	for (const entry of OLD_FLAGS) {
		const empty = Object.entries({ feature: entry.feature, ticket: entry.ticket, instead: entry.instead })
			.filter(([, value]) => value.trim() === "")
			.map(([field]) => field);
		assert.deepEqual(empty, [], `old flag ${entry.command} ${entry.name}`);
	}
	for (const command of ["spawn", "continue", "group start"]) {
		assert.equal(removedFlag(command, "--detached"), undefined, command);
	}
});

test("every old name has a feature, a ticket and a pointer, and the command registry holds none of them", async () => {
	// Imported here, so the CLI tests above fail at their own assertions before the table exists.
	const { OLD_NAMES } = await import("../src/old-names.ts");
	const { COMMAND_NAMES } = await import("../src/registry.ts");
	for (const entry of OLD_NAMES) {
		const empty = Object.entries({ feature: entry.feature, ticket: entry.ticket, instead: entry.instead })
			.filter(([, value]) => value.trim() === "")
			.map(([field]) => field);
		assert.deepEqual(empty, [], `old name ${entry.name}`);
	}
	assert.deepEqual(
		OLD_NAMES.filter((entry) => COMMAND_NAMES.includes(entry.name)).map((entry) => entry.name),
		[],
	);
});

test("every old engine has a feature, a ticket and a pointer, and engineProfile refuses each with its line", async () => {
	const { OLD_ENGINES, removedEngine } = await import("../src/old-names.ts");
	const { engineProfile } = await import("../src/runtime/engine.ts");
	for (const entry of OLD_ENGINES) {
		const empty = Object.entries({ feature: entry.feature, ticket: entry.ticket, instead: entry.instead })
			.filter(([, value]) => value.trim() === "")
			.map(([field]) => field);
		assert.deepEqual(empty, [], `old engine ${entry.name}`);
		assert.throws(() => engineProfile(entry.name), { message: removedEngine(entry.name) }, entry.name);
	}
	// R-208: no command line names an engine since group start's --team went, so a job record is where one is read.
	assert.deepEqual(Object.fromEntries(OLD_ENGINES.map(({ name }) => [name, removedEngine(name)])), ENGINE_REFUSALS);
});

/**
 * D-046 (1): the `next` of each removed name whose successor is a fixed command or one built from the words after the
 * name, by the name as its refusal line shows it, first with no words after it and then with a job's token. Every other
 * removed command, flag, engine value and role has null, and the sentence of its line says what to do instead.
 */
const NEXTS: Readonly<Record<string, readonly [string, string]>> = {
	"picture tick": ["limen picture build", "limen picture build"],
	"picture watch": ["limen status", "limen status"],
	jobs: ["limen status --all", "limen show a1b2c3d4"],
	queue: ["limen seat queue", "limen seat queue"],
	sweep: ["limen seat sweep", "limen seat sweep"],
	prune: ["limen seat sweep", "limen seat sweep"],
	close: ["limen seat sweep", "limen seat sweep"],
	"group status --json": ["limen group status", "limen group status a1b2c3d4"],
	// R-136: with no finding the old words do not parse, so next names the new command's help.
	"group publish": ["limen group share --help", "limen group share a1b2c3d4"],
	// R-065: the old words without the lane are the same ticket new; with no title they do not parse.
	"ticket new --lane": ["limen ticket new --help", "limen ticket new a1b2c3d4"],
	// R-066 Change 6: the one command that writes the board, whatever words followed.
	"board --write": ["limen spec fix", "limen spec fix"],
	// R-165, A-045: the keeper's deterministic work is the board's fix, the command and the role alike.
	keeper: ["limen spec fix", "limen spec fix"],
	"role keeper": ["limen spec fix", "limen spec fix"],
	// R-181: with no role and no ticket number in the words, next names spawn's help, which shows the new form.
	"spawn --role": ["limen spawn --help", "limen spawn --help"],
	"spawn --review": ["limen spawn --help", "limen spawn --help"],
	// R-185: the same land without --yes; with no job the old words do not parse, so next names land's help.
	"land --yes": ["limen land --help", "limen land a1b2c3d4"],
	// R-208: the same group start without --team; with no folder the old words do not parse, so next names its help.
	"group start --team": ["limen group start --help", "limen group start a1b2c3d4"],
};

/** The `next` that NEXTS gives a removed name with no words after it. */
const nextOf = (name: string): string | null => NEXTS[name]?.[0] ?? null;

/** Every entry of the table of old names, by the name as its refusal line shows it. */
async function oldEntries() {
	const old = await import("../src/old-names.ts");
	return [
		...old.OLD_NAMES.map((entry) => [entry.name, entry] as const),
		...old.OLD_FLAGS.map((entry) => [`${entry.command} ${entry.name}`, entry] as const),
		...old.OLD_ENGINES.map((entry) => [`engine ${entry.name}`, entry] as const),
		...old.OLD_ROLES.map((entry) => [`role ${entry.name}`, entry] as const),
	];
}

test("D-046 (1): a removed name has a next only when its successor is a fixed command or one built from its words", async () => {
	// Imported here, so the CLI tests below fail at their own assertions before the function exists.
	const { oldNext } = await import("../src/parser.ts");
	const entries = await oldEntries();
	assert.deepEqual(
		Object.fromEntries(entries.map(([name, entry]) => [name, [oldNext(entry, []), oldNext(entry, ["a1b2c3d4"])]])),
		Object.fromEntries(entries.map(([name]) => [name, NEXTS[name] ?? [null, null]])),
	);
});

test("D-046 (3): every next of the table of old names is null or a command that main runs", async () => {
	const { oldNext } = await import("../src/parser.ts");
	for (const [, entry] of await oldEntries()) {
		for (const words of [[], ["a1b2c3d4"]]) {
			checkNext(oldNext(entry, words));
		}
	}
});

type Form = readonly [readonly string[], string | null];

/**
 * Runs each form in a fresh project with `modules` on; each must exit 2 with `REMOVED` and its `next`, and together
 * they leave the snapshot identical (T-38 (4)).
 */
async function refusesAsRemoved(
	t: TestContext,
	forms: readonly Form[],
	modules: readonly Module[] = [],
): Promise<void> {
	const p = await plant({ modules });
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const refused = forms.map(([args]) => {
		const run = limen(p, args);
		return [args.join(" "), run.status, readOutcome(run)];
	});
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[forms.map(([args, next]) => [args.join(" "), 2, { class: "usage", code: "REMOVED", next }]), before],
	);
}

test("REMOVED: every removed command and subcommand on the command line exits 2 and names what replaced it", async (t) => {
	// `jobs` names one of two new forms; the test below holds both.
	const forms = OLD_NAMES.filter((old) => old.name !== "jobs").map(
		(old) => [old.name.split(" "), nextOf(old.name)] as const,
	);
	await refusesAsRemoved(t, forms);
});

test("REMOVED: every removed flag on the command line exits 2 and names what replaced it", async (t) => {
	await refusesAsRemoved(
		t,
		OLD_FLAGS.map((old) => [[...old.command.split(" "), old.name], nextOf(`${old.command} ${old.name}`)] as const),
	);
});

test("REMOVED: group status with a group id and the removed --json names group status with that id", async (t) => {
	await refusesAsRemoved(t, [
		[["group", "status", "a1b2c3d4", "--json"], "limen group status a1b2c3d4"],
		[["group", "status", "--json", "a1b2c3d4"], "limen group status a1b2c3d4"],
	]);
});

/** The job of the first team of the one group of `p`, which its start launched. */
function startedTeam(p: Plant): string {
	const [id = ""] = readdirSync(join(p.root, ".limen/groups")).filter((name) => !name.startsWith("."));
	return JSON.parse(readFileSync(join(p.root, ".limen/groups", id, "run.json"), "utf8")).members[0]?.id ?? "";
}

/** The refusal of group start's `--team` (R-208), written out so that a change of wording fails here. */
const TEAM_REFUSAL =
	"limen group start --team was removed with teams' routes from the owner's routes file (R-208); a group's teams are the entries of the team list of .agents/limen/routes.json in the published copy, team-1 first, each a provider, model and reasoning level; the owner changes the file through the owner channel's land-owner";

// R-208 Change 3, Decision 5, T-18: a group's teams take their routes from the team list of the published routes file,
// so --team, given once or more, refuses with the same start without it in next, every other flag kept, which runs.
test("REMOVED: group start with --team exits 2, names the same start without --team in next with its other flags, which runs, and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["group"] });
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	const folder = dirname(TICKET);
	const flags = ["--rounds", "draft,final", "--workers", "1", "--timeout", "30m", "--detached"];
	const forms: readonly Form[] = [
		[["group", "start", folder, "--team", "pi:p/m:high"], `limen group start ${folder}`],
		[
			["group", "start", folder, "--team", "pi:p/m:high", "--team=pi:p/m:low", ...flags],
			`limen group start ${folder} ${flags.join(" ")}`,
		],
	];
	const before = snapshot(p.root);
	const refused = forms.map(([args]) => {
		const run = limen(p, args);
		return [args.join(" "), run.status, readOutcome(run), outputText(run)];
	});
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[
			forms.map(([args, next]) => [args.join(" "), 2, { class: "usage", code: "REMOVED", next }, `${TEAM_REFUSAL}\n`]),
			before,
		],
	);
	const started = limen(p, shellWords(forms[1]?.[1] ?? "").slice(1));
	assert.equal(started.status, 0, started.stderr);
	waitJob(p, startedTeam(p));
});

// R-136 (T-18): "publish" names only the owner channel's publication of main, so a member whose prompt still says
// group publish gets the new form with its own words in next, which the reader of the final line parses as main would.
test("REMOVED: group publish exits 2, says it was renamed, writes nothing and names group share with the same words in next", async (t) => {
	const p = await plant({ modules: ["group"] });
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["group", "publish", "--team", "team-1", "renamed finding"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0], snapshot(p.root)],
		[
			2,
			{ class: "usage", code: "REMOVED", next: "limen group share 'renamed finding' --team team-1" },
			"limen group publish was renamed to limen group share (R-136)",
			before,
		],
	);
});

test("REMOVED: every removed role as spawn's first word exits 2 and names what replaced it", async (t) => {
	await refusesAsRemoved(
		t,
		OLD_ROLES.map((old) => [["spawn", old.name, "work"], nextOf(`role ${old.name}`)] as const),
	);
});

// T-18, R-181 Decision (1): the role is spawn's first word and a ticket's job takes its number, so --role and --review
// refuse with the spawn they stand for in next: the role, then the one ticket number the old task named, a reviewer's
// pins kept, a quality pass's flags alone, or another module role's task words and flags. D-251 (6), R-215: the research
// runner alone starts a researcher and a judge, so their old form names the submit of a researcher's task words, and
// for a judge the submit's help.
test("REMOVED: spawn --role and spawn --review exit 2, name the new form built from the old words in next, and leave the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const task = "Implement F001. Ticket: spec/features/active/F001-demo/ticket.md";
	const forms: readonly Form[] = [
		[["spawn", "--role", "worker", task], "limen spawn worker F001"],
		[["spawn", "--role=worker", task], "limen spawn worker F001"],
		[
			["spawn", "--review", "--branch", "limen/x", "--head", "a1b2c3d4", task],
			"limen spawn reviewer F001 --head a1b2c3d4",
		],
		[["spawn", "--role", "researcher", "--detached", "read the notes"], "limen research submit 'read the notes'"],
		[["spawn", "--role", "judge", "weigh both reports"], "limen research submit --help"],
		// R-079 Decision 8: Limen writes a quality pass's task, so its new form takes none of the old words.
		[
			["spawn", "--role", "quality", "--detached", "--priority", "1", "review the code"],
			"limen spawn quality --priority 1",
		],
		[["spawn", "--review", "--branch", "limen/x", "say reviewed"], "limen spawn --help"],
	];
	const before = snapshot(p.root);
	const refused = forms.map(([args]) => {
		const run = limen(p, args);
		return [args.join(" "), run.status, readOutcome(run)];
	});
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[forms.map(([args, next]) => [args.join(" "), 2, { class: "usage", code: "REMOVED", next }]), before],
	);
});

// T-37, R-215 Decision 1 (2): stdin's `-` carries no task words, as spawn's own refusal of a researcher takes it, so
// the old form names the submit's help, not a submit of `-`, which the submit refuses.
test("REMOVED: spawn --role researcher - names the help of limen research submit in next, since - carries no task words", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "--role", "researcher", "-"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[2, { class: "usage", code: "REMOVED", next: "limen research submit --help" }, before],
		run.stderr,
	);
});

/** The line of spawn's removed `--role` (R-181), written out so that a change of wording fails here. */
const ROLE_FLAG_LINE =
	"limen spawn --role was removed with jobs spawned by their ticket's number (R-181); the role is spawn's first word: limen spawn worker F012 or limen spawn reviewer F012 by the ticket's number, and limen spawn quality for a quality pass; a research question is limen research submit \"question\", whose researchers and judge Limen starts";

// D-251 (6), (13), R-215 Change 2: no spawn starts a researcher any more, so the line of the old role flag teaches the
// submit that asks a research question, and no spawn of a researcher.
test("REMOVED: the line of spawn --role names limen research submit for a research question, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "--role", "worker", "say done"]);
	assert.deepEqual([run.status, outputText(run), snapshot(p.root)], [2, `${ROLE_FLAG_LINE}\n`, before], run.stderr);
});

// T-18, A-012, R-185 Change 2: land asks nothing, in a terminal or out of it, so --yes, which skipped its question,
// refuses before anything is read, with the same land without it in next, its other flags kept.
test("REMOVED: limen land <id> --yes exits 2, says why, names the same land without --yes in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const forms: readonly Form[] = [
		[["land", "a1b2c3d4", "--yes"], "limen land a1b2c3d4"],
		[["land", "--yes", "a1b2c3d4", "--keep-open"], "limen land a1b2c3d4 --keep-open"],
		[
			["land", "a1b2c3d4", "--onto", "main", "--yes", "--note", "two words"],
			"limen land a1b2c3d4 --onto main --note 'two words'",
		],
	];
	const before = snapshot(p.root);
	const refused = forms.map(([args]) => {
		const run = limen(p, args);
		return [args.join(" "), run.status, readOutcome(run), outputText(run)];
	});
	const line =
		"limen land --yes was removed with a land that asks nothing (R-185); land asks no question and refuses until its conditions hold; run the same land without --yes\n";
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[forms.map(([args, next]) => [args.join(" "), 2, { class: "usage", code: "REMOVED", next }, line]), before],
	);
});

/** The first lines of the refusals of the renamed `queue` and the split `jobs`, which say what happened to them. */
const JOBS_LINE =
	"limen jobs was split into limen status --all, which lists every job, and limen show <job>, which shows one (R-014)";
const QUEUE_LINE = "limen queue was renamed to limen seat queue (R-014)";

test("REMOVED: limen jobs <ref> names limen show <ref>, and every other form of limen jobs names limen status --all", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const forms = [
		[["jobs", "a1b2c3d4"], "limen show a1b2c3d4"],
		[["jobs"], "limen status --all"],
		[["jobs", "--all"], "limen status --all"],
		[["jobs", "--running"], "limen status --all"],
		[["jobs", "--label", "x"], "limen status --all"],
	] as const;
	const before = snapshot(p.root);
	const refused = forms.map(([args]) => {
		const run = limen(p, args);
		return [args.join(" "), run.status, readOutcome(run), outputText(run).split("\n")[0]];
	});
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[forms.map(([args, next]) => [args.join(" "), 2, { class: "usage", code: "REMOVED", next }, JOBS_LINE]), before],
	);
});

test("REMOVED: the shared parser reads the words of limen jobs, so limen jobs -- a1b2c3d4 names limen show a1b2c3d4", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const run = limen(p, ["jobs", "--", "a1b2c3d4"]);
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[2, { class: "usage", code: "REMOVED", next: "limen show a1b2c3d4" }],
	);
});

/** The `next` of the refusal of `limen jobs` with `words` after it, as `main` reads the command line. */
function jobsNext(words: readonly string[]): string | null {
	try {
		commandOf(["jobs", ...words]);
	} catch (error) {
		if (error instanceof LimenError && error.code === "REMOVED") {
			return error.next;
		}
		throw error;
	}
	return assert.fail(`limen jobs ${words.join(" ")} was not refused`);
}

// D-045 (2), D-046: a flag among the old words asks for the list, so only a job word alone names `show`, and the word
// goes into the command as a shell reads it back.
test("REMOVED: a form of limen jobs with a flag names limen status --all, a ref alone names limen show <ref>, and each next is a command main runs", () => {
	const forms: ReadonlyArray<readonly [readonly string[], string]> = [
		[[], "limen status --all"],
		[["--all"], "limen status --all"],
		[["--running"], "limen status --all"],
		[["--active"], "limen status --all"],
		[["--label", "x"], "limen status --all"],
		[["--bogus"], "limen status --all"],
		[["--all", "a1b2c3d4"], "limen status --all"],
		[["a1b2c3d4", "--running"], "limen status --all"],
		[["a1b2c3d4"], "limen show a1b2c3d4"],
		[["--", "a1b2c3d4"], "limen show a1b2c3d4"],
		[["--", "--all"], "limen show -- --all"],
		[["a b"], "limen show 'a b'"],
	];
	const nexts = forms.map(([words]) => jobsNext(words));
	assert.deepEqual(
		nexts,
		forms.map(([, next]) => next),
	);
	for (const next of nexts) {
		checkNext(next);
	}
});

// D-097 (4) (b), (k), T-18: prune, retire and the close of leftover Herdr tabs are daily steps of the seat sweep, with
// no command of their own; `--dry-run` goes with prune, since an archive move can be undone (z. 29).
test("REMOVED: limen prune, with or without its flags, and limen close exit 2, say what they became and name limen seat sweep", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const forms = [["prune"], ["prune", "--retire", "--dry-run"], ["close", "F012"]] as const;
	const before = snapshot(p.root);
	const refused = forms.map((args) => {
		const run = limen(p, args);
		return [run.status, readOutcome(run), outputText(run).split("\n")[0]];
	});
	const prune = "limen prune became the daily prune and retire of limen seat sweep (R-101)";
	const close = "limen close became the daily close of leftover Herdr tabs in limen seat sweep (R-101)";
	const outcome = { class: "usage", code: "REMOVED", next: "limen seat sweep" };
	assert.deepEqual(refused, [
		[2, outcome, prune],
		[2, outcome, prune],
		[2, outcome, close],
	]);
	assert.deepEqual(snapshot(p.root), before);
});

test("REMOVED: limen queue exits 2, says it was renamed and names limen seat queue", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const run = limen(p, ["queue"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0]],
		[2, { class: "usage", code: "REMOVED", next: "limen seat queue" }, QUEUE_LINE],
	);
});

/** The refusal of the cut seat rules, written out so that a change of wording fails here. */
const RULE_LINE =
	"limen rule was removed with seat rules (R-102); Limen itself resumes a job the subscription limit stopped, 5 minutes after the reset (limen seat sweep), and limen decide records a time-bound instruction in the owner's own words for one project";

// A-010, D-097 (6) (c): no process sets a text that Limen hands to every coordinator or a priority that holds other
// jobs; the line names the automatic resume, which took over the rules' one use, and `limen decide`, which records a
// time-bound instruction from the owner's quoted words (T-42 (2), R-072); that needs the owner's words, so no command
// line stands in `next`, which is null (D-046 (1)).
test("REMOVED: limen rule and each of its old subcommands exit 2 with the removal line and leave the seat folder without rules/", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const forms = [
		["rule"],
		["rule", "set", "x", "--until", "1h", "text"],
		["rule", "end", "x", "done"],
		["rule", "timer", ".limen/rules/x", "1-1"],
	];
	const before = snapshot(p.root, ["../.limen"]);
	const refused = forms.map((args) => {
		const run = limen(p, args);
		return [run.status, readOutcome(run), outputText(run)];
	});
	assert.deepEqual(
		refused,
		forms.map(() => [2, { class: "usage", code: "REMOVED", next: null }, `${RULE_LINE}\n`]),
	);
	assert.deepEqual([snapshot(p.root, ["../.limen"]), existsSync(join(p.parent, ".limen", "rules"))], [before, false]);
});

/** The refusal of the cut group wait, written out so that a change of wording fails here. */
const GROUP_WAIT_LINE =
	"limen group wait was removed with Limen's delivery of workers' ends (R-207); a member's turn stays open while its workers run, and their ends reach it as messages";

// D-042, R-207 Decision 2: a team's job holds its run open while a worker of its team runs, and each batch of the
// group's events reaches it as a message, so no command takes the wait's place and next is null (D-046 (1)), whatever
// words a member's older prompt gives it.
test("REMOVED: limen group wait, with or without its old words, exits 2 with the removal line and next null, and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["group"] });
	t.after(() => p.cleanup());
	const forms = [
		["group", "wait"],
		["group", "wait", "--timeout", "5s"],
		["group", "wait", "a1b2c3d4"],
	];
	const before = snapshot(p.root);
	const refused = forms.map((args) => {
		const run = limen(p, args);
		return [run.status, readOutcome(run), outputText(run)];
	});
	assert.deepEqual(
		[refused, snapshot(p.root)],
		[forms.map(() => [2, { class: "usage", code: "REMOVED", next: null }, `${GROUP_WAIT_LINE}\n`]), before],
	);
});

// R-066 Change 6, A-045: `--write` rewrote NOW and PROVEN in the file; `limen spec fix` commits the whole board now.
test("REMOVED: limen board --write exits 2, says limen spec fix commits the board, names it in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["board", "--write"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			2,
			{ class: "usage", code: "REMOVED", next: "limen spec fix" },
			"limen board --write was removed with the generated board (R-066); limen spec fix commits spec/build.md generated from the ticket folders\n",
			before,
		],
		run.stderr,
	);
});

/** The refusal of the cut keeper, the command's and the role's, written out so that a change of wording fails here. */
const KEEPER_INSTEAD = "limen spec fix commits spec/build.md generated from the ticket folders";

// R-165, A-045, T-18: a model job fixed the links after the work; `limen spec fix` does that work as a script, and
// land refuses a board that differs from the generated one, so the name exits 2 with its replacement in next.
test("REMOVED: limen keeper with its old words exits 2, says limen spec fix commits the board, names it in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["keeper", TICKET, "--job", NO_JOB]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			2,
			{ class: "usage", code: "REMOVED", next: "limen spec fix" },
			`limen keeper was removed with the spec keeper (R-165); ${KEEPER_INSTEAD}\n`,
			before,
		],
		run.stderr,
	);
});

// R-165 Change 3: a keeper job recorded before the cut is history; a continuation of it refuses as one of the role
// scout does.
test("REMOVED: continue of a job whose record names the role keeper exits 1 with the removal line, names limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await settled(p, parent, t.signal);
	await editRecord(jobDir(p, parent), () => ({ role: "keeper" }));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "x"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "REMOVED", next: "limen spec fix" },
			`role keeper was removed with the spec keeper (R-165); ${KEEPER_INSTEAD}\n`,
			before,
		],
		run.stderr,
	);
});
