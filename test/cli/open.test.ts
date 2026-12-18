// `limen open`: the job's log tab it opens in Herdr and records, and its refusal where Herdr is not available.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, type TestContext, test } from "node:test";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	git,
	type HerdrFake,
	herdrFake,
	jobDir,
	jobFile,
	limen,
	type TestProject,
	testProject,
	writeRecord,
} from "../test-project.ts";

// The tests share one test project, `p`, and the project's fake Herdr (`herdrFake`) beside it.
let p: TestProject;
let fake: HerdrFake;
/** The environment of a run from a coordinator's Herdr pane. */
let env: Record<string, string>;
/** The calls the fake Herdr got whose first two words are `noun` and `verb`. */
const named = (noun: string, verb: string) => fake.calls().filter((args) => args[0] === noun && args[1] === verb);
before(async () => {
	p = await testProject();
	fake = await herdrFake(join(p.parent, "herdr"), { tabs: {} });
	env = {
		LIMEN_HERDR: fake.binary,
		HERDR_ENV: "1",
		HERDR_PANE_ID: "coord:p0",
		HERDR_TAB_ID: "coord:t0",
	};
});
after(() => p.cleanup());

/**
 * A done job of the project `on` (the shared one by default) written by hand, labelled `label`, whose branch and base
 * are main, with no recorded tab.
 */
async function handJob(id: string, label: string, on: TestProject = p): Promise<string> {
	const head = git(on.root, "rev-parse", "HEAD");
	await writeRecord(jobDir(on, id), { state: "done", label, branch: "main", base: head });
	return id;
}

/**
 * A test project of its own for a test that compares snapshots, so they hold its own job alone; removed after the test.
 */
async function quiet(t: TestContext): Promise<TestProject> {
	const own = await testProject();
	t.after(() => own.cleanup());
	return own;
}

// D-096 (2): `limen open` was a read command, though it records the place of the tab it opens.
test("limen open: opens a finished job's log tab in Herdr, records its place, and says so", async () => {
	const id = await handJob("2026-11-25-open-1a2b3c4d", "open me");
	const run = limen(p, ["open", id], { env });
	assert.equal(run.status, 0, run.stderr);
	const tab = jobFile(p, id, "herdr/tab");
	assert.deepEqual(
		[
			outputText(run),
			jobFile(p, id, "herdr/mode"),
			named("tab", "create").some((args) => args.includes("open me · done")),
		],
		["opened open me\n", "log", true],
		tab,
	);
});

// R-103 Decision 23 (b): a close marks a place whose tab it found gone; a new tab recorded there is asked about again.
test("a tab that limen open records removes the mark an earlier close left in its place", async () => {
	const id = await handJob("2026-11-25-reopen-5e6f7a8b", "reopen me");
	await mkdir(join(jobDir(p, id), "herdr"), { recursive: true });
	await writeFile(join(jobDir(p, id), "herdr", "closed"), "t1\n");
	assert.equal(limen(p, ["open", id], { env }).status, 0);
	assert.equal(existsSync(join(jobDir(p, id), "herdr", "closed")), false);
});

test("HERDR_UNAVAILABLE: limen open where Herdr is not available exits 1 and leaves the snapshot identical", async (t) => {
	const own = await quiet(t);
	const id = await handJob("2026-11-25-noherdr-7e8f9a0b", "no herdr", own);
	const before = snapshot(own.root);
	const run = limen(own, ["open", id]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(own.root)],
		[1, { class: "refused", code: "HERDR_UNAVAILABLE", next: null }, before],
		run.stderr,
	);
});
