// `limen status` lists the leftover files of cut features in the project it reports on, the Limen variables of its
// environment that it no longer reads or reads only until a ticket, names a running job's note and its silence (T-10),
// lists a done job as a candidate whatever its older record's open checks, the open questions to the owner (R-068),
// those `limen migrate` opens for the questions of older tickets and the open escalations among them (R-075, R-178),
// the active owner decisions (R-072), the
// finished jobs whose unlanded work makes a worker spawn refuse (A-001) and the branches of abandoned work (A-002),
// names a missing published copy (R-133), warns when the alerts do not run (A-066), names a hook's refusal in a
// coordinator's process (T-32 (4)), shows a dead job without
// ending it (T-04), and names the jobs the seat sweep cannot end, a sweep that does not run (R-032), a usage poll
// that does not run (R-059) and a hook on main that is missing, out of date or not Limen's (R-156); with --ticket it
// lists only the jobs whose record names that ticket (R-067); every line within 100 characters by one wrap, an
// abandoned job off the candidates with its label on its branch's line, the project's root in a job's worktree, a
// head part it cannot read named and the rest printed, and a refused question file (R-189); a Herdr agent list that does
// not read, and a workspace repository that is gone, each named on its line (R-238).
import assert from "node:assert/strict";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readlinkSync,
	rmSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { JobRecord } from "../../src/job/record.ts";
import { limitMilliseconds } from "../../src/limit-registry.ts";
import { platform } from "../../src/platform/platform.ts";
import { ownerParts } from "../../src/project/owner-view.ts";
import { COPY_FOLDER, copyLayout, treeName } from "../../src/project/published-copy.ts";
import { localDay } from "../../src/spec/lanes.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	commitWithBoard,
	editRecord,
	git,
	jobDir,
	jobRecord,
	limen,
	release,
	repository,
	republish,
	spawnJob,
	switchModules,
	type TestProject,
	TICKET,
	testProject,
	until,
	waitJob,
	workspaceTicket,
	writeRecord,
	writeRoutes,
} from "../test-project.ts";

const MANUAL_TEMPLATE = fileURLToPath(new URL("../../templates/manual.md", import.meta.url));
const ALERTS_TOOL = fileURLToPath(new URL("../../seat/alerts.ts", import.meta.url));
const HEADER = "Leftover files (1); check them, then run limen init --drop-leftovers:";
/** The header of the section of abandoned work's branches. */
const ABANDONED_HEADER = "Abandoned work (Limen keeps each branch until a person deletes it):";

/**
 * The lines of `text`, each with the lines the view's wrap put after it, 4 spaces deeper than its own indent, joined
 * back with a blank, as it was before the wrap (D-244 (10)). No part of `limen status` but `--all`'s rows indents an
 * item 4 spaces deeper than the line above it, so only a wrap's rest is.
 */
function unwrapped(text: string): string[] {
	const lines: string[] = [];
	let indent = -1;
	for (const line of text.split("\n")) {
		const own = /^ */.exec(line)?.[0].length ?? 0;
		if (lines.length > 0 && own === indent + 4 && own < line.length) {
			lines.push(`${lines.pop()} ${line.slice(own)}`);
		} else {
			lines.push(line);
			indent = own;
		}
	}
	return lines;
}

/**
 * The lines of `stdout`, unwrapped, from the one that starts with `header` up to the next line that is not indented
 * below it; none when no line starts with `header`.
 */
function joinedLines(stdout: string, header: string): string[] {
	const lines = unwrapped(stdout);
	const at = lines.findIndex((line) => line.startsWith(header));
	if (at < 0) {
		return [];
	}
	const end = lines.findIndex((line, index) => index > at && !line.startsWith("  "));
	return lines.slice(at, end < 0 ? undefined : end);
}

test("limen status lists an AGENTS.md identical to the package's coordinator manual as a leftover file before Older", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	copyFileSync(MANUAL_TEMPLATE, join(p.root, "AGENTS.md"));
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 3), [
		HEADER,
		"  AGENTS.md (identical copy of the package's templates/manual.md)",
		"Older: 0 records (limen status --all)",
	]);
});

// A-039: the register comes from the package alone, so a project's own copy, changed or not, is read by nothing.
test("limen status lists a changed .agents/limen/communication.md as a leftover of role texts from the package", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeFileSync(join(p.root, ".agents/limen/communication.md"), "# Communication\n\nThe project's own register.\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [
		HEADER,
		"  .agents/limen/communication.md (role texts from the package (R-040))",
	]);
});

test("limen status lists a .limen/finish-webhook.env left by the cut finish webhooks as a leftover file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeFileSync(join(p.root, ".limen/finish-webhook.env"), "a credential the cut feature left\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [HEADER, "  .limen/finish-webhook.env (finish webhooks (R-002))"]);
});

test("limen status lists a spec/linear.md left by the cut Linear mirror as a leftover file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeFileSync(join(p.root, "spec/linear.md"), "# Linear mirror\nTeam: T\nProject: P\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [HEADER, "  spec/linear.md (the Linear mirror (R-003))"]);
});

test("limen status lists a .omp/extensions/limen.ts left by the cut OMP engine as a leftover file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// A loader of the package hooks, as `limen init` copied it for OMP coordinators before the cut.
	mkdirSync(join(p.root, ".omp/extensions"), { recursive: true });
	writeFileSync(join(p.root, ".omp/extensions/limen.ts"), "export default async function limen() {}\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [HEADER, "  .omp/extensions/limen.ts (the OMP engine (R-004))"]);
});

// R-130: the start tool passes every coordinator hook by its absolute path, so a project's loader is read by nothing.
test("limen status lists a .pi/extensions/limen.ts left by the cut project stub as a leftover file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	mkdirSync(join(p.root, ".pi/extensions"), { recursive: true });
	writeFileSync(join(p.root, ".pi/extensions/limen.ts"), "export default async function limen() {}\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [HEADER, "  .pi/extensions/limen.ts (the project stub (R-130))"]);
});

test("limen status lists a .limen/planning-source left by the cut private planning as a leftover file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// The planning source that the removed `limen planning private` stored.
	writeFileSync(join(p.root, ".limen/planning-source"), "private\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(HEADER), run.stdout);
	const at = lines.indexOf(HEADER);
	assert.deepEqual(lines.slice(at, at + 2), [HEADER, "  .limen/planning-source (private planning (R-006))"]);
});

// R-156: the map watch's hook is no leftover since the hook on main takes its place; limen migrate replaces it.
test("limen status lists the files the cut Picture viewer and map jobs left, and names the map watch's hook as an out-of-date hook on main", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// What `picture build`, `picture tick` and `picture watch on` wrote before the cut; the hook carries the watch's marker.
	writeFileSync(join(p.root, ".limen/picture/map.html"), "<!doctype html>\n");
	writeFileSync(join(p.root, ".limen/picture/job"), "2026-11-18-map-1a2b3c4d\n");
	writeFileSync(join(p.root, ".limen/picture/tick.lock"), "4242\n");
	writeFileSync(join(p.root, ".limen/picture-watch.log"), "2026-11-18T10:00:00Z refs/heads/main moved to 0123abc\n");
	mkdirSync(join(p.root, ".git/hooks"), { recursive: true });
	writeFileSync(
		join(p.root, ".git/hooks/reference-transaction"),
		'#!/bin/sh\n# limen picture watch {"branch":"main"}\nexit 0\n',
		{ mode: 0o755 },
	);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const header = "Leftover files (4); check them, then run limen init --drop-leftovers:";
	const lines = run.stdout.split("\n");
	assert.ok(lines.includes(header), run.stdout);
	const at = lines.indexOf(header);
	const hook = lines.indexOf("Hook on main out of date: .git/hooks/reference-transaction holds an older text");
	assert.deepEqual(
		[lines.slice(at, at + 5), lines.slice(hook, hook + 2)],
		[
			[
				header,
				"  .limen/picture-watch.log (the map jobs (R-007))",
				"  .limen/picture/job (the map jobs (R-007))",
				"  .limen/picture/map.html (the Picture viewer (R-007))",
				"  .limen/picture/tick.lock (the map jobs (R-007))",
			],
			["Hook on main out of date: .git/hooks/reference-transaction holds an older text", "  next: limen migrate"],
		],
	);
});

test("limen status lists no reference-transaction hook of the project's own as a leftover, and names it where the hook on main goes", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// The project's own hook: Limen did not write it, so it is never listed, dropped or replaced.
	mkdirSync(join(p.root, ".git/hooks"), { recursive: true });
	writeFileSync(join(p.root, ".git/hooks/reference-transaction"), "#!/bin/sh\n# the project's own hook\nexit 0\n", {
		mode: 0o755,
	});
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		run.stdout.split("\n").filter((line) => line.startsWith("Leftover files") || line.startsWith("Hook on main")),
		["Hook on main refused: .git/hooks/reference-transaction is a hook of the project's own"],
	);
	assert.ok(
		run.stdout.includes("\n  next: chain or move your own reference-transaction hook, then run limen migrate\n"),
		run.stdout,
	);
});

