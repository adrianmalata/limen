// `limen spawn`: the job it starts, on its role's route from the copy's routes file or its team's, which its record
// keeps, and the route flags it refuses (R-152); each refusal with the snapshot unchanged, a missing published copy's
// among them (R-133), the job limit of the copy's limits file, two spawns at once included (A-014), the context message
// it saves, and what the job's model gets (A-086), a reminder in a tool result included (A-041); a module role's job
// only with its module on (G1.10); a review job that writes fails, and its model gets no edit or write tool (A-081); a
// job's bash sleep is not refused (T-34); a damaged coordinator registration fails the spawn in its checks (R-131); the
// criteria of the one ticket its task names, read from the published copy into the record, and its refusals of an
// untyped, unpublished or second ticket (R-063), with a filed review left out of what must be published (R-070), and of
// one the copy holds as a symbolic link (R-169); a review's
// criteria from the job it reviews with Limen's fixed judgments, listed in its task, and the verdict its end records
// (R-064), with the met of a scoped judgment carried over from its ticket's previous review (R-177); a review of a
// ticket's job, with --review or without, refused until Limen's run of its criteria at the
// candidate passed, and started for a branch with no such job (R-162) or for a run that skipped only the gate of a change
// of spec/ alone (R-071); a review or a worker of a ticket that used its
// review rounds refused, and the round each other one records (R-069); the label Limen builds from the record, which
// names the job's tab and its id, and the refused --label and task words beside --task-file (R-067).
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { isTerminal } from "../../src/job/job.ts";
import { writeCriteriaRun } from "../../src/job/record.ts";
import type { Answer } from "../../src/job/verdict.ts";
import { lockPath, withLock } from "../../src/lock.ts";
import { ownerRequest } from "../../src/owner/request.ts";
import { platform } from "../../src/platform/platform.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { type BridgeView, SUMMARY_PREFIX } from "../../src/runtime/bridge-view.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import type { Criterion } from "../../src/spec/acceptance.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	copiedSha,
	damagedArchive,
	damagedRecord,
	editRecord,
	engineViews,
	git,
	jobDir,
	jobFile,
	jobRecord,
	jobState,
	limen,
	moduleRequest,
	type Plant,
	pathWithFailingScope,
	plant,
	release,
	repository,
	republish,
	roundsEscalation,
	setAsideMessage,
	spawnJob,
	spentRounds,
	start,
	startedJob,
	switchModules,
	TICKET,
	until,
	waitJob,
	writeLimits,
	writeRecord,
	writeRoutes,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** How long the job runs past its engine's start before the test looks: well past the 1 s the variable would give. */
const PAST_LEAK_MS = 2_500;

test("a spawn from an environment that holds LIMEN_TIMEOUT_MS=1000 starts a job on its route's time limit, which outlives 1 s", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "block", [], { env: { LIMEN_TIMEOUT_MS: "1000" } });
	const dir = jobDir(p, id);
	// The wrapper logs "worker started" just before it sets its timeout; a job that times out ends the wait as well.
	const started = () => Date.parse(/\[limen (\S+)\] worker started/.exec(jobFile(p, id, "log"))?.[1] ?? "");
	await until(dir, () => isTerminal(jobState(p, id)) || Date.now() - started() > PAST_LEAK_MS, t.signal);
	const log = jobFile(p, id, "log");
	assert.deepEqual(
		[jobState(p, id), log.match(/timeout after \d+ms/)?.[0], log.match(/worker started, time limit (\S+)/)?.[1]],
		["running", undefined, "1h30m"],
	);
	assert.equal(limen(p, ["stop", id, "test stop"]).status, 0);
	assert.equal(waitJob(p, id), "stopped");
});

/** The provider, the model and the reasoning level that the engine of the job `id` was started with. */
function engineRoute(p: Plant, id: string): readonly (string | undefined)[] {
	const argv: string[] = JSON.parse(jobFile(p, id, "fake-argv.json"));
	return ["--provider", "--model", "--thinking"].map((flag) =>
		argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined,
	);
}

// A-030, A-059: a job's route and time limit are its role's in the published routes file, and its record keeps the
// route it ran on.
test("a spawn takes the worker's provider, model, reasoning level and time limit from the published routes file and writes them into the record", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await writeRoutes(p.root, { worker: { provider: "file-p", model: "file-m", thinking: "low", timeout: "45m" } });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "say routed");
	assert.equal(waitJob(p, id), "done");
	assert.deepEqual(
		[jobRecord(p, id)?.route, engineRoute(p, id), /worker started, time limit (\S+)/.exec(jobFile(p, id, "log"))?.[1]],
		[
			{ engine: "pi", provider: "file-p", model: "file-m", thinking: "low", timeout: 45 * 60_000 },
			["file-p", "file-m", "low"],
			"45m",
		],
	);
});

// A-030, Decision 3: a group's team runs the route its --team gave, which the group's run holds, so a team's worker
// runs on it whatever the routes file names for a worker.
test("a team coordinator's worker spawn runs on its team's recorded route, not the worker's route of the routes file", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const env = await teamRun(p, "coordinator", {
		workersPerTeam: 1,
		routes: { "team-1": { engine: "pi", provider: "team-p", model: "team-m", thinking: "medium" } },
	});
	const id = startedJob(limen(p, ["spawn", "say worker"], { env }));
	assert.equal(waitJob(p, id), "done");
	const route = jobRecord(p, id)?.route;
	// The time limit of a group's job is what its deadline left when it started, at most the run's hour.
	const timeout = route?.timeout ?? 0;
	assert.deepEqual(
		[
			[route?.engine, route?.provider, route?.model, route?.thinking],
			engineRoute(p, id),
			timeout > 0 && timeout <= 60 * 60_000,
		],
		[["pi", "team-p", "team-m", "medium"], ["team-p", "team-m", "medium"], true],
	);
});

// T-18, Decision 4: a route flag sets no route any more, so it refuses with its line, which names the routes file.
test("REMOVED: spawn --model and spawn --timeout exit 2 with their lines, which name the routes file, and leave the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const runs = [
		["--model", "m"],
		["--timeout", "20m"],
	].map((flag) => limen(p, ["spawn", ...flag, "work"]));
	const instead =
		"a job takes its role's provider, model, reasoning level and time limit from .agents/limen/routes.json of the published copy, a continuation its parent's and a group's job its team's; Pi is the only engine, and the owner changes the file through the owner channel's land-owner";
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run), outputText(run)]), snapshot(p.root), jobFolders(p)],
		[
			["--model", "--timeout"].map((flag) => [
				2,
				{ class: "usage", code: "REMOVED", next: null },
				`limen spawn ${flag} was removed with routes from the owner's routes file (R-152); ${instead}\n`,
			]),
			before,
			[],
		],
	);
});

// Change 1, T-03: a route has no default, so a spawn with no routes file refuses in its checks and makes nothing.
test("ROUTE_MISSING: a spawn whose published copy holds no routes file exits 4, names the file, the role and its fields, and leaves the snapshot identical and no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await rm(join(p.root, ".agents/limen/routes.json"));
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "work"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root), jobFolders(p)],
		[
			4,
			{
				class: "environment",
				code: "ROUTE_MISSING",
				// T-21 (1), R-068 Change 10: the owner's change of the file, as a ready request the coordinator asks.
				next: ownerRequest({
					need: "the worker entry (provider, model, thinking and timeout) set in .agents/limen/routes.json",
					without: "no worker job of this project starts",
					question: "Which route do you set for the worker: the worker entry (provider, model, thinking and timeout)?",
				}),
			},
			`${link}/.agents/limen/routes.json does not exist; every worker start refuses until the owner sets worker's provider, model, thinking and timeout in that file through the owner channel's land-owner\n`,
			before,
			[],
		],
	);
});

// The first lone `--` ends the flags; the shared parser drops every later one from spawn's task (`dropsDashes` of the
// task in src/registry.ts), as spawn's own filter did before the parser read its words.
test("a spawn drops each lone -- from its task words, so the job's task holds the other words alone", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const run = limen(p, ["spawn", "--", "say", "--", "kept", "--"]);
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	assert.equal(waitJob(p, id), "done");
	assert.equal(jobFile(p, id, "task.md"), "say kept");
});

/** A branch `feature` one commit past main, and back on main. */
function featureBranch(p: Plant): void {
	git(p.root, "checkout", "-qb", "feature");
	git(p.root, "commit", "-q", "--allow-empty", "-m", "feature work");
	git(p.root, "checkout", "-q", "main");
}

/** Spawns with `flags` and the task words `task` in a plant where no job runs, and returns the run and both snapshots. */
function refusedSpawn(p: Plant, flags: readonly string[], task: readonly string[] = ["work"]) {
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", ...flags, ...task]);
	return { run, before, after: snapshot(p.root) };
}

/** The job folders of the plant's project. */
const jobFolders = (p: Plant) =>
	existsSync(join(p.root, ".limen/jobs")) ? readdirSync(join(p.root, ".limen/jobs")) : [];

// G1.10, R-044 Decision 6: a module's role is a way into the module, so its job refuses as its commands do; the
// refusal names the published copy's file and the owner channel's land-owner (R-137 Change 3).
test("MODULE_OFF: a researcher spawn with the research module off exits 1, names the file and the field, and leaves no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	const { run, before, after } = refusedSpawn(p, ["--role", "researcher"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobFolders(p)],
		[
			1,
			// T-21 (1), R-068 Change 10: the owner's switch, as a ready request the coordinator asks.
			{ class: "refused", code: "MODULE_OFF", next: moduleRequest("research") },
			`the research module is off in this project; the owner switches it on in ${link}/.agents/limen/limits.json ("modules": {"research": true}) through the owner channel's land-owner\n`,
			before,
			[],
		],
		run.stderr,
	);
});

// R-137 Decision 10 F3: the lead's group hook loads only with the group module on, which the refusal places in the
// published copy's limits file, changed through the owner channel's land-owner, never in the checkout's.
test("SPAWN_LEAD_ROLE: a coordinator spawn exits 1, names the published copy's group switch and land-owner, and leaves no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--role", "coordinator"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, after, jobFolders(p)],
		[1, "SPAWN_LEAD_ROLE", before, []],
		run.stderr,
	);
	assert.match(
		outputText(run),
		/loads only while the group module is on in the published copy's \.agents\/limen\/limits\.json \("modules": \{"group": true\}\), which the owner changes through the owner channel's land-owner; reload that pane once the switch is published/,
	);
});

