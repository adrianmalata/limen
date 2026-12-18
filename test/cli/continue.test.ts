// `limen continue`: what a continuation takes over from its parent, what it builds anew, and when it refuses.
import assert from "node:assert/strict";
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, describe, type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { arrayOf, string } from "../../src/boundary.ts";
import type { JobRecord } from "../../src/job/record.ts";
import { withLock } from "../../src/lock.ts";
import { limenCommand } from "../../src/parser.ts";
import { engineInstallAt } from "../../src/platform/engine-install.ts";
import type { Module } from "../../src/project/modules.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import type { BridgeView } from "../../src/runtime/bridge-view.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { processIdentity } from "../../src/runtime/reap.ts";
import type { Criterion } from "../../src/spec/acceptance.ts";
import { checkedJson } from "../checked-json.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { matchReference } from "../references.ts";
import { snapshot } from "../snapshot.ts";
import {
	BRIDGED,
	commitWithBoard,
	copiedSha,
	damagedArchive,
	damagedLiveJob,
	damageMessage,
	editRecord,
	engineArgs,
	engineInstallRoot,
	engineLines,
	engineViews,
	git,
	jobDir,
	jobEnded,
	jobFile,
	jobRecord,
	jobState,
	limen,
	moduleRequest,
	noWorktreeOf,
	publishResearcherList,
	type Run,
	registerThisProcess,
	release,
	repository,
	republish,
	reviewToFile,
	roundsEscalation,
	spawnJob,
	spentRounds,
	startedJob,
	switchModules,
	type TestProject,
	TICKET,
	testProject,
	transcriptEntry,
	until,
	waitJob,
	workAt,
	workspaceTicket,
	writeLimits,
	writeRecord,
	writeRoutes,
} from "../test-project.ts";

/** A job id that names no job: a usage error comes before any record is read. */
const NO_JOB = "2026-11-18-none-1a2b3c4d";

test("limen continue: a continuation started from a subdirectory of the project continues its parent and ends done", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await jobEnded(p, parent, t.signal);
	const run = limen(p, ["continue", parent, "say continued"], { cwd: join(p.root, "spec") });
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	await jobEnded(p, id, t.signal);
	assert.deepEqual([jobRecord(p, id)?.parent, jobState(p, id)], [parent, "done"]);
});

// D-046 (3): the sentence is text for the coordinator, so it is the last text line, and nothing follows in `next`.
test("a continuation says to end the turn on its last text line and ends with a null next and the job in ids", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await jobEnded(p, parent, t.signal);
	const run = limen(p, ["continue", parent, "say continued"]);
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	await jobEnded(p, id, t.signal);
	assert.deepEqual(
		[outputText(run).trimEnd().split("\n").at(-1), readOutcome(run)],
		["End your turn; Limen wakes you when the job ends.", { class: "ok", code: null, next: null, ids: { job: id } }],
	);
});

// D-242 (2), R-067's point 8: Limen builds a ticket's task at a spawn (T-07); a continuation goes on in the same session,
// which holds that task, so its task is the coordinator's instruction alone, with no template.
test("a continuation of a ticket's worker has the coordinator's instruction as its whole task, with none of the ticket's sections", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const id = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual(
		[waitJob(p, id), readFileSync(join(jobDir(p, id), "task.md"), "utf8"), jobRecord(p, id)?.ticket],
		["done", "say next\n", TICKET],
	);
});

/** The file of the first review of the project's ticket F001 that a filing names on main (R-070). */
const FILED_REVIEW = "spec/features/active/F001-demo/review-1.md";

/**
 * Writes a reviewer of the project's ticket that ended done with `verdict` on the branch of the worker `worker` of `p`,
 * its review filed as `FILED_REVIEW`, as its end and its filing write it (`reviewToFile`).
 */
async function filedReviewOf(p: TestProject, worker: string, verdict: "PASS" | "FAIL"): Promise<void> {
	const at = "2026-12-08T10:00:00.000Z";
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at };
	const filing = { outcome: "filed", path: FILED_REVIEW, commit: "0".repeat(40), runner, endedAt: at } as const;
	const branch = jobRecord(p, worker)?.branch ?? "";
	await reviewToFile(p, "2026-12-08-review-0f1e2d3c", { verdict, fields: { branch, filing } });
}

// T-05 3a, D-242 (3): after a FAIL the writing job goes on with the reviewer's findings as its brief, so code names the
// filed review before the coordinator's instruction, as a repair's task names it (R-183).
test("a continuation of a ticket's worker after a filed FAIL of its branch has the Prior findings line with main:<path> before the coordinator's instruction", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	assert.equal(waitJob(p, parent), "done");
	await filedReviewOf(p, parent, "FAIL");
	const id = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual(
		[waitJob(p, id), readFileSync(join(jobDir(p, id), "task.md"), "utf8")],
		["done", `Prior findings: main:${FILED_REVIEW}\n\nsay next\n`],
	);
});

// D-242 (3): a PASS holds no blocking finding, so the continuation's task is the coordinator's instruction alone.
test("a continuation of a ticket's worker after a filed PASS of its branch has the coordinator's instruction alone", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	assert.equal(waitJob(p, parent), "done");
	await filedReviewOf(p, parent, "PASS");
	const id = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual([waitJob(p, id), readFileSync(join(jobDir(p, id), "task.md"), "utf8")], ["done", "say next\n"]);
});

/** The provider, the model and the reasoning level that the engine of the job `id` was started with. */
function engineRoute(p: TestProject, id: string): readonly (string | undefined)[] {
	const argv = engineArgs(p, id);
	return ["--provider", "--model", "--thinking"].map((flag) =>
		argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined,
	);
}

/** Gives the worker's entry of the project's routes file `fields` and publishes it, as the owner channel would. */
async function routeWorker(p: TestProject, fields: Readonly<Record<string, string>>): Promise<void> {
	await writeRoutes(p.root, { worker: fields });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

// A-030: a continuation runs on the route its parent ran on, its provider and reasoning level included, never one the
// routes file names since, so the owner's later change of the file does not change a job half way.
test("a continuation runs on its parent's recorded route and time limit, provider and reasoning level included, after the routes file changed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await routeWorker(p, { provider: "first-p", model: "first-m", thinking: "low", timeout: "45m" });
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	await routeWorker(p, { provider: "later-p", model: "later-m", thinking: "xhigh", timeout: "10m" });
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual(
		[jobRecord(p, child)?.route, engineRoute(p, child)],
		[
			{ engine: "pi", provider: "first-p", model: "first-m", thinking: "low", timeout: 45 * 60_000 },
			["first-p", "first-m", "low"],
		],
	);
});

/** A finished worker of `p` whose record holds no model, provider, reasoning level or time limit, as before D-043. */
async function routelessParent(p: TestProject): Promise<string> {
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	await editRecord(jobDir(p, parent), () => ({ route: { engine: "pi", model: null, provider: null, thinking: null } }));
	return parent;
}

// R-034 open point 4, Change 3: a record from before D-043 holds no model, and before this ticket none holds a time
// limit, so its continuation takes its role's route and time limit from the routes file, never a package default.
test("a continuation of a parent whose record holds no model and no time limit runs on its role's route and time limit from the routes file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await routelessParent(p);
	await routeWorker(p, { provider: "file-p", model: "file-m", thinking: "medium", timeout: "30m" });
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual(
		[jobRecord(p, child)?.route, engineRoute(p, child)],
		[
			{ engine: "pi", provider: "file-p", model: "file-m", thinking: "medium", timeout: 30 * 60_000 },
			["file-p", "file-m", "medium"],
		],
	);
});

// T-03, A-030: LIMEN_WORKER_MODEL is a removed name, so it no longer gives a continuation its model.
test("T-03: a continuation of a parent whose record holds no model takes the routes file's model while LIMEN_WORKER_MODEL is set", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await routelessParent(p);
	await routeWorker(p, { model: "file-m" });
	const run = limen(p, ["continue", parent, "say next"], {
		env: { LIMEN_WORKER_MODEL: "openai-codex/gpt-6-astra:high" },
	});
	const child = startedJob(run);
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual([jobRecord(p, child)?.route.model, engineRoute(p, child)[1]], ["file-m", "file-m"]);
});