// R-156 Change 6: a Git project without the hook on main names it once, with the command that writes it.
test("limen status names a missing hook on main with limen migrate, and says nothing of one that is installed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const installed = limen(p, ["status"]).stdout;
	rmSync(join(p.root, ".git/hooks/reference-transaction"));
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Hook on main missing: .git/hooks/reference-transaction");
	assert.deepEqual(
		[installed.includes("Hook on main"), lines.slice(at, at + 2)],
		[false, ["Hook on main missing: .git/hooks/reference-transaction", "  next: limen migrate"]],
	);
});

// R-132 Decision 7: when Herdr's agent list failed, status listed the tabs that running jobs recorded as their origin,
// which no record names any more; it says that the list failed, on one line.
test("limen status says on one line under Coordinator tabs that Herdr's agent list failed, and lists no recorded origin tab", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const herdr = join(p.parent, "herdr");
	writeFileSync(herdr, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
	const origin = { tab: "w1:t1", pane: "w1:p1", session: null };
	await writeRecord(jobDir(p, "2026-11-30-older-1a2b3c4d"), { state: "running", label: "older", origin });
	const run = limen(p, ["status"], { env: { LIMEN_HERDR: herdr } });
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	const at = lines.indexOf("Coordinator tabs:");
	assert.deepEqual(
		[lines.slice(at + 1).filter((line) => line.startsWith("  ")), lines.filter((line) => /origin/i.test(line))],
		[["  unknown (Herdr's agent list failed: it exited 1)"], []],
		run.stdout,
	);
});

// T-27 (2): Herdr's agent list is data from outside, so a field of another type is named with its place; before, the
// agent with it left the list unseen.
test("limen status names under Coordinator tabs a Herdr agent list whose agent holds a field of another type, with its place", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const herdr = join(p.parent, "herdr");
	const list = JSON.stringify({ result: { agents: [{ cwd: 5, tab_id: "w1:t9" }] } });
	writeFileSync(herdr, `#!/bin/sh\necho '${list}'\n`, { mode: 0o755 });
	const run = limen(p, ["status"], { env: { LIMEN_HERDR: herdr } });
	assert.equal(run.status, 0, run.stderr);
	const lines = unwrapped(outputText(run));
	const at = lines.indexOf("Coordinator tabs:");
	assert.deepEqual(
		lines.slice(at + 1).filter((line) => line.startsWith("  ")),
		[
			"  unknown (Herdr's agent list does not read: herdr agent list: result.agents.0.cwd: expected null or a string, got 5)",
		],
		run.stdout,
	);
});

// R-237 Open point 3: a workspace repository that is gone is the environment's, with a code of its own, which the
// summary names on the job's line, where it named git's words for a folder that is not there.
test("limen status in a workspace names a finished job whose repository is gone with REPO_MISSING's words under Unconfirmed jobs", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const workspace = await madeWorkspace(p);
	const id = "2026-12-16-f001-worker-1a2b3c4d";
	const finishedAt = new Date().toISOString();
	const job = { role: "worker", ticket: TICKET, repo: "gone", state: "done", label: "gone repo", finishedAt } as const;
	await writeJob(workspace, id, job);
	const run = limen(p, ["status"], { cwd: workspace });
	assert.equal(run.status, 0, run.stderr);
	const lines = unwrapped(outputText(run)).filter((line) => line.startsWith(`  gone repo (${id}) · `));
	assert.equal(lines.length, 1, run.stdout);
	assert.match(
		lines[0] ?? "",
		/ · Git unknown: "gone" names no Git repository directly below the workspace \/\S+: \/\S+\/gone does not exist$/,
	);
});

// R-132 Decision 10 (F5): every job folder an older Limen made holds notify/subscribers, so status listed one leftover
// line per job folder.
test("limen status lists the subscriber folders of all job folders as one leftover line with their number", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	for (const id of ["2026-11-30-a-1a2b3c4d", "2026-11-30-b-2b3c4d5e", "2026-11-30-c-3c4d5e6f"]) {
		await writeRecord(jobDir(p, id), { state: "done", label: id });
		mkdirSync(join(jobDir(p, id), "notify", "subscribers"), { recursive: true });
	}
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith("Leftover files"));
	assert.deepEqual(lines.slice(at, at + 2), [
		"Leftover files (3); check them, then run limen init --drop-leftovers:",
		"  .limen/jobs/*/notify/subscribers (3 matches; per-session wake subscriptions (R-132))",
	]);
	assert.ok(!lines[at + 2]?.includes("notify/subscribers"), run.stdout);
});

/** Writes the research question's record `record` into the project at `root`, under its folder's name. */
function questionRecord(root: string, record: Readonly<Record<string, unknown>>): void {
	mkdirSync(join(root, ".limen", "research"), { recursive: true });
	writeFileSync(join(root, ".limen", "research", `${String(record.folder)}.json`), JSON.stringify(record));
}

// R-202 Change 7, B6 (i): an open question holds a slot until its judgment is filed, and a filing that failed is tried
// each minute, so the owner sees what is filed and why the next file waits.
test("limen status lists each open research question with the files filed and a pending filing's reason, and no ended one", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const base = {
		version: 1,
		question: "Q? https://example.org/",
		submitted: "2026-12-11T09:00:00.000Z",
		session: null,
	};
	const commit = "0123456789abcdef0123456789abcdef01234567";
	questionRecord(p.root, {
		...base,
		folder: "2026-12-11-a",
		state: "queued",
		filed: [{ path: "spec/research/2026-12-11-a/report-1.md", commit }],
		pending: { file: "report-2.md", reason: "a hook refused it (HOOK_REJECTED)" },
	});
	questionRecord(p.root, { ...base, folder: "2026-12-11-b", state: "queued" });
	questionRecord(p.root, { ...base, folder: "2026-12-11-c", state: "refused", refusal: { code: "X", message: "x" } });
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith("Research questions"));
	assert.deepEqual(lines.slice(at, at + 4), [
		"Research questions (2):",
		"  2026-12-11-a · filed report-1.md · report-2.md not filed: a hook refused it (HOOK_REJECTED)",
		"  2026-12-11-b · filed nothing",
		lines[at + 3],
	]);
	assert.ok(!run.stdout.includes("2026-12-11-c"), run.stdout);
});

test("limen status prints no Leftover files section when the project has no leftover", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		run.stdout.split("\n").filter((line) => line.startsWith("Leftover files")),
		[],
	);
});

const UNREAD = "Environment settings Limen no longer reads (2); remove them:";

// R-152 Change 3: LIMEN_WORKER_MODEL gave a continuation its model until the routes file; now it is one more name Limen
// no longer reads, and no variable is read until a ticket replaces it.
test("limen status names the settings of its environment that it no longer reads, LIMEN_WORKER_MODEL with the routes file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { LIMEN_PREPARE: "pnpm install", LIMEN_WORKER_MODEL: "p/m" } });
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf(UNREAD);
	assert.deepEqual(lines.slice(at, at + 4), [
		UNREAD,
		"  LIMEN_PREPARE: the spawn flag --prepare",
		"  LIMEN_WORKER_MODEL: the job role's route in .agents/limen/routes.json",
		"Older: 0 records (limen status --all)",
	]);
});

test("limen status prints no environment section when its environment holds no such variable", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		run.stdout.split("\n").filter((line) => line.startsWith("Environment ")),
		[],
	);
});

test("limen status names a running job's note by its file, advisory", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "noted\nblock");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	// The note the detached wrapper writes when it cannot observe a tool stall (src/runtime/wrapper.ts).
	const text = "tool stall observation uncertain: CPU or process identity unavailable";
	await editRecord(dir, () => ({ advisory: { text, at: new Date().toISOString() } }));
	const run = limen(p, ["status"]);
	await release(dir, t.signal);
	assert.equal(run.status, 0, run.stderr);
	const label = jobRecord(p, id)?.label;
	const line = unwrapped(run.stdout).find((entry) => entry.startsWith(`  ${label} (${id})`)) ?? run.stdout;
	assert.ok(line.endsWith(" · advisory: tool stall observation uncertain: CPU or process identity unavailable"), line);
});

// T-10: the summary warns about a running job whose log stays still, so the coordinator looks before the time limit.
test("limen status shows a running job whose log has had no line for 90 seconds as silent, in whole minutes", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "still\nblock");
	const dir = jobDir(p, id);
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), t.signal);
	/** The job's row of `limen status` once its log's last line is `seconds` old. */
	const row = (seconds: number) => {
		const at = new Date(Date.now() - seconds * 1_000);
		utimesSync(join(dir, "log"), at, at);
		const run = limen(p, ["status"]);
		return unwrapped(run.stdout).find((line) => line.startsWith(`  still · worker (${id})`)) ?? run.stdout;
	};
	const [recent, still] = [row(60), row(150)];
	await release(dir, t.signal);
	assert.deepEqual(
		[recent.includes(" · silent "), still.includes(" · silent 2m")],
		[false, true],
		`${recent}\n${still}`,
	);
});

