// src/runtime/checks-step.ts on fixture projects with a fake `gh` on PATH: the seat sweep's read of the check runs of
// the published commit, its record and wake of a failed commit once, with the failed runs' ids (R-196), its waits, its
// interval, its failed reads, and the GitHub text it keeps out of every file and header (R-122 Change 2).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	checkRecordPath,
	checksFolder,
	checksState,
	checksStatePath,
	readCheckRecord,
	readChecksState,
	writeChecksState,
} from "../../src/project/check-records.ts";
import { projectWakeHeader, projectWakes, projectWakesFolder } from "../../src/project/project-wake.ts";
import { copyLayout, repositoryFilePath, treeName } from "../../src/project/published-copy.ts";
import { checksStep } from "../../src/runtime/checks-step.ts";
import { withEnvironment } from "../environment.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";
/** A run's name as a workflow could give it, which no file or header of Limen may hold (Decision 5). */
const NAME = "windows-check-of-the-fixture";
const MINUTE = 60_000;

/** A project with its published copy at `SHA` and its repository file, and the files of its fake `gh`. */
type Fixture = {
	readonly root: string;
	readonly copies: string;
	/** Each call of the fake `gh`, one line of its words each. */
	readonly log: string;
	/** What the fake `gh` prints, unless `failure` is there. */
	readonly answer: string;
	/** When this file is there, the fake `gh` prints it on stderr and exits 1. */
	readonly failure: string;
};

/**
 * The fake `gh`: it logs its words, then exits 1 with the text of `failure` on stderr when that file is there, or else
 * prints the text of `answer`, as `gh api` prints GitHub's JSON.
 */
function fakeGh(log: string, answer: string, failure: string): string {
	return [
		"#!/bin/sh",
		`printf '%s\\n' "$*" >> ${JSON.stringify(log)}`,
		`if [ -f ${JSON.stringify(failure)} ]; then cat ${JSON.stringify(failure)} >&2; exit 1; fi`,
		`exec cat ${JSON.stringify(answer)}`,
		"",
	].join("\n");
}

async function fixture(t: TestContext): Promise<Fixture> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-checks-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const [root, copies, bin] = [join(parent, "repo"), join(parent, "copies"), join(parent, "bin")];
	await Promise.all([mkdir(join(root, ".limen"), { recursive: true }), mkdir(copies), mkdir(bin)]);
	const [log, answer, failure] = [join(parent, "gh.log"), join(parent, "gh.json"), join(parent, "gh.err")];
	await writeFile(join(bin, "gh"), fakeGh(log, answer, failure), { mode: 0o755 });
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, PATH: `${bin}:${process.env.PATH ?? ""}` });
	const layout = copyLayout(root, copies);
	await mkdir(join(copies, treeName(layout, SHA)));
	await symlink(treeName(layout, SHA), layout.link);
	const file = { version: 1, project: "repo", repository: "example/repo" };
	await writeFile(repositoryFilePath(layout.state), `${JSON.stringify(file)}\n`);
	return { root, copies, log, answer, failure };
}

/**
 * GitHub's answer for the runs of `SHA`, each with `NAME`, a title and a URL beside its status and conclusion, its id
 * 1000 plus its index unless it gives one (an `id` of undefined leaves it out), and the commit's count of runs,
 * `total`, all of them by default.
 */
function answerOf(
	runs: ReadonlyArray<{ readonly status: string; readonly conclusion: string | null; readonly id?: unknown }>,
	total = runs.length,
): string {
	return JSON.stringify({
		total_count: total,
		workflow_runs: runs.map((run, index) => ({
			id: 1000 + index,
			name: `${NAME} ${index}`,
			display_title: `${NAME}: a commit message`,
			html_url: `https://github.com/example/repo/actions/runs/${1000 + index}`,
			head_sha: SHA,
			...run,
		})),
	});
}

const FAILED = { status: "completed", conclusion: "failure" } as const;
const PASSED = { status: "completed", conclusion: "success" } as const;
const RUNNING = { status: "in_progress", conclusion: null } as const;

