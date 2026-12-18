// `limen migrate`: each step that brings an older project's jobs, tickets, board, hooks and map to the current formats.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync, utimesSync } from "node:fs";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { readRun } from "../../src/job/group-registry.ts";
import { readProgressSync, readRecordSync } from "../../src/job/record.ts";
import { OLDER_PROJECT_KIND } from "../../src/picture/picture-model.ts";
import { judgeCommits } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import { GUARD_MARKER, mainGuardState, mainGuardText } from "../../src/project/main-guard.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { CUT_ROUTE } from "../../src/project/routes.ts";
import { generateBoard, treeBoard } from "../../src/spec/board.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	git,
	installHook,
	limen,
	RUN_STARTED,
	republish,
	switchModules,
	type TestProject,
	TICKET,
	testProject,
	writeLimits,
	writeRecord,
} from "../test-project.ts";

/** A project with no job yet; removed after the test. */
async function project(t: TestContext): Promise<TestProject> {
	const p = await testProject();
	t.after(() => p.cleanup());
	return p;
}

/** Writes the folder `id` of the older record with `files`, each a path below the folder and its text. */
async function oldFolder(p: TestProject, id: string, files: Readonly<Record<string, string>>): Promise<string> {
	const dir = join(p.root, ".limen", "jobs", id);
	await mkdir(dir, { recursive: true });
	for (const [name, text] of Object.entries(files)) {
		await mkdir(dirname(join(dir, name)), { recursive: true });
		await writeFile(join(dir, name), text);
	}
	return dir;
}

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

const STARTED = "2026-11-01T10:00:00.000Z";
const FINISHED = "2026-11-01T11:00:00.000Z";
const QUEUED = '{"since":"2026-11-01T09:59:00.000Z","detail":"the seat is busy","ahead":1}\n';
/** The content files of a job: they stay as they are. */
const CONTENT = {
	"task.md": "do the old work\n",
	log: "[limen 2026-11-01T10:00:01.000Z] worker started\n",
	result: "the old result\n",
	"note.md": "a note\n",
	"note.first.md": "the first note\n",
	"start-notice": "started\n",
	"session/2026-11-01T10-00-00Z_a.jsonl": '{"type":"session"}\n',
	"notify/seat/_terminal.stopped.1": "",
	"steer/inbox/0001": "steer me\n",
	"recovery/claim": "x\n",
	cleanup: "[limen 2026-11-01T11:00:01.000Z] termination unconfirmed\n",
	"herdr/mode": "watch\n",
};
/** A stopped job of an older Limen with a file for every value its record holds. */
const OLD_JOB = {
	state: "stopped\n",
	"started-at": `${STARTED}\n`,
	"finished-at": `${FINISHED}\n`,
	label: "F001 old work\n",
	branch: "limen/f001-old\n",
	worktree: "/work/trees/f001-old\n",
	base: "0123abc\n",
	role: "worker\n",
	repo: "app\n",
	candidate: "4567def\n",
	parent: "2026-10-31-parent-1a2b3c4d\n",
	group: "g1\n",
	team: "team-1\n",
	"origin-tab": "tab-1\n",
	"origin-pane": "pane-2\n",
	"origin-session": "session-3\n",
	spawner: "the coordinator in tab-1\n",
	"spawned-by": "2026-10-31-boss-1a2b3c4d\n",
	priority: "2\n",
	engine: "pi\n",
	model: "anthropic/claude-opus\n",
	"extensions.json": '["/work/ext/one.ts"]\n',
	starting: "4241\n",
	pid: "4242\n",
	born: "123456\n",
	queued: QUEUED,
	"stop-requested": "the owner stopped it\n",
	advisory: "tool stall observation uncertain\n",
	"stop-reason": "stop\n",
	"open-checks": "check one\ncheck two\n",
	commits: "abc1234 first\ndef5678 second\n",
	versions: "pi 1.2.3\n",
	"tool-calls": "7\n",
	"last-tool": "bash\n",
	activity: "tool\n",
	...CONTENT,
};

// T-28 (3): an operation that moves data loses nothing; every value of the older files is in the record or the
// progress file, and every content file stays byte for byte.
test("limen migrate: a valid older job becomes a record holding every value of its files, and its content files stay", async (t) => {
	const p = await project(t);
	const id = "2026-11-01-f001-old-1a2b3c4d";
	const dir = await oldFolder(p, id, OLD_JOB);
	const advisoryAt = new Date(statSync(join(dir, "advisory")).mtimeMs).toISOString();
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const { migrated, ...record } = readRecordSync(dir) ?? assert.fail("no record written");
	assert.ok(migrated && Number.isFinite(Date.parse(migrated.at)), "the record is marked migrated");
	assert.deepEqual(record, {
		version: 1,
		id,
		state: "stopped",
		transitions: [
			{ from: null, to: "starting", at: STARTED },
			{ from: null, to: "stopped", at: FINISHED },
		],
		identity: { pid: 4242, born: "123456", bootId: null },
		label: "F001 old work",
		branch: "limen/f001-old",
		worktree: "/work/trees/f001-old",
		base: "0123abc",
		role: "worker",
		repo: "app",
		origin: { tab: "tab-1", pane: "pane-2", session: "session-3" },
		group: "g1",
		team: "team-1",
		parent: "2026-10-31-parent-1a2b3c4d",
		spawner: "the coordinator in tab-1",
		spawnedBy: "2026-10-31-boss-1a2b3c4d",
		candidate: "4567def",
		priority: 2,
		route: { engine: "pi", model: "anthropic/claude-opus", provider: null, thinking: null },
		extensions: ["/work/ext/one.ts"],
		spawnerPid: 4241,
		startedAt: STARTED,
		finishedAt: FINISHED,
		failure: null,
		sideFailures: [],
		queued: { since: "2026-11-01T09:59:00.000Z", detail: "the seat is busy", ahead: 1 },
		stopRequested: "the owner stopped it",
		advisory: { text: "tool stall observation uncertain", at: advisoryAt },
		stopReason: "stop",
		openChecks: ["check one", "check two"],
		commits: ["abc1234 first", "def5678 second"],
		versions: "pi 1.2.3",
	});
	assert.deepEqual(readProgressSync(dir), { activity: "tool", lastTool: "bash", toolCalls: 7 });
	assert.deepEqual(tree(dir), {
		...CONTENT,
		"record.json": readFileSync(join(dir, "record.json"), "utf8"),
		"progress.json": readFileSync(join(dir, "progress.json"), "utf8"),
	});
});

test("a folder without a state or with a state Limen does not know moves unchanged to .limen/unmigrated/", async (t) => {
	const p = await project(t);
	const orphan = "2026-11-02-orphan-1a2b3c4d";
	const odd = "2026-11-02-odd-5e6f7a8b";
	await oldFolder(p, orphan, { label: "never published\n", "task.md": "orphan\n" });
	await oldFolder(p, odd, { state: "paused\n", label: "odd\n", log: "odd log\n" });
	const before = {
		orphan: tree(join(p.root, ".limen", "jobs", orphan)),
		odd: tree(join(p.root, ".limen", "jobs", odd)),
	};
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const unmigrated = join(p.root, ".limen", "unmigrated");
	assert.deepEqual([tree(join(unmigrated, orphan)), tree(join(unmigrated, odd))], [before.orphan, before.odd]);
	assert.deepEqual(readdirSync(join(p.root, ".limen", "jobs")), []);
	const report = outputText(run);
	assert.ok(report.includes(`job ${orphan}: move to .limen/unmigrated/${orphan}: no state\n`), report);
	assert.ok(report.includes(`job ${odd}: move to .limen/unmigrated/${odd}: unknown state "paused"\n`), report);
});