test("limen continue copies the parent's session transcript with the transcript's permission bits", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	await jobEnded(p, parent, t.signal);
	const [name = "", ...more] = readdirSync(join(jobDir(p, parent), "session")).filter((file) =>
		file.endsWith(".jsonl"),
	);
	assert.deepEqual(more, [], "the parent holds one transcript");
	chmodSync(join(jobDir(p, parent), "session", name), 0o600);
	const id = startedJob(limen(p, ["continue", parent, "say continued"]));
	await jobEnded(p, id, t.signal);
	assert.equal(statSync(join(jobDir(p, id), "session", name)).mode & 0o777, 0o600);
});

/** The entries of type `limen-context` in the job `id`'s session transcript: the context messages its session holds. */
function contextEntries(p: TestProject, id: string): number {
	const entries = engineLines(join(jobDir(p, id), "session"), "fake.jsonl", transcriptEntry);
	return entries.filter((entry) => entry.customType === "limen-context").length;
}

// A-079: the child carries the message its parent's session holds, not one built again from files that changed since.
test("A-079: a continuation is created with its parent's context.md byte for byte, also after the project's styleguide changed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	await jobEnded(p, parent, t.signal);
	// A changed styleguide, which every job's message holds, shows that the child carries its parent's bytes instead of
	// building its own.
	await writeFile(join(p.root, ".agents/limen/styleguide.md"), "# Styleguide\n\nchanged-styleguide-marker\n");
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	const saved = (id: string) => readFileSync(join(jobDir(p, id), "context.md"));
	const created = saved(child);
	await jobEnded(p, child, t.signal);
	assert.deepEqual(created, saved(parent));
});

// A second message beside the copied transcript would give the child two, and its parent's cached prefix would be lost
// (A-079).
test("a continued job's session holds the one context message its parent's transcript brings, and sends no second one", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	await jobEnded(p, parent, t.signal);
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	await jobEnded(p, child, t.signal);
	assert.equal(contextEntries(p, child), 1);
});

/**
 * The reference of the worker's context message for a project as `limen init` leaves it, as the project's is (A-051).
 */
const WORKER_CONTEXT = fileURLToPath(new URL("../runtime/context-message/worker.md", import.meta.url));

// R-039's migration: a job folder created before context.md existed holds none, and its session's transcript no
// context message, so its continuation gets one built at its creation.
test("a continuation of a parent folder without context.md is created with one built for its role", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const dir = jobDir(p, parent);
	rmSync(join(dir, "context.md"));
	const transcript = join(dir, "session", "fake.jsonl");
	const kept = readFileSync(transcript, "utf8")
		.split("\n")
		.filter((line) => line && JSON.parse(line).customType !== "limen-context");
	await writeFile(transcript, `${kept.join("\n")}\n`);
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	await jobEnded(p, child, t.signal);
	assert.equal(readFileSync(join(jobDir(p, child), "context.md"), "utf8"), readFileSync(WORKER_CONTEXT, "utf8"));
});

/** The reference files of each role's context message (A-051), beside which the continuation's goldens lie. */
const REFERENCES = fileURLToPath(new URL("../runtime/context-message", import.meta.url));
/** The instruction of each continuation below, a script line of the fake engine. */
const NEXT = "say next";
/** The notice of a changed styleguide (T-18's words, D-142 V-7 (a)), in its tag pair. */
const STYLE_NOTICE =
	"<limen-notice>\nchanged .agents/limen/styleguide.md; the next session gets the new text\n</limen-notice>";
/** The turn cue in a prompt, which R-041 rewrote and the goldens leave out. */
const CUE = /\n\n<limen-turn-cue>\n[\s\S]*?\n<\/limen-turn-cue>/;

/** The text of the record at `index` of a model call's view, its text blocks joined; "" for none. */
function recordText(view: BridgeView | undefined, index: number): string {
	return view?.messages.at(index)?.text.join("\n") ?? "";
}

/** How many times the records of `view` hold `text`. */
function heldCount(view: BridgeView | undefined, text: string): number {
	const records = (view?.messages ?? []).flatMap((record) => record.text);
	return records.join("\n").split(text).length - 1;
}

/** A finished parent of `p` spawned with `flags` on the script `say first`. */
function spawned(flags: readonly string[]): (p: TestProject) => Promise<string> {
	return async (p) => {
		const id = spawnJob(p, "say first", flags);
		assert.equal(waitJob(p, id), "done");
		return id;
	};
}

/** A finished reviewer of `p`, whose candidate is a worker's commit. */
async function reviewerParent(p: TestProject): Promise<string> {
	const candidate = spawnJob(p, "commit");
	assert.equal(waitJob(p, candidate), "done");
	return spawned(["--review", "--branch", jobRecord(p, candidate)?.branch ?? ""])(p);
}

/**
 * A finished quality pass of `p`. Limen writes its task from the landings on main (R-079 Change 5), so one closing
 * commit of `limen ticket done` comes first, and the fake engine does nothing on the task's fact lines.
 */
async function qualityParent(p: TestProject): Promise<string> {
	git(p.root, "commit", "-q", "--allow-empty", "-m", "Close F001: landed");
	const id = startedJob(limen(p, ["spawn", "quality"]));
	assert.equal(waitJob(p, id), "done");
	return id;
}

/**
 * A finished job of a group's team, the role `team`. Only `limen group start` spawns one, and its rounds need a
 * registered lead, so a worker's finished job is made a team's: its record's role, its `context.md` and the context
 * message its transcript holds, each the team's reference message.
 */