/** The sweep's output that the step writes into, as lines. */
function output(): {
	readonly lines: string[];
	readonly out: { line: (text: string) => void; diagnostic: () => void };
} {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

/** The calls of the fake `gh` so far, as their words. */
async function calls(f: Fixture): Promise<string[]> {
	return existsSync(f.log) ? (await readFile(f.log, "utf8")).trim().split("\n") : [];
}

/** The names in the project's folder of wakes; none when there is none. */
async function wakeNames(root: string): Promise<string[]> {
	return existsSync(projectWakesFolder(root)) ? await readdir(projectWakesFolder(root)) : [];
}

/** The step's state with its time `minutes` back, as after a read that long ago, the rest as it is. */
async function readBack(root: string, minutes: number): Promise<void> {
	const state = readChecksState(root);
	assert.ok(state, "the step wrote no state");
	const earlier = new Date(Date.now() - minutes * MINUTE).toISOString();
	await writeChecksState(root, checksState(state.sha, earlier, state.settled, state.failures));
}

// Change 2: a failure, a time-out and a failed start fail the commit; a cancelled or a passed run does not.
test("R-122: completed check runs of which some failed write the record of the published commit with how many failed", async (t) => {
	const f = await fixture(t);
	const failing = ["failure", "timed_out", "startup_failure"].map((conclusion) => ({
		status: "completed",
		conclusion,
	}));
	await writeFile(f.answer, answerOf([...failing, { status: "completed", conclusion: "cancelled" }, PASSED]));
	await checksStep(f.root, output().out);
	const record = readCheckRecord(f.root, SHA);
	assert.deepEqual([record?.sha, record?.failed], [SHA, 3]);
});

// R-196 Change 1, A-110: the record names the failed runs, so the wake's header names the gh api forms of their logs.
test("R-196: a failed commit's record holds the ids of its failed runs, ascending and once each, and no other run's id", async (t) => {
	const f = await fixture(t);
	const runs = [
		{ ...FAILED, id: 3002 },
		{ ...PASSED, id: 3001 },
		{ status: "completed", conclusion: "timed_out", id: 2999 },
		{ status: "completed", conclusion: "cancelled", id: 3000 },
		{ ...FAILED, id: 3002 },
	];
	await writeFile(f.answer, answerOf(runs));
	await checksStep(f.root, output().out);
	assert.deepEqual(readCheckRecord(f.root, SHA)?.runs, [2999, 3002]);
});

// R-196 Change 1, T-27 (2): a run's id reaches the record and the header, so one that is no positive safe integer is
// damaged data, as a bad status is.
test("R-196: a run whose id is missing or no positive safe integer fails the read as damaged data and leaves no record", async (t) => {
	const f = await fixture(t);
	const lines: string[] = [];
	for (const id of [undefined, "1000", 0, 2 ** 53]) {
		await writeFile(f.answer, answerOf([{ ...FAILED, id }]));
		const read = output();
		await checksStep(f.root, read.out);
		lines.push(...read.lines);
		await readBack(f.root, 5);
	}
	const refused = ": workflow_runs.0.id: expected an integer of at least 1, got ";
	assert.deepEqual(
		[
			lines.map((line) => line.startsWith("could not read the check runs of ") && line.includes(refused)),
			existsSync(checkRecordPath(f.root, SHA)),
			await wakeNames(f.root),
			readChecksState(f.root)?.failures?.reads,
		],
		[[true, true, true, true], false, [], 4],
	);
});

test("R-122: a failed commit leaves its coordinator one project's wake check for that commit, and says so", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED, PASSED]));
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[projectWakes(f.root).wakes.map(({ kind, key }) => `${kind} ${key}`), lines],
		[
			[`check ${SHA}`],
			[
				`1 of 2 check runs failed on the published commit ${SHA.slice(0, 12)} of ${f.root}; its coordinator gets the wake check`,
			],
		],
	);
});

// T-28 (3): read again, the step writes neither a second record nor a second wake.
test("R-122: a failed commit read again after its state was removed keeps its one record and its one wake", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED]));
	await checksStep(f.root, output().out);
	const first = await readFile(checkRecordPath(f.root, SHA), "utf8");
	await rm(checksStatePath(f.root));
	await checksStep(f.root, output().out);
	assert.deepEqual(
		[(await calls(f)).length, await readFile(checkRecordPath(f.root, SHA), "utf8"), await wakeNames(f.root)],
		[2, first, [`check-${SHA.slice(0, 12)}`]],
	);
});

