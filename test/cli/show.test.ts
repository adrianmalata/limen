// `limen show` (src/job/listing.ts) of a finished or running job, its diff, and `--result` (src/job/result.ts).
import assert from "node:assert/strict";
import { link, mkdir, symlink, truncate, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { test } from "node:test";
import { renderJobDirectory } from "../../src/job/listing.ts";
import type { JobRecord, Scope } from "../../src/job/record.ts";
import { completionWake } from "../../src/job/wake-text.ts";
import { platform } from "../../src/platform/platform.ts";
import { processIdentity } from "../../src/runtime/reap.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	addHostedFiles,
	editRecord,
	git,
	jobDir,
	jobEnded,
	jobRecord,
	landable,
	limen,
	plant,
	SCOPE_READINGS,
	spawnJob,
	waitJob,
	writeRecord,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

const READ = "2026-11-22-scope-1a2b3c4d";
const UNREAD = "2026-11-22-gone-5e6f7a8b";

/** A finished job's record, task and log in its folder `dir`, its scope with `readings`, and the record's `fields`. */
async function finished(
	dir: string,
	readings: Omit<Scope, "unit" | "cgroup">,
	fields: Partial<JobRecord> = {},
): Promise<void> {
	const unit = `limen-job-${basename(dir)}.scope`;
	const at = "2026-11-22T10:00:00.000Z";
	const scope = { unit, cgroup: `/user.slice/app.slice/${unit}`, ...readings };
	const record = { state: "done", label: "demo", branch: "limen/demo", startedAt: at, finishedAt: at, scope } as const;
	await writeRecord(dir, { ...record, ...fields });
	await writeFile(join(dir, "task.md"), "say done\n");
	await writeFile(join(dir, "log"), `[limen ${at}] done: pi exited 0\n`);
}

/** The scope line of the detail `limen show` prints through a pipe. */
const scopeLine = (stdout: string) => /^ {2}scope .+$/m.exec(stdout)?.[0];

// M-09: the scope's peak memory, CPU time and peak CPU share per job are the signal of T-43's revisit.
test("the detail of a finished job shows the memory peak, the CPU time with its peak share and the OOM kills of its scope, and unknown for unread ones", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), { ...SCOPE_READINGS, cpuPeakPercent: 37 });
	await finished(jobDir(p, UNREAD), { memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null });
	const read = limen(p, ["show", READ]);
	const unread = limen(p, ["show", UNREAD]);
	assert.deepEqual(
		[read.status, unread.status, scopeLine(read.stdout), scopeLine(unread.stdout)],
		[
			0,
			0,
			"  scope memory peak 50.0 MiB · CPU 2.5 s, peak 37% · OOM kills 0",
			"  scope memory peak unknown · CPU unknown, peak unknown · OOM kills unknown",
		],
		`${read.stdout}${read.stderr}${unread.stdout}${unread.stderr}`,
	);
});

/** The failure line of the detail `limen show` prints through a pipe. */
const failureLine = (stdout: string) => /^ {2}failure .+$/m.exec(stdout)?.[0];

// A-016 (1), R-034: the coordinator reads a failed job's kind, and for `quota` when the limit resets, in its detail.
test("the detail of a failed job shows its failure kind, and for quota its reset time or unknown", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const at = "2026-11-24T14:10:00.000Z";
	const failures = {
		"2026-11-24-quota-1a2b3c4d": { kind: "quota", detail: "error: limit", resetAt: "2026-11-24T15:00:00.000Z" },
		"2026-11-24-unread-5e6f7a8b": { kind: "quota", detail: "error: limit", resetAt: null },
		"2026-11-24-timeout-9a8b7c6d": { kind: "timeout", detail: "timeout after 5400000ms", resetAt: null },
	} as const;
	for (const [id, failure] of Object.entries(failures)) {
		const dir = jobDir(p, id);
		await writeRecord(dir, {
			state: "failed",
			label: "demo",
			branch: "limen/demo",
			startedAt: at,
			finishedAt: at,
			failure,
		});
		await writeFile(join(dir, "task.md"), "error limit\n");
		await writeFile(join(dir, "log"), `[limen ${at}] failed: ${failure.detail}\n`);
	}
	const shown = Object.keys(failures).map((id) => limen(p, ["show", id]));
	assert.deepEqual(
		shown.map((run) => [run.status, failureLine(run.stdout)]),
		[
			[0, "  failure quota · resets 2026-11-24T15:00:00.000Z"],
			[0, "  failure quota · resets unknown"],
			[0, "  failure timeout"],
		],
		shown.map((run) => `${run.stdout}${run.stderr}`).join("\n"),
	);
});

