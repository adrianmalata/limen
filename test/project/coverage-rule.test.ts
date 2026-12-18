// src/project/coverage-rule.ts on fixture repositories: what each rule covers, the replay rule among them (R-134), the
// owner files no rule covers, and the walk that publishes up to the first commit no rule covers (R-055, Change 3).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { isDeepStrictEqual } from "node:util";
import type { Landed } from "../../src/job/record.ts";
import { type GitReader, type Judgment, judgeCommits, judgeTips } from "../../src/project/coverage-rule.ts";
import { git, repository } from "../test-project.ts";

const AT = "2026-12-02T10:00:00.000Z";
const TICKET = "spec/features/active/F001-demo/ticket.md";
const CLOSED = "spec/features/done/2026-12/F001-demo/ticket.md";

/** A repository with one commit on `main`, the tip already published. */
async function fixture(t: TestContext): Promise<{ readonly root: string; readonly base: string }> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-coverage-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await repository(root);
	await commit(root, { [TICKET]: "# F001\n", "spec/build.md": "# Board\n" }, "F001: the ticket");
	return { root, base: git(root, "rev-parse", "HEAD") };
}

/** A commit of `files` on the checked-out branch with `message`; its id. */
async function commit(root: string, files: Readonly<Record<string, string>>, message: string): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", path);
	}
	git(root, "commit", "-q", "--allow-empty", "-m", message);
	return git(root, "rev-parse", "HEAD");
}

/** The close of F001 as `limen land` or `limen ticket done` commits it, with `message`. */
async function closeCommit(root: string, message: string, extra: Readonly<Record<string, string>> = {}) {
	await mkdir(dirname(join(root, CLOSED)), { recursive: true });
	git(root, "mv", TICKET, CLOSED);
	return commit(root, { "spec/build.md": "# Board\n\nF001 done\n", ...extra }, message);
}

/** A job's branch from `start` with one commit of `file`; the branch's tip. */
async function jobBranch(root: string, name: string, start: string, file: string): Promise<string> {
	git(root, "checkout", "-q", "-b", name, start);
	const tip = await commit(root, { [file]: `${name}\n` }, `work on ${file}`);
	git(root, "checkout", "-q", "main");
	return tip;
}

/** The land of `branch` onto `main` as `limen land` merges it, and its marker with `from`. */
function land(root: string, branch: string): Landed {
	const from = git(root, "rev-parse", "HEAD");
	git(root, "merge", "-q", "--no-edit", branch);
	return { sha: git(root, "rev-parse", "HEAD"), from, at: AT };
}

/** Git in `root`, as the rule reads the repository that holds both tips. */
const reader =
	(root: string): GitReader =>
	(args, input) =>
		execFileSync("git", args, {
			cwd: root,
			encoding: "utf8",
			env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
			...(input === undefined ? {} : { input }),
		});

/**
 * The judgment from `base` to `main`'s tip with `markers`, `held`, the names of the held branches, and `ownerChanges`,
 * the commits of the land-owner records.
 */
function judged(
	root: string,
	base: string,
	markers: readonly Landed[],
	held: readonly string[] = [],
	ownerChanges: readonly string[] = [],
): Judgment {
	return judgeTips({ git: reader(root), base, candidate: git(root, "rev-parse", "main"), markers, held, ownerChanges });
}

/** The judgment's target and blocked commit, for one comparison. */
const verdict = ({ target, blocked }: Judgment) => ({ target, blocked });

test("a fast-forward land is covered by its marker's from: the target is its commit", async (t) => {
	const { root, base } = await fixture(t);
	const tip = await jobBranch(root, "limen/a", base, "src/a.ts");
	const marker = land(root, "limen/a");
	const judgment = judged(root, base, [marker]);
	assert.deepEqual(
		[marker.sha, verdict(judgment), [...judgment.covered]],
		[tip, { target: tip, blocked: undefined }, [[tip, "land"]]],
	);
});

test("a merge land is covered by its marker's from: the job's commit and the merge commit", async (t) => {
	const { root, base } = await fixture(t);
	await jobBranch(root, "limen/a", base, "src/a.ts");
	const first = land(root, "limen/a");
	const work = await jobBranch(root, "limen/b", base, "src/b.ts");
	const second = land(root, "limen/b");
	const judgment = judged(root, base, [first, second]);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(work), judgment.covered.get(second.sha)],
		[{ target: second.sha, blocked: undefined }, "land", "land"],
	);
});

