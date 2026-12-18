// `limen ticket`: what check, new, start, drop, commit and done write or refuse, and how they keep the board and map.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { dayOnlyTime, type JobRecord } from "../../src/job/record.ts";
import { lockPath, withLock } from "../../src/lock.ts";
import type { Output } from "../../src/outcome.ts";
import { judgeCommits } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { localDay, stayedLine } from "../../src/spec/lanes.ts";
import { outputText, readOutcome, shellWords } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	commitWithBoard,
	damagedLiveJob,
	damageMessage,
	fakeCgroup,
	git,
	herdrFake,
	installHook,
	jobDir,
	jobRecord,
	limen,
	recordTab,
	SEAM,
	seamText,
	spawnJob,
	type TestProject,
	TICKET,
	testProject,
	waitJob,
	workAt,
	writeRecord,
	writeSeam,
} from "../test-project.ts";

const BAD = TICKET.replace("F001-demo", "F002-bad");

/** Commits on the branch `bad` a ticket that touches no place of the map, and returns to `main`. */
async function badBranch(p: TestProject): Promise<void> {
	git(p.root, "checkout", "-qb", "bad");
	await mkdir(join(p.root, dirname(BAD)), { recursive: true });
	const text = await readFile(join(p.root, TICKET), "utf8");
	await writeFile(join(p.root, BAD), text.replace("demo.place", "nope").replaceAll("F001", "F002"));
	git(p.root, "add", BAD);
	git(p.root, "commit", "-qm", "a ticket that touches no known place");
	git(p.root, "checkout", "-q", "main");
}

// R-103: land's strict ticket check refuses with this code too, so its tests compare the shared snapshot (T-38 (4)).
// The ticket fails on a place id the map lacks, which only the picture module checks (A-048).
test("TICKET_CHECK_FAILED: ticket check of a branch with a failing ticket exits 1, lists it, names the check again in next and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await badBranch(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.equal(run.status, 1, run.stdout);
	assert.deepEqual(
		[readOutcome(run), snapshot(p.root)],
		[{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check bad" }, before],
	);
	assert.ok(
		outputText(run)
			.split("\n")
			.some((line) => line.startsWith(`error ${BAD}:3: `)),
		run.stderr,
	);
});

// D-045 (5.1): the fix is prose, so it leaves `next` for the stderr line after the refusal's own.
test("TICKET_CHECK_FAILED: ticket check of a failing ticket says on stderr to fix the tickets listed above, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await badBranch(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.deepEqual(
		[outputText(run).trimEnd().split("\n").slice(-2), snapshot(p.root)],
		[["ticket check: changed tickets on bad fail against main", "fix the tickets listed above"], before],
	);
});

// R-140 Change 4 (R-061 Decision 4): front matter is required in planned/ as in active/, since the migration writes it.
test("TICKET_CHECK_FAILED: ticket check of a branch that adds a planned ticket with no front matter exits 1, names its first line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const planned = "spec/features/planned/F002-bare/ticket.md";
	git(p.root, "checkout", "-qb", "bare");
	await mkdir(join(p.root, dirname(planned)), { recursive: true });
	await writeFile(join(p.root, planned), "# F002 · A planned ticket with no front matter\n");
	git(p.root, "add", planned);
	git(p.root, "commit", "-qm", "a planned ticket with no front matter");
	git(p.root, "checkout", "-q", "main");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "bare"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check bare" }, before],
		run.stderr,
	);
	assert.ok(
		outputText(run)
			.split("\n")
			.some((line) => line.startsWith(`error ${planned}:1: planned ticket has no front matter; fix: `)),
		run.stderr,
	);
});

// T-02: a branch argument ticket check cannot take was a plain error (UNTYPED, exit 1) before R-232.
test("BAD_BRANCH: ticket check of a branch name that starts with - exits 2, names it, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "-bad"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("-bad"), snapshot(p.root)],
		[2, { class: "usage", code: "BAD_BRANCH", next: null }, true, before],
		run.stderr,
	);
});

test("BRANCH_IS_TARGET: ticket check on main with no branch named exits 2, says to name the branch to check, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("name the branch to check"), snapshot(p.root)],
		[2, { class: "usage", code: "BRANCH_IS_TARGET", next: null }, true, before],
		run.stderr,
	);
});

// A-048: `touches:` is checked against the map only with Picture on; with it off the core never reads .limen/picture.
test("A-048: ticket check with the picture module off passes a ticket that touches a place id the map lacks", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await badBranch(p);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).trimEnd().split("\n").at(-1)],
		[0, { class: "ok", code: null, next: null }, "ticket check: 1 changed ticket on bad pass against main"],
		run.stderr,
	);
});

/** A planned ticket that a commit of main adds by hand, with no board, so the board main holds misses it. */
const LATER = "spec/features/planned/F003-later/ticket.md";

/** Commits `LATER` on main in `p` without the board, as a commit made before the migration or by hand leaves it. */
async function laterWithoutBoard(p: TestProject): Promise<void> {
	await mkdir(join(p.root, dirname(LATER)), { recursive: true });
	await writeFile(join(p.root, LATER), "---\nopened: 2026-12-06\n---\n\n# F003 · A later ticket is planned\n");
	git(p.root, "add", LATER);
	git(p.root, "commit", "-qm", "F003: a planned ticket without its board");
}

/** The words of the board check's refusal for the board of main at `head`, its HEAD. */
const boardDiffers = (head: string) =>
	`spec/build.md differs from the board generated from spec/features/ at ${head.slice(0, 12)}`;

// A-072, T-23: "fixed" and "passes land" are one check, so ticket check refuses a board on main that differs from the
// one its ticket folders generate, which only limen spec fix writes; before R-165 it checked the branch's tickets alone.
test("BOARD_DIFFERS: ticket check while main holds a board changed by hand exits 1, names limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await appendFile(join(p.root, "spec/build.md"), "\nA line written by hand.\n");
	git(p.root, "commit", "-qam", "the board by hand");
	await badBranch(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(boardDiffers(git(p.root, "rev-parse", "HEAD"))),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "BOARD_DIFFERS", next: "limen spec fix" }, true, before],
		run.stderr,
	);
});

test("BOARD_DIFFERS: ticket check while main's board misses a ticket committed without it exits 1, names limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await laterWithoutBoard(p);
	await badBranch(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(boardDiffers(git(p.root, "rev-parse", "HEAD"))),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "BOARD_DIFFERS", next: "limen spec fix" }, true, before],
		run.stderr,
	);
});

// The fix the refusal names is the check's own pass: a board that limen spec fix leaves as it is passes the check.
test("ticket check passes a branch once limen spec fix commits the board that main's ticket folders generate", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await laterWithoutBoard(p);
	await badBranch(p);
	const fix = limen(p, ["spec", "fix"]);
	const run = limen(p, ["ticket", "check", "bad"]);
	assert.deepEqual(
		[fix.status, run.status, readOutcome(run), outputText(run).trimEnd().split("\n").at(-1)],
		[0, 0, { class: "ok", code: null, next: null }, "ticket check: 1 changed ticket on bad pass against main"],
		run.stderr,
	);
});

/** Commits `files`, each a ticket's path and its text, on the new branch `branch`, and returns to `main`. */
async function ticketBranch(p: TestProject, branch: string, files: Readonly<Record<string, string>>): Promise<void> {
	git(p.root, "checkout", "-qb", branch);
	for (const [path, text] of Object.entries(files)) {
		await mkdir(join(p.root, dirname(path)), { recursive: true });
		await writeFile(join(p.root, path), text);
		git(p.root, "add", path);
	}
	git(p.root, "commit", "-qm", `tickets of ${branch}`);
	git(p.root, "checkout", "-q", "main");
}

// A-031 (1), R-063 Decision 3: ticket check and land's check refuse every untyped line of a changed ticket's section,
// each with its line and rule.
test("TICKET_CHECK_FAILED: ticket check of a branch whose active ticket has an untyped ## Acceptance line exits 1, names the line and its rule, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const text = await readFile(join(p.root, TICKET), "utf8");
	await ticketBranch(p, "prose", { [TICKET]: `${text}- The tests pass.\n` });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "prose"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run)
				.split("\n")
				.filter((line) => line.includes("ticket.acceptance-")),
			snapshot(p.root),
		],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check prose" },
			[
				`error ${TICKET}:16: ticket.acceptance-untyped: "- The tests pass." is no criterion; fix: write it as - AC-<n> Check: \`<command>\` or - AC-<n> Judgment: <criterion>, or remove it`,
			],
			before,
		],
		run.stderr,
	);
});

// R-063 Decision 9: the template's placeholder is a comment that shows the grammar, which the check refuses as filler,
// so a ticket that `ticket new` made keeps it only until its criteria are written.
test("TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket from ticket new, its template's comment still in ## Acceptance, exits 1 and names that line", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	git(p.root, "checkout", "-qb", "new-ticket");
	const made = limen(p, ["ticket", "new", "A new ticket"]);
	const path = outputText(made).split("\n")[0] ?? "";
	const line = (await readFile(join(p.root, path), "utf8"))
		.split("\n")
		.findIndex((each) => each.startsWith("<!-- Replace this comment"));
	git(p.root, "add", path);
	git(p.root, "commit", "-qm", "a new ticket");
	git(p.root, "checkout", "-q", "main");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "new-ticket"]);
	assert.deepEqual(
		[
			made.status,
			line > 0,
			run.status,
			readOutcome(run).code,
			outputText(run).includes(`error ${path}:${line + 1}: ticket.acceptance-untyped: "<!-- Replace this comment`),
			snapshot(p.root),
		],
		[0, true, 1, "TICKET_CHECK_FAILED", true, before],
		run.stderr,
	);
});

// D-076: the golden test of the whole output.
test("limen ticket check: a branch that adds a planned ticket with typed criteria passes against main", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const text = [
		"---",
		"opened: 2026-12-04",
		"---",
		"",
		"# F002 · A planned ticket passes",
		"",
		"## Outcome",
		"",
		"It runs.",
		"",
		"## Acceptance",
		"",
		"- AC-1 Check: `npm test`",
		"- AC-2 Judgment: It holds.",
		"",
	].join("\n");
	await ticketBranch(p, "next", { "spec/features/planned/F002-next/ticket.md": text });
	const run = limen(p, ["ticket", "check", "next"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(run.stdout.split("\n"), [
		"ticket check: 1 changed ticket on next pass against main",
		'{"class":"ok","code":null,"next":null}',
		"",
	]);
});

/** The path and the text of a planned ticket that a branch adds, for a check that fails before it reads the text. */
const ADDED = { "spec/features/planned/F002-added/ticket.md": "# F002 · An added ticket\n" } as const;

// T-02, R-082 Change 1: git archive ran through execFileSync, whose plain Error for a non-zero exit ended the check
// with exit 1; a blob the store lacks is a damaged repository, which git's failure names.
test("GIT_FAILED: ticket check of a branch whose ticket git cannot read from its store exits 4 with git's words", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await ticketBranch(p, "lost", ADDED);
	const blob = git(p.root, "rev-parse", `lost:${Object.keys(ADDED)[0]}`);
	await rm(join(p.root, ".git", "objects", blob.slice(0, 2), blob.slice(2)));
	const run = limen(p, ["ticket", "check", "lost"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(blob)],
		[4, { class: "environment", code: "GIT_FAILED", next: null }, true],
		run.stderr,
	);
});

// R-082 Decision 4 (a): a tar that cannot unpack the branch's tickets ends land's validate in CHECK_FAILED, so the same
// gate on demand names it so too, where its plain Error ended the check with exit 1.
test("CHECK_FAILED: ticket check whose tar fails exits 4 and names tar, the branch and the folder it unpacks into", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await ticketBranch(p, "added", ADDED);
	const bin = join(p.parent, "failing-tar");
	await mkdir(bin);
	const script = ["#!/bin/sh", "echo 'tar: Unexpected EOF in archive' >&2", "exit 2"];
	await writeFile(join(bin, "tar"), `${script.join("\n")}\n`, { mode: 0o755 });
	const run = limen(p, ["ticket", "check", "added"], { env: { PATH: `${bin}:${p.env.PATH}` } });
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[4, { class: "environment", code: "CHECK_FAILED", next: null }],
		run.stderr,
	);
	assert.match(
		outputText(run),
		/^tar cannot unpack the tickets of added into \/\S+: tar: Unexpected EOF in archive\n$/,
	);
});

// R-063 Decision 3, R-061 Decision 4: a done ticket is history, which no spawn reads again, so its prose stays.
test("ticket check passes a branch that changes a done ticket whose ## Acceptance is prose", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const done = "spec/features/done/2026-10/F004-old/ticket.md";
	const text =
		"---\nopened: 2026-10-01\nlanded: 2026-10-02\n---\n\n# F004 · Old\n\n## Acceptance\n\n- The tests pass.\n";
	await ticketBranch(p, "history", { [done]: text });
	const run = limen(p, ["ticket", "check", "history"]);
	assert.deepEqual(
		[run.status, outputText(run).trimEnd().split("\n").at(-1)],
		[0, "ticket check: 1 changed ticket on history pass against main"],
		run.stderr,
	);
});

/** A planned ticket that breaks two of T-22's rules: a status line at its line 7 and a bare ticket number at line 11. */
const RULE_BREAKER =
	"---\nopened: 2026-12-04\n---\n\n# F002 · A ticket breaks two rules\n\nStatus: planned\n\n## Outcome\n\nIt builds on F001.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n";