test("R-122: a settled failed commit is not read again by a second sweep, which adds no record and no wake", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED]));
	await checksStep(f.root, output().out);
	await readBack(f.root, 10);
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[(await calls(f)).length, await readdir(checksFolder(f.root)), await wakeNames(f.root), lines],
		[1, [SHA, "last-read"].sort(), [`check-${SHA.slice(0, 12)}`], []],
	);
});

test("R-122: a commit whose check run has not completed waits: no record, no wake, unsettled, and a line", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED, RUNNING]));
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[existsSync(checkRecordPath(f.root, SHA)), await wakeNames(f.root), readChecksState(f.root)?.settled, lines],
		[
			false,
			[],
			false,
			[
				`the published commit ${SHA.slice(0, 12)} of ${f.root} has 1 of 2 check runs not completed; the sweep reads them again in 5 minutes`,
			],
		],
	);
});

test("R-122: a commit with no check run yet waits: no record, no wake, unsettled, and a line", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([]));
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[existsSync(checkRecordPath(f.root, SHA)), await wakeNames(f.root), readChecksState(f.root)?.settled, lines],
		[
			false,
			[],
			false,
			[
				`the published commit ${SHA.slice(0, 12)} of ${f.root} has no check run yet; the sweep reads them again in 5 minutes`,
			],
		],
	);
});

test("R-122: a commit whose check runs all passed writes no record and no wake, and is not read again", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([PASSED, PASSED]));
	const { lines, out } = output();
	await checksStep(f.root, out);
	await readBack(f.root, 10);
	await checksStep(f.root, out);
	assert.deepEqual(
		[(await calls(f)).length, existsSync(checkRecordPath(f.root, SHA)), await wakeNames(f.root), lines],
		[1, false, [], [`the 2 check runs of the published commit ${SHA.slice(0, 12)} of ${f.root} passed`]],
	);
});

// Decision 3: the sweep runs every minute, and GitHub is asked at most every 5 minutes per project.
test("R-122: within 5 minutes of a read the step asks GitHub nothing, and after them it asks again", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([RUNNING]));
	await checksStep(f.root, output().out);
	await checksStep(f.root, output().out);
	const within = (await calls(f)).length;
	await readBack(f.root, 5);
	await checksStep(f.root, output().out);
	assert.deepEqual([within, (await calls(f)).length], [1, 2]);
});

// Decision 7: a failed read is no failure of the sweep; it is named and counted, and nothing else changes.
test("R-122: a failed call of gh is a line naming its message and its count, and writes no record and no wake", async (t) => {
	const f = await fixture(t);
	await writeFile(f.failure, "gh: Not Found (HTTP 404)\n");
	const { lines, out } = output();
	await checksStep(f.root, out);
	const state = readChecksState(f.root);
	assert.deepEqual(
		[lines, state?.failures, state?.settled, existsSync(checkRecordPath(f.root, SHA)), await wakeNames(f.root)],
		[
			[
				`could not read the check runs of the published commit ${SHA.slice(0, 12)} of ${f.root}: gh api exited with 1: gh: Not Found (HTTP 404); 1 failed read in a row since ${state?.at}`,
			],
			{ reads: 1, since: state?.at },
			false,
			false,
			[],
		],
	);
});

// T-10: gh's own words go into the sweep's line, so a longer last line of them keeps its start.
test("a failed call of gh keeps the first 200 characters of the last line of its message", async (t) => {
	const f = await fixture(t);
	const said = `gh: ${"w".repeat(250)}`;
	await writeFile(f.failure, `${said}\n`);
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.equal(lines[0]?.includes(`: gh api exited with 1: ${said.slice(0, 200)}; 1 failed read`), true, lines[0]);
});

test("R-122: failed reads in a row count on from the first one's time, and a read that succeeds ends the count", async (t) => {
	const f = await fixture(t);
	await writeFile(f.failure, "gh: Bad credentials (HTTP 401)\n");
	await checksStep(f.root, output().out);
	const since = readChecksState(f.root)?.failures?.since;
	await readBack(f.root, 5);
	await checksStep(f.root, output().out);
	const second = readChecksState(f.root)?.failures;
	await rm(f.failure);
	await writeFile(f.answer, answerOf([RUNNING]));
	await readBack(f.root, 5);
	await checksStep(f.root, output().out);
	assert.deepEqual([second, readChecksState(f.root)?.failures], [{ reads: 2, since }, null]);
});

