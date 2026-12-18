// src/job/spawning.ts: what a spawn checks, records and builds into a job's task, and its wait for the wrapper.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileClock } from "../../src/clock.ts";
import { readRecord } from "../../src/job/record.ts";
import {
	capturedVersions,
	checkedSpawn,
	type SpawnRequest,
	startChecked,
	waitForHandshake,
} from "../../src/job/spawning.ts";
import { BRIDGE, CLAUDE_CODE, engineInstallAt, PI } from "../../src/platform/engine-install.ts";
import { type ProcessEnd, platform, type ScopedProcess } from "../../src/platform/platform.ts";
import { mainGuardState } from "../../src/project/main-guard.ts";
import { withEnvironment } from "../environment.ts";
import { manualClock } from "../manual-clock.ts";
import {
	CLAUDE_CODE_VERSION,
	engineInstallRoot,
	fakeSystemd,
	git,
	jobDir,
	jobFile,
	jobRecord,
	release,
	republish,
	type TestProject,
	testProject,
	waitJob,
	writeLimits,
	writeRecord,
} from "../test-project.ts";

// D-178 (4): the versions come from the package.json files of root's install, so no process starts for them,
// and the fake engine, which prints 0.0.0-test when run with --version, is not run.
test("the versions of Pi, the bridge and Claude Code come from their package.json files in root's install, with no process started and no pi or node on PATH", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0", PATH: join(made, "none") });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} ${CLAUDE_CODE_VERSION}\n`,
	);
});