const RULE_BREAKER_PATH = "spec/features/planned/F002-rules/ticket.md";

// T-22, R-155 Decision 2: a ticket's body holds no status line and names another ticket only as (FNNN); a refusal names
// the rule, the line, the fragment and the fix.
test("TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket with a status line and a bare ticket number exits 1, names each line with its rule, fragment and fix, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await ticketBranch(p, "rules", { [RULE_BREAKER_PATH]: RULE_BREAKER });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "rules"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("error ")),
			snapshot(p.root),
		],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check rules" },
			[
				`error ${RULE_BREAKER_PATH}:7: ticket.status-line: "Status: planned"; a status line in the body; fix: remove the line; the ticket's folder and the board hold its state`,
				`error ${RULE_BREAKER_PATH}:11: ticket.bare-number: "F001"; a ticket number not written as (FNNN); fix: write it as (F001) after a sentence that says what that ticket is, or remove it`,
			],
			before,
		],
		run.stderr,
	);
});

/** A title of 83 characters, over the 78 that a board's line of Proven leaves a title (D-224 (4)). */
const LONG_TITLE = "Large files copy in chunks so that a run never holds a whole file in memory at once";
/** The refusal of `LONG_TITLE` after its file and line, in the form of T-22's rules. */
const LONG_TITLE_REFUSAL = `ticket.title: "Large files copy in chunks so that a run…"; the title is 83 characters, over 78; fix: say what becomes true in at most 78 characters`;

// D-224 (4), T-10: before R-066 no command bounded a title, and 31 of 200 titles at rebuild-base were longer than 78.
test("TICKET_CHECK_FAILED: ticket new with a title over 78 characters exits 1, quotes its first 40 characters, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", LONG_TITLE]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(LONG_TITLE_REFUSAL), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: null }, true, before],
		run.stderr,
	);
});

test("TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket whose title is over 78 characters exits 1, names the title's line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = "spec/features/planned/F002-chunks/ticket.md";
	const text = `---\nopened: 2026-12-04\n---\n\n# F002 · ${LONG_TITLE}\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n`;
	await ticketBranch(p, "long", { [path]: text });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "long"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("error ")),
			snapshot(p.root),
		],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check long" },
			[`error ${path}:5: ${LONG_TITLE_REFUSAL}`],
			before,
		],
		run.stderr,
	);
});

/** The plan in docs/ of the milestone tests, whose `## M2: Incremental sync` GitHub anchors `#m2-incremental-sync`. */
const PLAN = "# Plan\n\n## M1: Full sync\n\n## M2: Incremental sync\n";

/** Commits `PLAN` on main in `p` as docs/plan.md. */
async function committedPlan(p: TestProject): Promise<void> {
	await mkdir(join(p.root, "docs"), { recursive: true });
	await writeFile(join(p.root, "docs/plan.md"), PLAN);
	git(p.root, "add", "docs/plan.md");
	git(p.root, "commit", "-qm", "the plan");
}

// T-23, R-066 Change 4: the board's Milestone section names the heading a ticket's milestone: points at.
test("ticket new --milestone writes the milestone, a heading of a file of docs/ at HEAD, in the ticket's front matter", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await committedPlan(p);
	const run = limen(p, [
		"ticket",
		"new",
		"Deleted files are removed",
		"--milestone",
		"docs/plan.md#m2-incremental-sync",
	]);
	const path = outputText(run).split("\n")[0] ?? "";
	assert.deepEqual(
		[run.status, (await readFile(join(p.root, path), "utf8")).split("\n").slice(0, 4)],
		[0, ["---", "milestone: docs/plan.md#m2-incremental-sync", `opened: ${localDay()}`, "---"]],
		run.stderr,
	);
});

// D-204 (1): the estimate is set when the ticket is made, so ticket new writes it with the opened date.
test("ticket new --estimate 6h writes the estimate after the opened date in the new ticket's front matter", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", "Deleted files are removed", "--estimate", "6h"]);
	const path = outputText(run).split("\n")[0] ?? "";
	assert.deepEqual(
		[run.status, (await readFile(join(p.root, path), "utf8")).split("\n").slice(0, 4)],
		[0, ["---", `opened: ${localDay()}`, "estimate: 6h", "---"]],
		run.stderr,
	);
});

test("BAD_ESTIMATE: ticket new --estimate 6, a number with no m, h or d, exits 2 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Deleted files are removed", "--estimate", "6"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[2, { class: "usage", code: "BAD_ESTIMATE", next: "limen ticket new --help" }, before],
		run.stderr,
	);
});

// R-219 Decision 2: a ticket's work time can be under an hour, so an estimate takes whole minutes too.
test("ticket new --estimate 45m writes the estimate in whole minutes after the opened date in the new ticket's front matter", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", "Deleted files are removed", "--estimate", "45m"]);
	const path = outputText(run).split("\n")[0] ?? "";
	assert.deepEqual(
		[run.status, (await readFile(join(p.root, path), "utf8")).split("\n").slice(0, 4)],
		[0, ["---", `opened: ${localDay()}`, "estimate: 45m", "---"]],
		run.stderr,
	);
});

for (const estimate of ["0m", "90s", "1.5h"]) {
	test(`BAD_ESTIMATE: ticket new --estimate ${estimate} exits 2, names the form in whole minutes, hours or days, and leaves the snapshot identical`, async (t) => {
		const p = await testProject();
		t.after(() => p.cleanup());
		const before = snapshot(p.root);
		const run = limen(p, ["ticket", "new", "Deleted files are removed", "--estimate", estimate]);
		assert.deepEqual(
			[
				run.status,
				readOutcome(run),
				outputText(run).includes("<n>m, <n>h or <n>d, such as 45m, 6h or 2d"),
				snapshot(p.root),
			],
			[2, { class: "usage", code: "BAD_ESTIMATE", next: "limen ticket new --help" }, true, before],
			run.stderr,
		);
	});
}

const SHA = "a".repeat(40);
/** The month folder of the closed tickets of the estimate tests. */
const CLOSED = "spec/features/done/2026-11";

/** Writes the closed ticket `number` titled `title` in `CLOSED`, with `estimate:` when it has one. */
async function closedTicket(p: TestProject, number: string, title: string, estimate?: string): Promise<void> {
	const folder = join(p.root, CLOSED, `${number}-work`);
	await mkdir(folder, { recursive: true });
	const front = ["---", "opened: 2026-11-01", ...(estimate ? [`estimate: ${estimate}`] : []), "landed: 2026-11-05"];
	await writeFile(join(folder, "ticket.md"), [...front, "---", "", `# ${number} · ${title}`, ""].join("\n"));
}

/** Writes the record of the finished job `id` of the ticket `number`, run from `start` to `end`, with `fields`. */
async function ticketJobRecord(
	p: TestProject,
	id: string,
	number: string,
	[start, end]: readonly [string, string],
	fields: Partial<JobRecord> = {},
): Promise<void> {
	await writeRecord(jobDir(p, id), {
		role: "worker",
		ticket: `spec/features/active/${number}-work/ticket.md`,
		state: "done",
		startedAt: start,
		finishedAt: end,
		transitions: [
			{ from: null, to: "starting", at: start },
			{ from: "starting", to: "running", at: start },
			{ from: "running", to: "done", at: end },
		],
		...fields,
	});
}

/** A title of 75 characters, which a line of the estimate's list cuts at a word. */
const LONG_CLOSED_TITLE = "Large exports split into parts so that no part passes the mail server limit";

/**
 * The closed tickets of the estimate's golden test and their jobs: F002 (2h), a worker's 90 minutes, its criteria
 * run's 10 and its reviewer's 20; F003 (no estimate), a worker's 45 minutes closed by `limen ticket done`; F004 (1d),
 * two lands of 3 and 2 hours; F005 (3h), a migrated worker; F006, no land; and a land of the active F001.
 */
async function closedHistory(p: TestProject): Promise<void> {
	await closedTicket(p, "F002", "Exports write their dates in UTC", "2h");
	await closedTicket(p, "F003", "A hand close counts the work of its job");
	await closedTicket(p, "F004", LONG_CLOSED_TITLE, "1d");
	await closedTicket(p, "F005", "A migrated job holds no queue wait", "3h");
	await closedTicket(p, "F006", "A ticket closed with no job has no land");
	const branch = "limen/2026-11-02-worker-0b000001";
	await ticketJobRecord(
		p,
		"2026-11-02-worker-0b000001",
		"F002",
		["2026-11-02T09:00:00.000Z", "2026-11-02T10:30:00.000Z"],
		{
			branch,
			landed: { sha: SHA, at: "2026-11-02T12:00:00.000Z" },
			criteriaRuns: [
				{
					tip: "b".repeat(40),
					startedAt: "2026-11-02T10:30:00.000Z",
					endedAt: "2026-11-02T10:40:00.000Z",
					outcome: "passed",
					reason: null,
					results: [],
					runner: { unit: "limen-run-0b000001.scope", starts: 1, at: "2026-11-02T10:30:00.000Z" },
				},
			],
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-02-reviewer-0b000002",
		"F002",
		["2026-11-02T10:40:00.000Z", "2026-11-02T11:00:00.000Z"],
		{
			role: "reviewer",
			branch,
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-04-worker-0b000003",
		"F003",
		["2026-11-04T09:00:00.000Z", "2026-11-04T09:45:00.000Z"],
		{
			landed: { sha: SHA, at: dayOnlyTime("2026-11-05") },
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-03-worker-0b000004",
		"F004",
		["2026-11-03T08:00:00.000Z", "2026-11-03T11:00:00.000Z"],
		{
			landed: { sha: SHA, at: "2026-11-03T11:30:00.000Z" },
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-04-worker-0b000005",
		"F004",
		["2026-11-04T06:00:00.000Z", "2026-11-04T08:00:00.000Z"],
		{
			landed: { sha: SHA, at: "2026-11-04T09:00:00.000Z" },
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-01-worker-0b000006",
		"F005",
		["2026-11-01T08:00:00.000Z", "2026-11-01T10:00:00.000Z"],
		{
			landed: { sha: SHA, at: "2026-11-01T12:00:00.000Z" },
			migrated: { at: "2026-11-20T12:00:00.000Z" },
		},
	);
	await ticketJobRecord(
		p,
		"2026-11-05-worker-0b000007",
		"F001",
		["2026-11-05T08:00:00.000Z", "2026-11-05T09:00:00.000Z"],
		{
			landed: { sha: SHA, at: "2026-11-05T10:00:00.000Z" },
		},
	);
}

/** The path of the ticket `ticket new` writes after `closedHistory`, the first number after F006. */
const ESTIMATED = "spec/features/planned/F007-imports-read-their-dates-in-utc/ticket.md";
/** The one line of the `## Estimate` section a new ticket with an estimate ends with: its placeholder. */
const ESTIMATE_PLACEHOLDER =
	"<!-- The estimate's basis: the parts that change, and the closed tickets it compares with (FNNN) and their work time. -->";

// D-263 (4): "which Limen shows when a ticket is made", so the coordinator compares with the project's own work times.
test("ticket new --estimate 3h lists the closed tickets by work time, the last landed first, counts those with none, and names ticket commit in next", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await closedHistory(p);
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")],
		[
			0,
			{ class: "ok", code: null, next: "limen ticket commit F007", ids: { ticket: "F007" } },
			[
				ESTIMATED,
				"Work time (job runs, reviews and checks) of closed tickets, the last landed first:",
				"  F003  0 h 45  no estimate  A hand close counts the work of its job",
				"  F004  5 h 00  1d           Large exports split into parts so that no part passes the mail server…",
				"  F002  2 h 00  2h           Exports write their dates in UTC",
				"2 closed tickets have no work time: no land, or a migrated job or another part unknown",
				"write the estimate's basis in its ## Estimate, then limen ticket commit F007",
				"",
			],
		],
		run.stderr,
	);
});

// R-219 Decision 5 (a): a job's worktree holds none of the project's job records and only the closed tickets of its
// base, so the list reads the project that LIMEN_CONTEXT_ROOT names, as the ticket's numbering does (src/spec/series.ts).
test("ticket new --estimate in another checkout lists the closed tickets of the project that LIMEN_CONTEXT_ROOT names", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await closedHistory(p);
	const worktree = join(p.parent, "worktree");
	git(p.root, "worktree", "add", "-q", "--detach", worktree, "HEAD");
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"], {
		cwd: worktree,
		env: { LIMEN_CONTEXT_ROOT: p.root },
	});
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[
			run.status,
			lines.filter((line) => line.startsWith("  F")).map((line) => line.slice(2, 6)),
			lines.filter((line) => line.includes("no work time")),
		],
		[
			0,
			["F003", "F004", "F002"],
			["2 closed tickets have no work time: no land, or a migrated job or another part unknown"],
		],
		run.stderr,
	);
});

test("ticket new --estimate ends the new ticket with a ## Estimate section that holds only its placeholder", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	const path = outputText(run).split("\n")[0] ?? "";
	const text = await readFile(join(p.root, path), "utf8");
	assert.deepEqual(
		[run.status, text.slice(text.indexOf("\n## Estimate"))],
		[0, `\n## Estimate\n\n${ESTIMATE_PLACEHOLDER}\n`],
		run.stderr,
	);
});