// R-055, Decision 1: a land covered from the record's base would carry a hand commit made on main after that base.
test("a hand commit on main between a job's base and its merge land is not covered by that land", async (t) => {
	const { root, base } = await fixture(t);
	await jobBranch(root, "limen/a", base, "src/a.ts");
	const hand = await commit(root, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	const marker = land(root, "limen/a");
	assert.deepEqual(verdict(judged(root, base, [marker])), {
		target: base,
		blocked: { sha: hand, reason: "uncovered" },
	});
});

// The land fast-forwards main onto the worker's merge, whose first parent is the job's own commit: that commit is
// covered and published, and the hand commit the merge brings holds the merge.
test("a hand commit on main is not covered by a land whose worker merged main into its branch", async (t) => {
	const { root, base } = await fixture(t);
	const work = await jobBranch(root, "limen/a", base, "src/a.ts");
	const hand = await commit(root, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	git(root, "checkout", "-q", "limen/a");
	git(root, "merge", "-q", "--no-edit", "main");
	git(root, "checkout", "-q", "main");
	const marker = land(root, "limen/a");
	assert.deepEqual(verdict(judged(root, base, [marker])), {
		target: work,
		blocked: { sha: hand, reason: "uncovered" },
	});
});

test("a marker without from covers nothing", async (t) => {
	const { root, base } = await fixture(t);
	const tip = await jobBranch(root, "limen/a", base, "src/a.ts");
	const { sha } = land(root, "limen/a");
	assert.deepEqual(verdict(judged(root, base, [{ sha, at: AT }])), {
		target: base,
		blocked: { sha: tip, reason: "uncovered" },
	});
});

test("a marker whose commits the repository lacks covers nothing, and the walk goes on", async (t) => {
	const { root, base } = await fixture(t);
	const hand = await commit(root, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	const missing = { sha: "0123456789abcdef0123456789abcdef01234567", from: base, at: AT };
	assert.deepEqual(verdict(judged(root, base, [missing])), {
		target: base,
		blocked: { sha: hand, reason: "uncovered" },
	});
});

// D-182 (2): `limen land` and `limen ticket done` cover their closing commits by their trailer.
test("a closing commit whose trailer names ticket done and that changes only ticket folders and the board is covered by its command", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(root, "Close F001: landed\n\nLimen-Command: ticket done F001");
	const judgment = judged(root, base, []);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(close)],
		[{ target: close, blocked: undefined }, "command"],
	);
});

test("a commit whose trailer names land but that also changes src/ is held as uncovered", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(root, "Close F001: landed by a job\n\nLimen-Command: land a-job", {
		"src/extra.ts": "not the close's\n",
	});
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: close, reason: "uncovered" } });
});

test("a trailer that names an unknown command covers nothing, so a close of ticket folders by it is held as uncovered", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(root, "Close F001: landed\n\nLimen-Command: deploy F001");
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: close, reason: "uncovered" } });
});

test("a commit with two Limen-Command trailers is covered by no command", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(
		root,
		"Close F001: landed\n\nLimen-Command: ticket done F001\nLimen-Command: land a-job",
	);
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: close, reason: "uncovered" } });
});

/** The message of the tickets step's commit of `limen migrate` (R-140 Change 2). */
const MIGRATED = "Migrate tickets to the narrow front matter\n\nLimen-Command: migrate tickets";

// R-140 Change 3: the tickets step of `limen migrate` changes the ticket files of the four lanes alone.
test("a commit whose trailer names migrate tickets and that changes only ticket files of the four lanes is covered by its command", async (t) => {
	const { root, base } = await fixture(t);
	const migrated = await commit(
		root,
		{
			[TICKET]: "---\nopened: 2026-10-06\n---\n# F001\n",
			"spec/features/planned/F002-next/ticket.md": "---\nopened: 2026-10-07\n---\n# F002\n",
			"spec/features/done/2026-10/F003-old/ticket.md": "# F003\n",
			"spec/features/dropped/2026-10/F004-gone/ticket.md": "# F004\n",
		},
		MIGRATED,
	);
	const judgment = judged(root, base, []);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(migrated)],
		[{ target: migrated, blocked: undefined }, "command"],
	);
});