test("limen status: --all prints the summary without the 7-day window and under it one row for each job", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const old = spawnJob(p, "say old");
	const recent = spawnJob(p, "say recent");
	assert.deepEqual([waitJob(p, old), waitJob(p, recent)], ["done", "done"]);
	// A job that ended eight days ago is outside the window of the plain summary.
	await editRecord(jobDir(p, old), () => ({ finishedAt: new Date(Date.now() - 8 * 86_400_000).toISOString() }));
	assert.ok(limen(p, ["status"]).stdout.includes("Older: 1 record (limen status --all)"));
	const run = limen(p, ["status", "--all"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = unwrapped(outputText(run));
	const rows = (id: string) => lines.filter((line) => line.includes(` · id ${id} · `)).length;
	assert.deepEqual(
		[lines[0]?.startsWith("Project "), lines.some((line) => line.startsWith("Older:")), lines.includes("Jobs (2):")],
		[true, false, true],
	);
	assert.deepEqual([rows(old), rows(recent)], [1, 1]);
});

// A-001: the section lists what makes a worker spawn refuse, so its age does not hide a job, as the 7-day window does.
test("limen status lists every finished job with unlanded work, whatever its age, with what it holds and both commands", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// A worker spawn refuses while a finished job holds unlanded work, so the job with a commit commits after the last spawn.
	const clean = spawnJob(p, "say clean");
	assert.equal(waitJob(p, clean), "done");
	const old = spawnJob(p, "block\ncommit");
	await until(jobDir(p, old), () => existsSync(join(jobDir(p, old), "fake-blocked-1")), t.signal);
	const failed = spawnJob(p, "fail 3");
	assert.equal(waitJob(p, failed), "failed");
	await release(jobDir(p, old), t.signal);
	assert.equal(waitJob(p, old), "done");
	writeFileSync(join(jobRecord(p, failed)?.worktree ?? "", "wip.txt"), "half-done edit\n");
	await editRecord(jobDir(p, old), () => ({ finishedAt: new Date(Date.now() - 8 * 86_400_000).toISOString() }));
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Unlanded work (spawn refuses until each is continued or abandoned):");
	assert.ok(at > 0, run.stdout);
	const listed = [failed, old].sort();
	const holds = {
		[failed]: "failed · 1 changed file, 0 unlanded commits",
		[old]: "done · 0 changed files, 1 unlanded commit",
	};
	assert.deepEqual(
		lines.slice(at + 1, at + 7),
		listed.flatMap((id) => [
			`  ${id} · ${holds[id]}`,
			`    limen continue ${id} "instruction"`,
			`    limen abandon ${id}`,
		]),
	);
	assert.ok(!lines[at + 7]?.startsWith("  "), run.stdout);
});

// A-044: the task note is cut, so an older record's open checks no longer move a done job under the section of failed
// or stopped jobs, which R-068 renamed from "Needs a decision" (R-042 Decision 2).
test("limen status lists a done job whose older record holds open checks as a candidate, as any done job", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "checked\ncommit");
	assert.equal(waitJob(p, id), "done");
	await editRecord(jobDir(p, id), () => ({ openChecks: ["Tests: not proven. No run."] }));
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = unwrapped(run.stdout);
	const at = lines.indexOf("Candidates to inspect (1):");
	assert.deepEqual(
		[lines[at + 1], lines[at + 2], /open checks/i.test(run.stdout)],
		[
			`  ${jobRecord(p, id)?.label} (${id}) · ${jobRecord(p, id)?.branch}`,
			"Failed or stopped with unlanded commits (0):",
			false,
		],
		run.stdout,
	);
});

// T-21 (2), T-05 (3): the state "waiting for the owner" has one source, the open questions; before R-068 status named
// none, and a job's question was a plain file in its worktree.
test("T-21: limen status lists each open question as waiting for owner since its day, with its parts below it, and no answered one", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const asked = "2026-12-04-f001-export-1a2b3c4d";
	const question = {
		id: "Q-007",
		kind: "decision",
		asked: "2026-12-04T09:00:00.000Z",
		question: "Export dates in UTC or in local time?",
		know: "the ticket names no time zone",
		options: ["UTC", "local time"],
		recommend: "a",
		because: "the files are compared across machines",
		committed: "the export",
		blocked: "the date format",
	} as const;
	await writeRecord(jobDir(p, asked), { state: "needs-decision", role: "worker", question });
	const answer = { source: "docs/d.md:1", quote: "UTC", commit: "0".repeat(40), at: "2026-12-04T10:00:00.000Z" };
	await writeRecord(jobDir(p, "2026-12-04-f001-closed-5e6f7a8b"), {
		state: "needs-decision",
		role: "worker",
		question: { ...question, id: "Q-006", answer },
	});
	mkdirSync(join(p.root, ".limen", "questions"));
	const request = {
		id: "Q-008",
		kind: "request",
		asked: "2026-12-05T08:00:00.000Z",
		question: "Do you give a GitHub token?",
		need: "a GitHub token with read access",
		without: "the poller stays off",
	};
	writeFileSync(join(p.root, ".limen", "questions", "Q-008.json"), `${JSON.stringify(request)}\n`);
	const run = limen(p, ["status"]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Open questions (2):");
	assert.deepEqual(
		[run.status, lines.slice(at, at + 12)],
		[
			0,
			[
				"Open questions (2):",
				"  waiting for owner since 2026-12-04: Export dates in UTC or in local time? (Q-007)",
				`    decision · job ${asked} · needs-decision`,
				"    What I know: the ticket names no time zone",
				"    Options: a) UTC; b) local time",
				"    I recommend a, because the files are compared across machines",
				"    Committed: the export",
				"    Blocked: the date format",
				"  waiting for owner since 2026-12-05: Do you give a GitHub token? (Q-008)",
				"    request · the coordinator",
				"    I need: a GitHub token with read access",
				"    Without it I do now: the poller stays off",
			],
		],
		run.stdout,
	);
});

/** The coordinator's escalation `id` of `ticket` in `root`, as `limen escalate` writes it, with `fields` (R-178). */
function writeEscalation(root: string, id: string, ticket: string, fields: Record<string, unknown> = {}): void {
	mkdirSync(join(root, ".limen", "questions"), { recursive: true });
	const question = {
		id,
		kind: "escalation",
		asked: "2026-12-07T10:00:00.000Z",
		question: `${ticket} used its 3 review rounds: one more round, or abandon?`,
		ticket,
		problem: "the export fails on DST days",
		tried: "two repairs of the date code",
		why: "the fixture holds no DST day",
		alternatives: "split the ticket",
		...fields,
	};
	writeFileSync(join(root, ".limen", "questions", `${id}.json`), `${JSON.stringify(question)}\n`);
}

// T-05 3a, T-15, R-178 Decision (4): an open escalation waits for the owner with its four parts and the owner channel's
// two actions; one the owner resolved, and one whose ticket left planned/ and active/, waits no more.
test("T-05: limen status lists an open escalation with its four parts and the owner channel's two actions, and no resolved one or one of a dropped ticket", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const dropped = join(p.root, "spec/features/dropped/2026-12/F009-gone");
	mkdirSync(dropped, { recursive: true });
	writeFileSync(join(dropped, "ticket.md"), "---\nopened: 2026-12-01\n---\n\n# F009 · Gone\n");
	writeEscalation(p.root, "Q-001", "F001");
	writeEscalation(p.root, "Q-002", "F001", { resolved: { by: "round", at: "2026-12-07T11:00:00.000Z" } });
	writeEscalation(p.root, "Q-003", "F009");
	const run = limen(p, ["status"]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Open questions (1):");
	assert.deepEqual(
		[run.status, lines.slice(at, at + 9)],
		[
			0,
			[
				"Open questions (1):",
				"  waiting for owner since 2026-12-07: F001 used its 3 review rounds: one more round, or abandon?",
				"      (Q-001, F001)",
				"    escalation · the coordinator",
				"    Problem: the export fails on DST days",
				"    Tried: two repairs of the date code",
				"    Why it failed: the fixture holds no DST day",
				"    Alternatives: split the ticket",
				"    Owner channel: round repo Q-001 gives one more round; abandon repo Q-001 drops the ticket",
			],
		],
		run.stdout,
	);
});

// T-21 (2), R-075: `limen migrate` turns the needs-adam pair of each open ticket into an open request, so the questions
// older tickets held wait for the owner where every other one does.
test("T-21: after limen migrate, limen status lists the needs-adam question of each open ticket as waiting for owner since its day", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const planned = "spec/features/planned/F002-next/ticket.md";
	const pair = (ask: string, day: string) => `opened: 2026-10-06\nneeds-adam: ${ask}\nneeds-adam-on: ${day}\n`;
	const active = readFileSync(join(p.root, TICKET), "utf8");
	writeFileSync(join(p.root, TICKET), active.replace("opened: 2026-10-06\n", pair("Keep the atlas?", "2026-10-05")));
	mkdirSync(join(p.root, "spec/features/planned/F002-next"), { recursive: true });
	writeFileSync(join(p.root, planned), `---\n${pair("Export in UTC?", "2026-10-07")}---\n# F002 · Next\n`);
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "tickets that wait for the owner");
	const migrated = limen(p, ["migrate"]);
	assert.equal(migrated.status, 0, migrated.stderr);
	const run = limen(p, ["status"]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Open questions (2):");
	assert.deepEqual(
		[run.status, lines.slice(at, at + 9)],
		[
			0,
			[
				"Open questions (2):",
				"  waiting for owner since 2026-10-05: F001: Keep the atlas? (Q-001, F001)",
				"    request · the coordinator",
				"    I need: the owner's answer to the question that ticket F001 waits for",
				"    Without it I do now: ticket F001 waits",
				"  waiting for owner since 2026-10-07: F002: Export in UTC? (Q-002, F002)",
				"    request · the coordinator",
				"    I need: the owner's answer to the question that ticket F002 waits for",
				"    Without it I do now: ticket F002 waits",
			],
		],
		run.stdout,
	);
});