// T-10, R-219 Decision 3: the list holds as many closed tickets as the board's Proven, and says how many it left out.
test("ticket new --estimate lists the 10 closed tickets last landed, by their land rather than their number, and counts the 2 earlier ones", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// F002 to F012 land on 2026-11-02 to 11-12, and F013 lands first, on 11-01.
	for (let index = 2; index <= 13; index += 1) {
		const number = `F${String(index).padStart(3, "0")}`;
		const day = `2026-11-${String(index === 13 ? 1 : index).padStart(2, "0")}`;
		await closedTicket(p, number, `Work ${number} is done`, "2h");
		await ticketJobRecord(
			p,
			`${day}-worker-0c0000${String(index).padStart(2, "0")}`,
			number,
			[`${day}T08:00:00.000Z`, `${day}T09:00:00.000Z`],
			{ landed: { sha: SHA, at: `${day}T10:00:00.000Z` } },
		);
	}
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	const lines = outputText(run).split("\n");
	assert.deepEqual(
		[
			run.status,
			lines.filter((line) => line.startsWith("  F")).map((line) => line.slice(2, 6)),
			lines.filter((line) => line.includes("earlier")),
		],
		[
			0,
			["F012", "F011", "F010", "F009", "F008", "F007", "F006", "F005", "F004", "F003"],
			["  2 earlier closed tickets with a work time"],
		],
		run.stderr,
	);
});

test("ticket new --estimate with no closed ticket that has a work time says so in one line and writes the ticket", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await closedTicket(p, "F002", "A ticket closed with no job has no land", "2h");
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	const path = "spec/features/planned/F003-imports-read-their-dates-in-utc/ticket.md";
	assert.deepEqual(
		[run.status, outputText(run).split("\n"), existsSync(join(p.root, path))],
		[
			0,
			[
				path,
				"Work time (job runs, reviews and checks): no closed ticket has one in the records",
				"1 closed ticket has no work time: no land, or a migrated job or another part unknown",
				"write the estimate's basis in its ## Estimate, then limen ticket commit F003",
				"",
			],
			true,
		],
		run.stderr,
	);
});

// z. 10, T-01: a record that does not parse can hide a land, so the list names it as limen forecast does. The record is
// in the job archive, which the list reads and the ticket's numbering does not: a record of .limen/jobs/ that does not
// parse stops the numbering, which reads each job's label, before this list (src/spec/series.ts).
test("ticket new --estimate names a record that does not parse on a Not read line and writes the ticket", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await closedTicket(p, "F002", "Exports write their dates in UTC", "2h");
	await ticketJobRecord(
		p,
		"2026-11-02-worker-0b000001",
		"F002",
		["2026-11-02T09:00:00.000Z", "2026-11-02T10:00:00.000Z"],
		{
			landed: { sha: SHA, at: "2026-11-02T12:00:00.000Z" },
		},
	);
	const broken = join(p.root, ".limen", "archive", "2026-11", "2026-11-06-worker-0b00000a");
	await mkdir(broken, { recursive: true });
	await writeFile(join(broken, "record.json"), '{"version":1,"id":"2026-11-06-worker');
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	const path = "spec/features/planned/F003-imports-read-their-dates-in-utc/ticket.md";
	assert.deepEqual(
		[run.status, outputText(run).split("\n").slice(-3), existsSync(join(p.root, path))],
		[
			0,
			[
				"Not read: 1 record that does not parse (limen status --all)",
				"write the estimate's basis in its ## Estimate, then limen ticket commit F003",
				"",
			],
			true,
		],
		run.stderr,
	);
});

// R-219 review round 1, note 2 (R-237): the numbering reads each job's label (src/spec/series.ts), so a live record
// that does not parse ends every ticket new; its BAD_DATA named the record's path and no step.
test("BAD_DATA: ticket new in a project whose live job record does not parse exits 4, names the job's worktree and branch and the repair from its log, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const damaged = await damagedLiveJob(p.root, "2026-12-16-damaged-0a1b2c3d");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC"]);
	const message = damageMessage(damaged.dir, workAt(damaged.worktree, damaged.branch));
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(message), existsSync(damaged.dir), snapshot(p.root)],
		[4, { class: "environment", code: "BAD_DATA", next: null }, true, true, before],
		`${run.stdout}${run.stderr}`,
	);
});

// D-057 (6): ticket new --estimate reads the job records, so a folder of an older Limen refuses it as every such read.
test("NOT_MIGRATED: ticket new --estimate in a project not yet migrated exits 4 with limen migrate --dry-run, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const old = jobDir(p, "2026-11-11-old-1a2b3c4d");
	await mkdir(old, { recursive: true });
	await writeFile(join(old, "state"), "done\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC", "--estimate", "3h"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[4, { class: "environment", code: "NOT_MIGRATED", next: "limen migrate --dry-run" }, before],
		run.stderr,
	);
});

// R-219 Decision 3: only the flag shows the closed tickets, so a ticket with no estimate costs no context.
test("ticket new without --estimate prints the path alone, with no next, and writes no ## Estimate section", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await closedHistory(p);
	const run = limen(p, ["ticket", "new", "Imports read their dates in UTC"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).next,
			outputText(run),
			(await readFile(join(p.root, ESTIMATED), "utf8")).includes("## Estimate"),
		],
		[0, null, `${ESTIMATED}\n`, false],
		run.stderr,
	);
});

// T-23's Check: "a test that the anchor of milestone: must exist".
test("TICKET_CHECK_FAILED: ticket new --milestone with an anchor that is no heading of its file of docs/ exits 1, names the anchor, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await committedPlan(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Deleted files are removed", "--milestone", "docs/plan.md#m3-conflicts"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(
				'ticket.milestone: "docs/plan.md#m3-conflicts"; #m3-conflicts is no heading of docs/plan.md; fix:',
			),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: null }, true, before],
		run.stderr,
	);
});

// R-066 Decision (7) (g): land and ticket check read the milestone's file at the branch's tip.
test("TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket whose milestone names a file docs/ does not hold at its tip exits 1, names the milestone's line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = "spec/features/planned/F002-deletions/ticket.md";
	const text =
		"---\nmilestone: docs/plan.md#m2-incremental-sync\nopened: 2026-12-04\n---\n\n# F002 · Deleted files are removed\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n";
	await ticketBranch(p, "milestone", { [path]: text });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "milestone"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("error "))
				.map((line) => line.split("; fix:")[0]),
			snapshot(p.root),
		],
		[
			1,
			"TICKET_CHECK_FAILED",
			[
				`error ${path}:2: ticket.milestone: "docs/plan.md#m2-incremental-sync"; docs/plan.md does not exist at the commit`,
			],
			before,
		],
		run.stderr,
	);
});

test("ticket check passes a branch that adds docs/plan.md and a ticket whose milestone names one of its headings", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = "spec/features/planned/F002-deletions/ticket.md";
	const text =
		"---\nmilestone: docs/plan.md#m2-incremental-sync\nopened: 2026-12-04\n---\n\n# F002 · Deleted files are removed\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n";
	await ticketBranch(p, "milestone", { "docs/plan.md": PLAN, [path]: text });
	const run = limen(p, ["ticket", "check", "milestone"]);
	assert.deepEqual(
		[run.status, outputText(run).trimEnd().split("\n").at(-1)],
		[0, "ticket check: 1 changed ticket on milestone pass against main"],
		run.stderr,
	);
});

/** An active ticket written before T-22's rules: its title, a status line, a box and a branch name break them. */
const OLD_ACTIVE = "spec/features/active/F004-old/ticket.md";
const OLD_TEXT =
	"---\nopened: 2026-10-01\nstarted: 2026-10-01\n---\n\n# F004: Old\n\nStatus: active\n\n- [x] Phase 1 landed on limen/old.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n";

/**
 * Commits `OLD_ACTIVE` on main in `p`, as a commit made before T-22's rules would hold it, with the board it generates,
 * so the board check of main passes (A-072).
 */
async function oldActiveTicket(p: TestProject): Promise<void> {
	await mkdir(join(p.root, dirname(OLD_ACTIVE)), { recursive: true });
	await writeFile(join(p.root, OLD_ACTIVE), OLD_TEXT);
	await commitWithBoard(p.root, "an active ticket that breaks T-22's rules");
}

// R-155 Decision 1: only the tickets a branch adds, changes or moves are checked, so an old ticket on main that breaks
// T-22's rules holds back no other ticket until a change of its own.
test("TICKET_CHECK_FAILED: ticket check names the rule breaks of the ticket a branch adds and none of an unchanged ticket on main that breaks the rules, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await oldActiveTicket(p);
	await ticketBranch(p, "rules", { [RULE_BREAKER_PATH]: RULE_BREAKER });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "rules"]);
	const errors = outputText(run)
		.split("\n")
		.filter((line) => line.startsWith("error "));
	assert.deepEqual(
		[
			run.status,
			errors.length,
			errors.every((line) => line.startsWith(`error ${RULE_BREAKER_PATH}:`)),
			outputText(run).includes("F004"),
			snapshot(p.root),
		],
		[1, 2, true, false, before],
		run.stderr,
	);
});

// R-155 Decision 5 (2): T-22's rules check only a planned or active ticket, so the close of a ticket written before them
// moves it to done/ and lands.
test("ticket check passes a branch that moves an active ticket that breaks T-22's rules to done/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await oldActiveTicket(p);
	const done = "spec/features/done/2026-12/F004-old/ticket.md";
	git(p.root, "checkout", "-qb", "close");
	await mkdir(join(p.root, dirname(done)), { recursive: true });
	git(p.root, "mv", OLD_ACTIVE, done);
	await writeFile(
		join(p.root, done),
		OLD_TEXT.replace("started: 2026-10-01\n", "started: 2026-10-01\nlanded: 2026-12-05\n"),
	);
	git(p.root, "commit", "-qam", "close F004");
	git(p.root, "checkout", "-q", "main");
	const run = limen(p, ["ticket", "check", "close"]);
	assert.deepEqual(
		[run.status, outputText(run).trimEnd().split("\n").at(-1)],
		[0, "ticket check: 1 changed ticket on close pass against main"],
		run.stderr,
	);
});

// T-38, T-02: with Picture on, the check of --touches against the map was a plain error (UNTYPED) before R-232, which
// the runner would have read as a failed read; it is the ticket check's refusal, as ticket check gives it.
test("TICKET_CHECK_FAILED: ticket new --touches with a place id the picture map lacks exits 1, names the id, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "A place outside the map", "--touches", "nope"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes('unknown map place id "nope"'), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: null }, true, before],
		run.stderr,
	);
});

test("PICTURE_INVALID: ticket new --touches while the picture map has an error exits 1, names the strict build of the map in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const node = (await readFile(join(p.root, ".limen/picture/nodes/demo.place.md"), "utf8")).replace(
		"id: demo.place",
		"id: demo.other",
	);
	await writeFile(join(p.root, ".limen/picture/nodes/misnamed.md"), node);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "A place in a broken map", "--touches", "demo.place"]);
	const map = join(p.root, ".limen/picture");
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "PICTURE_INVALID", next: `limen picture build --dir ${map} --strict` }, before],
		run.stderr,
	);
});

// A-048: `ticket new --touches` follows the same switch: with Picture off it checks only that each id is a place id.
test("A-048: ticket new --touches with the picture module off writes a ticket whose place id the map lacks", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", "A place outside the map", "--touches", "nope"]);
	assert.equal(run.status, 0, run.stderr);
	const text = await readFile(join(p.root, run.stdout.split("\n")[0] ?? ""), "utf8");
	assert.match(text, /^---\ntouches:\n {2}- nope\nopened: \d{4}-\d\d-\d\d\n---\n\n# F002 · A place outside the map\n/);
});

/**
 * The title of the survey tickets of these tests, and the ticket `ticket new --survey` writes with it in the project.
 */
const SURVEY_TITLE = "Which seams the importer has";
const SURVEY = "spec/features/planned/F002-which-seams-the-importer-has/ticket.md";
/** The two criteria a survey ticket of number F002 holds (T-34 (2), D-224 (6)). */
const SURVEY_CRITERIA = [
	"- AC-1 Check: `test -s spec/features/*/F002-*/notes.md`",
	"- AC-2 Judgment: The notes answer the ticket's questions.",
];

// T-34 (2), R-157 Change 2: Limen writes a survey ticket's criteria in R-063's grammar in place of the template's
// comment, and leaves every other section of the template as it is.
test("T-34: ticket new --survey writes the Check of the ticket's notes.md and the Judgment on its answers as its ## Acceptance", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]);
	assert.equal(run.status, 0, run.stderr);
	const text = await readFile(join(p.root, SURVEY), "utf8");
	assert.deepEqual(
		{
			acceptance: section(text, "Acceptance"),
			headings: text.split("\n").filter((line) => line.startsWith("#")),
			notes: section(text, "Notes"),
		},
		{
			acceptance: SURVEY_CRITERIA,
			headings: [`# F002 · ${SURVEY_TITLE}`, "## Outcome", "## Scope", "## Out of scope", "## Acceptance", "## Notes"],
			notes: ["<!-- Optional decisions or open questions; no progress log. -->"],
		},
	);
});