// R-066 Decision (7) (c): the tickets step carries the board its tickets generate.
test("a commit whose trailer names migrate tickets and that changes ticket files and spec/build.md is covered by its command", async (t) => {
	const { root, base } = await fixture(t);
	const migrated = await commit(
		root,
		{ [TICKET]: "---\nopened: 2026-10-06\n---\n# F001\n", "spec/build.md": "# Board\n\nF001 active\n" },
		MIGRATED,
	);
	assert.equal(judged(root, base, []).covered.get(migrated), "command");
});

test("a commit whose trailer names migrate tickets is covered by no command when it changes another file of a ticket folder, or a file outside spec/features/", async (t) => {
	const judgments: unknown[] = [];
	for (const path of ["spec/features/planned/F002-next/notes.md", "spec/notes.md", "src/a.ts"]) {
		const { root, base } = await fixture(t);
		const made = await commit(root, { [path]: "changed\n" }, MIGRATED);
		const tips = { git: reader(root), base, markers: [], held: [], ownerChanges: [] };
		judgments.push(judgeCommits(tips, [made]).get(made));
	}
	assert.deepEqual(judgments, ["uncovered", "uncovered", "uncovered"]);
});

// D-182 (1): until R-065 a temporary rule covered a hand commit of ticket folders and the board; `limen ticket commit`
// takes its place, so such a commit holds publication.
test("a hand commit that changes only a ticket folder, or only spec/build.md, is held as uncovered", async (t) => {
	const judgments: unknown[] = [];
	for (const path of ["spec/features/planned/F002-next/ticket.md", "spec/build.md"]) {
		const { root, base } = await fixture(t);
		const made = await commit(root, { [path]: "# F002\n" }, "a ticket by hand");
		judgments.push(
			isDeepStrictEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: made, reason: "uncovered" } }),
		);
	}
	assert.deepEqual(judgments, [true, true]);
});

/** A commit of `files`, each a path and its text or null to remove it, with the trailer `Limen-Command: <command>`. */
async function commandCommit(
	root: string,
	command: string,
	files: Readonly<Record<string, string | null>>,
): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		if (text === null) {
			git(root, "rm", "-q", path);
			continue;
		}
		await mkdir(dirname(join(root, path)), { recursive: true });
		await writeFile(join(root, path), text);
		git(root, "add", path);
	}
	git(root, "commit", "-q", "-m", `A ticket's commit\n\nLimen-Command: ${command}`);
	return git(root, "rev-parse", "HEAD");
}

const PLANNED = "spec/features/planned/F002-next/ticket.md";

// R-065 Change 5, D-182 (2): `ticket start` moves its ticket's folder from planned/ to active/ and writes the board.
test("a commit whose trailer names ticket start and that changes only that ticket's folders and the board is covered by its command", async (t) => {
	const { root, base } = await fixture(t);
	await commandCommit(root, "ticket commit F002", { [PLANNED]: "# F002\n" });
	const started = await commandCommit(root, "ticket start F002", {
		[PLANNED]: null,
		"spec/features/active/F002-next/ticket.md": "# F002\n",
		"spec/build.md": "# Board\n\nF002 active\n",
	});
	const judgment = judged(root, base, []);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(started)],
		[{ target: started, blocked: undefined }, "command"],
	);
});

// R-065 Change 5: `ticket drop` moves its ticket's folder to its month in dropped/ with its outcome.md, and the board.
test("a commit whose trailer names ticket drop and that changes only that ticket's folders and the board is covered by its command", async (t) => {
	const { root, base } = await fixture(t);
	const dropped = "spec/features/dropped/2026-12/F001-demo";
	const made = await commandCommit(root, "ticket drop F001", {
		[TICKET]: null,
		[`${dropped}/ticket.md`]: "# F001\n",
		[`${dropped}/outcome.md`]: "# F001 · Demo\n",
		"spec/build.md": "# Board\n\nF001 dropped\n",
	});
	assert.equal(judged(root, base, []).covered.get(made), "command");
});