async function teamParent(p: TestProject): Promise<string> {
	const id = await spawned([])(p);
	const dir = jobDir(p, id);
	const team = readFileSync(join(REFERENCES, "group-team.md"), "utf8");
	await editRecord(dir, () => ({ role: "team" }));
	await writeFile(join(dir, "context.md"), team);
	const transcript = join(dir, "session", "fake.jsonl");
	const entries = readFileSync(transcript, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((line) => JSON.parse(line))
		.map((entry) => (entry.customType === "limen-context" ? { ...entry, content: team } : entry));
	await writeFile(transcript, `${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`);
	return id;
}

/**
 * Each job role of R-039's list that a continuation starts: its name, its reference file's name, the modules its test
 * project switches on (R-044), and the start of its finished parent. The research runner alone starts a researcher and
 * a judge, so no continuation does (D-251 (13), R-215).
 */
const CONTINUED: ReadonlyArray<{
	readonly name: string;
	readonly reference: string;
	readonly modules: readonly Module[];
	readonly parent: (p: TestProject) => Promise<string>;
}> = [
	{ name: "worker", reference: "worker", modules: [], parent: spawned([]) },
	{ name: "reviewer", reference: "reviewer", modules: [], parent: reviewerParent },
	{ name: "quality", reference: "quality", modules: ["quality"], parent: qualityParent },
	{ name: "team", reference: "group-team", modules: ["group"], parent: teamParent },
];

/** The first model call of a continuation of a finished parent that `parent` starts in `p`, after `change`. */
async function continuedView(
	t: TestContext,
	modules: readonly Module[],
	parent: (p: TestProject) => Promise<string>,
	change: (p: TestProject) => Promise<void>,
): Promise<BridgeView | undefined> {
	const p = await testProject({ modules });
	t.after(() => p.cleanup());
	const id = await parent(p);
	await change(p);
	const child = startedJob(limen(p, ["continue", id, NEXT]));
	assert.equal(waitJob(p, child), "done");
	return engineViews(jobDir(p, child))[0];
}

/** Adds a rule to the project's styleguide after the parent ended, and publishes it, so the child's hook sees it (R-133). */
async function changeStyleguide(p: TestProject): Promise<void> {
	await appendFile(join(p.root, ".agents/limen/styleguide.md"), "\nA rule added after the parent ended.\n");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

for (const { name, reference, modules, parent } of CONTINUED) {
	// After a text change of a part, `node --test test/rewrite-references.ts` rewrites every golden from the call, and
	// `git diff` shows the new text before it is committed (test/references.ts). The parent's turn between the message
	// and the prompt, whose task differs by role, and the turn cue are left out (R-110 Decision 20).
	test(`A-051: a ${name}'s continuation after a styleguide change opens its first model call with the ${name}'s message, then the task and one notice, ${reference}-continuation.md`, async (t) => {
		const view = await continuedView(t, modules, parent, changeStyleguide);
		const context = readFileSync(join(REFERENCES, `${reference}.md`), "utf8");
		const prompt = recordText(view, -1).replace(CUE, "");
		assert.deepEqual(
			{ path: view?.path, first: view?.messages[0]?.text, held: heldCount(view, context), prompt },
			{ path: "rebuild", first: [context], held: 1, prompt: `${NEXT}\n\n${STYLE_NOTICE}` },
		);
		await matchReference(join(REFERENCES, `${reference}-continuation.md`), `${recordText(view, 0)}\n\n${prompt}`);
	});
}

// A-079: the child compares its parent's frozen message with the files now, so with nothing changed it is told nothing.
test("A-079: a worker's continuation with no file changed since its parent makes its first model call with no notice", async (t) => {
	const view = await continuedView(t, [], spawned([]), () => Promise.resolve());
	assert.deepEqual([recordText(view, -1).replace(CUE, ""), heldCount(view, "<limen-notice>")], [NEXT, 0]);
});

// R-110 Decision 21: the hook builds the parts for the child's route and compares them with the parent's frozen
// message, so a child whose isolation differed would be told of an AGENTS.md that did not change. Every bridged route
// runs the bridge isolated, so a bridged parent and its bridged continuation build the same parts.
test("A-037: a bridged worker's continuation on a bridged route holds its parent's AGENTS.md part and gets no notice for it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeFile(join(p.root, "AGENTS.md"), "# Project rules\n\nproject-agents-marker\n");
	git(p.root, "add", "AGENTS.md");
	git(p.root, "commit", "-q", "-m", "project rules");
	await routeWorker(p, BRIDGED);
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const child = startedJob(limen(p, ["continue", parent, NEXT]));
	assert.equal(waitJob(p, child), "done");
	const view = engineViews(jobDir(p, child))[0];
	assert.deepEqual(
		[heldCount(view, "## Project context (AGENTS.md)"), recordText(view, -1).replace(CUE, "")],
		[1, NEXT],
	);
});

// T-32 (3): a missing system requirement exits 4 naming it, before the continuation writes anything (T-38).
test("JOB_AGENT_FOLDER: continue exits 4 naming a missing job agent folder and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const root = await engineInstallRoot(p.parent, "engine-without-agent-folder", ["agent"]);
	const missing = engineInstallAt(root).agentFolder;
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"], { env: { LIMEN_ENGINE_DIR: root } });
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "JOB_AGENT_FOLDER", before], run.stderr);
	assert.ok(run.stderr.includes(`job agent folder ${missing} is missing`), run.stderr);
});

// D-181 (3): the continued session's hooks read the published copy at every run, so a continuation refuses without one
// before any write (T-38), also when it carries its parent's message and so builds none.
test("NO_PUBLISHED_COPY: continue with no published copy exits 4 naming the copy and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const copies = join(p.parent, "no-copies");
	await mkdir(copies);
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"], { env: { LIMEN_COPY_ROOT: copies } });
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[4, { class: "environment", code: "NO_PUBLISHED_COPY", next: null }, before],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`${copyLayout(p.root, copies).link} is missing`), run.stderr);
});

// A-081, R-045 Decision 14: a continuation, a quota resume included, carries its parent's start state, so a write in
// an earlier run is still a difference at the last run's end; it keeps its parent's role, and with it the role's tools.
test("a reviewer's continuation runs with the reviewer's tool list and its parent's start state, so the untracked file its parent left fails its done", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const candidate = spawnJob(p, "commit");
	assert.equal(waitJob(p, candidate), "done");
	const branch = jobRecord(p, candidate)?.branch ?? "";
	const parent = spawnJob(p, "untracked notes.txt", ["--review", "--branch", branch]);
	await jobEnded(p, parent, t.signal);
	const child = startedJob(limen(p, ["continue", parent, "say looked again"]));
	assert.equal(waitJob(p, child), "failed");
	const saved = (id: string, name: string) => readFileSync(join(jobDir(p, id), name), "utf8");
	const argv = engineArgs(p, child);
	assert.deepEqual(
		{
			tools: argv[argv.indexOf("--tools") + 1],
			start: saved(child, "start-state.json") === saved(parent, "start-state.json"),
			failure: jobRecord(p, child)?.failure,
		},
		{
			tools: "read,bash,finish",
			start: true,
			failure: { kind: "read-only-violation", detail: "1 path changed: notes.txt", resetAt: null },
		},
	);
});

// A-044: the task note is cut, so an older parent's note files stay in its folder as content (D-057 (3)) and go no
// further.
test("a continuation of a parent folder that holds note.md and note.first.md creates a child with neither", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	await jobEnded(p, parent, t.signal);
	await writeFile(join(jobDir(p, parent), "note.md"), "- Done means: tests pass.\n");
	await writeFile(join(jobDir(p, parent), "note.first.md"), "- Done means: it builds.\n");
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	await jobEnded(p, child, t.signal);
	assert.deepEqual(
		["note.md", "note.first.md"].map((name) => existsSync(join(jobDir(p, child), name))),
		[false, false],
	);
});

test("a job continued with limen continue starts an engine whose environment holds no LIMEN_CONTINUE", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	await jobEnded(p, parent, t.signal);
	const id = startedJob(limen(p, ["continue", parent, "say continued"]));
	await jobEnded(p, id, t.signal);
	// The fake engine records the names of its LIMEN_, HERDR_ and PI_ variables.
	const env = join(jobDir(p, id), "fake-env.json");
	const names = checkedJson(env, readFileSync(env, "utf8"), arrayOf(string));
	assert.deepEqual(
		[jobState(p, id), names.includes("LIMEN_JOB_ID"), names.includes("LIMEN_CONTINUE")],
		["done", true, false],
	);
});

// T-18, R-085 Change 1: an engine a cut removed is an unknown engine, read from a record (exit 1).
test("limen continue refuses a job recorded with the removed engine devin as unknown and starts none", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	// Its wrapper has exited, after its last write to the job's folder, so the snapshot below holds still.
	waitJob(p, parent);
	// A Devin job's record names its engine and holds no session transcript, as the cut wrapper wrote it.
	const dir = jobDir(p, parent);
	await editRecord(dir, (record) => ({ route: { ...record.route, engine: "devin" } }));
	for (const name of readdirSync(join(dir, "session"))) {
		rmSync(join(dir, "session", name), { recursive: true });
	}
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say continued"]);
	assert.notEqual(run.status, 0, run.stdout);
	assert.equal(outputText(run), "unknown engine devin\n");
	// Read from a record, not given on the command line: a refusal, not a usage error.
	const outcome = { class: "refused", code: "ENGINE_UNKNOWN", next: null };
	assert.deepEqual([readOutcome(run), snapshot(p.root)], [outcome, before]);
});

test("limen continue refuses a job recorded with the removed engine omp as unknown and starts none", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	waitJob(p, parent);
	// An OMP job's record names its engine and keeps the session transcript that OMP wrote.
	await editRecord(jobDir(p, parent), (record) => ({ route: { ...record.route, engine: "omp" } }));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say continued"]);
	assert.notEqual(run.status, 0, run.stdout);
	assert.equal(outputText(run), "unknown engine omp\n");
	const outcome = { class: "refused", code: "ENGINE_UNKNOWN", next: null };
	assert.deepEqual([readOutcome(run), snapshot(p.root)], [outcome, before]);
});