// A-044, z. 29: the task note is cut, so a done job is a plain done; an older record's open items stay readable as
// history (R-042 Decision 2).
test("the detail of a done job whose older record holds open checks shows it done, with one plain open-checks block", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const open = ["Tests: not proven. No run.", "Build: dropped."];
	await finished(jobDir(p, READ), SCOPE_READINGS, { openChecks: open });
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("  open-checks:");
	assert.deepEqual(
		[run.status, lines[0]?.startsWith("DONE demo · "), lines.slice(at + 1, at + 3), /open checks/i.test(run.stdout)],
		[0, true, open.map((line) => `    ${line}`), false],
		`${run.stdout}${run.stderr}`,
	);
});

/** A third finished job's id, beside `READ` and `UNREAD`. */
const OTHER = "2026-11-22-other-9a8b7c6d";

/** The line of the detail `limen show` prints through a pipe that starts with `name`. */
const namedLine = (stdout: string, name: string) => new RegExp(`^ {2}${name} .+$`, "m").exec(stdout)?.[0];

// D-244 (13), R-190 Decision (2): the record keeps the wait once the job left the queue, and only its wake read it.
test("the detail of a job that left the start queue shows its wait, with the diagnosis its record holds, and a job that never queued shows none", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const left = {
		since: "2026-11-22T09:00:00.000Z",
		diagnosedAt: null,
		diagnosis: null,
		leftAt: "2026-11-22T09:04:12.000Z",
	};
	const diagnosis = "CPU 10% idle (gate 25%), memory 80% free (gate 20%)";
	const diagnosed = { ...left, diagnosedAt: "2026-11-22T09:03:00.000Z", diagnosis };
	await finished(jobDir(p, READ), SCOPE_READINGS, { queueWait: left });
	await finished(jobDir(p, OTHER), SCOPE_READINGS, { queueWait: diagnosed });
	await finished(jobDir(p, UNREAD), SCOPE_READINGS);
	const shown = [READ, OTHER, UNREAD].map((id) => limen(p, ["show", id]));
	assert.deepEqual(
		shown.map((run) => [run.status, namedLine(run.stdout, "queue-wait")]),
		[
			[0, "  queue-wait 4m"],
			[0, `  queue-wait 4m (diagnosed: ${diagnosis})`],
			[0, undefined],
		],
		shown.map((run) => `${run.stdout}${run.stderr}`).join("\n"),
	);
});

// D-244 (13), R-152: the record keeps the job's time limit, which no view showed.
test("the detail of a job shows the time limit its route recorded, and none for a route with a null or no timeout", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const route = { engine: null, model: null, provider: null, thinking: null };
	await finished(jobDir(p, READ), SCOPE_READINGS, { route: { ...route, timeout: 10_800_000 } });
	await finished(jobDir(p, OTHER), SCOPE_READINGS, { route: { ...route, timeout: null } });
	await finished(jobDir(p, UNREAD), SCOPE_READINGS, { route });
	const shown = [READ, OTHER, UNREAD].map((id) => limen(p, ["show", id]));
	assert.deepEqual(
		shown.map((run) => [run.status, namedLine(run.stdout, "time-limit")]),
		[
			[0, "  time-limit 3h"],
			[0, undefined],
			[0, undefined],
		],
		shown.map((run) => `${run.stdout}${run.stderr}`).join("\n"),
	);
});

// R-190 (R-051 OP 6): nothing writes notify/herdr-prompt since a0.5.0, and the daily retire archives the older folders.
test("the detail of a job whose folder holds an older Limen's notify/herdr-prompt shows no herdr-wake, in the text and in the shown job", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	await finished(dir, SCOPE_READINGS);
	await mkdir(join(dir, "notify"), { recursive: true });
	await writeFile(join(dir, "notify", "herdr-prompt"), "prompted the coordinator's tab\n");
	const run = limen(p, ["show", READ]);
	withEnvironment(t, { LIMEN_HOME: p.parent });
	const { record } = await renderJobDirectory(p.root, join(p.root, ".limen", "jobs"), READ, "detail");
	const text = JSON.stringify(record);
	assert.deepEqual(
		[run.status, /herdr|prompted/.test(run.stdout), record.job?.phase, /herdr|prompted/i.test(text)],
		[0, false, "done", false],
		`${run.stdout}${run.stderr}${text}`,
	);
});

/** The done-by line of the detail `limen show` prints through a pipe. */
const doneByLine = (stdout: string) => /^ {2}done-by .+$/m.exec(stdout)?.[0];

// A-032, R-186 Decision (3): the coordinator reads who declared a job done in its detail, as its wake names it.
test("the detail of a done job the coordinator declared done shows done-by coordinator, and an engine's done shows none", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS, { stopRequested: "the work is complete", doneBy: "coordinator" });
	await finished(jobDir(p, UNREAD), SCOPE_READINGS);
	const [declared, engine] = [limen(p, ["show", READ]), limen(p, ["show", UNREAD])];
	assert.deepEqual(
		[declared.status, engine.status, doneByLine(declared.stdout), doneByLine(engine.stdout)],
		[0, 0, "  done-by coordinator", undefined],
		`${declared.stdout}${declared.stderr}${engine.stdout}${engine.stderr}`,
	);
});

