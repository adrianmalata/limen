// src/spec/ticket-migration.ts: the tickets step of `limen migrate` (R-140, R-075), on ticket texts and fixture repositories.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { appendFile, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { judgeCommits } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import {
	migrateTickets,
	narrowTicket,
	planTicketMigration,
	ticketLines,
	ticketsRefusal,
} from "../../src/spec/ticket-migration.ts";
import { snapshot } from "../snapshot.ts";
import { git, repository } from "../test-project.ts";

// The step runs git in this process: neither the user's nor the system's configuration may name hooks or identities.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";

const PLANNED = "spec/features/planned/F002-next/ticket.md";
const ACTIVE = "spec/features/active/F001-demo/ticket.md";
const DONE = "spec/features/done/2026-10/F003-old/ticket.md";
/** A ticket in the narrow form already. */
const NARROW = "---\nopened: 2026-10-06\n---\n\n# F001 · The demo has one ticket\n";
/** The planner of a ticket whose front matter needs no date. */
const noDate = (): string => assert.fail("the step read a date for a ticket that needs none");

test("a planned ticket with no front matter gets one, written by the narrow writer, with opened: the day it is given", () => {
	assert.deepEqual(
		narrowTicket("# F002 · Next\n\n## Outcome\n", "planned", () => "2026-09-01"),
		{
			kind: "changed",
			text: "---\nopened: 2026-09-01\n---\n\n# F002 · Next\n\n## Outcome\n",
			changes: ["add a front matter with opened: 2026-09-01"],
		},
	);
});

// R-061 Decision 4, z. 10: done and dropped tickets are history and stay valid without front matter.
test("a done or a dropped ticket with no front matter stays as it is", () => {
	assert.deepEqual(
		(["done", "dropped"] as const).map((lane) => narrowTicket("# F003 · Old\n", lane, noDate)),
		[{ kind: "same" }, { kind: "same" }],
	);
});

test("a byte-order mark at the start is dropped, and every CRLF and lone CR in the file becomes LF", () => {
	const text = "\u{FEFF}---\r\nopened: 2026-10-06\r\n---\r\n\r\n# F001 · The demo\rhas one ticket\r\n";
	assert.deepEqual(narrowTicket(text, "active", noDate), {
		kind: "changed",
		text: "---\nopened: 2026-10-06\n---\n\n# F001 · The demo\nhas one ticket\n",
		changes: ["drop the byte-order mark", "write every line ending as LF"],
	});
});

test("a value in matching double or single quotes, with no escape and no quote of its kind inside, is unquoted", () => {
	const text = `---\nopened: "2026-10-06"\nwrong: 'It shows the "old" map.'\nwrong-on: 2026-10-05\n---\n# F001 · A ticket\n`;
	assert.deepEqual(narrowTicket(text, "active", noDate), {
		kind: "changed",
		text: '---\nopened: 2026-10-06\nwrong: It shows the "old" map.\nwrong-on: 2026-10-05\n---\n# F001 · A ticket\n',
		changes: ["unquote opened at line 2", "unquote wrong at line 3"],
	});
});

test("a quoted item of a block list is unquoted", () => {
	const text = `---\ntouches:\n  - "project.viewer"\n  - project.cli\nopened: 2026-10-06\n---\n# F001 · A ticket\n`;
	assert.deepEqual(narrowTicket(text, "active", noDate), {
		kind: "changed",
		text: "---\ntouches:\n  - project.viewer\n  - project.cli\nopened: 2026-10-06\n---\n# F001 · A ticket\n",
		changes: ["unquote an item of touches at line 3"],
	});
});

test("an inline list of plain and quoted items becomes a block list", () => {
	const text =
		"---\ntouches: [project.viewer, 'project.cli' ,project.map]\nopened: 2026-10-06\n---\n# F001 · A ticket\n";
	assert.deepEqual(narrowTicket(text, "active", noDate), {
		kind: "changed",
		text:
			"---\ntouches:\n  - project.viewer\n  - project.cli\n  - project.map\n" +
			"opened: 2026-10-06\n---\n# F001 · A ticket\n",
		changes: ["write touches at line 2 as a block list"],
	});
});