// R-065 Change 5, T-22 (1), R-066 Change 2: `ticket commit` commits its ticket's open folder and the board it generates,
// so nothing else rides on its trailer.
test("a commit whose trailer names ticket commit is covered only while it changes that ticket's folders in planned/ or active/ and the board", async (t) => {
	const reasons: unknown[] = [];
	for (const extra of [
		{},
		{ "spec/build.md": "# Board\n\nF002 next\n" },
		{ "spec/features/planned/F003-other/ticket.md": "# F003\n" },
		{ "spec/features/done/2026-12/F002-next/outcome.md": "# F002\n" },
		{ "src/a.ts": "code\n" },
	]) {
		const { root, base } = await fixture(t);
		await commandCommit(root, "ticket commit F002", { [PLANNED]: "# F002\n", ...extra });
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, ["covered", "covered", "uncovered", "uncovered", "uncovered"]);
});

// A-045, R-166 Change 1: `ticket renumber FNNN FMMM` moves a planned ticket's folder from one number to the other in
// planned/ and writes the board, so its trailer covers those paths alone, and only with both numbers.
test("a commit whose trailer names ticket renumber is covered only while it moves that ticket's planned folder between its two numbers and writes the board", async (t) => {
	const renumbered = "spec/features/planned/F005-next/ticket.md";
	const move = { [PLANNED]: null, [renumbered]: "# F005\n", "spec/build.md": "# Board\n\nF005 next\n" };
	const reasons: unknown[] = [];
	for (const [command, files] of [
		["ticket renumber F002 F005", move],
		["ticket renumber F002 F005", { ...move, "spec/features/planned/F003-other/ticket.md": "# F003\n" }],
		["ticket renumber F002 F005", { [PLANNED]: null, "spec/features/active/F005-next/ticket.md": "# F005\n" }],
		["ticket renumber F002", move],
		["ticket renumber F002 F005 F006", move],
	] as const) {
		const { root, base } = await fixture(t);
		await commandCommit(root, "ticket commit F002", { [PLANNED]: "# F002\n" });
		await commandCommit(root, command, files);
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, ["covered", "uncovered", "uncovered", "uncovered", "uncovered"]);
});

// A-045, R-066 Change 3: `limen spec fix` writes the board alone, and its trailer names no argument.
test("a commit whose trailer is Limen-Command: spec fix is covered only while it changes spec/build.md alone", async (t) => {
	const reasons: unknown[] = [];
	for (const [command, files] of [
		["spec fix", { "spec/build.md": "# Board\n\nregenerated\n" }],
		["spec fix", { "spec/build.md": "# Board\n\nregenerated\n", [PLANNED]: "# F002\n" }],
		["spec fix", { "src/a.ts": "code\n" }],
		["spec fix now", { "spec/build.md": "# Board\n\nregenerated\n" }],
	] as const) {
		const { root, base } = await fixture(t);
		await commandCommit(root, command, files);
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, ["covered", "uncovered", "uncovered", "uncovered"]);
});

/** The folder of F001 in each of the four lanes, as a commit of `limen file-review F001` finds it at HEAD. */
const F001_FOLDERS = [
	"spec/features/planned/F001-demo",
	"spec/features/active/F001-demo",
	"spec/features/done/2026-12/F001-demo",
	"spec/features/dropped/2026-12/F001-demo",
] as const;

// A-035, R-070 Change 6: `limen file-review FNNN` adds one review file directly in its ticket's folder, in any lane,
// with the board only when HEAD's was stale, so its trailer covers those paths alone.
test("a commit whose trailer names file-review F001 is covered while it adds review-2.md or review-2-<token>.md directly in a folder of F001, with or without the board", async (t) => {
	const reasons: unknown[] = [];
	for (const folder of F001_FOLDERS) {
		for (const files of [
			{ [`${folder}/review-2.md`]: "# Review 2 of F001\n" },
			{ [`${folder}/review-2-1a2b3c4d.md`]: "# Review 2 of F001\n", "spec/build.md": "# Board\n\nF001\n" },
		]) {
			const { root, base } = await fixture(t);
			await commandCommit(root, "file-review F001", files);
			reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
		}
	}
	assert.deepEqual(reasons, Array(8).fill("covered"));
});

