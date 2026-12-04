// S4 · Steering and context injection. A running worker gets each coordinator steer once, in order, with its origin
// first, at the end of its next tool result or as a steer when a turn ends with no tool call, never an inbox entry
// without a valid envelope, and an ended one refuses a late steer; the model gets the
// project's guidance once, in the session's context message and never in the system prompt, also after a second
// `limen init` over old hook copies, and the package's register, never the project's; `limen continue` resumes the old
// session with the parent's extensions or a replacement.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { registrationFile } from "../src/runtime/coordinator-registration.ts";
import { coordinatorHooks } from "../src/runtime/coordinator-session.ts";
import {
	engineEvents,
	engineViews,
	git,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	type Plant,
	plant,
	registerThisProcess,
	release,
	republish,
	spawnJob,
	startedJob,
	until,
	waitJob,
	within,
} from "./plant.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
const FLAGS = ["--detached"];
// One marker per project guidance source; the package capability frame and its cue are read from their own file.
const STYLE = "style-marker-s4";
// A project register, which every Limen text coming from the package leaves unread (A-039).
const REGISTER = "register-marker-s4";
const VISION = "vision-marker-s4";
const BOARD = "board-body-marker-s4";
// The frame and the cue as the model gets them, without the source comment under each heading (T-09).
const [, FRAME = "", CUE = ""] = readFileSync(`${PACKAGE}templates/capability.md`, "utf8")
	.replace(/^<!-- source: .* -->\n/gm, "")
	.split(/\s*## \w+\s*|\s+$/);
// A sentence of the package's agent register (`templates/registers/agent.md`, `## Shared`), which every role gets.
const PACKAGED = "Keep what you ran apart from what you believe, because the reader acts on each in a different way.";

let p: Plant;
let parent = "";
// The fake engine's folder of the coordinator session that the first test runs.
let coord = "";
let first = "";
let second = "";
before(async () => {
	p = await plant();
	const files: Record<string, string> = {
		".agents/limen/styleguide.md": `# Styleguide\n\n${STYLE}\n`,
		".agents/limen/communication.md": `# Communication\n\n${REGISTER}\n`,
		"spec/vision.md": `# Vision\n\n${VISION}\n`,
		"spec/build.md": `# Build\n\n## NOW\n\n- ${BOARD}\n`,
		// A copy an old `limen init` planted; a Pi started without --no-extensions loads every .ts in this folder.
		".pi/extensions/limen-communication.ts": `export { default } from ${JSON.stringify(join(PACKAGE, "hook/communication.ts"))};\n`,
	};
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(p.root, path)), { recursive: true });
		writeFileSync(join(p.root, path), text);
	}
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "project guidance and old hook copies");
	// The prompts read the project's guidance from its published copy (R-133).
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	first = join(p.parent, "first.ts");
	second = join(p.parent, "second.ts");
	// The mode is given, so no umask makes a selected extension group-writable, which spawn refuses (R-128).
	for (const path of [first, second]) {
		writeFileSync(path, "export default () => {};\n", { mode: 0o644 });
	}
});
after(() => p.cleanup());

const count = (text: string, marker: string) => text.split(marker).length - 1;
/** The text of every record of the model's first call in the fake engine's folder `dir`, under the bridge (T-31 (1)). */
const firstView = (dir: string) => (engineViews(dir)[0]?.messages ?? []).flatMap((record) => record.text).join("\n");
const steers = (dir: string) => engineEvents(dir).flatMap((entry) => (entry.event === "steer" ? [entry.text] : []));
const argv = (id: string): string[] => JSON.parse(jobFile(p, id, "fake-argv.json"));
const extensions = (id: string) =>
	argv(id).flatMap((value, index, all) => (value === "--extension" ? [all[index + 1] ?? ""] : []));