/** A ticket with the older pair of a question to the owner, at lines 3 and 4, and the same ticket without it. */
const ASKED =
	"---\nopened: 2026-10-06\nneeds-adam: Keep the atlas?\nneeds-adam-on: 2026-10-05\n---\n\n# F001 · A ticket\n";
const UNASKED = "---\nopened: 2026-10-06\n---\n\n# F001 · A ticket\n";

// R-075 Change 2, T-21 (2): an open ticket's question becomes a request, so the conversion carries it to the run.
test("the needs-adam pair of a planned or an active ticket leaves the front matter, and the conversion carries its question", () => {
	const expected = {
		kind: "changed",
		text: UNASKED,
		changes: ["remove needs-adam and needs-adam-on at lines 3 and 4"],
		waiting: { ask: "Keep the atlas?", on: "2026-10-05" },
	};
	assert.deepEqual(
		(["planned", "active"] as const).map((lane) => narrowTicket(ASKED, lane, noDate)),
		[expected, expected],
	);
});

// R-075 Decision (2): a closed ticket's question closed with it, and git keeps the pair in the ticket's history.
test("the needs-adam pair of a done or a dropped ticket leaves the front matter, and the conversion carries no question", () => {
	const expected = {
		kind: "changed",
		text: UNASKED,
		changes: ["remove needs-adam and needs-adam-on at lines 3 and 4, the question of a closed ticket, which git keeps"],
	};
	assert.deepEqual(
		(["done", "dropped"] as const).map((lane) => narrowTicket(ASKED, lane, noDate)),
		[expected, expected],
	);
});

test("a value of the needs-adam pair in matching quotes is read without them", () => {
	const text = `---\nneeds-adam: "Keep the 'old' atlas?"\nneeds-adam-on: '2026-10-05'\nopened: 2026-10-06\n---\n# F001 · A\n`;
	const narrowed = narrowTicket(text, "active", noDate);
	assert.deepEqual(narrowed.kind === "changed" ? [narrowed.text, narrowed.waiting] : narrowed, [
		"---\nopened: 2026-10-06\n---\n# F001 · A\n",
		{ ask: "Keep the 'old' atlas?", on: "2026-10-05" },
	]);
});

// T-28 (3): a second run has nothing to do.
test("a ticket in the narrow form stays as it is, and so does every ticket the step converted", () => {
	const shapes = [
		"\u{FEFF}---\r\nopened: '2026-10-06'\r\ntouches: [project.viewer]\r\n---\r\n# F001 · A ticket\r\n",
		"# F002 · Next\n",
		ASKED,
	];
	const converted = shapes.map((text) => narrowTicket(text, "planned", () => "2026-09-01"));
	assert.deepEqual(
		[NARROW, ...converted.map((once) => (once.kind === "changed" ? once.text : ""))].map((text) =>
			narrowTicket(text, "planned", noDate),
		),
		[{ kind: "same" }, { kind: "same" }, { kind: "same" }, { kind: "same" }],
	);
});