// T-10: every generated view has lines of at most 100 characters, so a word longer than a line, such as a URL in a
// question's parts, goes on in the next line (R-068 review round 1, finding 4). The test's systemctl says the alerts'
// timer is active, so status prints no alerts' install hint: the hint holds the package root, so its width depends on
// where the repository is checked out (A-100), and every test that checks each line of a test project's status needs
// the same.
test("T-10: every line of an open question in limen status is at most 100 characters, a word of 150 characters cut across lines", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const url = `https://example.com/${"a".repeat(130)}`;
	mkdirSync(join(p.root, ".limen", "questions"));
	const request = {
		id: "Q-001",
		kind: "request",
		asked: "2026-12-05T08:00:00.000Z",
		question: `Is ${url} the source?`,
		need: `read access to ${url}`,
		without: "the poller stays off",
	};
	writeFileSync(join(p.root, ".limen", "questions", "Q-001.json"), `${JSON.stringify(request)}\n`);
	const run = limen(p, ["status"], { env: { PATH: pathWithAlerts(p, "active", "inactive") } });
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("Open questions (1):");
	assert.deepEqual(
		[run.status, url.length, lines.slice(at, at + 8), lines.filter((line) => line.length > 100)],
		[
			0,
			150,
			[
				"Open questions (1):",
				"  waiting for owner since 2026-12-05: Is",
				`      ${url.slice(0, 94)}`,
				`      ${url.slice(94)} the source? (Q-001)`,
				"    request · the coordinator",
				"    I need: read access to",
				`        ${url.slice(0, 92)}`,
				`        ${url.slice(92)}`,
			],
			[],
		],
		run.stdout,
	);
});

/** Writes the owner decision `fields` into `.limen/decisions/` of `root`, as `limen decide` writes one (R-072). */
function writeDecision(root: string, fields: Record<string, unknown>): void {
	const folder = join(root, ".limen", "decisions");
	mkdirSync(folder, { recursive: true });
	const entry = { ...fields, session: "019af0c2-7b3a-7000-8000-00000000c0de", at: "2026-12-01T09:00:00.000Z" };
	writeFileSync(join(folder, `${fields.id}.json`), `${JSON.stringify(entry)}\n`);
}

// A-034, R-072: an entry's state is derived, never stored: a later entry that names it, its date passed (the date
// itself still holds, the seat's local day) or its ticket closed in done/ or dropped/ ends it. The test's systemctl says
// the alerts' timer is active, so every line of the project's status has a width that does not depend on its checkout.
test("A-034: limen status lists each active owner decision on one line within 100 characters, its text cut with …, and counts the others", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const done = join(p.root, "spec", "features", "done", "2026-11", "F002-old");
	mkdirSync(done, { recursive: true });
	writeFileSync(join(done, "ticket.md"), "# F002 · An old ticket\n");
	const decision = (id: string, text: string, scope: string, until: string, more = {}) =>
		writeDecision(p.root, { id, quote: "w UTC", decision: text, scope, until, ...more });
	const long =
		"Keep every exported file in the old CSV layout, with the same column order and the same header names, until the partner confirms the new layout.";
	decision("D-001", "Export dates in local time.", "project", "2026-01-01");
	decision("D-002", "Export dates in UTC.", "project", "revoked");
	decision("D-003", "Export dates in UTC, with the zone.", "project", "revoked", { supersedes: "D-002" });
	decision("D-004", "Review F001 with one reviewer.", "ticket:F001", "ticket-done");
	decision("D-005", "Review F002 with two reviewers.", "ticket:F002", "revoked");
	decision("D-006", "Skip the slow suite.", "project", "2099-12-31");
	writeDecision(p.root, { id: "D-007", quote: "w UTC", revokes: "D-006" });
	decision("D-008", "Keep the old API through today.", "project", localDay());
	decision("D-009", long, "project", "2099-12-31");
	const run = limen(p, ["status"], { env: { PATH: pathWithAlerts(p, "active", "inactive") } });
	const lines = run.stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith("Owner decisions"));
	assert.deepEqual(
		[run.status, lines.slice(at, at + 6), lines.filter((line) => line.length > 100)],
		[
			0,
			[
				"Owner decisions (4 active; whole entries in .limen/decisions/):",
				"  D-003 Export dates in UTC, with the zone. (project, until revoked)",
				"  D-004 Review F001 with one reviewer. (ticket:F001, until ticket-done)",
				`  D-008 Keep the old API through today. (project, until ${localDay()})`,
				"  D-009 Keep every exported file in the old CSV layout, with the same… (project, until 2099-12-31)",
				"  No longer active (expired, revoked or superseded): 4",
			],
			[],
		],
		run.stdout,
	);
});

test("limen status prints no owner decisions while .limen/decisions/ holds none", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	mkdirSync(join(p.root, ".limen", "decisions"));
	const run = limen(p, ["status"]);
	assert.deepEqual(
		[run.status, run.stdout.split("\n").filter((line) => line.startsWith("Owner decisions"))],
		[0, []],
		run.stdout,
	);
});

/** A done job of the project with one commit, which `limen abandon` gave up on; its id. */
function abandonedJob(p: TestProject): string {
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const abandoned = limen(p, ["abandon", id]);
	assert.equal(abandoned.status, 0, abandoned.stderr);
	return id;
}

// A-002: Limen never deletes a limen/abandon/<id> branch, so status names each one until a person deletes it, also once
// retire moved its job's record to the job archive; before R-031 status named none, and before R-189 its job's label.
test("limen status lists each limen/abandon/<id> branch of the project with its commit and its job's label", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = abandonedJob(p);
	const branch = `limen/abandon/${id}`;
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		joinedLines(run.stdout, ABANDONED_HEADER),
		[ABANDONED_HEADER, `  ${branch} · ${git(p.root, "rev-parse", "--short", branch)} · ${jobRecord(p, id)?.label}`],
		run.stdout,
	);
});

// D-244 (11), R-073 on the seat: abandon keeps the job's own branch, which holds commits HEAD lacks, so status listed
// the job among the candidates by Git alone, beside its abandon branch.
test("limen status lists an abandoned job under no Candidates to inspect line, by its record's abandoned marker", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = abandonedJob(p);
	const run = limen(p, ["status"]);
	assert.deepEqual(
		[run.status, jobRecord(p, id)?.abandoned?.branch, joinedLines(run.stdout, "Candidates to inspect")],
		[0, `limen/abandon/${id}`, ["Candidates to inspect (0):", "  none"]],
		run.stdout,
	);
});

// D-244 (11): the label comes from the record that names the branch's id, so a branch no record names has none.
test("limen status lists an abandon branch whose job no record or archive holds with its commit alone", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const branch = "limen/abandon/2026-12-01-gone-1a2b3c4d";
	git(p.root, "branch", branch);
	const run = limen(p, ["status"]);
	assert.deepEqual(
		[run.status, joinedLines(run.stdout, ABANDONED_HEADER)],
		[0, [ABANDONED_HEADER, `  ${branch} · ${git(p.root, "rev-parse", "--short", branch)}`]],
		run.stdout,
	);
});

// T-22 (3), R-134 Change 7: the held branches live until a person deletes them, and status lists them.
test("limen status lists each limen/held/<sha12> branch of the project with its commit and the command that replays it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const head = git(p.root, "rev-parse", "HEAD");
	const branch = `limen/held/${head.slice(0, 12)}`;
	git(p.root, "branch", branch, head);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf(
		"Held commits (limen replay <branch> puts back the covered ones; a person deletes the branch):",
	);
	assert.ok(at > 0, run.stdout);
	assert.deepEqual(
		[lines[at + 1], lines[at + 2]?.startsWith("  "), lines.slice(at, at + 2).every((line) => line.length <= 100)],
		[`  ${branch} · ${git(p.root, "rev-parse", "--short", branch)}`, false, true],
		run.stdout,
	);
});

/**
 * A workspace beside the test project with its child repository `api`, its module switched on, its routes, the
 * project's ticket and its published copy, initialised by `limen workspace init`; its root.
 */
async function madeWorkspace(p: TestProject): Promise<string> {
	const workspace = join(p.parent, "workspace");
	await repository(join(workspace, "api"));
	await switchModules(workspace, ["workspace"]);
	await writeRoutes(workspace);
	await workspaceTicket(p, workspace);
	// A workspace has no published main, so only the fixture gives it a copy, which holds its switches, its routes and
	// the files its job's message reads (D-181 (3)).
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	assert.equal(limen(p, ["workspace", "init"], { cwd: workspace }).status, 0);
	await republish(workspace, p.env.LIMEN_COPY_ROOT);
	return workspace;
}

