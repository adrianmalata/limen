// src/project/owner-view.ts: the owner parts that open `limen status` and are the footer, rendered from the records,
// Git, the question files and the copy link (T-15, T-16, T-21 (2), T-10, D-244), and the ticket part, the published
// board's Now and Next that the coordinator's board digest takes (T-37 (3), D-244 (12)).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs, { existsSync, type PathLike, realpathSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { openQuestions } from "../../src/owner/questions.ts";
import { ownerParts, ticketPart } from "../../src/project/owner-view.ts";
import { copiedCommit, copyLayout } from "../../src/project/published-copy.ts";
import { projectStatus } from "../../src/project/summary.ts";
import { inTemporaryProject, withEnvironment } from "../environment.ts";
import { commitWithBoard, own, repository, republish, testCopyRoot, writeRecord } from "../test-project.ts";

/** The job that landed F001, whose record times the land, and the time its record holds. */
const LANDER = "2026-12-07-f001-worker-1a2b3c4d";
const LANDED = "2026-12-07T10:00:00.000Z";
/** The running job of F004, its start, and the moment the tests render at: 12 minutes later. */
const RUNNER = "2026-12-07-f004-worker-5e6f7a8b";
const STARTED = "2026-12-07T12:31:00.000Z";
const NOW = Date.parse("2026-12-07T12:43:00.000Z");
/** The start of the window that holds every close of the fixture. */
const DAY = Date.parse("2026-12-07T00:00:00.000Z");
/** A title long enough that its Done item wraps at 100 characters. */
const LONG_TITLE = "The import reads the dates of both the old export and the new one, in UTC and in local time, alike";

/** Commits every change of the checkout at `root` with `message`, as made at the ISO time `at`; its commit. */
function commitAt(root: string, at: string, message: string): string {
	const env = {
		...process.env,
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		GIT_AUTHOR_DATE: at,
		GIT_COMMITTER_DATE: at,
	};
	execFileSync("git", ["add", "-A"], { cwd: root, env });
	execFileSync("git", ["commit", "-q", "-m", message], { cwd: root, env });
	return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
}

/** Writes the ticket `code` with `title` in the folder `folder` of the checkout, and its outcome when `outcome` says. */
async function ticket(root: string, folder: string, code: string, title: string, outcome = true): Promise<void> {
	await mkdir(join(root, folder), { recursive: true });
	await writeFile(join(root, folder, "ticket.md"), `---\nopened: 2026-12-01\n---\n\n# ${code} · ${title}\n`);
	if (outcome) {
		await writeFile(join(root, folder, "outcome.md"), `# ${code} · ${title}\n\nLanded: 2026-12-07\n`);
	}
}

/** Writes a job folder of the project at `root` with its record of `fields`, its task and its log. */
async function job(root: string, id: string, fields: Parameters<typeof writeRecord>[1]): Promise<void> {
	const dir = join(root, ".limen", "jobs", id);
	await writeRecord(dir, fields);
	await writeFile(join(dir, "task.md"), "Implement the ticket.\n");
	await writeFile(join(dir, "log"), "");
}

/** Writes the coordinator's question file of `question` in the project at `root`. */
async function coordinatorQuestion(root: string, question: Readonly<Record<string, unknown>>): Promise<void> {
	await mkdir(join(root, ".limen", "questions"), { recursive: true });
	await writeFile(join(root, ".limen", "questions", `${question.id}.json`), `${JSON.stringify(question)}\n`);
}

/** A Git project `repo` in a temporary project folder, its job records ignored, with a folder of published copies. */
async function emptyProject(t: TestContext): Promise<{ readonly root: string; readonly copies: string }> {
	const top = await inTemporaryProject(t, "limen-owner-view-");
	const root = join(top, "repo");
	await repository(root);
	await writeFile(join(root, ".gitignore"), ".limen/\n");
	commitAt(root, "2026-12-01T09:00:00.000Z", "ignore the records");
	return { root, copies: await testCopyRoot(t) };
}

/**
 * The project of the golden: F001 landed by its job, F002 closed by `limen ticket done`, then the copy published, then
 * F003 dropped and F004 started, so local `main` has 2 commits the copy lacks; a running job of F004 and a queued one
 * of F005; a worker's open decision of F006, its answered one, the coordinator's open request of no ticket and its
 * open escalation of the planned F008.
 */