// T-28 (3): a value its field cannot hold stays in its file, and the report names it.
test("a born that is not in clock ticks stays in its file, the record's born is null, and the report names it", async (t) => {
	const p = await project(t);
	const id = "2026-11-03-born-1a2b3c4d";
	const dir = await oldFolder(p, id, { state: "done\n", "task.md": "x\n", log: "", pid: "4242\n", born: "10:00\n" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(readRecordSync(dir)?.identity, { pid: 4242, born: null, bootId: null });
	assert.equal(readFileSync(join(dir, "born"), "utf8"), "10:00\n");
	const report = outputText(run);
	assert.ok(report.includes(`job ${id}: migrate (done); kept born: not in clock ticks\n`), report);
});

// T-28 (3): before R-021, finalizeJob removed `pid` before `born`, so a finished folder can hold a start time with no
// pid; no identity of the record takes it, so it stays in its file and the report names it.
test("a born without a usable pid stays in its file, the record has no identity, and the report names it", async (t) => {
	const p = await project(t);
	const id = "2026-11-03-born-2b3c4d5e";
	const dir = await oldFolder(p, id, { state: "done\n", "task.md": "x\n", log: "", born: "123456\n" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(readRecordSync(dir)?.identity, null);
	assert.equal(readFileSync(join(dir, "born"), "utf8"), "123456\n");
	const report = outputText(run);
	assert.ok(report.includes(`job ${id}: migrate (done); kept born: no usable pid\n`), report);
});

// The group owner's identity carries its own start time, so the folder's `born` is not the identity's either.
test("a born without a usable pid stays in its file when the record takes the group owner's identity", async (t) => {
	const p = await project(t);
	const id = "2026-11-03-born-3c4d5e6f";
	const owner = '{"pid":4243,"born":"654321"}\n';
	const files = { state: "done\n", "task.md": "x\n", log: "", born: "123456\n", "group-owner.json": owner };
	const dir = await oldFolder(p, id, files);
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(readRecordSync(dir)?.identity, { pid: 4243, born: "654321", bootId: null });
	assert.equal(readFileSync(join(dir, "born"), "utf8"), "123456\n");
	const report = outputText(run);
	assert.ok(report.includes(`job ${id}: migrate (done); kept born: no usable pid\n`), report);
});

test("a job without task.md or log migrates, and the report notes the missing content", async (t) => {
	const p = await project(t);
	const id = "2026-11-03-bare-1a2b3c4d";
	const dir = await oldFolder(p, id, { state: "done\n", label: "bare\n" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(readRecordSync(dir)?.state, "done");
	assert.ok(outputText(run).includes(`job ${id}: migrate (done); no task.md; no log\n`), outputText(run));
});

// D-057 (7.7): without `finished-at` the finish time is when `state` was last written, so a reader keyed by it sees
// the time it saw before.
test("a terminal job without finished-at takes its finish time from the modification time of its state file", async (t) => {
	const p = await project(t);
	const dir = await oldFolder(p, "2026-11-03-untimed-1a2b3c4d", { state: "failed\n", "task.md": "x\n", log: "" });
	const ended = new Date("2026-11-03T08:00:00.000Z");
	utimesSync(join(dir, "state"), ended, ended);
	assert.equal(limen(p, ["migrate"]).status, 0);
	assert.equal(readRecordSync(dir)?.finishedAt, ended.toISOString());
});

// T-20 (6): an id of the older format, which ends in 4 hex digits, is named only by its full id.
test("the report names an id of the older 4-hex format as one that only its full id names", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-01-02-old-1a2b", { state: "done\n", "task.md": "x\n", log: "" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(outputText(run).includes("older id 2026-01-02-old-1a2b: only its full id names it\n"), outputText(run));
});

// T-20 (6): two ids that end in the same token cannot be told apart by it.
test("the report names a token two job ids share", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-04-one-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	await oldFolder(p, "2026-11-05-two-1a2b3c4d", { state: "failed\n", "task.md": "x\n", log: "" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const line =
		"token 1a2b3c4d is shared by 2026-11-04-one-1a2b3c4d, 2026-11-05-two-1a2b3c4d: only their full ids name them\n";
	assert.ok(outputText(run).includes(line), outputText(run));
});

/** The report line of the token that a done job shares only with the folder of an orphan that the run moves. */
const SHARED_WITH_UNMIGRATED =
	"token 1a2b3c4d names job 2026-11-16-done-1a2b3c4d; it also ends 2026-11-16-orphan-1a2b3c4d in .limen/unmigrated/, which no reference names\n";

// R-022 (`review.md` → Round 3): the resolver counts a token's owners among .limen/jobs/ only, so a token that one job
// shares with folders of .limen/unmigrated/ still names that job, and those folders have no reference (R-031 archives
// no folder of .limen/unmigrated/).
test("the report says that a token one job shares only with folders of .limen/unmigrated/ names that job", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-16-done-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	await oldFolder(p, "2026-11-16-orphan-1a2b3c4d", { label: "x\n" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(outputText(run).includes(SHARED_WITH_UNMIGRATED), outputText(run));
});

// A dry run moves nothing, so its listing still holds the folder it would move below .limen/jobs/.
test("--dry-run reports a token one job would share only with folders of .limen/unmigrated/ as the run does", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-16-done-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	await oldFolder(p, "2026-11-16-orphan-1a2b3c4d", { label: "x\n" });
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(outputText(run).includes(SHARED_WITH_UNMIGRATED), outputText(run));
});

// T-20 (6): the token and older-id reports count each folder once, also one the run moved to .limen/unmigrated/.
test("the report of a run that moves folders names each older id once and no token a folder shares with itself", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-12-orphan-1a2b", { label: "x\n" });
	await oldFolder(p, "2026-11-12-odd-5e6f7a8b", { state: "paused\n" });
	await oldFolder(p, "2026-11-12-done-9c0d1e2f", { state: "done\n", "task.md": "x\n", log: "" });
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		outputText(run)
			.split("\n")
			.filter((line) => line.startsWith("older id ") || line.startsWith("token ")),
		["older id 2026-11-12-orphan-1a2b: only its full id names it"],
	);
});

// T-28 (3): HEAD's wrapper wrote `activity` before the first tool call wrote `tool-calls`; no value is lost.
test("a folder with activity and last-tool but no tool-calls keeps both in progress.json, with the count null", async (t) => {
	const p = await project(t);
	const dir = await oldFolder(p, "2026-11-13-think-1a2b3c4d", {
		state: "done\n",
		"task.md": "x\n",
		log: "",
		activity: "think\n",
		"last-tool": "bash\n",
	});
	assert.equal(limen(p, ["migrate"]).status, 0);
	assert.deepEqual(readProgressSync(dir), { activity: "think", lastTool: "bash", toolCalls: null });
	assert.deepEqual(Object.keys(tree(dir)).sort(), ["log", "progress.json", "record.json", "task.md"]);
});

// An interrupted migration wrote the record and stopped before the progress file and the removals; the next run
// finishes it and loses no progress value.
test("a run that finishes an interrupted migration writes the missing progress.json from the progress files", async (t) => {
	const p = await project(t);
	const id = "2026-11-14-cut-1a2b3c4d";
	const dir = await oldFolder(p, id, OLD_JOB);
	assert.equal(limen(p, ["migrate"]).status, 0);
	await oldFolder(p, id, OLD_JOB);
	await rm(join(dir, "progress.json"));
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(outputText(run).includes(`job ${id}: finish an earlier migration\n`), outputText(run));
	assert.deepEqual(readProgressSync(dir), { activity: "tool", lastTool: "bash", toolCalls: 7 });
	assert.deepEqual(Object.keys(tree(dir)).sort(), [...Object.keys(CONTENT), "progress.json", "record.json"].sort());
});

// T-01: only an absent log means no log line; a log that cannot be read stops the migration with the reason. T-02,
// T-38: the read fails in the migration's checks, before its first write, so it is the environment's failure
// (CHECK_FAILED, src/operation.ts), where before R-232 it ended as an untyped refusal with exit 1.
test("a failed job whose log cannot be read stops the migration with the error and writes no record", async (t) => {
	const p = await project(t);
	const dir = await oldFolder(p, "2026-11-15-unread-1a2b3c4d", {
		state: "failed\n",
		"task.md": "x\n",
		"stop-reason": "stop\n",
	});
	await mkdir(join(dir, "log"));
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, existsSync(join(dir, "record.json"))],
		[4, "CHECK_FAILED", false],
	);
	assert.match(outputText(run), /EISDIR/);
});

// D-057 (3): the files of R-005's hosted jobs, which nothing reads, go, and so do the unread deadline and tip.
test("the files of removed features go and the report lists them", async (t) => {
	const p = await project(t);
	const id = "2026-11-06-hosted-1a2b3c4d";
	const dir = await oldFolder(p, id, {
		state: "done\n",
		"task.md": "x\n",
		log: "",
		hosted: "1\n",
		"agent-name": "agent\n",
		"engine-binding": "pi\n",
		"ownership-uncertainty": "maybe\n",
		"herdr/agent": "agent-1\n",
		"herdr/tab": "tab-1\n",
		deadline: "2026-11-06T12:00:00.000Z\n",
		tip: "abc\n",
	});
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(Object.keys(tree(dir)).sort(), ["herdr/tab", "log", "record.json", "task.md"]);
	const removed =
		"  remove state, deadline, tip, hosted, agent-name, engine-binding, ownership-uncertainty, herdr/agent\n";
	assert.ok(outputText(run).includes(removed), outputText(run));
});

// D-057 (4): the failure kind comes from today's patterns only, with the original text as the detail.
test("a failed job's failure kind comes from its last failed: log line, else from its engine's stop reason", async (t) => {
	const p = await project(t);
	const logged = await oldFolder(p, "2026-11-07-logged-1a2b3c4d", {
		state: "failed\n",
		"task.md": "x\n",
		log: "[limen 2026-11-07T10:00:00.000Z] failed: worker exited with code 3\n[limen 2026-11-07T10:01:00.000Z] failed: timeout after 60000ms\n",
		"stop-reason": "stop\n",
	});
	const stopped = await oldFolder(p, "2026-11-07-engine-5e6f7a8b", {
		state: "failed\n",
		"task.md": "x\n",
		log: "",
		"stop-reason": "error: 429 rate_limit_error\n",
	});
	assert.equal(limen(p, ["migrate"]).status, 0);
	assert.deepEqual(
		[readRecordSync(logged)?.failure, readRecordSync(stopped)?.failure],
		[
			{ kind: "timeout", detail: "timeout after 60000ms", resetAt: null },
			{ kind: "quota", detail: "error: 429 rate_limit_error", resetAt: null },
		],
	);
});

// D-071: an older Limen wrote the subscription limit's engine error, `error: <the provider's text>`, into the job's
// `stop-reason` and its last `failed:` log line; the 5-hour limit's text is the one of audit.md, gate 2 §1, Q1. The
// reset time stays null even where the text names one, as the weekly limit's date: the migration fills in only the
// kind (D-057 (4)).
test("a failed job that hit the session or the weekly subscription limit migrates with the failure kind quota", async (t) => {
	const p = await project(t);
	const session = "error: You've hit your session limit · resets 3pm (UTC)";
	const weekly = "error: You've hit your weekly limit · resets Nov 23, 5pm";
	const failedOn = (text: string) => ({
		state: "failed\n",
		"task.md": "x\n",
		log: `[limen 2026-11-07T10:00:00.000Z] assistant ${text}\n[limen 2026-11-07T10:00:01.000Z] failed: ${text}\n`,
		"stop-reason": `${text}\n`,
	});
	const sessionJob = await oldFolder(p, "2026-11-07-session-1a2b3c4d", failedOn(session));
	const weeklyJob = await oldFolder(p, "2026-11-07-weekly-5e6f7a8b", failedOn(weekly));
	assert.equal(limen(p, ["migrate"]).status, 0);
	assert.deepEqual(
		[readRecordSync(sessionJob)?.failure, readRecordSync(weeklyJob)?.failure],
		[
			{ kind: "quota", detail: session, resetAt: null },
			{ kind: "quota", detail: weekly, resetAt: null },
		],
	);
});

test("--dry-run prints what the migration would do and writes nothing", async (t) => {
	const p = await project(t);
	const id = "2026-11-08-dry-1a2b3c4d";
	await oldFolder(p, id, OLD_JOB);
	await oldFolder(p, "2026-11-08-orphan-5e6f7a8b", { label: "x\n" });
	const limenDir = join(p.root, ".limen");
	const before = tree(limenDir);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(tree(limenDir), before);
	assert.ok(!existsSync(join(limenDir, "unmigrated")));
	assert.ok(outputText(run).includes(`job ${id}: would migrate (stopped)\n`), outputText(run));
	assert.equal(readOutcome(run).next, "limen migrate");
});

// T-28 (3), T-02: a second run finds every folder a record and changes nothing.
test("a second run has nothing to do, exits 0 and changes nothing", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-09-again-1a2b3c4d", OLD_JOB);
	await oldFolder(p, "2026-11-09-orphan-5e6f7a8b", { label: "x\n" });
	assert.equal(limen(p, ["migrate"]).status, 0);
	const limenDir = join(p.root, ".limen");
	const after = tree(limenDir);
	const again = limen(p, ["migrate"]);
	assert.equal(again.status, 0, again.stderr);
	assert.deepEqual(tree(limenDir), after);
	assert.ok(outputText(again).endsWith("nothing to do: every job folder holds a record (1)\n"), outputText(again));
	assert.equal(readOutcome(again).next, null);
});

// R-195 Decision 1: a folder that is already a record needs nothing from the owner, so the report names none of them
// and counts them in its last line; before the change it gave each one a line, the same at every deployment.
test("a run over job folders that all hold records names none of them and counts them in its last line", async (t) => {
	const p = await project(t);
	const landed = { sha: git(p.root, "rev-parse", "HEAD"), at: FINISHED };
	for (const id of ["2026-11-20-one-1a2b3c4d", "2026-11-20-two-5e6f7a8b"]) {
		await writeRecord(join(p.root, ".limen/jobs", id), { state: "done", finishedAt: FINISHED, landed });
	}
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const report = outputText(run).trimEnd().split("\n");
	assert.deepEqual(
		[report.filter((line) => line.endsWith(": already a record")), report.at(-1)],
		[[], "nothing to do: every job folder holds a record (2)"],
		report.join("\n"),
	);
});

/** The marker the record of `dir` holds, by its kind, with the rest of the record. */
function markersOf(dir: string) {
	const { landed, abandoned, ...rest } = readRecordSync(dir) ?? assert.fail(`${dir} holds no record`);
	return { landed, abandoned, rest };
}

/**
 * Three finished records of this Limen with no marker, each with its worktree gone: one that land's closing commit
 * names, one whose `limen/abandon/<id>` branch exists, and one with neither; with the markers the migration owes them.
 */
async function unmarkedJobs(p: TestProject) {
	const [landed, abandoned, open] = ["2026-11-17-old-1a2b3c4d", "2026-11-17-gone-5e6f7a8b", "2026-11-17-open-9c0d1e2f"];
	const dirs = [landed, abandoned, open].map((id) => join(p.root, ".limen", "jobs", id));
	for (const dir of dirs) {
		const id = dir.slice(dir.lastIndexOf("/") + 1);
		const fields = {
			state: "done",
			finishedAt: FINISHED,
			branch: `limen/${id}`,
			worktree: join(p.parent, id),
		} as const;
		await writeRecord(dir, fields);
	}
	const committed = () => ({
		sha: git(p.root, "rev-parse", "HEAD"),
		at: new Date(Number(git(p.root, "log", "-1", "--format=%ct")) * 1000).toISOString(),
	});
	git(p.root, "commit", "-q", "--allow-empty", "-m", `Close F001: landed by ${landed}`);
	const close = committed();
	git(p.root, "commit", "-q", "--allow-empty", "-m", `limen abandon ${abandoned}`);
	const save = committed();
	git(p.root, "branch", `limen/abandon/${abandoned}`, save.sha);
	return {
		ids: { landed, abandoned, open },
		dirs: { landed: dirs[0] ?? "", abandoned: dirs[1] ?? "", open: dirs[2] ?? "" },
		landed: close,
		abandoned: { branch: `limen/abandon/${abandoned}`, commit: save.sha, at: save.at },
	};
}

// A-002, D-057 (4): the marker step reads land's own record, the subject of its closing commit, never the git graph,
// and a job it cannot establish keeps no marker (`## Deployment` 3.6). R-195 Decision 2: such a job with no abandon
// branch stays in .limen/jobs/, where limen status lists it, so the report counts it in the markers line rather than
// name it. T-28 (3): the rest of each record stays as it was.
test("the marker step marks a job land's closing commit names and an abandoned one with its worktree gone, and counts the rest", async (t) => {
	const p = await project(t);
	const owed = await unmarkedJobs(p);
	const before = [owed.dirs.landed, owed.dirs.abandoned, owed.dirs.open].map((dir) => markersOf(dir).rest);
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const after = [owed.dirs.landed, owed.dirs.abandoned, owed.dirs.open].map(markersOf);
	assert.deepEqual(
		after.map(({ landed, abandoned }) => [landed, abandoned]),
		[
			[owed.landed, undefined],
			[undefined, owed.abandoned],
			[undefined, undefined],
		],
	);
	assert.deepEqual(
		after.map(({ rest }) => rest),
		before,
	);
	const report = outputText(run).split("\n");
	for (const line of [
		`job ${owed.ids.landed}: mark landed (${owed.landed.sha}, ${owed.landed.at})`,
		`job ${owed.ids.abandoned}: mark abandoned (${owed.abandoned.branch} at ${owed.abandoned.commit}, ${owed.abandoned.at})`,
		"markers: 1 landed and 1 abandoned written; 1 finished job left without one, none with an abandon branch that lacks its tip",
	]) {
		assert.ok(report.includes(line), `${line}\n${report.join("\n")}`);
	}
	assert.deepEqual(
		report.filter((line) => line.startsWith(`job ${owed.ids.open}:`)),
		[],
		report.join("\n"),
	);
});

test("--dry-run reports the markers the migration would write and writes none", async (t) => {
	const p = await project(t);
	const owed = await unmarkedJobs(p);
	const limenDir = join(p.root, ".limen");
	const before = tree(limenDir);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			tree(limenDir),
			outputText(run).includes(`job ${owed.ids.landed}: would mark landed (${owed.landed.sha}, ${owed.landed.at})\n`),
			readOutcome(run).next,
		],
		[before, true, "limen migrate"],
	);
});