// R-063 Decision 12: the coordinator reads what a job is checked against, and which publication of main it came from.
test("the detail of a job whose record names a ticket shows each recorded criterion with its ID and kind, and the published copy's commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const commit = "0123456789abcdef0123456789abcdef01234567";
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		ticket: "spec/features/active/F001-demo/ticket.md",
		criteria: [
			{ id: "AC-1", kind: "check", text: "npm test", timeoutMinutes: 5 },
			{ id: "AC-2", kind: "judgment", text: "It holds.", paths: ["src/", "docs/jobs.md"] },
		],
		criteriaCommit: commit,
	});
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("  criteria:");
	assert.deepEqual(
		[run.status, lines.slice(at + 1, at + 4)],
		[
			0,
			[
				`    spec/features/active/F001-demo/ticket.md in the published copy at ${commit}`,
				"    AC-1 Check [timeout: 5m]: `npm test`",
				"    AC-2 Judgment [paths: src/, docs/jobs.md]: It holds.",
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-159 Decision 10, step 6.5, T-10: the coordinator reads each ID's exit code at the job's tip from the command it ran,
// never from a wake (A-008), and a cut tail says what it left out and where the whole output is; the run's line is the
// one its wake carries (R-162 Decision 5).
test("the detail of a job whose record holds a criteria run shows its outcome at its tip, each ID's end, time and tail, and where a cut tail's whole is", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const tip = "0123456789abcdef0123456789abcdef01234567";
	const none = { lines: 0, bytes: 0 };
	const result = { signal: null, timedOut: false, tail: "", cut: none } as const;
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		ticket: "spec/features/active/F001-demo/ticket.md",
		criteria: [
			{ id: "AC-1", kind: "check", text: "npm test" },
			{ id: "AC-2", kind: "check", text: "npm run lint", timeoutMinutes: 5 },
		],
		criteriaCommit: tip,
		criteriaRuns: [
			{
				tip,
				startedAt: "2026-11-22T10:00:01.000Z",
				endedAt: "2026-11-22T10:31:00.000Z",
				outcome: "failed",
				reason: null,
				results: [
					{ ...result, id: "AC-1", command: "npm test", exit: 0, ms: 1500, tail: "ok" },
					{
						...result,
						id: "AC-2",
						command: "npm run lint",
						exit: 2,
						ms: 2400,
						tail: "a.ts:3 unused\n1 problem",
						cut: { lines: 40, bytes: 2048 },
					},
					{ ...result, id: "AC-gate", command: "true", exit: null, signal: "SIGTERM", timedOut: true, ms: 1_800_250 },
				],
				runner: { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-11-22T10:00:00.000Z" },
			},
		],
	});
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("  criteria-runs:");
	const whole = join(jobDir(p, READ), "criteria-runs", tip.slice(0, 12), "AC-2");
	assert.deepEqual(
		[run.status, at > 0 && lines.slice(at + 1, at + 9)],
		[
			0,
			[
				"    Criteria at 0123456789ab: failed (1 of 3 passed; failed AC-2, AC-gate)",
				"    AC-1 exit 0 1.5s",
				"      ok",
				"    AC-2 exit 2 2.4s",
				`      [cut here: 40 lines, 2,048 bytes left out above; the whole output is ${whole}]`,
				"      a.ts:3 unused",
				"      1 problem",
				"    AC-gate timed out after 30 min, ended by SIGTERM 1800.3s",
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-162 Decision 8 (2): the wake names this command for a run's reason and never the reason (A-008), so the coordinator
// reads why a run is not run here, on the run's line.
test("the detail of a job whose criteria run is not run shows the reason Limen recorded on the run's line", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const tip = "0123456789abcdef0123456789abcdef01234567";
	const reason = "AC-gate not run: the limits file sets no gateCommand\nthe owner sets it";
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 1, at: "2026-11-22T10:00:00.000Z" };
	const at = { startedAt: "2026-11-22T10:00:01.000Z", endedAt: "2026-11-22T10:01:00.000Z" };
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		ticket: "spec/features/active/F001-demo/ticket.md",
		criteriaRuns: [{ tip, ...at, outcome: "not run", reason, results: [], runner }],
	});
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	assert.deepEqual(
		[run.status, lines[lines.indexOf("  criteria-runs:") + 1]],
		[
			0,
			"    Criteria at 0123456789ab: not run: AC-gate not run: the limits file sets no gateCommand the owner sets it",
		],
		`${run.stdout}${run.stderr}`,
	);
});

// A-013, R-064 Decision 8: the coordinator reads the verdict Limen parsed, each answer and the count of findings.
test("the detail of a done review shows its verdict line, one line per answer and its findings by weight", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const finding = { certainty: "observed", text: "a slow test", evidence: "test/a.test.ts:3" } as const;
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		role: "reviewer",
		candidate: "0123456789abcdef0123456789abcdef01234567",
		review: {
			verdict: "FAIL",
			sha: "0123456789abcdef",
			reason: null,
			answers: [
				{ id: "AC-1", answer: "not met", evidence: "the lock is never taken" },
				{ id: "AC-tests", answer: "met", evidence: "no test changed" },
			],
			findings: [
				{ ...finding, weight: "blocking", certainty: "proven" },
				{ ...finding, weight: "note" },
				{ ...finding, weight: "note" },
			],
		},
	});
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("  review:");
	assert.deepEqual(
		[run.status, lines.slice(at + 1, at + 5)],
		[
			0,
			[
				"    Verdict: FAIL 0123456789ab (1 blocking)",
				"    AC-1: not met",
				"    AC-tests: met",
				"    Findings: 1 blocking, 2 notes",
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// A-035, A-008, R-070 Change 7: the wake names the filed file, or that there is none; this command prints the reason.
test("the detail of a done review shows its filing: the file and its commit once filed, and the reason once not filed", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const runner = { unit: "limen-run-1a2b3c4d.scope", starts: 2, at: "2026-12-07T10:00:00.000Z" } as const;
	const commit = "89abcdef0123456789abcdef0123456789abcdef";
	const path = "spec/features/active/F001-demo/review-1.md";
	const reason = "the pre-commit hook of the project rejected it\nwith two lines (HOOK_REJECTED)";
	const endedAt = runner.at;
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		role: "reviewer",
		filing: { outcome: "filed", path, commit, runner, endedAt },
	});
	await finished(jobDir(p, UNREAD), SCOPE_READINGS, {
		role: "reviewer",
		filing: { outcome: "not filed", reason, runner, endedAt },
	});
	const filingLines = (id: string) => {
		const run = limen(p, ["show", id]);
		const lines = run.stdout.split("\n");
		return [run.status, lines[lines.indexOf("  filing:") + 1]];
	};
	assert.deepEqual(
		[filingLines(READ), filingLines(UNREAD)],
		[
			[0, `    Filed: ${path} in ${commit}`],
			[0, "    Filed: no: the pre-commit hook of the project rejected it with two lines (HOOK_REJECTED)"],
		],
	);
});

// T-24, R-069 Decision (2): the round a job's record holds is the one its wake and its label name.
test("the detail of a job whose record holds a review round shows the round on its own line", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const ticket = "spec/features/active/F001-demo/ticket.md";
	await finished(jobDir(p, READ), SCOPE_READINGS, { role: "worker", ticket, round: 2 });
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, run.stdout.split("\n").filter((line) => line.startsWith("  round"))],
		[0, ["  round 2"]],
		`${run.stdout}${run.stderr}`,
	);
});