// Review round 1, F2: before the fix status listed a workspace repository's abandon branches only while a record in
// .limen/jobs/ named that repository, so the retire of the job's record hid its branch. The label comes from the
// record in the job archive (D-244 (11)).
test("limen status in a workspace lists the abandon branch of a workspace repository after retire moved its job", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const workspace = await madeWorkspace(p);
	const id = spawnJob(p, "commit", ["--repo", "api"], { cwd: workspace });
	assert.equal(waitJob(p, id, { cwd: workspace }), "done");
	const label = jobRecord(p, id, { cwd: workspace })?.label;
	const abandoned = limen(p, ["abandon", id], { cwd: workspace });
	assert.equal(abandoned.status, 0, abandoned.stderr);
	// The daily retire of the seat sweep takes a job whose marker is at least 24 hours old (R-101).
	const old = new Date(Date.now() - 25 * 60 * 60_000).toISOString();
	await editRecord(join(workspace, ".limen", "jobs", id), (record) =>
		record.abandoned ? { abandoned: { ...record.abandoned, at: old } } : {},
	);
	const swept = limen(p, ["seat", "sweep"], { cwd: workspace });
	assert.equal(swept.status, 0, swept.stderr);
	assert.equal(existsSync(join(workspace, ".limen", "jobs", id)), false);
	const branch = `limen/abandon/${id}`;
	const run = limen(p, ["status"], { cwd: workspace });
	assert.equal(run.status, 0, run.stderr);
	const short = git(join(workspace, "api"), "rev-parse", "--short", branch);
	assert.deepEqual(
		joinedLines(run.stdout, ABANDONED_HEADER),
		[ABANDONED_HEADER, `  ${branch} · ${short} · ${label} · repo api`],
		run.stdout,
	);
});

// Review round 1, F6: work Git cannot read never reads as none, and the failure says which worktree and whose it is;
// before the fix the message held only Git's own words.
test("limen status exits 4 with GIT_FAILED when git cannot read a finished job's worktree, and names the worktree and its job", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "fail 3");
	assert.equal(waitJob(p, id), "failed");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	// A corrupt index makes `git status` fail with an error that is not "not a git repository".
	writeFileSync(join(git(worktree, "rev-parse", "--absolute-git-dir"), "index"), "garbage\n");
	const run = limen(p, ["status"]);
	assert.deepEqual(
		[run.status, readOutcome(run).class, readOutcome(run).code],
		[4, "environment", "GIT_FAILED"],
		run.stderr,
	);
	const message = outputText(run);
	assert.ok(message.startsWith(`the worktree ${worktree} of job ${id} cannot be read: `), message);
	assert.match(message, /index file/);
});

/**
 * The project's PATH with a systemctl first that says `timer` for `is-active limen-alerts.timer` and `service` for
 * `is-failed limen-alerts.service`, with systemd's exit codes, and passes every other call to the project's own.
 */
