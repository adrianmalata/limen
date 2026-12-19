// `limen seat sweep` (src/runtime/sweeping.ts): its steps over every project, its report, refusals and timers.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { appendFile, mkdir, open, rm, writeFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { basename, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { type Identity, type JobRecord, readRecordSync, type Scope } from "../../src/job/record.ts";
import { ownIdentity, withLock } from "../../src/lock.ts";
import { LimenError } from "../../src/outcome.ts";
import { platform } from "../../src/platform/platform.ts";
import { renderUnit, SWEEP_PATH, sweepUnits, usageUnits } from "../../src/platform/systemd-units.ts";
import { copyLayout, treeName } from "../../src/project/published-copy.ts";
import { registrationFile } from "../../src/runtime/coordinator-registration.ts";
import { coordinatorId, coordinatorScope } from "../../src/runtime/coordinator-session.ts";
import { type ForeignWork, foreignWorkFile, readForeignWork } from "../../src/runtime/foreign-work.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { processIdentity } from "../../src/runtime/reap.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	BORN,
	clockless,
	editRecord,
	engineEvents,
	failingSystemctl,
	fakeCgroup,
	fakeManager,
	fresh,
	git,
	herdrFake,
	jobDir,
	jobFile,
	jobRecord,
	jobState,
	LOST_FILER,
	landable,
	limen,
	pastArmedLimit,
	type Run,
	type RunOptions,
	recordTab,
	registerThisProcess,
	release,
	republish,
	reviewToFile,
	SESSION,
	STARTED_AT,
	scopeCalls,
	scopeProcess,
	spawnJob,
	type TestProject,
	TICKET,
	testProject,
	treeProcess,
	until,
	waitJob,
	within,
	writeRecord,
	writeRoutes,
} from "../test-project.ts";

/** The package root of the CLI the tests run, whose `bin/limen` the sweep's service runs. */
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
/** A wrapper that is gone: a pid no process holds, under this boot, as a wrapper killed alone leaves it. */
const DEAD: Identity = { pid: 2_147_483_646, born: "1", bootId: platform.bootId() ?? null };
/** The seat's folder of a test project, beside its root (LIMEN_HOME), which the snapshot of a refusal digests too. */
const SEAT = ["../.limen"] as const;
const HOUR = 60 * 60_000;
/** The bound of the daily close of leftover tabs, 60 s on the sweep's clock (src/integrations/herdr.ts). */
const LEFTOVER_CLOSE_MS = 60_000;

/** `limen seat sweep` in the project, its dead-job confirmation shortened to 1 ms, with `options`. */
function sweep(p: TestProject, args: readonly string[] = [], options: RunOptions = {}) {
	return limen(p, ["seat", "sweep", ...args], { ...options, env: { LIMEN_REAP_CONFIRM_MS: "1", ...options.env } });
}

/** A running job of `jobs` whose wrapper is dead, with `fields`. */
async function deadJob(jobs: string, id: string, fields: Partial<JobRecord> = {}): Promise<string> {
	const dir = join(jobs, id);
	await writeRecord(dir, {
		state: "running",
		label: id,
		identity: DEAD,
		startedAt: new Date().toISOString(),
		...fields,
	});
	return dir;
}

/**
 * A second project of the test project's seat, beside the test project's own: its folder with `.limen/jobs/`,
 * registered.
 */
async function secondProject(p: TestProject, name = "second"): Promise<string> {
	const root = join(p.parent, name);
	await mkdir(join(root, ".limen", "jobs"), { recursive: true });
	await appendFile(join(p.parent, ".limen", "projects"), `${root}\n`);
	return root;
}

/** The scope of job `id` as its wrapper records it, with its folder below the project's cgroup folder. */
function scopeOf(p: TestProject, id: string): Scope {
	const unit = jobScope(id);
	mkdirSync(join(p.env.LIMEN_CGROUP_ROOT ?? "", fakeCgroup(unit)), { recursive: true });
	return { unit, cgroup: fakeCgroup(unit), memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null };
}

/** The messages of the Limen lines of the job's log that start with `start`, without their time. */
function logged(job: string, start: string): string[] {
	const path = join(job, "log");
	const lines = existsSync(path) ? readFileSync(path, "utf8").split("\n") : [];
	return lines.flatMap((line) => /^\[limen \S+\] (.*)$/.exec(line)?.slice(1) ?? []).filter((m) => m.startsWith(start));
}

// A-024, A-005: the seat's one reaper, over every registered project.
test("limen seat sweep: reaps a dead running job of each of two registered projects and says how many it swept", async (t) => {
	const p = await fresh(t);
	const other = await secondProject(p);
	const own = await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-own-1a2b3c4d");
	const theirs = await deadJob(join(other, ".limen", "jobs"), "2026-11-24-theirs-5e6f7a8b");
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const kinds = [own, theirs].map((dir) => {
		const record = readRecordSync(dir);
		return [record?.state, record?.failure?.kind];
	});
	assert.deepEqual(
		[kinds, outputText(run).trim().split("\n").at(-1)],
		[
			[
				["failed", "reaped"],
				["failed", "reaped"],
			],
			"swept 2 projects",
		],
	);
});

/**
 * The test project as the owner held it (R-134): its first commit published, a hand commit after it and one more,
 * the copy's link at the first commit and the owner channel's hold record of the hand commit beside it; the held
 * commit and the published one.
 */
async function heldByOwner(p: TestProject): Promise<{ readonly held: string; readonly copy: string }> {
	const copy = git(p.root, "rev-parse", "HEAD");
	const folder = p.env.LIMEN_COPY_ROOT ?? "";
	const layout = copyLayout(p.root, folder);
	renameSync(join(folder, readlinkSync(layout.link)), join(folder, treeName(layout, copy)));
	symlinkSync(treeName(layout, copy), `${layout.link}.new`);
	renameSync(`${layout.link}.new`, layout.link);
	for (const name of ["hand", "after"]) {
		writeFileSync(join(p.root, `${name}.txt`), `${name}\n`);
		git(p.root, "add", `${name}.txt`);
		git(p.root, "commit", "-q", "-m", `${name} commit`);
	}
	const held = git(p.root, "rev-parse", "HEAD~1");
	const record = { version: 1, project: basename(p.root), sha: held, at: new Date().toISOString() };
	writeFileSync(layout.state.replace(/\.state$/, ".hold"), `${JSON.stringify(record)}\n`);
	return { held, copy };
}

// T-22 (1), R-134 Change 3: the owner's hold is done on the agents' account, in the sweep, when no job runs.
test("the sweep's hold step moves a held commit and every commit after it onto its held branch, and main back to the copy", async (t) => {
	const p = await fresh(t);
	const { held, copy } = await heldByOwner(p);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "main"),
			git(p.root, "rev-list", "--count", `limen/held/${held.slice(0, 12)}`, `^${copy}`),
		],
		[copy, "2"],
	);
	assert.match(outputText(run), new RegExp(`^moved ${held.slice(0, 12)} and every commit after it, 2 in all`, "m"));
});

// T-22 Check, §7 D3: the hold waits while a job runs, as a line of the run's output, not a failure.
test("a sweep while a job of the project runs keeps the hold for the next sweep with a line naming the job, and exits 0", async (t) => {
	const p = await fresh(t);
	const { held } = await heldByOwner(p);
	const after = git(p.root, "rev-parse", "main");
	const id = "2026-12-02-running-1a2b3c4d";
	const at = new Date().toISOString();
	await writeRecord(join(p.root, ".limen", "jobs", id), {
		state: "running",
		identity: await processIdentity(),
		startedAt: at,
	});
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "main"),
			outputText(run).includes(`kept the hold of ${held.slice(0, 12)} in ${p.root} for the next sweep: job ${id} runs`),
		],
		[after, true],
	);
});

// D-182 (3), R-135 Change 3: the owner's land-owner decision is done on the agents' account, in the sweep.
test("the sweep's owner step brings the commit of a land-owner record into main", async (t) => {
	const p = await fresh(t);
	git(p.root, "checkout", "-q", "-b", "limen/owner/limits");
	mkdirSync(join(p.root, ".agents", "limen"), { recursive: true });
	writeFileSync(join(p.root, ".agents", "limen", "styleguide.md"), "- short\n");
	git(p.root, "add", ".agents/limen/styleguide.md");
	git(p.root, "commit", "-q", "-m", "an owner change");
	const sha = git(p.root, "rev-parse", "HEAD");
	git(p.root, "checkout", "-q", "main");
	const folder = copyLayout(p.root, p.env.LIMEN_COPY_ROOT ?? "").state.replace(/\.state$/, ".owner");
	mkdirSync(folder);
	const record = { version: 1, project: basename(p.root), sha, at: new Date().toISOString() };
	writeFileSync(join(folder, sha), `${JSON.stringify(record)}\n`);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[git(p.root, "rev-parse", "main"), outputText(run).includes(`brought the owner change ${sha.slice(0, 12)}`)],
		[sha, true],
	);
});

// D-154, R-122 Change 2: the sweep reads the check runs of the published commit and wakes the coordinator for a failed
// one; the project's `gh` answers as GitHub's Actions API does.
test("the sweep's checks step reads the check runs of the published commit and leaves the check wake of a failed one", async (t) => {
	const p = await fresh(t);
	const folder = p.env.LIMEN_COPY_ROOT ?? "";
	const layout = copyLayout(p.root, folder);
	const sha = readlinkSync(layout.link).slice(`.${layout.id}-`.length);
	const file = { version: 1, project: basename(p.root), repository: "example/repo" };
	writeFileSync(layout.state.replace(/\.state$/, ".repository"), `${JSON.stringify(file)}\n`);
	const failed = { id: 47710988965, status: "completed", conclusion: "failure", head_sha: sha };
	const answer = { total_count: 1, workflow_runs: [failed] };
	writeFileSync(join(p.parent, "gh.json"), JSON.stringify(answer));
	writeFileSync(join(p.bin, "gh"), `#!/bin/sh\nexec cat ${JSON.stringify(join(p.parent, "gh.json"))}\n`, {
		mode: 0o755,
	});
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			existsSync(join(p.root, ".limen", "checks", sha)),
			readFileSync(join(p.root, ".limen", "project-wakes", `check-${sha.slice(0, 12)}`, "wake"), "utf8"),
		],
		[true, `check ${sha}\n`],
	);
});

// R-027 Out of scope, R-032 (a) 2: a finished job whose scope end failed keeps its processes until the sweep ends them.
test("the sweep ends the live scope a finished job left, by TERM, and the job stays as it ended", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-left-1a2b3c4d";
	const scope = scopeOf(p, id);
	const job = jobDir(p, id);
	const at = new Date().toISOString();
	await writeRecord(job, { state: "done", identity: DEAD, scope, startedAt: at, finishedAt: at });
	withEnvironment(t, { LIMEN_CGROUP_ROOT: p.env.LIMEN_CGROUP_ROOT ?? "" });
	const engine = await scopeProcess(t, scope.cgroup);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		{
			engine: await engine.end(),
			state: jobRecord(p, id)?.state,
			stuck: jobRecord(p, id)?.stuck,
			log: logged(job, "reap: "),
		},
		{
			engine: "SIGTERM",
			state: "done",
			stuck: undefined,
			log: [`reap: the done job's scope ${scope.unit} ended after TERM`],
		},
	);
});

/**
 * The project's PATH with a systemctl first that fails each call on a scope, as the user manager does when it cannot be
 * reached, and gives the run's listing of the user timers (R-060) to the project's own, so a run's one failure is the
 * end of the scope, which the sweep counts and does not fail on.
 */