// Review round 1, F4: the 3.6 report must not say two opposite things; before the fix a run that wrote markers, or with
// --dry-run would write them, into folders that all held records ended with "nothing to do".
test("the report's last line gives the folder counts, not nothing to do, when the marker step writes or would write a marker", async (t) => {
	const p = await project(t);
	await unmarkedJobs(p);
	const counts = "0 migrated, 0 moved to .limen/unmigrated, 0 finished, 3 already records";
	const lastLines = [["migrate", "--dry-run"], ["migrate"]].map((args) => {
		const run = limen(p, args);
		assert.equal(run.status, 0, run.stderr);
		return outputText(run).trimEnd().split("\n").at(-1);
	});
	assert.deepEqual(lastLines, [counts, counts]);
});

test("a second run after the marker step writes no marker, changes nothing and counts the job still without one", async (t) => {
	const p = await project(t);
	await unmarkedJobs(p);
	assert.equal(limen(p, ["migrate"]).status, 0);
	const limenDir = join(p.root, ".limen");
	const after = tree(limenDir);
	const again = limen(p, ["migrate"]);
	assert.equal(again.status, 0, again.stderr);
	const report = outputText(again);
	const left =
		"markers: 0 landed and 0 abandoned written; 1 finished job left without one, none with an abandon branch that lacks its tip";
	assert.deepEqual(
		[tree(limenDir), report.includes(" mark "), report.split("\n").includes(left)],
		[after, false, true],
		report,
	);
	assert.equal(readOutcome(again).next, null);
});

// R-031, review round 2, G2 (Decisions 3 and 10): a branch of that name made elsewhere is no save of the job; before the
// fix the marker step took it, so retire could move a job whose own branch held commits outside HEAD. R-195 Decision
// 2: that work may not be saved, so the job keeps its line and the markers line counts it.
test("the marker step writes no abandoned marker when limen/abandon/<id> lacks the tip of the job's branch, and names why", async (t) => {
	const p = await project(t);
	const id = "2026-11-17-hand-3c4d5e6f";
	const dir = join(p.root, ".limen", "jobs", id);
	await writeRecord(dir, { state: "done", finishedAt: FINISHED, branch: `limen/${id}`, worktree: join(p.parent, id) });
	const saved = git(p.root, "rev-parse", "HEAD");
	const tip = git(p.root, "commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "the job's own work");
	git(p.root, "branch", `limen/${id}`, tip);
	git(p.root, "branch", `limen/abandon/${id}`, saved);
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const why = `no closing commit of land names it, and limen/abandon/${id} at ${saved} does not hold ${tip}, the tip of its branch limen/${id}`;
	const count =
		"markers: 0 landed and 0 abandoned written; 1 finished job left without one, 1 of them with an abandon branch that lacks its tip, named above";
	const report = outputText(run).split("\n");
	assert.deepEqual(
		[markersOf(dir).abandoned, report.includes(`job ${id}: left without a marker: ${why}`), report.includes(count)],
		[undefined, true, true],
		outputText(run),
	);
});

/**
 * The module lines that follow the report's first line, in the order of the modules, up to its first other line: each
 * module in use or unknown, the line of the damaged archived records, and the switch line, or the line of none in use.
 */
function moduleLines(report: string): string[] {
	const lines = report.split("\n").slice(1);
	const end = lines.findIndex((line) => !/^(module |modules: |job archive: )/.test(line));
	return lines.slice(0, end === -1 ? lines.length : end);
}

/** The lines of `report` that call a module not in use, which R-195 Decision 3 drops. */
function notInUse(report: string): string[] {
	return report.split("\n").filter((line) => line.endsWith(": not in use"));
}

/**
 * The report's line on where the owner switches a module on: the limits file, changed only through the owner channel's
 * land-owner (R-135, R-137 Change 7).
 */
const SWITCH_LINE =
	'modules: the owner switches each on in .agents/limen/limits.json ("modules": {"<name>": true}) through the owner channel\'s land-owner';

// R-044 Change 8, `## Deployment` 4.9: the report names each module a project uses, so the owner switches those on; it
// writes no limits file, which is the owner's. R-195 Decision 3: a module not in use asks nothing of the owner, so it
// gets no line.
test("the report names github, group, picture, research and quality in use by their evidence and where the owner switches them on, no module not in use, and writes no limits file", async (t) => {
	const p = await project(t);
	const limits = await readFile(join(p.root, ".agents/limen/limits.json"), "utf8");
	await mkdir(join(p.root, ".limen/github"), { recursive: true });
	await writeFile(join(p.root, ".limen/github/binding.json"), '{"repo":"acme/widget"}\n');
	await mkdir(join(p.root, ".limen/groups/g1"), { recursive: true });
	await writeFile(join(p.root, ".limen/groups/g1/run.json"), '{"id":"g1"}\n');
	const quality = "2026-11-12-quality-1a2b3c4d";
	await writeRecord(join(p.root, ".limen/jobs", quality), { state: "done", role: "quality" });
	const judge = "2026-10-30-judge-2b3c4d5e";
	await writeRecord(join(p.root, ".limen/archive/2026-10", judge), { state: "done", role: "judge" });
	const expected = [
		"module github: in use (.limen/github/binding.json)",
		"module group: in use (.limen/groups/g1/run.json)",
		"module picture: in use (.limen/picture/)",
		`module research: in use (job ${judge}, role judge)`,
		`module quality: in use (job ${quality}, role quality)`,
		SWITCH_LINE,
	];
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	assert.deepEqual(
		runs.map((run) => [run.status, moduleLines(outputText(run)), notInUse(outputText(run))]),
		[
			[0, expected, []],
			[0, expected, []],
		],
		runs.map((run) => run.stderr).join("\n"),
	);
	assert.equal(await readFile(join(p.root, ".agents/limen/limits.json"), "utf8"), limits);
});

// D-251 (13), R-215 Migration: the research runner alone starts a researcher since R-215, and an older record of one
// still reads and shows the research module in use, as a judge's does above.
test("the report names research in use by an older researcher's record, a role the research runner alone starts", async (t) => {
	const p = await project(t);
	const researcher = "2026-10-29-researcher-3c4d5e6f";
	await writeRecord(join(p.root, ".limen/archive/2026-10", researcher), { state: "done", role: "researcher" });
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.equal(run.status, 0, run.stderr);
	assert.ok(
		moduleLines(outputText(run)).includes(`module research: in use (job ${researcher}, role researcher)`),
		outputText(run),
	);
});

// R-195 Decision 3: with no module in use the report says so in one line, and names no limits file, since the owner
// has none to switch on.
test("the report says modules: none in use in a project with no evidence of any, with no module not in use and no switch line, and writes no limits file", async (t) => {
	const p = await project(t);
	await rm(join(p.root, ".limen/picture"), { recursive: true });
	await rm(join(p.root, ".agents/limen/limits.json"));
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	const report = outputText(run);
	assert.deepEqual(
		[moduleLines(report), notInUse(report), report.split("\n").includes(SWITCH_LINE)],
		[["modules: none in use"], [], false],
		report,
	);
	assert.equal(existsSync(join(p.root, ".agents/limen/limits.json")), false);
});

// T-01 (R-044 Decision 20 G5): a record the report cannot read hides whether a job role used a module, so the report
// names the damaged records and calls those modules unknown, never "not in use". R-195 Decision 3: an unknown module
// may be in use, so it keeps its line and the switch line follows.
test("the report names a damaged archived record it could not read and calls the modules a job role shows unknown", async (t) => {
	const p = await project(t);
	await rm(join(p.root, ".limen/picture"), { recursive: true });
	const damaged = join(p.root, ".limen/archive/2026-10/2026-10-30-broken-3c4d5e6f");
	await mkdir(damaged, { recursive: true });
	await writeFile(join(damaged, "record.json"), "{ not json\n");
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[moduleLines(outputText(run)), notInUse(outputText(run))],
		[
			[
				"module research: unknown (1 damaged record)",
				"module quality: unknown (1 damaged record)",
				"job archive: 1 damaged record not read",
				SWITCH_LINE,
			],
			[],
		],
		outputText(run),
	);
});