/** Each shape the step cannot convert: what it is, the front matter, and the line its fault names. */
const UNCONVERTIBLE: ReadonlyArray<readonly [string, string, number]> = [
	["a duplicate key", "---\nopened: 2026-10-06\nopened: 2026-10-07\n---\n", 3],
	["a duplicate key whose second value is quoted", '---\nopened: 2026-10-06\nopened: "2026-10-07"\n---\n', 3],
	["a key outside the known list", "---\ntouch: project.viewer\nopened: 2026-10-06\n---\n", 2],
	["a key outside the known list with a quoted value", '---\ntouch: "project.viewer"\n---\n', 2],
	["a comment line", "---\n# a comment\nopened: 2026-10-06\n---\n", 2],
	["a blank line", "---\nopened: 2026-10-06\n\nwrong: x\n---\n", 3],
	["a list item indented by three spaces", "---\ntouches:\n   - project.viewer\n---\n", 3],
	["an indented key", "---\n opened: 2026-10-06\n---\n", 2],
	["an unclosed fence", "---\nopened: 2026-10-06\n", 1],
	["an escape in a double-quoted value", '---\nwrong: "First line\\nsecond line"\n---\n', 2],
	["a quote of its kind inside a single-quoted value", "---\nwrong: 'it''s wrong'\n---\n", 2],
	["a quoted value with no matching quote at its end", `---\nwrong: "it's wrong'\n---\n`, 2],
	["an empty quoted value", '---\nwrong: ""\n---\n', 2],
	["a quoted value whose text starts with a bracket", "---\nwrong: '[x] fails'\n---\n", 2],
	["an escape in a quoted list item", '---\ntouches:\n  - "project\\tviewer"\n---\n', 3],
	["an inline map", "---\nwrong: {problem: x}\n---\n", 2],
	["an empty inline list", "---\ntouches: []\n---\n", 2],
	["an inline list with an item in brackets", "---\ntouches: [[project.viewer]]\n---\n", 2],
	["an inline list with an empty item", "---\ntouches: [project.viewer, ]\n---\n", 2],
	["a list item after an inline list", "---\ntouches: [project.viewer]\n  - project.cli\n---\n", 2],
	["a list item after a quoted value", '---\ntouches: "project.viewer"\n  - project.cli\n---\n', 3],
	["needs-adam with no needs-adam-on", "---\nopened: 2026-10-06\nneeds-adam: Keep the atlas?\n---\n", 3],
	["needs-adam-on with no needs-adam", "---\nneeds-adam-on: 2026-10-05\n---\n", 2],
	["a needs-adam-on that is no real day", "---\nneeds-adam: Keep the atlas?\nneeds-adam-on: 2026-02-30\n---\n", 3],
	["a needs-adam that holds no question", "---\nneeds-adam:\nneeds-adam-on: 2026-10-05\n---\n", 2],
	["a second needs-adam", "---\nneeds-adam: Keep it?\nneeds-adam: Drop it?\nneeds-adam-on: 2026-10-05\n---\n", 3],
	["a quoted needs-adam with an escape", '---\nneeds-adam: "Keep\\tit?"\nneeds-adam-on: 2026-10-05\n---\n', 2],
];

for (const [what, front, line] of UNCONVERTIBLE) {
	test(`a ticket with ${what} cannot be converted, and its fault names line ${line} with a fix`, () => {
		const narrowed = narrowTicket(`${front}# F001 · A ticket\n`, "active", noDate);
		assert.equal(narrowed.kind, "unconvertible", JSON.stringify(narrowed));
		const faults = narrowed.kind === "unconvertible" ? narrowed.faults : [];
		assert.deepEqual(
			faults.map((fault) => fault.line),
			[line],
		);
		for (const fault of faults) {
			assert.ok(fault.problem.length > 0 && fault.fix.length > 0, JSON.stringify(fault));
		}
	});
}

// z. 29: the step reads a ticket as UTF-8, so a byte that is not UTF-8 reads as U+FFFD, and writing it back would lose it.
test("a ticket that holds U+FFFD cannot be converted when the step would change it, and stays as it is when not", () => {
	const lossy = narrowTicket("---\r\nopened: 2026-10-06\r\n---\r\n# F001 · A \u{FFFD} ticket\r\n", "active", noDate);
	const kept = narrowTicket(`${NARROW}\u{FFFD}\n`, "active", noDate);
	assert.deepEqual(
		[lossy.kind === "unconvertible" ? lossy.faults.map((fault) => fault.line) : lossy, kept],
		[[4], { kind: "same" }],
	);
});

/** A repository with one commit, removed after `t`; its root. */
async function fixture(t: TestContext): Promise<string> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-ticket-migration-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await repository(root);
	return root;
}

/** Writes `files`, each a path and its text, and commits them on `day` at noon UTC with `message`; the commit's id. */
async function commitOn(root: string, day: string, files: Readonly<Record<string, string>>, message: string) {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", path);
	}
	const at = `${day}T12:00:00+00:00`;
	const env = { ...process.env, GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at };
	execFileSync("git", ["commit", "-q", "--allow-empty", "-m", message], { cwd: root, env });
	return git(root, "rev-parse", "HEAD");
}