async function pathWithFailingScopeCalls(p: TestProject): Promise<string> {
	const failing = await failingSystemctl(p.parent);
	const folder = join(p.parent, "failing-scope-calls");
	mkdirSync(folder);
	const script = [
		"#!/bin/sh",
		`[ "$1 $2" = "--user list-units" ] && exec ${join(p.bin, "systemctl")} "$@"`,
		`exec ${join(failing, "systemctl")} "$@"`,
	];
	writeFileSync(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${p.env.PATH}`;
}

/** A running job whose wrapper is dead and whose scope the user manager cannot read, with systemctl failing for it. */
async function unreadableJob(p: TestProject, id: string): Promise<{ readonly job: string; readonly path: string }> {
	const job = await deadJob(join(p.root, ".limen", "jobs"), id, { scope: scopeOf(p, id) });
	return { job, path: await pathWithFailingScopeCalls(p) };
}

// R-032 (b), T-02: a timer rings only after several runs in a row, so the record counts the attempts from the first.
test("a job whose scope the sweep cannot end gets stuck at each attempt, one more each run, since the first, and stays running", async (t) => {
	const p = await fresh(t);
	const { job, path } = await unreadableJob(p, "2026-11-24-stuck-1a2b3c4d");
	const seen = [1, 2, 3].map(() => {
		const run = sweep(p, [], { env: { PATH: path } });
		assert.equal(run.status, 0, run.stderr);
		const record = readRecordSync(job);
		return { state: record?.state, attempts: record?.stuck?.attempts, since: record?.stuck?.since };
	});
	const detail = `${jobScope("2026-11-24-stuck-1a2b3c4d")} not ended: Failed to connect to bus: No medium found`;
	assert.deepEqual(
		{
			seen: seen.map(({ state, attempts }) => [state, attempts]),
			since: new Set(seen.map(({ since }) => since)).size,
			detail: jobRecord(p, "2026-11-24-stuck-1a2b3c4d")?.stuck?.detail,
		},
		{
			seen: [
				["running", 1],
				["running", 2],
				["running", 3],
			],
			since: 1,
			detail,
		},
	);
});

test("a run that ends a job the sweep could not end before removes its stuck", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-later-1a2b3c4d";
	const { job, path } = await unreadableJob(p, id);
	assert.equal(sweep(p, [], { env: { PATH: path } }).status, 0);
	assert.equal(jobRecord(p, id)?.stuck?.attempts, 1, "the first run failed to end it");
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual([jobRecord(p, id)?.state, jobRecord(p, id)?.stuck, existsSync(job)], ["failed", undefined, true]);
});

// D-092 note (R-027 finding A): a reaper inside the reaped job's scope gets its own TERM before any write.
test("SWEEP_IN_JOB: limen seat sweep in a job's scope exits 1 before any write and signals no scope", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-dead-1a2b3c4d";
	await deadJob(join(p.root, ".limen", "jobs"), id, { scope: scopeOf(p, id) });
	const inside = fakeCgroup(jobScope("2026-11-24-runner-5e6f7a8b"));
	const before = snapshot(p.root, SEAT);
	const run = sweep(p, [], { env: { LIMEN_CGROUP: inside } });
	assert.deepEqual(
		[run.status, readOutcome(run), scopeCalls(p, "systemctl"), jobRecord(p, id)?.state],
		[1, { class: "refused", code: "SWEEP_IN_JOB", next: null }, [], "running"],
		run.stderr,
	);
	assert.deepEqual(snapshot(p.root, SEAT), before);
});

test("SWEEP_FLAGS: limen seat sweep with --install and --status exits 2 and changes nothing", async (t) => {
	const p = await fresh(t);
	await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-dead-1a2b3c4d");
	const before = snapshot(p.root, SEAT);
	const run = sweep(p, ["--install", "--status"]);
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[2, { class: "usage", code: "SWEEP_FLAGS", next: "limen seat sweep --help" }],
		run.stderr,
	);
	assert.deepEqual(snapshot(p.root, SEAT), before);
});

// T-04, R-032 (d): `limen seat queue` leaves a dead entry in place, and the sweep removes it; that it does so once per
// run is the test with no registered project below.
test("the sweep removes a dead entry of the start queue and says how many it removed", async (t) => {
	const p = await fresh(t);
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const entry = { id: "2026-11-24-gone-1a2b3c4d", jobDir: join(p.root, ".limen", "jobs", "gone") };
	await writeFile(
		join(entries, `${entry.id}.json`),
		JSON.stringify({ ...entry, label: "gone", priority: 2, queuedAt: 1, pid: DEAD.pid }),
	);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			readdirSync(entries),
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("removed ")),
		],
		[[], ["removed 1 dead entry of the start queue"]],
	);
});

// z. 10, T-02: one project's failure is reported once the others are done, with its class.
test("a project whose job folder an older Limen wrote is named with that folder, the run exits with its class, and the other project's dead job is still reaped", async (t) => {
	const p = await fresh(t);
	const older = await secondProject(p, "older");
	await mkdir(join(older, ".limen", "jobs", "2026-11-10-old-1a2b"), { recursive: true });
	await writeFile(join(older, ".limen", "jobs", "2026-11-10-old-1a2b", "state"), "running\n");
	const own = await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-own-1a2b3c4d");
	const run = sweep(p);
	const message = outputText(run);
	assert.deepEqual(
		[run.status, readOutcome(run), jobRecord(p, "2026-11-24-own-1a2b3c4d")?.state, existsSync(own)],
		[4, { class: "environment", code: "NOT_MIGRATED", next: "limen seat sweep" }, "failed", true],
		run.stderr,
	);
	assert.match(
		message,
		new RegExp(
			`^the sweep did not finish one step:\\n${older}/.limen/jobs/2026-11-10-old-1a2b: .+ holds job records of an older Limen .+\\(NOT_MIGRATED\\)$`,
			"m",
		),
	);
});

// A-016 (3), D-097 (5) (a), (d), (e): the resume after the subscription limit is a step of the minute run, due 5
// minutes after the reset, on the parent's recorded route; on the next run the continuation holds the worktree, so
// nothing is due.
test("limen seat sweep: resumes a due quota job of a registered project once, on its recorded route, as attempt 1", async (t) => {
	const p = await fresh(t);
	const reset = Date.now() - 10 * 60_000;
	const parent = spawnJob(p, `rate-limit five_hour ${reset}\nerror You've hit your session limit · resets 3pm (UTC)`);
	assert.equal(waitJob(p, parent), "failed");
	const first = sweep(p);
	assert.equal(first.status, 0, first.stderr);
	const jobs = join(p.root, ".limen", "jobs");
	const children = () => readdirSync(jobs).filter((id) => jobRecord(p, id)?.parent === parent);
	const [child = ""] = children();
	assert.equal(waitJob(p, child), "done");
	const second = sweep(p);
	assert.equal(second.status, 0, second.stderr);
	assert.deepEqual(
		{
			reset: jobRecord(p, parent)?.failure?.resetAt,
			children: children(),
			route: jobRecord(p, child)?.route,
			quotaAttempt: jobRecord(p, child)?.quotaAttempt,
			said: outputText(first).includes(`resumed ${parent} after the subscription limit as ${child}, resume 1 of 3\n`),
			again: outputText(second).includes("resumed"),
		},
		{
			reset: new Date(reset).toISOString(),
			children: [child],
			route: jobRecord(p, parent)?.route,
			quotaAttempt: 1,
			said: true,
			again: false,
		},
	);
});

/**
 * A done job of the project's ticket whose run passed, its run then made pending again with no result and a runner
 * whose scope never ran, `LOST_RUNNER`, started `starts` times, the last one at `at`, as a reboot leaves it; the job's
 * id and its tip.
 */
async function lostRun(
	p: TestProject,
	starts: number,
	at: string,
): Promise<{ readonly id: string; readonly tip: string }> {
	const id = spawnJob(p, `commit\nsay done\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, id), "done");
	await editRecord(jobDir(p, id), (record) => ({
		criteriaRuns: (record.criteriaRuns ?? []).map((run) => ({
			...run,
			startedAt: null,
			endedAt: null,
			outcome: "pending" as const,
			results: [],
			runner: { unit: LOST_RUNNER, starts, at },
		})),
	}));
	return { id, tip: jobRecord(p, id)?.criteriaRuns?.[0]?.tip ?? "" };
}
/** The scope of a runner no process runs in, which the tests' systemctl reads as gone. */
const LOST_RUNNER = "limen-run-0badc0de.scope";

// R-159 Decision 9, T-01: a runner lost to a reboot leaves its run pending, so the sweep starts it once more.
test("limen seat sweep: starts a pending criteria run whose runner's scope is gone once more, and the run ends with its results", async (t) => {
	const p = await fresh(t);
	const { id, tip } = await lostRun(p, 1, new Date(Date.now() - HOUR).toISOString());
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(waitJob(p, id), "done");
	const ended = jobRecord(p, id)?.criteriaRuns?.[0];
	assert.deepEqual(
		{
			said: outputText(run)
				.split("\n")
				.filter((line) => line.includes("criteria run")),
			outcome: ended?.outcome,
			results: ended?.results.map((result) => [result.id, result.exit]),
			runner: [ended?.runner.starts, ended?.runner.unit !== LOST_RUNNER],
		},
		{
			said: [`restarted the criteria run of ${id} at ${tip.slice(0, 12)}, start 2 of 2`],
			outcome: "passed",
			results: [["AC-gate", 0]],
			runner: [2, true],
		},
	);
});

// R-159 Decision 9: a second loss is recorded with its reason, so the run is never left pending, and a run with no
// result counts as no round (A-015).
test("a pending criteria run whose runner's scope is gone after its second start is recorded not run with the reason, once", async (t) => {
	const p = await fresh(t);
	const { id, tip } = await lostRun(p, 2, new Date(Date.now() - HOUR).toISOString());
	const first = sweep(p);
	const ended = jobRecord(p, id);
	const second = sweep(p);
	const reason = `its runner ended twice with no result: its scope ${LOST_RUNNER} is gone`;
	assert.deepEqual(
		{
			statuses: [first.status, second.status],
			said: [first, second].map((run) =>
				outputText(run)
					.split("\n")
					.filter((line) => line.includes("criteria run")),
			),
			run: [ended?.criteriaRuns?.[0]?.outcome, ended?.criteriaRuns?.[0]?.reason, ended?.criteriaRuns?.[0]?.endedAt],
			again: jobRecord(p, id),
		},
		{
			statuses: [0, 0],
			said: [[`the criteria run of ${id} at ${tip.slice(0, 12)} is not run: ${reason}`], []],
			run: ["not run", reason, ended?.criteriaRuns?.[0]?.endedAt ?? "an end time"],
			again: ended,
		},
	);
});

// R-159 Decision 9, review round 1 note 3: no runner of the job comes after a second loss, so the step that records it
// removes what the lost runner left at the tip, its worktree and its TMPDIR.
test("a criteria run recorded not run after its runner's second loss leaves neither its worktree nor its temporary folder", async (t) => {
	const p = await fresh(t);
	const { id, tip } = await lostRun(p, 2, new Date(Date.now() - HOUR).toISOString());
	const worktree = join(dirname(p.root), `.${basename(p.root)}-limen-worktrees`, `.criteria-${id}`);
	git(p.root, "worktree", "add", "-q", "--detach", worktree, tip);
	await mkdir(`${worktree}.tmp`, { mode: 0o700 });
	await writeFile(join(`${worktree}.tmp`, "left"), "a check's temporary file\n");
	const run = sweep(p);
	assert.deepEqual(
		{
			status: run.status,
			outcome: jobRecord(p, id)?.criteriaRuns?.[0]?.outcome,
			left: [
				existsSync(worktree),
				existsSync(`${worktree}.tmp`),
				git(p.root, "worktree", "list").includes(".criteria-"),
			],
		},
		{ status: 0, outcome: "not run", left: [false, false, false] },
		run.stderr,
	);
});

// R-159 Decision 3: a finisher writes the run, then starts its runner, so a sweep in between leaves the run to it.
test("a pending criteria run whose runner was started less than a minute ago is left to it", async (t) => {
	const p = await fresh(t);
	const { id } = await lostRun(p, 1, new Date().toISOString());
	const before = jobRecord(p, id);
	const run = sweep(p);
	assert.deepEqual(
		[
			run.status,
			outputText(run).includes("criteria run"),
			before?.criteriaRuns?.map((one) => [one.outcome, one.runner.unit, one.runner.starts]),
			jobRecord(p, id),
		],
		[0, false, [["pending", LOST_RUNNER, 1]], before],
	);
});

/**
 * A review of the project's ticket whose filing's runner `LOST_FILER`, started `starts` times, an hour ago, is lost.
 */
async function lostFiling(p: TestProject, id: string, starts: number, reason: string | null = null): Promise<void> {
	const at = new Date(Date.now() - HOUR).toISOString();
	const filing = { outcome: "pending", reason, runner: { unit: LOST_FILER, starts, at } } as const;
	await reviewToFile(p, id, { fields: { filing } });
}

// R-070 Change 2, Decision 2: a filing's runner lost to a reboot leaves it pending, so the sweep starts it once more.
test("limen seat sweep: starts a pending filing whose runner's scope is gone once more, and the review ends filed", async (t) => {
	const p = await fresh(t);
	const id = "2026-12-07-review-1a2b3c4d";
	await lostFiling(p, id, 1);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(waitJob(p, id), "done");
	const filing = jobRecord(p, id)?.filing;
	assert.deepEqual(
		{
			said: outputText(run)
				.split("\n")
				.filter((line) => line.includes("filing")),
			filed: filing?.outcome === "filed" && filing.path,
			runner: [filing?.runner.starts, filing?.runner.unit !== LOST_FILER],
		},
		{
			said: [`restarted the filing of the review of ${id}, start 2 of 2`],
			filed: "spec/features/active/F001-demo/review-1.md",
			runner: [2, true],
		},
	);
});

// R-070 Change 2, T-01: a second loss ends the filing with the last reason a try recorded, or the loss, so no wake waits
// for it forever.
test("a pending filing whose runner's scope is gone after its second start is recorded not filed with its last reason, or the lost runner's", async (t) => {
	const p = await fresh(t);
	const [tried, lost] = ["2026-12-07-review-1a2b3c4d", "2026-12-07-review-5e6f7a8b"];
	const rejected = "the pre-commit hook of the project rejected the review (HOOK_REJECTED)";
	await lostFiling(p, tried, 2, rejected);
	await lostFiling(p, lost, 2);
	const main = git(p.root, "rev-parse", "main");
	const run = sweep(p);
	const ended = [tried, lost].map((id) => {
		const filing = jobRecord(p, id)?.filing;
		return filing?.outcome === "not filed" ? filing.reason : filing?.outcome;
	});
	const gone = `its runner ended twice with no filing: its scope ${LOST_FILER} is gone`;
	assert.deepEqual(
		{
			status: run.status,
			said: outputText(run)
				.split("\n")
				.filter((line) => line.includes("not filed")),
			ended,
			main: git(p.root, "rev-parse", "main"),
		},
		{
			status: 0,
			said: [`the review of ${tried} is not filed: ${rejected}`, `the review of ${lost} is not filed: ${gone}`],
			ended: [rejected, gone],
			main,
		},
		run.stderr,
	);
});

// R-034 open point 4, Change 3: a resume is a continuation, so a parent whose record holds no model or time limit, as
// one from before D-043, resumes on its role's route and time limit from the published routes file.
test("limen seat sweep: resumes a due quota job whose record holds no model on its role's route and time limit from the routes file", async (t) => {
	const p = await fresh(t);
	const reset = Date.now() - 10 * 60_000;
	const parent = spawnJob(p, `rate-limit five_hour ${reset}\nerror You've hit your session limit · resets 3pm (UTC)`);
	assert.equal(waitJob(p, parent), "failed");
	await editRecord(jobDir(p, parent), () => ({ route: { engine: "pi", model: null, provider: null, thinking: null } }));
	await writeRoutes(p.root, { worker: { provider: "file-p", model: "file-m", thinking: "medium", timeout: "30m" } });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const child = readdirSync(join(p.root, ".limen", "jobs")).find((id) => jobRecord(p, id)?.parent === parent) ?? "";
	assert.equal(waitJob(p, child), "done");
	assert.deepEqual(jobRecord(p, child)?.route, {
		engine: "pi",
		provider: "file-p",
		model: "file-m",
		thinking: "medium",
		timeout: 30 * 60_000,
	});
});