/** Writes the run `id` of the group of `p`'s ticket with `fields`, as group start and its later steps leave it. */
async function groupRun(p: TestProject, id: string, fields: Readonly<Record<string, unknown>>): Promise<void> {
	const run = { id, root: p.root, feature: dirname(TICKET), ...RUN_STARTED, members: [], ...fields };
	await mkdir(join(p.root, ".limen/groups", id), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", id, "run.json"), `${JSON.stringify(run)}\n`);
}

// R-206 Change 9, D-079: the hook an older Limen ran in a group's coordinator, which wrote .limen/group-leads/, is
// gone, and a deployment runs with no group open, so both runs name that folder for removal and each run that is
// neither stopped nor closed, and change neither.
test("both runs of migrate name a leftover .limen/group-leads/ for removal and each group run neither stopped nor closed, and change neither", async (t) => {
	const p = await project(t);
	await mkdir(join(p.root, ".limen/group-leads"), { recursive: true });
	await writeFile(join(p.root, ".limen/group-leads/registration-1"), "4242\n");
	await groupRun(p, "open-run", { stopped: false, closed: false, finishedAt: 1 });
	await groupRun(p, "stopped-run", { stopped: true, closed: false });
	await groupRun(p, "closed-run", { stopped: true, closed: true });
	const folders = () => [tree(join(p.root, ".limen/group-leads")), tree(join(p.root, ".limen/groups"))];
	const before = folders();
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	const expected = [
		"group registrations: .limen/group-leads/ is left over from the hook an older Limen ran in a group's coordinator," +
			" which Limen no longer runs, and nothing reads it; remove it",
		`group open-run (${dirname(TICKET)}): neither stopped nor closed; run limen group stop open-run, then limen group close open-run, before the deployment`,
	];
	const groupLines = (report: string) => report.split("\n").filter((line) => line.startsWith("group "));
	assert.deepEqual(
		runs.map((run) => [run.status, groupLines(outputText(run))]),
		[
			[0, expected],
			[0, expected],
		],
		runs.map((run) => run.stderr).join("\n"),
	);
	assert.deepEqual(folders(), before);
});

// R-206 review round 3 note 3, R-208 Change 6: the run file's read gives every failure but a missing file as a typed
// error, so a run file that does not read, a folder at its path here, is named and the report goes on with the next run.
test("both runs of migrate name a group whose run file is a folder as one whose run file does not read, go on with the next group and exit 0", async (t) => {
	const p = await project(t);
	await mkdir(join(p.root, ".limen/groups/a-folder/run.json"), { recursive: true });
	await groupRun(p, "open-run", { stopped: false, closed: false });
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	const expected = [
		"group a-folder: its run file does not read (GROUP_RECORD), so it may be open; inspect it",
		`group open-run (${dirname(TICKET)}): neither stopped nor closed; run limen group stop open-run, then limen group close open-run, before the deployment`,
	];
	const groupLines = (report: string) => report.split("\n").filter((line) => line.startsWith("group "));
	assert.deepEqual(
		runs.map((run) => [run.status, groupLines(outputText(run))]),
		[
			[0, expected],
			[0, expected],
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

/** A team's job of the run `old-run`, which an older Limen recorded with the role `coordinator`. */
const OLD_TEAM_JOB = "2026-11-20-f001-team-1-1a2b3c4d";

// R-208 Change 4, D-079: before R-208 every record and run file named a group's team job `coordinator`, the word that
// now names only the project's coordinator (T-18); they stay as an older Limen wrote them, with no version raise, so
// their readers take that role of a group's job as `team`, and show, stats and migrate read them as before.
test("an old team record and an old run file with the role coordinator read as the role team, limen show and limen migrate read them, and limen stats counts the job as team", async (t) => {
	const p = await project(t);
	await groupRun(p, "old-run", {
		stopped: true,
		closed: true,
		members: [{ id: OLD_TEAM_JOB, team: "team-1", role: "coordinator", deadline: 0, round: 0 }],
	});
	const dir = join(p.root, ".limen/jobs", OLD_TEAM_JOB);
	const times = ["2026-11-20T08:00:00.000Z", "2026-11-20T08:01:00.000Z", "2026-11-20T08:30:00.000Z"] as const;
	await writeRecord(dir, {
		state: "done",
		role: "coordinator",
		group: "old-run",
		team: "team-1",
		route: { engine: "pi", provider: "p", model: "m", thinking: "high" },
		startedAt: times[0],
		finishedAt: times[2],
		transitions: [
			{ from: null, to: "starting", at: times[0] },
			{ from: "starting", to: "running", at: times[1] },
			{ from: "running", to: "done", at: times[2] },
		],
	});
	const [show, stats, migrate] = [
		limen(p, ["show", OLD_TEAM_JOB]),
		limen(p, ["stats"]),
		limen(p, ["migrate", "--dry-run"]),
	];
	// The row of the job's route and role, with one job that ran and ended done, and no row of the role coordinator.
	const rows = outputText(stats)
		.split("\n")
		.filter((line) => /^ {2}p\/m high +(team|coordinator) /.test(line))
		.map((line) => /^ {2}p\/m high +(\S+) +(\d+) +(\d+) /.exec(line)?.slice(1));
	assert.deepEqual(
		[
			readRecordSync(dir)?.role,
			(await readRun(p.root, "old-run")).members.map((member) => member.role),
			show.status,
			[stats.status, rows],
			[migrate.status, outputText(migrate).includes("group: in use (.limen/groups/old-run/run.json)")],
		],
		["team", ["team"], 0, [0, [["team", "1", "1"]]], [0, true]],
		[show.stderr, stats.stderr, migrate.stderr].join("\n"),
	);
});

/** The report's lines that name a difference of the checkout from what the readers take (R-137 Change 4). */
function driftLines(report: string): string[] {
	return report.split("\n").filter((line) => line.startsWith("differs from ") || line.startsWith("owner files: "));
}

// R-137 Change 4, step 5.1: the readers take the published copy, so the report shows the owner each owner file, the
// board and each module switch in which the checkout differs from the copy, before an edit made only in the checkout
// goes unread, and nothing while none differs, which reads as no difference.
test("the report names no owner file and no module switch while the checkout holds what the published copy holds", async (t) => {
	const p = await project(t);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual([run.status, driftLines(outputText(run))], [0, []], run.stderr);
});

// R-137 Change 4: an owner file the checkout changed, holds alone or lacks, and the board, each on its own line; a file
// that is no owner file is not named.
test("the report names each owner file and spec/build.md in which the checkout differs from the published copy, and no other file", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, ".agents/limen/styleguide.md"), "an edit only in the checkout\n");
	await writeFile(join(p.root, "CLAUDE.md"), "a file only in the checkout\n");
	await rm(join(p.root, "spec/vision.md"));
	await appendFile(join(p.root, "spec/build.md"), "a board line only in the checkout\n");
	await writeFile(join(p.root, "README.md"), "no owner file\n");
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, driftLines(outputText(run))],
		[
			0,
			[
				"differs from the published copy: .agents/limen/styleguide.md",
				"differs from the published copy: CLAUDE.md, which only the checkout holds",
				"differs from the published copy: spec/build.md",
				"differs from the published copy: spec/vision.md, which the checkout lacks",
			],
		],
		run.stderr,
	);
});

// R-137 Change 4, Risk 1: a module switched on only by a checkout edit is off once the readers take the copy, so the
// report names it; a module the copy switches on too is not named. The changed limits file is the file line's.
test("the report names each module switched on only in the checkout, and none the published copy switches on too", async (t) => {
	const p = await testProject({ modules: ["github"] });
	t.after(() => p.cleanup());
	await switchModules(p.root, ["github", "group"]);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, driftLines(outputText(run)).filter((line) => line.includes(": module "))],
		[0, ["differs from the published copy: module group is on only in the checkout"]],
		run.stderr,
	);
});

// R-137 Decision 5: step 5.1 runs the report before the owner channel's install makes the copies, and its last hand
// push publishes HEAD, so with no copy the report compares the checkout with HEAD and says so; a committed edit is
// no difference. The staged limits file switches no module on, so no switch line joins the file lines.
test("with no published copy the report names each owner file in which the checkout differs from HEAD, and none whose edit is committed", async (t) => {
	const p = await project(t);
	await rm(copyLayout(p.root, p.env.LIMEN_COPY_ROOT).link);
	await writeFile(join(p.root, "CLAUDE.md"), "an edit committed\n");
	git(p.root, "add", "CLAUDE.md");
	git(p.root, "commit", "-q", "-m", "commit an owner file");
	await writeFile(join(p.root, ".agents/limen/styleguide.md"), "an edit not committed\n");
	await writeFile(join(p.root, "AGENTS.md"), "a file not committed\n");
	await writeLimits(p.root, { toolCalls: 40 });
	git(p.root, "add", ".agents/limen/limits.json");
	git(p.root, "rm", "-q", "spec/vision.md");
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, driftLines(outputText(run))],
		[
			0,
			[
				"differs from HEAD: .agents/limen/limits.json",
				"differs from HEAD: .agents/limen/styleguide.md",
				"differs from HEAD: AGENTS.md, which only the checkout holds",
				"differs from HEAD: spec/vision.md, which the checkout lacks",
			],
		],
		run.stderr,
	);
});

// R-137 Decision 5, Risk 1: with no copy the switches of HEAD's limits file are what the readers would take once the
// last hand push publishes it, so the report names a module switched on only by a checkout edit, and not one HEAD
// switches on too. The changed limits file is the file line's.
test("with no published copy the report names each module switched on only in the checkout, and none HEAD switches on too", async (t) => {
	const p = await testProject({ modules: ["github"] });
	t.after(() => p.cleanup());
	await rm(copyLayout(p.root, p.env.LIMEN_COPY_ROOT).link);
	await switchModules(p.root, ["github", "group"]);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, driftLines(outputText(run)).filter((line) => line.includes(": module "))],
		[0, ["differs from HEAD: module group is on only in the checkout"]],
		run.stderr,
	);
});

// D-181 (3): a workspace without Git has neither a published copy nor a HEAD, so the report says it compares nothing
// rather than print no line, which would read as no difference (T-01).
test("in a workspace without Git the report says it compares no owner file, since there is no published copy and no HEAD", async (t) => {
	const p = await project(t);
	const workspace = join(p.parent, "workspace");
	await mkdir(join(workspace, ".agents/limen"), { recursive: true });
	const run = limen(p, ["migrate", "--dry-run"], { cwd: workspace });
	assert.deepEqual(
		[run.status, driftLines(outputText(run))],
		[
			0,
			[`owner files: not compared, since ${workspace} is no Git repository, so it has no published main and no HEAD`],
		],
		run.stderr,
	);
});