test("a commit whose trailer names file-review F001 is held as uncovered when it changes a file of another ticket's folder, another file of F001's folder or a file below it", async (t) => {
	const reasons: unknown[] = [];
	for (const path of [
		"spec/features/active/F002-next/review-2.md",
		"spec/features/active/F001-demo/ticket.md",
		"spec/features/active/F001-demo/notes.md",
		"spec/features/active/F001-demo/review-2-notes.md",
		"spec/features/active/F001-demo/reviews/review-2.md",
		"src/review-2.md",
	]) {
		const { root, base } = await fixture(t);
		await commandCommit(root, "file-review F001", { [path]: "# Review 2 of F001\n" });
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, Array(6).fill("uncovered"));
});

/** The folder of a research question on main, as the research step files its three files there (D-251 (3)). */
const RESEARCH = "spec/research/2026-12-11-does-the-page-say-so";

// D-251 (9), R-202 Change 5: the research step files a question's two reports and its judgment, each in a commit of its
// own with the trailer `file-research <folder>`, which covers those three paths alone.
test("a commit whose trailer names file-research <folder> is covered while it adds report-1.md, report-2.md or judgment.md of spec/research/<folder>/", async (t) => {
	const reasons: unknown[] = [];
	for (const file of ["report-1.md", "report-2.md", "judgment.md"]) {
		const { root, base } = await fixture(t);
		await commandCommit(root, "file-research 2026-12-11-does-the-page-say-so", { [`${RESEARCH}/${file}`]: "# R\n" });
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, Array(3).fill("covered"));
});

test("a commit whose trailer names file-research <folder> is held as uncovered when it changes the board, another file of the folder, another question's folder or a file below it", async (t) => {
	const reasons: unknown[] = [];
	for (const files of [
		{ [`${RESEARCH}/report-1.md`]: "# R\n", "spec/build.md": "# Board\n\nF001\n" },
		{ [`${RESEARCH}/notes.md`]: "# R\n" },
		{ [`${RESEARCH}/report-3.md`]: "# R\n" },
		{ "spec/research/2026-12-11-another/report-1.md": "# R\n" },
		{ [`${RESEARCH}/old/report-1.md`]: "# R\n" },
		{ "src/report-1.md": "# R\n" },
	]) {
		const { root, base } = await fixture(t);
		await commandCommit(root, "file-research 2026-12-11-does-the-page-say-so", files);
		reasons.push(judged(root, base, []).blocked?.reason ?? "covered");
	}
	assert.deepEqual(reasons, Array(6).fill("uncovered"));
});

// R-055, Decision 14 (F2): an empty hand commit passed the trailer rule and the temporary rule, both true of no path.
test("a commit that changes no path is covered by no trailer", async (t) => {
	for (const message of ["an empty commit by hand", "Close F001: landed\n\nLimen-Command: ticket done F001"]) {
		const { root, base } = await fixture(t);
		const empty = await commit(root, {}, message);
		assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: empty, reason: "uncovered" } });
	}
});

test("a hand commit of spec/ outside the ticket folders and the board is uncovered", async (t) => {
	const { root, base } = await fixture(t);
	const notes = await commit(root, { "spec/notes.md": "notes\n" }, "notes by hand");
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: { sha: notes, reason: "uncovered" } });
});

// gate 2 §2, A-011 (b): owner files change only through the owner channel, whatever rule would cover the commit.
test("an owner file in a land's commit, or beside a ticket's files, holds the commit with the reason owner-files", async (t) => {
	for (const extra of [{ "CLAUDE.md": "rules\n" }, { "spec/features/planned/F003-x/ticket.md": "# F003\n" }]) {
		const { root, base } = await fixture(t);
		const owned = { ".agents/limen/limits.json": "{}\n", ...extra };
		git(root, "checkout", "-q", "-b", "limen/a", base);
		const tip = await commit(root, owned, "owner files");
		git(root, "checkout", "-q", "main");
		const marker = land(root, "limen/a");
		assert.deepEqual(verdict(judged(root, base, [marker])), {
			target: base,
			blocked: { sha: tip, reason: "owner-files" },
		});
	}
});