// T-01, R-049 review round 2, note 3 (D-092): the versions are a side channel, so a read that fails says why in the
// record and never rejects the promise, which a spawn starts before it awaits it.
test("a package of root's install whose package.json cannot be read is recorded as unreadable with the error's code, and the versions still resolve", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine");
	const manifest = join(engineInstallAt(root).claudeCode, "package.json");
	await rm(manifest);
	await mkdir(manifest);
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} ${BRIDGE.version}\n${CLAUDE_CODE.package} unreadable (EISDIR)\n`,
	);
});

test("a package of root's install whose package.json is missing is recorded as unavailable", async (t) => {
	const made = await mkdtemp(join(tmpdir(), "limen-versions-"));
	t.after(() => rm(made, { recursive: true, force: true }));
	const root = await engineInstallRoot(made, "engine", ["bridge"]);
	await rm(join(engineInstallAt(root).claudeCode, "package.json"));
	withEnvironment(t, { LIMEN_ENGINE_DIR: root, LIMEN_HERDR: "0", LIMEN_HUNK: "0" });
	assert.equal(
		await capturedVersions(),
		`${PI.package} ${PI.version}\n${BRIDGE.package} unavailable\n${CLAUDE_CODE.package} unavailable\n`,
	);
});

// A-014, T-38 (2): a free job slot is a fact the spawn's validate holds and its apply reads again under the jobs lock,
// so of two spawns that both found the one slot free, the one that writes second finds the first one's job and writes
// nothing. The first job blocks until the end, so it still holds its slot at the second one's re-check; before R-062 a
// spawn held no such fact, and both started.
test("two spawns of one project checked before either writes while one job slot is free start one job, and the second ends in STATE_CHANGED", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeLimits(p.root, { maxJobs: 1 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	// The routes of a coordinator's shell stay out, so the job's wake goes to the origin of a plain shell.
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		HERDR_TAB_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_GROUP_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["block"] };
	const again = "limen spawn block";
	const first = await checkedSpawn(request, p.root, quiet, { again });
	const second = await checkedSpawn(request, p.root, quiet, { again });
	const started = await startChecked(first);
	await assert.rejects(startChecked(second), {
		class: "transient",
		code: "STATE_CHANGED",
		message: `the job slots of ${p.root} changed since the command checked it, so it wrote nothing; run it again`,
		next: again,
	});
	const id = started.ids?.job ?? "";
	assert.deepEqual(readdirSync(join(p.root, ".limen", "jobs")), [id]);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
});

// R-064 Decision 12 (3), T-38 (2): the reviewed job is a fact the review's validate holds, so a job a `continue` creates
// on the branch after the checks, whose criteria the review would then miss, ends it before its first write.
test("a review whose branch gains a newer job between its checks and its writes ends in STATE_CHANGED and writes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	git(p.root, "branch", "feature");
	const worker = { state: "done", role: "worker", branch: "feature" } as const;
	await writeRecord(jobDir(p, "2026-12-04-worker-1a2b3c4d"), { ...worker, startedAt: "2026-12-04T10:00:00.000Z" });
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const again = "limen spawn --review --branch feature review";
	const checked = await checkedSpawn({ task: ["review"], review: true, branch: "feature" }, p.root, quiet, { again });
	await writeRecord(jobDir(p, "2026-12-04-worker-5e6f7a8b"), { ...worker, startedAt: "2026-12-04T11:00:00.000Z" });
	await assert.rejects(startChecked(checked), {
		class: "transient",
		code: "STATE_CHANGED",
		message:
			"the reviewed job of branch feature changed since the command checked it, so it wrote nothing; run it again",
		next: again,
	});
	assert.deepEqual(readdirSync(join(p.root, ".limen", "jobs")).sort(), [
		"2026-12-04-worker-1a2b3c4d",
		"2026-12-04-worker-5e6f7a8b",
	]);
});

// A-101: a review's worktree is a detached one at the candidate's tip, which the spawn's process in the main checkout
// writes; in a coordinator session's process the hook on main that `limen init` installed refused that write before
// R-170, so the spawn failed with GIT_FAILED and no review started.
test("A-101: a review spawned from a coordinator session with the hook on main installed makes its detached worktree at the candidate and starts", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const candidate = git(p.root, "commit-tree", "-p", "main", "-m", "the candidate's work", "main^{tree}");
	git(p.root, "branch", "feature", candidate);
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_SESSION: "coordinator",
		LIMEN_MAIN_BY: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["say reviewed"], review: true, branch: "feature" };
	const checked = await checkedSpawn(request, p.root, quiet, { again: "limen spawn --review --branch feature" });
	const id = (await startChecked(checked)).ids?.job ?? "";
	const worktree = jobRecord(p, id)?.worktree ?? "";
	assert.deepEqual(
		[mainGuardState(p.root).state, git(worktree, "rev-parse", "HEAD"), waitJob(p, id)],
		["installed", candidate, "done"],
	);
});

// R-064 Decision 1, R-162 Decision 3: a branch no job's record names, as a GitHub pull request's, gets Limen's fixed
// judgments alone and has no run to wait for; since R-181 only an in-process caller reviews a branch by its name.
test("an in-process review of a branch no job's record names, as a GitHub review's, starts and records AC-tests alone, no ticket and no commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const candidate = git(p.root, "commit-tree", "-p", "main", "-m", "the pull request's work", "main^{tree}");
	git(p.root, "branch", "feature", candidate);
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
	});
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const request = { task: ["say reviewed"], review: true, branch: "feature" };
	const checked = await checkedSpawn(request, p.root, quiet, { again: null });
	const id = (await startChecked(checked)).ids?.job ?? "";
	const record = jobRecord(p, id) ?? {};
	assert.deepEqual(
		[
			waitJob(p, id),
			jobRecord(p, id)?.criteria?.map(({ id: one }) => one),
			"ticket" in record,
			"criteriaCommit" in record,
		],
		["done", ["AC-tests"], false, false],
	);
});

/** The ticket F002 with every section a job's task carries, in `active/`, which `sectionedTicket` writes. */
const SECTIONED = "spec/features/active/F002-sections/ticket.md";
/** Its sections from `## Outcome` to `## Out of scope`, as the ticket writes them and the task carries them (T-07). */
const SECTIONS = [
	"## Outcome",
	"",
	"The demo prints its version.",
	"",
	"## Scope",
	"",
	"- The version comes from package.json.",
	"- The command prints one line.",
	"- Its test covers the line.",
	"",
	"## Out of scope",
	"",
	"- A version flag of other commands.",
	"- A changelog.",
];