// z. 10, T-01 (review round 1, note 8): one record that does not read stops neither its project's other jobs nor steps.
test("a damaged record is named with its reason, the run exits with its class, and the dead job beside it is reaped", async (t) => {
	const p = await fresh(t);
	const damaged = jobDir(p, "2026-11-24-damaged-5e6f7a8b");
	await mkdir(damaged, { recursive: true });
	await writeFile(join(damaged, "record.json"), "{ not json\n");
	await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-own-1a2b3c4d");
	const run = sweep(p);
	assert.deepEqual(
		[run.status, readOutcome(run), jobRecord(p, "2026-11-24-own-1a2b3c4d")?.state],
		[4, { class: "environment", code: "BAD_DATA", next: "limen seat sweep" }, "failed"],
		run.stderr,
	);
	assert.match(
		outputText(run),
		new RegExp(`^the sweep did not finish one step:\\n${damaged}: .+record\\.json.+\\(BAD_DATA\\)$`, "m"),
	);
});

// R-032 review round 1, note 6: a missing user manager must not read as one that lists no leftover scope.
test("NO_USER_MANAGER: a run whose account's user manager has no cgroup folder names it, exits 4, still reaps, and keeps a finished job's stuck", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-kept-1a2b3c4d";
	const stuck = { since: "2026-11-24T10:00:00.000Z", attempts: 2, detail: "limen-job-x.scope not ended: timed out" };
	await writeRecord(jobDir(p, id), { state: "done", identity: DEAD, scope: scopeOf(p, id), stuck });
	await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-own-1a2b3c4d");
	rmSync(join(p.env.LIMEN_CGROUP_ROOT ?? "", fakeManager()), { recursive: true });
	const run = sweep(p);
	assert.deepEqual(
		[run.status, readOutcome(run), jobRecord(p, id)?.stuck, jobRecord(p, "2026-11-24-own-1a2b3c4d")?.state],
		[4, { class: "environment", code: "NO_USER_MANAGER", next: "limen seat sweep" }, stuck, "failed"],
		run.stderr,
	);
});

/** The lines `limen status` lists under `Jobs the sweep cannot end`. */
function escalated(p: TestProject): string[] {
	const lines = limen(p, ["status"]).stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith("Jobs the sweep cannot end"));
	if (at < 0) {
		return [];
	}
	const end = lines.findIndex((line, index) => index > at && !line.startsWith("  "));
	return lines.slice(at + 1, end < 0 ? undefined : end);
}

/** Three runs of the sweep with `env`: after each, the job's attempts in `stuck`, and whether `limen status` lists it
 * then. */
function threeRuns(
	p: TestProject,
	id: string,
	env: Readonly<Record<string, string>> = {},
): [number | undefined, boolean][] {
	return [1, 2, 3].map(() => {
		const run = sweep(p, [], { env });
		assert.equal(run.status, 0, run.stderr);
		return [jobRecord(p, id)?.stuck?.attempts, escalated(p).some((line) => line.startsWith(`  ${id}: `))];
	});
}

// R-032 (b), review round 1, note 5: a finished job's leftover scope that will not end is counted and escalated too.
test("a finished job whose leftover scope the sweep cannot end gets stuck one more each run, and limen status lists it from the third", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-leftover-1a2b3c4d";
	const at = new Date().toISOString();
	await writeRecord(jobDir(p, id), {
		state: "done",
		identity: DEAD,
		scope: scopeOf(p, id),
		startedAt: at,
		finishedAt: at,
	});
	const path = await pathWithFailingScopeCalls(p);
	assert.deepEqual(threeRuns(p, id, { PATH: path }), [
		[1, false],
		[2, false],
		[3, true],
	]);
	assert.equal(jobRecord(p, id)?.state, "done");
});

// R-027 Night default 2, Q-44: a pid with no start time held by a live process may be the wrapper or a stranger.
test("a running job with no scope whose pid has no start time while a live process holds it gets stuck each run, and limen status lists it from the third", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-unknown-1a2b3c4d";
	await deadJob(join(p.root, ".limen", "jobs"), id, { identity: { ...DEAD, pid: process.pid, born: null } });
	assert.deepEqual(threeRuns(p, id), [
		[1, false],
		[2, false],
		[3, true],
	]);
	assert.equal(jobRecord(p, id)?.state, "running");
});

// R-032 (a) 4, review round 1, note 5: the start queue is the seat's, so its dead entries go once per run, not per
// project.
test("the sweep removes a dead start-queue entry once per run, also when no project is registered", async (t) => {
	const p = await fresh(t);
	await writeFile(join(p.parent, ".limen", "projects"), "");
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const entry = { id: "2026-11-24-gone-1a2b3c4d", jobDir: join(p.root, ".limen", "jobs", "gone") };
	await writeFile(
		join(entries, `${entry.id}.json`),
		JSON.stringify({ ...entry, label: "gone", priority: 2, queuedAt: 1, pid: DEAD.pid }),
	);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[readdirSync(entries), outputText(run).trim().split("\n")],
		[[], ["removed 1 dead entry of the start queue", "swept 0 projects"]],
	);
});

// T-01, review round 2, note 13: the sweep read an unreadable start-queue folder as an empty queue and said nothing.
// The reap that goes on beside it is the test of the project that fails, above (R-032 review round 3, note 7).
test("a start-queue folder the sweep cannot list fails the run with its reason", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root lists a folder whatever its mode");
		return;
	}
	const p = await fresh(t);
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	// The mode goes back before the project's cleanup, which an after hook of the test would follow.
	chmodSync(entries, 0o000);
	let run: ReturnType<typeof sweep>;
	try {
		run = sweep(p);
	} finally {
		chmodSync(entries, 0o755);
	}
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[4, { class: "environment", code: "STEP_FAILED", next: "limen seat sweep" }],
		run.stderr,
	);
	assert.match(outputText(run), /^the start queue: EACCES: permission denied, scandir .+entries.+\(STEP_FAILED\)$/m);
});

// R-236: the sweep skipped an entry file it could not read, neither live nor dead, and said nothing.
test("a start-queue entry the sweep cannot read fails the run, naming the entry", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root reads a file whatever its mode");
		return;
	}
	const p = await fresh(t);
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const entry = join(entries, "2026-12-16-locked-1a2b3c4d.json");
	await writeFile(entry, "{}\n");
	chmodSync(entry, 0o000);
	let run: ReturnType<typeof sweep>;
	try {
		run = sweep(p);
	} finally {
		chmodSync(entry, 0o644);
	}
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[4, { class: "environment", code: "STEP_FAILED", next: "limen seat sweep" }],
		run.stderr,
	);
	assert.match(
		outputText(run),
		/^the start queue: EACCES: permission denied, open .+2026-12-16-locked-1a2b3c4d\.json.+\(STEP_FAILED\)$/m,
	);
});

// R-236 Decision 1: a moved worktree whose delete failed stayed with no word, "the next prune tries again".
test("the daily prune names a moved worktree it cannot delete on its line, and the run writes the stamp", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root deletes a file whatever the folder's mode");
		return;
	}
	const p = await fresh(t);
	const held = join(p.parent, ".repo-limen-worktrees", ".pruned-1a2b3c4d", "held");
	await mkdir(held, { recursive: true });
	await writeFile(join(held, "file"), "a file the delete cannot unlink\n");
	chmodSync(held, 0o500);
	let run: ReturnType<typeof sweep>;
	try {
		run = sweep(p);
	} finally {
		chmodSync(held, 0o755);
	}
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		{
			line: /^kept moved worktree: EACCES: permission denied, \S+ .+\.pruned-1a2b3c4d.+; the next daily prune deletes it$/m.test(
				outputText(run),
			),
			stamp: existsSync(stampOf(p)),
			left: existsSync(join(held, "file")),
		},
		{ line: true, stamp: true, left: true },
		outputText(run),
	);
});

// R-236 Decision 4: the retire's delete of the moved worktree that held a landed branch failed with no word. The daily
// prune takes no worktree outside the worktree root, so of the run's steps only the retire moves this one.
test("the daily retire names a moved worktree it cannot delete on its line, and the run writes the stamp", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root deletes a file whatever the folder's mode");
		return;
	}
	const p = await fresh(t);
	const id = spawnJob(p, "write held/file\ncommit");
	assert.equal(waitJob(p, id), "done");
	const branch = jobRecord(p, id)?.branch ?? "";
	const elsewhere = join(p.parent, "elsewhere");
	const worktree = join(elsewhere, id);
	await mkdir(elsewhere);
	git(p.root, "worktree", "move", jobRecord(p, id)?.worktree ?? "", worktree);
	git(p.root, "merge", "-q", "--no-edit", branch);
	const landed = { sha: git(p.root, "rev-parse", "HEAD"), at: new Date(Date.now() - 25 * HOUR).toISOString() };
	await editRecord(jobDir(p, id), () => ({ worktree, landed }));
	// Git keeps no folder's mode, so the worktree stays clean, and the delete cannot empty this folder.
	chmodSync(join(worktree, "held"), 0o500);
	let run: ReturnType<typeof sweep>;
	try {
		run = sweep(p);
	} finally {
		for (const name of readdirSync(elsewhere)) {
			if (existsSync(join(elsewhere, name, "held"))) {
				chmodSync(join(elsewhere, name, "held"), 0o755);
			}
		}
	}
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		{
			// The daily prune empties the worktree root alone, so the line of a folder outside it promises no prune (R-237).
			line: /^kept moved worktree outside the worktree root: EACCES: permission denied, \S+ .+\/elsewhere\/\.pruned-.+; the daily prune does not empty its folder, /m.test(
				outputText(run),
			),
			stamp: existsSync(stampOf(p)),
			branch: git(p.root, "for-each-ref", "--format=%(refname:short)", `refs/heads/${branch}`),
		},
		{ line: true, stamp: true, branch: "" },
		outputText(run),
	);
});