/** The lines of the land block of the detail `limen show` prints through a pipe, each without its indent. */
function landBlock(stdout: string): string[] {
	const lines = stdout.split("\n");
	const at = lines.indexOf("  land:");
	const block = at < 0 ? [] : lines.slice(at + 1);
	const end = block.findIndex((line) => !line.startsWith("    "));
	return (end < 0 ? block : block.slice(0, end)).map((line) => line.slice(4));
}

// A-012, R-185 Change 3: the wake states a land met or blocked by its code alone; this command prints the reading.
test("the detail of a done job whose land's conditions hold shows Land: conditions met", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	const run = limen(p, ["show", id]);
	assert.deepEqual([run.status, landBlock(run.stdout)], [0, ["Land: conditions met"]], `${run.stdout}${run.stderr}`);
});

// A-008, R-185 Decision (1): the refusal's whole text reaches the coordinator here, as its own command's output.
test("the detail of a done job whose land is blocked shows Land: blocked: with the refusal's message and its next", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const reviewer = await landable(p, id);
	const tip = git(p.root, "rev-parse", jobRecord(p, id)?.branch ?? "");
	await editRecord(jobDir(p, reviewer), () => ({
		review: { verdict: "FAIL", sha: tip.slice(0, 12), reason: null, answers: [], findings: [BLOCKING] },
	}));
	const run = limen(p, ["show", id]);
	const branch = jobRecord(p, id)?.branch ?? "";
	assert.deepEqual(
		[run.status, landBlock(run.stdout)],
		[
			0,
			[
				`Land: blocked: land refused: the newest review of ${branch}, job ${reviewer}, is a FAIL at ${tip.slice(0, 12)}, and no land overrides a FAIL; read its blocking findings with limen show ${reviewer} --result, fix them in a continuation of job ${id}, then review the new tip`,
				`Next: limen show ${reviewer} --result`,
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

/** A blocking, proven finding, which a FAIL needs (T-08). */
const BLOCKING = {
	weight: "blocking",
	certainty: "proven",
	text: "the lock is never taken",
	evidence: "a.ts:1",
} as const;

/** When the landed jobs of the tests below landed. */
const LANDED_AT = "2026-11-22T10:30:00.000Z";

/**
 * Makes a commit that adds `file` on a new branch `branch` of the plant's checkout `root`, then goes back to main;
 * returns main's commit, which the branch starts from.
 */
async function commitOnNewBranch(root: string, branch: string, file: string): Promise<string> {
	const base = git(root, "rev-parse", "HEAD");
	git(root, "switch", "-q", "-c", branch);
	await writeFile(join(root, file), "work\n");
	git(root, "add", file);
	git(root, "commit", "-q", "-m", `add ${file}`);
	git(root, "switch", "-q", "main");
	return base;
}

/** The lines of the diff block of the detail `limen show` prints through a pipe, up to the log block every job here has. */
function diffBlock(stdout: string): string[] {
	const lines = stdout.split("\n");
	const at = lines.indexOf("  diff:");
	const block = at < 0 ? [] : lines.slice(at + 1);
	const end = block.indexOf("  log:");
	return end < 0 ? block : block.slice(0, end);
}

// A-117, z. 12: the land's `cleaned` step and the daily prune delete a landed job's branch, so its record gives the diff.
test("the detail of a landed job whose branch was deleted shows the diffstat of its marker's from to its landed commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const from = await commitOnNewBranch(p.root, "limen/demo", "landed.txt");
	git(p.root, "merge", "-q", "--no-ff", "--no-edit", "limen/demo");
	const sha = git(p.root, "rev-parse", "HEAD");
	git(p.root, "branch", "-q", "-D", "limen/demo");
	const land = { closed: { sha: null, at: LANDED_AT }, cleaned: { at: LANDED_AT } };
	await finished(jobDir(p, READ), SCOPE_READINGS, { landed: { sha, from, at: LANDED_AT }, land });
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, diffBlock(run.stdout), /fatal|unavailable/.test(run.stdout)],
		[0, ["  landed.txt | 1 +", "   1 file changed, 1 insertion(+)"], false],
		`${run.stdout}${run.stderr}`,
	);
});

// A-117: a marker of `limen ticket done`, of the migration or of a land before R-055 holds no `from` to diff from.
test("the detail of a landed job whose marker holds no from shows one line with its landed commit and time", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const sha = git(p.root, "rev-parse", "HEAD");
	await finished(jobDir(p, READ), SCOPE_READINGS, { landed: { sha, at: LANDED_AT } });
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, diffBlock(run.stdout), /fatal|unavailable/.test(run.stdout)],
		[0, [`  landed in ${sha.slice(0, 12)} at ${LANDED_AT}`], false],
		`${run.stdout}${run.stderr}`,
	);
});