// T-03, A-014: the job limit is a setting with no default, so a copy whose limits file sets no valid maxJobs refuses
// every start before it writes anything, naming the file, the field and the owner channel's land-owner.
test("LIMITS_FIELD: a spawn on a published copy whose limits file is missing, no JSON object or has no valid maxJobs exits 4, names the file and the field, and leaves no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const file = `${copyLayout(p.root, p.env.LIMEN_COPY_ROOT).link}/.agents/limen/limits.json`;
	const remedy =
		"every job start refuses until the owner sets maxJobs, an integer of at least 1, in that file through the owner channel's land-owner";
	const forms: ReadonlyArray<readonly [string | undefined, string]> = [
		[undefined, `${file} does not exist; ${remedy}`],
		["[1]\n", `${file} is no JSON object; ${remedy}`],
		['{ "toolCalls": 40 }\n', `${file} sets no maxJobs; ${remedy}`],
		['{ "maxJobs": 0 }\n', `${file}: maxJobs: expected an integer of at least 1, got 0; ${remedy}`],
	];
	for (const [text, message] of forms) {
		await rm(join(p.root, ".agents/limen/limits.json"), { force: true });
		if (text !== undefined) {
			await writeFile(join(p.root, ".agents/limen/limits.json"), text);
		}
		await republish(p.root, p.env.LIMEN_COPY_ROOT);
		const { run, before, after } = refusedSpawn(p, []);
		assert.deepEqual(
			[run.status, readOutcome(run), outputText(run), after, jobFolders(p)],
			[4, { class: "environment", code: "LIMITS_FIELD", next: MAX_JOBS_REQUEST }, `${message}\n`, before, []],
			run.stderr,
		);
	}
});

/** The ready request of LIMITS_FIELD for the owner's maxJobs (T-21 (1), R-068 Change 10). */
const MAX_JOBS_REQUEST = ownerRequest({
	need: "maxJobs, an integer of at least 1, set in .agents/limen/limits.json",
	without: "no job of this project starts",
	question: "How many jobs of this project may run at once (maxJobs)?",
});

/** A job that holds a slot: its record runs, as a live job's does, and no process of it writes (test/snapshot.ts). */
const BUSY = "2026-12-03-busy-work-1a2b3c4d";

/** Sets the plant's maxJobs to `max` and publishes it, with the record of `BUSY` running; the copy's limits file. */
async function slotsHeld(p: Plant, max: number): Promise<string> {
	await writeLimits(p.root, { maxJobs: max });
	const link = await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await writeRecord(jobDir(p, BUSY), { state: "running", label: "busy work · F001", role: "worker" });
	return `${link}/.agents/limen/limits.json`;
}

// A-014: before R-062 a spawn beside a running job only said "note: 1 job already running; starting another", and the
// two jobs shared the seat's 5-hour window.
test("MAX_JOBS: a spawn while maxJobs jobs run exits 1, names maxJobs, the file and the job that holds the slot, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const file = await slotsHeld(p, 1);
	const { run, before, after } = refusedSpawn(p, []);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "MAX_JOBS", next: "limen status" },
			`maxJobs is 1 in ${file}, and 1 job holds a slot: ${BUSY} (worker: busy work · F001); this start would make 2 jobs run at once, so it refuses until a job ends or the owner raises maxJobs through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

// A-014: a review is a job, so it takes a slot as any role's job does.
test("MAX_JOBS: a review spawn while maxJobs jobs run exits 1, names the job that holds the slot, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	await slotsHeld(p, 1);
	const { run, before, after } = refusedSpawn(p, ["--review", "--branch", "feature"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`1 job holds a slot: ${BUSY} (worker: busy work · F001)`),
			after,
		],
		[1, { class: "refused", code: "MAX_JOBS", next: "limen status" }, true, before],
		run.stderr,
	);
});

// A-014, T-38 (2): the check of the free slot is held and made again under the jobs lock, where the job is created, so
// two spawns that both found the slot free never both start: the second one refuses in its checks when the first one's
// job is there (MAX_JOBS), or ends before its first write when the first one created it after those checks
// (STATE_CHANGED), and a run again refuses.
test("A-014: two spawns started together while one job slot is free start one job, and the other ends without one", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await writeLimits(p.root, { maxJobs: 1 });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const runs = await Promise.all([1, 2].map((index) => start(p, ["spawn", `race ${index}\nblock`]).done));
	const started = runs.filter((run) => run.status === 0);
	const other = runs.find((run) => run.status !== 0);
	const id = started.length === 1 && started[0] ? startedJob(started[0]) : "";
	assert.deepEqual(
		[started.length, other && [other.status, readOutcome(other).code].join(" "), jobFolders(p)],
		[1, other?.status === 3 ? "3 STATE_CHANGED" : "1 MAX_JOBS", [id]],
		runs.map((run) => run.stderr).join("\n"),
	);
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
});

test("a researcher spawn with the research module on starts its job, which ends done", async (t) => {
	const p = await plant({ modules: ["research"] });
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done", ["--role", "researcher"]);
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.role], ["done", "researcher"]);
});

// G1.10, AC-16 (R-044 Decision 19 F5): a job in a workspace repository is the workspace module's, so it refuses while
// the module is off. The snapshot is the child repository's, with the workspace's `.limen/` and `spec/` beside it.
test("MODULE_OFF: a workspace spawn with --repo and the workspace module off exits 1, names the field and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	await repository(join(workspace, "api"));
	await switchModules(workspace, ["workspace"]);
	// A workspace has no published main, so only the fixture gives it a copy, which holds its switches (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	assert.equal(limen(p, ["workspace", "init"], { cwd: workspace }).status, 0);
	await switchModules(workspace, []);
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	const api = join(workspace, "api");
	const before = snapshot(api, ["../.limen", "../spec"]);
	const run = limen(p, ["spawn", "--repo", "api", "work"], { cwd: workspace });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes('("modules": {"workspace": true})'),
			snapshot(api, ["../.limen", "../spec"]),
		],
		[1, { class: "refused", code: "MODULE_OFF", next: moduleRequest("workspace") }, true, before],
		run.stderr,
	);
});

// D-181 (3), R-137 Change 5: a workspace without Git has no published main and so no copy, and its module check reads
// the switch from the copy alone, so a workspace's spawn ends there, whatever its folder's own limits file says.
test("NO_PUBLISHED_COPY: a workspace spawn with --repo exits 4 at its module check, naming the missing copy and that a workspace has none, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const workspace = join(p.parent, "workspace");
	const api = join(workspace, "api");
	await repository(api);
	await switchModules(workspace, []);
	const before = snapshot(api, ["../.limen", "../spec"]);
	const run = limen(p, ["spawn", "--repo", "api", "work"], { cwd: workspace });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${copyLayout(workspace, p.env.LIMEN_COPY_ROOT).link} is missing`),
			outputText(run).includes(`${workspace} is a workspace without Git, which has no published main`),
			snapshot(api, ["../.limen", "../spec"]),
		],
		[4, { class: "environment", code: "NO_PUBLISHED_COPY", next: null }, true, true, before],
		run.stderr,
	);
});