test("covered A, uncovered U, covered B: the target is A and U is reported", async (t) => {
	const { root, base } = await fixture(t);
	const a = await jobBranch(root, "limen/a", base, "src/a.ts");
	const first = land(root, "limen/a");
	const u = await commit(root, { "src/hand.ts": "by hand\n" }, "an uncovered commit");
	await jobBranch(root, "limen/b", u, "src/b.ts");
	const second = land(root, "limen/b");
	assert.deepEqual(verdict(judged(root, base, [first, second])), {
		target: a,
		blocked: { sha: u, reason: "uncovered" },
	});
});

test("an uncovered commit that a merge's second parent brings holds the merge and every commit after it", async (t) => {
	const { root, base } = await fixture(t);
	git(root, "checkout", "-q", "-b", "side", base);
	const hand = await commit(root, { "src/side.ts": "by hand\n" }, "an uncovered commit on a side branch");
	git(root, "checkout", "-q", "main");
	// Commits that the trailer of `ticket done` covers, since it changes only the board, on either side of the merge.
	const covered = "Close F001: landed\n\nLimen-Command: ticket done F001";
	const before = await commit(root, { "spec/build.md": "# Board\n\nbefore\n" }, covered);
	git(root, "merge", "-q", "--no-edit", "side");
	await commit(root, { "spec/build.md": "# Board\n\nafter\n" }, covered);
	assert.deepEqual(verdict(judged(root, base, [])), { target: before, blocked: { sha: hand, reason: "uncovered" } });
});

// R-156: a diverged block names the published commit, the one its repair returns to, so a new commit on the diverged
// candidate leaves the block as it was and the alert rings once per divergence.
test("a candidate the published tip is no ancestor of is diverged: the target stays and the block names the published tip", async (t) => {
	const { root, base } = await fixture(t);
	const published = await commit(root, { "spec/build.md": "# Board\n\npublished\n" }, "published");
	git(root, "reset", "-q", "--hard", base);
	await commit(root, { "spec/build.md": "# Board\n\nrewritten\n" }, "rewritten");
	const first = verdict(judged(root, published, []));
	await commit(root, { "spec/build.md": "# Board\n\nlater\n" }, "a later commit on the rewritten main");
	const diverged = { target: published, blocked: { sha: published, reason: "diverged" } };
	assert.deepEqual([first, verdict(judged(root, published, []))], [diverged, diverged]);
});

test("a candidate equal to the published tip has nothing to judge", async (t) => {
	const { root, base } = await fixture(t);
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: undefined });
});

const LIMITS = ".agents/limen/limits.json";

/** An owner change as the coordinator prepares one: a commit of `files` on `limen/owner/<name>` from `start`; its id. */
async function ownerChange(
	root: string,
	name: string,
	start: string,
	files: Readonly<Record<string, string>> = { [LIMITS]: "{}\n" },
): Promise<string> {
	git(root, "checkout", "-q", "-b", `limen/owner/${name}`, start);
	const sha = await commit(root, files, `owner change ${name}`);
	git(root, "checkout", "-q", "main");
	return sha;
}

/**
 * The merge of the owner change `sha` onto `main` with the owner step's message and its one trailer, with `extra`
 * written into the merge as well; its id.
 */
async function ownerMerge(root: string, sha: string, extra: Readonly<Record<string, string>> = {}): Promise<string> {
	const message = `Land owner change ${sha.slice(0, 12)}\n\nLimen-Command: land-owner ${sha}`;
	git(root, "merge", "-q", "--no-ff", "-m", message, sha);
	if (Object.keys(extra).length > 0) {
		for (const [path, text] of Object.entries(extra)) {
			await mkdir(dirname(join(root, path)), { recursive: true });
			await writeFile(join(root, path), text);
			git(root, "add", path);
		}
		git(root, "commit", "-q", "--amend", "-m", message);
	}
	return git(root, "rev-parse", "HEAD");
}

// D-182 (3), R-135 Change 5: rule (3) covers the commit the owner landed, and only while it changes owner files alone.
test("R-135: a commit a land-owner record names is covered by land-owner while it changes owner files alone, and held with owner-files once it changes src/ too", async (t) => {
	const { root, base } = await fixture(t);
	const alone = await ownerChange(root, "alone", base);
	git(root, "merge", "-q", "--ff-only", alone);
	const covered = judged(root, base, [], [], [alone]).covered.get(alone);
	git(root, "reset", "-q", "--hard", base);
	const wider = await ownerChange(root, "wider", base, { [LIMITS]: "{}\n", "src/a.ts": "a\n" });
	git(root, "merge", "-q", "--ff-only", wider);
	assert.deepEqual(
		[covered, verdict(judged(root, base, [], [], [wider]))],
		["land-owner", { target: base, blocked: { sha: wider, reason: "owner-files" } }],
	);
});