// A-117, z. 12: a migrated marker may name a commit the repository lost; git's words about it are no diff.
test("the detail of a landed job whose landed commit the repository does not hold shows one line with that commit", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const from = git(p.root, "rev-parse", "HEAD");
	const sha = "0123456789abcdef0123456789abcdef01234567";
	await finished(jobDir(p, READ), SCOPE_READINGS, { landed: { sha, from, at: LANDED_AT } });
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, diffBlock(run.stdout), /fatal|unavailable/.test(run.stdout)],
		[0, [`  landed in 0123456789ab at ${LANDED_AT}`], false],
		`${run.stdout}${run.stderr}`,
	);
});

test("the detail of a job with no landed marker whose branch exists shows the live diffstat of its branch", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitOnNewBranch(p.root, "limen/demo", "work.txt");
	await finished(jobDir(p, READ), SCOPE_READINGS);
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, diffBlock(run.stdout)],
		[0, ["  work.txt | 1 +", "   1 file changed, 1 insertion(+)"]],
		`${run.stdout}${run.stderr}`,
	);
});

// D-076: the golden test of the whole output.
test("limen show: the detail of a finished job, by its token, with its branch's diff, its log and its scope", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await commitOnNewBranch(p.root, "limen/demo", "work.txt");
	await finished(jobDir(p, READ), { ...SCOPE_READINGS, cpuPeakPercent: 37 });
	const tip = git(p.root, "rev-parse", "limen/demo").slice(0, 12);
	const run = limen(p, ["show", "1a2b3c4d"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(run.stdout.split("\n"), [
		"DONE demo · id 2026-11-22-scope-1a2b3c4d · branch limen/demo · elapsed 0s · silent 0s",
		"  diff:",
		"  work.txt | 1 +",
		"   1 file changed, 1 insertion(+)",
		"  log:",
		"  [limen 2026-11-22T10:00:00.000Z] done: pi exited 0",
		"  scope memory peak 50.0 MiB · CPU 2.5 s, peak 37% · OOM kills 0",
		"  land:",
		`    Land: blocked: land refused: no review of limen/demo is recorded, and its change touches work.txt outside spec/, so it lands only on a PASS at the commit it merges, ${tip}; review that commit`,
		'{"class":"ok","code":null,"next":null}',
		"",
	]);
});

/** A worker's question to the owner, as `limen ask` writes it into the record. */
const QUESTION = {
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

// T-05 (1), A-008: the wake names the question's number only, so `limen show` is the command that prints the question.
test("T-05: the detail of a job that asked the owner shows its question's block, when it was asked and whether it is open", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS, { state: "needs-decision", role: "worker", question: QUESTION });
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	const at = lines.indexOf("  question:");
	assert.deepEqual(
		[run.status, lines.slice(at + 1, at + 8)],
		[
			0,
			[
				"    Q-007 (decision): Export dates in UTC or in local time?",
				"    What I know: the ticket names no time zone",
				"    Options: a) UTC; b) local time",
				"    I recommend a, because the files are compared across machines",
				"    Committed: the export",
				"    Blocked: the date format",
				"    Asked at 2026-12-04T09:00:00.000Z; open.",
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// T-05 (3), R-180 Change 7: an owner's answer holds no source, so the detail names the decision entry that records it.
test("the detail of a job whose question the owner's decision answered names that decision and quotes the owner's words", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const answer = { decision: "D-003", quote: "Daty eksportujemy zawsze w UTC", at: "2026-12-04T10:00:00.000Z" };
	await finished(jobDir(p, READ), SCOPE_READINGS, {
		state: "needs-decision",
		role: "worker",
		question: { ...QUESTION, answer },
	});
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, run.stdout.split("\n").find((line) => line.includes("Asked at"))],
		[
			0,
			`    Asked at 2026-12-04T09:00:00.000Z; answered at 2026-12-04T10:00:00.000Z: the owner's decision D-003, quoting "Daty eksportujemy zawsze w UTC".`,
		],
		`${run.stdout}${run.stderr}`,
	);
});

/** The tokens line and the unpriced line of the detail `limen show` prints through a pipe; "" for one it lacks. */
const costLines = (stdout: string) => [
	/^ {2}tokens .+$/m.exec(stdout)?.[0] ?? "",
	/^ {2}unpriced .+$/m.exec(stdout)?.[0] ?? "",
];

/** The transcript of the finished job `dir`: a turn of `model` and a compaction after it, each with its tokens. */
async function transcript(dir: string, model: string): Promise<void> {
	const usage = (input: number, output: number, cacheRead: number, cacheWrite: number) => ({
		input,
		output,
		cacheRead,
		cacheWrite,
	});
	const turn = {
		role: "assistant",
		content: [],
		provider: "pi-claude",
		model,
		usage: usage(1_000, 500, 100_000, 10_000),
	};
	const lines = [
		{ type: "message", id: "a", parentId: null, timestamp: "2026-11-22T10:00:01.000Z", message: turn },
		{
			type: "compaction",
			id: "c",
			parentId: "a",
			timestamp: "2026-11-22T10:00:02.000Z",
			summary: "the work so far",
			firstKeptEntryId: "a",
			tokensBefore: 900_000,
			usage: usage(2_000, 1_000, 0, 20_000),
		},
	];
	await mkdir(join(dir, "session"));
	await writeFile(
		join(dir, "session", "2026-11-22T10-00-00-000Z_0b1c.jsonl"),
		lines.map((line) => `${JSON.stringify(line)}\n`).join(""),
	);
}

/** Writes the seat's price file of the project whose parent is `parent` with the rates of `claude-opus-5-5`. */
async function prices(parent: string): Promise<string> {
	const path = join(parent, ".limen", "prices.json");
	await mkdir(join(parent, ".limen"), { recursive: true });
	const models = { "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.5, cacheWrite: 5 } };
	await writeFile(path, JSON.stringify({ version: 1, readAt: "2026-11-22T10:00:00.000Z", models }));
	return path;
}

// R-129: the bridge's turns are on `pi-claude`, priced at the catalog's rates of the model after the provider.
test("the detail of a job adds the cost of its turns and its compaction to its tokens line, at the price file's rates", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS);
	await transcript(jobDir(p, READ), "claude-opus-5-5");
	await prices(p.parent);
	const run = limen(p, ["show", READ]);
	// The turn 0.004 + 0.01 + 0.05 + 0.08 and the compaction, at its turn's model, 0.008 + 0.02 + 0.16, in dollars.
	assert.deepEqual(
		[run.status, costLines(run.stdout)],
		[0, ["  tokens 1 turns · input 3,000 · output 1,500 · cache read 100,000 · cache write 30,000 · cost $0.33", ""]],
		`${run.stdout}${run.stderr}`,
	);
});

// T-01, z. 10: a price the file does not give is unknown, never 0, and the line under the tokens says why.
test("the detail of a job whose model has no rates shows its cost unknown, and the unpriced line names the model and the file", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS);
	await transcript(jobDir(p, READ), "claude-opus-4-7");
	const path = await prices(p.parent);
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, costLines(run.stdout)],
		[
			0,
			[
				"  tokens 1 turns · input 3,000 · output 1,500 · cache read 100,000 · cache write 30,000 · cost unknown",
				`  unpriced 2 entries: no rates for claude-opus-4-7 in ${path}`,
			],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-129 Decision 5 (F1), z. 16: a job can write its transcript, so the model id it names reaches the coordinator escaped.
test("the detail of a job whose transcript names a model id with a newline keeps the model and unpriced lines one line each", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS);
	await transcript(jobDir(p, READ), "claude\nforged: line");
	const path = await prices(p.parent);
	const run = limen(p, ["show", READ]);
	const lines = run.stdout.split("\n");
	assert.deepEqual(
		[
			run.status,
			lines.filter((line) => /^ {2}(model|unpriced) /.test(line)),
			lines.some((line) => line.startsWith("forged")),
		],
		[
			0,
			[
				"  model pi-claude/claude\\nforged: line",
				`  unpriced 2 entries: no rates for claude\\nforged: line in ${path}`,
			],
			false,
		],
		`${run.stdout}${run.stderr}`,
	);
});