/**
 * Writes the ticket at `path` of `p`'s checkout, its number `code`, whose body after its title is `body` and whose
 * `## Acceptance` holds `criteria`, commits it on main and publishes it, as the owner channel publishes main.
 */
async function publishedTicket(
	p: TestProject,
	path: string,
	body: readonly string[],
	criteria: readonly string[],
): Promise<void> {
	const code = /\/(F\d+)-/.exec(path)?.[1] ?? "";
	const text = ["---", "opened: 2026-12-08", "---", "", `# ${code} · A ticket of the task's test`, "", ...body];
	await mkdir(join(p.root, dirname(path)), { recursive: true });
	await writeFile(join(p.root, path), [...text, "", "## Acceptance", "", ...criteria, ""].join("\n"));
	git(p.root, "add", path);
	git(p.root, "commit", "-qm", `the ticket ${code}`);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
}

/** Writes and publishes the ticket F002 with every section, a Check that passes and a Judgment (`SECTIONED`). */
function sectionedTicket(p: TestProject): Promise<void> {
	return publishedTicket(p, SECTIONED, SECTIONS, [
		"- AC-1 Check: `true`",
		"- AC-2 Judgment: The line names the version.",
	]);
}

/**
 * A new test project for the test `t`, removed after it, whose environment this process takes for the test, with none
 * of a coordinator's routes, so an in-process spawn's job wakes the origin of a plain shell.
 */
async function plainProject(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		HERDR_TAB_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_GROUP_ID: "",
	});
	return p;
}

/**
 * Spawns `request` in-process in the project `p` of `plainProject` and returns the job's id once the job ended done and
 * the runner of its criteria released its lock, as `waitJob` waits.
 */
async function spawnedJob(p: TestProject, request: SpawnRequest): Promise<string> {
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const words = request.line === undefined ? [] : [request.line.role, ...request.line.words];
	const checked = await checkedSpawn(request, p.root, quiet, { again: ["limen spawn", ...words].join(" ") });
	const id = (await startChecked(checked)).ids?.job ?? "";
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** The task of the job that `request` spawns in `p` (`spawnedJob`), as its folder holds it, trimmed. */
async function spawnedTask(p: TestProject, request: SpawnRequest): Promise<string> {
	return jobFile(p, await spawnedJob(p, request), "task.md");
}

/** The heading of the coordinator's lead in a job's task (T-07, R-181 Decision (5)). */
const LEAD = "## Lead from the coordinator (a lead, not a fact)";

// T-07, A-051, D-242 (2): code alone builds a ticket's task, each heading literal, in T-07's order: the ticket's path, its
// sections as the published copy holds them, the record's criteria with who answers them (A-044), the checked seam and
// the coordinator's lead.
test("T-07: a worker's task is the template of its ticket: its path, Outcome, Scope and Out of scope, the record's criteria with who answers them, the seam and the lead", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const line = { role: "worker", words: ["F002"] };
	const task = await spawnedTask(p, { line, task: [], note: "say led", seam: "README.md" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			"## Criteria",
			"",
			"- AC-1 Check: `true`",
			"- AC-2 Judgment: The line names the version.",
			"",
			"Limen will run the Checks. The reviewer will judge the Judgments.",
			"",
			"## Seam",
			"",
			"README.md",
			"",
			LEAD,
			"",
			"say led",
		].join("\n"),
	);
});

// D-242 (2), R-067's point 14: a section the ticket lacks or leaves empty has no heading in the task, and a ticket of
// Judgments alone gets no sentence on Checks.
test("a worker's task leaves out a section its ticket lacks or leaves empty, and names only who answers the kinds of its criteria", async (t) => {
	const p = await plainProject(t);
	const path = "spec/features/active/F003-gaps/ticket.md";
	await publishedTicket(
		p,
		path,
		["## Outcome", "", "It holds.", "", "## Out of scope", ""],
		["- AC-1 Judgment: Held."],
	);
	const task = await spawnedTask(p, { line: { role: "worker", words: ["F003"] }, task: [] });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			path,
			"",
			"## Outcome",
			"",
			"It holds.",
			"",
			"## Criteria",
			"",
			"- AC-1 Judgment: Held.",
			"",
			"The reviewer will judge the Judgments.",
		].join("\n"),
	);
});