// A temp of src/atomic-write.ts sits beside its target until the link; a leftover one, after a crash, stays.
test("the sweep rings for a finished job whose delivered folder holds only the temp of a delivery write", async (t) => {
	const p = await fresh(t);
	const job = join(p.root, ".limen/jobs/2026-11-20-sweep-1a2b3c4d");
	mkdirSync(join(job, "notify", "delivered"), { recursive: true });
	writeFileSync(join(job, "notify", "delivered", "session-a.4242.9f3c.tmp"), "");
	// The sweep rings for an event at least five minutes old; the record's finish time is the event's.
	await writeRecord(job, { state: "done", finishedAt: new Date(Date.now() - 10 * 60_000).toISOString() });
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	// The sweep claims a seat event by its marker before it rings; a sweep that rings for nothing writes none.
	const seat = join(job, "notify", "seat");
	const markers = existsSync(seat) ? readdirSync(seat) : [];
	assert.deepEqual(
		markers.map((name) => name.replace(/\d+$/, "<since>")),
		["_terminal.done.<since>"],
	);
});

// The D-092 note: the seat notification of a running job's advisory waited while any advisory receipt of the job was
// delivered, so a stall note after a heard queue diagnosis rang nothing.
test("the sweep rings for a running job's stall advisory when a coordinator heard only its queue diagnosis", async (t) => {
	const p = await fresh(t);
	const job = join(p.root, ".limen/jobs/2026-11-24-sources-1a2b3c4d");
	mkdirSync(join(job, "notify", "delivered"), { recursive: true });
	writeFileSync(join(job, "notify", "delivered", "_advisory.queue.session-a"), "");
	// The sweep rings for an event at least five minutes old; the advisory's time is the event's. A record without a
	// source holds the wrapper's note, the stall's.
	const at = new Date(Date.now() - 10 * 60_000).toISOString();
	const advisory = { text: "tool stall observation uncertain: scope CPU unavailable: cpu.stat is missing", at };
	await writeRecord(job, { state: "running", identity: await processIdentity(), startedAt: at, advisory });
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const seat = join(job, "notify", "seat");
	const markers = existsSync(seat) ? readdirSync(seat) : [];
	assert.deepEqual(markers, [`_advisory.stall.${Date.parse(at)}`]);
});

/** The project's stamp of its last successful daily steps. */
const stampOf = (p: TestProject) => join(p.root, ".limen", "daily-sweep");

/** Writes the project's stamp of its last successful daily steps `hoursAgo` hours ago. */
async function stampAgo(p: TestProject, hoursAgo: number): Promise<string> {
	const at = new Date(Date.now() - hoursAgo * HOUR).toISOString();
	await writeFile(stampOf(p), `${at}\n`);
	return at;
}

/**
 * A folder of `.limen/jobs/` with no record and one file in it, which the daily prune moves into the job archive: the
 * mark that the daily steps ran.
 */
async function leftover(p: TestProject): Promise<string> {
	const dir = jobDir(p, "2026-11-24-leftover-1a2b3c4d");
	await mkdir(dir, { recursive: true });
	await writeFile(join(dir, "log"), "a log with no record\n");
	return dir;
}

// D-097 (4) (a): the daily steps (prune, retire, the leftover Herdr tabs) run inside the minute run, once a day per
// project, from the project's stamp; before R-101 the sweep ran neither prune nor retire.
test("limen seat sweep: runs the daily steps of a project with no stamp, says so, and writes the stamp", async (t) => {
	const p = await fresh(t);
	const folder = await leftover(p);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const age = Date.now() - Date.parse(existsSync(stampOf(p)) ? readFileSync(stampOf(p), "utf8") : "");
	assert.deepEqual(
		[existsSync(folder), outputText(run).includes(`ran the daily steps of ${p.root}\n`), age >= 0 && age < HOUR],
		[false, true, true],
	);
});

test("the daily steps run again once the project's stamp is more than 24 hours old", async (t) => {
	const p = await fresh(t);
	const folder = await leftover(p);
	const old = await stampAgo(p, 25);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual([existsSync(folder), readFileSync(stampOf(p), "utf8") > old], [false, true]);
});

test("the daily steps do not run while the project's stamp is less than 24 hours old", async (t) => {
	const p = await fresh(t);
	const folder = await leftover(p);
	const at = await stampAgo(p, 23);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[existsSync(folder), readFileSync(stampOf(p), "utf8"), outputText(run).includes("ran the daily steps")],
		[true, `${at}\n`, false],
	);
});

test("a second run within 24 hours does no daily step", async (t) => {
	const p = await fresh(t);
	assert.equal(sweep(p).status, 0);
	const folder = await leftover(p);
	const second = sweep(p);
	assert.equal(second.status, 0, second.stderr);
	assert.deepEqual([existsSync(folder), outputText(second).includes("ran the daily steps")], [true, false]);
});

// R-103 Decision 23 (d): on a hung Herdr the daily close of leftover tabs could pass the sweep unit's 300 s, and the
// cut run wrote no stamp, so every minute ran the daily steps again. R-266: the bound ran on the machine's time, which
// a knob of 300 ms cut; the project's clock moves past it once the close's first call armed its end there.
test("a daily close of leftover tabs that reaches its bound on a Herdr that hangs names what it left, and the run writes the stamp", async (t) => {
	const p = await fresh(t);
	await mkdir(join(p.root, "spec/features/done/2026-11/F009-old"), { recursive: true });
	const id = "2026-11-24-f009-old-1a2b3c4d";
	await writeRecord(jobDir(p, id), { state: "done", label: "F009 old" });
	await recordTab(jobDir(p, id), "log", "w1:t1");
	await recordTab(jobDir(p, id), "diff", "w1:t2");
	const herdr = await herdrFake(join(p.parent, "herdr-hung"), { tabs: {}, hang: true });
	const env = { LIMEN_REAP_CONFIRM_MS: "1", LIMEN_HERDR: herdr.binary };
	const run = await pastArmedLimit(p, ["seat", "sweep"], LEFTOVER_CLOSE_MS, t.signal, { env });
	assert.deepEqual([run.armed, run.status], [true, 0], run.stderr);
	assert.deepEqual(
		[
			outputText(run).includes(
				`the close of leftover Herdr tabs reached its bound of 60 s, so 1 tab waits for the next daily run: w1:t2 of job ${id}\n`,
			),
			outputText(run).includes(`ran the daily steps of ${p.root}\n`),
			existsSync(stampOf(p)),
		],
		[true, true, true],
		outputText(run),
	);
});

/** A done job of the project with no branch and no worktree, whose `abandoned` marker is 25 hours old. */
async function retirable(p: TestProject, id: string): Promise<string> {
	const at = new Date(Date.now() - 25 * HOUR).toISOString();
	const abandoned = { branch: `limen/abandon/${id}`, commit: "2".repeat(40), at };
	await writeRecord(jobDir(p, id), { state: "done", label: id, startedAt: at, finishedAt: at, abandoned });
	return at;
}

/**
 * The project's job archive, with write and search but no read, while `work` runs: retire then makes the month's
 * folder and cannot sync the archive's own (R-031, review round 2, G5). The mode goes back after it.
 */
async function unreadableArchive<T>(p: TestProject, work: () => T): Promise<T> {
	const archive = join(p.root, ".limen", "archive");
	await mkdir(archive, { recursive: true });
	chmodSync(archive, 0o300);
	try {
		return work();
	} finally {
		chmodSync(archive, 0o700);
	}
}

// T-02: a step that fails leaves the stamp as it was, so the timer's next minute runs the daily steps again.
test("a daily step that fails is named, writes no stamp, and the next run does the daily steps again", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root opens every folder");
		return;
	}
	const p = await fresh(t);
	const id = "2026-11-23-abandoned-1a2b3c4d";
	await retirable(p, id);
	const failed = await unreadableArchive(p, () => sweep(p));
	const stampAfterFailure = existsSync(stampOf(p));
	const again = sweep(p);
	assert.deepEqual(
		{
			failed: [failed.status, readOutcome(failed).code],
			named: new RegExp(`^${p.root} \\(daily retire\\): EACCES`, "m").test(outputText(failed)),
			stampAfterFailure,
			again: [again.status, existsSync(stampOf(p)), existsSync(jobDir(p, id))],
		},
		{ failed: [4, "STEP_FAILED"], named: true, stampAfterFailure: false, again: [0, true, false] },
		`${failed.stderr}${again.stderr}`,
	);
});

/** Every file below `dir` with its text, by its path below `dir`. */
function tree(dir: string): Record<string, string> {
	const files: Record<string, string> = {};
	for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
		if (entry.isFile()) {
			const path = join(entry.parentPath, entry.name);
			files[path.slice(dir.length + 1)] = readFileSync(path, "utf8");
		}
	}
	return files;
}

/** A done job of the project with one commit on its branch, and a transcript and a result in its folder. */
async function finishedJob(p: TestProject): Promise<string> {
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await mkdir(join(jobDir(p, id), "session"), { recursive: true });
	await writeFile(join(jobDir(p, id), "session", "2026-11-23T00-00-00-000Z_a.jsonl"), '{"type":"session"}\n');
	await writeFile(join(jobDir(p, id), "result"), "the job's result\n");
	return id;
}

/** Moves the time of the job's `landed` or `abandoned` marker 25 hours back, past retire's wait; returns its new time. */
async function markedLongAgo(p: TestProject, id: string, marker: "landed" | "abandoned"): Promise<string> {
	const at = new Date(Date.now() - 25 * HOUR).toISOString();
	await editRecord(jobDir(p, id), (record) => {
		const set = record[marker];
		assert.ok(set, `job ${id} holds no ${marker} marker`);
		return { [marker]: { ...set, at } };
	});
	return at;
}

/** The folder of the job archive that a job marked at the ISO time `at` moves to. */
function archived(p: TestProject, id: string, at: string): string {
	return join(p.root, ".limen", "archive", at.slice(0, 7), id);
}

// A-002: before R-031 retire took a branch still at its base, gone, or merged by hand for landed, and deleted the
// records and the merged branch; a hand `git merge` writes no `landed` marker.
test("A-002: the daily retire keeps the record of a failed job with no commit, of a job whose branch a human deleted, and of one whose branch a human merged, with that branch", async (t) => {
	const p = await fresh(t);
	// Spawned first: a worker spawn refuses while a finished job holds unlanded work, and the merge leaves it none.
	const merged = spawnJob(p, "commit");
	assert.equal(waitJob(p, merged), "done");
	const branch = jobRecord(p, merged)?.branch ?? "";
	git(p.root, "merge", "-q", "--no-edit", branch);
	const failed = spawnJob(p, "fail 3");
	assert.equal(waitJob(p, failed), "failed");
	const gone = spawnJob(p, "commit");
	assert.equal(waitJob(p, gone), "done");
	const record = jobRecord(p, gone);
	git(p.root, "worktree", "remove", "--force", record?.worktree ?? "");
	git(p.root, "branch", "-D", record?.branch ?? "");
	const jobs = [failed, gone, merged];
	const before = jobs.map((id) => tree(jobDir(p, id)));
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).includes("retired "),
			jobs.map((id) => tree(jobDir(p, id))),
			existsSync(join(p.root, ".limen", "archive")),
			git(p.root, "for-each-ref", "--format=%(refname:short)", `refs/heads/${branch}`),
		],
		[false, before, false, branch],
	);
});

// D-097 (4) (a): the daily steps run after the minute steps, so the reap finalizes a running job whose wrapper is gone
// and the daily prune of the same run removes its clean worktree as a finished job's; before R-101 the sweep pruned
// nothing.
test("the daily prune removes the clean worktree of a dead running job that the same run's reap finalized", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-24-dead-1a2b3c4d";
	const worktree = join(p.parent, ".repo-limen-worktrees", id);
	git(p.root, "worktree", "add", "-q", "--detach", worktree, "HEAD");
	await deadJob(join(p.root, ".limen", "jobs"), id, { worktree });
	const line = `pruned ${realpathSync(worktree)} (job ${id}): job failed`;
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual([existsSync(worktree), outputText(run).split("\n").includes(line)], [false, true], run.stdout);
});