// D-181 (3), A-011 (a): the job's message reads the project's files from the published copy alone, so with none the
// spawn refuses in its validate (T-38), naming the copy, and never builds a message from the checkout.
test("NO_PUBLISHED_COPY: a spawn with no published copy exits 4 naming the copy, and leaves the snapshot identical and no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const copies = join(p.parent, "no-copies");
	await mkdir(copies);
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "work"], { env: { LIMEN_COPY_ROOT: copies } });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${copyLayout(p.root, copies).link} is missing`),
			snapshot(p.root),
			jobFolders(p),
		],
		[4, { class: "environment", code: "NO_PUBLISHED_COPY", next: null }, true, before, []],
		run.stderr,
	);
});

// Before R-092 these refusals came after spawn had made the folder of job worktrees.
test("REVIEW_HEAD_MOVED: a review pinned to a head its branch has left exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const { run, before, after } = refusedSpawn(p, [
		"--review",
		"--branch",
		"feature",
		"--head",
		git(p.root, "rev-parse", "main"),
	]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "REVIEW_HEAD_MOVED", before], run.stderr);
});

test("REVIEW_NEEDS_BRANCH: a review without --branch exits 2 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--review"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [2, "REVIEW_NEEDS_BRANCH", before], run.stderr);
});

test("BRANCH_MISSING: a review of a branch that does not exist exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--review", "--branch", "nope"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "BRANCH_MISSING", before], run.stderr);
});

test("BRANCH_IN_PRIMARY: a spawn on the branch the primary worktree holds exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--branch", "main"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "BRANCH_IN_PRIMARY", before], run.stderr);
});

// The running job is a record whose owner is a sleeping process of the test, not a wrapper: a wrapper writes its log
// and progress while it runs, so the snapshot would race it (test/snapshot.ts). Nothing writes in the plant but the
// refused spawn, which runs between the two snapshots.
test("BRANCH_LIVE_JOB: a spawn on a branch a running job works on exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const owner = spawn(process.execPath, ["-e", "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0)"], {
		stdio: "ignore",
	});
	t.after(() => owner.kill("SIGKILL"));
	const info = await platform.processInfo(owner.pid ?? 0);
	assert.ok(info.kind === "present", "the owner of the running job is present");
	const identity = { pid: info.process.pid, born: info.process.born, bootId: platform.bootId() ?? null };
	await writeRecord(jobDir(p, "2026-11-21-live-1a2b3c4d"), { state: "running", branch: "feature", identity });
	const { run, before, after } = refusedSpawn(p, ["--branch", "feature"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "BRANCH_LIVE_JOB", before], run.stderr);
});

/**
 * A run of one team on the test route, written as group start writes it, with a team coordinator; the environment of
 * the member `as` names. No process owns its jobs, so nothing writes in the plant beside the command under test.
 */
async function teamRun(p: Plant, as: "coordinator" | "worker", fields: Record<string, unknown> = {}) {
	const coordinator = "2026-11-21-f001-team-1-1a2b3c4d";
	const worker = "2026-11-21-f001-worker-5e6f7a8b";
	const now = Date.now();
	const run = {
		id: "slot-group",
		root: p.root,
		feature: dirname(TICKET),
		lead: "slot-lead",
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 0,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [
			{ id: coordinator, team: "team-1", role: "coordinator", deadline: now + 60 * 60_000, round: 0 },
			...(as === "worker" ? [{ id: worker, team: "team-1", role: "worker", deadline: now + 60 * 60_000 }] : []),
		],
		...fields,
	};
	await mkdir(join(p.root, ".limen/groups", run.id), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	return {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: as === "worker" ? worker : coordinator,
		LIMEN_CONTEXT_ROOT: p.root,
		LIMEN_GROUP_ID: run.id,
		LIMEN_TEAM_ID: "team-1",
	};
}

// Before R-092 the slot was claimed after the group's launch lock (a folder that stays) and the folder of job worktrees.
test("GROUP_ALLOWANCE: a team coordinator's spawn past its team's worker allowance exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const env = await teamRun(p, "coordinator");
	const before = snapshot(p.root);
	const spawn = limen(p, ["spawn", "say worker"], { env });
	assert.deepEqual(
		[spawn.status, readOutcome(spawn).code, snapshot(p.root)],
		[1, "GROUP_ALLOWANCE", before],
		spawn.stderr,
	);
});

// Before R-092 the review's team check came after the group's launch lock, a folder that stays.
test("GROUP_REVIEW_BRANCH: a team coordinator's review of a branch its team does not own exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const env = await teamRun(p, "coordinator", { workersPerTeam: 1 });
	const before = snapshot(p.root);
	const spawn = limen(p, ["spawn", "--review", "--branch", "main", "review it"], { env });
	assert.deepEqual(
		[spawn.status, readOutcome(spawn).code, snapshot(p.root)],
		[1, "GROUP_REVIEW_BRANCH", before],
		spawn.stderr,
	);
});

test("GROUP_WORKER_SPAWN: a group worker's spawn exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const env = await teamRun(p, "worker", { workersPerTeam: 1 });
	const before = snapshot(p.root);
	const spawn = limen(p, ["spawn", "say nested"], { env });
	assert.deepEqual(
		[spawn.status, readOutcome(spawn).code, snapshot(p.root)],
		[1, "GROUP_WORKER_SPAWN", before],
		spawn.stderr,
	);
});

// Before R-092 a name git refuses passed the checks, and the job failed at its worktree after its record existed.
test("BAD_BRANCH: a spawn on a --branch that is no branch name exits 2 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--branch", "a..b"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_BRANCH", before], run.stderr);
});

test("BAD_TASK_FILE: a spawn whose --task-file names a folder exits 2 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run, before, after } = refusedSpawn(p, ["--task-file", p.parent], []);
	assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_TASK_FILE", before], run.stderr);
});

// T-24: the words beside --task-file named only the job's label, which Limen builds now, so they are refused (R-067).
test("TASK_TWICE: a spawn with task words beside --task-file exits 2, says the file is the task, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const file = join(p.parent, "task.md");
	await writeFile(file, "say done\n");
	const { run, before, after } = refusedSpawn(p, ["--task-file", file], ["a", "title"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("--task-file"), after],
		[2, "TASK_TWICE", true, before],
		run.stderr,
	);
});

test("TASK_FILE_UNREADABLE: a spawn whose --task-file cannot be read exits 4 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const file = join(p.parent, "task.md");
	await writeFile(file, "say hidden\n", { mode: 0o000 });
	const { run, before, after } = refusedSpawn(p, ["--task-file", file], []);
	assert.deepEqual([run.status, readOutcome(run).code, after], [4, "TASK_FILE_UNREADABLE", before], run.stderr);
});

// A-033, R-132 Decision 5: spawn subscribed its shell's Pi session and recorded its Herdr tab and pane to route the
// job's wake, and refused a value not safe to route by; a job's wake is the project's coordinator's, so it routes
// nothing, writes no subscriber file, and the spawner line leaves out what is not safe to name.
test("a spawn from a shell whose Pi session and Herdr pane are not safe to route by starts its job with no origin and no subscriber", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const env = { PI_SESSION_ID: "no good/../id", HERDR_ENV: "1", HERDR_PANE_ID: "pane; rm -rf", HERDR_TAB_ID: "w1:t1" };
	const run = limen(p, ["spawn", "say routed nowhere"], { env });
	assert.equal(run.status, 0, run.stderr);
	const id = startedJob(run);
	assert.deepEqual(
		[jobRecord(p, id)?.origin, existsSync(join(jobDir(p, id), "notify", "subscribers")), waitJob(p, id)],
		[{ tab: null, pane: null, session: null }, false, "done"],
	);
});

// A-029: no job runs outside its own systemd user scope, so a scope that does not start ends the spawn and its job.
test("SCOPE_FAILED: a spawn whose systemd user scope cannot start exits 4, and its job ends failed with no engine run", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const run = limen(p, ["spawn", "say never"], {
		env: { PATH: await pathWithFailingScope(p) },
	});
	const [id = ""] = readdirSync(join(p.root, ".limen", "jobs"));
	assert.deepEqual(
		[run.status, readOutcome(run).class, readOutcome(run).code, jobState(p, id)],
		[4, "environment", "SCOPE_FAILED", "failed"],
		run.stderr,
	);
	const ended = /\] failed: failed to launch wrapper: the job's systemd user scope did not start: .+: it ended with /;
	assert.deepEqual([jobFile(p, id, "fake-argv.json"), ended.test(jobFile(p, id, "log"))], ["", true]);
});

/** A job of the plant on the test route that ran the script `task` and ended `state`, its wrapper gone. */
function finishedJob(p: Plant, task: string, state: string): string {
	const id = spawnJob(p, task);
	assert.equal(waitJob(p, id), state);
	return id;
}

// A-001: before R-030 the next spawn's setup pruned this worktree, and the untracked file went with it.
test("UNLANDED_WORK: a worker spawn beside a failed job whose worktree holds an untracked file exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const failed = finishedJob(p, "fail 3", "failed");
	await writeFile(join(jobRecord(p, failed)?.worktree ?? "", "wip.txt"), "half-done edit\n");
	const { run, before, after } = refusedSpawn(p, []);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "UNLANDED_WORK", next: "limen status" }, before],
		run.stderr,
	);
	assert.deepEqual(outputText(run).split("\n").slice(0, 3), [
		"a finished job holds unlanded work; a worker spawn refuses until each is continued or abandoned:",
		`  ${failed} (failed): 1 changed file, 0 unlanded commits`,
		`    limen continue ${failed} "instruction", or limen abandon ${failed}`,
	]);
});

test("UNLANDED_WORK: a worker spawn beside a done job whose branch holds an unlanded commit exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const done = finishedJob(p, "commit", "done");
	const { run, before, after } = refusedSpawn(p, ["--branch", "feature"]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "UNLANDED_WORK", before], run.stderr);
	assert.ok(outputText(run).includes(`  ${done} (done): 0 changed files, 1 unlanded commit\n`), run.stderr);
});

// Review round 1, F3: the repair loop of the coordinator's manual (A-015, A-035) spawns on the candidate's own branch,
// which takes over the candidate's worktree and work; before the fix the candidate's commit refused it.
test("a repair spawn on a reviewed candidate's own branch starts and takes over the candidate's worktree", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const candidate = finishedJob(p, "commit", "done");
	const [branch, worktree] = [jobRecord(p, candidate)?.branch ?? "", jobRecord(p, candidate)?.worktree ?? ""];
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	const repair = spawnJob(p, "say repaired", ["--branch", branch]);
	assert.deepEqual([waitJob(p, repair), jobRecord(p, repair)?.worktree], ["done", worktree]);
});

test("UNLANDED_WORK: a repair spawn on a candidate's own branch beside another job with unlanded work exits 1, names only that job and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// The other job commits only once the candidate has spawned: a finished job with unlanded work refuses a worker spawn.
	const other = spawnJob(p, "block\ncommit");
	const candidate = finishedJob(p, "commit", "done");
	await release(jobDir(p, other), t.signal);
	assert.equal(waitJob(p, other), "done");
	const { run, before, after } = refusedSpawn(p, ["--branch", jobRecord(p, candidate)?.branch ?? ""]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "UNLANDED_WORK", before], run.stderr);
	const text = outputText(run);
	assert.deepEqual([text.includes(`  ${other} (done): `), text.includes(candidate)], [true, false], text);
});

// Review round 2, G5: a spawn on the branch takes over a job's work only through its worktree; before the fix it took
// it over by the branch alone, and the job's own worktree, detached from the branch, would have stayed with the job.
test("UNLANDED_WORK: a spawn on the own branch of a job whose dirty worktree has the branch no longer checked out exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const failed = finishedJob(p, "fail 3", "failed");
	const [branch, worktree] = [jobRecord(p, failed)?.branch ?? "", jobRecord(p, failed)?.worktree ?? ""];
	git(worktree, "checkout", "-q", "--detach");
	await writeFile(join(worktree, "wip.txt"), "half-done edit\n");
	const { run, before, after } = refusedSpawn(p, ["--branch", branch]);
	assert.deepEqual([run.status, readOutcome(run).code, after], [1, "UNLANDED_WORK", before], run.stderr);
	assert.ok(outputText(run).includes(`  ${failed} (failed): 1 changed file, 0 unlanded commits\n`), run.stderr);
});

// A reviewer works on a candidate, so the candidate's own unlanded commits are what it reads.
test("a reviewer spawn beside a done job whose branch holds an unlanded commit starts", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const done = finishedJob(p, "commit", "done");
	const branch = jobRecord(p, done)?.branch ?? "";
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
});

/** A question to the owner of kind `kind` with the number `id`, as `limen ask` writes one (R-068). */
const askedQuestion = (id: string, kind: "decision" | "request") =>
	({ id, kind, asked: "2026-12-04T09:00:00.000Z", question: "Export dates in UTC or in local time?" }) as const;

/**
 * A job that asked the owner and ended needs-decision, on the ticket `ticket`, whose branch holds an unlanded commit:
 * a done job's record as a worker's end after `limen ask` writes it (src/job/finalize.ts).
 */
async function askedJob(p: Plant, ticket: string): Promise<string> {
	const id = finishedJob(p, "commit", "done");
	await editRecord(jobDir(p, id), () => ({
		state: "needs-decision",
		ticket,
		question: askedQuestion("Q-001", "decision"),
	}));
	return id;
}

// T-05 (5), R-030: before R-068 a job that waits for the owner's answer held every worker spawn with its commits.
test("T-05: a worker spawn for another ticket starts beside a needs-decision job whose branch holds an unlanded commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await askedJob(p, "spec/features/active/F002-other/ticket.md");
	const id = spawnJob(p, `say done\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, id), "done");
});