/** Tickets of each lane, two of which the step changes: the planned one and the active one with a byte-order mark. */
const TICKETS = {
	[ACTIVE]: `\u{FEFF}${NARROW}`,
	[PLANNED]: "# F002 · Next\n",
	[DONE]: "# F003 · Old\n",
	"spec/features/active/F004-narrow/ticket.md": NARROW.replaceAll("F001", "F004"),
	"spec/build.md": "# Board\n",
};

// R-140 Decision 1, Risk 2: a ticket keeps the age it has, and one moved back to planned/ is dated by the move.
test("the plan dates a planned ticket by the committer day of the oldest commit that changed the file at its path", async (t) => {
	const root = await fixture(t);
	const active = PLANNED.replace("/planned/", "/active/");
	await commitOn(root, "2026-08-20", { [active]: "# F002 · Next\n" }, "F002: the ticket");
	await mkdir(dirname(join(root, PLANNED)), { recursive: true });
	git(root, "mv", active, PLANNED);
	await commitOn(root, "2026-09-01", {}, "F002: back to planned");
	await commitOn(root, "2026-09-15", { [PLANNED]: "# F002 · Next\n\n## Outcome\n\nIt runs.\n" }, "F002: an outcome");
	assert.deepEqual(
		planTicketMigration(root).changed.map(({ path, changes }) => [path, changes]),
		[[PLANNED, ["add a front matter with opened: 2026-09-01"]]],
	);
});

test("the plan writes nothing: the snapshot of the repository stays identical", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-09-01", TICKETS, "tickets");
	const before = snapshot(root);
	const plan = planTicketMigration(root);
	assert.deepEqual([plan.changed.length, snapshot(root)], [2, before]);
});

test("the run makes one commit of the changed ticket files alone, with the subject and the one trailer migrate tickets", async (t) => {
	const root = await fixture(t);
	const head = await commitOn(root, "2026-09-01", TICKETS, "tickets");
	const run = await migrateTickets(planTicketMigration(root));
	assert.deepEqual(
		[
			run?.commit,
			git(root, "rev-parse", "HEAD~1"),
			git(root, "log", "-1", "--format=%B"),
			git(root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD"),
			git(root, "status", "--porcelain"),
			git(root, "show", `HEAD:${PLANNED}`),
		],
		[
			git(root, "rev-parse", "--short", "HEAD"),
			head,
			"Migrate tickets to the narrow front matter\n\nLimen-Command: migrate tickets",
			`${ACTIVE}\n${PLANNED}`,
			"",
			"---\nopened: 2026-09-01\n---\n\n# F002 · Next",
		],
	);
});

// R-140 Change 3, D-182 (2): rule (2) covers the commit by its trailer, not the temporary rule of ticket folders.
test("the coverage rule covers the run's commit by its command", async (t) => {
	const root = await fixture(t);
	const base = await commitOn(root, "2026-09-01", TICKETS, "tickets");
	await migrateTickets(planTicketMigration(root));
	const commit = git(root, "rev-parse", "HEAD");
	const tips = { git: repositoryReader(root), base, markers: [], held: [], ownerChanges: [] };
	assert.equal(judgeCommits(tips, [commit]).get(commit), "command");
});

test("with no ticket to change the run makes no commit, and a second plan after a run has nothing to change", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-09-01", TICKETS, "tickets");
	await migrateTickets(planTicketMigration(root));
	const head = git(root, "rev-parse", "HEAD");
	const again = planTicketMigration(root);
	assert.deepEqual(
		[again.changed, again.unconvertible, await migrateTickets(again), git(root, "rev-parse", "HEAD")],
		[[], [], undefined, head],
	);
});

test("the plan names each ticket file the checkout changes, stages, deletes or does not track, and no other file", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-09-01", TICKETS, "tickets");
	const untracked = "spec/features/planned/F005-draft/ticket.md";
	await appendFile(join(root, ACTIVE), "an edit\n");
	await appendFile(join(root, PLANNED), "a staged edit\n");
	git(root, "add", PLANNED);
	git(root, "rm", "-q", DONE);
	await mkdir(dirname(join(root, untracked)), { recursive: true });
	await writeFile(join(root, untracked), "# F005 · Draft\n");
	await writeFile(join(root, "spec/build.md"), "# Board, edited\n");
	assert.deepEqual(planTicketMigration(root).uncommitted, [ACTIVE, DONE, PLANNED, untracked]);
});