/** The report's lines that name an owner setting the readers lack or no longer read (R-062 Change 5, R-152 Change 8). */
function settingLines(report: string): string[] {
	return report.split("\n").filter((line) => /^(?:maxJobs|testLineCap|gateCommand|routes): /.test(line));
}

/** The report's line of a copy whose limits file sets no gateCommand (R-159 Decision 1). */
const NO_GATE =
	"gateCommand: the published copy's .agents/limen/limits.json sets no valid gateCommand, so every criteria run records AC-gate not run until the owner sets gateCommand, a shell command that is not empty, such as npm ci && npm run check, there through the owner channel's land-owner";

// R-152 Change 8, step 6.1: a copy with no routes file refuses every job start and the coordinator's, so the report
// names it in one line for the owner to publish through land-owner; it writes no owner file (D-182 (2), (3)).
test("the report names a published copy with no routes file in one line, and writes no owner file", async (t) => {
	const p = await project(t);
	await rm(join(p.root, ".agents/limen/routes.json"));
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, settingLines(outputText(run)), existsSync(join(p.root, ".agents/limen/routes.json"))],
		[
			0,
			[
				"routes: the published copy's .agents/limen/routes.json does not exist, so every job start and the coordinator's start refuse until the owner sets each role's route there through the owner channel's land-owner",
			],
			false,
		],
		run.stderr,
	);
});

test("the report names each of the coordinator's, the worker's and the reviewer's entries the published routes file lacks", async (t) => {
	const p = await project(t);
	const quality = { provider: "p", model: "m", thinking: "high", timeout: "20m" };
	await writeFile(
		join(p.root, ".agents/limen/routes.json"),
		`${JSON.stringify({ quality, worker: { model: "m" } })}\n`,
	);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const run = limen(p, ["migrate", "--dry-run"]);
	const line = (role: string, fields: string) =>
		`routes: the published copy's .agents/limen/routes.json has no valid ${role} entry, so every ${role} start refuses until the owner sets ${role}'s ${fields} there through the owner channel's land-owner`;
	assert.deepEqual(
		[run.status, settingLines(outputText(run))],
		[
			0,
			[
				line("coordinator", "provider, model and thinking"),
				line("worker", "provider, model, thinking and timeout"),
				line("reviewer", "provider, model, thinking and timeout"),
			],
		],
		run.stderr,
	);
});

/** The routes file of a project, an owner file, from its root. */
const ROUTES_FILE = ".agents/limen/routes.json";
/**
 * The report's line of a published routes file that still holds the route of the cut spec role, by the key an older
 * Limen wrote (R-165 Change 4).
 */
const CUT_ROUTE_LINE = `${CUT_ROUTE} route in ${ROUTES_FILE}: no longer read; remove it through the owner channel`;

// R-165 Change 4, step 6.4: no start reads the cut spec role's route, and the routes file is an owner file, so both
// runs name the key for the owner channel's removal and write no owner file (D-182 (2), (3)).
test("the report of both runs names the route of the cut spec role the published routes file still holds, and writes no owner file", async (t) => {
	const p = await project(t);
	const routes = join(p.root, ".agents/limen/routes.json");
	const cut = { provider: "p", model: "m", thinking: "medium", timeout: "15m" };
	await writeFile(routes, `${JSON.stringify({ ...JSON.parse(await readFile(routes, "utf8")), [CUT_ROUTE]: cut })}\n`);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = await readFile(routes, "utf8");
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	assert.deepEqual(
		[
			runs.map((run) => [
				run.status,
				outputText(run)
					.split("\n")
					.filter((line) => line.startsWith(`${CUT_ROUTE} route`)),
			]),
			await readFile(routes, "utf8"),
		],
		[
			[
				[0, [CUT_ROUTE_LINE]],
				[0, [CUT_ROUTE_LINE]],
			],
			before,
		],
		runs.map((run) => run.stderr).join(""),
	);
});

test("the report names no route of the cut spec role when the published routes file holds none", async (t) => {
	const p = await project(t);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual([run.status, outputText(run).includes(CUT_ROUTE_LINE)], [0, false], run.stderr);
});

/** The report's lines of the removed command names and flags it finds in the project's own text (R-085 Change 2). */
const removedNames = (report: string) => report.split("\n").filter((line) => line.startsWith("removed name: "));

/**
 * The project's own text of the test below, by its path: the context files, a project file below `.agents/limen/`,
 * `docs/` and a file of the tickets' history, each with a word that is no command beside the removed names.
 */
const OWN_TEXT = {
	"CLAUDE.md":
		"# Notes\n\nList them with `limen jobs`; Limen jobs run detached.\nLand with limen land a1b2c3d4 --yes.\n",
	"docs/guide.md":
		"The queue of jobs: limen seat queue, then limen seat sweep.\nBefore: limen sweep, then limen queue.\n",
	".agents/limen/notes.md": "Clean up with limen prune --dry-run.\n",
	"spec/features/dropped/notes.md": "limen jobs, in the history of the tickets.\n",
};

// T-18's migration, R-085 Change 2: the parser keeps no table of old names, so a removed name is an unknown command or
// flag; the migration names each line of the project's own tracked text that still names one, with what to use now,
// in a dry run and a run alike. It skips a word that is no command, the tickets' history and a file Git does not track,
// and changes no file.
test("limen migrate names each tracked line that names a removed command or flag, and changes none", async (t) => {
	const p = await project(t);
	for (const [path, text] of Object.entries(OWN_TEXT)) {
		await mkdir(dirname(join(p.root, path)), { recursive: true });
		await writeFile(join(p.root, path), text);
	}
	git(p.root, "add", ...Object.keys(OWN_TEXT));
	git(p.root, "commit", "-q", "-m", "the project's own text");
	await writeFile(join(p.root, "docs/draft.md"), "limen jobs, in a file Git does not track.\n");
	const paths = [...Object.keys(OWN_TEXT), "docs/draft.md"];
	const texts = () => Promise.all(paths.map((path) => readFile(join(p.root, path), "utf8")));
	const before = await texts();
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	const named = [
		"removed name: .agents/limen/notes.md:1: limen prune (use limen seat sweep)",
		"removed name: CLAUDE.md:3: limen jobs (use limen status --all, or limen show <job> for one job)",
		"removed name: CLAUDE.md:4: limen land --yes (use the same limen land without --yes)",
		"removed name: docs/guide.md:2: limen sweep (use limen seat sweep), limen queue (use limen seat queue)",
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, removedNames(outputText(run))]), await texts()],
		[
			[
				[0, named],
				[0, named],
			],
			before,
		],
		runs.map((run) => run.stderr).join(""),
	);
});