// D-224 (2), A-044: no review judges a survey ticket's AC-2, since its change touches only spec/, so its task says who
// reads the notes in place of the reviewer.
test("a survey ticket's worker task ends its criteria with the coordinator, who reads the notes, in place of the reviewer", async (t) => {
	const p = await plainProject(t);
	const path = "spec/features/active/F004-survey/ticket.md";
	const survey = [
		"- AC-1 Check: `test -s spec/features/*/F004-*/notes.md`",
		"- AC-2 Judgment: The notes answer the ticket's questions.",
	];
	await publishedTicket(p, path, ["## Outcome", "", "Which module holds the version?"], survey);
	const task = await spawnedTask(p, { line: { role: "worker", words: ["F004"] }, task: [] });
	assert.ok(
		task.endsWith(
			["## Criteria", "", ...survey, "", "Limen will run the Checks. The coordinator reads the notes."].join("\n"),
		),
		task,
	);
});

// T-07, R-064 Decision 9, R-182 Decision (1): a reviewer's task carries the ticket's sections, then the block that lists
// the Judgments it answers, so it has no section of criteria of its own; Limen runs the Checks.
test("a reviewer's task holds its ticket's path, Outcome, Scope and Out of scope, then its candidate and the Judgments it answers, and no Criteria section", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const worker = await spawnedJob(p, { line: { role: "worker", words: ["F002"] }, task: [], note: "commit" });
	const candidate = git(p.root, "rev-parse", jobRecord(p, worker)?.branch ?? "");
	const task = await spawnedTask(p, { line: { role: "reviewer", words: ["F002"] }, task: [], note: "say reviewed" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			LEAD,
			"",
			"say reviewed",
			"",
			`Candidate commit: ${candidate}.`,
			"",
			"Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.",
			"AC-2: The line names the version.",
			"AC-tests: No existing test was removed or weakened unless the ticket requires it.",
		].join("\n"),
	);
});

/**
 * Writes the owner decisions of `p` that the tasks below read, as `limen decide` writes them (R-072): D-001 active for
 * the ticket F002 until it is done; D-002 of F002 expired on 2026-01-01; D-003 of F002 revoked by D-004; D-005 of the
 * ticket F009; and D-006 of the project.
 */
async function ownerDecisions(p: TestProject): Promise<void> {
	const folder = join(p.root, ".limen", "decisions");
	await mkdir(folder, { recursive: true });
	const entries = [
		{ id: "D-001", decision: "Print the version without a leading v.", scope: "ticket:F002", until: "ticket-done" },
		{ id: "D-002", decision: "Print the version in bold.", scope: "ticket:F002", until: "2026-01-01" },
		{ id: "D-003", decision: "Print the version twice.", scope: "ticket:F002", until: "revoked" },
		{ id: "D-004", revokes: "D-003" },
		{ id: "D-005", decision: "Keep the old flag.", scope: "ticket:F009", until: "ticket-done" },
		{ id: "D-006", decision: "Export dates in UTC.", scope: "project", until: "revoked" },
	];
	const recorded = { quote: "w", session: "019af0c2-7b3a-7000-8000-00000000c0de", at: "2026-12-01T09:00:00.000Z" };
	for (const fields of entries) {
		const entry = { ...fields, ...recorded };
		await writeFile(join(folder, `${fields.id}.json`), `${JSON.stringify(entry)}\n`);
	}
}

/** The section of the owner decisions that `ownerDecisions` leaves active for the ticket F002 (A-034). */
const OWNER_DECISIONS = [
	"## Owner decisions",
	"",
	"- D-001 Print the version without a leading v. (ticket:F002, until ticket-done)",
];

