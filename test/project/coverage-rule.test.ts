// src/project/coverage-rule.ts on fixture repositories: what each rule covers, the owner files no rule covers, and the
// walk that publishes up to the first commit no rule covers (R-055, Change 3).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import type { Landed } from "../../src/job/record.ts";
import { type GitReader, type Judgment, judgeTips } from "../../src/project/coverage-rule.ts";
import { git, repository } from "../plant.ts";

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

/** The judgment from `base` to `main`'s tip with `markers`. */
function judged(root: string, base: string, markers: readonly Landed[]): Judgment {
	return judgeTips({ git: reader(root), base, candidate: git(root, "rev-parse", "main"), markers });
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

test("a trailer that names an unknown command covers nothing, so a close of ticket folders falls to the temporary rule", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(root, "Close F001: landed\n\nLimen-Command: deploy F001");
	assert.equal(judged(root, base, []).covered.get(close), "ticket-folders");
});

test("a commit with two Limen-Command trailers is covered by no command", async (t) => {
	const { root, base } = await fixture(t);
	const close = await closeCommit(
		root,
		"Close F001: landed\n\nLimen-Command: ticket done F001\nLimen-Command: land a-job",
	);
	assert.equal(judged(root, base, []).covered.get(close), "ticket-folders");
});

// D-182 (1): the temporary rule, marked in src/project/coverage-rule.ts as removed by R-065.
test("R-065 removes this: a hand commit that changes only ticket folders and spec/build.md is covered by the temporary rule", async (t) => {
	const { root, base } = await fixture(t);
	const ticket = await commit(root, { "spec/features/planned/F002-next/ticket.md": "# F002\n" }, "F002: a ticket");
	const board = await commit(root, { "spec/build.md": "# Board\n\nedited\n" }, "the board by hand");
	const judgment = judged(root, base, []);
	assert.deepEqual(
		[verdict(judgment), judgment.covered.get(ticket), judgment.covered.get(board)],
		[{ target: board, blocked: undefined }, "ticket-folders", "ticket-folders"],
	);
});

// R-055, Decision 14 (F2): an empty hand commit passed the trailer rule and the temporary rule, both true of no path.
test("a commit that changes no path is covered neither by a trailer nor by the temporary rule", async (t) => {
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
	const before = await commit(root, { "spec/build.md": "# Board\n\nbefore\n" }, "the board by hand");
	git(root, "merge", "-q", "--no-edit", "side");
	await commit(root, { "spec/build.md": "# Board\n\nafter\n" }, "the board again");
	assert.deepEqual(verdict(judged(root, base, [])), { target: before, blocked: { sha: hand, reason: "uncovered" } });
});

test("a candidate the published tip is no ancestor of is diverged: the target stays and the candidate is reported", async (t) => {
	const { root, base } = await fixture(t);
	const published = await commit(root, { "spec/build.md": "# Board\n\npublished\n" }, "published");
	git(root, "reset", "-q", "--hard", base);
	const candidate = await commit(root, { "spec/build.md": "# Board\n\nrewritten\n" }, "rewritten");
	assert.deepEqual(verdict(judged(root, published, [])), {
		target: published,
		blocked: { sha: candidate, reason: "diverged" },
	});
});

test("a candidate equal to the published tip has nothing to judge", async (t) => {
	const { root, base } = await fixture(t);
	assert.deepEqual(verdict(judged(root, base, [])), { target: base, blocked: undefined });
});