test("the plan in a folder that is no Git repository tracks no ticket and changes none", async (t) => {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-ticket-migration-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	await mkdir(join(parent, dirname(PLANNED)), { recursive: true });
	await writeFile(join(parent, PLANNED), "# F002 · Next\n");
	const plan = planTicketMigration(parent);
	assert.deepEqual([plan.tracked, plan.changed, plan.uncommitted], [false, [], []]);
});

/** The failure `promise` ends with; a run that succeeds fails the test. */
async function rejection(promise: Promise<unknown>): Promise<LimenError> {
	try {
		await promise;
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	return assert.fail("the run succeeded");
}

// The commit goes the close's way (src/spec/lanes.ts), so the project's hooks judge it before the branch moves.
test("HOOK_REJECTED: a pre-commit hook that rejects the run's commit ends the run with the snapshot identical", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-09-01", TICKETS, "tickets");
	const hooks = join(dirname(root), "hooks");
	await mkdir(hooks);
	await writeFile(join(hooks, "pre-commit"), "#!/bin/sh\necho 'lint: tickets are frozen'\nexit 1\n", { mode: 0o755 });
	git(root, "config", "core.hooksPath", hooks);
	const plan = planTicketMigration(root);
	const before = snapshot(root);
	const failure = await rejection(migrateTickets(plan));
	assert.deepEqual(
		[failure.class, failure.code, failure.next, failure.message.includes("lint: tickets are frozen"), snapshot(root)],
		["environment", "HOOK_REJECTED", "limen migrate", true, before],
	);
});

// T-38 (2): the run checks HEAD and the ticket files again right before it commits.
test("STATE_CHANGED: a HEAD that moved after the plan ends the run before it commits, with the snapshot identical", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-09-01", TICKETS, "tickets");
	const plan = planTicketMigration(root);
	await commitOn(root, "2026-09-02", { "README.md": "moved on\n" }, "a commit after the plan");
	const before = snapshot(root);
	const failure = await rejection(migrateTickets(plan));
	assert.deepEqual(
		[failure.class, failure.code, failure.next, snapshot(root)],
		["transient", "STATE_CHANGED", "limen migrate", before],
	);
});

/**
 * Tickets with the older pair of a question to the owner (R-075): an active and a planned one, which wait for its
 * answer, and a done one, whose question closed with it; an older board, which the step leaves to the board step, and
 * Limen's state folder ignored, as `limen init` leaves a project.
 */
const ASKING = {
	[ACTIVE]: ASKED.replace("# F001 · A ticket", "# F001 · The demo"),
	[PLANNED]:
		"---\nopened: 2026-10-01\nneeds-adam: Export in UTC or in local time?\nneeds-adam-on: 2026-10-07\n---\n# F002 · Next\n",
	[DONE]: "---\nneeds-adam: Ship it now?\nneeds-adam-on: 2026-09-02\nlanded: 2026-09-03\n---\n# F003 · Old\n",
	"spec/build.md": "# Board\n",
	".gitignore": ".limen/\n",
};
/**
 * The request of `code`'s question `ask`, asked on `day`, as its file in `.limen/questions/` holds it: it names its
 * ticket by number, so its wait for the owner belongs to that ticket (D-204 (1), R-145).
 */
const request = (id: string, code: string, ask: string, day: string) => ({
	id,
	kind: "request",
	asked: `${day}T00:00:00.000Z`,
	question: `${code}: ${ask}`,
	need: `the owner's answer to the question that ticket ${code} waits for`,
	without: `ticket ${code} waits`,
	ticket: code,
});
/** The requests a run on `ASKING` opens, by file name. */
const REQUESTS = {
	"Q-001.json": request("Q-001", "F001", "Keep the atlas?", "2026-10-05"),
	"Q-002.json": request("Q-002", "F002", "Export in UTC or in local time?", "2026-10-07"),
};

/** Each question file of `.limen/questions/` of `root`, by name, as it reads; none while the folder is missing. */
function questionFiles(root: string): Record<string, unknown> {
	const folder = join(root, ".limen", "questions");
	const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".json")) : [];
	return Object.fromEntries(names.sort().map((name) => [name, JSON.parse(readFileSync(join(folder, name), "utf8"))]));
}