// T-28 (3): retire moves data, so nothing of the folder is lost: the archive holds every file byte for byte.
test("the daily retire moves a landed job's folder to the job archive of its marker's month, every file byte for byte", async (t) => {
	const p = await fresh(t);
	const id = await finishedJob(p);
	await landable(p, id);
	const landed = limen(p, ["land", id]);
	assert.equal(landed.status, 0, landed.stderr);
	const target = archived(p, id, await markedLongAgo(p, id, "landed"));
	const before = tree(jobDir(p, id));
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const line = `retired ${id} to .limen/archive/${target.split("/").slice(-2).join("/")}`;
	assert.deepEqual(
		[existsSync(jobDir(p, id)), existsSync(target) && tree(target), outputText(run).split("\n").includes(line)],
		[false, before, true],
	);
	assert.ok(before["record.json"] && before.log && before.result && before["session/2026-11-23T00-00-00-000Z_a.jsonl"]);
});

// Review round 1, F5: retire keeps a landed branch whose worktree stays, and the job's record with it.
test("the daily retire keeps a landed job whose branch stays with its worktree, and names that worktree", async (t) => {
	const p = await fresh(t);
	const id = await finishedJob(p);
	const worktree = jobRecord(p, id)?.worktree ?? "";
	const inner = join(worktree, ".limen/inner");
	git(p.root, "worktree", "add", "-q", "--detach", inner, "HEAD");
	await writeFile(join(inner, "wip.txt"), "half-done edit\n");
	await landable(p, id);
	assert.equal(limen(p, ["land", id]).status, 0);
	await markedLongAgo(p, id, "landed");
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const kept = outputText(run)
		.split("\n")
		.filter((line) => line.startsWith("kept "));
	assert.deepEqual(
		[kept, existsSync(jobDir(p, id))],
		[
			[
				`kept ${worktree} (job ${id}): it holds the registered worktree ${inner}`,
				`kept ${inner} (job none): unlanded work`,
			],
			true,
		],
	);
});

// R-031, review round 2, G5: the move is the one place a record leaves .limen/jobs/, so the month's folder must survive
// a crash before the job goes in; before the fix retire made it with mkdir and never synced .limen/archive/.
test("the daily retire syncs the job archive's folder before the move, so an archive folder it cannot open moves no job", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root opens every folder");
		return;
	}
	const p = await fresh(t);
	const id = "2026-11-23-abandoned-1a2b3c4d";
	const target = archived(p, id, await retirable(p, id));
	const run = await unreadableArchive(p, () => sweep(p));
	assert.deepEqual(
		[run.status === 0, existsSync(join(jobDir(p, id), "record.json")), existsSync(target)],
		[false, true, false],
		run.stderr,
	);
});

test("a second daily retire after a retire changes nothing and leaves the job in the job archive", async (t) => {
	const p = await fresh(t);
	const id = await finishedJob(p);
	await landable(p, id);
	assert.equal(limen(p, ["land", id]).status, 0);
	const target = archived(p, id, await markedLongAgo(p, id, "landed"));
	assert.equal(sweep(p).status, 0);
	await stampAgo(p, 25);
	const { ".limen/daily-sweep": _first, ...after } = snapshot(p.root).files;
	const again = sweep(p);
	assert.equal(again.status, 0, again.stderr);
	const { ".limen/daily-sweep": _second, ...files } = snapshot(p.root).files;
	assert.deepEqual(
		[outputText(again).includes("retired "), files, existsSync(join(target, "record.json"))],
		[false, after, true],
	);
});

// Before R-031 retire left an abandoned job whose own branch held commits outside HEAD in `.limen/jobs/` for ever.
test("the daily retire moves an abandoned job to the job archive and keeps its limen/abandon/<id> branch and its own branch", async (t) => {
	const p = await fresh(t);
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const branch = jobRecord(p, id)?.branch ?? "";
	const abandoned = limen(p, ["abandon", id]);
	assert.equal(abandoned.status, 0, abandoned.stderr);
	const target = archived(p, id, await markedLongAgo(p, id, "abandoned"));
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const refs = git(
		p.root,
		"for-each-ref",
		"--format=%(refname:short)",
		`refs/heads/${branch}`,
		"refs/heads/limen/abandon",
	);
	assert.deepEqual(
		[existsSync(jobDir(p, id)), existsSync(join(target, "record.json")), refs.split("\n").sort()],
		[false, true, [`limen/abandon/${id}`, branch].sort()],
	);
});

// R-101 review round 1, F5: retire waited up to 60 s for a job's own lock while it held the jobs lock, so a spawn in
// that window could end in LOCK_TIMEOUT, and one job lock held elsewhere failed the whole daily retire, stamp and all.
// The run's clock does not read, so a run that still waits fails at once (`clockless`).
test("the daily retire keeps a job whose lock another process holds, with a line, retires the others and writes the stamp", async (t) => {
	const p = await fresh(t);
	const [held, free] = ["2026-11-23-held-1a2b3c4d", "2026-11-23-free-5e6f7a8b"];
	await retirable(p, held);
	const target = archived(p, free, await retirable(p, free));
	const run = await withLock({ folder: jobDir(p, held) }, async () => sweep(p, [], { env: clockless(p) }));
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		{
			held: existsSync(join(jobDir(p, held), "record.json")),
			retired: existsSync(join(target, "record.json")),
			stamp: existsSync(stampOf(p)),
			line: outputText(run)
				.split("\n")
				.includes(`kept job ${held} for the next daily retire: another process holds its lock`),
		},
		{ held: true, retired: true, stamp: true, line: true },
	);
});

// R-104, R-101 open point 6: prune waited up to 60 s for a folder's own lock while it held the jobs lock, so one lock
// held elsewhere failed the whole daily prune with LOCK_TIMEOUT, and no stamp was written. The run's clock does not
// read, so a run that still waits fails at once (`clockless`).
test("the daily prune keeps a folder whose lock another process holds, with a line, and the run writes the stamp", async (t) => {
	const p = await fresh(t);
	const folder = await leftover(p);
	const run = await withLock({ folder }, async () => sweep(p, [], { env: clockless(p) }));
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		{
			kept: existsSync(join(folder, "log")),
			stamp: existsSync(stampOf(p)),
			line: outputText(run)
				.split("\n")
				.includes(`kept job ${basename(folder)} for the next daily prune: another process holds its lock`),
		},
		{ kept: true, stamp: true, line: true },
	);
});

// R-104, R-101 open point 4: a writer that takes a job's lock after a retire moved the job makes the job's folder
// again, empty, and the daily prune's move of it into the month of the job archive that holds the retired job failed
// with STEP_FAILED, so no stamp was written and the daily steps ran every minute until the month changed.
test("the daily prune moves an empty job folder whose month in the job archive holds the retired job, leaves that job byte for byte, and the run writes the stamp", async (t) => {
	const p = await fresh(t);
	const id = "2026-11-23-retired-1a2b3c4d";
	const now = new Date().toISOString();
	const retired = archived(p, id, now);
	const abandoned = { branch: `limen/abandon/${id}`, commit: "2".repeat(40), at: now };
	await writeRecord(retired, { state: "done", label: id, startedAt: now, finishedAt: now, abandoned });
	await writeFile(join(retired, "log"), "the retired job's log\n");
	const before = tree(retired);
	await mkdir(jobDir(p, id), { recursive: true });
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const unregistered = join(p.root, ".limen", "archive", "unregistered");
	assert.deepEqual(
		{
			archived: tree(retired),
			stamp: existsSync(stampOf(p)),
			left: existsSync(jobDir(p, id)),
			moved: existsSync(unregistered) && readdirSync(unregistered).some((name) => name.startsWith(`${id}-`)),
		},
		{ archived: before, stamp: true, left: false, moved: true },
	);
});

// R-101 review round 1, F6 (T-01): the run named a failure once by its message and code alone, so a second project that
// failed with the same message went unnamed. A stamp that is a folder fails to read with a message that names no path.
test("two projects whose daily steps fail with the same message are both named", async (t) => {
	const p = await fresh(t);
	const other = await secondProject(p);
	for (const root of [p.root, other]) {
		await mkdir(join(root, ".limen", "daily-sweep"));
	}
	const run = sweep(p);
	const named = (root: string) =>
		outputText(run)
			.split("\n")
			.some((line) => line.startsWith(`${root} (daily stamp): EISDIR: `));
	assert.deepEqual([run.status, named(p.root), named(other)], [4, true, true], run.stderr);
});

/** The user unit folder of the project's account: `~/.config/systemd/user` under the project's HOME. */
const unitFolder = (p: TestProject) => join(p.parent, "home", ".config", "systemd", "user");

/** How the tests' user manager answers: its verification's exit code, whether the service failed. */
type ManagerAnswers = { readonly verify?: number; readonly failed?: boolean };

/** The two timers the install enables, the sweep's and the usage poll's, each with its service. */
const PAIRS = [
	["limen-sweep.timer", "limen-sweep.service"],
	["limen-usage.timer", "limen-usage.service"],
] as const;

/**
 * The tests' user manager for the units of the sweep's install, first on the project's PATH: a systemctl that takes
 * `--user daemon-reload`, `enable --now` and `disable --now` of each timer of `PAIRS`, keeping each enabled timer in a
 * file, answers `--user is-active` of that timer and `--user is-failed` of its service from it, and passes every other
 * call to the project's own; and a systemd-analyze whose `--user verify` exits `verify`. Both log their words to
 * `calls`. As systemd does, its `disable` fails for a timer with no unit file; its reload fails once after
 * `failNextReload`.
 */
function userManager(
	p: TestProject,
	{ verify = 0, failed = false }: ManagerAnswers = {},
): { readonly env: Readonly<Record<string, string>>; readonly calls: () => string[]; failNextReload(): void } {
	const folder = join(p.parent, `user-manager-${verify}-${failed}`);
	mkdirSync(folder, { recursive: true });
	const log = join(folder, "calls");
	const failReload = join(folder, "fail-reload");
	const timerCases = PAIRS.flatMap(([timer, service]) => {
		const [enabled, timerFile] = [join(folder, `enabled-${timer}`), join(unitFolder(p), timer)];
		return [
			`"--user enable --now ${timer}") echo "systemctl $*" >> ${log}; touch ${enabled}; exit 0 ;;`,
			`"--user disable --now ${timer}") echo "systemctl $*" >> ${log}; [ -e ${timerFile} ] || { echo "Failed to disable unit: Unit file ${timer} does not exist." >&2; exit 1; }; rm -f ${enabled}; exit 0 ;;`,
			`"--user is-active ${timer}") [ -e ${enabled} ] && { echo active; exit 0; }; echo inactive; exit 3 ;;`,
			`"--user is-failed ${service}") ${failed ? "echo failed; exit 0" : "echo inactive; exit 1"} ;;`,
		];
	});
	const systemctl = [
		"#!/bin/sh",
		'case "$*" in',
		`"--user daemon-reload") echo "systemctl $*" >> ${log}; [ -e ${failReload} ] && { rm -f ${failReload}; echo "Failed to reload daemon: Connection timed out" >&2; exit 1; }; exit 0 ;;`,
		...timerCases,
		"esac",
		`exec ${join(p.bin, "systemctl")} "$@"`,
	];
	writeFileSync(join(folder, "systemctl"), `${systemctl.join("\n")}\n`, { mode: 0o755 });
	const analyze = [
		"#!/bin/sh",
		`echo "systemd-analyze $*" >> ${log}`,
		...(verify ? ['echo "bad unit" >&2'] : []),
		`exit ${verify}`,
	];
	writeFileSync(join(folder, "systemd-analyze"), `${analyze.join("\n")}\n`, { mode: 0o755 });
	const lingering = join(folder, "linger");
	mkdirSync(lingering, { recursive: true });
	writeFileSync(join(lingering, userInfo().username), "");
	const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []);
	const failNextReload = () => writeFileSync(failReload, "");
	return { env: { PATH: `${folder}:${p.env.PATH}`, LIMEN_LINGER_DIR: lingering }, calls, failNextReload };
}