// T-05 (5): the answer continues the waiting job on its ticket, so a new worker of that ticket still refuses.
test("UNLANDED_WORK: a worker spawn for the ticket of a needs-decision job whose branch holds an unlanded commit exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const asked = await askedJob(p, TICKET);
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", `say done\nTicket: ${TICKET}`]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			snapshot(p.root),
			outputText(run).includes(`  ${asked} (needs-decision): 0 changed files, 1 unlanded commit\n`),
		],
		[1, "UNLANDED_WORK", before, true],
		run.stderr,
	);
});

// T-05 (5): at most 2 open questions of kind decision, the default of maxOpenDecisions, so a third waits.
test("MAX_OPEN_DECISIONS: a worker spawn while maxOpenDecisions questions of kind decision are open exits 1, names each, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	for (const [index, id] of ["2026-12-04-asked-1a2b3c4d", "2026-12-04-asked-5e6f7a8b"].entries()) {
		await writeRecord(jobDir(p, id), {
			state: "needs-decision",
			role: "worker",
			question: askedQuestion(`Q-00${index + 1}`, "decision"),
		});
	}
	const file = `${copyLayout(p.root, p.env.LIMEN_COPY_ROOT).link}/.agents/limen/limits.json`;
	const { run, before, after } = refusedSpawn(p, []);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "MAX_OPEN_DECISIONS", next: "limen status" },
			`2 questions of kind decision are open (Q-001, Q-002), and maxOpenDecisions is 2 in ${file}; a worker spawn refuses until one is answered with limen answer, or the owner raises maxOpenDecisions through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

// T-05 (5): "Requests (`--kind request`, T-15) do not count toward the limit."
test("T-05: open requests do not count toward maxOpenDecisions, so a worker spawn beside two of them starts", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await mkdir(join(p.root, ".limen", "questions"), { recursive: true });
	for (const id of ["Q-001", "Q-002"]) {
		const file = join(p.root, ".limen", "questions", `${id}.json`);
		const request = { ...askedQuestion(id, "request"), need: "a token", without: "no poll" };
		await writeFile(file, `${JSON.stringify(request)}\n`);
	}
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
});

/** The first 12 hex digits of `ref`'s commit in the plant's project. */
const shortCommit = (p: Plant, ref: string) => git(p.root, "rev-parse", ref).slice(0, 12);

// A-081, T-31 (3): the tool list is a noise guard, since bash can still write; the effect check at the end is the
// guarantee, and it holds a read-only role only. A review job's worktree is detached at its candidate, so its commit
// moves only its HEAD (R-045 Decision 11).
test("A-081: a review job whose script commits ends failed, kind read-only-violation, naming HEAD's move, while a worker job whose script commits ends done", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const candidate = finishedJob(p, "commit", "done");
	const branch = jobRecord(p, candidate)?.branch ?? "";
	const before = shortCommit(p, branch);
	const review = spawnJob(p, "commit", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "failed");
	const worktree = jobRecord(p, review)?.worktree ?? "";
	assert.deepEqual(jobRecord(p, review)?.failure, {
		kind: "read-only-violation",
		detail: `HEAD moved ${before}..${git(worktree, "rev-parse", "HEAD").slice(0, 12)}`,
		resetAt: null,
	});
});

// A-081, T-31 (3), z. 14: a hook sees the call, not what it does, so a write through bash passes every tool list.
test("A-081: a review job whose script leaves an untracked file through bash ends failed, kind read-only-violation, naming the file", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const branch = jobRecord(p, finishedJob(p, "commit", "done"))?.branch ?? "";
	const review = spawnJob(p, "untracked notes.txt", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "failed");
	assert.deepEqual(jobRecord(p, review)?.failure, {
		kind: "read-only-violation",
		detail: "1 path changed: notes.txt",
		resetAt: null,
	});
});

// A-081, E-5: Pi's `--tools` list reaches Claude Code exactly, so a reviewer's model gets no edit or write tool.
test("a review job's model view lists only Pi's read and bash tools and Limen's finish", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const branch = jobRecord(p, finishedJob(p, "commit", "done"))?.branch ?? "";
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	assert.deepEqual(engineViews(jobDir(p, review))[0]?.tools, [
		"mcp__custom-tools__read",
		"mcp__custom-tools__bash",
		"mcp__custom-tools__finish",
	]);
});

// T-34 (1): the coordinator's guard against a long sleep is no job's: a job's sleep is a stall the wrapper watches
// (seat steps 3.8 and 4.12 run `sleep 300` in trial jobs), and a job's hook set holds no wake hook (R-044).
test("T-34: a spawned job's bash sleep 240 is not refused: its model gets the tool's own result", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "tool sleep 240\nsay done");
	assert.equal(waitJob(p, id), "done");
	assert.deepEqual(engineViews(jobDir(p, id))[1]?.messages.at(-1), {
		role: "tool",
		text: ["(no output)"],
		tools: ["mcp__custom-tools__bash"],
	});
});

/** The reference of the worker's context message for a project as `limen init` leaves it, as the plant's is (A-051). */
const WORKER_CONTEXT = fileURLToPath(new URL("../runtime/context-message/worker.md", import.meta.url));

/** A line of the vision the model-view test commits, found in no Limen text. */
const VISION_MARKER = "vision-marker-of-the-reminder-test";

// A-041, H-12, T-31 (1): a job's context message holds one line that points at the vision (D-134 (3)), not its text,
// so the vision's text in the model's view comes only from the reminder the hook appends to the edit's result.
test("a worker's edit of a planned ticket brings the vision's text inside that edit's tool result, in no user message", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await writeFile(join(p.root, "spec", "vision.md"), `# Vision\n\n${VISION_MARKER}\n`);
	git(p.root, "commit", "-qam", "vision with a marker");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, "edit spec/features/planned/F001-x/ticket.md\nsay done");
	assert.equal(waitJob(p, id), "done");
	const after = engineViews(jobDir(p, id))[1];
	const holding = (role: string) =>
		(after?.messages ?? []).filter((record) => record.role === role && record.text.join("\n").includes(VISION_MARKER))
			.length;
	assert.deepEqual({ tool: holding("tool"), user: holding("user") }, { tool: 1, user: 0 });
});

// A-079: the job's session opens with the message its creation saved, not one built again later.
test("a spawn creates the job with its context.md, the reference context message of its role for a project as limen init leaves it", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
	assert.equal(readFileSync(join(jobDir(p, id), "context.md"), "utf8"), readFileSync(WORKER_CONTEXT, "utf8"));
});

/** The files named `context.md` below the plant's `.limen/`, by their path there. */
const contextFiles = (p: Plant) =>
	readdirSync(join(p.root, ".limen"), { recursive: true }).filter((path) => basename(String(path)) === "context.md");

// T-38: spawn builds the message in its validate, so a check after it that refuses leaves no copy of it behind.
test("T-38: a spawn refused after its context message was built leaves no context.md", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { run } = refusedSpawn(p, ["--review", "--branch", "missing-candidate"]);
	assert.deepEqual([readOutcome(run).code, contextFiles(p)], ["BRANCH_MISSING", []]);
});

// A-086, E-14: the bridge drops Pi's system prompt, so Limen's text reaches the model as the first user message. E-23:
// Pi's `system` entry stands between that message and the task, so the bridge imports the message as history, and
// Claude Code answers it with its own record before the prompt (D-148).
test("A-086: a spawned worker's first model call holds its context message whole and first as its own record, then Claude Code's reply, then its task and the cue as one prompt", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say viewed");
	assert.equal(waitJob(p, id), "done");
	const dir = jobDir(p, id);
	const [context, task, cue] = ["context.md", "fake-task.txt", "fake-context.txt"].map((name) =>
		readFileSync(join(dir, name), "utf8"),
	);
	const [first] = engineViews(dir);
	assert.deepEqual(
		{ messages: first?.messages, path: first?.path },
		{
			messages: [
				{ role: "user", text: [context] },
				{ role: "assistant", text: ["No response requested."] },
				{ role: "user", text: [`${task}\n\n${cue}`] },
			],
			path: "rebuild",
		},
	);
});

/** How many times the text of `view`'s records holds `text`. */
function held(view: BridgeView | undefined, text: string): number {
	return (
		(view?.messages ?? [])
			.flatMap((record) => record.text)
			.join("\n")
			.split(text).length - 1
	);
}

/**
 * A test extension of `p` whose command `again` sends its argument as a user message, which starts a run of its own
 * while the job's task waits, as Pi runs a message a hook sends while the session is idle. A steer took that part until
 * R-149, which delivers it only at a tool result or at the end of a turn of a run, never while the session is idle.
 */
async function againExtension(p: Plant): Promise<string> {
	const path = join(p.parent, "again.ts");
	const source = `export default (pi) => pi.registerCommand("again", { description: "send again", handler: async (args) => pi.sendUserMessage(args) });\n`;
	// The mode is given, so no umask makes the selected extension group-writable, which spawn refuses (R-128).
	await writeFile(path, source, { mode: 0o644 });
	return path;
}

/**
 * A worker of `p` on `script`, which starts with `block`, after a message sent while its task waits, so its session
 * has two runs: the message's, while the job's task waits, then the task's, once the test releases it; its waits end
 * with the test whose `signal` it is given.
 */
async function twoRuns(p: Plant, script: string, signal: AbortSignal): Promise<string> {
	const id = spawnJob(p, `/again steered\n${script}`, ["--extension", await againExtension(p)]);
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")) && engineViews(dir).length === 1, signal);
	await release(dir, signal);
	assert.equal(waitJob(p, id), "done");
	return dir;
}

// A-051, z. 3: the message is the session's frozen prefix, so a later run's call holds the same bytes, and only once.
test("A-051: each model call of a job's two runs holds its context message once, the bytes of its context.md", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = await twoRuns(p, "block\nsay done", t.signal);
	const context = readFileSync(join(dir, "context.md"), "utf8");
	assert.deepEqual(
		engineViews(dir).map((view) => held(view, context)),
		[1, 1],
	);
});

// z. 4, E-13: a compaction summarises the message the session started with, so the hook sends it again.
test("after compact manual the job's next model call holds its context message again, once, after the summary", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = await twoRuns(p, "block\ncompact manual\nsay done", t.signal);
	const context = readFileSync(join(dir, "context.md"), "utf8");
	const after = engineViews(dir)[1];
	assert.deepEqual(
		{ summary: after?.messages[0]?.text[0]?.startsWith(SUMMARY_PREFIX), held: held(after, context) },
		{ summary: true, held: 1 },
	);
});

/**
 * Writes a damaged registration of the project's coordinator, one whose `startedAt` is no ISO time, which every read of
 * the registration refuses with BAD_DATA naming the file and the field.
 */