test("BAD_ARGUMENT: continue with --priority given twice exits 2, as every value flag given twice does, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["continue", NO_JOB, "x", "--priority", "1", "--priority", "2"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "usage", code: "BAD_ARGUMENT", next: "limen continue --help" });
	assert.deepEqual(
		[outputText(run).split("\n")[0], snapshot(p.root)],
		["limen continue: --priority given twice", before],
	);
});

// T-24: Limen builds a job's label from its record, so no flag names a continuation's either (R-067); since R-085 the
// flag is an unknown one.
test("BAD_ARGUMENT: continue --label exits 2 as an unknown flag and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "--label", "my label", "say next"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).split("\n")[0], snapshot(p.root)],
		[2, "BAD_ARGUMENT", "limen continue: unknown flag --label", before],
		run.stderr,
	);
});

const WORKER = "2026-11-21-f001-team-1-worker-1a2b3c4d";

/**
 * A run of one team whose finished worker `WORKER` the lead continues, written as group start and the worker's spawn
 * left them: its record, its session transcript, and `fields` of the run. No process owns the job. The lead is the
 * project's registered coordinator, this process (R-206 Change 3); the lead's environment.
 */
async function finishedWorker(p: TestProject, worker: Record<string, unknown>, fields: Record<string, unknown>) {
	await registerThisProcess(p.root);
	const now = Date.now();
	const run = {
		id: "gone-group",
		root: p.root,
		feature: dirname(TICKET),
		lead: "gone-lead",
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 2,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [{ id: WORKER, team: "team-1", role: "worker", deadline: now + 60 * 60_000 }],
		...fields,
	};
	await mkdir(join(p.root, ".limen/groups", run.id), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	const dir = jobDir(p, WORKER);
	await writeRecord(dir, {
		state: "done",
		label: "team-1 worker",
		role: "worker",
		branch: "limen/gone",
		worktree: join(p.parent, "gone"),
		group: run.id,
		team: "team-1",
		...worker,
	});
	await mkdir(join(dir, "session"), { recursive: true });
	await writeFile(join(dir, "session", "s.jsonl"), "{}\n");
	return {};
}

// Before R-092 a worker's continuation took the group's launch lock (a folder that stays) and claimed its member slot in
// run.json before it found the parent's worktree and branch gone.
test("JOB_TREE_GONE: the lead's continuation of a group worker whose worktree and branch are gone exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const env = await finishedWorker(p, {}, {});
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", WORKER, "go on"], { env });
	assert.deepEqual(
		[continued.status, readOutcome(continued).code, snapshot(p.root)],
		[1, "JOB_TREE_GONE", before],
		continued.stderr,
	);
});

// Before R-092 the allowance was checked when the slot was claimed, after the group's launch lock, a folder that stays.
test("GROUP_ALLOWANCE: the lead's continuation of a worker past its team's worker allowance exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	git(p.root, "branch", "limen/gone");
	const env = await finishedWorker(p, {}, { workersPerTeam: 1 });
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", WORKER, "go on"], { env });
	assert.deepEqual(
		[continued.status, readOutcome(continued).code, snapshot(p.root)],
		[1, "GROUP_ALLOWANCE", before],
		continued.stderr,
	);
});

// A-033, R-132 Decision 5: continue kept its parent's Pi session, tab and pane, or took its shell's, to route the
// wake, and refused a pane not safe to route by; a job's wake is the project's coordinator's, so it routes nothing.
test("a continuation from a shell whose Pi session and Herdr pane are not safe to route by records no origin, as its parent's", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "commit");
	await jobEnded(p, parent, t.signal);
	await editRecord(jobDir(p, parent), () => ({ origin: { tab: "w1:t1", pane: "w1:p1", session: "parent-session" } }));
	const env = { PI_SESSION_ID: "no good/../id", HERDR_ENV: "1", HERDR_PANE_ID: "pane; rm -rf" };
	const run = limen(p, ["continue", parent, "say continued"], { env });
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	await jobEnded(p, id, t.signal);
	assert.deepEqual(jobRecord(p, id)?.origin, { tab: null, pane: null, session: null });
});

// T-02: the group id comes from the parent's record, not from the command line, so a run that is gone is a refusal.
test("GROUP_GONE: continue of a job whose record names a group with no run exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const dir = jobDir(p, WORKER);
	await writeRecord(dir, {
		state: "done",
		label: "w",
		role: "worker",
		branch: "limen/gone",
		group: "gone-group",
		team: "team-1",
	});
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", WORKER, "go on"]);
	assert.deepEqual(
		[continued.status, readOutcome(continued).code, snapshot(p.root)],
		[1, "GROUP_GONE", before],
		continued.stderr,
	);
});