// R-063 Decision 9, R-155: the survey's criteria pass the check at once; the template's placeholder items of ## Scope
// and ## Out of scope, which T-22's count refuses in every new ticket, are the coordinator's to write or remove.
test("ticket commit passes a ticket from ticket new --survey whose Outcome holds the questions, its template's Scope and Out of scope removed, with the criteria as Limen wrote them", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]).status, 0);
	const text = await readFile(join(p.root, SURVEY), "utf8");
	const questions = "Which modules read the import file? Where does a bad row stop the import?";
	const outcome = text.indexOf("## Outcome\n");
	await writeFile(
		join(p.root, SURVEY),
		`${text.slice(0, outcome)}## Outcome\n\n${questions}\n\n${text.slice(text.indexOf("## Acceptance"))}`,
	);
	const run = limen(p, ["ticket", "commit", "F002"]);
	const committed = git(p.root, "show", `HEAD:${SURVEY}`);
	assert.deepEqual(
		[run.status, section(committed, "Outcome"), section(committed, "Acceptance")],
		[0, [questions], SURVEY_CRITERIA],
		run.stderr,
	);
});

// R-157 Change 2, D-224 (6): the flag combines with the places a ticket touches, which go to its front matter.
test("ticket new --survey --touches writes the places in the front matter and the survey's criteria as its ## Acceptance", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", SURVEY_TITLE, "--touches", "nope", "--survey"]);
	assert.equal(run.status, 0, run.stderr);
	const text = await readFile(join(p.root, SURVEY), "utf8");
	assert.match(
		text,
		/^---\ntouches:\n {2}- nope\nopened: \d{4}-\d\d-\d\d\n---\n\n# F002 · Which seams the importer has\n/,
	);
	assert.deepEqual(section(text, "Acceptance"), SURVEY_CRITERIA);
});

// R-157 Change 2: a project's own template serves a survey too; one with no ## Acceptance gets the section at its end,
// so the criteria are never left out.
test("ticket new --survey with a project's own template that has no ## Acceptance writes the survey's criteria in one at its end", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const template =
		"---\nopened: YYYY-MM-DD\n---\n\n# FNNN · What becomes true\n\n## Outcome\n\n## Context\n\nWhy now.\n";
	await mkdir(join(p.root, "spec/features/_template"), { recursive: true });
	await writeFile(join(p.root, "spec/features/_template/ticket.md"), template);
	const run = limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]);
	assert.equal(run.status, 0, run.stderr);
	const text = await readFile(join(p.root, SURVEY), "utf8");
	assert.equal(
		text.slice(text.indexOf("## Outcome")),
		`## Outcome\n\n${SURVEY_TITLE}.\n\n## Context\n\nWhy now.\n\n## Acceptance\n\n${SURVEY_CRITERIA.join("\n")}\n`,
	);
});

// z. 11: the success of a survey's ticket names its next step, the questions in its Outcome, then its commit.
test("ticket new --survey names limen ticket commit with the ticket's number in next, after its path and a line on the Outcome's questions", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run)],
		[
			0,
			{ class: "ok", code: null, next: "limen ticket commit F002", ids: { ticket: "F002" } },
			`${SURVEY}\nwrite the survey's questions in its Outcome, then limen ticket commit F002\n`,
		],
		run.stderr,
	);
});

/** The exit code of `command` run by `sh -c` in a worktree of its own at the project's HEAD, as Limen runs a Check. */
function checkAtHead(p: TestProject, command: string): number | null {
	const worktree = join(p.parent, "check-at-head");
	git(p.root, "worktree", "add", "-q", "--detach", worktree, "HEAD");
	try {
		return spawnSync("/bin/sh", ["-c", command], { cwd: worktree, stdio: "ignore" }).status;
	} finally {
		git(p.root, "worktree", "remove", "--force", worktree);
	}
}

// T-34 (2), R-157 Change 2: the Check names the folder by its number and any lane, since the folder moves from
// planned/ to active/ while a job runs and no variable names it; `test -s` fails on a missing or empty file.
test("the Check of ticket new --survey fails until a commit adds a non-empty notes.md to the ticket's folder, then passes in planned/ and after ticket start moved it to active/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]).status, 0);
	const check = /^- AC-1 Check: `(.+)`$/m.exec(await readFile(join(p.root, SURVEY), "utf8"))?.[1] ?? "";
	const notes = join(p.root, dirname(SURVEY), "notes.md");
	const commit = (message: string) => {
		git(p.root, "add", "-A", "spec");
		git(p.root, "commit", "-qm", message);
	};
	commit("F002: a survey ticket");
	const none = checkAtHead(p, check);
	await writeFile(notes, "");
	commit("F002: empty notes");
	const empty = checkAtHead(p, check);
	await writeFile(notes, "The importer reads the file in one module.\n");
	const uncommitted = checkAtHead(p, check);
	commit("F002: the notes");
	const planned = checkAtHead(p, check);
	const start = limen(p, ["ticket", "start", "F002"]);
	const active = checkAtHead(p, check);
	assert.deepEqual(
		{ none, empty, uncommitted, planned, start: start.status, active },
		{ none: 1, empty: 1, uncommitted: 1, planned: 0, start: 0, active: 0 },
		start.stderr,
	);
});

// A-055: two `ticket new` runs at once took one number, since the number was read with no lock.
test("LOCK_TIMEOUT: ticket new exits 3 and writes no ticket while the ticket-number lock is held, then takes the next number", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const numbers = { file: join(p.root, ".limen", "ticket-number") };
	const env = { LIMEN_LOCK_WAIT_MS: "100" };
	const title = "Two tickets never share a number";
	const folder = join(p.root, "spec/features/planned/F002-two-tickets-never-share-a-number");
	// Both snapshots are taken while the lock is held, so its holder file is in each (T-38 (4)).
	const { held, before, after } = await withLock(numbers, async () => {
		const clean = snapshot(p.root);
		const run = limen(p, ["ticket", "new", title], { env });
		return { held: run, before: clean, after: snapshot(p.root) };
	});
	assert.equal(held.status, 3, held.stderr);
	assert.deepEqual(readOutcome(held), { class: "transient", code: "LOCK_TIMEOUT", next: null });
	assert.ok(outputText(held).includes(lockPath(numbers)), held.stderr);
	assert.deepEqual([existsSync(folder), after], [false, before]);
	const free = limen(p, ["ticket", "new", title], { env });
	assert.equal(free.status, 0, free.stderr);
	assert.deepEqual([readOutcome(free).ids, existsSync(folder)], [{ ticket: "F002" }, true]);
});

/** The lines of the section `heading` of a board or a ticket, without the heading itself, up to the next section. */
function section(board: string, heading: string): string[] {
	const lines = board.split("\n");
	const start = lines.indexOf(`## ${heading}`);
	const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
	return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => line.trim() !== "");
}

// Gate 2 §6: a close leaves the board true. Now drops the ticket and Proven names it with its date.
test("limen ticket done: moves the ticket to its month with its landed date and commits it with a board whose Now and Proven follow", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const board = join(p.root, "spec/build.md");
	const run = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.equal(run.status, 0, run.stderr);
	const done = "spec/features/done/2026-11/F001-demo/ticket.md";
	const text = await readFile(board, "utf8");
	assert.deepEqual(
		[section(text, "Now"), section(text, "Proven").slice(1)],
		[["- none"], ["- The demo plant has one ticket (F001) · 2026-11-21"]],
	);
	assert.match(await readFile(join(p.root, done), "utf8"), /^---\n[\s\S]*\nlanded: 2026-11-21\n---\n/);
	assert.deepEqual(
		[git(p.root, "log", "-1", "--format=%s"), git(p.root, "status", "--porcelain"), existsSync(join(p.root, TICKET))],
		["Close F001: landed 2026-11-21", "", false],
	);
});

// R-055, D-182 (2): the owner channel covers a closing commit by the trailer of the command that made it.
test("ticket done's closing commit ends its message with the trailer Limen-Command: ticket done and its codes joined by commas", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const second = TICKET.replace("F001-demo", "F002-second");
	await mkdir(join(p.root, dirname(second)), { recursive: true });
	await writeFile(join(p.root, second), (await readFile(join(p.root, TICKET), "utf8")).replaceAll("F001", "F002"));
	git(p.root, "add", second);
	git(p.root, "commit", "-qm", "F002: a second active ticket");
	const run = limen(p, ["ticket", "done", "F001", "F002", "--on", "2026-11-21"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(
		git(p.root, "log", "-1", "--format=%B"),
		"Close F001, F002: landed 2026-11-21\n\nLimen-Command: ticket done F001,F002",
	);
});

/**
 * A done job of the project whose label names its ticket F001, with one commit on its branch: its task's first line,
 * which the fake engine skips, names the ticket, and Limen builds the label from it (R-067).
 */
function ticketJob(p: TestProject): string {
	const id = spawnJob(p, "F001 demo work\ncommit");
	assert.equal(waitJob(p, id), "done");
	return id;
}

// A-002: before R-031 ticket done touched no job record, so a job whose ticket it closed never got a `landed` marker.
test("ticket done writes landed with its closing commit and its date on a finished job of the ticket that holds no unlanded work", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = ticketJob(p);
	git(p.root, "merge", "-q", "--no-edit", jobRecord(p, id)?.branch ?? "");
	const run = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(jobRecord(p, id)?.landed, { sha: git(p.root, "rev-parse", "HEAD"), at: "2026-11-21T00:00:00.000Z" });
});

// A-001: a marker never hides work, so a job of the ticket whose commit is not on HEAD stays unmarked, and the close says so.
test("ticket done leaves a job of the ticket that holds unlanded work without a marker, and names it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = ticketJob(p);
	const run = limen(p, ["ticket", "done", "F001"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[jobRecord(p, id)?.landed, outputText(run).split("\n").slice(1, 2)],
		[undefined, [`job ${id} stays without a landed marker: it holds unlanded work (limen status)`]],
	);
});

// R-031, open point 2, R-103: ticket done wrote its markers after its commit, outside its operation, so a marker write
// that failed left the job unmarked, and a run again refused NO_ACTIVE_TICKET.
test("ticket done run again after its marker write failed marks the job with the earlier closing commit and exits 0", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = ticketJob(p);
	git(p.root, "merge", "-q", "--no-edit", jobRecord(p, id)?.branch ?? "");
	const failed = await withLock({ folder: jobDir(p, id) }, async () =>
		limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"], { env: { LIMEN_LOCK_WAIT_MS: "100" } }),
	);
	const close = git(p.root, "rev-parse", "HEAD");
	assert.deepEqual(
		[failed.status, readOutcome(failed), jobRecord(p, id)?.landed],
		[3, { class: "transient", code: "LOCK_TIMEOUT", next: "limen ticket done F001 --on 2026-11-21" }, undefined],
		failed.stderr,
	);
	const again = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.deepEqual(
		[again.status, jobRecord(p, id)?.landed, git(p.root, "rev-parse", "HEAD")],
		[0, { sha: close, at: dayOnlyTime("2026-11-21") }, close],
		again.stderr,
	);
});

// D-096 (3) (j), T-02: nothing is left to do, which is a success.
test("ticket done run again on a ticket its own close closed, with no job left to mark, says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "done", "F001"]);
	const short = git(p.root, "rev-parse", "--short", "HEAD");
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `F001 was closed in ${short} already; no job of it was left to mark\n`, before],
		again.stderr,
	);
});

// R-061 Decision 14: a run again read the closed ticket's `landed` date with no regard to its parse errors.
test("TICKET_CHECK_FAILED: ticket done run again on a closed ticket whose front matter does not parse exits 1, names the line, and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	const done = "spec/features/done/2026-11/F001-demo/ticket.md";
	await writeFile(join(p.root, done), `\u{FEFF}${await readFile(join(p.root, done), "utf8")}`);
	git(p.root, "commit", "-qam", "F001: the closed ticket with a byte-order mark");
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.deepEqual(
		[again.status, readOutcome(again), outputText(again).includes(`error ${done}:1: `), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket done F001 --on 2026-11-21" },
			true,
			before,
		],
		again.stderr,
	);
});

// D-096 (3) (i), T-18 (1): before R-103 ticket done closed no Herdr tab of the jobs of the ticket it closed.
test("ticket done closes the recorded tabs of the finished jobs of the ticket it closed and names each", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = ticketJob(p);
	// The tabs carry the label Limen built, `F001 demo work · worker`, and the tail Limen adds (R-067).
	const label = jobRecord(p, id)?.label ?? "";
	const herdr = await herdrFake(join(p.parent, "herdr"), {
		tabs: { "w1:t1": { label: `${label} · done` }, "w1:t2": { label: `${label} · diff` } },
	});
	await recordTab(jobDir(p, id), "log", "w1:t1");
	await recordTab(jobDir(p, id), "diff", "w1:t2");
	const run = limen(p, ["ticket", "done", "F001"], { env: { LIMEN_HERDR: herdr.binary } });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).includes(`closed the Herdr tab w1:t1 of job ${id}\nclosed the Herdr tab w1:t2 of job ${id}\n`),
			herdr.closes(),
		],
		[true, ["w1:t1", "w1:t2"]],
		run.stdout,
	);
});

// R-031, review round 2, G4: before the fix ticket done committed its close and then refused NOT_MIGRATED while it read
// the jobs to mark, so they stayed unmarked and a rerun refused NO_ACTIVE_TICKET.
test("NOT_MIGRATED: ticket done in a project with a job folder of an older Limen exits 4 and moves nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await mkdir(join(p.root, ".limen/jobs/2026-01-01-old-1a2b3c4d"), { recursive: true });
	await writeFile(join(p.root, ".limen/jobs/2026-01-01-old-1a2b3c4d/state"), "done\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "done", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[4, { class: "environment", code: "NOT_MIGRATED", next: "limen migrate --dry-run" }, before],
		run.stderr,
	);
});