// A-086: under the bridge the system prompt reaches no model, so the guidance rides the context message; the board
// rides the run as its digest, which a session's first run gets (A-037).
test("a second init removes old hook copies, so a coordinator's model gets each guidance source once, the package's register and not the project's", async () => {
	const init = limen(p, ["init"]);
	assert.equal(init.status, 0, init.stderr);
	// The coordinator gets every coordinator hook of the running package by its own path, as its start tool passes them
	// (R-130), and whatever .ts the project's .pi/extensions still holds, as a Pi started by hand would load it.
	coord = join(p.parent, "coord");
	mkdirSync(coord);
	writeFileSync(join(coord, "task.md"), "say hi\n");
	const loaded = [
		...coordinatorHooks(),
		...readdirSync(join(p.root, ".pi/extensions")).map((name) => join(p.root, ".pi/extensions", name)),
	].flatMap((path) => ["--extension", path]);
	const child = spawn(p.pi, ["--session-dir", join(coord, "session"), ...loaded, `@${join(coord, "task.md")}`], {
		cwd: p.root,
		env: p.env,
		stdio: "ignore",
	});
	const { promise, resolve } = Promise.withResolvers<number | null>();
	child.once("exit", resolve);
	assert.equal(await promise, 0);
	assert.deepEqual(
		[STYLE, REGISTER, PACKAGED, VISION, BOARD, FRAME].map((marker) => count(firstView(coord), marker)),
		[1, 0, 1, 1, 1, 1],
		"styleguide, project register, package register, vision, board, capability frame",
	);
	assert.deepEqual(readdirSync(join(p.root, ".pi/extensions")), []);
});

/** The board digest of the board the first test commits: its NOW under one heading, in its tag pair (A-037). */
const DIGEST = `<limen-board>\n## Board digest (spec/build.md)\n## NOW\n\n- ${BOARD}\n</limen-board>`;

// D-120: the digest rides the run as the cue does, so it ends the run's prompt and the frozen prefix stays.
test("A-037: a coordinator's first model call ends with the board digest, right after the turn cue", () => {
	const prompt = (engineViews(coord)[0]?.messages.at(-1)?.text ?? []).join("\n");
	assert.equal(prompt.endsWith(`\n</limen-turn-cue>\n\n${DIGEST}`), true, prompt.slice(-300));
});

test("A-086: the system prompt a coordinator's hooks return holds none of the guidance sources", () => {
	const system = readFileSync(join(coord, "fake-system.txt"), "utf8");
	assert.deepEqual(
		[STYLE, REGISTER, VISION, BOARD, FRAME].map((marker) => count(system, marker)),
		[0, 0, 0, 0, 0],
		"styleguide, register, vision, board, capability frame",
	);
});

/**
 * Registers this process as the project's coordinator for the test `t`, so the `limen steer` it runs, a child of this
 * process, is the registered coordinator's (gate 2 §2); the registration goes after the test, so the later tests' jobs
 * are created as before.
 */
async function asCoordinator(t: TestContext): Promise<void> {
	await registerThisProcess(p.root);
	t.after(() => rm(registrationFile(p.root), { force: true }));
}

// A-028: the hook names a steer's origin first, so the worker reads the coordinator's text as its correction. The fake's
// task makes no tool call, so its one turn ends with none, where the hook sends each pending steer (R-149).
test("a running worker gets each coordinator steer once, in order, as a coordinator correction; an ended one refuses a late steer and writes nothing", async (t) => {
	parent = spawnJob(p, "block", [...FLAGS, "--extension", first, "--priority", "3"]);
	const dir = jobDir(p, parent);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await asCoordinator(t);
	for (const text of ["one", "two"]) {
		assert.equal(limen(p, ["steer", parent, text]).status, 0);
	}
	await release(dir, t.signal);
	assert.equal(waitJob(p, parent), "done");
	// The engine has exited, so every delivery it will ever get is recorded; each is its inbox text after its origin,
	// since the appendix that asked to log a change in the task note is cut (A-044).
	assert.deepEqual(steers(dir), ["Coordinator correction: one", "Coordinator correction: two"]);
	const before = readdirSync(join(dir, "steer"), { recursive: true }).sort();
	const late = limen(p, ["steer", parent, "late"]);
	assert.equal(late.status, 1);
	assert.deepEqual(readdirSync(join(dir, "steer"), { recursive: true }).sort(), before);
});