// R-062 Change 5, step 6.1: a copy whose limits file sets no maxJobs refuses every start, and the published vision's
// cap sentence is read no more, so the report names both for the owner to set through land-owner; it writes neither.
test("the report names a published limits file with no maxJobs and the test cap of the published vision's sentence, and writes no owner file", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, ".agents/limen/limits.json"), '{ "toolCalls": 40 }\n');
	await appendFile(join(p.root, "spec/vision.md"), "\n- `test/` holds at most 3,500 lines.\n");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const files = [".agents/limen/limits.json", "spec/vision.md"];
	const before = await Promise.all(files.map((file) => readFile(join(p.root, file), "utf8")));
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	const expected = [
		"maxJobs: the published copy's .agents/limen/limits.json sets no valid maxJobs, so every job start refuses until the owner sets maxJobs, an integer of at least 1, there through the owner channel's land-owner",
		'testLineCap: the published copy\'s spec/vision.md caps test/ at 3,500 lines in a sentence Limen no longer reads; the owner sets "testLineCap": {"lines": 3500, "path": "test"} in .agents/limen/limits.json through the owner channel\'s land-owner',
		NO_GATE,
	];
	assert.deepEqual(
		[
			runs.map((run) => [run.status, settingLines(outputText(run))]),
			await Promise.all(files.map((file) => readFile(join(p.root, file), "utf8"))),
		],
		[
			[
				[0, expected],
				[0, expected],
			],
			before,
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

test("the report names no owner setting while the published limits file sets maxJobs and gateCommand and the vision names no test cap", async (t) => {
	const p = await project(t);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual([run.status, settingLines(outputText(run))], [0, []], run.stderr);
});

// R-159 Decision 1, step 6.1: the gate command is no part of init, so both runs name a copy without one, in one line,
// for the owner to set through land-owner; neither writes the limits file.
test("both runs of migrate name a published limits file with no gateCommand in one line, and write no owner file", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, ".agents/limen/limits.json"), '{ "maxJobs": 1, "gateCommand": "" }\n');
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = await readFile(join(p.root, ".agents/limen/limits.json"), "utf8");
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	assert.deepEqual(
		[
			runs.map((run) => [run.status, settingLines(outputText(run))]),
			await readFile(join(p.root, ".agents/limen/limits.json"), "utf8"),
		],
		[
			[
				[0, [NO_GATE]],
				[0, [NO_GATE]],
			],
			before,
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

/** Open tickets in the narrow front matter: an untyped planned one, an active one with no section, and a done one. */
const UNTYPED_TICKETS = {
	"spec/features/planned/F005-prose/ticket.md":
		"---\nopened: 2026-12-01\n---\n\n# F005 · Prose\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n- The tests pass.\n- The build passes.\n",
	"spec/features/active/F006-bare/ticket.md":
		"---\nopened: 2026-12-01\n---\n\n# F006 · Bare\n\n## Outcome\n\nIt runs.\n",
	"spec/features/done/2026-10/F007-old/ticket.md": "# F007 · Old\n\n## Acceptance\n\n- The tests pass.\n",
};

// R-063 Decision 11, step 6.2: a spawn of an open ticket whose section is missing or untyped refuses, so both runs name
// each such ticket after the settings lines, for the owner to see which ones get typed by hand.
test("both runs of migrate name each open ticket whose ## Acceptance is missing or untyped with its first refused line, after the settings lines, and rewrite none", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, ".agents/limen/limits.json"), "{}\n");
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	await commitTickets(p, UNTYPED_TICKETS);
	const texts = () => Promise.all(Object.keys(UNTYPED_TICKETS).map((path) => readFile(join(p.root, path), "utf8")));
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	/** The acceptance lines of `report` that follow its last settings line, up to its first other line. */
	const afterSettings = (report: string) => {
		const lines = report.split("\n");
		const last = lines.findLastIndex((line) => settingLines(line).length > 0);
		const rest = lines.slice(last + 1);
		const end = rest.findIndex((line) => !line.startsWith("acceptance: "));
		return rest.slice(0, end === -1 ? rest.length : end);
	};
	const fix = "write it as - AC-<n> Check: `<command>` or - AC-<n> Judgment: <criterion>, or remove it";
	const expected = [
		`acceptance: spec/features/planned/F005-prose/ticket.md:10: ticket.acceptance-untyped: "- The tests pass." is no criterion; fix: ${fix}; until then a spawn of it refuses`,
		"acceptance: spec/features/active/F006-bare/ticket.md:1: ticket.acceptance-missing: the ticket has no ## Acceptance section; fix: add a ## Acceptance section with one criterion per line: - AC-<n> Check: `<command>` or - AC-<n> Judgment: <criterion>; until then a spawn of it refuses",
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, afterSettings(outputText(run))]), await texts()],
		[
			[
				[0, expected],
				[0, expected],
			],
			Object.values(UNTYPED_TICKETS),
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

// R-065 Change 11, step 6.1: a close writes its ticket's outcome.md and refuses one an open folder holds already, so
// both runs name each such file for the owner or the coordinator to remove; one in done/ is history and stays.
test("both runs of migrate name each outcome.md in a planned or active ticket folder, which a close would refuse, and remove none", async (t) => {
	const p = await project(t);
	const outcomes = {
		"spec/features/planned/F005-next/outcome.md": "# Outcome\n\nDrafted early.\n",
		"spec/features/done/2026-10/F007-old/outcome.md": "# Outcome\n\nLanded long ago.\n",
	};
	await commitTickets(p, { ...outcomes, [join(dirname(TICKET), "outcome.md")]: "# Outcome\n" });
	const runs = [limen(p, ["migrate", "--dry-run"]), limen(p, ["migrate"])];
	const remove = (path: string, code: string) =>
		`outcome: ${path}: Limen writes a ticket's outcome.md when it lands or is dropped, so its close refuses while this file is there; delete it, then run limen ticket commit ${code}`;
	assert.deepEqual(
		[
			runs.map((run) => [
				run.status,
				outputText(run)
					.split("\n")
					.filter((line) => line.startsWith("outcome: ")),
			]),
			existsSync(join(p.root, "spec/features/planned/F005-next/outcome.md")),
		],
		[
			[
				[
					0,
					[
						remove("spec/features/planned/F005-next/outcome.md", "F005"),
						remove(join(dirname(TICKET), "outcome.md"), "F001"),
					],
				],
				[
					0,
					[
						remove("spec/features/planned/F005-next/outcome.md", "F005"),
						remove(join(dirname(TICKET), "outcome.md"), "F001"),
					],
				],
			],
			true,
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

/** Tickets of older shapes: a planned one with no front matter, and an active one with a BOM, CRLF and quotes. */
const OLD_TICKETS = {
	"spec/features/planned/F002-next/ticket.md": "# F002 · Next\n\n## Outcome\n\nIt runs.\n",
	"spec/features/active/F003-quoted/ticket.md":
		'\u{FEFF}---\r\ntouches: [demo.place]\r\nopened: "2026-10-07"\r\n---\r\n\r\n# F003 · Quoted\r\n',
	"spec/features/done/2026-10/F004-old/ticket.md": "# F004 · Old\n",
};
/** The ticket of `OLD_TICKETS` that no shape keeps from the narrow form, and the planned one. */
const QUOTED = "spec/features/active/F003-quoted/ticket.md";
const NEXT = "spec/features/planned/F002-next/ticket.md";

/** Writes `tickets`, each a path and its text, and commits them on the checked-out branch; the commit's day. */
async function commitTickets(p: TestProject, tickets: Readonly<Record<string, string>>): Promise<string> {
	for (const [path, text] of Object.entries(tickets)) {
		await mkdir(dirname(join(p.root, path)), { recursive: true });
		await writeFile(join(p.root, path), text);
		git(p.root, "add", path);
	}
	git(p.root, "commit", "-q", "-m", "tickets in older shapes");
	return git(p.root, "log", "-1", "--format=%cd", "--date=short");
}

/** The report's lines of the tickets step (R-140 Change 1). */
function ticketReport(report: string): string[] {
	return report.split("\n").filter((line) => line.startsWith("ticket ") || line.startsWith("tickets: "));
}

// R-140 Change 1: the dry run names each ticket it would change with each change, in the order of HEAD's tree.
test("--dry-run names each ticket the tickets step would change with each change, writes nothing, and names limen migrate", async (t) => {
	const p = await project(t);
	const day = await commitTickets(p, OLD_TICKETS);
	const before = snapshot(p.root);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, ticketReport(outputText(run)), readOutcome(run).next, snapshot(p.root)],
		[
			0,
			[
				`ticket ${QUOTED}: would drop the byte-order mark; write every line ending as LF; write touches at line 2 as a block list; unquote opened at line 3`,
				`ticket ${NEXT}: would add a front matter with opened: ${day}`,
				"tickets: 2 would change in one commit",
			],
			"limen migrate",
			before,
		],
		run.stderr,
	);
});

// R-140 Change 2, D-182 (2): one commit of the changed ticket files alone, which the owner channel covers by its trailer.
// R-066 Decision (7) (c): the commit carries the board its tickets generate, as every commit of ticket files does.
test("limen migrate: commits the changed ticket files and the board they generate in one commit with the trailer Limen-Command: migrate tickets", async (t) => {
	const p = await project(t);
	const day = await commitTickets(p, OLD_TICKETS);
	const head = git(p.root, "rev-parse", "HEAD");
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "HEAD~1"),
			git(p.root, "log", "-1", "--format=%B"),
			git(p.root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD"),
			git(p.root, "status", "--porcelain"),
			await readFile(join(p.root, NEXT), "utf8"),
			await readFile(join(p.root, QUOTED), "utf8"),
			ticketReport(outputText(run)).at(-1),
		],
		[
			head,
			"Migrate tickets to the narrow front matter\n\nLimen-Command: migrate tickets",
			`spec/build.md\n${QUOTED}\n${NEXT}`,
			"",
			`---\nopened: ${day}\n---\n\n# F002 · Next\n\n## Outcome\n\nIt runs.\n`,
			"---\ntouches:\n  - demo.place\nopened: 2026-10-07\n---\n\n# F003 · Quoted\n",
			`tickets: 2 changed in commit ${git(p.root, "rev-parse", "--short", "HEAD")}`,
		],
	);
});

// R-066 Decision (7) (c): `limen migrate` is the next of the refusal of an older board, so its tickets step leaves such a
// board as it is, and the board step after it replaces the board alone in a commit of its own (R-164 Change 1).
test("the tickets step of limen migrate commits the tickets and leaves an older board written by hand to the board step", async (t) => {
	const p = await project(t);
	const old = "# Build\n\n## TRACK\n\n- the owner's direction\n";
	await writeFile(join(p.root, "spec/build.md"), old);
	git(p.root, "commit", "-qam", "an older board");
	await commitTickets(p, OLD_TICKETS);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[
			run.status,
			git(p.root, "show", "HEAD~1:spec/build.md"),
			git(p.root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD~1"),
			git(p.root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD"),
		],
		[0, old.trimEnd(), `${QUOTED}\n${NEXT}`, "spec/build.md"],
		run.stderr,
	);
});

// T-28 (3): a second run of the tickets step has nothing to do.
test("a second run after the tickets step makes no commit, exits 0 and says the tickets have nothing to change", async (t) => {
	const p = await project(t);
	await commitTickets(p, OLD_TICKETS);
	assert.equal(limen(p, ["migrate"]).status, 0);
	const head = git(p.root, "rev-parse", "HEAD");
	const again = limen(p, ["migrate"]);
	assert.deepEqual(
		[again.status, git(p.root, "rev-parse", "HEAD"), ticketReport(outputText(again)), readOutcome(again).next],
		[0, head, ["tickets: nothing to change"], null],
		again.stderr,
	);
});

// R-140 Decision 1, T-01: a project is never half migrated, so the job folders stay as they were too.
test("MIGRATE_TICKETS_BLOCKED: a ticket that cannot be converted stops the run before it writes anything, names its line and fix, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	const twice = "spec/features/active/F005-twice/ticket.md";
	await commitTickets(p, {
		...OLD_TICKETS,
		[twice]: "---\nopened: 2026-10-06\nopened: 2026-10-07\n---\n# F005 · Twice\n",
	});
	await oldFolder(p, "2026-11-20-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "MIGRATE_TICKETS_BLOCKED", next: "limen migrate --dry-run" }, before],
		run.stderr,
	);
	const line = `ticket ${twice}:3: cannot convert: duplicate key "opened"; fix: keep one "opened" line and remove this one\n`;
	assert.ok(outputText(run).includes(line), outputText(run));
});

test("MIGRATE_TICKETS_BLOCKED: a ticket file the checkout changes stops the run before it writes anything, names it, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	await commitTickets(p, OLD_TICKETS);
	await appendFile(join(p.root, TICKET), "an edit in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "MIGRATE_TICKETS_BLOCKED", next: "limen migrate --dry-run" }, before],
		run.stderr,
	);
	const line = `ticket ${TICKET}: differs from HEAD in the checkout; fix: commit it, or restore it from HEAD\n`;
	assert.ok(outputText(run).includes(line), outputText(run));
});

// R-140 Decision 3 F1: the tickets step commits before the job steps' first write, so its failure's "nothing of the
// migration was written" holds, and an older job folder stays as it was.
test("HOOK_REJECTED: a hook that rejects the tickets step's commit ends the run before the job steps write, with the snapshot identical", async (t) => {
	const p = await project(t);
	await commitTickets(p, OLD_TICKETS);
	await oldFolder(p, "2026-11-20-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	await installHook(p, "pre-commit", "echo 'lint: tickets are frozen'\nexit 1");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[4, { class: "environment", code: "HOOK_REJECTED", next: "limen migrate" }, before],
		run.stderr,
	);
	assert.ok(outputText(run).includes("so nothing of the migration was written"), outputText(run));
});

test("--dry-run names each ticket line it cannot convert and each ticket file the checkout changes, writes nothing, and names no next", async (t) => {
	const p = await project(t);
	const comment = "spec/features/planned/F005-comment/ticket.md";
	await commitTickets(p, { ...OLD_TICKETS, [comment]: "---\n# a note\nopened: 2026-10-06\n---\n# F005 · Comment\n" });
	await appendFile(join(p.root, TICKET), "an edit in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, ticketReport(outputText(run)).slice(2), readOutcome(run).next, snapshot(p.root)],
		[
			0,
			[
				`ticket ${comment}:2: cannot convert: a comment line, which a ticket's front matter does not hold; fix: remove the comment`,
				`ticket ${TICKET}: differs from HEAD in the checkout; fix: commit it, or restore it from HEAD`,
				"tickets: 2 would change in one commit; 2 stop the run until each is fixed in a commit",
			],
			null,
			before,
		],
		run.stderr,
	);
});

// R-140 Change 8: what the step writes passes the ticket check that land runs, on a branch that adds the tickets. The
// step converts no `## Acceptance`, which the check refuses untyped (R-063), so each open ticket's is typed here.
test("limen ticket check passes every ticket the migration converted on a branch", async (t) => {
	const p = await project(t);
	git(p.root, "checkout", "-q", "-b", "older");
	const typed = Object.entries(OLD_TICKETS).map(([path, text]) => {
		const end = text.endsWith("\r\n") ? "\r\n" : "\n";
		return [path, `${text}${end}## Acceptance${end}${end}- AC-1 Judgment: It holds.${end}`];
	});
	await commitTickets(p, Object.fromEntries(typed));
	const migrated = limen(p, ["migrate"]);
	assert.equal(migrated.status, 0, migrated.stderr);
	git(p.root, "checkout", "-q", "main");
	const check = limen(p, ["ticket", "check", "older"]);
	assert.deepEqual(
		[check.status, outputText(check).trimEnd().split("\n").at(-1)],
		[0, "ticket check: 3 changed tickets on older pass against main"],
		check.stderr,
	);
});