// Before R-092 ticket done moved and committed the tickets it found before it refused the number with none (D-061).
test("NO_ACTIVE_TICKET: ticket done of an active ticket and a number with none exits 1 and moves nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "done", "F001", "F999"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "NO_ACTIVE_TICKET", next: null }, before],
		run.stderr,
	);
	assert.match(outputText(run), /no active ticket for F999/);
});

test("TICKETS_UNCOMMITTED: ticket done of a ticket whose folder has uncommitted changes exits 1 and moves nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeFile(join(p.root, dirname(TICKET), "notes.md"), "a note in progress\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "done", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen ticket done F001" }, before],
		run.stderr,
	);
});

// A-021, T-28 (3): before R-037 a rejected closing commit left the ticket's move and the board staged in the checkout,
// so the run again refused NO_ACTIVE_TICKET.
test("HOOK_REJECTED: ticket done whose pre-commit hook rejects exits 4 with the snapshot identical, and run again once the hook passes closes the ticket in one commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const head = git(p.root, "rev-parse", "HEAD");
	await installHook(p, "pre-commit", "echo 'lint: the board is not formatted'\nexit 1");
	const before = snapshot(p.root);
	const rejected = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.deepEqual(
		[rejected.status, readOutcome(rejected), snapshot(p.root)],
		[4, { class: "environment", code: "HOOK_REJECTED", next: "limen ticket done F001 --on 2026-11-21" }, before],
		rejected.stderr,
	);
	await installHook(p, "pre-commit", "exit 0");
	const again = limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]);
	assert.deepEqual(
		[
			again.status,
			git(p.root, "rev-parse", "HEAD~1"),
			git(p.root, "log", "-1", "--format=%s"),
			git(p.root, "status", "--porcelain"),
			git(p.root, "ls-files", "spec/features/done/2026-11"),
		],
		[
			0,
			head,
			"Close F001: landed 2026-11-21",
			"",
			"spec/features/done/2026-11/F001-demo/outcome.md\nspec/features/done/2026-11/F001-demo/ticket.md",
		],
		again.stderr,
	);
});

// R-037, Decision 19: the two-way read-tree moves only what git tracks, so a file git ignores stays where it was.
test("ticket done leaves a file git ignores in the ticket's old folder, which it names, and moves the ticket", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const swap = join(p.root, dirname(TICKET), ".ticket.md.swp");
	await appendFile(join(p.root, ".git/info/exclude"), "*.swp\n");
	await writeFile(swap, "an editor's state\n");
	const run = limen(p, ["ticket", "done", "F001"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).includes(`kept ${dirname(TICKET)}: it holds files git does not track, which stay there\n`),
			await readFile(swap, "utf8"),
			existsSync(join(p.root, TICKET)),
			git(p.root, "status", "--porcelain"),
		],
		[true, "an editor's state\n", false, ""],
		run.stdout,
	);
});

test("BAD_DATE: ticket done with --on not in the form YYYY-MM-DD exits 2 and moves nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "done", "F001", "--on", "21.11.2026"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[2, { class: "usage", code: "BAD_DATE", next: null }, before],
		run.stderr,
	);
});

// R-061 review note 4: a job's id and branch end in its token, whose hex digits can read as F and digits, so their last
// part is left out of the numbers in use.
test("ticket new takes the number after the highest ticket folder, though a job's token such as f1234567 reads as a ticket number", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeRecord(jobDir(p, "2026-12-04-demo-f1234567"), { state: "done", label: "demo" });
	const run = limen(p, ["ticket", "new", "A ticket after a token"]);
	assert.deepEqual([run.status, readOutcome(run).ids], [0, { ticket: "F002" }], run.stderr);
});

// R-065 Change 9, T-18: a ticket starts in planned/, and `ticket start` moves it, so the lane flag goes with a line.
test("REMOVED: ticket new --lane active exits 2, says the flag was removed, names ticket new with its title in next, and writes no ticket", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Spawn names every missing route flag", "--lane", "active"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			2,
			{ class: "usage", code: "REMOVED", next: "limen ticket new 'Spawn names every missing route flag'" },
			"limen ticket new --lane was removed with tickets written straight into active/ (R-065); limen ticket new writes a ticket in planned/, and limen ticket start with its number moves it to active/ in one commit\n",
			before,
		],
		run.stderr,
	);
});

/** The final line of a usage error of `ticket new`, whose next is its help, as BAD_ESTIMATE's is. */
const newUsage = (code: string) => ({ class: "usage", code, next: "limen ticket new --help" });

// T-38, T-02: a title or a --touches that ticket new cannot take was a plain error (UNTYPED, exit 1) before R-232.
test("BAD_TITLE: ticket new with a title of two lines exits 2, says a title is one line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "Exports run\nin UTC"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("a ticket's title is one line"), snapshot(p.root)],
		[2, newUsage("BAD_TITLE"), true, before],
		run.stderr,
	);
});

test("BAD_TITLE: ticket new with a title with no letter or digit exits 2, says its folder needs one, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "?!"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("needs a letter or a digit"), snapshot(p.root)],
		[2, newUsage("BAD_TITLE"), true, before],
		run.stderr,
	);
});

test("BAD_TOUCHES: ticket new --touches with a place id twice exits 2, names the form, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "A place twice", "--touches", "demo.place,demo.place"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("joined by commas, each once"), snapshot(p.root)],
		[2, newUsage("BAD_TOUCHES"), true, before],
		run.stderr,
	);
});

test("TEMPLATE_NO_OUTCOME: ticket new with a project template that has no ## Outcome exits 1, names the template, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await mkdir(join(p.root, "spec/features/_template"), { recursive: true });
	await writeFile(join(p.root, "spec/features/_template/ticket.md"), "# FNNN · What becomes true\n\n## Context\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "new", "A ticket from a template without an outcome"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("spec/features/_template/ticket.md"), snapshot(p.root)],
		[1, { class: "refused", code: "TEMPLATE_NO_OUTCOME", next: null }, true, before],
		run.stderr,
	);
});

const PLANNED = "spec/features/planned/F002-next/ticket.md";
const STARTED = "spec/features/active/F002-next/ticket.md";
/** A planned ticket of the project that passes the ticket check. */
const PLANNED_TEXT =
	"---\nopened: 2026-12-01\n---\n\n# F002 · The next ticket is planned\n\n## Outcome\n\nIt runs.\n\n## Acceptance\n\n- AC-1 Judgment: It holds.\n";

/** Writes the planned ticket F002 as `text` and a notes file beside it, and commits both on main as a hand commit. */
async function plannedTicket(p: TestProject, text = PLANNED_TEXT): Promise<void> {
	await mkdir(join(p.root, dirname(PLANNED)), { recursive: true });
	await writeFile(join(p.root, PLANNED), text);
	await writeFile(join(p.root, dirname(PLANNED), "notes.md"), "a seam worth a look\n");
	git(p.root, "add", "-A", "spec");
	git(p.root, "commit", "-qm", "F002: a planned ticket");
}

/** The paths the commit at HEAD changes against its parent, each with git's letter of the change. */
const headChange = (p: TestProject): string =>
	git(p.root, "diff-tree", "-r", "--no-commit-id", "--no-renames", "--name-status", "HEAD");

// A-070: before R-065 the coordinator moved the folder to active/ by hand, with no board line and no commit of its own.
test("limen ticket start: moves a planned ticket to active/ with its started date and the board in one commit, its subject Start FNNN: <title> and its trailer", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.equal(run.status, 0, run.stderr);
	const board = await readFile(join(p.root, "spec/build.md"), "utf8");
	assert.deepEqual(
		[
			readOutcome(run),
			git(p.root, "log", "-1", "--format=%B"),
			headChange(p),
			(await readFile(join(p.root, STARTED), "utf8")).startsWith(
				`---\nopened: 2026-12-01\nstarted: ${localDay()}\n---\n`,
			),
			section(board, "Now").includes("- The next ticket is planned (F002)"),
			git(p.root, "status", "--porcelain"),
		],
		[
			{ class: "ok", code: null, next: null, ids: { ticket: "F002" } },
			"Start F002: The next ticket is planned\n\nLimen-Command: ticket start F002",
			[
				"M\tspec/build.md",
				`A\t${dirname(STARTED)}/notes.md`,
				`A\t${STARTED}`,
				`D\t${dirname(PLANNED)}/notes.md`,
				`D\t${PLANNED}`,
			].join("\n"),
			true,
			true,
			"",
		],
		run.stderr,
	);
});

test("a second ticket start of a started ticket says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	assert.equal(limen(p, ["ticket", "start", "F002"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `F002 is started already: ${dirname(STARTED)}\n`, before],
		again.stderr,
	);
});

test("ticket start keeps every committed file of the ticket's folder byte for byte in active/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const blob = git(p.root, "rev-parse", `HEAD:${dirname(PLANNED)}/notes.md`);
	assert.equal(limen(p, ["ticket", "start", "F002"]).status, 0);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", `HEAD:${dirname(STARTED)}/notes.md`),
			await readFile(join(p.root, dirname(STARTED), "notes.md"), "utf8"),
			(await readFile(join(p.root, STARTED), "utf8")).endsWith(PLANNED_TEXT.slice(PLANNED_TEXT.indexOf("\n# "))),
			existsSync(join(p.root, dirname(PLANNED))),
		],
		[blob, "a seam worth a look\n", true, false],
	);
});

test("NO_TICKET: ticket start of a number with no ticket folder exits 1, names the number, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F009"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("no ticket F009 in"), snapshot(p.root)],
		[1, { class: "refused", code: "NO_TICKET", next: null }, true, before],
		run.stderr,
	);
});

test("TICKET_CLOSED: ticket start of a ticket in done/ exits 1, names its folder, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("spec/features/done/2026-11/F001-demo"), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CLOSED", next: null }, true, before],
		run.stderr,
	);
});

// T-22: a hand commit of a ticket folder is no longer published, so the refusal names the command that commits it.
test("TICKETS_UNCOMMITTED: ticket start of a ticket whose folder has uncommitted changes exits 1, names ticket commit in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	await appendFile(join(p.root, PLANNED), "\n## Notes\n\nA decision in progress.\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen ticket commit F002" }, before],
		run.stderr,
	);
});

/** The folder a drop on the local day moves the project's ticket F001 to. */
const droppedFolder = () => `spec/features/dropped/${localDay().slice(0, 7)}/F001-demo`;

// A-070, D-214 65.1 (a): before R-065 the coordinator wrote the outcome and moved the folder to dropped/ by hand.
test("limen ticket drop: moves the ticket to its month in dropped/ with its dropped date and a generated outcome.md in one commit, its subject Drop FNNN: <why>", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const run = limen(p, ["ticket", "drop", "F001", "the owner chose another way"]);
	assert.equal(run.status, 0, run.stderr);
	const folder = droppedFolder();
	const board = await readFile(join(p.root, "spec/build.md"), "utf8");
	assert.deepEqual(
		[
			readOutcome(run),
			git(p.root, "log", "-1", "--format=%B"),
			headChange(p),
			(await readFile(join(p.root, folder, "ticket.md"), "utf8")).includes(`\ndropped: ${localDay()}\n---\n`),
			await readFile(join(p.root, folder, "outcome.md"), "utf8"),
			section(board, "Now"),
			section(board, "Dropped"),
			git(p.root, "status", "--porcelain"),
		],
		[
			{ class: "ok", code: null, next: null, ids: { ticket: "F001" } },
			"Drop F001: the owner chose another way\n\nLimen-Command: ticket drop F001",
			["M\tspec/build.md", `D\t${TICKET}`, `A\t${folder}/outcome.md`, `A\t${folder}/ticket.md`].join("\n"),
			true,
			`# F001 · The demo plant has one ticket\n\nDropped: ${localDay()}\nWhy: the owner chose another way\n`,
			["- none"],
			[`- The demo plant has one ticket (F001) · ${localDay()}`],
			"",
		],
		run.stderr,
	);
});

test("a second ticket drop of a dropped ticket says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "drop", "F001", "the owner chose another way"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "drop", "F001", "the owner chose another way"]);
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `F001 is dropped already: ${droppedFolder()}\n`, before],
		again.stderr,
	);
});

test("ticket drop keeps every committed file of the ticket's folder byte for byte in dropped/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const blob = git(p.root, "rev-parse", `HEAD:${dirname(PLANNED)}/notes.md`);
	assert.equal(limen(p, ["ticket", "drop", "F002", "no longer needed"]).status, 0);
	const folder = `spec/features/dropped/${localDay().slice(0, 7)}/F002-next`;
	assert.deepEqual(
		[
			git(p.root, "rev-parse", `HEAD:${folder}/notes.md`),
			(await readFile(join(p.root, folder, "ticket.md"), "utf8")).endsWith(
				PLANNED_TEXT.slice(PLANNED_TEXT.indexOf("\n# ")),
			),
			existsSync(join(p.root, dirname(PLANNED))),
		],
		[blob, true, false],
	);
});

// Change 6, T-01: a generated outcome never overwrites a hand-written one, so the drop refuses and names the file.
test("OUTCOME_EXISTS: ticket drop of a ticket whose folder holds an outcome.md exits 1, names the file, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const outcome = join(dirname(TICKET), "outcome.md");
	await writeFile(join(p.root, outcome), "# Outcome\n\nWritten by hand.\n");
	git(p.root, "add", outcome);
	git(p.root, "commit", "-qm", "F001: an outcome by hand");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "drop", "F001", "no longer needed"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(outcome), snapshot(p.root)],
		[1, { class: "refused", code: "OUTCOME_EXISTS", next: "limen ticket commit F001" }, true, before],
		run.stderr,
	);
});