async function damagedRegistration(p: Plant): Promise<void> {
	await writeFile(
		registrationFile(p.root),
		`${JSON.stringify({ root: p.root, pid: process.pid, startedAt: "yesterday" })}\n`,
	);
}

// R-131 review round 1, finding 4 (T-38): the spawner line asks the registration; asked in the apply, a damaged one
// failed the spawn only after it waited for the jobs lock, and wrote there. Held here, that lock tells the two apart.
test("BAD_DATA: a spawn whose project holds a damaged coordinator registration exits 4 in its checks, before the jobs lock, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await damagedRegistration(p);
	const env = { LIMEN_LOCK_WAIT_MS: "100" };
	const { before, run, after } = await withLock({ file: join(p.root, ".limen", "jobs") }, async () => {
		const before = snapshot(p.root);
		const run = limen(p, ["spawn", "work"], { env });
		return { before, run, after: snapshot(p.root) };
	});
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(registrationFile(p.root)), after],
		[4, "BAD_DATA", true, before],
		run.stderr,
	);
});

/**
 * Writes a ticket at `path` in `p`'s checkout whose `## Acceptance` holds `acceptance`, or that has no such section
 * when it is undefined, and commits it on main, so the spawn's check of its tickets at the base finds it. Its criteria
 * reach a spawn only once a test publishes it (`republish`), as the owner channel publishes main.
 */
async function commitTicket(p: Plant, path: string, acceptance: readonly string[] | undefined): Promise<void> {
	await mkdir(join(p.root, dirname(path)), { recursive: true });
	const section = acceptance === undefined ? "" : `\n## Acceptance\n\n${acceptance.join("\n")}\n`;
	const head = "---\nopened: 2026-12-04\n---\n\n# F002 · A ticket of the test\n\n## Outcome\n\nIt works.\n";
	await writeFile(join(p.root, path), `${head}${section}`);
	git(p.root, "add", path);
	git(p.root, "commit", "-qm", `the ticket ${path}`);
}

const TYPED = "spec/features/active/F002-typed/ticket.md";

// A-031 (2), R-063 Decision 13: the record holds what the job is checked against, so the job's branch cannot change it.
test("a spawn whose task names a ticket records the ticket, its criteria and the commit of the published copy they come from", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Check [timeout: 5m]: `npm test`", "- AC-2 Judgment [paths: src/]: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`);
	assert.equal(waitJob(p, id), "done");
	const record = jobRecord(p, id);
	assert.deepEqual(
		[record?.ticket, record?.criteria, record?.criteriaCommit],
		[
			TYPED,
			[
				{ id: "AC-1", kind: "check", text: "npm test", timeoutMinutes: 5 },
				{ id: "AC-2", kind: "judgment", text: "It holds.", paths: ["src/"] },
			],
			await copiedSha(p),
		],
	);
});

// AC-6, A-031 (2): the criteria come from the published copy of main, never from the checkout or the job's worktree;
// a commit of the ticket that the copy lacks refuses (R-065 Change 8), so the checkout's edit here is not committed.
test("the criteria a spawn records are the published copy's, not those of the ticket the checkout holds since", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Published."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const text = await readFile(join(p.root, TYPED), "utf8");
	await writeFile(join(p.root, TYPED), text.replace("Published.", "Changed after the publication."));
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`);
	assert.equal(waitJob(p, id), "done");
	assert.deepEqual(jobRecord(p, id)?.criteria, [{ id: "AC-1", kind: "judgment", text: "Published." }]);
});

// T-22 (2), R-065 Change 8 (Decisions 7 (a) and 8): the ticket's last commit on main must be in the published copy, so
// a ticket committed again after the publication refuses until the owner channel publishes it.
test("TICKET_NOT_PUBLISHED: a spawn of a ticket whose folder changed on main after the published copy's commit exits 1, names both commits, names the same spawn in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Published."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Changed after the publication."]);
	const [copied, changed] = [(await copiedSha(p)) ?? "", git(p.root, "rev-parse", "HEAD")];
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			[copied, changed].every((commit) => outputText(run).includes(commit.slice(0, 12))),
			after,
			jobs,
		],
		[
			1,
			{ class: "refused", code: "TICKET_NOT_PUBLISHED", next: `limen spawn 'Implement F002. Ticket: ${TYPED}'` },
			true,
			before,
			[],
		],
		run.stderr,
	);
});

// R-065 Decision 8: the commit that must be published is the ticket's last on main, not on the spawn's base, since a
// job's branch commits in its ticket folder (a review file before a repair) and those reach main only at land.
test("a repair spawn on a job's branch whose ticket folder holds a committed review file starts its job", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	git(p.root, "checkout", "-qb", "limen/candidate-f002");
	await writeFile(join(p.root, dirname(TYPED), "review-1.md"), "FAIL\n");
	git(p.root, "add", "-A", "spec");
	git(p.root, "commit", "-qm", "F002: review 1");
	git(p.root, "checkout", "-q", "main");
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`, ["--branch", "limen/candidate-f002"]);
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.criteriaCommit], ["done", await copiedSha(p)]);
});

/** Commits a review file of the ticket at `path` on main, as Limen's filing of a review does (R-070). */
async function filedReview(p: Plant, path: string): Promise<void> {
	await writeFile(join(p.root, dirname(path), "review-1.md"), "# Review 1 of F002\n");
	git(p.root, "add", "-A", "spec");
	git(p.root, "commit", "-qm", "Review F002: FAIL by a reviewer\n\nLimen-Command: file-review F002");
}

// R-070 Change 8, Decision 8: a filing on main changes only a review file, from which no criterion comes, so the repair
// after a FAIL does not wait for the owner channel to publish it.
test("a worker spawn of a ticket right after a filing commit on main that the published copy lacks starts its job", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await filedReview(p, TYPED);
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`);
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.criteriaCommit], ["done", await copiedSha(p)]);
});

// R-070 Change 8: the filing is left out, not the ticket's commits before it, so a ticket changed after the
// publication still waits for it.
test("TICKET_NOT_PUBLISHED: a spawn of a ticket changed after the publication exits 1 also when a filing commit followed the change, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Published."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Changed after the publication."]);
	const changed = git(p.root, "rev-parse", "HEAD");
	await filedReview(p, TYPED);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(changed.slice(0, 12)), after, jobs],
		[1, "TICKET_NOT_PUBLISHED", true, before, []],
		run.stderr,
	);
});

// R-065 Decision 8: a branch made before the ticket's newest commit on main still needs that commit published, since
// the copy's text is what the job's criteria come from.
test("TICKET_NOT_PUBLISHED: a spawn on a branch older than the ticket's newest commit on main exits 1 while the copy lacks that commit, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Published."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	git(p.root, "branch", "limen/older-f002");
	await commitTicket(p, TYPED, ["- AC-1 Judgment: Changed after the publication."]);
	const changed = git(p.root, "rev-parse", "HEAD");
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "--branch", "limen/older-f002", `Implement F002. Ticket: ${TYPED}`]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(changed.slice(0, 12)), snapshot(p.root), jobFolders(p)],
		[
			1,
			{
				class: "refused",
				code: "TICKET_NOT_PUBLISHED",
				next: `limen spawn 'Implement F002. Ticket: ${TYPED}' --branch limen/older-f002`,
			},
			true,
			before,
			[],
		],
		run.stderr,
	);
});

// R-065 Change 8 (Decision 7 (b)): a spawn runs the one check of a ticket on the published text its criteria come from.
test("TICKET_CHECK_FAILED: a spawn of a ticket whose published front matter fails the ticket check exits 1, names the line, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	const text = await readFile(join(p.root, TYPED), "utf8");
	await writeFile(join(p.root, TYPED), text.replace("---\n", "---\nowner: someone\n"));
	git(p.root, "commit", "-qam", "the ticket with a key no ticket holds");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`error ${TYPED}:2: unknown ticket field "owner"`),
			after,
			jobs,
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: null }, true, before, []],
		run.stderr,
	);
});