// T-21 (2), R-075 Change 2: the state "waiting for the owner" moves from the ticket into a record, with its date.
test("T-21: the run opens one request per open ticket's needs-adam pair, asked on its day, and its one commit takes every pair out", async (t) => {
	const root = await fixture(t);
	const head = await commitOn(root, "2026-10-08", ASKING, "tickets");
	await migrateTickets(planTicketMigration(root));
	assert.deepEqual(
		[
			questionFiles(root),
			git(root, "rev-parse", "HEAD~1"),
			git(root, "diff-tree", "-r", "--name-only", "--no-commit-id", "HEAD"),
			[ACTIVE, PLANNED, DONE].map((path) => git(root, "show", `HEAD:${path}`)),
			git(root, "status", "--porcelain"),
		],
		[
			REQUESTS,
			head,
			`${ACTIVE}\n${DONE}\n${PLANNED}`,
			[
				"---\nopened: 2026-10-06\n---\n\n# F001 · The demo",
				"---\nopened: 2026-10-01\n---\n# F002 · Next",
				"---\nlanded: 2026-09-03\n---\n# F003 · Old",
			],
			"",
		],
	);
});

test("the run's report names each removed pair, and the request of each open ticket by its number", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	const plan = planTicketMigration(root);
	const run = await migrateTickets(plan);
	assert.deepEqual(ticketLines(plan, false, run), [
		`ticket ${ACTIVE}: remove needs-adam and needs-adam-on at lines 3 and 4; open request Q-001 for its question`,
		`ticket ${DONE}: remove needs-adam and needs-adam-on at lines 2 and 3, the question of a closed ticket, which git keeps`,
		`ticket ${PLANNED}: remove needs-adam and needs-adam-on at lines 3 and 4; open request Q-002 for its question`,
		`tickets: 3 changed in commit ${git(root, "rev-parse", "--short", "HEAD")}, 2 of them with a request to the owner: Q-001, Q-002`,
	]);
});

test("the dry run's report names each pair and each request the run would open, and the plan writes nothing", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	const before = snapshot(root);
	const plan = planTicketMigration(root);
	assert.deepEqual(
		[ticketLines(plan, true, undefined), snapshot(root)],
		[
			[
				`ticket ${ACTIVE}: would remove needs-adam and needs-adam-on at lines 3 and 4; open a request to the owner for its question`,
				`ticket ${DONE}: would remove needs-adam and needs-adam-on at lines 2 and 3, the question of a closed ticket, which git keeps`,
				`ticket ${PLANNED}: would remove needs-adam and needs-adam-on at lines 3 and 4; open a request to the owner for its question`,
				"tickets: 3 would change in one commit, 2 of them with a request to the owner",
			],
			before,
		],
	);
});

// T-28 (3): a second run of a migration has nothing to do.
test("a second run after the requests opens none and makes no commit", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	await migrateTickets(planTicketMigration(root));
	const head = git(root, "rev-parse", "HEAD");
	const again = planTicketMigration(root);
	assert.deepEqual(
		[
			again.changed,
			again.unconvertible,
			await migrateTickets(again),
			git(root, "rev-parse", "HEAD"),
			questionFiles(root),
		],
		[[], [], undefined, head, REQUESTS],
	);
});

// R-140 Decision 1, T-38 (1): a pair the step cannot read stops the whole run in the plan, which writes nothing.
test("MIGRATE_TICKETS_BLOCKED: a needs-adam pair with one key or a day that is no real day stops the run before any write, naming each line", async (t) => {
	const root = await fixture(t);
	await commitOn(
		root,
		"2026-10-08",
		{
			...ASKING,
			[ACTIVE]: "---\nopened: 2026-10-06\nneeds-adam: Keep the atlas?\n---\n\n# F001 · The demo\n",
			[PLANNED]: ASKING[PLANNED].replace("2026-10-07", "2026-10-32"),
		},
		"tickets",
	);
	const before = snapshot(root);
	const refusal = ticketsRefusal(planTicketMigration(root));
	assert.deepEqual(
		[refusal?.code, refusal?.message.split("\n").slice(1, -1), snapshot(root)],
		[
			"MIGRATE_TICKETS_BLOCKED",
			[
				`ticket ${ACTIVE}:3: cannot convert: "needs-adam" has no "needs-adam-on" beside it; fix: add "needs-adam-on: YYYY-MM-DD", the day the question was asked, or remove "needs-adam"`,
				`ticket ${PLANNED}:4: cannot convert: "needs-adam-on" is no real YYYY-MM-DD day; fix: set "needs-adam-on" to the day the question was asked, as YYYY-MM-DD`,
			],
			before,
		],
	);
});

