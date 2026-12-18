// src/job/continuation.ts: two continuations of one job whose checks both ran before either wrote, and the fixed text
// a continuation is created with (R-220), in a test project in the OS temporary folder, in this process with the
// project's environment.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { type ContinueRequest, checkContinue, continueChecked, startContinue } from "../../src/job/continuation.ts";
import { withEnvironment } from "../environment.ts";
import { jobRecord, spawnJob, type TestProject, testProject, waitJob } from "../test-project.ts";

// D-097 (5) (d), z. 14: the newest record on the worktree is held under the jobs lock, so the continuation that writes
// second finds the first one's record and writes nothing; before, an ordinary job's continuation held no such fact.
test("two continuations of one ordinary job checked before either writes start one job, and the second ends in STATE_CHANGED", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	plainShell(t, p);
	const lines: string[] = [];
	const out = { line: (text: string) => lines.push(text), diagnostic: (text: string) => lines.push(text) };
	const again = `limen continue ${parent} "say again"`;
	const first = await checkContinue({ query: parent, instruction: ["say one"] }, p.root, out, undefined, again);
	const second = await checkContinue({ query: parent, instruction: ["say two"] }, p.root, out, undefined, again);
	const started = await continueChecked(first);
	await assert.rejects(continueChecked(second), { class: "transient", code: "STATE_CHANGED", next: again });
	const id = started.ids?.job ?? "";
	assert.equal(waitJob(p, id), "done");
	const children = readdirSync(join(p.root, ".limen", "jobs")).filter((job) => jobRecord(p, job)?.parent === parent);
	assert.deepEqual(children, [id]);
});

/**
 * The environment of a continuation that this process starts from a plain shell of the project `p`, for the test `t`:
 * the routes of a coordinator's shell stay out, so the wake goes to the parent's origin as from a plain shell.
 */
function plainShell(t: TestContext, p: TestProject): void {
	withEnvironment(t, {
		...p.env,
		PI_SESSION_ID: "",
		HERDR_ENV: "",
		HERDR_PANE_ID: "",
		HERDR_TAB_ID: "",
		LIMEN_JOB: "",
		LIMEN_JOB_ID: "",
		LIMEN_GROUP_ID: "",
	});
}

/** The ended continuation of the job `parent` of the project `p` that `request`'s other fields give, and its id. */
async function continued(p: TestProject, parent: string, request: Partial<ContinueRequest> = {}): Promise<string> {
	const out = { line: () => undefined, diagnostic: () => undefined };
	const started = await startContinue({ query: parent, instruction: ["say next"], ...request }, p.root, out);
	const id = started.ids?.job ?? "";
	assert.equal(waitJob(p, id), "done");
	return id;
}

/** The bytes of the job `id`'s fixed.md in the project `p`, or null when its folder holds none. */
function fixedBytes(p: TestProject, id: string): Buffer | null {
	const path = join(p.root, ".limen", "jobs", id, "fixed.md");
	return existsSync(path) ? readFileSync(path) : null;
}

// R-220: a continued group worker's session holds its parent's packet in the transcript it copies, so the continuation
// carries its parent's fixed text byte for byte, as it carries the context message (A-079), and a compaction gives it
// again; a parent with none, as every job but a group's member, gives none.
test("R-220: a continuation is created with its parent's fixed.md byte for byte, and with none when its parent holds none", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	plainShell(t, p);
	const none = fixedBytes(p, await continued(p, parent));
	writeFileSync(join(p.root, ".limen", "jobs", parent, "fixed.md"), "# Group contract\n\nThe packet.");
	const carried = fixedBytes(p, await continued(p, parent));
	assert.deepEqual([none, carried], [null, fixedBytes(p, parent)]);
});

// R-220 Decision 1: a round's continuation is a job of its own, so the round driver gives its fixed text, its member's
// place and its own round, in place of its parent's, which holds the round before.
test("R-220: a continuation whose caller gives a fixed text holds that text in its fixed.md, not its parent's", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const parent = spawnJob(p, "say first");
	assert.equal(waitJob(p, parent), "done");
	writeFileSync(join(p.root, ".limen", "jobs", parent, "fixed.md"), "The place.\n\nRound 1 of 2: draft.");
	plainShell(t, p);
	const id = await continued(p, parent, { fixed: "The place.\n\nRound 2 of 2: final." });
	assert.equal(fixedBytes(p, id)?.toString("utf8"), "The place.\n\nRound 2 of 2: final.");
});