// R-155 Decision 5 (1): T-22's rules of a ticket's body check only the text a command commits or moves (Decision 1), so
// an active ticket committed before them that breaks one still starts its jobs.
test("a spawn of a published active ticket whose body breaks one of T-22's rules, a status line, starts its job", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	const text = await readFile(join(p.root, TYPED), "utf8");
	await writeFile(join(p.root, TYPED), text.replace("## Outcome", "Status: active\n\n## Outcome"));
	git(p.root, "commit", "-qam", "the ticket with a status line, committed with no ticket check");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`);
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.ticket], ["done", TYPED]);
});

// R-063 Decision 5: A-031 (1) speaks of a spawn for a ticket, so a task with no ticket pointer spawns as before.
test("a spawn whose task names no ticket starts its job and records no ticket and no criteria", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done");
	assert.equal(waitJob(p, id), "done");
	const record = jobRecord(p, id) ?? {};
	assert.deepEqual(
		["ticket", "criteria", "criteriaCommit", "round"].filter((field) => field in record),
		[],
	);
});

// T-24: Limen builds a job's label from its record, so no flag names one, and the refusal names the form (R-067).
test("REMOVED: spawn --label exits 2, names the removal and the label Limen builds, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", "--label", "my label", "say done"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).startsWith("limen spawn --label was removed with "),
			outputText(run).includes("<title> · <role> r<round> · FNNN"),
			snapshot(p.root),
		],
		[2, "REMOVED", true, true, before],
		run.stderr,
	);
});

/** A fake Herdr that opens each tab it is asked for in a new role space and writes each call's words to calls.jsonl. */
const TAB_HERDR = `#!/usr/bin/env node
const fs = require("node:fs"), path = require("node:path");
const args = process.argv.slice(2);
fs.appendFileSync(path.join(__dirname, "calls.jsonl"), JSON.stringify(args) + "\\n");
const ok = (result) => { console.log(JSON.stringify({ result })); process.exit(0); };
const verb = args.slice(0, 2).join(" ");
if (verb === "workspace list") ok({ workspaces: [] });
if (verb === "workspace create") ok({ workspace: { workspace_id: "w1" } });
if (verb === "tab create") ok({ tab: { tab_id: "t1" }, root_pane: { pane_id: "p1" } });
ok({});
`;

// T-24, R-069 Decision (2): the label is data, the ticket's title, the role and the round, and Herdr's tab and the id's
// slug take it, so no coordinator writes it (R-067).
test("a worker of a ticket records the label built from the ticket's title, its role and round, which names its watch tab and its id", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const herdr = join(p.parent, "herdr");
	await mkdir(herdr);
	await writeFile(join(herdr, "herdr"), TAB_HERDR, { mode: 0o755 });
	const env = { HERDR_ENV: "1", LIMEN_HERDR: join(herdr, "herdr") };
	const id = spawnJob(p, `say done\nTicket: ${TYPED}`, [], { env });
	assert.equal(waitJob(p, id), "done");
	const calls = readFileSync(join(herdr, "calls.jsonl"), "utf8")
		.trim()
		.split("\n")
		.map((line): string[] => JSON.parse(line));
	const created = calls.find(([noun, verb]) => noun === "tab" && verb === "create") ?? [];
	const label = "A ticket of the test · worker r1 · F002";
	assert.deepEqual(
		[jobRecord(p, id)?.label, created[created.indexOf("--label") + 1], id.slice(11, -9)],
		[label, `${label} · running`, "f002-a-ticket-of-the-test-worker"],
	);
});

// T-24: a job of no ticket has no title, so its label is its task's first line and its role word (R-067).
test("a spawn whose task names no ticket records its task's first line and its role word as its label", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "say done\nsay more");
	assert.deepEqual([waitJob(p, id), jobRecord(p, id)?.label], ["done", "say done · worker"]);
});

// D-230 (2): the copy keeps a link that a job's branch landed in a ticket folder, and the ticket it leads to is no text
// a review saw, so its criteria are refused before the job's folder is made.
test("BAD_DATA: a spawn of a ticket whose ticket.md in the published copy is a symbolic link to a valid ticket exits 4, names the link, and leaves the snapshot identical and no job folder", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, join(dirname(TYPED), "text.md"), ["- AC-1 Judgment: It holds."]);
	await symlink("text.md", join(p.root, TYPED));
	git(p.root, "add", TYPED);
	git(p.root, "commit", "-qm", "the ticket as a link to its text");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	const refusal = `/${TYPED}: expected a path of the published copy that no symbolic link leads through`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(refusal), after, jobs],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before, []],
		run.stderr,
	);
});

/** A spawn of a job of the ticket `path` in `p`, with both snapshots and the job folders after it. */
function ticketSpawn(p: Plant, path: string) {
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", `Implement F002. Ticket: ${path}`]);
	return { run, before, after: snapshot(p.root), jobs: jobFolders(p) };
}

// A-031 (1), R-063 Change 3: the refusal names the ticket, the line and the rule, so the coordinator fixes that line.
test("ACCEPTANCE_INVALID: a spawn of a ticket whose published ## Acceptance has an untyped line exits 1, names the ticket, the line and its rule, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds.", "The tests pass."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`${TYPED}:14: ticket.acceptance-untyped: "The tests pass." is no criterion`),
			after,
			jobs,
		],
		[1, { class: "refused", code: "ACCEPTANCE_INVALID", next: null }, true, before, []],
		run.stderr,
	);
});

// A-031 (1): "a spawn for a ticket without a valid section refuses"; an existing ticket is typed by hand at its next
// spawn (step 6.2), which names the first line to write.
test("ACCEPTANCE_INVALID: a spawn of a ticket with no ## Acceptance exits 1, names the missing section's rule, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, undefined);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes(`${TYPED}:1: ticket.acceptance-missing: `),
			after,
			jobs,
		],
		[1, "ACCEPTANCE_INVALID", true, before, []],
		run.stderr,
	);
});

// R-063 Decision 6: the criteria come from the published copy alone, so a ticket committed but not yet published
// refuses until the owner channel's next run publishes main, and the same spawn then starts.
test("TICKET_NOT_PUBLISHED: a spawn of a ticket the published copy lacks exits 1, says the owner channel publishes main on its next run, names the same spawn in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	const { run, before, after, jobs } = ticketSpawn(p, TYPED);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("the owner channel publishes main on its next run"),
			after,
			jobs,
		],
		[
			1,
			{ class: "refused", code: "TICKET_NOT_PUBLISHED", next: `limen spawn 'Implement F002. Ticket: ${TYPED}'` },
			true,
			before,
			[],
		],
		run.stderr,
	);
});

// R-063 Decision 4: a job's record holds one ticket's criteria, so a task that names two tickets refuses, naming both.
test("SEVERAL_TICKETS: a spawn whose task names two tickets exits 1, names both, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", `Implement F001 and F002. Ticket: ${TICKET} Ticket: ${TYPED}`]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			[TICKET, TYPED].every((path) => outputText(run).includes(path)),
			snapshot(p.root),
		],
		[1, "SEVERAL_TICKETS", true, before],
		run.stderr,
	);
});

/** The text of Limen's fixed judgment on tests, which every review asks (R-064 Decision 3). */
const TESTS_TEXT = "No existing test was removed or weakened unless the ticket requires it.";
/** The line a review's task lists the asked judgments under (R-064 Decision 9). */
const ANSWER_LINE = "Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.";

/**
 * A done worker of the ticket `TYPED`, published with the Check `check`, a Judgment and the criteria `more`, whose
 * task's script is `script`, waited for with Limen's run of its criteria at its tip (R-159), which passes with the
 * default `check`, and with its runner's release of the job's lock, bounded by the test's `signal`; its id and its
 * branch, which a review then names.
 */
async function ticketWorker(
	p: Plant,
	signal: AbortSignal,
	script: string,
	check = "true",
	more: readonly string[] = [],
): Promise<{ readonly id: string; readonly branch: string }> {
	await commitTicket(p, TYPED, [`- AC-1 Check: \`${check}\``, "- AC-2 Judgment: It holds.", ...more]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, `${script}\nTicket: ${TYPED}`);
	assert.equal(waitJob(p, id), "done");
	// The runner writes the run's outcome under the job's lock and releases the lock after (src/lock.ts), so a snapshot
	// taken once `waitJob` sees the outcome can hold a lock the next one no longer does (T-38 (4), test/snapshot.ts).
	const lock = lockPath({ folder: jobDir(p, id) });
	await until(jobDir(p, id), () => !existsSync(lock), signal);
	return { id, branch: jobRecord(p, id)?.branch ?? "" };
}

// R-064 Decision 1, AC-6: a review answers what the worker was held to, from the worker's record, fixed at its spawn.
test("a review spawn records the reviewed job's ticket, criteria and their commit, then the fixed judgment AC-tests", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { branch } = await ticketWorker(p, t.signal, "commit");
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	const record = jobRecord(p, review);
	assert.deepEqual(
		[record?.ticket, record?.criteria, record?.criteriaCommit],
		[
			TYPED,
			[
				{ id: "AC-1", kind: "check", text: "true" },
				{ id: "AC-2", kind: "judgment", text: "It holds." },
				{ id: "AC-tests", kind: "judgment", text: TESTS_TEXT },
			],
			await copiedSha(p),
		],
	);
});

// R-064 Decision 3, A-031 (5): the judgment on docs/ is asked only of a diff that changes docs/, scoped to docs/ (T-06).
test("a review spawn adds the fixed judgment AC-docs, scoped to docs/, when the reviewed job's diff touches docs/", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const worker = spawnJob(p, "write docs/guide.md\ncommit");
	assert.equal(waitJob(p, worker), "done");
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", jobRecord(p, worker)?.branch ?? ""]);
	assert.equal(waitJob(p, review), "done");
	const docs = {
		id: "AC-docs",
		kind: "judgment",
		text: "The `docs/` changes describe what the ticket requires; no requirement was weakened or removed to fit the code unless the ticket requires it.",
		paths: ["docs/"],
	};
	assert.deepEqual(jobRecord(p, review)?.criteria, [{ id: "AC-tests", kind: "judgment", text: TESTS_TEXT }, docs]);
});

// R-064 Decision 1: a branch no job's record names, such as a GitHub review's, gets the fixed judgments alone.
test("a review of a branch no job's record names records AC-tests alone, and no ticket and no commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", "feature"]);
	assert.equal(waitJob(p, review), "done");
	const record = jobRecord(p, review) ?? {};
	assert.deepEqual(
		[jobRecord(p, review)?.criteria, ["ticket", "criteriaCommit"].filter((field) => field in record)],
		[[{ id: "AC-tests", kind: "judgment", text: TESTS_TEXT }], []],
	);
});

// R-064 Decision 2 and 9: the reviewer answers the judgments, which the task lists after the candidate; a Check is run.
test("a review's task lists each asked judgment and no Check, under the answer line, after its candidate line", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { branch } = await ticketWorker(p, t.signal, "commit");
	const candidate = git(p.root, "rev-parse", branch);
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	assert.equal(
		jobFile(p, review, "task.md"),
		[
			"say reviewed",
			"",
			`Candidate commit: ${candidate}.`,
			"",
			ANSWER_LINE,
			"AC-2: It holds.",
			`AC-tests: ${TESTS_TEXT}`,
		].join("\n"),
	);
});

// R-064 Decision 12 (4): a task file's bytes stay as they are, and the candidate and the criteria follow them.
test("a review spawned with --task-file gets its candidate line and the asked judgments after the file's bytes", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const file = join(p.parent, "review-task.md");
	await writeFile(file, "say reviewed\n");
	// The file is the whole task, so no task words stand beside it (R-067).
	const review = startedJob(limen(p, ["spawn", "--review", "--branch", "feature", "--task-file", file]));
	assert.equal(waitJob(p, review), "done");
	assert.equal(
		jobFile(p, review, "task.md"),
		[
			"say reviewed",
			"",
			`Candidate commit: ${git(p.root, "rev-parse", "feature")}.`,
			"",
			ANSWER_LINE,
			`AC-tests: ${TESTS_TEXT}`,
		].join("\n"),
	);
});

// R-064 Decision 12 (2): a review's criteria come from the reviewed job, so its task's own pointers are not read.
test("a review whose task names two tickets, one the published copy lacks, starts and records no ticket", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	featureBranch(p);
	const review = spawnJob(p, `say reviewed\nTicket: ${TICKET} Ticket: ${TYPED}`, ["--review", "--branch", "feature"]);
	assert.deepEqual([waitJob(p, review), jobRecord(p, review)?.ticket], ["done", undefined]);
});

// A-013, R-064 Decision 6: the verdict is read at the review's end from the result its finish wrote.
test("a review job that finishes PASS at its candidate with every asked judgment met ends done with the verdict PASS", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const sha = git(p.root, "rev-parse", "feature").slice(0, 12);
	const review = spawnJob(p, `finish PASS ${sha}\\nAC-tests: met: no test file changed`, [
		"--review",
		"--branch",
		"feature",
	]);
	assert.equal(waitJob(p, review), "done");
	assert.deepEqual(jobRecord(p, review)?.review, {
		verdict: "PASS",
		sha,
		reason: null,
		answers: [{ id: "AC-tests", answer: "met", evidence: "no test file changed" }],
		findings: [],
	});
});