async function goldenProject(t: TestContext): Promise<string> {
	const { root, copies } = await emptyProject(t);
	await ticket(root, "spec/features/done/2026-12/F001-export", "F001", "The export writes dates in UTC");
	const closed = commitAt(root, "2026-12-07T10:00:05.000Z", `Close F001: landed\n\nLimen-Command: land ${LANDER}\n`);
	await job(root, LANDER, {
		state: "done",
		role: "worker",
		ticket: "spec/features/active/F001-export/ticket.md",
		landed: { sha: closed, at: LANDED },
	});
	await ticket(root, "spec/features/done/2026-12/F002-dates", "F002", LONG_TITLE);
	commitAt(root, "2026-12-07T11:00:00.000Z", "Close F002: done by hand\n\nLimen-Command: ticket done F002\n");
	await republish(root, copies);
	await ticket(root, "spec/features/dropped/2026-12/F003-mail", "F003", "The weekly report goes out by mail");
	commitAt(root, "2026-12-07T12:00:00.000Z", "Drop F003: no mail server\n\nLimen-Command: ticket drop F003\n");
	await ticket(root, "spec/features/active/F004-import", "F004", "The import reads both forms", false);
	commitAt(root, "2026-12-07T12:30:00.000Z", "Start F004: the import\n\nLimen-Command: ticket start F004\n");
	await ticket(root, "spec/features/planned/F008-login", "F008", "Login works", false);
	const identity = await own();
	await job(root, RUNNER, {
		state: "running",
		role: "worker",
		ticket: "spec/features/active/F004-import/ticket.md",
		label: "The import reads both forms · worker r1 · F004",
		branch: `limen/${RUNNER}`,
		startedAt: STARTED,
		identity,
	});
	await job(root, "2026-12-07-f005-worker-9c0d1e2f", {
		state: "running",
		role: "worker",
		ticket: "spec/features/active/F005-report/ticket.md",
		label: "The report · worker r1 · F005",
		branch: "limen/2026-12-07-f005-worker-9c0d1e2f",
		startedAt: "2026-12-07T12:38:00.000Z",
		identity,
		queued: { since: "2026-12-07T12:39:00.000Z", detail: "memory 10% free", ahead: 1 },
	});
	const decision = {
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
	const asker = {
		state: "needs-decision",
		role: "worker",
		ticket: "spec/features/active/F006-zone/ticket.md",
	} as const;
	await job(root, "2026-12-04-f006-worker-3a4b5c6d", { ...asker, question: decision });
	const answer = { source: "docs/d.md:1", quote: "UTC", commit: "0".repeat(40), at: "2026-12-04T10:00:00.000Z" };
	await job(root, "2026-12-03-f006-worker-7e8f9a0b", { ...asker, question: { ...decision, id: "Q-006", answer } });
	await coordinatorQuestion(root, {
		id: "Q-008",
		kind: "request",
		asked: "2026-12-05T08:00:00.000Z",
		question: "Do you give a GitHub token?",
		need: "a GitHub token with read access",
		without: "the poller stays off",
	});
	await coordinatorQuestion(root, {
		id: "Q-009",
		kind: "escalation",
		asked: "2026-12-07T08:00:00.000Z",
		question: "F008 used its 3 review rounds: one more round, or abandon?",
		ticket: "F008",
		problem: "the login fails on a second device",
		tried: "two repairs of the session code",
		why: "the fixture holds one device",
		alternatives: "split the ticket",
	});
	return root;
}

// D-244 (1)-(5), (14): each label on its own line with its items below, a Done item with its outcome.md path, the
// publication on the Done label, the queue's place of a queued job, and a waiting line that names its ticket.
test("T-15: the owner parts of the fixture's records and Git are the golden: Done, In progress and Waiting for you", async (t) => {
	const root = await goldenProject(t);
	const published = copiedCommit(root).slice(0, 12);
	assert.deepEqual(await ownerParts(root, { since: DAY, now: NOW }), [
		`Done (published ${published}, local main has 2 more commits):`,
		"  The export writes dates in UTC (F001): landed",
		"    spec/features/done/2026-12/F001-export/outcome.md",
		`  ${LONG_TITLE}`,
		"      (F002): done",
		"    spec/features/done/2026-12/F002-dates/outcome.md",
		"  The weekly report goes out by mail (F003): dropped",
		"    spec/features/dropped/2026-12/F003-mail/outcome.md",
		"In progress:",
		"  F004 worker · running 12m · think",
		"  F005 worker · queued 4m, 1 ahead",
		"Waiting for you:",
		"  waiting for owner since 2026-12-04: Export dates in UTC or in local time? (Q-007, F006)",
		"  waiting for owner since 2026-12-05: Do you give a GitHub token? (Q-008)",
		"  waiting for owner since 2026-12-07: F008 used its 3 review rounds: one more round, or abandon?",
		"      (Q-009, F008)",
		"    Owner channel: round repo Q-009 gives one more round; abandon repo Q-009 drops the ticket",
	]);
});

// D-244 (4): the three labels always, so the footer has one shape; a project with no published copy has no parenthesis.
test("T-15: with nothing in a part its label says nothing, and with no published copy the Done label has no parenthesis", async (t) => {
	const { root } = await emptyProject(t);
	assert.deepEqual(await ownerParts(root, { since: DAY, now: NOW }), [
		"Done: nothing",
		"In progress: nothing",
		"Waiting for you: nothing",
	]);
});

// D-244 (16), technical point (1): one form for every count, 0 included.
test("T-15: a published copy of local main's commit says local main has 0 more commits", async (t) => {
	const { root, copies } = await emptyProject(t);
	await republish(root, copies);
	const [label] = await ownerParts(root, { since: DAY, now: NOW });
	assert.equal(label, `Done (published ${copiedCommit(root).slice(0, 12)}, local main has 0 more commits): nothing`);
});

// R-250 review round 1, note 5 (R-133 Decision 11): the Done label read the copy's link twice, so a link replaced
// between the two reads failed the Done part, where one read gives the commit the link named.
test("the Done label reads the published copy's link once, so a link replaced after that read still gives its commit", async (t) => {
	const { root, copies } = await emptyProject(t);
	await republish(root, copies);
	const published = copiedCommit(root);
	const link = copyLayout(realpathSync(root)).link;
	const real = fs.readlinkSync;
	let reads = 0;
	const mocked = t.mock.method(fs, "readlinkSync", (path: PathLike) => {
		if (path !== link) {
			return real(path);
		}
		reads++;
		return reads === 1 ? real(path) : "elsewhere";
	});
	// The module of the published copy imports readlinkSync by name, so it sees the mock only after the named exports
	// are synced.
	syncBuiltinESMExports();
	t.after(() => {
		mocked.mock.restore();
		syncBuiltinESMExports();
	});
	const [label] = await ownerParts(root, { since: DAY, now: NOW });
	assert.deepEqual(
		[label, reads],
		[`Done (published ${published.slice(0, 12)}, local main has 0 more commits): nothing`, 1],
	);
});

// T-15's footer check, T-21 (2): the state "waiting for the owner" has one source, the open questions.
test("T-21: the question ids under Waiting for you are the open questions of the records, by isOpen", async (t) => {
	const root = await goldenProject(t);
	const lines = await ownerParts(root, { since: DAY, now: NOW });
	const waiting = lines.slice(lines.indexOf("Waiting for you:") + 1).join(" ");
	const shown = [...waiting.matchAll(/\((Q-\d{3,})[,)]/g)].map((match) => match[1]);
	assert.deepEqual(
		shown,
		(await openQuestions(root)).map(({ question }) => question.id),
	);
});

// D-244 (16): a land counts by its record's landed.at, which comes before its closing commit, so a window that starts
// between the two leaves it out; F002 and F003 count by their closing commits' times.
test("T-16: a Done window that starts after a land's landed.at leaves that ticket out, though its closing commit is later", async (t) => {
	const root = await goldenProject(t);
	const lines = await ownerParts(root, { since: Date.parse(LANDED) + 1, now: NOW });
	const done = lines.slice(0, lines.indexOf("In progress:")).join("\n");
	assert.deepEqual(
		[done.includes("(F001)"), done.includes("(F002): done"), done.includes("(F003): dropped")],
		[false, true, true],
	);
});

// T-10: every generated view, the footer and limen status among them, keeps its lines within 100 characters.
test("T-10: no line of the owner parts is wider than 100 characters", async (t) => {
	const root = await goldenProject(t);
	const wide = (await ownerParts(root, { since: DAY, now: NOW })).filter((line) => line.length > 100);
	assert.deepEqual(wide, []);
});

/** A folder of a fake `herdr` and a fake `systemctl`, each of which leaves a marker file when it runs. */
async function probes(t: TestContext, folder: string): Promise<{ readonly ran: () => readonly string[] }> {
	await mkdir(folder, { recursive: true });
	for (const name of ["herdr", "systemctl"]) {
		await writeFile(join(folder, name), `#!/bin/sh\n: > ${JSON.stringify(join(folder, `${name}-ran`))}\n`, {
			mode: 0o755,
		});
	}
	withEnvironment(t, { LIMEN_HERDR: join(folder, "herdr"), PATH: `${folder}:${process.env.PATH ?? ""}` });
	return { ran: () => ["herdr", "systemctl"].filter((name) => existsSync(join(folder, `${name}-ran`))) };
}

// D-244 (16): the footer runs in the coordinator's Pi process after every run, so it reads no probe with a timeout;
// the rest of limen status, which reads both, shows that the fakes are on the path.
test("D-244: the owner parts read no Herdr or systemd probe, which the rest of limen status reads", async (t) => {
	const root = await goldenProject(t);
	const fakes = await probes(t, join(root, "..", "probes"));
	await ownerParts(root, { since: DAY, now: NOW });
	const parts = fakes.ran();
	await projectStatus(root, { all: false, ticket: undefined });
	assert.deepEqual([parts, fakes.ran()], [[], ["herdr", "systemctl"]]);
});

/** The Now and Next sections of the board that `boardProject` publishes, as the generator writes them. */
const NOW_AND_NEXT = ["## Now", "", "- The import reads both forms (F004)", "", "## Next", "", "- Login works (F008)"];

/**
 * A project whose published copy holds the board the generator wrote (`commitWithBoard`, src/spec/board.ts) for its
 * landed F001, its active F004 and its planned F008; its root.
 */
async function boardProject(t: TestContext): Promise<string> {
	const { root, copies } = await emptyProject(t);
	await ticket(root, "spec/features/done/2026-12/F001-export", "F001", "The export writes dates in UTC");
	await ticket(root, "spec/features/active/F004-import", "F004", "The import reads both forms", false);
	await ticket(root, "spec/features/planned/F008-login", "F008", "Login works", false);
	await commitWithBoard(root, "Start F004: the import");
	await republish(root, copies);
	return root;
}

// T-37 (3), D-244 (12): the coordinator's board digest takes Now and Next from the renderer's module, as the board's
// generator wrote them, and no other section of the board.
test("T-37: the ticket part of a project is the Now and Next sections of its published board, as the generator wrote them", async (t) => {
	assert.deepEqual(ticketPart(await boardProject(t)), NOW_AND_NEXT);
});

// D-244 (12): the board holds no job state (T-23), and the wakes carry it, so a job's run changes no digest.
test("D-244: a running job of an active ticket adds no line to the ticket part", async (t) => {
	const root = await boardProject(t);
	await job(root, RUNNER, {
		state: "running",
		role: "worker",
		ticket: "spec/features/active/F004-import/ticket.md",
		label: "The import reads both forms · worker r1 · F004",
		branch: `limen/${RUNNER}`,
		startedAt: STARTED,
		identity: await own(),
	});
	assert.deepEqual(ticketPart(root), NOW_AND_NEXT);
});

// A-011 (a): every job can write the checkout, so a prompt reads the board of the published copy only.
test("A-011: the ticket part reads the published board, not a checkout board that differs from it", async (t) => {
	const root = await boardProject(t);
	await writeFile(join(root, "spec", "build.md"), "# Build\n\n## Now\n\n- Written in the checkout (F009)\n");
	assert.deepEqual(ticketPart(root), NOW_AND_NEXT);
});

// R-191 Decision (3): with neither section the part is empty, so a session that never got a digest pays nothing.
test("T-37: a published copy with no board, or with a board that holds neither Now nor Next, gives the ticket part no line", async (t) => {
	const { root, copies } = await emptyProject(t);
	await republish(root, copies);
	const none = ticketPart(root);
	await mkdir(join(root, "spec"), { recursive: true });
	await writeFile(join(root, "spec", "build.md"), "# Build\n\n## Milestone\n\n- none\n\n## Proven\n\n- none\n");
	await republish(root, copies);
	assert.deepEqual([none, ticketPart(root)], [[], []]);
});
