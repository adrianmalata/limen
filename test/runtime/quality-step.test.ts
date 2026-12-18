// src/runtime/quality-step.ts on fixture projects: the seat sweep's quality step, which leaves the coordinator the
// project's wake `quality` once `qualityLandings` closing commits follow the newest findings file on main while the
// quality module is on (G1.13, A-071, R-079 Change 3).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { projectWakes } from "../../src/project/project-wake.ts";
import { qualityStep } from "../../src/runtime/quality-step.ts";
import { git, repository, republish, testCopyRoot, writeLimits } from "../test-project.ts";

/** The limits of a project whose owner switched the quality module on and set nothing else of it. */
const QUALITY_ON = { modules: { quality: true } } as const;

/**
 * A Git repository with one commit whose published copy holds a limits file of `limits`, the quality module on by
 * default; its root. With `published` false it has no copy, as a project before its first publication.
 */
async function project(
	t: TestContext,
	limits: Readonly<Record<string, unknown>> = QUALITY_ON,
	published = true,
): Promise<string> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-quality-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	const copies = await testCopyRoot(t);
	await repository(root);
	await writeLimits(root, limits);
	if (published) {
		await republish(root, copies);
	}
	return root;
}

/**
 * A findings file `name` under `spec/quality/`, added on the branch checked out in the project at `root` in a commit of
 * its own, dated at the ISO time `at` when given.
 */
async function findings(root: string, name: string, at?: string): Promise<void> {
	await mkdir(join(root, "spec", "quality"), { recursive: true });
	await writeFile(join(root, "spec", "quality", name), "Findings of a quality pass.\n");
	git(root, "add", `spec/quality/${name}`);
	const dates = at === undefined ? {} : { GIT_AUTHOR_DATE: at, GIT_COMMITTER_DATE: at };
	execFileSync("git", ["commit", "-q", "-m", `Add the quality findings ${name}`], {
		cwd: root,
		env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", ...dates },
	});
}

/** A commit date older than every other commit of a test. */
const LONG_AGO = "2001-01-01T12:00:00+00:00";

/** The ticket number of the `n`th landing of a test: F101, F102, … */
const code = (n: number) => `F${100 + n}`;

/**
 * `count` closing commits of `limen land` on main of the project at `root`, the `from`th landing of the test first, each
 * of a ticket of its own; their full ids, oldest first.
 */
function lands(root: string, count: number, from = 1): string[] {
	const made: string[] = [];
	for (let n = from; n < from + count; n += 1) {
		git(root, "commit", "-q", "--allow-empty", "-m", `Close ${code(n)}: landed by 2026-12-09-worker-${n}`);
		made.push(git(root, "rev-parse", "HEAD"));
	}
	return made;
}