test("TICKET_CLOSED: ticket drop of a ticket in done/ exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "drop", "F001", "no longer needed"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CLOSED", next: null }, before],
		run.stderr,
	);
});

/**
 * Writes a new ticket with `ticket new`, drops the template's `## Scope` and `## Out of scope`, whose one placeholder
 * item each T-22's count refuses (R-155), and types its `## Acceptance`; the ticket's path, which is not committed.
 */
async function newTypedTicket(p: TestProject): Promise<string> {
	const made = limen(p, ["ticket", "new", "A ticket the coordinator wrote"]);
	assert.equal(made.status, 0, made.stderr);
	const path = outputText(made).split("\n")[0] ?? "";
	const text = await readFile(join(p.root, path), "utf8");
	await writeFile(
		join(p.root, path),
		`${text.slice(0, text.indexOf("## Scope"))}## Acceptance\n\n- AC-1 Judgment: It holds.\n`,
	);
	await writeFile(join(p.root, dirname(path), "notes.md"), "where to start\n");
	return path;
}

// T-22 (1): before R-065 the coordinator committed a ticket by hand, which the owner channel then did not publish. R-066
// Change 2: before it, the commit left the board's Next without the new planned ticket.
test("limen ticket commit: commits a new ticket's folder, its untracked files included, with a board whose Next names it, in one commit, its subject Ticket FNNN: <title> and its trailer", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			git(p.root, "log", "-1", "--format=%B"),
			headChange(p),
			section(await readFile(join(p.root, "spec/build.md"), "utf8"), "Next"),
			git(p.root, "status", "--porcelain"),
		],
		[
			0,
			{ class: "ok", code: null, next: null, ids: { ticket: "F002" } },
			"Ticket F002: A ticket the coordinator wrote\n\nLimen-Command: ticket commit F002",
			["M\tspec/build.md", `A\t${dirname(path)}/notes.md`, `A\t${path}`].join("\n"),
			["- A ticket the coordinator wrote (F002)"],
			"",
		],
		run.stderr,
	);
});

// T-22 (1), T-29 (2): the commit holds the ticket's folder and the board alone, and every other change of the checkout
// stays as it was.
test("T-22: ticket commit commits the ticket folder and the board alone, and every other change of the checkout stays uncommitted and untouched", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	await writeFile(join(p.root, "README.md"), "another session's edit\n");
	await writeFile(join(p.root, "staged.txt"), "staged by hand\n");
	git(p.root, "add", "staged.txt");
	await appendFile(join(p.root, TICKET), "\n## Notes\n\nAnother ticket's edit.\n");
	assert.equal(limen(p, ["ticket", "commit", "F002"]).status, 0);
	assert.deepEqual(
		[
			git(p.root, "diff-tree", "-r", "--no-commit-id", "--name-only", "HEAD"),
			git(p.root, "status", "--porcelain")
				.split("\n")
				.map((line) => line.trim())
				.sort(),
			await readFile(join(p.root, "README.md"), "utf8"),
		],
		[
			["spec/build.md", `${dirname(path)}/notes.md`, path].join("\n"),
			["A  staged.txt", "M README.md", `M ${TICKET}`],
			"another session's edit\n",
		],
	);
});

test("a second ticket commit with nothing changed in the ticket's folder says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	assert.equal(limen(p, ["ticket", "commit", "F002"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `nothing to commit: ${dirname(path)} is as HEAD holds it\n`, before],
		again.stderr,
	);
});

// T-22, T-38: the check runs on the text the command would commit, so a refused ticket leaves no commit and no trace.
test("TICKET_CHECK_FAILED: ticket commit of a ticket whose front matter does not parse exits 1, names the line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	const text = await readFile(join(p.root, path), "utf8");
	await writeFile(join(p.root, path), text.replace("---\n", "---\nowner: someone\n"));
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`error ${path}:2: unknown ticket field "owner"`),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket commit F002" }, true, before],
		run.stderr,
	);
});

/** Commits the planned ticket F002 as `text` on main, then moves its folder to active/ by hand, with no commit. */
async function movedByHand(p: TestProject, text = PLANNED_TEXT): Promise<void> {
	await plannedTicket(p, text);
	await mkdir(join(p.root, "spec/features/active"), { recursive: true });
	await rename(join(p.root, dirname(PLANNED)), join(p.root, dirname(STARTED)));
}

// R-065 Decisions (9) 4: ticket start is the one path to active/, which writes started:, so a hand move is no commit.
test("TICKET_MOVED: ticket commit of a planned ticket moved to active/ by hand exits 1, names both folders and ticket start in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await movedByHand(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			[dirname(PLANNED), dirname(STARTED)].every((folder) => outputText(run).includes(folder)),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_MOVED", next: "limen ticket start F002" }, true, before],
		run.stderr,
	);
});

// R-065 Decisions (10) 1: the start that TICKET_MOVED's next names takes the folder where the hand move put it, so
// nobody moves it back first, and the ticket ends in active/ with its started date, as a start from planned/ leaves it.
test("ticket start, the next of ticket commit's refusal of a planned ticket moved to active/ by hand, starts it from that folder in one commit with its started date, the board and its trailer", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await movedByHand(p);
	const refusal = limen(p, ["ticket", "commit", "F002"]);
	const { next } = readOutcome(refusal);
	const run = limen(p, shellWords(next ?? "limen").slice(1));
	const board = await readFile(join(p.root, "spec/build.md"), "utf8");
	assert.deepEqual(
		[
			next,
			outputText(refusal).includes("move it back"),
			run.status,
			readOutcome(run),
			git(p.root, "log", "-1", "--format=%B"),
			headChange(p),
			(await readFile(join(p.root, STARTED), "utf8")).startsWith(
				`---\nopened: 2026-12-01\nstarted: ${localDay()}\n---\n`,
			),
			section(board, "Now").includes("- The next ticket is planned (F002)"),
			git(p.root, "status", "--porcelain"),
		],
		[
			"limen ticket start F002",
			false,
			0,
			{ class: "ok", code: null, next: null, ids: { ticket: "F002" } },
			"Start F002: The next ticket is planned\n\nLimen-Command: ticket start F002",
			[
				"M\tspec/build.md",
				`A\t${dirname(STARTED)}/notes.md`,
				`A\t${STARTED}`,
				`D\t${dirname(PLANNED)}/notes.md`,
				`D\t${PLANNED}`,
			].join("\n"),
			true,
			true,
			"",
		],
		run.stderr,
	);
});

// T-22: a start from a folder moved by hand commits the folder as the checkout holds it, so it checks that text first.
test("TICKET_CHECK_FAILED: ticket start of a planned ticket moved to active/ by hand, its ## Acceptance edited to an untyped line, exits 1, names the line, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await movedByHand(p);
	await writeFile(join(p.root, STARTED), PLANNED_TEXT.replace("- AC-1 Judgment: It holds.", "- It holds."));
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`error ${STARTED}:13: ticket.acceptance-untyped`),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket start F002" }, true, before],
		run.stderr,
	);
});

/** The planned ticket F002's text with `estimate: <estimate>` after its opened date, at line 3; with none for none. */
function plannedText(estimate: string | undefined): string {
	return estimate === undefined
		? PLANNED_TEXT
		: PLANNED_TEXT.replace("opened: 2026-12-01\n", `opened: 2026-12-01\nestimate: ${estimate}\n`);
}

/**
 * Each change of the estimate of a ticket that a commit holds (D-204 (1), R-145 Decision (3)): what it does, the
 * estimate held and the one written, none for none, the line its error names, and how that error names the held one.
 */
const ESTIMATE_CHANGES = [
	{
		what: "adds an estimate to a ticket held with none",
		held: undefined,
		written: "6h",
		line: 3,
		holds: "no estimate",
	},
	{ what: "changes the estimate held", held: "6h", written: "7h", line: 3, holds: '"estimate: 6h"' },
	{ what: "removes the estimate held", held: "6h", written: undefined, line: 1, holds: '"estimate: 6h"' },
] as const;

/** The line of `output`'s text that refuses the estimate of `path` at `line`, if it holds one. */
function estimateError(output: Output, path: string, line: number): string | undefined {
	const start = `error ${path}:${line}: ticket.estimate-fixed: `;
	return outputText(output)
		.split("\n")
		.find((each) => each.startsWith(start));
}

/** A basis of an estimate, as the coordinator writes it in a ticket's `## Estimate`. */
const BASIS = "The exporter's date code changes, as in the closed demo ticket (F001), 2 h 10 of work.";

// D-204 (1), R-145 Decision (3): the estimate is fixed once a commit holds the ticket, so the first commit takes any.
test("ticket commit of a planned ticket HEAD does not hold yet commits the estimate written in it by hand with its basis", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	const text = await readFile(join(p.root, path), "utf8");
	await writeFile(join(p.root, path), `${text.replace("\n---\n", "\nestimate: 2d\n---\n")}\n## Estimate\n\n${BASIS}\n`);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[run.status, git(p.root, "show", `HEAD:${path}`).split("\n").slice(0, 4)],
		[0, ["---", `opened: ${localDay()}`, "estimate: 2d", "---"]],
		run.stderr,
	);
});

/**
 * Writes the ticket F002 with `limen ticket new --estimate 3h`, its template's sections from `## Scope` on replaced by
 * a typed `## Acceptance` and its `## Estimate`: none for `basis` undefined, else the placeholder ticket new wrote with
 * `basis` after it; returns its path.
 */
async function newEstimatedTicket(p: TestProject, basis: string | undefined): Promise<string> {
	const made = limen(p, ["ticket", "new", "A ticket the coordinator wrote", "--estimate", "3h"]);
	assert.equal(made.status, 0, made.stderr);
	const path = outputText(made).split("\n")[0] ?? "";
	const text = await readFile(join(p.root, path), "utf8");
	const estimate = basis === undefined ? "" : `\n${text.slice(text.indexOf("## Estimate")).trimEnd()}${basis}\n`;
	const typed = `${text.slice(0, text.indexOf("## Scope"))}## Acceptance\n\n- AC-1 Judgment: It holds.\n${estimate}`;
	await writeFile(join(p.root, path), typed);
	return path;
}

/** The refusal of `ticket.estimate-basis` after its file and line, for the estimate 3h, with `problem`. */
const basisRefusal = (problem: string) =>
	`ticket.estimate-basis: "estimate: 3h"; ${problem}; fix: write the estimate's basis in its ## Estimate: the parts that change, and the closed tickets it compares with (FNNN) and their work time`;

/** Each new ticket with an estimate and no basis: its `## Estimate`, as `newEstimatedTicket` takes it, its problem. */
const NO_BASIS = [
	{
		what: "its ## Estimate holding only its placeholder",
		basis: "",
		problem: "the estimate has no basis: ## Estimate holds no line outside an HTML comment",
	},
	{ what: "no ## Estimate", basis: undefined, problem: "the estimate has no basis: the ticket has no ## Estimate" },
] as const;

// D-263 (4), R-219 Decision 3: the basis lives in the ticket, and code requires it where the estimate is first
// committed.
for (const ticket of NO_BASIS) {
	test(`TICKET_CHECK_FAILED: ticket commit of a new ticket with an estimate and ${ticket.what} exits 1, names ticket.estimate-basis at the estimate's line with its fix, and leaves the snapshot identical`, async (t) => {
		const p = await testProject();
		t.after(() => p.cleanup());
		const path = await newEstimatedTicket(p, ticket.basis);
		const before = snapshot(p.root);
		const run = limen(p, ["ticket", "commit", "F002"]);
		assert.deepEqual(
			[
				run.status,
				readOutcome(run),
				outputText(run)
					.split("\n")
					.filter((line) => line.startsWith("error ")),
				snapshot(p.root),
			],
			[
				1,
				{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket commit F002" },
				[`error ${path}:3: ${basisRefusal(ticket.problem)}`],
				before,
			],
			run.stderr,
		);
	});
}

test("ticket commit of a new ticket with an estimate commits it once its ## Estimate holds a basis beside the placeholder", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newEstimatedTicket(p, `\n${BASIS}`);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[run.status, git(p.root, "show", `HEAD:${path}`).trimEnd().split("\n").slice(-3)],
		[0, ["", ESTIMATE_PLACEHOLDER, BASIS]],
		run.stderr,
	);
});

// R-219 Decision 3: the estimate is fixed after its first commit, so a ticket that a commit holds needs no basis.
test("ticket commit of a ticket HEAD holds with an estimate and no ## Estimate commits an edit of its Outcome", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedOnMain(p, plannedText("6h"));
	await writeFile(join(p.root, PLANNED), plannedText("6h").replace("It runs.", "It runs, and it logs."));
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[run.status, git(p.root, "show", `HEAD:${PLANNED}`).includes("It runs, and it logs.")],
		[0, true],
		run.stderr,
	);
});