function pathWithAlerts(p: TestProject, timer: "active" | "inactive", service: "failed" | "inactive"): string {
	const folder = join(p.parent, `alerts-${timer}-${service}`);
	mkdirSync(folder);
	const script = [
		"#!/bin/sh",
		'case "$*" in',
		`"is-active limen-alerts.timer") echo ${timer}; [ ${timer} = active ] && exit 0; exit 3 ;;`,
		`"is-failed limen-alerts.service") echo ${service}; [ ${service} = failed ] && exit 0; exit 1 ;;`,
		"esac",
		`exec ${join(p.bin, "systemctl")} "$@"`,
	];
	writeFileSync(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${p.env.PATH}`;
}

/** The lines of `stdout` from the alerts' warning on, up to the next line that is not part of it. */
function alertsBlock(stdout: string): string[] {
	const lines = stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith("Alerts not working"));
	if (at < 0) {
		return [];
	}
	const end = lines.findIndex((line, index) => index > at && !line.startsWith("  "));
	return lines.slice(at, end < 0 ? undefined : end);
}

// A-066: the alerts are the owner's only escalation path, so status says when they do not run.
test("A-066: limen status warns that limen-alerts.timer is not active and names the install command", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithAlerts(p, "inactive", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(alertsBlock(run.stdout), [
		"Alerts not working (1); no alert reaches the phone until each is fixed:",
		"  limen-alerts.timer is not active; as root, install the alerts:",
		`    node ${ALERTS_TOOL} install --account <account>`,
	]);
});

test("A-066: limen status warns that limen-alerts.service failed and names where to read why", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithAlerts(p, "active", "failed") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(alertsBlock(run.stdout), [
		"Alerts not working (1); no alert reaches the phone until each is fixed:",
		"  limen-alerts.service failed; as root, read why:",
		"    journalctl -u limen-alerts.service",
	]);
});

test("limen status prints no alerts warning when the timer is active and the service has not failed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithAlerts(p, "active", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(alertsBlock(run.stdout), []);
	assert.ok(run.stdout.includes("Older: 0 records"), run.stdout);
});

/** The lines of `limen status` that name a missing or damaged published copy, each unwrapped (`unwrapped`). */
const copyLines = (stdout: string) =>
	unwrapped(stdout).filter((line) => /^(?:NO_PUBLISHED_COPY|BAD_DATA): /.test(line));

/** The project's folder of the copies, which its LIMEN_COPY_ROOT names (test/test-project.ts). */
const copiesOf = (p: TestProject) => join(p.parent, "published");

// D-181 (3), R-133: every spawn, continuation, coordinator start and prompt hook of a project with no published copy
// refuses, so status names the copy on one line.
test("NO_PUBLISHED_COPY: limen status names a project's missing published copy on one line with the step that makes it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const copies = join(p.parent, "no-copies");
	mkdirSync(copies);
	const run = limen(p, ["status"], { env: { LIMEN_COPY_ROOT: copies } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(copyLines(run.stdout), [
		`NO_PUBLISHED_COPY: ${copyLayout(p.root, copies).link} is missing; see deployment step 5.1`,
	]);
});

// R-133 Decision 11 F1: a link whose tree is gone is a missing copy, which status names as the refusal does, a link
// that names no folder, within T-10's 100 characters on the seat.
test("NO_PUBLISHED_COPY: limen status names a copy link whose tree is gone as one that names no folder", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const { link } = copyLayout(p.root, copiesOf(p));
	rmSync(join(copiesOf(p), readlinkSync(link)), { recursive: true, force: true });
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(copyLines(run.stdout), [`NO_PUBLISHED_COPY: ${link} names no folder; see deployment step 5.1`]);
});

// R-133 Decisions 11 F2 and 12 F4: an <id> that is no link is damaged data, which status names on its one copy line,
// short, instead of failing as a whole; the refusal of a command keeps the whole BAD_DATA message.
test("BAD_DATA: limen status names a copy <id> that is a folder on its one copy line and prints the rest", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const layout = copyLayout(p.root, copiesOf(p));
	rmSync(layout.link);
	mkdirSync(layout.link);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[copyLines(run.stdout), run.stdout.includes("\nOlder: 0 records (limen status --all)\n")],
		[[`BAD_DATA: ${layout.link} is no link to a published tree`], true],
	);
});

/** The length `line` has on the seat, where its copy's link, `link` in the test, is /var/lib/limen/published/<12 digits>. */
const onSeat = (line: string, link: string) => line.replace(link, join(COPY_FOLDER, "0123456789ab")).length;

// T-10, R-133 Decision 12 F4: every generated view has lines of at most 100 characters, so each form of the copy line
// fits with the seat's link, whatever the longer path of a test's copy.
test("T-10: each copy line of limen status, for no link, a link whose tree is gone and an <id> that is no link, is at most 100 characters on the seat", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const layout = copyLayout(p.root, copiesOf(p));
	const damages = [
		() => rmSync(join(copiesOf(p), readlinkSync(layout.link)), { recursive: true, force: true }),
		() => rmSync(layout.link),
		() => mkdirSync(layout.link),
	];
	const seen: string[] = [];
	for (const damage of damages) {
		damage();
		const run = limen(p, ["status"]);
		assert.equal(run.status, 0, run.stderr);
		seen.push(...copyLines(run.stdout));
	}
	assert.deepEqual(
		seen.map((line) => onSeat(line, layout.link) <= 100),
		[true, true, true],
		seen.join("\n"),
	);
});

test("limen status prints no published copy line while the project's copy is there", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(copyLines(run.stdout), []);
});

/** The folder of the test project that holds the refusal file of each coordinator process (R-102). */
const refusalsOf = (p: TestProject) => join(p.root, ".limen", "refusals");

/** A refusal file `name` of a coordinator's process in the project at `root`, holding a hook's refusal with `message`. */
function writeRefusal(root: string, name: string, message: string): void {
	const folder = join(root, ".limen", "refusals");
	mkdirSync(folder, { recursive: true });
	const refusal = { event: "message_end", field: "message", message, at: "2026-11-24T14:10:00.000Z" };
	writeFileSync(join(folder, name), `${JSON.stringify(refusal)}\n`);
}

/** The lines of `limen status` that name a coordinator process's refusal, each unwrapped (`unwrapped`). */
const refusalLines = (stdout: string) => unwrapped(stdout).filter((line) => line.startsWith("Coordinator process "));

/**
 * `line` without its blanks: a path longer than the room a wrapped line leaves is cut between two letters, which
 * `unwrapped` joins back with a blank, so a line that holds a path of the test's temporary folder is compared so.
 */
const blankless = (line: string) => line.replaceAll(" ", "");

const REFUSED = "Pi event message_end: message: expected an object, got nothing";

// T-32 (4), D-055 (2): Pi shows a hook's refusal only in the coordinator's chat, so status names it while the file of
// the process that refused holds it; R-102 keyed the file by the process, since the registration went with the seat rules.
test("limen status shows a hook's refusal in a coordinator's process as one line, wrapped, with the process, the time and the detail", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeRefusal(p.root, "4242-1.json", REFUSED);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(refusalLines(run.stdout), [
		`Coordinator process 4242, 2026-11-24T14:10:00.000Z: a Limen hook refused ${REFUSED}`,
	]);
});

test("T-04: limen status reads a coordinator process's refusal and writes nothing: the project's state snapshot stays identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeRefusal(p.root, "4242-1.json", REFUSED);
	const before = snapshot(p.root);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(snapshot(p.root), before);
});

// R-029 review round 1, note 6: a refusal file written by hand and its name are text from outside Limen that reaches
// the coordinator, so a newline in either is escaped and adds no line (R-030's lines do the same through shownField).
test("limen status escapes a newline in a refusal file's name and in its refusal's message, so each refusal stays one line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeRefusal(p.root, "4242-1.json", "Pi event message_end: message\nInjected line");
	writeRefusal(p.root, "4243-1\nInjected.json", REFUSED);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = refusalLines(run.stdout);
	assert.deepEqual(
		[lines[0], lines.length, run.stdout.includes("\nInjected")],
		[
			"Coordinator process 4242, 2026-11-24T14:10:00.000Z: a Limen hook refused Pi event message_end: message\\nInjected line",
			2,
			false,
		],
	);
});

// R-029 review round 3, note (2): a file of the folder that does not read is its own line, and the rest of the status
// prints, since one damaged file must not hide the project's state.
test("limen status shows a directory and a malformed file in .limen/refusals/ each as a BAD_DATA line and prints the rest", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	writeRefusal(p.root, "4242-1.json", REFUSED);
	mkdirSync(join(refusalsOf(p), "4243-1.json"));
	writeFileSync(join(refusalsOf(p), "4244-1.json"), "not json");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	// The line escapes the message as a JSON string does, its quotes too.
	assert.deepEqual(
		[refusalLines(run.stdout).map(blankless), run.stdout.includes("\nOlder: 0 records (limen status --all)\n")],
		[
			[
				`Coordinator process 4242, 2026-11-24T14:10:00.000Z: a Limen hook refused ${REFUSED}`,
				`Coordinator process 4243, time unknown: ${join(refusalsOf(p), "4243-1.json")}: expected a regular file with one name, got \\"another kind of file\\"`,
				`Coordinator process 4244, time unknown: ${join(refusalsOf(p), "4244-1.json")}: expected JSON, got \\"not json\\"`,
			].map(blankless),
			true,
		],
	);
});

// R-102 review round 1, finding 3: a .limen/refusals that is no folder is one more entry that does not read, so it is
// one line and the rest of the status prints; its listing failed the whole status before.
test("limen status shows a .limen/refusals that is a regular file as one BAD_DATA line and prints the rest", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	mkdirSync(join(p.root, ".limen"), { recursive: true });
	writeFileSync(refusalsOf(p), "not a folder\n");
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[refusalLines(run.stdout).map(blankless), run.stdout.includes("\nOlder: 0 records (limen status --all)\n")],
		[
			[
				`Coordinator process unknown, time unknown: ${refusalsOf(p)}: expected a folder, got \\"another kind of file\\"`,
			].map(blankless),
			true,
		],
	);
});

/** A wrapper that is gone: a pid no process holds, under this boot, as a wrapper killed alone leaves it. */
const DEAD = { pid: 2_147_483_646, born: "1", bootId: platform.bootId() ?? null };

// T-04, R-032 (d): a read shows a dead job's state without writing it; only the seat sweep finalizes it.
test("a running job whose wrapper is dead shows wrapper dead; limen-sweep will finalize in its status row, and status leaves it running", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = "2026-11-24-dead-1a2b3c4d";
	await writeRecord(jobDir(p, id), {
		state: "running",
		label: "dead one",
		branch: "limen/dead-one",
		identity: DEAD,
		startedAt: new Date().toISOString(),
	});
	writeFileSync(join(jobDir(p, id), "task.md"), "block\n");
	writeFileSync(join(jobDir(p, id), "log"), "");
	const before = snapshot(p.root);
	const run = limen(p, ["status"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.equal(run.status, 0, run.stderr);
	const row = run.stdout.split("\n").find((line) => line.startsWith(`  dead one (${id})`)) ?? "";
	assert.deepEqual(
		[row.includes(" · wrapper dead; limen-sweep will finalize"), jobRecord(p, id)?.state, snapshot(p.root)],
		[true, "running", before],
		run.stdout,
	);
});

/** The lines of `stdout` from the section that starts with `header` on, up to the next line that is not part of it. */
function block(stdout: string, header: string): string[] {
	const lines = stdout.split("\n");
	const at = lines.findIndex((line) => line.startsWith(header));
	if (at < 0) {
		return [];
	}
	const end = lines.findIndex((line, index) => index > at && !line.startsWith("  "));
	return lines.slice(at, end < 0 ? undefined : end);
}

// R-032 (b), T-02: the sweep counts its failed attempts in the record; the third in a row is the owner's to see.
test("R-032: limen status names each job the sweep failed to end three times in a row, with the last reason and since when", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const since = "2026-11-24T10:00:00.000Z";
	const detail = "limen-job-x.scope not ended: Failed to connect to bus";
	const jobs = { "2026-11-24-twice-1a2b3c4d": 2, "2026-11-24-thrice-5e6f7a8b": 3 };
	for (const [id, attempts] of Object.entries(jobs)) {
		await writeRecord(jobDir(p, id), {
			state: "running",
			label: id,
			identity: DEAD,
			startedAt: since,
			stuck: { since, attempts, detail },
		});
	}
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(joinedLines(run.stdout, "Jobs the sweep cannot end"), [
		"Jobs the sweep cannot end (1):",
		`  2026-11-24-thrice-5e6f7a8b: ${detail} (since ${since})`,
	]);
});

/**
 * The project's PATH with a systemctl first that says `timer` for `--user is-active limen-sweep.timer` and `service`
 * for `--user is-failed limen-sweep.service`, with systemd's exit codes, and passes every other call to the project's
 * own.
 */
function pathWithSweep(p: TestProject, timer: "active" | "inactive", service: "failed" | "inactive"): string {
	const folder = join(p.parent, `sweep-${timer}-${service}`);
	mkdirSync(folder);
	const script = [
		"#!/bin/sh",
		'case "$*" in',
		`"--user is-active limen-sweep.timer") echo ${timer}; [ ${timer} = active ] && exit 0; exit 3 ;;`,
		`"--user is-failed limen-sweep.service") echo ${service}; [ ${service} = failed ] && exit 0; exit 1 ;;`,
		"esac",
		`exec ${join(p.bin, "systemctl")} "$@"`,
	];
	writeFileSync(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${p.env.PATH}`;
}

// A-024, R-032 (f): without the sweep no dead job is finalized, so status says when it does not run, as for the alerts.
test("R-032: limen status warns that limen-sweep.timer is not active and names the install on the agents' account", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithSweep(p, "inactive", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Sweep not working"), [
		"Sweep not working (1); no dead job is finalized until each is fixed:",
		"  limen-sweep.timer is not active; on the agents' account, install the sweep:",
		"    limen seat sweep --install",
	]);
});

test("R-032: limen status warns that limen-sweep.service failed and names where to read why", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithSweep(p, "active", "failed") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Sweep not working"), [
		"Sweep not working (1); no dead job is finalized until each is fixed:",
		"  limen-sweep.service failed; read why:",
		"    journalctl --user -u limen-sweep.service",
	]);
});

test("limen status prints no sweep warning when the timer is active and the service has not failed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithSweep(p, "active", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Sweep not working"), []);
});

/**
 * The project's PATH with a systemctl first that says `timer` for `--user is-active limen-usage.timer` and `service`
 * for `--user is-failed limen-usage.service`, with systemd's exit codes, and passes every other call to the project's
 * own.
 */