/** A wrapper that is gone: a pid no process holds, under this boot, as a wrapper killed alone leaves it. */
const DEAD = { pid: 2_147_483_646, born: "1", bootId: platform.bootId() ?? null };

// T-04, R-032 (d): a read shows a dead job's state without writing it; only the seat sweep finalizes it.
test("the detail of a running job whose wrapper is dead says wrapper dead; limen-sweep will finalize, and show leaves it running", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = "2026-11-24-dead-1a2b3c4d";
	const dir = jobDir(p, id);
	const at = new Date().toISOString();
	await writeRecord(dir, { state: "running", label: "demo", branch: "limen/demo", identity: DEAD, startedAt: at });
	await writeFile(join(dir, "task.md"), "block\n");
	await writeFile(join(dir, "log"), `[limen ${at}] worker started\n`);
	const before = snapshot(p.root);
	const run = limen(p, ["show", id], { env: { LIMEN_REAP_CONFIRM_MS: "1" } });
	assert.deepEqual(
		[
			run.status,
			run.stdout.split("\n")[0]?.includes(" · wrapper dead; limen-sweep will finalize · "),
			jobRecord(p, id)?.state,
		],
		[0, true, "running"],
		`${run.stdout}${run.stderr}`,
	);
	assert.deepEqual(snapshot(p.root), before);
});