// A-034, T-07, R-179 Decision (3): the ticket's jobs get its active owner decisions in the task code writes at the
// spawn, after the record's criteria, before the seam and the lead; a project's decisions and those of another ticket
// stay out (R-179 Out of scope).
test("A-034: a worker's task holds ## Owner decisions with its ticket's active entries, after its criteria and before its seam and lead", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	await ownerDecisions(p);
	const line = { role: "worker", words: ["F002"] };
	const task = await spawnedTask(p, { line, task: [], note: "say led", seam: "README.md" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			"## Criteria",
			"",
			"- AC-1 Check: `true`",
			"- AC-2 Judgment: The line names the version.",
			"",
			"Limen will run the Checks. The reviewer will judge the Judgments.",
			"",
			...OWNER_DECISIONS,
			"",
			"## Seam",
			"",
			"README.md",
			"",
			LEAD,
			"",
			"say led",
		].join("\n"),
	);
});

/** The file Limen filed on main for the first review of the ticket F002 (R-070), which `filedFail` writes. */
const FILED = "spec/features/active/F002-sections/review-1.md";

/**
 * Writes a reviewer of the ticket F002 that ended done with a FAIL at the tip of the branch of the worker `worker` of
 * `p`, its review filed on main as `FILED` in a commit of `p`'s checkout, as Limen's filing commits it (R-070); the
 * record is written by hand, as the reviewer's end and its filing write it.
 */
async function filedFail(p: TestProject, worker: string): Promise<void> {
	const branch = jobRecord(p, worker)?.branch ?? "";
	const candidate = git(p.root, "rev-parse", branch);
	await writeFile(join(p.root, FILED), "# Review 1 of F002\n");
	git(p.root, "add", FILED);
	git(p.root, "commit", "-qm", "Review F002: FAIL by a reviewer\n\nLimen-Command: file-review F002");
	const at = new Date().toISOString();
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at };
	await writeRecord(jobDir(p, "2026-12-08-review-0f1e2d3c"), {
		state: "done",
		role: "reviewer",
		ticket: SECTIONED,
		branch,
		candidate,
		round: 1,
		startedAt: at,
		finishedAt: at,
		review: { verdict: "FAIL", sha: candidate.slice(0, 12), reason: null, answers: [], findings: [] },
		filing: { outcome: "filed", path: FILED, commit: git(p.root, "rev-parse", "HEAD"), runner, endedAt: at },
	});
}

// A-035, D-242 (3), R-183 Decision (1): a repair takes over the reviewed branch, so code names in its task the file
// Limen filed on main for the branch's newest review, after the ticket's sections and criteria, before the lead.
test("A-035: a repair's task holds ## Prior findings with main:<path> of the filed review of the branch it takes over, after its criteria and before its lead", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const line = { role: "worker", words: ["F002"] };
	const worker = await spawnedJob(p, { line, task: [], note: "commit" });
	await filedFail(p, worker);
	const task = await spawnedTask(p, { line, task: [], note: "say repaired" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			"## Criteria",
			"",
			"- AC-1 Check: `true`",
			"- AC-2 Judgment: The line names the version.",
			"",
			"Limen will run the Checks. The reviewer will judge the Judgments.",
			"",
			"## Prior findings",
			"",
			`main:${FILED}`,
			"",
			LEAD,
			"",
			"say repaired",
		].join("\n"),
	);
});

// A-035, D-242 (3), R-183 Decision (1): a re-review is bounded by the earlier findings (T-06), so code names them in its
// task after the ticket's sections, before its lead and its candidate.
test("A-035: a re-review's task holds ## Prior findings with main:<path> of the branch's filed review, after its ticket's sections and before its lead and candidate", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const worker = await spawnedJob(p, { line: { role: "worker", words: ["F002"] }, task: [], note: "commit" });
	await filedFail(p, worker);
	const candidate = git(p.root, "rev-parse", jobRecord(p, worker)?.branch ?? "");
	const task = await spawnedTask(p, { line: { role: "reviewer", words: ["F002"] }, task: [], note: "say reviewed" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			"## Prior findings",
			"",
			`main:${FILED}`,
			"",
			LEAD,
			"",
			"say reviewed",
			"",
			`Candidate commit: ${candidate}.`,
			"",
			"Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.",
			"AC-2: The line names the version.",
			"AC-tests: No existing test was removed or weakened unless the ticket requires it.",
		].join("\n"),
	);
});