/** The board's path from the project's root. */
const BOARD = "spec/build.md";
/** The subject and the trailer of the board step's commit (R-164 Change 1). */
const BOARD_MESSAGE = "Board: generated, old prose printed by limen migrate\n\nLimen-Command: migrate board";
/**
 * An older board written by hand, before R-066: a section of each kind T-23's Check names, and Now and Proven, whose
 * lines the generator writes from the ticket folders.
 */
const OLD_BOARD = [
	"# Build",
	"",
	"## TRACK",
	"",
	"- **Direction (2026-10-01):** keep the plant small.",
	"- One ticket at a time.",
	"",
	"## NOW",
	"",
	"<!-- Written from spec/features/active/ by an older Limen. -->",
	"",
	"- `F001-demo` (ACTIVE): The demo plant has one ticket",
	"",
	"## NEXT",
	"",
	"- `F002-next` (PLANNED): the next ticket; it waits for the demo.",
	"",
	"## PARKED",
	"",
	"- `F009-later` (PLANNED): waits for a route probe.",
	"",
	"## DROPPED",
	"",
	"- `F008-gone` (DROPPED): F001 replaced it.",
	"",
	"## PROVEN",
	"",
	"- `F000-start` (DONE): the plant starts.",
	"",
].join("\n");

/**
 * The lines the board step prints of `OLD_BOARD` as `holder` holds it: each section but NOW and PROVEN, whole, under
 * the line that names it and its holder.
 */
function printedProse(holder: string): string[] {
	const held = (name: string) => `old section ${name}, as held by ${holder}:`;
	return [
		held("TRACK"),
		"## TRACK",
		"",
		"- **Direction (2026-10-01):** keep the plant small.",
		"- One ticket at a time.",
		held("NEXT"),
		"## NEXT",
		"",
		"- `F002-next` (PLANNED): the next ticket; it waits for the demo.",
		held("PARKED"),
		"## PARKED",
		"",
		"- `F009-later` (PLANNED): waits for a route probe.",
		held("DROPPED"),
		"## DROPPED",
		"",
		"- `F008-gone` (DROPPED): F001 replaced it.",
	];
}

/** Commits `OLD_BOARD` in place of the project's board, as a person wrote it; the commit that holds it. */
async function commitOldBoard(p: TestProject): Promise<string> {
	await writeFile(join(p.root, BOARD), OLD_BOARD);
	git(p.root, "commit", "-qam", "an older board written by hand");
	return git(p.root, "rev-parse", "HEAD");
}

/** The board step's lines of a report (R-164): each old section it prints, then its line of the board. */
function boardReport(report: string): string[] {
	const lines = report.split("\n");
	const start = lines.findIndex((line) => line.startsWith("old section ") || line.startsWith(`${BOARD}: `));
	const end = lines.findIndex((line) => line.startsWith(`${BOARD}: `));
	return start < 0 || end < 0 ? [] : lines.slice(start, end + 1);
}

/** The number of lines of the board HEAD of the checkout at `root` holds. */
function headBoardLines(root: string): number {
	return git(root, "show", `HEAD:${BOARD}`).split("\n").length;
}

// R-164 Change 1, T-23: the board step writes the generated board of HEAD's tree in one commit of the board alone, with
// the trailer by which the coverage rule covers it, and the checkout follows.
test("limen migrate: writes the generated board over an older board in one commit with the trailer Limen-Command: migrate board", async (t) => {
	const p = await project(t);
	const old = await commitOldBoard(p);
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "HEAD~1"),
			git(p.root, "log", "-1", "--format=%B"),
			git(p.root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD"),
			git(p.root, "show", `HEAD:${BOARD}`),
			git(p.root, "status", "--porcelain"),
		],
		[old, BOARD_MESSAGE, BOARD, treeBoard(p.root, "HEAD").trimEnd(), ""],
	);
});

// R-164 Change 1, T-23, AC-5: each old section the generator does not write is printed whole with the commit that
// holds it, which gives the file back, before the line of the board that replaces it; NOW and PROVEN, which the
// generator writes from the ticket folders, are not.
test("limen migrate prints each old section but NOW and PROVEN whole, with the commit that holds it, before the line of the generated board", async (t) => {
	const p = await project(t);
	const old = (await commitOldBoard(p)).slice(0, 12);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[boardReport(outputText(run)), git(p.root, "show", `${old}:${BOARD}`)],
		[
			[
				...printedProse(old),
				`${BOARD}: generated (${headBoardLines(p.root)} lines); the old prose above stays in ${old}`,
			],
			OLD_BOARD.trimEnd(),
		],
		run.stderr,
	);
});

// R-164 Change 1, D-182 (2): the owner channel publishes the board step's commit by its trailer, since it changes the
// board alone.
test("the commit of the board step of limen migrate is covered by its trailer under the coverage rule", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	assert.equal(limen(p, ["migrate"]).status, 0);
	const head = git(p.root, "rev-parse", "HEAD");
	const tips = { git: repositoryReader(p.root), base: "", markers: [], held: [], ownerChanges: [] };
	assert.equal(judgeCommits(tips, [head]).get(head), "command");
});

// T-28 (3), D-057 (1): a second run finds the board generated and has nothing to do for it.
test("a second run after the board step makes no commit, prints no old section, and says the board is already generated", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	assert.equal(limen(p, ["migrate"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["migrate"]);
	assert.deepEqual(
		[again.status, boardReport(outputText(again)), readOutcome(again).next, snapshot(p.root)],
		[0, [`${BOARD}: already generated`], null, before],
		again.stderr,
	);
});

// R-164 Change 2: the dry run prints the same sections and the size of the board the run would write, and writes nothing.
test("--dry-run prints each old section the run would print and the lines of the board it would write, writes nothing, and names limen migrate", async (t) => {
	const p = await project(t);
	const old = (await commitOldBoard(p)).slice(0, 12);
	const lines = treeBoard(p.root, "HEAD").trimEnd().split("\n").length;
	const before = snapshot(p.root);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, boardReport(outputText(run)), readOutcome(run).next, snapshot(p.root)],
		[0, [...printedProse(old), `${BOARD}: would be generated (${lines} lines)`], "limen migrate", before],
		run.stderr,
	);
});

// R-164 Change 2: the run writes the board after its tickets step, whose conversions can change the board, so the dry
// run counts the board of the tickets as that step would leave them.
test("--dry-run counts the lines of the board as the run writes it after the tickets step converts the tickets", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	await commitTickets(p, {
		"spec/features/planned/F002-one/ticket.md":
			'---\nopened: 2026-10-07\nmilestone: "docs/plan.md#one"\n---\n# F002 · One\n',
		"spec/features/planned/F003-two/ticket.md":
			'---\nopened: 2026-10-07\nmilestone: "docs/plan.md#two"\n---\n# F003 · Two\n',
	});
	const dry = boardReport(outputText(limen(p, ["migrate", "--dry-run"]))).at(-1);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, dry],
		[0, `${BOARD}: would be generated (${headBoardLines(p.root)} lines)`],
		run.stderr,
	);
});

// R-164 Change 1: a project with no board gets the generated board in the board step's commit, with no old section.
test("limen migrate commits the generated board in a project with no board, and prints no old section", async (t) => {
	const p = await project(t);
	git(p.root, "rm", "-q", BOARD);
	git(p.root, "commit", "-qm", "no board");
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[git(p.root, "log", "-1", "--format=%B"), boardReport(outputText(run)), git(p.root, "status", "--porcelain")],
		[BOARD_MESSAGE, [`${BOARD}: generated (${headBoardLines(p.root)} lines)`], ""],
	);
});

// T-38, R-164 Decision (5): the board step prints and replaces the board HEAD holds, so an uncommitted edit of it refuses
// before the migration writes anything, the job folders included.
test("TICKETS_UNCOMMITTED: limen migrate refuses an uncommitted edit of an older board before it writes anything, names limen migrate, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	await appendFile(join(p.root, BOARD), "- an edit in progress\n");
	await oldFolder(p, "2026-11-20-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen migrate" }, before],
		run.stderr,
	);
});

/**
 * The words of the refusal of an uncommitted edit of an older board, before `, then run`: commit the edit, so that the
 * board step prints it with the commit that holds it, or drop it (R-164 Decision (6)).
 */
const OLD_BOARD_EDIT = `${BOARD} has an uncommitted edit of the old board; commit it, so that limen migrate prints it with the commit that holds it, or restore it to drop the edit: git restore --source=HEAD --staged --worktree ${BOARD}`;

// R-164 Decision (6): a restore drops prose a person wrote that no commit holds, which the board step exists to print,
// so the refusal names the commit that keeps it, after which the board step prints the edit with that commit.
test("TICKETS_UNCOMMITTED: limen migrate on an uncommitted edit of an older board says to commit it or restore it, leaves the snapshot identical, and once it is committed prints the edit with that commit", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	const edit = "- an edit in progress";
	const edited = OLD_BOARD.replace("- One ticket at a time.\n", `- One ticket at a time.\n${edit}\n`);
	await writeFile(join(p.root, BOARD), edited);
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	const identical = isDeepStrictEqual(snapshot(p.root), before);
	git(p.root, "commit", "-qam", "the edit, committed by hand");
	const held = git(p.root, "rev-parse", "HEAD").slice(0, 12);
	const again = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, outputText(run).includes(`${OLD_BOARD_EDIT}, then run limen migrate`), identical, again.status],
		[1, true, true, 0],
		`${outputText(run)}\n${again.stderr}`,
	);
	assert.deepEqual(boardReport(outputText(again)).slice(0, 6), [...printedProse(held).slice(0, 5), edit]);
});

// R-164 Decision (5), R-066 review round 2 note 1: the tickets step's commit carries the generated board, so an
// uncommitted edit of it refuses before that commit, as every other writer of the board refuses, not in
// CHECKOUT_BEHIND after it.
test("TICKETS_UNCOMMITTED: limen migrate refuses an uncommitted edit of a generated board before its tickets step commits, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	await commitTickets(p, OLD_TICKETS);
	await appendFile(join(p.root, BOARD), "an edit in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen migrate" }, before],
		run.stderr,
	);
	const restore = `git restore --source=HEAD --staged --worktree ${BOARD}`;
	const message = `${BOARD} has an uncommitted edit; restore it, since the board is generated: ${restore}, then run limen migrate`;
	assert.ok(outputText(run).includes(message), outputText(run));
});

test("--dry-run names an uncommitted edit of the board as refused, writes nothing, and names no next", async (t) => {
	const p = await project(t);
	await commitOldBoard(p);
	await appendFile(join(p.root, BOARD), "- an edit in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, boardReport(outputText(run)), readOutcome(run).next, snapshot(p.root)],
		[0, [`${BOARD}: refused: ${OLD_BOARD_EDIT}, then run limen migrate`], null, before],
		run.stderr,
	);
});

/** A workspace with no Git beside the test project, holding `OLD_BOARD`; its root. */
async function oldBoardWorkspace(p: TestProject): Promise<string> {
	const workspace = join(p.parent, "workspace");
	await mkdir(join(workspace, ".agents/limen"), { recursive: true });
	await mkdir(join(workspace, "spec"), { recursive: true });
	await writeFile(join(workspace, BOARD), OLD_BOARD);
	return workspace;
}

