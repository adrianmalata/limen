// `limen diff`: the job's change it opens in a Herdr tab that runs Hunk, or the git command it names without Herdr.
import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, type TestContext, test } from "node:test";
import { outputText } from "../final-line.ts";
import { git, type HerdrFake, herdrFake, jobDir, jobFile, limen, type Plant, plant, writeRecord } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

// The tests share one plant, `p`, and the plant's fake Herdr (`herdrFake`) beside it, whose binary stands in for Hunk.
let p: Plant;
/** The folder of the plant's fake Herdr. */
let herdr: string;
let fake: HerdrFake;
/** The environment of a run from a coordinator's Herdr pane. */
let env: Record<string, string>;
/** The calls the fake Herdr got whose first two words are `noun` and `verb`. */
const named = (noun: string, verb: string) => fake.calls().filter((args) => args[0] === noun && args[1] === verb);
before(async () => {
	p = await plant();
	herdr = join(p.parent, "herdr");
	fake = await herdrFake(herdr, { tabs: {} });
	env = {
		LIMEN_HERDR: fake.binary,
		HERDR_ENV: "1",
		HERDR_PANE_ID: "coord:p0",
		HERDR_TAB_ID: "coord:t0",
	};
});
after(() => p.cleanup());

/**
 * A done job of the plant `on` (the shared one by default) written by hand, labelled `label`, whose branch and base are
 * main, with no recorded tab.
 */
async function handJob(id: string, label: string, on: Plant = p): Promise<string> {
	const head = git(on.root, "rev-parse", "HEAD");
	await writeRecord(jobDir(on, id), { state: "done", label, branch: "main", base: head });
	return id;
}

/** A plant of its own for a test that compares snapshots, so they hold its own job alone; removed after the test. */
async function quiet(t: TestContext): Promise<Plant> {
	const own = await plant();
	t.after(() => own.cleanup());
	return own;
}

// D-096 (2): `limen diff` in Herdr opens a tab and records its place, so it is a change command.
test("limen diff: in Herdr opens the job's diff in a tab that runs Hunk, records its place, and says so", async () => {
	const id = await handJob("2026-11-25-diff-9c0d1e2f", "diff me");
	const run = limen(p, ["diff", id], { env: { ...env, LIMEN_HUNK: join(herdr, "herdr") } });
	assert.equal(run.status, 0, run.stderr);
	const pane = jobFile(p, id, "herdr/diff/pane");
	assert.deepEqual(
		[
			outputText(run),
			jobFile(p, id, "herdr/diff/mode"),
			named("pane", "run").some((args) => args[2] === pane && args[3] === join(herdr, "herdr")),
		],
		["opened diff me diff\n", "diff", true],
	);
});

// D-096 (2): without Herdr, `limen diff` still names the git command that shows the change, and writes nothing.
test("limen diff without Herdr or a terminal names the git command that shows the change and writes nothing", async (t) => {
	const own = await quiet(t);
	const id = await handJob("2026-11-25-plain-3a4b5c6d", "plain diff", own);
	const before = snapshot(own.root);
	const run = limen(own, ["diff", id], { env: { LIMEN_HUNK: join(herdr, "herdr") } });
	const base = git(own.root, "rev-parse", "HEAD");
	assert.deepEqual(
		[run.status, outputText(run), snapshot(own.root)],
		[0, `git diff ${base}...main\n`, before],
		run.stderr,
	);
});