/**
 * A review spawn of `branch` in `p` with the flags `how`, `--review` by default, with both snapshots: the command its
 * CRITERIA_PENDING names again.
 */
function reviewSpawn(p: Plant, branch: string, how: readonly string[] = ["--review"]) {
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", ...how, "--branch", branch, "say reviewed"]);
	return { run, before, after: snapshot(p.root) };
}

// A-031 (7), (8), R-162 Decisions 1 and 2: a review of a candidate whose Checks or gate fail would review work that
// Limen already knows is broken; the refusal names what A-031 (8) asks, and its next continues the job to fix it.
test("CRITERIA_FAILED: a review of a ticket's job whose criteria run at the candidate failed exits 1, names each failed ID with its command, end and tail, continues the job in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "echo broken; exit 3");
	const sha = git(p.root, "rev-parse", branch).slice(0, 12);
	const { run, before, after } = reviewSpawn(p, branch);
	const lines = outputText(run).split("\n");
	const at = lines.indexOf(`Criteria at ${sha}: failed (1 of 2 passed; failed AC-1)`);
	assert.deepEqual(
		[run.status, readOutcome(run), at > 0 && lines.slice(at + 1, at + 3), after],
		[
			1,
			{
				class: "refused",
				code: "CRITERIA_FAILED",
				next: `limen continue ${id} 'The criteria run at ${sha} failed: AC-1 exit 3. Make each pass, then commit.'`,
			},
			["AC-1 `echo broken; exit 3`: exit 3", "  broken"],
			before,
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-162 Decision 8 (3), A-031 (7): no review of a ticket's job starts before its run passed, so a reviewer spawned
// without --review, whose candidate is the branch's tip, refuses as a review of that branch does.
test("CRITERIA_FAILED: a reviewer spawned without --review on the branch of a ticket's job whose criteria run failed exits 1 as a review does, continues the job in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "echo broken; exit 3");
	const sha = git(p.root, "rev-parse", branch).slice(0, 12);
	const { run, before, after } = reviewSpawn(p, branch, ["--role", "reviewer"]);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[
			1,
			{
				class: "refused",
				code: "CRITERIA_FAILED",
				next: `limen continue ${id} 'The criteria run at ${sha} failed: AC-1 exit 3. Make each pass, then commit.'`,
			},
			before,
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-162 Decisions 1 and 4: the run at the candidate has not ended, so the same review starts once it passes, which the
// job's wake, held until then, tells the coordinator.
test("CRITERIA_PENDING: a review of a ticket's job whose criteria run at the candidate is pending exits 1, names the same spawn in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit");
	const tip = git(p.root, "rev-parse", branch);
	await writeCriteriaRun(jobDir(p, id), tip, (one) => ({ ...one, endedAt: null, outcome: "pending" }));
	const { run, before, after } = reviewSpawn(p, branch);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(tip.slice(0, 12)), after],
		[
			1,
			{ class: "refused", code: "CRITERIA_PENDING", next: `limen spawn 'say reviewed' --branch ${branch} --review` },
			true,
			before,
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-162 Decisions 1 and 3, A-031 (7): a run is for exactly one tip, so a commit after the job's done end leaves the
// candidate with none, and the job's continuation ends it done there, which Limen then runs (Risk 1).
test("CRITERIA_NOT_RUN: a review of a ticket's job whose branch moved past its criteria run exits 1, names both commits and a continuation, shows the job in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit");
	const ran = git(p.root, "rev-parse", branch).slice(0, 12);
	git(jobRecord(p, id)?.worktree ?? "", "commit", "-q", "--allow-empty", "-m", "a commit after done");
	const candidate = git(p.root, "rev-parse", branch).slice(0, 12);
	const { run, before, after } = reviewSpawn(p, branch);
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			[ran, candidate, `limen continue ${id}`].every((part) => text.includes(part)),
			after,
		],
		[1, { class: "refused", code: "CRITERIA_NOT_RUN", next: `limen show ${id}` }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// R-159 Decision 8, R-162 Decision 2: a run with an ID that has no result, as with no gateCommand, proves nothing of the
// candidate; the refusal gives the reason Limen recorded.
test("CRITERIA_NOT_RUN: a review of a ticket's job whose criteria run at the candidate is not run exits 1, names the run's reason, shows the job in next, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit");
	const reason = "AC-gate not run: the limits file sets no valid gateCommand";
	const tip = git(p.root, "rev-parse", branch);
	await writeCriteriaRun(jobDir(p, id), tip, (one) => ({ ...one, outcome: "not run", reason }));
	const { run, before, after } = reviewSpawn(p, branch);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(reason), after],
		[1, { class: "refused", code: "CRITERIA_NOT_RUN", next: `limen show ${id}` }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// R-071 review round 1 (2), D-243 (5): land names the review of the tip of a ticket's job whose change touches only
// spec/ once its newest review ended with no verdict; Limen's run there is not run only for the gate such a change
// skips, which land takes as passed, so the review spawn takes it too, or that next would end in CRITERIA_NOT_RUN.
test("a review of a ticket's job whose change touches only spec/, pinned to its tip, whose run is not run only for the gate it skips, starts", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Check: `true`", "- AC-2 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const id = spawnJob(p, `block\nsay done\nTicket: ${TYPED}`);
	await until(jobDir(p, id), () => existsSync(join(jobDir(p, id), "fake-blocked-1")), t.signal);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await writeFile(join(worktree, dirname(TYPED), "notes.md"), "The answers.\n");
	git(worktree, "add", "-A");
	git(worktree, "commit", "-qm", "F002: the notes");
	await release(jobDir(p, id), t.signal);
	assert.equal(waitJob(p, id), "done");
	await until(jobDir(p, id), () => !existsSync(lockPath({ folder: jobDir(p, id) })), t.signal);
	const branch = jobRecord(p, id)?.branch ?? "";
	const tip = git(p.root, "rev-parse", branch);
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch, "--head", tip]);
	assert.deepEqual(
		[jobRecord(p, id)?.criteriaRuns?.map((run) => [run.tip, run.outcome, run.reason]), waitJob(p, review)],
		[[[tip, "not run", "AC-gate not run: the change touches only spec/"]], "done"],
	);
});

// R-162 Decision 3 (R-063 Decision 5, R-159 Decision 2): a job whose task named no ticket records no criteria, and no
// run of them is due, so nothing holds its review.
test("a review of a branch whose job's record holds no ticket starts, with no criteria run of that job", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const worker = spawnJob(p, "commit");
	assert.equal(waitJob(p, worker), "done");
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", jobRecord(p, worker)?.branch ?? ""]);
	assert.deepEqual([waitJob(p, review), jobRecord(p, worker)?.criteriaRuns], ["done", undefined]);
});

// R-162 Decision 3: no Limen job made a branch no record names, as a GitHub pull request's, so no run of Limen's is
// there to wait for.
test("a review of a branch no job's record names starts, as a GitHub pull request's review does", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	featureBranch(p);
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", "feature"]);
	assert.equal(waitJob(p, review), "done");
});