// R-164 Change 1: a workspace with no Git has no commit to hold the old prose, so the step writes the board in place
// and says that its printout is the one copy.
test("in a workspace without Git limen migrate prints each old section and writes the generated board in place", async (t) => {
	const p = await project(t);
	const workspace = await oldBoardWorkspace(p);
	const run = limen(p, ["migrate"], { cwd: workspace });
	const board = await readFile(join(workspace, BOARD), "utf8");
	const lines = board.trimEnd().split("\n").length;
	assert.deepEqual(
		[run.status, boardReport(outputText(run)), board === (await generateBoard(workspace))],
		[
			0,
			[
				...printedProse(`${BOARD} in place`),
				`${BOARD}: generated in place (${lines} lines); no commit holds the old prose above, so this output is its only copy`,
			],
			true,
		],
		run.stderr,
	);
});

// T-28 (3): in place too, a second run finds the board generated and has nothing to do for it.
test("in a workspace without Git a second run after the board step leaves the board and says it is already generated", async (t) => {
	const p = await project(t);
	const workspace = await oldBoardWorkspace(p);
	assert.equal(limen(p, ["migrate"], { cwd: workspace }).status, 0);
	const board = await readFile(join(workspace, BOARD), "utf8");
	const again = limen(p, ["migrate"], { cwd: workspace });
	assert.deepEqual(
		[again.status, boardReport(outputText(again)), await readFile(join(workspace, BOARD), "utf8")],
		[0, [`${BOARD}: already generated`], board],
		again.stderr,
	);
});

// D-057 (7.6): the migration moves no record under a live job.
test("MIGRATE_JOBS_RUNNING: the migration refuses with exit 4 while a job of the older record runs, and changes nothing", async (t) => {
	const p = await project(t);
	const id = "2026-11-10-live-1a2b3c4d";
	// This test's own process is the live wrapper; an older Limen that recorded no start time counted it alive.
	const dir = await oldFolder(p, id, { state: "running\n", pid: `${process.pid}\n`, "task.md": "x\n", log: "" });
	const before = tree(dir);
	const run = limen(p, ["migrate"]);
	assert.equal(run.status, 4, run.stdout);
	assert.deepEqual(readOutcome(run), {
		class: "environment",
		code: "MIGRATE_JOBS_RUNNING",
		next: "limen migrate --dry-run",
	});
	assert.ok(outputText(run).includes(id), outputText(run));
	assert.deepEqual(tree(dir), before);
});

// D-057 (6): until the migration ran, a command that reads jobs refuses the project and names the migration.
test("NOT_MIGRATED: a command that reads jobs refuses a project not yet migrated with exit 4 and names limen migrate --dry-run", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-11-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	const run = limen(p, ["status"]);
	assert.equal(run.status, 4, run.stdout);
	assert.deepEqual(readOutcome(run), { class: "environment", code: "NOT_MIGRATED", next: "limen migrate --dry-run" });
});

// T-38: the refusal comes before the spawn's first write, so a refused spawn leaves no worktree root and no job folder.
test("NOT_MIGRATED: a spawn in a project not yet migrated refuses with exit 4 and leaves no trace", async (t) => {
	const p = await project(t);
	await oldFolder(p, "2026-11-11-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	const below = () => readdirSync(join(p.root, ".limen"), { recursive: true }).map(String).sort();
	const [beside, before] = [readdirSync(p.parent).sort(), below()];
	const run = limen(p, ["spawn", "worker", "F001", "--note", "do the thing"]);
	assert.equal(run.status, 4, run.stdout);
	assert.deepEqual(readOutcome(run), { class: "environment", code: "NOT_MIGRATED", next: "limen migrate --dry-run" });
	assert.deepEqual(below(), before, "nothing written below the project's .limen");
	assert.deepEqual(readdirSync(p.parent).sort(), beside, "no worktree root beside the repository");
});

/** The place of the hook on main in a test project, whose configuration names no hooks folder. */
const GUARD = ".git/hooks/reference-transaction";
/** The map watch's hook (R-007) as `picture watch on` wrote it, and a guard of an older release. */
const OLDER_HOOKS = {
	watch: '#!/bin/sh\n# limen picture watch {"branch":"main"}\nexit 0\n',
	guard: `#!/bin/sh\n${GUARD_MARKER}\nexit 0\n`,
} as const;
/** A reference-transaction hook of the project's own. */
const OWN_HOOK = "#!/bin/sh\n# the project's own hook\nexit 0\n";

/** The report's line of the hook on main. */
const guardLine = (text: string): string | undefined =>
	text.split("\n").find((line) => line.startsWith("hook on main:"));

// R-156 Migration: limen migrate installs the hook on main in an existing Git project; T-28 (3): a second run has
// nothing to do for it.
test("limen migrate: writes the hook on main where none is and names it, and a second run finds it current", async (t) => {
	const p = await project(t);
	await rm(join(p.root, GUARD));
	const run = limen(p, ["migrate"]);
	const again = limen(p, ["migrate"]);
	assert.deepEqual(
		[
			run.status,
			guardLine(outputText(run)),
			mainGuardState(p.root).state,
			guardLine(outputText(again)),
			readOutcome(again).next,
		],
		[0, `hook on main: wrote ${GUARD}`, "installed", `hook on main: ${GUARD} is current`, null],
		run.stderr,
	);
});

test("limen migrate replaces the map watch's hook and an older text of the hook on main, and names each", async (t) => {
	const p = await project(t);
	const seen: unknown[] = [];
	for (const text of Object.values(OLDER_HOOKS)) {
		await writeFile(join(p.root, GUARD), text, { mode: 0o755 });
		const run = limen(p, ["migrate"]);
		seen.push(run.status, guardLine(outputText(run)), mainGuardState(p.root).state);
	}
	const replaced = [0, `hook on main: replaced ${GUARD}`, "installed"];
	assert.deepEqual(seen, [...replaced, ...replaced]);
});

/** The hook on main as a0.6.0 wrote it, byte for byte, which refused a review's detached worktree (A-101). */
const A060_GUARD = fileURLToPath(new URL("./migrate/reference-transaction-a0.6.0", import.meta.url));

// R-170 Migration: a project of the seat holds a0.6.0's hook until one limen migrate writes this release's text.
test("limen migrate reads a0.6.0's hook on main as out of date and replaces it with this release's text", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, GUARD), readFileSync(A060_GUARD, "utf8"), { mode: 0o755 });
	const found = mainGuardState(p.root).state;
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[found, run.status, guardLine(outputText(run)), readFileSync(join(p.root, GUARD), "utf8") === mainGuardText()],
		["stale", 0, `hook on main: replaced ${GUARD}`, true],
		run.stderr,
	);
});

test("--dry-run names the hook on main it would write or replace, writes nothing, and names limen migrate", async (t) => {
	const p = await project(t);
	const seen: unknown[] = [];
	for (const text of [undefined, OLDER_HOOKS.watch, OLDER_HOOKS.guard]) {
		await rm(join(p.root, GUARD), { force: true });
		if (text !== undefined) {
			await writeFile(join(p.root, GUARD), text, { mode: 0o755 });
		}
		const before = snapshot(p.root, [".git/hooks"]);
		const run = limen(p, ["migrate", "--dry-run"]);
		const unchanged = isDeepStrictEqual(snapshot(p.root, [".git/hooks"]), before);
		seen.push([guardLine(outputText(run)), readOutcome(run).next, unchanged]);
	}
	const would = (what: string) => [`hook on main: would ${what} ${GUARD}`, "limen migrate", true];
	assert.deepEqual(seen, [would("write"), would("replace"), would("replace")]);
});

// T-38, z. 29: the hook's place is read before the migration's first write, and a hook of the project's own stays.
test("MAIN_HOOK_FOREIGN: limen migrate refuses a reference-transaction hook of the project's own before it writes anything, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, GUARD), OWN_HOOK, { mode: 0o755 });
	await oldFolder(p, "2026-11-20-old-1a2b3c4d", { state: "done\n", "task.md": "x\n", log: "" });
	const before = snapshot(p.root, [".git/hooks"]);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root, [".git/hooks"])],
		[1, { class: "refused", code: "MAIN_HOOK_FOREIGN", next: "limen migrate" }, before],
		run.stderr,
	);
});

test("--dry-run names a reference-transaction hook of the project's own as refused, with the step, and writes nothing", async (t) => {
	const p = await project(t);
	await writeFile(join(p.root, GUARD), OWN_HOOK, { mode: 0o755 });
	const before = snapshot(p.root, [".git/hooks"]);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, readOutcome(run).next, snapshot(p.root, [".git/hooks"])],
		[0, null, before],
		run.stderr,
	);
	assert.match(
		guardLine(outputText(run)) ?? "",
		/^hook on main: refused: .* is a reference-transaction hook that is not Limen's, .*, then run limen migrate$/,
	);
});

test("MAIN_HOOK_IN_TREE: limen migrate refuses a core.hooksPath inside the working tree, writes nothing there, and leaves the snapshot identical", async (t) => {
	const p = await project(t);
	git(p.root, "config", "core.hooksPath", ".githooks");
	const before = snapshot(p.root);
	const run = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root), existsSync(join(p.root, ".githooks"))],
		[1, { class: "refused", code: "MAIN_HOOK_IN_TREE", next: "limen migrate" }, before, false],
		run.stderr,
	);
});

/** The root node of the test project's map, whose kind is on its third line. */
const ROOT_NODE = ".limen/picture/nodes/demo.md";

/** The report's lines of the map step. */
const mapLines = (text: string): string[] => text.split("\n").filter((line) => line.startsWith("map: "));

/** Writes the map's root node as an older Limen's model job wrote it, with the older kind; the node's current text. */
async function olderRootNode(p: TestProject): Promise<string> {
	const file = join(p.root, ROOT_NODE);
	const current = await readFile(file, "utf8");
	await writeFile(file, current.replace(/^kind: project$/m, `kind: ${OLDER_PROJECT_KIND}`));
	return current;
}

// T-18, R-260 Decision 1, T-28 (3): the map is the project's own data, so limen migrate rewrites the older kind of its
// root node once, names the file and its line, changes no other byte, and a second run finds nothing to rewrite.
test("limen migrate: rewrites the older kind of the map's root node to project, once", async (t) => {
	const p = await project(t);
	const current = await olderRootNode(p);
	const run = limen(p, ["migrate"]);
	const rewritten = await readFile(join(p.root, ROOT_NODE), "utf8");
	const again = limen(p, ["migrate"]);
	assert.deepEqual(
		[run.status, mapLines(outputText(run)), rewritten, again.status, mapLines(outputText(again))],
		[0, [`map: ${ROOT_NODE}:3: rewrote kind ${OLDER_PROJECT_KIND} to project`], current, 0, []],
		[run.stderr, again.stderr].join("\n"),
	);
});

test("--dry-run names the map's root node of the older kind, writes nothing, and names limen migrate", async (t) => {
	const p = await project(t);
	await olderRootNode(p);
	const before = snapshot(p.root);
	const run = limen(p, ["migrate", "--dry-run"]);
	assert.deepEqual(
		[run.status, mapLines(outputText(run)), readOutcome(run).next, snapshot(p.root)],
		[0, [`map: ${ROOT_NODE}:3: would rewrite kind ${OLDER_PROJECT_KIND} to project`], "limen migrate", before],
		run.stderr,
	);
});