function pathWithUsage(p: TestProject, timer: "active" | "inactive", service: "failed" | "inactive"): string {
	const folder = join(p.parent, `usage-${timer}-${service}`);
	mkdirSync(folder);
	const script = [
		"#!/bin/sh",
		'case "$*" in',
		`"--user is-active limen-usage.timer") echo ${timer}; [ ${timer} = active ] && exit 0; exit 3 ;;`,
		`"--user is-failed limen-usage.service") echo ${service}; [ ${service} = failed ] && exit 0; exit 1 ;;`,
		"esac",
		`exec ${join(p.bin, "systemctl")} "$@"`,
	];
	writeFileSync(join(folder, "systemctl"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${p.env.PATH}`;
}

/** The header of the usage poll's warning in `limen status` with `count` problems (R-059 Change 5, Decision 6). */
const usageHeader = (count: number) =>
	`Usage not read (${count}); a job stopped with no reset time waits for the hourly rule until each is fixed:`;

// A-016 (4), R-059: without the usage poll a job stopped with no reset time keeps today's rule, so status says why.
test("R-059: limen status warns that limen-usage.timer is not active and names the install on the agents' account", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithUsage(p, "inactive", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Usage not read"), [
		usageHeader(1),
		"  limen-usage.timer is not active; on the agents' account, install the sweep:",
		"    limen seat sweep --install",
	]);
});

test("R-059: limen status warns that limen-usage.service failed and names where to read why", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithUsage(p, "active", "failed") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Usage not read"), [
		usageHeader(1),
		"  limen-usage.service failed; read why:",
		"    journalctl --user -u limen-usage.service",
	]);
});

test("R-059: limen status counts both problems of the usage poll, a timer not active and a failed service", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithUsage(p, "inactive", "failed") } });
	assert.equal(run.status, 0, run.stderr);
	assert.equal(block(run.stdout, "Usage not read")[0], usageHeader(2));
});

// R-059 Decision 6: N is at most 2, so both problems show every line `usagePollLines` can give.
test("T-10: every line of the usage warning in limen status is at most 100 characters", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithUsage(p, "inactive", "failed") } });
	assert.equal(run.status, 0, run.stderr);
	const lines = block(run.stdout, "Usage not read");
	assert.deepEqual([lines.length, lines.filter((line) => line.length > 100)], [5, []]);
});

test("limen status prints no usage warning when the usage timer is active and its service has not failed", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["status"], { env: { PATH: pathWithUsage(p, "active", "inactive") } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Usage not read"), []);
});

/** The path of a ticket F002, which a record names as a spawn wrote it; no file of the project holds it. */
const OTHER_TICKET = "spec/features/active/F002-other/ticket.md";

/**
 * Writes the record of the job `id` of the project at `root`, `fields` over those of a job that started now on its own
 * branch, with the task and the log that a job's folder holds, so that status lists it as a spawned job.
 */
async function writeJob(root: string, id: string, fields: Partial<JobRecord>): Promise<void> {
	const dir = join(root, ".limen", "jobs", id);
	const startedAt = new Date().toISOString();
	await writeRecord(dir, { branch: `limen/${id}`, startedAt, ...fields });
	writeFileSync(join(dir, "task.md"), "block\n");
	writeFileSync(join(dir, "log"), "");
}

/** The ids that the lines of `lines` name in parentheses, as status names a job after its label. */
const namedIds = (lines: readonly string[]) => lines.flatMap((line) => / \((\S+)\)/.exec(line)?.[1] ?? []);

// T-24, T-20 (2): the list filter reads the record's ticket, never a label's text, so a label that names F001 puts no
// job of no ticket on F001's list (R-067).
test("T-24: limen status --ticket F001 lists the running jobs whose record names F001, and none whose label alone names it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const running = { state: "running", identity: DEAD } as const;
	await writeJob(p.root, "2026-12-07-mine-1a2b3c4d", {
		...running,
		label: "mine · worker r1 · F001",
		ticket: TICKET,
	});
	await writeJob(p.root, "2026-12-07-other-5e6f7a8b", {
		...running,
		label: "other · worker r1 · F002",
		ticket: OTHER_TICKET,
	});
	await writeJob(p.root, "2026-12-07-named-9c0d1e2f", { ...running, label: "fix F001 by hand · worker" });
	const run = limen(p, ["status", "--ticket", "F001"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.equal(run.status, 0, run.stderr);
	const lines = block(run.stdout, "Running");
	assert.deepEqual([lines[0], namedIds(lines.slice(1))], ["Running (1):", ["2026-12-07-mine-1a2b3c4d"]], run.stdout);
});

// T-20 (2): --all adds the records older than the window, of the one ticket too, each in a row of its own.
test("limen status --ticket F001 counts only F001's older records, and with --all lists a row for each of them alone", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const finishedAt = new Date(Date.now() - 8 * 86_400_000).toISOString();
	const mine = "2026-11-29-mine-1a2b3c4d";
	const other = "2026-11-29-other-5e6f7a8b";
	await writeJob(p.root, mine, { state: "done", finishedAt, label: "mine · worker r1 · F001", ticket: TICKET });
	await writeJob(p.root, other, {
		state: "done",
		finishedAt,
		label: "other · worker r1 · F002",
		ticket: OTHER_TICKET,
	});
	const recent = limen(p, ["status", "--ticket", "F001"]);
	const all = limen(p, ["status", "--ticket", "F001", "--all"]);
	const lines = outputText(all).split("\n");
	const rows = lines.slice(lines.indexOf("Jobs (1):") + 1);
	assert.deepEqual(
		[
			recent.stdout.split("\n").includes("Older: 1 record (limen status --all --ticket F001)"),
			lines.includes("Jobs (1):"),
			[mine, other].map((id) => rows.filter((row) => row.includes(` · id ${id} · `)).length),
		],
		[true, true, [1, 0]],
		`${recent.stdout}\n${all.stdout}`,
	);
});

// T-20 (2): the flag takes the parser's ticket number, so any other word is a usage error before anything is read.
test("BAD_ARGUMENT: limen status --ticket with a word that is no ticket number exits 2, names the form, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["status", "--ticket", "12"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).split("\n")[0], snapshot(p.root)],
		[2, "BAD_ARGUMENT", 'limen status: --ticket takes a ticket number such as F012, not "12"', before],
	);
});

/**
 * Closes the project's ticket F001 as `limen ticket done` does, in one commit that moves its folder to its month of
 * `done/` with its outcome and names the command in its trailer; the path of the outcome.
 */
async function closedByHand(p: TestProject): Promise<string> {
	const folder = `spec/features/done/${new Date().toISOString().slice(0, 7)}/F001-demo`;
	mkdirSync(join(p.root, folder), { recursive: true });
	git(p.root, "mv", "spec/features/active/F001-demo/ticket.md", `${folder}/ticket.md`);
	writeFileSync(join(p.root, folder, "outcome.md"), "# F001 · demo\n\nLanded: today\n");
	await commitWithBoard(p.root, "Close F001: done by hand\n\nLimen-Command: ticket done F001\n");
	return `${folder}/outcome.md`;
}

// T-18 (3), T-15's check, T-37 (3), D-244 (6) and (15): limen status opens with the project and the footer's own parts,
// rendered over its status-days window by the one function the footer takes, then its own parts as before.
test("T-15: limen status opens with Project <root> and the owner parts of status-days by the footer's function, then Running", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const outcome = await closedByHand(p);
	mkdirSync(join(p.root, ".limen", "questions"), { recursive: true });
	const request = {
		id: "Q-001",
		kind: "request",
		asked: "2026-12-05T08:00:00.000Z",
		question: "Do you give a GitHub token?",
		need: "a GitHub token with read access",
		without: "the poller stays off",
	};
	writeFileSync(join(p.root, ".limen", "questions", "Q-001.json"), `${JSON.stringify(request)}\n`);
	const run = limen(p, ["status"]);
	assert.equal(run.status, 0, run.stderr);
	withEnvironment(t, { LIMEN_COPY_ROOT: copiesOf(p) });
	const now = Date.now();
	const parts = await ownerParts(p.root, { since: now - limitMilliseconds("status-days"), now });
	assert.deepEqual(
		[run.stdout.split("\n").slice(0, parts.length + 2), parts.includes(`    ${outcome}`)],
		[[`Project ${p.root}`, ...parts, "Running (0):"], true],
		run.stdout,
	);
});

// T-18: the line says project, the coordinator part's line too (D-244 (15)).
test("limen status says none found (not proof of an idle project) when Herdr lists no agent of the project", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const herdr = join(p.parent, "herdr-empty", "herdr");
	mkdirSync(join(p.parent, "herdr-empty"));
	writeFileSync(herdr, `#!/bin/sh\necho '{"result":{"agents":[],"tabs":[]}}'\n`, { mode: 0o755 });
	const run = limen(p, ["status"], { env: { LIMEN_HERDR: herdr } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(block(run.stdout, "Coordinator tabs:"), [
		"Coordinator tabs:",
		"  none found (not proof of an idle project)",
	]);
});

/** A label as Limen builds one, of 40 characters, the most a label holds (T-24). */
const LABEL = "The import reads both · worker r1 · F001";
/** Another built label of 40 characters. */
const CANDIDATE_LABEL = "Dates in UTC, at last · worker r1 · F001";
/** An owner decision's text longer than its line leaves it, which the line cuts with … (A-034, D-244 (10)). */
const LONG_DECISION =
	"Keep every exported file in the old CSV layout, with the same column order and the same header names, until the partner confirms the new layout.";

/**
 * A fake Herdr in the project's parent folder whose agent list holds one coordinator, in `folder`, and whose tab list
 * labels its tab; its binary, for LIMEN_HERDR.
 */
function coordinatorHerdr(p: TestProject, folder: string): string {
	const agent = { cwd: folder, tab_id: "w1:t9", pane_id: "w1:p9", name: "the-coordinator", agent_status: "idle" };
	const tab = { tab_id: "w1:t9", label: "the coordinator of the width test", number: 9 };
	const bin = join(p.parent, "herdr-coordinator");
	mkdirSync(bin);
	const script = [
		"#!/bin/sh",
		'case "$1 $2" in',
		`"agent list") echo '${JSON.stringify({ result: { agents: [agent] } })}' ;;`,
		`"tab list") echo '${JSON.stringify({ result: { tabs: [tab] } })}' ;;`,
		"esac",
	];
	writeFileSync(join(bin, "herdr"), `${script.join("\n")}\n`, { mode: 0o755 });
	return join(bin, "herdr");
}

/** Commits a file on the new branch `branch` of the repository at `repository`, which stays on `main`. */
function branchWithCommit(repository: string, branch: string): void {
	git(repository, "switch", "-q", "-c", branch);
	writeFileSync(join(repository, "export.txt"), "dates in UTC\n");
	git(repository, "add", "export.txt");
	git(repository, "commit", "-q", "-m", "F001: dates in UTC");
	git(repository, "switch", "-q", "main");
}

// T-10, D-244 (10): before R-189 only the head, the open questions, the owner decisions and the copy line of status
// kept to 100 characters, so a running job's line, a candidate's, a stuck job's, a refusal's, a coordinator's and the
// rows of --all ran past it.
test("T-10: every line of limen status and of limen status --all is at most 100 characters, a longer one going on 4 spaces deeper", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const workspace = await madeWorkspace(p);
	const [running, candidate] = ["2026-12-08-f001-worker-1a2b3c4d", "2026-12-08-f001-worker-5e6f7a8b"];
	const branch = `limen/${candidate}-with-a-branch-name-long-enough`;
	branchWithCommit(join(workspace, "api"), branch);
	const job = { role: "worker", ticket: TICKET, repo: "api" } as const;
	await writeJob(workspace, running, { ...job, state: "running", label: LABEL, identity: DEAD });
	const finishedAt = new Date().toISOString();
	await writeJob(workspace, candidate, { ...job, state: "done", label: CANDIDATE_LABEL, branch, finishedAt });
	const since = "2026-12-08T10:00:00.000Z";
	const detail = "limen-job-x.scope not ended: Failed to connect to the bus of the user manager, three times in a row";
	const stuck = { since, attempts: 3, detail };
	await writeJob(workspace, "2026-12-08-f001-worker-9c0d1e2f", { ...job, state: "running", identity: DEAD, stuck });
	writeRefusal(workspace, "4242-1.json", REFUSED);
	writeDecision(workspace, {
		id: "D-001",
		quote: "w UTC",
		decision: LONG_DECISION,
		scope: "project",
		until: "2099-12-31",
	});
	mkdirSync(join(workspace, "a-coordinator-folder"));
	const env = { LIMEN_HERDR: coordinatorHerdr(p, join(workspace, "a-coordinator-folder")), LIMEN_REAP_CONFIRM_MS: "1" };
	const status = limen(p, ["status"], { cwd: workspace, env });
	const all = limen(p, ["status", "--all"], { cwd: workspace, env });
	const lines = outputText(status).split("\n");
	const at = lines.findIndex((line) => line.startsWith(`  ${CANDIDATE_LABEL} (${candidate})`));
	const job40 = lines.findIndex((line) => line.startsWith(`  ${LABEL} (${running}) · `));
	assert.deepEqual(
		[
			[status.status, all.status, LABEL.length],
			[...lines, ...outputText(all).split("\n")].filter((line) => line.length > 100),
			lines.slice(at, at + 2),
			/^ {6}\S/.test(lines[job40 + 1] ?? ""),
			unwrapped(outputText(status))
				.find((line) => line.startsWith(`  ${LABEL} (${running}) · `))
				?.endsWith(" · repo api"),
			lines.includes(
				"  D-001 Keep every exported file in the old CSV layout, with the same… (project, until 2099-12-31)",
			),
		],
		[[0, 0, 40], [], [`  ${CANDIDATE_LABEL} (${candidate}) ·`, `      ${branch} · repo api`], true, true, true],
		`${status.stdout}\n${all.stdout}`,
	);
});

// R-073 (R-051 OP 6, R-132 OP 3, R-133 OP 1): status in a job's worktree took the worktree as its root, so its copy
// line named the worktree's missing copy and it listed none of the project's jobs (R-189 Decision (4)).
test("limen status in a job's worktree reports the project: its root, its published copy and its jobs", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = "2026-12-08-f001-worker-1a2b3c4d";
	const worktree = join(p.parent, ".repo-limen-worktrees", id);
	git(p.root, "worktree", "add", "-q", "-b", `limen/${id}`, worktree);
	const fields = { state: "running", role: "worker", ticket: TICKET, label: LABEL, identity: DEAD, worktree } as const;
	await writeJob(p.root, id, fields);
	const run = limen(p, ["status"], { cwd: worktree, env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.deepEqual(
		[
			run.status,
			outputText(run).split("\n")[0],
			copyLines(run.stdout),
			namedIds(joinedLines(run.stdout, "Running (").slice(1)),
		],
		[0, `Project ${p.root}`, [], [id]],
		run.stdout,
	);
});

// The note of R-073 (review round 1, note 5): the head read Git for its Done label and threw when the published commit
// was missing from the local repository, so status printed nothing; it names the part it cannot read and goes on.
test("T-01: limen status with a published commit the local repository lacks says Done: unknown with git's words and prints the rest", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const layout = copyLayout(p.root, copiesOf(p));
	const lacked = "0123456789abcdef0123456789abcdef01234567";
	mkdirSync(join(layout.folder, treeName(layout, lacked)));
	rmSync(layout.link);
	symlinkSync(treeName(layout, lacked), layout.link);
	const run = limen(p, ["status"]);
	const lines = unwrapped(outputText(run));
	const done = lines.filter((line) => line.startsWith("Done"));
	assert.deepEqual(
		[run.status, lines[0], done.length, lines.slice(lines.indexOf(done[0] ?? "") + 1, lines.indexOf("Running (0):"))],
		[0, `Project ${p.root}`, 1, ["In progress: nothing", "Waiting for you: nothing"]],
		run.stdout,
	);
	assert.match(done[0] ?? "", new RegExp(`^Done: unknown \\(GIT_FAILED: .*${lacked}.*\\)$`));
});

// D-244 (14), the note of R-073: the head's waiting line named its question's ticket, and the status's own part did not.
test("limen status lists a question of a ticket under Open questions as waiting for owner with (Q-NNN, FNNN)", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const asked = "2026-12-04-f001-worker-1a2b3c4d";
	const question = {
		id: "Q-007",
		kind: "decision",
		asked: "2026-12-04T09:00:00.000Z",
		question: "Export dates in UTC or in local time?",
		know: "the ticket names no time zone",
		options: ["UTC", "local time"],
		recommend: "a",
		because: "the files are compared across machines",
	} as const;
	await writeRecord(jobDir(p, asked), { state: "needs-decision", role: "worker", ticket: TICKET, question });
	const run = limen(p, ["status"]);
	assert.deepEqual(
		joinedLines(run.stdout, "Open questions").slice(0, 3),
		[
			"Open questions (1):",
			"  waiting for owner since 2026-12-04: Export dates in UTC or in local time? (Q-007, F001)",
			`    decision · job ${asked} · needs-decision`,
		],
		run.stdout,
	);
});

// R-189 fact 8, R-067's rule: --ticket keeps only that ticket's jobs in each part that lists jobs, and the head's
// In progress lists jobs too, which held every running job.
test("T-24: limen status --ticket F001 holds only the running jobs whose record names F001 under the head's In progress", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const running = { state: "running", role: "worker", identity: DEAD } as const;
	await writeJob(p.root, "2026-12-07-mine-1a2b3c4d", {
		...running,
		label: "mine · worker r1 · F001",
		ticket: TICKET,
	});
	await writeJob(p.root, "2026-12-07-other-5e6f7a8b", {
		...running,
		label: "other · worker r1 · F002",
		ticket: OTHER_TICKET,
	});
	const run = limen(p, ["status", "--ticket", "F001"], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	const progress = joinedLines(run.stdout, "In progress");
	assert.deepEqual(
		[run.status, progress[0], progress.slice(1).map((line) => line.split(" · ")[0])],
		[0, "In progress:", ["  F001 worker"]],
		run.stdout,
	);
});

// The note of R-138 (review round 1, note 1): R-138's Change 3 relies on status refusing a question file that does
// not parse, which no test pinned; the head, which names a part it cannot read, leaves that refusal as it is.
test("BAD_DATA: limen status refuses a question file that does not parse, naming the file", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	mkdirSync(join(p.root, ".limen", "questions"));
	const file = join(p.root, ".limen", "questions", "Q-001.json");
	writeFileSync(file, "{ not json\n");
	const run = limen(p, ["status"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, `${run.stdout}${run.stderr}`.includes(file)],
		[4, "BAD_DATA", true],
		`${run.stdout}${run.stderr}`,
	);
});