// A-034: a reviewer is one of the ticket's jobs too, so its task holds the ticket's active decisions, before the earlier
// findings that bound its review, its lead and its candidate.
test("A-034: a re-review's task holds ## Owner decisions with its ticket's active entries, after its ticket's sections and before its prior findings", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const worker = await spawnedJob(p, { line: { role: "worker", words: ["F002"] }, task: [], note: "commit" });
	await filedFail(p, worker);
	await ownerDecisions(p);
	const candidate = git(p.root, "rev-parse", jobRecord(p, worker)?.branch ?? "");
	const task = await spawnedTask(p, { line: { role: "reviewer", words: ["F002"] }, task: [], note: "say reviewed" });
	assert.equal(
		task,
		[
			"## Ticket",
			"",
			SECTIONED,
			"",
			...SECTIONS,
			"",
			...OWNER_DECISIONS,
			"",
			"## Prior findings",
			"",
			`main:${FILED}`,
			"",
			LEAD,
			"",
			"say reviewed",
			"",
			`Candidate commit: ${candidate}.`,
			"",
			"Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.",
			"AC-2: The line names the version.",
			"AC-tests: No existing test was removed or weakened unless the ticket requires it.",
		].join("\n"),
	);
});

// A-034, T-38 (2), R-179: the ticket's active decisions are a fact the spawn's validate holds, so a `limen decide`
// between its checks and its writes ends it before its first write, rather than give the job a task without the new
// entry.
test("STATE_CHANGED: a worker spawn whose ticket's owner decisions change between its checks and its writes ends in a transient failure and writes nothing", async (t) => {
	const p = await plainProject(t);
	await sectionedTicket(p);
	const quiet = { line: () => undefined, diagnostic: () => undefined };
	const again = "limen spawn worker F002";
	const checked = await checkedSpawn({ line: { role: "worker", words: ["F002"] }, task: [] }, p.root, quiet, { again });
	await ownerDecisions(p);
	await assert.rejects(startChecked(checked), {
		class: "transient",
		code: "STATE_CHANGED",
		message:
			"the active owner decisions of F002 changed since the command checked it, so it wrote nothing; run it again",
		next: again,
	});
	const jobs = join(p.root, ".limen", "jobs");
	assert.deepEqual(existsSync(jobs) ? readdirSync(jobs) : [], []);
});

/**
 * A starting job's folder in the OS temporary folder, removed after the test, with the tests' systemd first on PATH, so
 * the job's end reaches no systemd of the machine; its record is the one a spawn writes before it starts the wrapper.
 */
async function startingJob(t: TestContext): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-handshake-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	withEnvironment(t, await fakeSystemd(folder));
	const job = join(folder, "job");
	await writeRecord(job, { state: "starting" });
	return job;
}

/**
 * A stand-in for a job's wrapper that never hands shake: a Node process detached into a process group of its own, as a
 * wrapper's start makes one, that runs `setup` and then waits, with no handler of its own for a TERM.
 */
function standIn(t: TestContext, setup = ""): ScopedProcess {
	const child = spawn(process.execPath, ["-e", `${setup}\nsetInterval(() => {}, 1 << 30);`], {
		detached: true,
		stdio: "ignore",
	});
	// A pid of 0 would make the group signals below reach the test's own process group.
	if (child.pid === undefined) {
		throw new Error("the stand-in for the wrapper did not start");
	}
	t.after(() => child.kill("SIGKILL"));
	const ended = once(child, "exit").then(([code, signal]): ProcessEnd => ({ code, signal }));
	return { pid: child.pid, ended };
}