// The refusals of a continuation's words and of its parent's record, on one test project: each test writes its own
// parent by hand, or the group run of `finishedWorker` again, no process owns a job, and a refused continue writes
// nothing, so no test sees another's parent.
describe("a continuation's refusal of its words or its parent's record", () => {
	let q: TestProject;
	before(async () => {
		q = await testProject();
	});
	after(() => q.cleanup());
	/** Writes the finished parent `id` of `q` by hand, with a worktree and a branch and `fields` over them; its folder. */
	const finishedParent = async (id: string, fields: Partial<JobRecord> = {}): Promise<string> => {
		const dir = jobDir(q, id);
		const own = {
			state: "done",
			label: "parent",
			role: "worker",
			branch: `limen/${id}`,
			worktree: join(q.parent, id),
		} satisfies Partial<JobRecord>;
		await writeRecord(dir, { ...own, ...fields });
		return dir;
	};
	/** `limen continue` of `id` with `words` and `env`; the run and the snapshots before and after it. */
	const refusedContinue = (id: string, words: readonly string[], env: Readonly<Record<string, string>> = {}) => {
		const before = snapshot(q.root);
		const run = limen(q, ["continue", id, ...words], { env });
		return { run, before, after: snapshot(q.root) };
	};

	// The parser takes a word of blanks as the instruction, which holds no word once it is trimmed.
	test("NO_INSTRUCTION: continue with an instruction of blanks alone exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedContinue(NO_JOB, [" "]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "NO_INSTRUCTION", before], run.stderr);
	});

	test("ENGINE_UNKNOWN: continue of a job whose record names an engine Limen never ran exits 1 and leaves the snapshot identical", async () => {
		const id = "2026-12-16-engine-0e0e0e0e";
		await editRecord(await finishedParent(id), (record) => ({ route: { ...record.route, engine: "nosuch" } }));
		const { run, before, after } = refusedContinue(id, ["go on"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [1, "ENGINE_UNKNOWN", before], run.stderr);
	});

	test("JOB_NO_SESSION: continue of a finished job with no session transcript exits 1 and leaves the snapshot identical", async () => {
		const id = "2026-12-16-sessionless-5e55e55e";
		await finishedParent(id);
		const { run, before, after } = refusedContinue(id, ["go on"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [1, "JOB_NO_SESSION", before], run.stderr);
	});

	// A record names each extension by its absolute path, so a relative one is a record no continuation loads.
	test("RECORD_EXTENSIONS: continue of a job whose record names an extension by a relative path exits 1 and leaves the snapshot identical", async () => {
		const id = "2026-12-16-relative-7e7e7e7e";
		const dir = await finishedParent(id, { extensions: ["entry.ts"] });
		await mkdir(join(dir, "session"));
		await writeFile(join(dir, "session", "s.jsonl"), "{}\n");
		const { run, before, after } = refusedContinue(id, ["go on"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [1, "RECORD_EXTENSIONS", before], run.stderr);
	});

	// T-02: the group id comes from the parent's record, not from the command line, so one of another form is a refusal.
	test("RECORD_GROUP_ID: continue of a job whose record names a group by no group's id exits 1 and leaves the snapshot identical", async () => {
		const id = "2026-12-16-group-6a6a6a6a";
		await finishedParent(id, { group: "no/group", team: "team-1" });
		const { run, before, after } = refusedContinue(id, ["go on"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [1, "RECORD_GROUP_ID", before], run.stderr);
	});

	// A team's own job goes on only into its group's next round, which Limen starts.
	test("GROUP_TEAM_JOB: the lead's continuation of a team's own job exits 1, names the next round, and leaves the snapshot identical", async () => {
		const team = { id: WORKER, team: "team-1", role: "team", deadline: Date.now() + 60 * 60_000, round: 0 };
		const env = await finishedWorker(q, { role: "team" }, { members: [team] });
		const { run, before, after } = refusedContinue(WORKER, ["go on"], env);
		assert.deepEqual(
			[run.status, readOutcome(run).code, outputText(run).includes("next group round"), after],
			[1, "GROUP_TEAM_JOB", true, before],
			run.stderr,
		);
	});

	// A group's worker goes on from its team's own job or from the group's coordinator, so not from its own shell.
	test("GROUP_NOT_ALLOWED: a group worker's continuation of itself exits 1 and leaves the snapshot identical", async () => {
		await finishedWorker(q, {}, {});
		const env = {
			LIMEN_JOB: "1",
			LIMEN_JOB_ID: WORKER,
			LIMEN_CONTEXT_ROOT: q.root,
			LIMEN_GROUP_ID: "gone-group",
			LIMEN_TEAM_ID: "team-1",
		};
		const { run, before, after } = refusedContinue(WORKER, ["go on"], env);
		assert.deepEqual([run.status, readOutcome(run).code, after], [1, "GROUP_NOT_ALLOWED", before], run.stderr);
	});
});

test("continue resumes the parent's session, linked, with its extensions or a replacement", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const [first, second] = [join(p.parent, "first.ts"), join(p.parent, "second.ts")];
	// The mode is given, so no umask makes a selected extension group-writable, which spawn refuses (R-128).
	for (const path of [first, second]) {
		await writeFile(path, "export default () => {};\n", { mode: 0o644 });
	}
	const parent = await spawned(["--detached", "--extension", first, "--priority", "3"])(p);
	const extensions = (id: string) =>
		engineArgs(p, id).flatMap((value, index, all) => (value === "--extension" ? [all[index + 1] ?? ""] : []));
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

// The parent's own recorded extensions differ from its team's: a refusal of a record, apart from the usage error of an
// --extension that differs (GROUP_EXTENSIONS).
test("GROUP_EXTENSIONS_PARENT: the continuation of a group worker whose extensions differ from its team's exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const extension = join(p.parent, "team.ts");
	// The mode is given, so no umask makes the team's extension group-writable, which the check refuses first (R-128).
	await writeFile(extension, "export default () => {};\n", { mode: 0o644 });
	git(p.root, "branch", "limen/gone");
	const env = await finishedWorker(p, { extensions: [] }, { teamExtensions: { "team-1": [extension] } });
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", WORKER, "go on"], { env });
	assert.deepEqual(
		[continued.status, readOutcome(continued).code, snapshot(p.root)],
		[1, "GROUP_EXTENSIONS_PARENT", before],
		continued.stderr,
	);
});

// The parent's recorded extensions are its team's, and the lead names another: an argument the command cannot take
// (T-02), refused before the continuation writes (T-38 (1)).
test("GROUP_EXTENSIONS: the lead's continuation of a group worker with an --extension that differs from its team's exits 2 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const [team, other] = [join(p.parent, "team.ts"), join(p.parent, "other.ts")];
	// Each mode is given, so no umask makes an extension group-writable, which the check refuses first (R-128).
	for (const path of [team, other]) {
		await writeFile(path, "export default () => {};\n", { mode: 0o644 });
	}
	git(p.root, "branch", "limen/gone");
	const env = await finishedWorker(p, { extensions: [team] }, { teamExtensions: { "team-1": [team] } });
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", WORKER, "go on", "--extension", other], { env });
	assert.deepEqual(
		[
			continued.status,
			readOutcome(continued).code,
			outputText(continued).includes("recorded team extensions"),
			snapshot(p.root),
		],
		[2, "GROUP_EXTENSIONS", true, before],
		continued.stderr,
	);
});

// A-025 (R-128): a record that names an extension in a folder others can write keeps it, and the continuation that
// would load it refuses, as a refusal of a record (exit 1, T-02), before it writes (T-38 (1)), naming the folder.
test("BAD_EXTENSION: a continuation whose parent's record names an extension in a folder others can write exits 1 naming the folder and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const shared = join(p.parent, "shared");
	await mkdir(shared);
	chmodSync(shared, 0o777);
	const unsafe = join(shared, "entry.ts");
	await writeFile(unsafe, "export default () => {};\n", { mode: 0o644 });
	await editRecord(jobDir(p, parent), () => ({ extensions: [unsafe] }));
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", parent, "say next"]);
	assert.deepEqual(
		[continued.status, readOutcome(continued).code, snapshot(p.root)],
		[1, "BAD_EXTENSION", before],
		continued.stderr,
	);
	assert.ok(continued.stderr.includes(`${shared} is writable by its group or by others (mode 777)`), continued.stderr);
});

// G1.10, R-044 Decision 6: every job start passes the module check of its role, a continuation as a spawn does.
test("MODULE_OFF: a continuation of a quality pass after the quality module went off exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["quality"] });
	t.after(() => p.cleanup());
	const parent = await qualityParent(p);
	await switchModules(p.root, []);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", parent, "say second"]);
	assert.deepEqual(
		[continued.status, readOutcome(continued), snapshot(p.root)],
		[1, { class: "refused", code: "MODULE_OFF", next: moduleRequest("quality") }, before],
		continued.stderr,
	);
});

/**
 * A finished job of `p` whose record names `role`, as an older Limen recorded a researcher's or a judge's job before
 * the research runner started them (R-210), with no time limit in its route, as an older record lacks it, so a
 * continuation that took its route would read the routes file: a worker's finished job, its record's role and route
 * changed, as `teamParent` makes a team's.
 */
async function runnerParent(p: TestProject, role: "researcher" | "judge"): Promise<string> {
	const id = await spawned([])(p);
	await editRecord(jobDir(p, id), (record) => ({ role, route: { ...record.route, timeout: null } }));
	return id;
}

/** The refusal of a continuation of a job of `role`, which the research runner alone starts (D-251 (13), R-215). */
const byRunner = (role: string) =>
	`${role} is a role of a research question's runs, which the research runner alone starts after limen research submit queued the question, so no spawn or continue starts one\n`;

// D-251 (13), R-215 B15: an older record of a researcher or a judge still reads, and no command starts its job again,
// so its continuation refuses as a record's refusal, with no next.
test("ROLE_BY_RUNNER: a continuation of an older researcher's or judge's job exits 1 with no next and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["research"] });
	t.after(() => p.cleanup());
	const parents = [await runnerParent(p, "researcher"), await runnerParent(p, "judge")];
	const before = snapshot(p.root);
	const runs = parents.map((parent) => limen(p, ["continue", parent, "say second"]));
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run), outputText(run)]), snapshot(p.root)],
		[
			["researcher", "judge"].map((role) => [
				1,
				{ class: "refused", code: "ROLE_BY_RUNNER", next: null },
				byRunner(role),
			]),
			before,
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

// R-215 B15: the refusal comes before the module's switch is read, so with the module off it is the same.
test("ROLE_BY_RUNNER: a continuation of an older researcher's job with the research module off exits 1 before the module's switch is read and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["research"] });
	t.after(() => p.cleanup());
	const parent = await runnerParent(p, "researcher");
	await switchModules(p.root, []);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", parent, "say second"]);
	assert.deepEqual(
		[continued.status, readOutcome(continued), snapshot(p.root)],
		[1, { class: "refused", code: "ROLE_BY_RUNNER", next: null }, before],
		continued.stderr,
	);
});