// Change 2: the Actions API of the repository root's entry names, for the copy's commit alone (Decision 8).
test("R-122: the step lists the workflow runs of the copy's commit in the repository file's repository through gh api", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([RUNNING]));
	await checksStep(f.root, output().out);
	assert.deepEqual(await calls(f), [`api /repos/example/repo/actions/runs?head_sha=${SHA}&per_page=100`]);
});

test("R-122: a project with no repository file beside its copy is not read and gets no state", async (t) => {
	const f = await fixture(t);
	await rm(repositoryFilePath(copyLayout(f.root, f.copies).state));
	await writeFile(f.answer, answerOf([FAILED]));
	await checksStep(f.root, output().out);
	assert.deepEqual([await calls(f), existsSync(checksFolder(f.root))], [[], false]);
});

// Decision 5, z. 15: GitHub's answer is data; only the statuses, the conclusions and the ids are read from it. The
// header's `gh api` paths are Limen's, built from the repository file and a validated id (R-196), so the check looks
// for the run's URL as GitHub gives it.
test("R-122: no run name, title or URL of GitHub's answer reaches the record, the state, the wake or its header", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED]));
	await checksStep(f.root, output().out);
	const [wake] = projectWakes(f.root).wakes;
	assert.ok(wake, "the step left no wake");
	const texts = [
		await readFile(checkRecordPath(f.root, SHA), "utf8"),
		await readFile(checksStatePath(f.root), "utf8"),
		await readFile(join(wake.folder, "wake"), "utf8"),
		projectWakeHeader(f.root, wake) ?? "",
	];
	assert.deepEqual(
		texts.filter((text) => text.includes(NAME) || text.includes("github.com/example/repo/actions/runs/")),
		[],
	);
});

// Decision 6: the alerts' account reads the folder and its files by their own modes.
test("R-122: the folder of the checks is made 0755 and its files 0644 whatever the umask", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([FAILED]));
	const earlier = process.umask(0o077);
	t.after(() => process.umask(earlier));
	await checksStep(f.root, output().out);
	process.umask(earlier);
	const modes = await Promise.all(
		[checksFolder(f.root), checkRecordPath(f.root, SHA), checksStatePath(f.root)].map(
			async (path) => (await stat(path)).mode & 0o777,
		),
	);
	assert.deepEqual(modes, [0o755, 0o644, 0o644]);
});

// A commit with more runs than one page lists would pass on the runs it shows; it fails the read instead (T-01).
test("R-122: a commit with more runs than gh listed fails the read, naming both counts", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf([PASSED], 150));
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[lines.map((line) => line.includes("gh api listed 1 of the commit's 150 runs")), readChecksState(f.root)?.settled],
		[[true], false],
	);
});

// R-196 Change 2: a record holds the ids of at most one page of runs, so an answer that lists more fails the read
// rather than write a record that does not read (T-10).
test("R-196: an answer that lists more runs than one page holds fails the read and leaves no record", async (t) => {
	const f = await fixture(t);
	await writeFile(f.answer, answerOf(Array.from({ length: 101 }, () => FAILED)));
	const { lines, out } = output();
	await checksStep(f.root, out);
	assert.deepEqual(
		[
			lines.map((line) => line.includes("gh api listed 101 runs, more than its page of 100")),
			existsSync(checkRecordPath(f.root, SHA)),
		],
		[[true], false],
	);
});

test("BAD_DATA: a state of the step that does not read fails it, naming the file and its removal, and gh is not called", async (t) => {
	const f = await fixture(t);
	await mkdir(checksFolder(f.root));
	await writeFile(checksStatePath(f.root), "not json\n");
	await assert.rejects(
		checksStep(f.root, output().out),
		(error) =>
			error instanceof LimenError &&
			error.code === "BAD_DATA" &&
			error.message.startsWith(checksStatePath(f.root)) &&
			error.message.endsWith("; remove it, and the next sweep reads the check runs of the published commit again"),
	);
	assert.deepEqual(await calls(f), []);
});