/** The four units the sweep's install writes: the sweep's pair, then the usage poll's (R-059). */
const UNITS = ["limen-sweep.service", "limen-sweep.timer", "limen-usage.service", "limen-usage.timer"] as const;
/** The four units in the phrase of the install's and the removal's lines. */
const NAMED = "limen-sweep.service, limen-sweep.timer, limen-usage.service and limen-usage.timer";
/** The calls that enable both timers, in the install's order. */
const ENABLES = ["systemctl --user enable --now limen-sweep.timer", "systemctl --user enable --now limen-usage.timer"];
/** The calls that disable both timers, in the removal's order. */
const DISABLES = [
	"systemctl --user disable --now limen-sweep.timer",
	"systemctl --user disable --now limen-usage.timer",
];

/** The text of each unit of the sweep's install in the project's user unit folder, undefined for one not there. */
function installed(p: TestProject): (string | undefined)[] {
	return UNITS.map((name) => {
		const path = join(unitFolder(p), name);
		return existsSync(path) ? readFileSync(path, "utf8") : undefined;
	});
}

// A-024, A-017, D-056 (4): user units, no root; the verification comes before the manager loads them. R-059: the
// install the seat already runs writes the usage poll's pair too and enables its timer.
test("--install writes the sweep's and the usage poll's units, verifies the four, reloads the user manager and enables both timers", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const run = sweep(p, ["--install"], { env: manager.env });
	assert.equal(run.status, 0, run.stderr);
	const paths = UNITS.map((name) => join(unitFolder(p), name));
	assert.deepEqual(
		{ installed: installed(p), calls: manager.calls() },
		{
			// The project's environment holds no proxy name, so the services carry none (R-056).
			installed: [...sweepUnits(PACKAGE_ROOT, []), ...usageUnits(PACKAGE_ROOT, [])].map((unit) => renderUnit(unit)),
			calls: [`systemd-analyze --user verify ${paths.join(" ")}`, "systemctl --user daemon-reload", ...ENABLES],
		},
	);
	assert.deepEqual(outputText(run).trim().split("\n"), [
		`${NAMED} written in ${unitFolder(p)} and verified; reloaded`,
		"limen-sweep.timer enabled: the sweep runs every minute",
		"limen-usage.timer enabled: the usage endpoint is read every 2 minutes",
	]);
});

// A-024: the install is idempotent; it reloads and enables again, which a run that failed there left undone.
test("--install run again writes and verifies nothing, and reloads the user manager and enables both timers as before", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	const before = { units: installed(p), calls: manager.calls().length };
	const again = sweep(p, ["--install"], { env: manager.env });
	assert.equal(again.status, 0, again.stderr);
	assert.deepEqual(
		{ units: installed(p), calls: manager.calls().slice(before.calls) },
		{ units: before.units, calls: ["systemctl --user daemon-reload", ...ENABLES] },
	);
	assert.ok(outputText(again).includes(`${NAMED} unchanged in ${unitFolder(p)}; reloaded\n`), outputText(again));
});

// R-059 Migration: a seat installed before the usage units came gets them from the install it runs again.
test("--install on a seat that holds only the sweep's units adds the usage poll's, keeps the sweep's and enables both timers", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const sweepOnly = sweepUnits(PACKAGE_ROOT, []);
	mkdirSync(unitFolder(p), { recursive: true });
	for (const unit of sweepOnly) {
		writeFileSync(join(unitFolder(p), unit.file), renderUnit(unit));
	}
	const run = sweep(p, ["--install"], { env: manager.env });
	assert.deepEqual(
		[run.status, installed(p), manager.calls().slice(-2)],
		[0, [...sweepOnly, ...usageUnits(PACKAGE_ROOT, [])].map((unit) => renderUnit(unit)), ENABLES],
		run.stderr,
	);
});

// A-025 (R-128): the PATH of the shell the agents' account installs from may put the account's own folders first,
// where a job the sweep resumes would find a program the account can replace; the service holds the declared PATH of
// root's folders, so an install from another PATH writes nothing.
test("--install from any PATH writes the declared PATH into the service, and an install from another PATH writes nothing", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const own = join(p.parent, "home", ".local", "bin");
	const first = sweep(p, ["--install"], { env: { ...manager.env, PATH: `${own}:${manager.env.PATH}` } });
	assert.equal(first.status, 0, first.stderr);
	const units = installed(p);
	const again = sweep(p, ["--install"], { env: manager.env });
	assert.equal(again.status, 0, again.stderr);
	assert.deepEqual(
		{
			path: units[0]?.split("\n").filter((line) => line.startsWith('Environment="PATH=')),
			kept: installed(p),
			said: outputText(again).includes(`${NAMED} unchanged in ${unitFolder(p)}; reloaded\n`),
		},
		{ path: [`Environment="PATH=${SWEEP_PATH}"`], kept: units, said: true },
	);
});

// D-175, R-056: once the egress rule is in place the agents' account reaches the network only through the proxy its
// profile names, so the install copies those names from the shell it runs in, as it copies the PATH.
test("--install writes each proxy name of the shell it runs from into both services, and an install without them writes none", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const proxy = { HTTPS_PROXY: "http://127.0.0.1:3128", NO_PROXY: "127.0.0.1,localhost", NODE_USE_ENV_PROXY: "1" };
	const environment = (text: string | undefined) =>
		(text ?? "").split("\n").filter((line) => line.startsWith("Environment=") && !line.includes('"PATH='));
	const run = sweep(p, ["--install"], { env: { ...manager.env, ...proxy } });
	assert.equal(run.status, 0, run.stderr);
	const [service, , usage] = installed(p);
	const lines = Object.entries(proxy).map(([name, value]) => `Environment="${name}=${value}"`);
	const without = sweep(p, ["--install"], { env: manager.env });
	assert.equal(without.status, 0, without.stderr);
	const [plainService, , plainUsage] = installed(p);
	assert.deepEqual(
		[environment(service), environment(usage), environment(plainService), environment(plainUsage)],
		[lines, lines, [], []],
	);
});

test("NO_LINGER: --install on an account that does not linger exits 4, names loginctl enable-linger and writes no unit", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const run = sweep(p, ["--install"], { env: { ...manager.env, LIMEN_LINGER_DIR: join(p.parent, "no-linger") } });
	assert.deepEqual(
		[run.status, readOutcome(run), installed(p), manager.calls()],
		[
			4,
			{ class: "environment", code: "NO_LINGER", next: "limen seat sweep --install" },
			UNITS.map(() => undefined),
			[],
		],
		run.stderr,
	);
	assert.ok(outputText(run).includes(`as root, run loginctl enable-linger ${userInfo().username}`), run.stderr);
});

// T-42: an install inside a job's scope would make a lasting timer of an agent's, so it refuses as the run does.
test("SWEEP_IN_JOB: --install in a job's scope exits 1 before any write and asks the user manager nothing", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const inside = fakeCgroup(jobScope("2026-11-24-runner-5e6f7a8b"));
	const before = snapshot(p.root, SEAT);
	const run = sweep(p, ["--install"], { env: { ...manager.env, LIMEN_CGROUP: inside } });
	assert.deepEqual(
		[run.status, readOutcome(run), installed(p), manager.calls()],
		[1, { class: "refused", code: "SWEEP_IN_JOB", next: null }, UNITS.map(() => undefined), []],
		run.stderr,
	);
	assert.deepEqual(snapshot(p.root, SEAT), before);
});

test("--install whose verification fails puts the earlier units back, exits 4 naming the verification, and enables nothing", async (t) => {
	const p = await fresh(t);
	mkdirSync(unitFolder(p), { recursive: true });
	writeFileSync(join(unitFolder(p), "limen-sweep.service"), "# an earlier unit\n");
	const manager = userManager(p, { verify: 1 });
	const run = sweep(p, ["--install"], { env: manager.env });
	assert.deepEqual(
		[run.status, readOutcome(run).code, installed(p), manager.calls().filter((call) => call.startsWith("systemctl"))],
		[4, "UNITS_INVALID", ["# an earlier unit\n", undefined, undefined, undefined], []],
		run.stderr,
	);
	assert.ok(
		outputText(run).includes(
			`systemd-analyze --user verify failed for ${NAMED}: bad unit; the units are back as they were`,
		),
		outputText(run),
	);
});

test("--uninstall disables both timers at once, removes the four units and reloads the user manager", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	const after = manager.calls().length;
	const run = sweep(p, ["--uninstall"], { env: manager.env });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[installed(p), manager.calls().slice(after), outputText(run).trim()],
		[
			UNITS.map(() => undefined),
			[...DISABLES, "systemctl --user daemon-reload"],
			`removed ${NAMED} from ${unitFolder(p)}; limen-sweep.timer and limen-usage.timer are not active; reloaded`,
		],
	);
});

// R-059: a seat installed before the usage units came holds no usage timer, whose disable then fails as systemd's does.
test("--uninstall on a seat that holds only the sweep's units removes them, and the failed disable of the absent usage timer stops nothing", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	mkdirSync(unitFolder(p), { recursive: true });
	for (const unit of sweepUnits(PACKAGE_ROOT, [])) {
		writeFileSync(join(unitFolder(p), unit.file), renderUnit(unit));
	}
	const run = sweep(p, ["--uninstall"], { env: manager.env });
	assert.deepEqual(
		[run.status, installed(p), manager.calls()],
		[0, UNITS.map(() => undefined), [...DISABLES, "systemctl --user daemon-reload"]],
		run.stderr,
	);
});

// T-38 (3), review round 2, note 11: a second removal found no file and returned before the reload the first one
// missed.
test("--uninstall run again after one whose reload failed disables both timers and reloads the user manager, with no unit left", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	manager.failNextReload();
	const after = manager.calls().length;
	const first = sweep(p, ["--uninstall"], { env: manager.env });
	const between = manager.calls().length;
	const second = sweep(p, ["--uninstall"], { env: manager.env });
	assert.deepEqual(
		[first.status, readOutcome(first).code, installed(p), second.status, manager.calls().slice(between)],
		[4, "USER_MANAGER_FAILED", UNITS.map(() => undefined), 0, [...DISABLES, "systemctl --user daemon-reload"]],
		`${first.stderr}${second.stderr}`,
	);
	assert.equal(manager.calls().slice(after, between).at(-1), "systemctl --user daemon-reload");
});

// R-032 (f), R-059: --status prints what `limen status` prints of the sweep and of the usage poll; R-060: then the
// report of foreign work, which no run has written here.
test("--status says both timers are active once they run, and before that names the install for each, as limen status does", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	const before = sweep(p, ["--status"], { env: manager.env });
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	const active = sweep(p, ["--status"], { env: manager.env });
	assert.deepEqual(
		[before.status, outputText(before).trim().split("\n"), active.status, outputText(active).trim().split("\n")],
		[
			0,
			[
				"Sweep not working (1); no dead job is finalized until each is fixed:",
				"  limen-sweep.timer is not active; on the agents' account, install the sweep:",
				"    limen seat sweep --install",
				"Usage not read (1); a job stopped with no reset time waits for the hourly rule until each is fixed:",
				"  limen-usage.timer is not active; on the agents' account, install the sweep:",
				"    limen seat sweep --install",
				NO_REPORT,
			],
			0,
			["limen-sweep.timer is active", "limen-usage.timer is active", NO_REPORT],
		],
	);
});

/** The line of `--status` before any run wrote the report of foreign work. */
const NO_REPORT = "No report of foreign work yet; the next run of the sweep writes it";

/** The project's file of `name`, which the tests' crontab or atq prints, and the log of its calls beside it. */
const scheduleFile = (p: TestProject, name: "crontab" | "atq") => join(p.parent, name);
/** The calls of the tests' crontab or atq, one per line, as their words. */
function scheduleCalls(p: TestProject, name: "crontab" | "atq"): string[] {
	const log = `${scheduleFile(p, name)}.log`;
	return existsSync(log) ? readFileSync(log, "utf8").split("\n").slice(0, -1) : [];
}

/** A user timer of each name in `units` for the tests' systemctl, which lists them as loaded. */
function userTimers(p: TestProject, units: readonly string[]): string {
	const path = join(p.env.LIMEN_CGROUP_ROOT ?? "", "user-timers");
	writeFileSync(path, `${units.join("\n")}\n`);
	return path;
}

/** The report of foreign work that the project's last run wrote, read through its module. */
async function report(p: TestProject): Promise<ForeignWork> {
	const read = await readForeignWork(foreignWorkFile(join(p.parent, ".limen")));
	assert.ok(read !== undefined && !(read instanceof LimenError), `the report: ${String(read)}`);
	return read;
}