// R-214 review round 1 note 3: a researcher list of two, valid for a question, is no job route, so a continuation that
// read its role's route refused with ROUTE_MISSING; it refuses before any route is read (R-215 B15).
test("ROLE_BY_RUNNER: a continuation of an older researcher's job while the routes file holds a researcher list of two exits 1 with no refusal of a missing route, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["research"] });
	t.after(() => p.cleanup());
	const parent = await runnerParent(p, "researcher");
	await publishResearcherList(p);
	const before = snapshot(p.root);
	const continued = limen(p, ["continue", parent, "say second"]);
	assert.deepEqual(
		[continued.status, readOutcome(continued), snapshot(p.root)],
		[1, { class: "refused", code: "ROLE_BY_RUNNER", next: null }, before],
		continued.stderr,
	);
});

// G1.10, AC-16 (R-044 Decision 20 G1): a job in a workspace repository is the workspace module's, so its continuation
// refuses while the module is off, as its spawn does. The snapshot is the child repository's, with the workspace's
// `.limen/` and `spec/` beside it.
test("MODULE_OFF: a continuation of a workspace job after the workspace module went off exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	const api = join(workspace, "api");
	await repository(api);
	await switchModules(workspace, ["workspace"]);
	await writeRoutes(workspace);
	await workspaceTicket(p, workspace);
	// A workspace has no published main, so only the fixture gives it a copy, which holds its switches, its routes and
	// the files its job's message reads (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	assert.equal(limen(p, ["workspace", "init"], { cwd: workspace }).status, 0);
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const parent = spawnJob(p, "commit", ["--repo", "api"], { cwd: workspace });
	assert.equal(waitJob(p, parent, { cwd: workspace }), "done");
	await switchModules(workspace, []);
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(api, ["../.limen", "../spec"]);
	const continued = limen(p, ["continue", parent, "say second"], { cwd: workspace });
	assert.deepEqual(
		[continued.status, readOutcome(continued), snapshot(api, ["../.limen", "../spec"])],
		[1, { class: "refused", code: "MODULE_OFF", next: moduleRequest("workspace") }, before],
		continued.stderr,
	);
});

// D-097 (5) (d), z. 14: only a group worker was checked, so two continuations of one ordinary job could both run on
// its worktree, and a resume after the subscription limit beside a coordinator's own continue started a second job.
test("LIVE_CONTINUATION: a second continuation of an ordinary job while its first one runs exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	// The first continuation runs on the parent's worktree, owned by this test's process, which writes nothing.
	const first = "2026-11-24-first-1a2b3c4d";
	await writeRecord(jobDir(p, first), {
		state: "running",
		label: "first continuation",
		parent,
		worktree: jobRecord(p, parent)?.worktree ?? null,
		branch: jobRecord(p, parent)?.branch ?? null,
		identity: await processIdentity(),
		startedAt: new Date().toISOString(),
	});
	const before = snapshot(p.root);
	const second = limen(p, ["continue", parent, "say second"]);
	assert.deepEqual(
		[second.status, readOutcome(second), snapshot(p.root)],
		[1, { class: "refused", code: "LIVE_CONTINUATION", next: `limen show ${first}` }, before],
		second.stderr,
	);
});

// A-014: a continuation is a job, so it takes a slot as a spawn does; before R-062 it started beside any number of
// running jobs.
test("MAX_JOBS: continue while maxJobs jobs run exits 1, names the job that holds the slot, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	await writeLimits(p.root, { maxJobs: 1 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	// The job that holds the slot runs on a worktree of its own; no process of it writes.
	const busy = "2026-12-03-busy-work-1a2b3c4d";
	await writeRecord(jobDir(p, busy), { state: "running", label: "busy work · F001", role: "worker" });
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say second"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`1 job holds a slot: ${busy} (worker: busy work · F001)`),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "MAX_JOBS", next: "limen status" }, true, before],
		run.stderr,
	);
});

// A-001: the continuation takes its parent's worktree, and the work in it, so the parent no longer holds it.
test("a continuation takes its parent's unlanded work: a worker spawn starts while it runs, and status names it alone after", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "fail 3");
	assert.equal(waitJob(p, parent), "failed");
	await writeFile(join(jobRecord(p, parent)?.worktree ?? "", "wip.txt"), "half-done edit\n");
	const child = startedJob(limen(p, ["continue", parent, "block"]));
	await until(jobDir(p, child), () => existsSync(join(jobDir(p, child), "fake-blocked-1")), t.signal);
	const beside = limen(p, ["spawn", "worker", "F001", "--note", "say beside"]);
	assert.equal(beside.status, 0, beside.stderr);
	await release(jobDir(p, child), t.signal);
	assert.deepEqual([waitJob(p, startedJob(beside)), waitJob(p, child)], ["done", "done"]);
	// The continuation ended with the file still in the worktree, so the work is its own now.
	const lines = limen(p, ["status"]).stdout.split("\n");
	const at = lines.indexOf("Unlanded work (spawn refuses until each is continued or abandoned):");
	assert.deepEqual(
		[at > 0, lines[at + 1], lines.some((line) => line.includes(parent))],
		[true, `  ${child} · done · 1 changed file, 0 unlanded commits`, false],
		lines.join("\n"),
	);
});

/**
 * Writes a damaged registration of the project's coordinator, one whose `startedAt` is no ISO time, which every read of
 * the registration refuses with BAD_DATA naming the file and the field.
 */
async function damagedRegistration(p: TestProject): Promise<void> {
	await writeFile(
		registrationFile(p.root),
		`${JSON.stringify({ root: p.root, pid: process.pid, startedAt: "yesterday" })}\n`,
	);
}

// R-131 review round 1, finding 4 (T-38): asked in the apply, a damaged registration failed the continuation only after
// it waited for the jobs lock. Held here, that lock tells a failure in the checks from one in the apply.
test("BAD_DATA: a continuation whose project holds a damaged coordinator registration exits 4 in its checks, before the jobs lock, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	await damagedRegistration(p);
	const env = { LIMEN_LOCK_WAIT_MS: "100" };
	const { before, run, after } = await withLock({ file: join(p.root, ".limen", "jobs") }, async () => {
		const before = snapshot(p.root);
		const run = limen(p, ["continue", parent, "say next"], { env });
		return { before, run, after: snapshot(p.root) };
	});
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(registrationFile(p.root)), after],
		[4, "BAD_DATA", true, before],
		run.stderr,
	);
});

/**
 * The project's ticket with `acceptance` as the lines of its `## Acceptance`, written in its checkout and published.
 */
async function publishTicket(p: TestProject, acceptance: readonly string[]): Promise<void> {
	const text = readFileSync(join(p.root, TICKET), "utf8");
	await writeFile(
		join(p.root, TICKET),
		`${text.slice(0, text.indexOf("## Acceptance"))}## Acceptance\n\n${acceptance.join("\n")}\n`,
	);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** The criteria of the project's ticket as its spawn records them. */
const PROJECT_CRITERIA: readonly Criterion[] = [
	{ id: "AC-1", kind: "judgment", text: "The project holds this one ticket." },
];

/**
 * A finished worker of `p` whose record names `ticket` with `criteria` and a commit of an earlier copy, as a spawn
 * writes them.
 */
async function ticketParent(p: TestProject, criteria: readonly Criterion[], ticket = TICKET): Promise<string> {
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	await editRecord(jobDir(p, parent), () => ({ ticket, criteria, criteriaCommit: "0".repeat(40) }));
	return parent;
}

/** The text lines of a run that name a change of criteria. */
const criteriaLines = (run: Run) =>
	outputText(run)
		.split("\n")
		.filter((line) => line.startsWith("criteria "));

// A-031 (2), R-063 Decision 7: a change of the criteria after the spawn is a ticket change on main and a continue, and
// the continue names what changed.
test("a continuation reads its parent's ticket from the published copy again, records its criteria and the copy's commit, and names the IDs added, removed and changed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, [
		{ id: "AC-1", kind: "judgment", text: "The first wording." },
		{ id: "AC-2", kind: "check", text: "true" },
		{ id: "AC-3", kind: "judgment", text: "It stays." },
	]);
	await publishTicket(p, [
		"- AC-1 Judgment: The second wording.",
		"- AC-3 Judgment: It stays.",
		"- AC-4 Check: `true`",
	]);
	const run = limen(p, ["continue", parent, "say next"]);
	const child = startedJob(run);
	assert.equal(waitJob(p, child), "done");
	const record = jobRecord(p, child);
	assert.deepEqual(
		[record?.ticket, record?.criteria, record?.criteriaCommit, criteriaLines(run)],
		[
			TICKET,
			[
				{ id: "AC-1", kind: "judgment", text: "The second wording." },
				{ id: "AC-3", kind: "judgment", text: "It stays." },
				{ id: "AC-4", kind: "check", text: "true" },
			],
			await copiedSha(p),
			[`criteria of ${TICKET} changed since job ${parent}: added AC-4; removed AC-2; changed AC-1`],
		],
		run.stderr,
	);
});