for (const change of ESTIMATE_CHANGES) {
	test(`TICKET_CHECK_FAILED: ticket commit whose text ${change.what} at HEAD exits 1, names the estimate HEAD holds at line ${change.line}, and leaves the snapshot identical`, async (t) => {
		const p = await testProject();
		t.after(() => p.cleanup());
		await plannedTicket(p, plannedText(change.held));
		await writeFile(join(p.root, PLANNED), plannedText(change.written));
		const before = snapshot(p.root);
		const run = limen(p, ["ticket", "commit", "F002"]);
		assert.deepEqual(
			[
				run.status,
				readOutcome(run),
				estimateError(run, PLANNED, change.line)?.includes(`HEAD holds ${change.holds}`),
				snapshot(p.root),
			],
			[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket commit F002" }, true, before],
			run.stderr,
		);
	});
}

// R-065 Decisions (10) 1: a start from a folder moved by hand commits its text as a ticket commit would, so the
// estimate HEAD holds stays there too.
test("TICKET_CHECK_FAILED: ticket start of a planned ticket moved to active/ by hand, its estimate changed, exits 1, names the estimate HEAD holds, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await movedByHand(p, plannedText("6h"));
	await writeFile(join(p.root, STARTED), plannedText("7h"));
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			estimateError(run, STARTED, 3)?.includes('HEAD holds "estimate: 6h"'),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket start F002" }, true, before],
		run.stderr,
	);
});

// R-145 Change 4: a start writes its started date alone, so the estimate stays as the ticket was made.
test("ticket start keeps a planned ticket's estimate in its front matter, with its started date after it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p, plannedText("6h"));
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[run.status, (await readFile(join(p.root, STARTED), "utf8")).split("\n").slice(0, 5)],
		[0, ["---", "opened: 2026-12-01", "estimate: 6h", `started: ${localDay()}`, "---"]],
		run.stderr,
	);
});

/** Writes the planned ticket F002 as `text` in a hand-made folder of active/, which no commit holds. */
async function activeByHand(p: TestProject, text: string): Promise<void> {
	await mkdir(join(p.root, dirname(STARTED)), { recursive: true });
	await writeFile(join(p.root, STARTED), text);
}

// R-065 OP 6, R-145 Decision (5): ticket start is the one way to active/, and it writes started:, so a ticket commit
// of a folder made there by hand would leave an active ticket with no started date.
test("TICKET_MOVED: ticket commit of a folder made by hand in active/ that HEAD holds in no lane exits 1, names the way through planned/ and ticket start, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await activeByHand(p, PLANNED_TEXT);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			[dirname(PLANNED), "limen ticket start F002"].every((words) => outputText(run).includes(words)),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKET_MOVED", next: "limen ticket commit F002" }, true, before],
		run.stderr,
	);
});

// z. 11: the way the refusal names ends with the ticket in active/ and its started date, as a start from planned/ does.
test("a folder made by hand in active/, moved to planned/ as the refusal says, takes the commit its next names, then ticket start", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await activeByHand(p, PLANNED_TEXT);
	const { next } = readOutcome(limen(p, ["ticket", "commit", "F002"]));
	await mkdir(join(p.root, "spec/features/planned"), { recursive: true });
	await rename(join(p.root, dirname(STARTED)), join(p.root, dirname(PLANNED)));
	const committed = limen(p, shellWords(next ?? "limen").slice(1));
	const started = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[
			committed.status,
			started.status,
			(await readFile(join(p.root, STARTED), "utf8")).startsWith(
				`---\nopened: 2026-12-01\nstarted: ${localDay()}\n---\n`,
			),
			git(p.root, "status", "--porcelain"),
		],
		[0, 0, true, ""],
		started.stderr,
	);
});

/** Commits the planned ticket F002 as `text` on main with the board it generates, so main's board check passes. */
async function plannedOnMain(p: TestProject, text: string): Promise<void> {
	await mkdir(join(p.root, dirname(PLANNED)), { recursive: true });
	await writeFile(join(p.root, PLANNED), text);
	await commitWithBoard(p.root, "F002: a planned ticket");
}

for (const change of ESTIMATE_CHANGES) {
	test(`TICKET_CHECK_FAILED: ticket check of a branch that ${change.what} on main exits 1, lists ticket.estimate-fixed at line ${change.line} with the estimate main holds, and leaves the snapshot identical`, async (t) => {
		const p = await testProject();
		t.after(() => p.cleanup());
		await plannedOnMain(p, plannedText(change.held));
		await ticketBranch(p, "estimate", { [PLANNED]: plannedText(change.written) });
		const before = snapshot(p.root);
		const run = limen(p, ["ticket", "check", "estimate"]);
		assert.deepEqual(
			[
				run.status,
				readOutcome(run),
				estimateError(run, PLANNED, change.line)?.includes(`main holds ${change.holds}`),
				snapshot(p.root),
			],
			[1, { class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check estimate" }, true, before],
			run.stderr,
		);
	});
}

// R-145 Decision (3): main holds no ticket of the number, so the estimate of a ticket the branch adds is the first one.
test("ticket check passes a branch that adds a ticket with an estimate and its basis", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await ticketBranch(p, "estimate", { [PLANNED]: `${plannedText("3d")}\n## Estimate\n\n${BASIS}\n` });
	const run = limen(p, ["ticket", "check", "estimate"]);
	assert.deepEqual(
		[run.status, outputText(run).trimEnd().split("\n").at(-1)],
		[0, "ticket check: 1 changed ticket on estimate pass against main"],
		run.stderr,
	);
});

// R-219 Decision 3: a branch that adds a ticket commits its estimate first, so land and ticket check require its basis.
test("TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket with an estimate and no ## Estimate exits 1, lists ticket.estimate-basis, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await ticketBranch(p, "estimate", { [PLANNED]: plannedText("3h") });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "estimate"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("error ")),
			snapshot(p.root),
		],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: "limen ticket check estimate" },
			[`error ${PLANNED}:3: ${basisRefusal("the estimate has no basis: the ticket has no ## Estimate")}`],
			before,
		],
		run.stderr,
	);
});

test("TICKET_CLOSED: ticket commit of a ticket in done/ exits 1, says only Limen's commits change it, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	await writeFile(join(p.root, "spec/features/done/2026-11/F001-demo/notes.md"), "a late note\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CLOSED", next: null }, before],
		run.stderr,
	);
});

/** A workspace with no Git in the project's parent folder that holds the planned ticket F002; its root. */
async function workspaceWithTicket(p: TestProject): Promise<string> {
	const root = join(p.parent, "workspace");
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	await mkdir(join(root, dirname(PLANNED)), { recursive: true });
	await writeFile(join(root, PLANNED), PLANNED_TEXT);
	return root;
}

// Change 4: a root that is no Git repository has no commit to make, so the folder moves in place, as the close does.
test("ticket start in a workspace with no Git moves the ticket's folder to active/ with its started date and makes no commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const root = await workspaceWithTicket(p);
	const run = limen(p, ["ticket", "start", "F002"], { cwd: root });
	assert.deepEqual(
		[
			run.status,
			existsSync(join(root, PLANNED)),
			(await readFile(join(root, STARTED), "utf8")).includes(`\nstarted: ${localDay()}\n---\n`),
			existsSync(join(root, ".git")),
		],
		[0, false, true, false],
		run.stderr,
	);
});

test("NOT_A_REPOSITORY: ticket commit in a workspace with no Git exits 1 and leaves the ticket's folder as it was", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const root = await workspaceWithTicket(p);
	// The project's snapshot digests the workspace beside it, which git cannot read as a repository of its own.
	const before = snapshot(p.root, ["../workspace"]);
	const run = limen(p, ["ticket", "commit", "F002"], { cwd: root });
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root, ["../workspace"]), existsSync(join(root, ".git"))],
		[1, { class: "refused", code: "NOT_A_REPOSITORY", next: null }, before, false],
		run.stderr,
	);
});

// D-214 65.1 (a): a close with no job writes the fact lines it has, the title and the landed day.
test("ticket done writes the closed ticket's outcome.md, its title and its Landed date, in the closing commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	assert.equal(
		git(p.root, "show", "HEAD:spec/features/done/2026-11/F001-demo/outcome.md"),
		"# F001 · The demo plant has one ticket\n\nLanded: 2026-11-21",
	);
});

test("ticket done keeps every committed file of the ticket's folder byte for byte in done/", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await writeFile(join(p.root, dirname(TICKET), "notes.md"), "what the next reader must know\n");
	git(p.root, "add", "-A", "spec");
	git(p.root, "commit", "-qm", "F001: notes");
	const blob = git(p.root, "rev-parse", `HEAD:${dirname(TICKET)}/notes.md`);
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", "HEAD:spec/features/done/2026-11/F001-demo/notes.md"),
			existsSync(join(p.root, dirname(TICKET))),
		],
		[blob, false],
	);
});

test("OUTCOME_EXISTS: ticket done of a ticket whose folder holds an outcome.md exits 1, names the file, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const outcome = join(dirname(TICKET), "outcome.md");
	await writeFile(join(p.root, outcome), "# Outcome\n\nWritten by hand.\n");
	git(p.root, "add", outcome);
	git(p.root, "commit", "-qm", "F001: an outcome by hand");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "done", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(outcome), snapshot(p.root)],
		[1, { class: "refused", code: "OUTCOME_EXISTS", next: "limen ticket commit F001" }, true, before],
		run.stderr,
	);
});

// T-01, T-38, R-066 Change 2: no command writes the generated board over prose a person wrote; `limen migrate` takes
// it (R-164).
test("BOARD_NOT_GENERATED: ticket start with an older board written by hand exits 1, names limen migrate in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	await writeFile(join(p.root, "spec/build.md"), "# Build\n\n## TRACK\n\n- the owner's direction\n\n## NOW\n\n");
	git(p.root, "commit", "-qam", "an older board");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("no command writes over its prose"), snapshot(p.root)],
		[1, { class: "refused", code: "BOARD_NOT_GENERATED", next: "limen migrate" }, true, before],
		run.stderr,
	);
});

// T-23, R-165 open point 4, D-243 (13): a job that ran a command that writes the board committed the board on its own
// branch, which land refuses (BRANCH_CHANGES_BOARD); only Limen's commands on main write it.
test("BOARD_IN_JOB: ticket start, drop, renumber, commit and done and spec fix in a job's scope each exit 1 naming the scope before any write, and leave the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const scope = jobScope("2026-12-08-worker-1a2b3c4d");
	const commands = [
		["ticket", "start", "F002"],
		["ticket", "drop", "F001", "the owner chose another way"],
		["ticket", "renumber", "F002", "F003"],
		["ticket", "commit", "F002"],
		["ticket", "done", "F001"],
		["spec", "fix"],
	];
	const runs = commands.map((words) => {
		const before = snapshot(p.root);
		const run = limen(p, words, { env: { LIMEN_CGROUP: fakeCgroup(scope) } });
		const same = isDeepStrictEqual(snapshot(p.root), before);
		return [words.join(" "), run.status, readOutcome(run), outputText(run).includes(scope), same];
	});
	const refused = { class: "refused", code: "BOARD_IN_JOB", next: null };
	assert.deepEqual(
		runs,
		commands.map((words) => [words.join(" "), 1, refused, true, true]),
	);
});

// The ticket's Decision (6): the next of a refusal is a Limen command, so the restore goes in its words (T-37).
test("TICKETS_UNCOMMITTED: ticket commit with an uncommitted edit of the board exits 1, says to restore it, names the same ticket commit in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await newTypedTicket(p);
	await appendFile(join(p.root, "spec/build.md"), "a line by hand\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(
				"spec/build.md has an uncommitted edit; restore it, since the board is generated: git restore --source=HEAD --staged --worktree spec/build.md, then run limen ticket commit F002",
			),
			snapshot(p.root),
		],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen ticket commit F002" }, true, before],
		run.stderr,
	);
});

// R-066 review round 1, finding 3 (Decision (8) (3)): the message named the ticket's paths alone and `git
// update-index -q --refresh`, which does not bring the board the commit changed.
test("CHECKOUT_BEHIND: a ticket commit whose board another session edits during the hooks names the board with the ticket's paths and the read-tree that brings both", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const path = await newTypedTicket(p);
	const head = git(p.root, "rev-parse", "HEAD");
	await installHook(p, "pre-commit", `printf "another session's line\\n" >> spec/build.md`);
	const run = limen(p, ["ticket", "commit", "F002"]);
	const tip = git(p.root, "rev-parse", "HEAD");
	const text = outputText(run);
	const named = [
		run.status,
		readOutcome(run),
		text.includes(`as they were before it: spec/build.md, ${dirname(path)}/notes.md, ${path}.`),
		text.includes(`then git read-tree -m -u ${head} ${tip}`),
	];
	// The fix the message names: the board that changed moved out of the checkout, then the refresh and the read-tree.
	await rename(join(p.root, "spec/build.md"), join(p.parent, "build.md.aside"));
	git(p.root, "update-index", "-q", "--refresh");
	git(p.root, "read-tree", "-m", "-u", head, tip);
	assert.deepEqual(
		[...named, git(p.root, "status", "--porcelain")],
		[4, { class: "environment", code: "CHECKOUT_BEHIND", next: null }, true, true, ""],
		run.stderr,
	);
});

// AC-7, D-182 (2): each ticket command's own commit is one the owner channel publishes by its trailer, since it
// changes nothing but what that command may change.
test("the commits of ticket commit, ticket start and ticket drop are each covered by their trailer under the coverage rule", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await newTypedTicket(p);
	const made: string[] = [];
	for (const args of [
		["commit", "F002"],
		["start", "F002"],
		["drop", "F002", "no longer needed"],
	]) {
		const run = limen(p, ["ticket", ...args]);
		assert.equal(run.status, 0, run.stderr);
		made.push(git(p.root, "rev-parse", "HEAD"));
	}
	const tips = { git: repositoryReader(p.root), base: "", markers: [], held: [], ownerChanges: [] };
	assert.deepEqual([...judgeCommits(tips, made).values()], ["command", "command", "command"]);
});