// R-135 Change 3: the owner step merges a recorded commit whose parent main moved past.
test("the owner step's merge of a recorded owner change onto a main that moved on is covered by land-owner, and so is the change", async (t) => {
	const { root, base } = await fixture(t);
	const sha = await ownerChange(root, "limits", base);
	await jobBranch(root, "limen/a", base, "src/a.ts");
	const marker = land(root, "limen/a");
	const merge = await ownerMerge(root, sha);
	const judgment = judged(root, base, [marker], [], [sha]);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(merge), judgment.covered.get(sha)],
		[{ target: merge, blocked: undefined }, "land-owner", "land-owner"],
	);
});

/** A main that moved past the base by a land, and the owner change `limits` from the base; the marker and the change. */
async function movedOn(root: string, base: string): Promise<{ readonly marker: Landed; readonly sha: string }> {
	const sha = await ownerChange(root, "limits", base);
	await jobBranch(root, "limen/a", base, "src/a.ts");
	return { marker: land(root, "limen/a"), sha };
}

// z. 16: a merge with the trailer brings only the owner change the owner approved, never another owner file.
test("a land-owner merge that also changes an owner file its recorded change does not change is covered by nothing, while the merge alone is", async (t) => {
	const { root, base } = await fixture(t);
	const { marker, sha } = await movedOn(root, base);
	const alone = await ownerMerge(root, sha);
	const covered = judged(root, base, [marker], [], [sha]).covered.get(alone);
	git(root, "reset", "-q", "--hard", marker.sha);
	const wider = await ownerMerge(root, sha, { ".agents/limen/routes.json": "{}\n" });
	assert.deepEqual(
		[covered, verdict(judged(root, base, [marker], [], [sha]))],
		["land-owner", { target: marker.sha, blocked: { sha: wider, reason: "owner-files" } }],
	);
});

// z. 16: a merge with the trailer brings the owner files as the owner approved them, never another content.
test("a land-owner merge that changes its recorded change's owner file otherwise than that change is covered by nothing, while the merge alone is", async (t) => {
	const { root, base } = await fixture(t);
	const { marker, sha } = await movedOn(root, base);
	const alone = await ownerMerge(root, sha);
	const covered = judged(root, base, [marker], [], [sha]).covered.get(alone);
	git(root, "reset", "-q", "--hard", marker.sha);
	const other = await ownerMerge(root, sha, { [LIMITS]: '{"modules":{"group":true}}\n' });
	assert.deepEqual(
		[covered, verdict(judged(root, base, [marker], [], [sha]))],
		["land-owner", { target: marker.sha, blocked: { sha: other, reason: "owner-files" } }],
	);
});

/** Moves `main` back to `base` as the seat sweep's hold step does, the commits after it kept on a branch `name`. */
function holdBack(root: string, base: string, name: string): void {
	git(root, "branch", name, "HEAD");
	git(root, "reset", "-q", "--hard", base);
}

/** A commit on `main` as `limen replay` recreates `original`: `file` at `text`, and the one trailer naming it. */
function replayOf(root: string, original: string, file: string, text: string): Promise<string> {
	return commit(root, { [file]: text }, `work on ${file}\n\nLimen-Command: replay ${original}`);
}

/** A land of the job `name`'s commit of `src/<name>.ts` from `base`, moved off `main` by a hold; its marker. */
async function heldLand(root: string, base: string, name: string): Promise<Landed> {
	await jobBranch(root, `limen/${name}`, base, `src/${name}.ts`);
	const marker = land(root, `limen/${name}`);
	holdBack(root, base, `held-${name}`);
	return marker;
}