// A-028, R-053 → Migration: an entry another process wrote by hand, or plain text an older run left, never reaches the
// model; it is kept in steer/rejected with a line in the job's log, and the steers after it still arrive. The steer
// test above owns the delivered text (T-29 (3)).
test("an inbox entry without a valid envelope never reaches a running worker's model: it moves to steer/rejected with a log line, and the next steer arrives", async (t) => {
	const id = spawnJob(p, "block");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await asCoordinator(t);
	// Written beside the inbox and moved in whole, so the hook never reads it half-written.
	writeFileSync(join(dir, "steer", "plain"), "check the logs\n");
	renameSync(join(dir, "steer", "plain"), join(dir, "steer", "inbox", "0001"));
	// Bounded, so a hook that delivers the entry instead fails the test rather than holding it open.
	const moved = await within(dir, () => existsSync(join(dir, "steer", "rejected", "0001")), 10_000);
	assert.equal(moved, true, "the entry is in steer/rejected");
	assert.equal(limen(p, ["steer", id, "after"]).status, 0);
	await release(dir, t.signal);
	assert.equal(waitJob(p, id), "done");
	const line = 'steer rejected: steer/inbox/0001: expected JSON, got "check the logs"; moved to steer/rejected/0001';
	// One steer reached the engine, at the end of its turn with no tool call, and the hook delivered entry 0002, the one
	// `limen steer` wrote.
	assert.deepEqual(
		{
			steers: steers(dir).length,
			delivered: readdirSync(join(dir, "steer", "delivered")),
			rejected: readFileSync(join(dir, "steer", "rejected", "0001"), "utf8"),
			logged: jobFile(p, id, "log").includes(`] ${line}\n`),
		},
		{ steers: 1, delivered: ["0002"], rejected: "check the logs\n", logged: true },
	);
});

// R-149, D-207 (1): the bridge 5.0.3 hands a running query only the tool results after the model's last message and
// holds a user message to the query's end, so a steer sent while the worker works ends its next tool result, after the
// tool's own output, and the model reads it in the same query (T-31 (1): the fake's view under the bridge).
test("a steer sent while a worker works reaches its model at the end of its next tool result, with no message", async (t) => {
	const id = spawnJob(p, "tool true\nblock\ntool true");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	await asCoordinator(t);
	assert.equal(limen(p, ["steer", id, "one"]).status, 0);
	await release(dir, t.signal);
	assert.equal(waitJob(p, id), "done");
	// The model's last call answers the second tool call, so its view ends with that call's result.
	const result = engineViews(dir).at(-1)?.messages.at(-1);
	assert.deepEqual(
		{ result, steers: steers(dir) },
		{
			result: {
				role: "tool",
				text: ["(no output)", "Coordinator correction: one"],
				tools: ["mcp__custom-tools__bash"],
			},
			steers: [],
		},
	);
});

// D-134 (3): the board pointer went with the cut of the job's board line; every job role's text forbids board edits.
test("a worker's first model call carries the package's register, styleguide, frame and cue once, a vision pointer, and no board body", () => {
	const viewed = firstView(jobDir(p, parent));
	const seen = [STYLE, REGISTER, PACKAGED, FRAME, CUE].map((marker) => count(viewed, marker));
	assert.deepEqual(seen, [1, 0, 1, 1, 1], "styleguide, project register, package register, capability frame and cue");
	assert.ok(viewed.includes("`spec/vision.md`"), "vision pointer");
	const absent = [VISION, BOARD].map((marker) => count(viewed, marker));
	assert.deepEqual(absent, [0, 0], "a worker reads the vision itself, never gets the board body");
});

test("A-086: the system prompt a worker's hooks return holds none of its guidance sources", () => {
	const system = jobFile(p, parent, "fake-system.txt");
	assert.deepEqual(
		[STYLE, REGISTER, FRAME].map((marker) => count(system, marker)),
		[0, 0, 0],
		"styleguide, register, capability frame",
	);
});

test("continue resumes the parent's session, linked, with its extensions or a replacement", () => {
	const parentRecord = jobRecord(p, parent)?.extensions;
	const transcript = readFileSync(join(jobDir(p, parent), "session/fake.jsonl"), "utf8");
	const continued = (flags: readonly string[]) => {
		const run = limen(p, ["continue", parent, "say next", "--detached", ...flags]);
		const id = startedJob(run);
		assert.equal(waitJob(p, id), "done");
		return id;
	};
	const inherited = continued([]);
	assert.equal(jobRecord(p, inherited)?.parent, parent);
	// The child's first prompt names no task note, which is cut (A-044).
	assert.equal(jobFile(p, inherited, "fake-context.txt").includes("note.md"), false);
	const resumed = readFileSync(join(jobDir(p, inherited), "session/fake.jsonl"), "utf8");
	assert.ok(resumed.startsWith(transcript) && resumed.length > transcript.length, "the child's transcript grows");
	assert.deepEqual(extensions(inherited).slice(-1), [first]);
	const replaced = continued(["--extension", second, "--priority", "1"]);
	assert.deepEqual(extensions(replaced).slice(-1), [second]);
	assert.equal([parent, inherited, replaced].map((id) => jobRecord(p, id)?.priority).join(), "3,3,1");
	assert.equal(extensions(replaced).includes(first), false);
	assert.deepEqual(jobRecord(p, parent)?.extensions, parentRecord);
});