/** The project's process tree (LIMEN_PROC_ROOT), into which `treeProcess` writes the account's processes. */
const projectTree = (p: TestProject) => p.env.LIMEN_PROC_ROOT ?? "";

/** Writes the registration of the coordinator of the project at `root`, whose process is `owner`. */
function registered(root: string, owner: { readonly pid: number; readonly born?: string; readonly bootId?: string }) {
	const registration = { root, ...owner, startedAt: new Date().toISOString() };
	writeFileSync(registrationFile(root), `${JSON.stringify(registration)}\n`);
}

// T-42: the timers, crontab entries and `at` jobs on the agents' account that Limen did not create, in the report file
// of its Limen home, rewritten at every run.
test("the sweep reports each user timer but Limen's two, each crontab entry and each at job in the report of its Limen home", async (t) => {
	const p = await fresh(t);
	userTimers(p, ["limen-sweep.timer", "limen-usage.timer", "backup.timer"]);
	writeFileSync(scheduleFile(p, "crontab"), "# m h dom mon dow command\n\n*/5 * * * * /home/agents/run.sh\n");
	writeFileSync(scheduleFile(p, "atq"), "3\tWed Dec  2 12:00:00 2026 a agents\n");
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	const { timers, crontab, atJobs, engines, unread } = await report(p);
	assert.deepEqual(
		{ timers, crontab, atJobs, engines, unread },
		{
			timers: ["backup.timer"],
			crontab: ["*/5 * * * * /home/agents/run.sh"],
			atJobs: ["3\tWed Dec  2 12:00:00 2026 a agents"],
			engines: [],
			unread: [],
		},
	);
});

// R-060 Change 2: the run's own output counts the foreign work it found, by kind, and names the command that lists it,
// so the journal of the sweep's timer shows that there is some without the report.
test("a run that finds foreign work says in one line how many timers, crontab entries, at jobs and engines, and names limen seat sweep --status", async (t) => {
	const p = await fresh(t);
	userTimers(p, ["limen-sweep.timer", "backup.timer", "cleanup.timer"]);
	writeFileSync(scheduleFile(p, "crontab"), "*/5 * * * * /home/agents/run.sh\n@daily /home/agents/clean.sh\n");
	treeProcess(projectTree(p), 103, ["pi", "--mode", "json"], SESSION);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		outputText(run)
			.split("\n")
			.filter((line) => line.startsWith("found foreign work")),
		["found foreign work: 2 timers, 2 crontab entries, 0 at jobs and 1 engine; limen seat sweep --status lists it"],
	);
});

// T-42, A-029: the report deletes nothing; a timer, a crontab entry and an `at` job made by hand stay, and each run
// reports them again.
test("a second run reports the same timer, crontab entry and at job again, and the sweep only listed them", async (t) => {
	const p = await fresh(t);
	const timers = userTimers(p, ["backup.timer"]);
	writeFileSync(scheduleFile(p, "crontab"), "*/5 * * * * /home/agents/run.sh\n");
	writeFileSync(scheduleFile(p, "atq"), "3\tWed Dec  2 12:00:00 2026 a agents\n");
	const files = [timers, scheduleFile(p, "crontab"), scheduleFile(p, "atq")];
	const before = files.map((path) => readFileSync(path, "utf8"));
	assert.equal(sweep(p).status, 0);
	const first = await report(p);
	const again = sweep(p);
	assert.equal(again.status, 0, again.stderr);
	const second = await report(p);
	assert.deepEqual(
		{
			found: [second.timers, second.crontab, second.atJobs],
			files: files.map((path) => readFileSync(path, "utf8")),
			calls: [scheduleCalls(p, "crontab"), scheduleCalls(p, "atq"), scopeCalls(p, "systemctl")],
		},
		{
			found: [first.timers, first.crontab, first.atJobs],
			files: before,
			calls: [["-l", "-l"], ["", ""], []],
		},
	);
});

// A-029, R-060 Decision 5: an engine counts as Limen's in a job's scope or in the scope of a coordinator whose
// registration is live (`liveRegistration`); any other one is reported with its pid, its start time and its command.
test("the sweep reports each engine in no job's scope and in no live coordinator's scope, and no engine in either", async (t) => {
	const p = await fresh(t);
	const other = await secondProject(p);
	registered(p.root, await ownIdentity());
	registered(other, { pid: 2_147_483_646, born: "1" });
	const tree = projectTree(p);
	treeProcess(tree, 101, [process.execPath, p.pi, "--mode", "json"], fakeCgroup(jobScope("2026-11-24-work-1a2b3c4d")));
	treeProcess(tree, 102, ["claude", "--print"], fakeCgroup(coordinatorScope(coordinatorId(p.root))));
	treeProcess(tree, 103, ["pi", "--mode", "json"], SESSION);
	treeProcess(tree, 104, ["claude"], fakeCgroup(coordinatorScope(coordinatorId(other))));
	treeProcess(tree, 105, ["bash", "-l"], SESSION);
	const run = sweep(p);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual((await report(p)).engines, [
		{ pid: 103, engine: "pi", born: BORN, startedAt: STARTED_AT, command: "pi --mode json" },
		{ pid: 104, engine: "claude", born: BORN, startedAt: STARTED_AT, command: "claude" },
	]);
});

// T-01: a listing that fails is named in the report and in the run's failure, and the other listings are still
// reported.
test("FOREIGN_LISTING_FAILED: a crontab that cannot be listed is named in the report, the run exits 4, and the timers are still reported", async (t) => {
	const p = await fresh(t);
	userTimers(p, ["backup.timer"]);
	const failing = join(p.parent, "failing-crontab");
	mkdirSync(failing);
	writeFileSync(join(failing, "crontab"), '#!/bin/sh\necho "crontab: cannot open the spool" >&2\nexit 2\n', {
		mode: 0o755,
	});
	const run = sweep(p, [], { env: { PATH: `${failing}:${p.env.PATH}` } });
	const { timers, unread } = await report(p);
	assert.deepEqual(
		[run.status, readOutcome(run), timers, unread],
		[
			4,
			{ class: "environment", code: "FOREIGN_LISTING_FAILED", next: "limen seat sweep" },
			["backup.timer"],
			["the crontab: crontab: cannot open the spool"],
		],
		run.stderr,
	);
});

// R-060 Change 2: `--status` shows the report the last run wrote, every line within T-10's 100 characters.
test("--status prints the foreign work of the last run's report after the timers' lines, each line within 100 characters", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	userTimers(p, ["backup.timer"]);
	writeFileSync(scheduleFile(p, "crontab"), `*/5 * * * * /home/agents/${"long/".repeat(30)}run.sh\n`);
	treeProcess(projectTree(p), 103, ["pi", "--mode", "json"], SESSION);
	assert.equal(sweep(p, [], { env: manager.env }).status, 0);
	const { at } = await report(p);
	const lines = outputText(sweep(p, ["--status"], { env: manager.env }))
		.trim()
		.split("\n");
	const long = `  crontab entry: */5 * * * * /home/agents/${"long/".repeat(30)}run.sh`;
	assert.deepEqual(lines, [
		"limen-sweep.timer is active",
		"limen-usage.timer is active",
		`Foreign work (3) found at ${at}; Limen stops and removes none of it:`,
		"  timer backup.timer",
		`${long.slice(0, 99)}…`,
		`  pi engine, pid 103, started ${STARTED_AT}: pi --mode json`,
	]);
});

// T-01, T-27 (2): a report that does not read is the environment's failure, named after the timers' lines.
test("BAD_DATA: --status with a report that does not read prints the timers' lines, then exits 4 naming the file", async (t) => {
	const p = await fresh(t);
	const manager = userManager(p);
	assert.equal(sweep(p, ["--install"], { env: manager.env }).status, 0);
	const path = foreignWorkFile(join(p.parent, ".limen"));
	writeFileSync(path, "not json\n");
	const run = sweep(p, ["--status"], { env: manager.env });
	assert.deepEqual(
		[run.status, readOutcome(run), run.stdout.split("\n").slice(0, 2), run.stderr.includes(`${path}: expected JSON`)],
		[
			4,
			{ class: "environment", code: "BAD_DATA", next: null },
			["limen-sweep.timer is active", "limen-usage.timer is active"],
			true,
		],
		run.stderr,
	);
});

// T-18: the seat's commands are a group, and since R-085 the name before it is an unknown command, which sweeps
// nothing.
test("UNKNOWN_COMMAND: limen sweep, the name before limen seat sweep, exits 2 and sweeps nothing", async (t) => {
	const p = await fresh(t);
	await deadJob(join(p.root, ".limen", "jobs"), "2026-11-24-dead-1a2b3c4d");
	const before = snapshot(p.root, SEAT);
	const run = limen(p, ["sweep", "--install"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0]],
		[2, { class: "usage", code: "UNKNOWN_COMMAND", next: "limen --help" }, 'unknown command "sweep"'],
	);
	assert.deepEqual(snapshot(p.root, SEAT), before);
});

// The daily prune and retire and the reaper on a test project of each test, through the real bin/limen: a dead or
// finished job is cleaned up; live and unlanded work stay.
const WAKE = fileURLToPath(new URL("../../hook/wake.ts", import.meta.url));
/** The session of the coordinator that a test starts with the real wake hook. */
const COORDINATOR_SESSION = "sweep-coordinator";