// T-22 (2): a recreated commit is covered only by its original's patch-id, so other content under the trailer is not.
test("T-22: a replay of a covered commit with its original's patch-id is covered by replay, and one with other content is not", async (t) => {
	const { root, base } = await fixture(t);
	const marker = await heldLand(root, base, "b");
	const same = await replayOf(root, marker.sha, "src/b.ts", "limen/b\n");
	const covered = judged(root, base, [marker]).covered.get(same);
	git(root, "reset", "-q", "--hard", base);
	const other = await replayOf(root, marker.sha, "src/b.ts", "other content\n");
	assert.deepEqual(
		[covered, verdict(judged(root, base, [marker]))],
		["replay", { target: base, blocked: { sha: other, reason: "uncovered" } }],
	);
});

// R-134 Change 6: a replay covers what its original's own rule covers, so a hold and a replay never cover a hand commit.
test("a replay is covered only when its original is covered by a rule of its own: a land's commit is, a hand commit is not", async (t) => {
	const { root, base } = await fixture(t);
	const marker = await heldLand(root, base, "b");
	const ofLand = await replayOf(root, marker.sha, "src/b.ts", "limen/b\n");
	const covered = judged(root, base, [marker]).covered.get(ofLand);
	git(root, "reset", "-q", "--hard", base);
	const hand = await commit(root, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	holdBack(root, base, "held-hand");
	const ofHand = await replayOf(root, hand, "src/hand.ts", "by hand\n");
	assert.deepEqual(
		[covered, verdict(judged(root, base, [marker]))],
		["replay", { target: base, blocked: { sha: ofHand, reason: "uncovered" } }],
	);
});

// R-134 Change 6: a commit held twice is a replay of a replay, which the rule follows to the covered original.
test("a replay of a replay of a covered commit is covered by replay", async (t) => {
	const { root, base } = await fixture(t);
	const marker = await heldLand(root, base, "b");
	const first = await replayOf(root, marker.sha, "src/b.ts", "limen/b\n");
	holdBack(root, base, "held-again");
	const second = await replayOf(root, first, "src/b.ts", "limen/b\n");
	const judgment = judged(root, base, [marker]);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(second)],
		[{ target: second, blocked: undefined }, "replay"],
	);
});

/** The name of the held branch of the held commit `commit` after its folder: its first 12 hex digits. */
const heldName = (commit: string): string => commit.slice(0, 12);

/** T-22's line moved off `main` by a hold, and a land after the hold of a job that branched after the held commit. */
type LandAfterHold = {
	readonly u: string;
	readonly b: Landed;
	readonly j: Landed;
};

/**
 * A hand commit U, the land of B from U, both moved off `main` back to `base` by a hold, then the land of a job J whose
 * branch starts at B's commit: J's land fast-forwards `main` from `base`, so its marker brings U and B back (R-134,
 * Decision 14).
 */
async function landAfterHold(root: string, base: string): Promise<LandAfterHold> {
	const u = await commit(root, { "src/hand.ts": "by hand\n" }, "an uncovered commit");
	const work = await jobBranch(root, "limen/b", u, "src/b.ts");
	const b = land(root, "limen/b");
	holdBack(root, base, `limen/held/${heldName(u)}`);
	await jobBranch(root, "limen/j", work, "src/j.ts");
	return { u, b, j: land(root, "limen/j") };
}

// R-134 Decision 14: J's marker reaches U from main at the published tip, so rule (1) covered U and published it.
test("a land whose commits hold a commit a held branch names covers nothing, so the walk stops at the held commit", async (t) => {
	const { root, base } = await fixture(t);
	const { u, b, j } = await landAfterHold(root, base);
	assert.deepEqual(verdict(judged(root, base, [b, j], [heldName(u)])), {
		target: base,
		blocked: { sha: u, reason: "uncovered" },
	});
});

// R-134 Decision 14: a replay of J would bring U's change under J's own patch-id, while B's land never brought U.
test("in the per-commit judgment a land whose commits hold a held commit covers none of them, and a land that does not stays covered", async (t) => {
	const { root, base } = await fixture(t);
	const { u, b, j } = await landAfterHold(root, base);
	const tips = { git: reader(root), base, markers: [b, j], held: [heldName(u)], ownerChanges: [] };
	const judgment = judgeCommits(tips, [u, b.sha, j.sha]);
	assert.deepEqual(
		[...judgment],
		[
			[u, "uncovered"],
			[b.sha, "land"],
			[j.sha, "uncovered"],
		],
	);
});