/** The job's state with its failure's kind and detail. */
async function failure(job: string): Promise<readonly unknown[]> {
	const record = await readRecord(job);
	return [record?.state, record?.failure?.kind, record?.failure?.detail];
}

// A-099: at the bound Limen's own TERM ends the wrapper, and before R-161 the message was built from that end, "it ended
// with SIGTERM", as for a TERM from outside. The wait runs on the clock the test hands it (R-258), whose 10 s pass only
// when the test moves it, so the bound stands while the stand-in starts and no test waits the spawn's real 10 s.
test("WRAPPER_NOT_READY: a wrapper still starting when the clock passes 10 s fails naming the bound, not the end of Limen's own TERM", async (t) => {
	const job = await startingJob(t);
	const { clock, pending, advance } = manualClock();
	const waited = waitForHandshake(job, standIn(t), clock);
	advance(9_999);
	assert.deepEqual([pending(), (await readRecord(job))?.state], [[10_000], "starting"]);
	advance(1);
	const cause = "it did not leave starting within 10 s";
	await assert.rejects(waited, {
		class: "environment",
		code: "WRAPPER_NOT_READY",
		message: `detached wrapper did not start (${cause}); inspect the job record`,
	});
	assert.deepEqual(await failure(job), ["failed", "launch", `detached wrapper did not become ready (${cause})`]);
});

// R-264 Decision 3 (b), R-258 review round 1 note 1: the wait read its clock before its `try`, so a clock that cannot
// be read failed the spawn and left the launched wrapper running, with its job starting.
test("a clock that cannot be read fails the wait with its BAD_DATA once Limen's TERM ended the launched wrapper, and fails the job", async (t) => {
	const job = await startingJob(t);
	const missing = join(dirname(job), "no-clock");
	const wrapper = standIn(t);
	await assert.rejects(waitForHandshake(job, wrapper, fileClock(missing)), {
		class: "environment",
		code: "BAD_DATA",
		message: new RegExp(`^${missing}: `),
	});
	const [state, kind, detail] = await failure(job);
	assert.deepEqual(
		[
			platform.processGroupAlive(wrapper.pid),
			state,
			kind,
			String(detail).startsWith("detached wrapper did not become ready ("),
		],
		[false, "failed", "launch", true],
	);
});

// A-099: a TERM from outside, a stop's or a sweep's, ends the wrapper's group before the bound; the end is caught at once,
// and the message says it came before the handshake, so it cannot be read as the bound's.
test("WRAPPER_NOT_READY: a wrapper whose group a TERM from outside ends before its handshake fails naming that end", async (t) => {
	const job = await startingJob(t);
	const wrapper = standIn(t);
	const waited = waitForHandshake(job, wrapper);
	process.kill(-wrapper.pid, "SIGTERM");
	const cause = "it ended with SIGTERM before its handshake";
	await assert.rejects(waited, {
		class: "environment",
		code: "WRAPPER_NOT_READY",
		message: `detached wrapper did not start (${cause}); inspect the job record`,
	});
	assert.deepEqual(await failure(job), ["failed", "launch", `detached wrapper did not become ready (${cause})`]);
});

// The end the wrapper gives itself was named before R-161 too: the message keeps it.
test("WRAPPER_NOT_READY: a wrapper that exits before its handshake fails naming its exit code", async (t) => {
	const job = await startingJob(t);
	const exited = /^detached wrapper did not (?:start|become ready) \(it ended with exit code 3\b/;
	await assert.rejects(waitForHandshake(job, standIn(t, "process.exit(3);")), (error: unknown) => {
		assert.ok(error instanceof Error && "code" in error && error.code === "WRAPPER_NOT_READY");
		assert.match(error.message, exited);
		return true;
	});
	const [state, kind, detail] = await failure(job);
	assert.deepEqual([state, kind], ["failed", "launch"]);
	assert.match(String(detail), exited);
});