/** A done job in the folder `dir` whose result file holds `result`; the path of that file. */
async function withResult(dir: string, result: string): Promise<string> {
	await finished(dir, SCOPE_READINGS);
	await writeFile(join(dir, "result"), result);
	return join(dir, "result");
}

// A-008, z. 15: the job's text reaches the coordinator only as the result of a command it ran, never in a wake.
test("show --result prints a short result whole, after a line with its size and its file's path, and writes nothing", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const path = await withResult(jobDir(p, READ), "PASS abc1234\n- note: the log is long\n");
	const before = snapshot(p.root);
	const run = limen(p, ["show", READ, "--result"]);
	assert.deepEqual(
		[run.status, outputText(run)],
		[0, `The result of job ${READ}: 36 characters, the whole of ${path}.\nPASS abc1234\n- note: the log is long\n`],
		`${run.stdout}${run.stderr}`,
	);
	assert.deepEqual(snapshot(p.root), before);
});

// T-10, z. 6: content a command fetches says, when cut, how much was left out and where the whole is (Decision 1).
test("show --result cuts a result after 8,000 characters, counted as characters, and names what it left out and the file", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const path = await withResult(jobDir(p, READ), `${"a".repeat(7_990)}${"é".repeat(20)}tail\n`);
	const run = limen(p, ["show", READ, "--result"]);
	assert.deepEqual(
		[run.status, outputText(run)],
		[
			0,
			[
				`The result of job ${READ}: the first 8,000 characters of its 8,035 bytes in ${path}.`,
				`${"a".repeat(7_990)}${"é".repeat(10)}`,
				`[cut here: 25 more bytes; the whole result is ${path}]`,
				"",
			].join("\n"),
		],
		`${run.stdout.slice(-400)}${run.stderr}`,
	);
});