// T-38 (2): the run checks HEAD and the ticket files again before its first write, the first request.
test("STATE_CHANGED: a HEAD that moved after the plan ends the run before it opens a request, with the snapshot identical", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	const plan = planTicketMigration(root);
	await commitOn(root, "2026-10-09", { "README.md": "moved on\n" }, "a commit after the plan");
	const before = snapshot(root);
	const failure = await rejection(migrateTickets(plan));
	assert.deepEqual([failure.code, snapshot(root)], ["STATE_CHANGED", before]);
});

/** A run on `ASKING` whose commit a pre-commit hook rejects after its requests, and the run's failure. */
async function cutRun(t: TestContext): Promise<{ readonly root: string; readonly failure: LimenError }> {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	const hooks = join(dirname(root), "hooks");
	await mkdir(hooks);
	await writeFile(join(hooks, "pre-commit"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
	git(root, "config", "core.hooksPath", hooks);
	const failure = await rejection(migrateTickets(planTicketMigration(root)));
	git(root, "config", "--unset", "core.hooksPath");
	return { root, failure };
}

// R-075 Decision (4): the requests come before the commit, so a failure of the commit must not say nothing was written.
test("HOOK_REJECTED: a commit rejected after the requests ends the run with a message that names the requests it keeps", async (t) => {
	const { root, failure } = await cutRun(t);
	const kept =
		"the migration opened the requests Q-001, Q-002 before its commit; they stay, and a run again finds each and opens none twice";
	assert.deepEqual(
		[failure.code, failure.next, failure.message.endsWith(kept), questionFiles(root)],
		["HOOK_REJECTED", "limen migrate", true, REQUESTS],
		failure.message,
	);
});

// T-38 (3), plan.md N13: before R-232 a failed write of the second request left the run as a plain error, outside the
// wrap of the commit's failure, so it named neither its class nor the request the run had opened. A dangling link at
// the second request's name makes its exclusive write fail (EEXIST) after the first request is written.
test("T-38: a run whose second request fails to write ends as a failure after a write, with its class, and names the request it opened", async (t) => {
	const root = await fixture(t);
	await commitOn(root, "2026-10-08", ASKING, "tickets");
	const questions = join(root, ".limen", "questions");
	await mkdir(questions, { recursive: true });
	await symlink(join(root, "nowhere"), join(questions, "Q-002.json"));
	const failure = await rejection(migrateTickets(planTicketMigration(root)));
	const kept =
		"the migration opened the requests Q-001 before its commit; they stay, and a run again finds each and opens none twice";
	const first = JSON.parse(readFileSync(join(questions, "Q-001.json"), "utf8"));
	assert.deepEqual(
		[failure.class, failure.code, failure.next, failure.message.endsWith(kept), first, readdirSync(questions).sort()],
		["environment", "STEP_FAILED", "limen migrate", true, REQUESTS["Q-001.json"], ["Q-001.json", "Q-002.json"]],
		failure.message,
	);
});

// R-075 Decision (4): a run cut between the requests and the commit neither loses nor doubles a request.
test("a run again after one cut between its requests and its commit opens none twice and names the requests it found", async (t) => {
	const { root } = await cutRun(t);
	const plan = planTicketMigration(root);
	const run = await migrateTickets(plan);
	assert.deepEqual(
		[questionFiles(root), ticketLines(plan, false, run)[0], git(root, "status", "--porcelain")],
		[
			REQUESTS,
			`ticket ${ACTIVE}: remove needs-adam and needs-adam-on at lines 3 and 4; find request Q-001 for its question, which an earlier run opened`,
			"",
		],
	);
});