// A-015 L3, z. 1: the loop of review and repair ends in code once a ticket used its rounds, so a review of its candidate
// refuses before a job exists, and its text names the escalation the coordinator writes next (R-178 Decision (9)).
test("ROUNDS_SPENT: a review of a candidate whose ticket used maxReviewRounds rounds exits 1, names the ticket, the count, the limit and limen escalate, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { branch } = await ticketWorker(p, t.signal, "commit");
	await spentRounds(p, TYPED, 3);
	const { run, before, after } = reviewSpawn(p, branch);
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			text.includes("ticket F002 has used 3 of its 3 review rounds"),
			text.includes(roundsEscalation("F002")),
			after,
		],
		[1, { class: "refused", code: "ROUNDS_SPENT", next: null }, true, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// A-015 L3: a repair is a worker of the ticket, so a worker spawn that names a ticket with no round left refuses too.
test("ROUNDS_SPENT: a worker spawn naming a ticket that used maxReviewRounds rounds exits 1, names limen escalate, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await spentRounds(p, TYPED, 3);
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", `say done\nTicket: ${TYPED}`]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(roundsEscalation("F002")), snapshot(p.root)],
		[1, { class: "refused", code: "ROUNDS_SPENT", next: null }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// R-069 Decision (2), T-24: a job's round is in its record, the ticket's count at its spawn plus one, so the label and
// the wake read data: a first worker is round 1, and a review after one counted round is round 2.
test("a first worker of a ticket records round 1, and a review of its candidate after one counted round records round 2", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit");
	await spentRounds(p, TYPED, 1);
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	assert.deepEqual([jobRecord(p, id)?.round, jobRecord(p, review)?.round], [1, 2]);
});

/** A worker spawn whose task names the ticket TYPED, with the snapshots of the project before and after it. */
function typedWorkerSpawn(p: Plant) {
	const before = snapshot(p.root);
	const run = limen(p, ["spawn", `say done\nTicket: ${TYPED}`]);
	return { run, before, after: snapshot(p.root) };
}

// R-069 review round 1 (b), finding 3: the round count reads the job archive, so a record there that does not read ends
// the review before any write, and its message names the record and the step that sets it aside.
test("BAD_DATA: a review of a ticket's candidate whose project's job archive holds a record that does not read exits 4, names the record and the step that sets it aside, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { branch } = await ticketWorker(p, t.signal, "commit");
	const dir = await damagedArchive(p);
	const { run, before, after } = reviewSpawn(p, branch);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(setAsideMessage(dir)), after],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// R-069 review round 1 (b), finding 3: a repair is a worker of the ticket, whose round count meets the archive's record.
test("BAD_DATA: a worker spawn naming a ticket whose project's job archive holds a record that does not read exits 4, names the record and the step that sets it aside, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const dir = await damagedArchive(p);
	const { run, before, after } = typedWorkerSpawn(p);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(setAsideMessage(dir)), after],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// R-069 review round 1 (b): a worker spawn of a ticket reads the live records first in its round count, so a live record
// that does not read gives the same message and step as an archived one.
test("BAD_DATA: a worker spawn naming a ticket whose project holds a live job record that does not read exits 4, names the record and the step that sets it aside, and leaves the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitTicket(p, TYPED, ["- AC-1 Judgment: It holds."]);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const dir = await damagedRecord(join(p.root, ".limen", "jobs", "2026-11-09-done-9a2b3c4d"));
	const { run, before, after } = typedWorkerSpawn(p);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(setAsideMessage(dir)), after],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

/** A Judgment of the ticket TYPED scoped to `lib/` (T-06), whose `met` a later review may carry over. */
const SCOPED = "- AC-3 Judgment [paths: lib/]: The library holds.";
/** Limen's fixed judgment on tests as a review records it, with no scope (R-064 Decision 3). */
const TESTS_CRITERION: Criterion = { id: "AC-tests", kind: "judgment", text: TESTS_TEXT };
/** Limen's fixed judgment on `docs/` as a review records it, scoped to that folder (R-064 Decision 3). */
const DOCS_CRITERION: Criterion = {
	id: "AC-docs",
	kind: "judgment",
	text: "The `docs/` changes describe what the ticket requires; no requirement was weakened or removed to fit the code unless the ticket requires it.",
	paths: ["docs/"],
};
/** The job of the ticket TYPED's previous review that `pastReview` writes by default. */
const PREVIOUS = "2026-12-06-review-0c0ffee0";

/** An earlier review's answer `answer` to the criterion `id`, with its evidence. */
function answered(id: string, answer: Answer["answer"] = "met"): Answer {
	return { id, answer, evidence: "the earlier review read it" };
}

/** A review of the ticket TYPED that ended done: its job, its start, its candidate, criteria, verdict and answers. */
type PastReview = {
	readonly id?: string;
	readonly startedAt?: string;
	readonly candidate: string;
	readonly criteria: readonly Criterion[];
	readonly verdict?: "PASS" | "FAIL" | null;
	readonly answers: readonly Answer[];
};

/**
 * Writes `review` into the job archive of `p` as a reviewer's record of the ticket TYPED that ended done, a FAIL by
 * default, whose `met` answers a later review of the ticket may carry over (R-177 Change 3, Decision 3).
 */
async function pastReview(p: Plant, review: PastReview): Promise<void> {
	const { id = PREVIOUS, startedAt = "2026-12-06T10:00:00.000Z", candidate, criteria, answers } = review;
	const verdict = review.verdict === undefined ? "FAIL" : review.verdict;
	const ended =
		verdict === null
			? { verdict, sha: null, reason: "no result", answers, findings: [] }
			: { verdict, sha: candidate.slice(0, 12), reason: null, answers, findings: [] };
	const dir = join(p.root, ".limen", "archive", "2026-12", id);
	await writeRecord(dir, {
		state: "done",
		role: "reviewer",
		ticket: TYPED,
		candidate,
		criteria,
		review: ended,
		startedAt,
	});
}

/** The criteria a review of the worker `id` of `p` records: the worker's, then AC-tests (R-064 Decision 1). */
function reviewedCriteria(p: Plant, id: string): Criterion[] {
	return [...(jobRecord(p, id)?.criteria ?? []), TESTS_CRITERION];
}

/** A review of `branch` in `p` that ends done with no verdict; its id. */
function spawnedReview(p: Plant, branch: string): string {
	const review = spawnJob(p, "say reviewed", ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	return review;
}

/** The lines of the review `review`'s task in `p` after the line that gives the answer's form (R-064 Decision 9). */
function answerLines(p: Plant, review: string): string[] {
	const lines = jobFile(p, review, "task.md").split("\n");
	return lines.slice(lines.indexOf(ANSWER_LINE) + 1);
}

/** The task's line of the carried `met` of `id` from the review `job` at the commit `sha` (R-177 Change 4). */
function carriedLine(id: string, job: string, sha: string): string {
	return `${id}: not asked: met, carried from job ${job} at ${sha}; no path of its scope changed since.`;
}

// T-06, R-177 Change 3: every Judgment ID has an answer for the tip, and a met the ticket's previous review gave stands
// while the delta since that review's candidate touches no path of the Judgment's scope, so it is not asked again.
test("T-06: a review carries a met of a scoped judgment from the ticket's previous review over a delta outside its scope, names it with the job and sha in its task after the asked ones, and records it", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "true", [SCOPED]);
	const base = jobRecord(p, id)?.base ?? "";
	await pastReview(p, { candidate: base, criteria: reviewedCriteria(p, id), answers: [answered("AC-3")] });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[jobFile(p, review, "task.md"), jobRecord(p, review)?.carried],
		[
			[
				"say reviewed",
				"",
				`Candidate commit: ${git(p.root, "rev-parse", branch)}.`,
				"",
				ANSWER_LINE,
				"AC-2: It holds.",
				`AC-tests: ${TESTS_TEXT}`,
				carriedLine("AC-3", PREVIOUS, base),
			].join("\n"),
			[{ id: "AC-3", job: PREVIOUS, sha: base }],
		],
	);
});

// T-06: a change inside the scope needs a fresh answer for the tip.
test("T-06: a review asks a scoped judgment whose path the delta since the ticket's previous review touches, though that review answered it met", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "write lib/x\ncommit", "true", [SCOPED]);
	const base = jobRecord(p, id)?.base ?? "";
	await pastReview(p, { candidate: base, criteria: reviewedCriteria(p, id), answers: [answered("AC-3")] });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[["AC-2: It holds.", "AC-3: The library holds.", `AC-tests: ${TESTS_TEXT}`], undefined],
	);
});

// T-06, R-177 Decision 2: a judgment with no scope is judged every time, and AC-tests keeps none, so neither carries.
test("T-06: a review asks each judgment with no scope, AC-tests among them, though the ticket's previous review answered it met", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit");
	const base = jobRecord(p, id)?.base ?? "";
	const answers = [answered("AC-2"), answered("AC-tests")];
	await pastReview(p, { candidate: base, criteria: reviewedCriteria(p, id), answers });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[["AC-2: It holds.", `AC-tests: ${TESTS_TEXT}`], undefined],
	);
});

// A-031 (5), R-177 Decision 2: AC-docs keeps its scope, docs/, so a delta outside it carries its met over.
test("a review carries AC-docs from the ticket's previous review when the delta since that review's candidate touches no path under docs/", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const script = "write docs/guide.md\ncommit\nwrite src/a.ts\ncommit";
	const { id, branch } = await ticketWorker(p, t.signal, script);
	const earlier = git(p.root, "rev-parse", `${branch}~1`);
	const criteria = [...reviewedCriteria(p, id), DOCS_CRITERION];
	await pastReview(p, { candidate: earlier, criteria, answers: [answered("AC-docs")] });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[
			["AC-2: It holds.", `AC-tests: ${TESTS_TEXT}`, carriedLine("AC-docs", PREVIOUS, earlier)],
			[{ id: "AC-docs", job: PREVIOUS, sha: earlier }],
		],
	);
});

// R-177 Change 3: a met answers the criterion as its line read then, so a changed line needs a fresh answer.
test("a review asks a scoped judgment whose line changed since the ticket's previous review, though that review answered it met", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "true", [SCOPED]);
	const base = jobRecord(p, id)?.base ?? "";
	const criteria = reviewedCriteria(p, id).map((one) =>
		one.id === "AC-3" ? { ...one, text: "The old library." } : one,
	);
	await pastReview(p, { candidate: base, criteria, answers: [answered("AC-3")] });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[["AC-2: It holds.", "AC-3: The library holds.", `AC-tests: ${TESTS_TEXT}`], undefined],
	);
});

/** Each candidate of a previous review that is no ancestor of the new one, as after a rebase, made in `p`. */
const NO_ANCESTORS: ReadonlyArray<readonly [string, (p: Plant) => string]> = [
	[
		"a commit of another branch",
		(p) => {
			featureBranch(p);
			return git(p.root, "rev-parse", "feature");
		},
	],
	["a commit the repository lacks", () => "0".repeat(40)],
];

// R-177 Change 3, Risk 2: a delta is read only from an ancestor, so a rebased branch carries nothing.
for (const [what, made] of NO_ANCESTORS) {
	test(`a review carries nothing from the ticket's previous review whose candidate is ${what}`, async (t) => {
		const p = await plant();
		t.after(() => p.cleanup());
		const { id, branch } = await ticketWorker(p, t.signal, "commit", "true", [SCOPED]);
		await pastReview(p, { candidate: made(p), criteria: reviewedCriteria(p, id), answers: [answered("AC-3")] });
		const review = spawnedReview(p, branch);
		assert.deepEqual(
			[answerLines(p, review), jobRecord(p, review)?.carried],
			[["AC-2: It holds.", "AC-3: The library holds.", `AC-tests: ${TESTS_TEXT}`], undefined],
		);
	});
}

// A-031 (4): unknown blocks as not met does, so only a met carries over.
test("a review asks the scoped judgments the ticket's previous review answered not met or unknown", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const more = [SCOPED, "- AC-4 Judgment [paths: lib/]: The library reads well."];
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "true", more);
	const base = jobRecord(p, id)?.base ?? "";
	const answers = [answered("AC-3", "not met"), answered("AC-4", "unknown")];
	await pastReview(p, { candidate: base, criteria: reviewedCriteria(p, id), answers });
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[
			["AC-2: It holds.", "AC-3: The library holds.", "AC-4: The library reads well.", `AC-tests: ${TESTS_TEXT}`],
			undefined,
		],
	);
});

// R-177 Change 3, Decision 3: the previous review is the ticket's newest with a verdict, a FAIL's included, so an
// older met does not outlive a later not met, and a newer review with no verdict is passed over.
test("a review reads the ticket's newest review with a verdict: an older met does not carry over its not met, and a newer review with no verdict is passed over", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const { id, branch } = await ticketWorker(p, t.signal, "commit", "true", [SCOPED]);
	const [candidate, criteria] = [jobRecord(p, id)?.base ?? "", reviewedCriteria(p, id)];
	const met = [answered("AC-3")];
	const reviews: PastReview[] = [
		{ id: "2026-12-04-review-1a1a1a1a", startedAt: "2026-12-04T10:00:00.000Z", candidate, criteria, answers: met },
		{ startedAt: "2026-12-05T10:00:00.000Z", candidate, criteria, answers: [answered("AC-3", "not met")] },
		{
			id: "2026-12-06-review-2b2b2b2b",
			startedAt: "2026-12-06T10:00:00.000Z",
			candidate,
			criteria,
			verdict: null,
			answers: met,
		},
	];
	for (const review of reviews) {
		await pastReview(p, review);
	}
	const review = spawnedReview(p, branch);
	assert.deepEqual(
		[answerLines(p, review), jobRecord(p, review)?.carried],
		[["AC-2: It holds.", "AC-3: The library holds.", `AC-tests: ${TESTS_TEXT}`], undefined],
	);
});