// A-045, R-166: a number collision makes land name the renumber of main's planned ticket; before R-166 no command gave a
// ticket another number, and after R-156 no hand commit on main may.
const RENUMBERED = "spec/features/planned/F005-next/ticket.md";
/** The success line of a renumber of F002 to F005 in the commit `commit`. */
const renumberedLine = (commit: string) =>
	`F002 is now F005: ${dirname(RENUMBERED)} in ${commit}; the board regenerated\n`;

test("limen ticket renumber: moves a planned ticket to a free number with its title line and the board in one commit, its subject Renumber FNNN to FMMM: <title> and its trailer, which the coverage rule covers", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const run = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.equal(run.status, 0, run.stderr);
	const board = await readFile(join(p.root, "spec/build.md"), "utf8");
	const tips = { git: repositoryReader(p.root), base: "", markers: [], held: [], ownerChanges: [] };
	assert.deepEqual(
		[
			readOutcome(run),
			outputText(run),
			git(p.root, "log", "-1", "--format=%B"),
			headChange(p),
			await readFile(join(p.root, RENUMBERED), "utf8"),
			[board.includes("- The next ticket is planned (F005)"), board.includes("(F002)")],
			[...judgeCommits(tips, [git(p.root, "rev-parse", "HEAD")]).values()],
			git(p.root, "status", "--porcelain"),
		],
		[
			{ class: "ok", code: null, next: null, ids: { ticket: "F005" } },
			renumberedLine(git(p.root, "rev-parse", "--short", "HEAD")),
			"Renumber F002 to F005: The next ticket is planned\n\nLimen-Command: ticket renumber F002 F005",
			[
				"M\tspec/build.md",
				`D\t${dirname(PLANNED)}/notes.md`,
				`D\t${PLANNED}`,
				`A\t${dirname(RENUMBERED)}/notes.md`,
				`A\t${RENUMBERED}`,
			].join("\n"),
			PLANNED_TEXT.replace("# F002 · ", "# F005 · "),
			[true, false],
			["command"],
			"",
		],
		run.stderr,
	);
});

test("ticket renumber rewrites the number in a survey ticket's Check of its notes.md", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "new", SURVEY_TITLE, "--survey"]).status, 0);
	// Committed by hand with its board, as the test of the survey's Check above commits it.
	await commitWithBoard(p.root, "F002: a survey ticket");
	const run = limen(p, ["ticket", "renumber", "F002", "F007"]);
	assert.equal(run.status, 0, run.stderr);
	const text = await readFile(join(p.root, SURVEY.replace("/F002-", "/F007-")), "utf8");
	assert.deepEqual(
		[text.split("\n").find((line) => line.startsWith("# ")), section(text, "Acceptance"), text.includes("F002")],
		[`# F007 · ${SURVEY_TITLE}`, SURVEY_CRITERIA.map((line) => line.replace("F002", "F007")), false],
		text,
	);
});

test("a second ticket renumber of a renumbered ticket says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	assert.equal(limen(p, ["ticket", "renumber", "F002", "F005"]).status, 0);
	const before = snapshot(p.root);
	const again = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.deepEqual(
		[again.status, outputText(again), snapshot(p.root)],
		[0, `F002 is F005 already: ${dirname(RENUMBERED)}\n`, before],
		again.stderr,
	);
});

test("ticket renumber keeps every committed file of the ticket's folder byte for byte under its new number", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const blob = git(p.root, "rev-parse", `HEAD:${dirname(PLANNED)}/notes.md`);
	assert.equal(limen(p, ["ticket", "renumber", "F002", "F005"]).status, 0);
	assert.deepEqual(
		[
			git(p.root, "rev-parse", `HEAD:${dirname(RENUMBERED)}/notes.md`),
			await readFile(join(p.root, dirname(RENUMBERED), "notes.md"), "utf8"),
			existsSync(join(p.root, dirname(PLANNED))),
		],
		[blob, "a seam worth a look\n", false],
	);
});

test("ticket renumber of a ticket to its own number has nothing to do, says so, exits 0 and changes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "F002"]);
	assert.deepEqual(
		[run.status, outputText(run), snapshot(p.root)],
		[0, `F002 has that number already: ${dirname(PLANNED)}\n`, before],
		run.stderr,
	);
});

test("NUMBER_TAKEN: ticket renumber to a number another ticket holds exits 1, names that folder, has the renumber to the next free number in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(dirname(TICKET)), snapshot(p.root)],
		[1, { class: "refused", code: "NUMBER_TAKEN", next: "limen ticket renumber F002 F003" }, true, before],
		run.stderr,
	);
});

test("TICKET_STARTED: ticket renumber of a ticket in active/ exits 1, says a job finds it by its folder's name, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	assert.equal(limen(p, ["ticket", "start", "F002"]).status, 0);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("by its folder's name"), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_STARTED", next: null }, true, before],
		run.stderr,
	);
});

test("TICKET_CLOSED: ticket renumber of a ticket in done/ exits 1, names its folder, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	assert.equal(limen(p, ["ticket", "done", "F001", "--on", "2026-11-21"]).status, 0);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F001", "F005"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("spec/features/done/2026-11/F001-demo"), snapshot(p.root)],
		[1, { class: "refused", code: "TICKET_CLOSED", next: null }, true, before],
		run.stderr,
	);
});

test("NO_TICKET: ticket renumber of a number with no ticket folder exits 1, names the number, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F009", "F010"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("no ticket F009 in"), snapshot(p.root)],
		[1, { class: "refused", code: "NO_TICKET", next: null }, true, before],
		run.stderr,
	);
});

test("BAD_ARGUMENT: ticket renumber to a word that is no ticket number exits 2 and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "5"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [2, "BAD_ARGUMENT", before], run.stderr);
});

test("ticket renumber in a workspace with no Git moves the ticket's folder in place with its title line and makes no commit", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const root = await workspaceWithTicket(p);
	const run = limen(p, ["ticket", "renumber", "F002", "F005"], { cwd: root });
	assert.deepEqual(
		[
			run.status,
			existsSync(join(root, PLANNED)),
			await readFile(join(root, RENUMBERED), "utf8"),
			existsSync(join(root, ".git")),
		],
		[0, false, PLANNED_TEXT.replace("# F002 · ", "# F005 · "), false],
		run.stderr,
	);
});

// R-166 Decision (9): an uncommitted folder refuses the renumber, so ticket commit's refusal names the free number.
test("TICKET_CHECK_FAILED: ticket commit of a number two open folders hold exits 1, names the free number for the other, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const twin = "spec/features/planned/F002-twin/ticket.md";
	await mkdir(join(p.root, dirname(twin)), { recursive: true });
	await writeFile(join(p.root, twin), PLANNED_TEXT);
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes("give the other the free number F003 in its folder name and its title line"),
			snapshot(p.root),
		],
		[1, "TICKET_CHECK_FAILED", true, before],
		run.stderr,
	);
});

// R-166 review round 1, finding 1: git keeps an ignored file where the folder was, as after a start or a drop.
test("ticket renumber names the old folder an ignored file keeps, and a run again then says the ticket is renumbered already", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	await appendFile(join(p.root, ".git/info/exclude"), "*.swp\n");
	await writeFile(join(p.root, dirname(PLANNED), ".ticket.md.swp"), "an editor's swap file\n");
	const run = limen(p, ["ticket", "renumber", "F002", "F005"]);
	const again = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.deepEqual(
		[run.status, outputText(run).split("\n").slice(1, 2), again.status, outputText(again)],
		[0, [stayedLine(dirname(PLANNED))], 0, `F002 is F005 already: ${dirname(RENUMBERED)}\n`],
		run.stderr + again.stderr,
	);
});

test("TICKET_CHECK_FAILED: ticket renumber of a number two planned folders hold exits 1, names both, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const twin = "spec/features/planned/F002-twin/ticket.md";
	await mkdir(join(p.root, dirname(twin)), { recursive: true });
	await writeFile(join(p.root, twin), PLANNED_TEXT);
	await commitWithBoard(p.root, "F002: a second folder of the number");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			[dirname(PLANNED), dirname(twin)].every((folder) => outputText(run).includes(folder)),
			snapshot(p.root),
		],
		[1, "TICKET_CHECK_FAILED", true, before],
		run.stderr,
	);
});

test("TICKETS_UNCOMMITTED: ticket renumber of a ticket whose folder has uncommitted changes exits 1, names ticket commit in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	await appendFile(join(p.root, PLANNED), "\nAn edit not yet committed.\n");
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "renumber", "F002", "F005"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "TICKETS_UNCOMMITTED", next: "limen ticket commit F002" }, before],
		run.stderr,
	);
});

// R-167, A-045: before it a lane move left every map source that cited the ticket's old folder, which the coordinator
// found with grep and fixed by hand.
test("ticket start rewrites each map source at the ticket's planned folder to its active folder, keeping the file inside it, and names each", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await plannedTicket(p);
	const [from, to] = [dirname(PLANNED), dirname(STARTED)];
	await writeSeam(p.root, [`${from}/`, `${from}/notes.md`, "README.md"]);
	const run = limen(p, ["ticket", "start", "F002"]);
	assert.deepEqual(
		[
			run.status,
			outputText(run)
				.split("\n")
				.filter((line) => line.startsWith("map: ")),
			await readFile(join(p.root, SEAM), "utf8"),
		],
		[
			0,
			[`map: ${SEAM}:10: ${from}/ → ${to}/`, `map: ${SEAM}:11: ${from}/notes.md → ${to}/notes.md`],
			seamText([`${to}/`, `${to}/notes.md`, "README.md"]),
		],
		run.stderr,
	);
});

// R-167, A-072: "fixed" and "passes land" are one check, so ticket check refuses a map source that limen spec fix
// rewrites; before R-167 land only warned of one, for the tickets its branch changed, and ticket check never read it.
test("MAP_SOURCE_MOVED: ticket check while a map source names a ticket's old folder exits 1, names the source's file and line, has limen spec fix in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeSeam(p.root, ["README.md", "spec/features/planned/F001-demo/ticket.md"]);
	await ticketBranch(p, "next", { [PLANNED]: PLANNED_TEXT });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "next"]);
	const error = `error ${SEAM}:11: map.source-moved: "spec/features/planned/F001-demo/ticket.md"; F001-demo is at spec/features/active/F001-demo; fix: limen spec fix`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(error), snapshot(p.root)],
		[1, { class: "refused", code: "MAP_SOURCE_MOVED", next: "limen spec fix" }, true, before],
		run.stderr,
	);
});

// R-167 Decision 3: no Limen command can know where such a source should point, so the refusal names no command.
test("MAP_SOURCE_GONE: ticket check while a map source names a ticket folder no lane holds exits 1, names the source's file and line with the fix to edit it, has no next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeSeam(p.root, ["spec/features/active/F009-gone/"]);
	await ticketBranch(p, "next", { [PLANNED]: PLANNED_TEXT });
	const before = snapshot(p.root);
	const run = limen(p, ["ticket", "check", "next"]);
	const error = `error ${SEAM}:10: map.source-gone: "spec/features/active/F009-gone/"; HEAD holds no ticket folder F009-gone; fix: edit or remove the source in the map`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(error), snapshot(p.root)],
		[1, { class: "refused", code: "MAP_SOURCE_GONE", next: null }, true, before],
		run.stderr,
	);
});

// R-167 → Migration: a map written before R-167 cites a ticket's old lane, which the first spec fix rewrites.
test("limen spec fix: rewrites a map source at a ticket's old lane though the board matches, says so, and ticket check then passes", async (t) => {
	const p = await testProject({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeSeam(p.root, ["spec/features/planned/F001-demo/ticket.md"]);
	await ticketBranch(p, "next", { [PLANNED]: PLANNED_TEXT });
	const fix = limen(p, ["spec", "fix"]);
	const check = limen(p, ["ticket", "check", "next"]);
	assert.deepEqual(
		[fix.status, outputText(fix), await readFile(join(p.root, SEAM), "utf8"), check.status, readOutcome(check)],
		[
			0,
			`spec/build.md: already matches spec/features/\nmap: ${SEAM}:10: spec/features/planned/F001-demo/ticket.md → ${TICKET}\n`,
			seamText([TICKET]),
			0,
			{ class: "ok", code: null, next: null },
		],
		`${fix.stderr}${check.stderr}`,
	);
});

// A-048: with the module off the core never reads the map, so neither a move nor the check touches a source in it.
test("A-048: with the picture module off, ticket start leaves a map source at the ticket's planned folder as it was, and ticket check refuses nothing for it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	await plannedTicket(p);
	await writeSeam(p.root, [`${dirname(PLANNED)}/notes.md`]);
	const start = limen(p, ["ticket", "start", "F002"]);
	git(p.root, "branch", "same");
	const check = limen(p, ["ticket", "check", "same"]);
	assert.deepEqual(
		[
			start.status,
			await readFile(join(p.root, SEAM), "utf8"),
			check.status,
			outputText(check).trimEnd().split("\n").at(-1),
		],
		[0, seamText([`${dirname(PLANNED)}/notes.md`]), 0, "ticket check: 0 changed tickets on same pass against main"],
		`${start.stderr}${check.stderr}`,
	);
});