test("a continuation whose parent's criteria the published copy still holds records them with the copy's commit and names no change", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	const run = limen(p, ["continue", parent, "say next"]);
	const child = startedJob(run);
	assert.equal(waitJob(p, child), "done");
	const record = jobRecord(p, child);
	assert.deepEqual(
		[record?.ticket, record?.criteria, record?.criteriaCommit, criteriaLines(run)],
		[TICKET, PROJECT_CRITERIA, await copiedSha(p), []],
		run.stderr,
	);
});

/** Writes the ticket at `path` of `p`'s checkout with one Judgment, `criterion`, and commits it on main. */
async function commitTicket(p: TestProject, path: string, criterion: string): Promise<void> {
	await mkdir(join(p.root, dirname(path)), { recursive: true });
	const head = "---\nopened: 2026-12-04\n---\n\n# F002 · A ticket that moves\n\n## Acceptance\n\n";
	await writeFile(join(p.root, path), `${head}- AC-1 Judgment: ${criterion}\n`);
	git(p.root, "add", "-A", dirname(dirname(path)));
	git(p.root, "commit", "-qm", `the ticket ${path}`);
}

// R-063 Decision 7, review round 1, F2: a continuation reads its parent's ticket, not its path, so a ticket that a
// commit on main moved from planned/ to active/ since the spawn is found by its folder's name in the copy's open lanes.
// Since R-181 a worker's spawn moves a planned ticket itself and records it in active/, so the parent's record names
// the planned path as a record from before R-181 named it, from its task's pointer.
test("a continuation of a job whose ticket moved from planned/ to active/ on main reads it in active/ and records that path", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const planned = "spec/features/planned/F002-moves/ticket.md";
	const active = "spec/features/active/F002-moves/ticket.md";
	await commitTicket(p, planned, "Planned wording.");
	await commitWithBoard(p.root, "the board with the planned ticket");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const parent = spawnJob(p, `say first\nTicket: ${planned}`);
	assert.equal(waitJob(p, parent), "done");
	await editRecord(jobDir(p, parent), () => ({ ticket: planned }));
	await commitTicket(p, active, "Active wording.");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const run = limen(p, ["continue", parent, "say next"]);
	const child = startedJob(run);
	assert.equal(waitJob(p, child), "done");
	const record = jobRecord(p, child);
	assert.deepEqual(
		[jobRecord(p, parent)?.ticket, record?.ticket, record?.criteria, record?.criteriaCommit],
		[planned, active, [{ id: "AC-1", kind: "judgment", text: "Active wording." }], await copiedSha(p)],
		run.stderr,
	);
});

/**
 * A review of the candidate of a worker of the project's ticket that commits, ended done with no verdict, as a review
 * whose reply is not in the form ends; its id and its candidate, the worker's branch tip.
 */
function unansweredReview(p: TestProject): { readonly review: string; readonly candidate: string } {
	const worker = spawnJob(p, `commit\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, worker), "done");
	const branch = jobRecord(p, worker)?.branch ?? "";
	const review = spawnJob(p, "say looked", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	return { review, candidate: git(p.root, "rev-parse", branch) };
}

/** The text of Limen's fixed judgment on tests, which every review asks (R-064 Decision 3). */
const TESTS_JUDGMENT: Criterion = {
	id: "AC-tests",
	kind: "judgment",
	text: "No existing test was removed or weakened unless the ticket requires it.",
};

// R-177 Decision 1: a continued reviewer resumes the same review, its parent's candidate against its parent's criteria,
// so it reads no ticket, and a change of the ticket on main since is no change of what it answers.
test("a continued reviewer records its parent's candidate, ticket, criteria with AC-tests and their commit, and names no change of the ticket's criteria on main", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { review: parent, candidate } = unansweredReview(p);
	const commit = await copiedSha(p);
	await publishTicket(p, ["- AC-1 Judgment: The second wording.", "- AC-2 Check: `true`"]);
	const run = limen(p, ["continue", parent, "say looked again"]);
	const child = startedJob(run);
	assert.equal(waitJob(p, child), "done");
	const record = jobRecord(p, child);
	assert.deepEqual(
		[record?.candidate, record?.ticket, record?.criteria, record?.criteriaCommit, criteriaLines(run)],
		[candidate, TICKET, [...PROJECT_CRITERIA, TESTS_JUDGMENT], commit, []],
		run.stderr,
	);
});

// R-177 Change 2: the carry-over was decided at the review's spawn, so its continuation keeps it, and its end answers
// each carried ID as the review's would.
test("a continued reviewer records its parent's carried judgments, and its done end answers each as met with the job and sha it comes from", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { review: parent } = unansweredReview(p);
	const [job, sha] = ["2026-12-06-review-0c0ffee0", "0123456789abcdef0123456789abcdef01234567"];
	const carried = [{ id: "AC-1", job, sha }];
	await editRecord(jobDir(p, parent), () => ({ carried }));
	const child = startedJob(limen(p, ["continue", parent, "say looked again"]));
	assert.equal(waitJob(p, child), "done");
	const record = jobRecord(p, child);
	const evidence = `carried from job ${job} at ${sha}; no path of its scope changed since`;
	assert.deepEqual([record?.carried, record?.review?.answers], [carried, [{ id: "AC-1", answer: "met", evidence }]]);
});

// R-064 Decision 12 (7): a continued reviewer had no candidate, so its done was no verdict; it takes its parent's now.
test("a continued reviewer whose done reply is in the form gives the verdict on its parent's candidate", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { review: parent, candidate } = unansweredReview(p);
	const sha = candidate.slice(0, 12);
	const reply = `PASS ${sha}\\nAC-1: met: the project holds its one ticket\\nAC-tests: met: no test changed`;
	const child = startedJob(limen(p, ["continue", parent, `finish ${reply}`]));
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual(jobRecord(p, child)?.review, {
		verdict: "PASS",
		sha,
		reason: null,
		answers: [
			{ id: "AC-1", answer: "met", evidence: "the project holds its one ticket" },
			{ id: "AC-tests", answer: "met", evidence: "no test changed" },
		],
		findings: [],
	});
});

// R-178 Decision (5), R-177 Open point 3: a second review of the same candidate would re-roll a verdict (A-013, z. 17),
// so a reviewer that gave one is not continued; the work goes on in the job it reviewed, whose task names the filed
// findings on a line of its own (R-183), so the instruction names the review alone (R-185 Decision (4)).
test("REVIEW_GIVEN: continue of a reviewer whose record holds a filed FAIL exits 1, names the continue of the job it reviewed that addresses that review in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const worker = spawnJob(p, `commit\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, worker), "done");
	const review = spawnJob(p, "say looked", ["--review", "--branch", jobRecord(p, worker)?.branch ?? ""]);
	assert.equal(waitJob(p, review), "done");
	const path = "spec/features/active/F001-demo/review-1.md";
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-12-07T10:00:00.000Z" };
	await editRecord(jobDir(p, review), () => ({
		review: { verdict: "FAIL", sha: "0123456", reason: null, answers: [], findings: [] },
		filing: { outcome: "filed", path, commit: "0".repeat(40), runner, endedAt: "2026-12-07T10:01:00.000Z" },
	}));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", review, "say looked again"]);
	const instruction = `Address the blocking findings of review ${review}.`;
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[
			1,
			{
				class: "refused",
				code: "REVIEW_GIVEN",
				next: limenCommand("continue", { positionals: [worker, instruction] }),
			},
			before,
		],
		run.stderr,
	);
});