/** Alive and not a zombie: a zombie answers kill(pid, 0) but has already exited. */
const alive = (pid: number) =>
	/^[^Z]/.test(spawnSync("ps", ["-o", "stat=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim());
const wakes = (dir: string, id: string) =>
	engineEvents(dir).filter((entry) => entry.event !== "notify" && entry.text?.includes(id)).length;
/** How long a process that got SIGKILL may take to exit: milliseconds, so the bound only ends a wait for a live one. */
const ORPHAN_EXIT_MS = 5_000;
/**
 * The processes of `pids` still alive once each is dead or `boundMs` passed. An exit raises no file event, so `within`
 * reads them again each second, and at each file event below `dir`, a folder of the project that the test watches.
 */
async function survivors(dir: string, pids: readonly number[], boundMs: number): Promise<number[]> {
	await within(dir, () => !pids.some(alive), boundMs);
	return pids.filter(alive);
}

/**
 * `limen seat sweep` with the daily steps of the test project due, as on its first run of a day: the project's stamp
 * of its last daily steps is removed first (R-101). The reap's confirmation is shortened to 1 ms.
 */
async function dailySweep(p: TestProject): Promise<Run> {
	await rm(stampOf(p), { force: true });
	return sweep(p);
}
/** The lines of a sweep's daily prune and retire: each removal, move to the archive, kept worktree and retire. */
const dailyLines = (run: Run) =>
	run.stdout.split("\n").filter((line) => /^(?:kept|pruned|archived|retired) /.test(line));

test("spawn returns before --prepare; the daily prune keeps live, nested, starting and unlanded work, drops and explains the rest", async (t) => {
	const p = await fresh(t);
	// Spawn returns while its job's --prepare still waits on a FIFO.
	const gate = join(p.parent, "prepare-gate"),
		prepared = join(p.parent, "prepared");
	execFileSync("mkfifo", [gate]);
	const half = spawnJob(p, "say half", ["--prepare", `pwd > ${prepared}; read -r go < ${gate}`]);
	await until(p.parent, () => existsSync(prepared) && readFileSync(prepared, "utf8").endsWith("\n"), t.signal);
	const halfTree = readFileSync(prepared, "utf8").trim();
	const lost = spawnJob(p, "say lost", ["--prepare", 'rm -rf "$PWD"']);
	assert.equal(waitJob(p, lost), "failed");
	assert.ok(jobFile(p, lost, "log").includes(`failed: worktree ${jobRecord(p, lost)?.worktree} `));
	const live = spawnJob(p, "block");
	await until(jobDir(p, live), () => existsSync(join(jobDir(p, live), "fake-blocked-1")), t.signal);
	const liveTree = jobRecord(p, live)?.worktree ?? "";
	// Another checkout (the live job's worktree) runs its own job; its worktree nests inside this project's worktree
	// root.
	assert.equal(limen(p, ["init"], { cwd: liveTree }).status, 0);
	// That project's prompts read its own published copy (R-133).
	await republish(liveTree, p.env.LIMEN_COPY_ROOT);
	const nested = spawnJob(p, "block", [], { cwd: liveTree });
	const nestedDir = join(liveTree, ".limen/jobs", nested);
	const nestedTree = jobRecord(p, nested, { cwd: liveTree })?.worktree ?? "";
	await until(nestedDir, () => existsSync(join(nestedDir, "fake-blocked-1")), t.signal);
	// Two done jobs with a commit each, spawned last: a worker spawn refuses while a finished job holds unlanded work.
	const landed = spawnJob(p, "commit");
	assert.equal(waitJob(p, landed), "done");
	const landedBranch = jobRecord(p, landed)?.branch ?? "";
	git(p.root, "merge", "-q", "--no-edit", landedBranch);
	const unmerged = spawnJob(p, "commit");
	assert.equal(waitJob(p, unmerged), "done");
	// Records with a worktree that never started, their spawner alive (this test) or long gone. A running job whose
	// wrapper is gone is the sweep's reap's, which runs before the daily prune: that order has its own test
	// above (R-101 review round 1, F2).
	const [stale, starting] = ["2000-01-stale-aaaaaaaa", "2000-01-starting-aaaaaaaa"];
	for (const id of [stale, starting]) {
		await writeRecord(jobDir(p, id), {
			state: "starting",
			startedAt: "2000-01-01T00:00:00.000Z",
			spawnerPid: id === starting ? process.pid : null,
			worktree: join(halfTree, "..", id),
		});
		git(p.root, "worktree", "add", "-q", "--detach", join(halfTree, "..", id), "HEAD");
	}
	git(p.root, "worktree", "add", "-q", "--detach", join(liveTree, "tmp/scratch"), "HEAD"); // the live job's own

	const pruned = await dailySweep(p);
	assert.equal(pruned.status, 0, pruned.stderr);
	// D-097 (4) (d): the record that never started moves to the job archive, and its clean worktree goes.
	const archived = join(p.root, ".limen", "archive", "2000-01", stale);
	assert.ok(
		dailyLines(pruned).includes(
			`archived ${jobDir(p, stale)} to ${archived} (job ${stale}): its record never started and its spawner is gone`,
		),
		pruned.stdout,
	);
	assert.match(pruned.stdout, new RegExp(`pruned .*/${stale} \\(job ${stale}\\): its record never started`));
	for (const dropped of [jobRecord(p, landed)?.worktree ?? "", jobDir(p, stale)]) {
		assert.ok(!existsSync(dropped), `prune kept ${dropped}`);
	}
	assert.ok(existsSync(join(archived, "record.json")), "the record that never started is in the job archive");
	// A-001: the done job whose branch holds a commit outside HEAD keeps its worktree, and prune says why.
	const unmergedTree = jobRecord(p, unmerged)?.worktree ?? "";
	assert.ok(pruned.stdout.includes(`kept ${unmergedTree} (job ${unmerged}): unlanded work\n`), pruned.stdout);
	const others = [join(halfTree, "..", starting), join(liveTree, "tmp/scratch")];
	for (const kept of [liveTree, nestedTree, halfTree, jobDir(p, half), nestedDir, unmergedTree, ...others]) {
		assert.ok(existsSync(kept), `prune removed ${kept}`);
	}
	// The daily retire of the same run keeps the hand-merged job, which holds no `landed` marker: that is the A-002 test
	// of the daily retire above (R-101 review round 1, F2).

	// R-242: opened to read and write, the FIFO opens at once, where a write-only open waits for a reader with no bound,
	// so a dead --prepare fails the wait below instead of holding the test; kept open until the job ended, it holds the
	// line for a --prepare that opens it late.
	const opened = await open(gate, "r+");
	try {
		await opened.write("go\n");
		assert.equal(waitJob(p, half), "done");
	} finally {
		await opened.close();
	}
	await release(nestedDir, t.signal);
	assert.equal(waitJob(p, nested, { cwd: liveTree }), "done");
	await release(jobDir(p, live), t.signal);
	assert.equal(waitJob(p, live), "done");
});

// A-001's experiment: before R-030 prune moved this worktree out of reach and deleted it, the file with it.
test("prune keeps the worktree of a failed job that holds an untracked file and says why", async (t) => {
	const own = await testProject();
	t.after(() => own.cleanup());
	const failed = spawnJob(own, "say partial\nfail 3");
	assert.equal(waitJob(own, failed), "failed");
	const tree = jobRecord(own, failed)?.worktree ?? "";
	await writeFile(join(tree, "wip.txt"), "half-done edit\n");
	const pruned = await dailySweep(own);
	assert.equal(pruned.status, 0, pruned.stderr);
	assert.deepEqual(
		[dailyLines(pruned), readFileSync(join(tree, "wip.txt"), "utf8")],
		[[`kept ${tree} (job ${failed}): unlanded work`], "half-done edit\n"],
	);
});

// Before R-030 the retire deleted this landed branch, the worktree that held it and the job's record.
test("the daily retire keeps the record, branch and worktree of a landed job whose worktree holds an untracked file", async (t) => {
	const own = await testProject();
	t.after(() => own.cleanup());
	const done = spawnJob(own, "commit");
	assert.equal(waitJob(own, done), "done");
	const [branch, worktree] = [jobRecord(own, done)?.branch ?? "", jobRecord(own, done)?.worktree ?? ""];
	git(own.root, "merge", "-q", "--no-edit", branch);
	await writeFile(join(worktree, "notes.txt"), "a note the job left\n");
	const retired = await dailySweep(own);
	assert.equal(retired.status, 0, retired.stderr);
	const branches = git(own.root, "for-each-ref", "--format=%(refname:short)", `refs/heads/${branch}`);
	assert.deepEqual(
		[existsSync(jobDir(own, done)), branches, readFileSync(join(worktree, "notes.txt"), "utf8")],
		[true, branch, "a note the job left\n"],
	);
	assert.ok(retired.stdout.includes(`kept ${worktree} (job ${done}): unlanded work\n`), retired.stdout);
});

// Review round 1, F2: before the fix prune decided parents first, so the clean worktree went with the registered
// worktree in its ignored `.limen/` and the untracked file there.
test("prune keeps a clean finished worktree that holds a registered worktree with an untracked file, and keeps both", async (t) => {
	const own = await testProject();
	t.after(() => own.cleanup());
	const done = spawnJob(own, "say clean");
	assert.equal(waitJob(own, done), "done");
	const worktree = jobRecord(own, done)?.worktree ?? "";
	const inner = join(worktree, ".limen/inner");
	git(own.root, "worktree", "add", "-q", "--detach", inner, "HEAD");
	await writeFile(join(inner, "wip.txt"), "half-done edit\n");
	const pruned = await dailySweep(own);
	assert.equal(pruned.status, 0, pruned.stderr);
	assert.deepEqual(
		[dailyLines(pruned), readFileSync(join(inner, "wip.txt"), "utf8")],
		[
			[
				`kept ${worktree} (job ${done}): it holds the registered worktree ${inner}`,
				`kept ${inner} (job none): unlanded work`,
			],
			"half-done edit\n",
		],
	);
});

// Review round 2, G3: before the fix the line said `unlanded work` of a clean worktree kept only for the worktree below it.
test("prune names the registered worktree below as the cause when it keeps a clean worktree only for it", async (t) => {
	const own = await testProject();
	t.after(() => own.cleanup());
	const done = spawnJob(own, "say clean");
	assert.equal(waitJob(own, done), "done");
	const worktree = jobRecord(own, done)?.worktree ?? "";
	// A locked worktree is no candidate of prune, so it stays, and the clean one around it with it.
	const inner = join(worktree, ".limen/inner");
	git(own.root, "worktree", "add", "-q", "--detach", inner, "HEAD");
	git(own.root, "worktree", "lock", inner);
	const pruned = await dailySweep(own);
	assert.equal(pruned.status, 0, pruned.stderr);
	assert.deepEqual(dailyLines(pruned), [`kept ${worktree} (job ${done}): it holds the registered worktree ${inner}`]);
});

// Review round 2, G2: before the fix a held worktree inside another held one stayed without a line of its own.
test("prune names a dirty worktree inside another dirty one with a kept line of its own", async (t) => {
	const own = await testProject();
	t.after(() => own.cleanup());
	const done = spawnJob(own, "say clean");
	assert.equal(waitJob(own, done), "done");
	const worktree = jobRecord(own, done)?.worktree ?? "";
	await writeFile(join(worktree, "notes.txt"), "a note the job left\n");
	const inner = join(worktree, "inner");
	git(own.root, "worktree", "add", "-q", "--detach", inner, "HEAD");
	await writeFile(join(inner, "wip.txt"), "half-done edit\n");
	const pruned = await dailySweep(own);
	assert.equal(pruned.status, 0, pruned.stderr);
	assert.deepEqual(dailyLines(pruned), [
		`kept ${worktree} (job ${done}): unlanded work`,
		`kept ${inner} (job none): unlanded work`,
	]);
});

// A-029: the fake engine's `orphan` starts a child in a process group of its own, as `setsid` does, which no signal of
// the job's group reaches; only the end of the job's systemd user scope, at every terminal transition, does. A-005: the
// reaper ends that scope, the engine in it, before it writes `failed`, and the failure names what it checked.
test("a killed wrapper is reaped at once, its engine dead; the orphan of a job that ends, is stopped or is reaped is dead after its end; each wakes the coordinator once", async (t) => {
	const p = await fresh(t);
	// A coordinator session this test starts is this process's child, so its hook is the registered coordinator's.
	await registerThisProcess(p.root);
	const jobs = join(p.root, ".limen", "jobs");
	const env = { PI_SESSION_ID: COORDINATOR_SESSION };
	const killed = spawnJob(p, "orphan\nblock", [], { env });
	await until(jobDir(p, killed), () => existsSync(join(jobDir(p, killed), "fake-blocked-1")), t.signal);
	const pid = jobRecord(p, killed)?.identity?.pid ?? 0;
	assert.ok(pid > 0, "the wrapper recorded its pid");
	const engines = engineEvents(jobDir(p, killed)).flatMap((entry) => (entry.event === "pid" ? [entry.pid ?? 0] : []));
	assert.equal(engines.length, 1, "the engine recorded its pid");
	process.kill(pid, "SIGKILL");
	// A young job: only the product's dead-pid confirmation window applies, never the startup grace. The seat sweep is the
	// one reaper (R-032).
	const swept = limen(p, ["seat", "sweep"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.deepEqual([swept.status, jobState(p, killed)], [0, "failed"], swept.stderr);
	const scope = jobRecord(p, killed)?.scope?.unit;
	assert.deepEqual(jobRecord(p, killed)?.failure, {
		kind: "reaped",
		detail: `process group gone: wrapper ${pid} is not running; scope ${scope} ended after TERM`,
		resetAt: null,
	});
	assert.deepEqual(await survivors(jobs, engines, ORPHAN_EXIT_MS), [], "the reaped job's engine is dead");

	const stopped = spawnJob(p, "orphan\nblock", [], { env });
	await until(jobDir(p, stopped), () => existsSync(join(jobDir(p, stopped), "fake-blocked-1")), t.signal);
	assert.ok(alive(Number(jobFile(p, stopped, "fake-orphan"))), "the orphan left the job's process group and runs");
	const stop = limen(p, ["stop", stopped, "the test stops it"]);
	assert.deepEqual([stop.status, jobState(p, stopped)], [0, "stopped"], stop.stderr);

	const ended = spawnJob(p, "orphan", [], { env });
	assert.equal(waitJob(p, ended), "done");
	const orphans = [killed, stopped, ended].map((id) => Number(jobFile(p, id, "fake-orphan")));
	assert.deepEqual(await survivors(jobs, orphans, ORPHAN_EXIT_MS), [], "every orphan is dead after its job's end");

	const coordinator = join(p.parent, "coordinator");
	await mkdir(coordinator);
	await writeFile(join(coordinator, "task.md"), "block\n");
	const session = spawn(
		p.pi,
		["--extension", WAKE, "--session-dir", join(coordinator, "session"), `@${join(coordinator, "task.md")}`],
		{ cwd: p.root, env: { ...p.env, ...env }, stdio: "ignore" },
	);
	// A later job's wake orders the count: a duplicate for any earlier job would have arrived before it.
	const last = spawnJob(p, "say last", [], { env });
	assert.equal(waitJob(p, last), "done");
	await until(coordinator, () => wakes(coordinator, last) > 0, t.signal);
	assert.deepEqual(
		[killed, stopped, ended].map((id) => wakes(coordinator, id)),
		[1, 1, 1],
	);
	const exited = once(session, "exit", { signal: t.signal });
	await release(coordinator, t.signal);
	await exited;
});