/** The sweep's output that the step writes into, as lines. */
function output(): {
	readonly lines: string[];
	readonly out: { line: (text: string) => void; diagnostic: () => void };
} {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

/** The project's wakes, each as `<kind> <key>`. */
const wakes = (root: string) => projectWakes(root).wakes.map(({ kind, key }) => `${kind} ${key}`);

// G1.13: the trigger is code. Closing commits before the findings file do not count, and the tenth after it leaves the
// wake, keyed by the window's first closing commit (Decision 4).
test("nine closing commits after a findings file leave no wake, and ten leave one, keyed by the first", async (t) => {
	const root = await project(t);
	lands(root, 3);
	await findings(root, "2026-11.md");
	const [first] = lands(root, 9, 4);
	const { lines, out } = output();
	await qualityStep(root, out);
	const nine = wakes(root);
	lands(root, 1, 13);
	await qualityStep(root, out);
	assert.deepEqual(
		[nine, wakes(root), lines],
		[
			[],
			[`quality ${first}`],
			[
				`10 landings since spec/quality/2026-11.md in ${root}, the limit qualityLandings 10; its coordinator gets the wake quality`,
			],
		],
	);
});

test("an eleventh closing commit leaves no second wake and no second line", async (t) => {
	const root = await project(t);
	const [first] = lands(root, 10);
	const { lines, out } = output();
	await qualityStep(root, out);
	lands(root, 1, 11);
	await qualityStep(root, out);
	assert.deepEqual([wakes(root), lines.length], [[`quality ${first}`], 1]);
});

test("a findings file after the wake starts a new window, whose tenth closing commit leaves a wake keyed by its own first", async (t) => {
	const root = await project(t);
	const [first] = lands(root, 10);
	await qualityStep(root, output().out);
	await findings(root, "2026-12.md");
	const [next] = lands(root, 9, 11);
	await qualityStep(root, output().out);
	const nine = wakes(root);
	lands(root, 1, 20);
	await qualityStep(root, output().out);
	assert.deepEqual([nine, wakes(root).sort()], [[`quality ${first}`], [`quality ${first}`, `quality ${next}`].sort()]);
});

// R-079 Decision 14: the window opens at the findings file newest in main's history, whatever the dates. The note on main
// makes the merge differ from both its parents under spec/quality/, so git's walk follows both, the older-dated last.
test("a findings file merged into main opens the window though its commit is dated before an earlier findings file's", async (t) => {
	const root = await project(t);
	await findings(root, "2026-11.md");
	git(root, "checkout", "-q", "-b", "quality-pass");
	lands(root, 3);
	await findings(root, "2026-12.md", LONG_AGO);
	git(root, "checkout", "-q", "main");
	await writeFile(join(root, "spec", "quality", "2026-11.md"), "Findings of a quality pass, with a note.\n");
	git(root, "commit", "-q", "-am", "Note on the quality findings 2026-11.md");
	git(root, "merge", "-q", "--no-ff", "--no-edit", "-m", "Merge the quality pass", "quality-pass");
	const [first] = lands(root, 10, 4);
	const { lines, out } = output();
	await qualityStep(root, out);
	assert.deepEqual(
		[wakes(root), lines],
		[
			[`quality ${first}`],
			[
				`10 landings since spec/quality/2026-12.md in ${root}, the limit qualityLandings 10; its coordinator gets the wake quality`,
			],
		],
	);
});

test("with the quality module off, ten closing commits leave no wake", async (t) => {
	const root = await project(t, { modules: { quality: false } });
	lands(root, 10);
	await qualityStep(root, output().out);
	assert.deepEqual(wakes(root), []);
});

// Change 1: the owner's qualityLandings of the published limits file replaces the registry's 10.
test("qualityLandings 3 in the limits file leaves the wake at the third closing commit", async (t) => {
	const root = await project(t, { ...QUALITY_ON, qualityLandings: 3 });
	const [first] = lands(root, 2);
	await qualityStep(root, output().out);
	const two = wakes(root);
	lands(root, 1, 3);
	await qualityStep(root, output().out);
	assert.deepEqual([two, wakes(root)], [[], [`quality ${first}`]]);
});

// Decision 3, Fact 5: a closing commit of `limen ticket done` is a landing as a land's is, and a commit of any other
// subject is none.
test("closing commits of limen ticket done count as a land's do, and other commits count for nothing", async (t) => {
	const root = await project(t);
	git(root, "commit", "-q", "--allow-empty", "-m", "Close F201, F202: landed 2026-12-08");
	const first = git(root, "rev-parse", "HEAD");
	git(root, "commit", "-q", "--allow-empty", "-m", "Close F203: landed");
	git(root, "commit", "-q", "--allow-empty", "-m", "Board: generated, old prose printed by limen migrate");
	git(root, "commit", "-q", "--allow-empty", "-m", "Close F204: dropped");
	lands(root, 7);
	await qualityStep(root, output().out);
	const nine = wakes(root);
	git(root, "commit", "-q", "--allow-empty", "-m", "Close F205: landed");
	await qualityStep(root, output().out);
	assert.deepEqual([nine, wakes(root)], [[], [`quality ${first}`]]);
});

// A project with no published copy is skipped, as the seat sweep's checks step skips one, so the step fails no sweep.
test("a project with no published copy gets no wake, and the step does not fail", async (t) => {
	const root = await project(t, QUALITY_ON, false);
	lands(root, 10);
	await qualityStep(root, output().out);
	assert.deepEqual(wakes(root), []);
});