// R-051 Decision 8 (F7), T-10: `--result` read the whole file before its cut, and a job can write a result of any size.
test("show --result of a result far larger than its bound reads only the bound and prints the cut with the file's full size", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	const path = await withResult(dir, "word ".repeat(10_000));
	// 8 GiB, past what one read of a whole file in Node can take; the file is sparse, so it costs no disk.
	await truncate(path, 8 * 1024 ** 3);
	const run = limen(p, ["show", READ, "--result"]);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[run.status, lines[0], lines[1]?.length, lines[2], lines.length],
		[
			0,
			`The result of job ${READ}: the first 8,000 characters of its 8,589,934,592 bytes in ${path}.`,
			8_000,
			`[cut here: 8,589,926,592 more bytes; the whole result is ${path}]`,
			4,
		],
		`${run.stdout.slice(0, 400)}${run.stderr}`,
	);
});

// R-190 (R-051 OP 6): the bytes left were counted from the shown text, where each invalid byte became U+FFFD, 3 bytes.
test("show --result of a result of invalid UTF-8 bytes counts the bytes left from the bytes its shown characters came from", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	await finished(dir, SCOPE_READINGS);
	const path = join(dir, "result");
	await writeFile(path, Buffer.alloc(8_010, 0xff));
	const run = limen(p, ["show", READ, "--result"]);
	assert.deepEqual(
		[run.status, outputText(run).split("\n")],
		[
			0,
			[
				`The result of job ${READ}: the first 8,000 characters of its 8,010 bytes in ${path}.`,
				"�".repeat(8_000),
				`[cut here: 10 more bytes; the whole result is ${path}]`,
				"",
			],
		],
		`${run.stdout.slice(-400)}${run.stderr}`,
	);
});

// R-051 Decision 8 (F8): the wake named a result with a second name, with its size and the command, which refused it.
test("BAD_DATA: a result with a second name is refused by show --result and named not readable, with no size, in the wake", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	await finished(dir, SCOPE_READINGS);
	const other = join(p.parent, "other-name.txt");
	await writeFile(other, "a file with two names\n");
	await link(other, join(dir, "result"));
	const run = limen(p, ["show", READ, "--result"]);
	const header = completionWake(dir).split("\n");
	assert.deepEqual(
		[run.status, readOutcome(run).code, header.filter((line) => line.startsWith("Result:"))],
		[
			4,
			"BAD_DATA",
			[`Result: not readable: ${join(dir, "result")}: expected a regular file with one name, got "2 names"`],
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-051 Decision 8 (F6): the advisory wake names the note's source and time, and `limen show` prints its text.
test("the detail of a running job prints its advisory note from the record", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	const at = new Date().toISOString();
	const text = "queued for 31m without a start: CPU 10% idle (gate 25%)";
	const identity = await processIdentity();
	const advisory = { text, at, source: "queue" } as const;
	await writeRecord(dir, { state: "running", label: "demo", branch: "limen/demo", identity, startedAt: at, advisory });
	await writeFile(join(dir, "task.md"), "block\n");
	await writeFile(join(dir, "log"), `[limen ${at}] worker started\n`);
	const run = limen(p, ["show", READ]);
	assert.deepEqual(
		[run.status, run.stdout.split("\n").filter((line) => line.startsWith("  advisory "))],
		[0, [`  advisory ${text}`]],
		`${run.stdout}${run.stderr}`,
	);
});

// R-051 Decision 6 (F3): `--result` followed a link at `result` to any file the coordinator's account reads, while the
// wake took the file without following it.
test("BAD_DATA: show --result refuses a result that is a symbolic link, names the file, and prints nothing of its target", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const dir = jobDir(p, READ);
	await finished(dir, SCOPE_READINGS);
	const target = join(p.parent, "elsewhere.txt");
	await writeFile(target, "a file outside the job\n");
	await symlink(target, join(dir, "result"));
	const run = limen(p, ["show", READ, "--result"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			run.stderr.includes(`${join(dir, "result")}: expected a regular file`),
			`${run.stdout}${run.stderr}`.includes("outside the job"),
		],
		[4, "BAD_DATA", true, false],
		`${run.stdout}${run.stderr}`,
	);
});

test("show --result of a job with no result says so and names the file it looked for", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	await finished(jobDir(p, READ), SCOPE_READINGS);
	const run = limen(p, ["show", READ, "--result"]);
	assert.deepEqual(
		[run.status, outputText(run)],
		[0, `Job ${READ} has no result: ${join(jobDir(p, READ), "result")} does not exist.\n`],
		`${run.stdout}${run.stderr}`,
	);
});

// R-005 cut hosted jobs; the files an old one left beside a job's own are no part of what a read shows.
test("limen status and limen show <id> show an old terminal hosted job as they show it without its hosted files", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	const id = spawnJob(p, "commit");
	await jobEnded(p, id, t.signal);
	const reads = () => [limen(p, ["status"]), limen(p, ["show", id])];
	const before = reads();
	await addHostedFiles(jobDir(p, id));
	const after = reads();
	assert.deepEqual(
		after.map((run) => [run.status, run.stderr]),
		[
			[0, ""],
			[0, ""],
		],
	);
	assert.deepEqual(after, before);
});