// R-178 review round 1 (2): after a PASS nothing blocks, so the refusal's next is the PASS's successor, the land of the
// job the reviewer reviewed, built from identifiers (D-046 (1)).
test("REVIEW_GIVEN: continue of a reviewer whose record holds a PASS exits 1, says the review passed with no blocking findings, names the land of the job it reviewed in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const worker = spawnJob(p, `commit\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, worker), "done");
	const review = spawnJob(p, "say looked", ["--review", "--branch", jobRecord(p, worker)?.branch ?? ""]);
	assert.equal(waitJob(p, review), "done");
	await editRecord(jobDir(p, review), () => ({
		review: { verdict: "PASS", sha: "0123456", reason: null, answers: [], findings: [] },
	}));
	const before = snapshot(p.root);
	const run = limen(p, ["continue", review, "say looked again"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`the review passed and names no blocking findings, so land job ${worker}`),
			snapshot(p.root),
		],
		[
			1,
			{ class: "refused", code: "REVIEW_GIVEN", next: limenCommand("land", { positionals: [worker] }) },
			true,
			before,
		],
		run.stderr,
	);
});

// R-063 Decision 7: the continuation reads the ticket as a spawn does, so a section a later edit left untyped refuses.
test("ACCEPTANCE_INVALID: continue of a job whose ticket the published copy now holds untyped exits 1, names the line and its rule, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	await publishTicket(p, ["Prose written since the spawn."]);
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${TICKET}:15: ticket.acceptance-untyped: `),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "ACCEPTANCE_INVALID", next: null }, true, before],
		run.stderr,
	);
});

test("TICKET_NOT_PUBLISHED: continue of a job whose ticket the published copy no longer holds exits 1, names the same continue in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA, "spec/features/active/F009-gone/ticket.md");
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_NOT_PUBLISHED", next: `limen continue ${parent} 'say next'` }, before],
		run.stderr,
	);
});

// A-015 L2, L3: rounds are counted across jobs and continuations, so a continue of a ticket's job, a repair, refuses
// once the ticket used its rounds, before a job exists.
test("ROUNDS_SPENT: continue of a job whose ticket used maxReviewRounds rounds exits 1, names the ticket, the count, the limit and limen escalate, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	await spentRounds(p, TICKET, 3);
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"]);
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			text.includes("ticket F001 has used 3 of its 3 review rounds"),
			text.includes(roundsEscalation("F001")),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "ROUNDS_SPENT", next: null }, true, true, before],
		run.stderr,
	);
});

// R-069 review round 1 (b), finding 3: a continue of a ticket's job counts the ticket's rounds over the job archive too,
// so a record there that does not read ends it before any write, naming the record and the one step of a damaged
// record (R-237), which no longer moves the folder out of .limen/.
test("BAD_DATA: continue of a ticket's job whose project's job archive holds a record that does not read exits 4, names the record and the one step of a damaged record, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	const dir = await damagedArchive(p);
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(damageMessage(dir, noWorktreeOf(dir))), snapshot(p.root)],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before],
		run.stderr,
	);
});

// N14 (R-237): continue's check of the jobs on the parent's worktree read a damaged live record and named its path with
// no step, while the round count named a move of the folder out of .limen/, which leaves a live job's worktree to the
// daily prune as no job's (D-269 (4) (b)).
test("BAD_DATA: continue whose project holds another job's live record that does not read exits 4, names that job's worktree and branch and the repair from its log, and leaves the job folder and the snapshot as they were", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say done");
	assert.equal(waitJob(p, parent), "done");
	const damaged = await damagedLiveJob(p.root, "2026-12-16-damaged-0a1b2c3d");
	const before = snapshot(p.root);
	const run = limen(p, ["continue", parent, "say next"]);
	const message = damageMessage(damaged.dir, workAt(damaged.worktree, damaged.branch));
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(message), existsSync(damaged.dir), snapshot(p.root)],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

/**
 * A worker of the ticket at TICKET, its first job, so round 1, that ended on the subscription limit with a reset ten
 * minutes ago, which the seat sweep's next run resumes.
 */
function limitedJob(p: TestProject): string {
	const reset = Date.now() - 10 * 60_000;
	const limit = `rate-limit five_hour ${reset}\nerror You've hit your session limit · resets 3pm (UTC)`;
	const parent = spawnJob(p, `${limit}\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, parent), "failed");
	return parent;
}

/** One run of the seat sweep over `p`, and the continuations of the job `parent` that the project then holds. */
function sweepResume(p: TestProject, parent: string): { readonly sweep: Run; readonly children: readonly string[] } {
	const sweep = limen(p, ["seat", "sweep"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	const jobs = join(p.root, ".limen", "jobs");
	return { sweep, children: readdirSync(jobs).filter((id) => jobRecord(p, id)?.parent === parent) };
}

// A-015 L2, AC-10: an end on the subscription limit is a failure without a result, no round, so the seat sweep's resume
// after it goes on, the ticket's rounds spent or not.
test("the seat sweep's resume after the subscription limit continues a job whose ticket used maxReviewRounds rounds", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = limitedJob(p);
	await spentRounds(p, TICKET, 3);
	const { sweep, children } = sweepResume(p, parent);
	const [child = "", ...more] = children;
	assert.deepEqual(
		[sweep.status, more, jobRecord(p, child)?.quotaAttempt, waitJob(p, child)],
		[0, [], 1, "done"],
		`${sweep.stdout}${sweep.stderr}`,
	);
});

// R-069 review round 1 (a), finding 5: a limit is no round (L2), so the resume goes on in the round the limit stopped,
// its parent's, and a round that another job of the ticket counted while it waited does not move it past the limit.
test("the seat sweep's resume after the subscription limit records its parent's round, whatever rounds the ticket counted while it waited", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = limitedJob(p);
	await spentRounds(p, TICKET, 3);
	const [child = ""] = sweepResume(p, parent).children;
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual([jobRecord(p, parent)?.round, jobRecord(p, child)?.round], [1, 1]);
});

// R-069 review round 1 (a), finding 3: the resume reads no record of the ticket's other jobs, so one in the job archive
// that does not read cannot stop it.
test("the seat sweep's resume after the subscription limit continues a job whose project's job archive holds a record that does not read", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = limitedJob(p);
	await damagedArchive(p);
	const { sweep, children } = sweepResume(p, parent);
	assert.deepEqual([sweep.status, children.length], [0, 1], `${sweep.stdout}${sweep.stderr}`);
	const [child = ""] = children;
	assert.deepEqual([jobRecord(p, child)?.quotaAttempt, waitJob(p, child)], [1, "done"]);
});

// R-069 Decision (2): a continuation is a job of its parent's ticket, so its record holds the ticket's count at the
// continue plus one.
test("a continuation of a ticket's job records the round after the ticket's count at the continue", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	await spentRounds(p, TICKET, 1);
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual([waitJob(p, child), jobRecord(p, child)?.round], ["done", 2]);
});

// T-24, R-069 Decision (2): a continuation's label is built from its own record as a spawn's, so a worker continued
// after one counted round is the ticket's repair of round 2, and no ` · continue` is added (R-067).
test("a continuation of a ticket's job records the label built from its own record: the ticket's title, its role word and round", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = await ticketParent(p, PROJECT_CRITERIA);
	await spentRounds(p, TICKET, 1);
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual(
		[waitJob(p, child), jobRecord(p, child)?.label],
		["done", "The demo project has… · repair r2 · F001"],
	);
});

// T-24: a job of no ticket has no record to build a label from, so its continuation keeps its parent's (R-067).
test("a continuation of a job whose record names no ticket records its parent's label", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	const child = startedJob(limen(p, ["continue", parent, "say next"]));
	assert.deepEqual([waitJob(p, child), jobRecord(p, child)?.label], ["done", jobRecord(p, parent)?.label]);
});
