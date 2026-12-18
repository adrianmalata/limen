// src/job/landing.ts: a land's prompts and lines, and what changes between its checks and its merge or after it.
import assert from "node:assert/strict";
import { appendFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { type LandInjection, type LandRequest, landJob } from "../../src/job/landing.ts";
import { type CommandText, LimenError } from "../../src/outcome.ts";
import { withEnvironment } from "../environment.ts";
import {
	editRecord,
	git,
	jobDir,
	jobRecord,
	landable,
	spawnJob,
	type TestProject,
	TICKET,
	testProject,
	waitJob,
} from "../test-project.ts";

/** The request of `limen land <id>`, as the command builds it with no flag. */
function request(id: string): LandRequest {
	const again = `limen land ${id}`;
	return { query: { word: id }, keepOpen: false, onto: undefined, note: undefined, again, withoutNote: again };
}

/** Makes this process's stdin a terminal for the test `t`, as a land run by hand in one sees it. */
function inTerminal(t: TestContext): void {
	const own = Object.getOwnPropertyDescriptor(process.stdin, "isTTY");
	Object.defineProperty(process.stdin, "isTTY", { value: true, configurable: true, writable: true });
	t.after(() => {
		if (own === undefined) {
			Reflect.deleteProperty(process.stdin, "isTTY");
		} else {
			Object.defineProperty(process.stdin, "isTTY", own);
		}
	});
}

// A-012, R-185 Change 2: before R-185 land asked `Land <label> onto <target>? [y/N]` in a terminal, after the lines the
// owner read to decide, and a no refused; code decides a land from its conditions, so land behaves the same anywhere.
test("A-012: land in a terminal asks nothing: it prints the uncommitted-files line before its merge and lands", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the project's published copy, where its test-line cap is (R-137).
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	const lines: string[] = [];
	const out: CommandText = { line: (text) => lines.push(text), diagnostic: (text) => lines.push(text) };
	inTerminal(t);
	await landJob(request(id), p.root, out);
	const target = git(p.root, "branch", "--show-current");
	const note = `land: 1 uncommitted file in ${p.root} stay untouched; none is in this merge`;
	assert.deepEqual(
		[
			lines.indexOf(note) >= 0,
			lines.indexOf(note) < lines.indexOf(`landed ${id} onto ${target}`),
			jobRecord(p, id)?.landed?.sha,
		],
		[true, true, git(p.root, "rev-parse", "HEAD~1")],
		lines.join("\n"),
	);
});

// R-055, Decision 9 (R-054 review round 2, note 1): the checks read the branch by name and git merge read it again, so
// a process still writing in a done job's worktree could add a commit between them that no check had read.
test("a commit added to the job's branch after land's checks is not merged: the land ends in STATE_CHANGED and writes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the project's published copy, where its test-line cap is (R-137).
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const worktree = jobRecord(p, id)?.worktree ?? "";
	await landable(p, id);
	const out: CommandText = { line: () => undefined, diagnostic: () => undefined };
	// Between the checks and the land's lock a late writer in the worktree commits.
	const checked = async (): Promise<void> => {
		git(worktree, "commit", "-q", "--allow-empty", "-m", "a commit after the checks");
	};
	const before = git(p.root, "rev-parse", "HEAD");
	const failed = await landJob(request(id), p.root, out, { checked }).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.deepEqual(
		[
			failed instanceof LimenError ? [failed.class, failed.code, failed.next] : failed,
			git(p.root, "rev-parse", "HEAD"),
			jobRecord(p, id)?.landed,
		],
		[["transient", "STATE_CHANGED", `limen land ${id}`], before, undefined],
	);
});

// T-38, R-071 Change 2: land's conditions read the records through its validate's view and hold the reading, so a
// review that fails the tip between the checks and the land's lock leaves no PASS to merge on.
test("a review that fails the tip after land's checks ends the land in STATE_CHANGED before its merge and writes nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the project's published copy, where its test-line cap is (R-137).
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const reviewer = await landable(p, id);
	const out: CommandText = { line: () => undefined, diagnostic: () => undefined };
	// Between the checks and the land's lock the newest review's end turns it into a FAIL.
	const checked = async (): Promise<void> => {
		await editRecord(jobDir(p, reviewer), (record) => ({
			review: {
				verdict: "FAIL",
				sha: record.candidate?.slice(0, 12) ?? "",
				reason: null,
				answers: [],
				findings: [{ weight: "blocking", certainty: "proven", text: "it breaks main", evidence: "README.md:1" }],
			},
		}));
	};
	const before = git(p.root, "rev-parse", "HEAD");
	const failed = await landJob(request(id), p.root, out, { checked }).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.deepEqual(
		[
			failed instanceof LimenError ? [failed.class, failed.code, failed.next] : failed,
			git(p.root, "rev-parse", "HEAD"),
			jobRecord(p, id)?.landed,
		],
		[["transient", "STATE_CHANGED", `limen land ${id}`], before, undefined],
	);
});

/**
 * A done job of the project, landable, whose land runs in this process with the project's published copy, where its
 * test-line cap is (R-137), once the runner of its criteria released the job's lock, as `waitJob` waits.
 */
async function landableJob(p: TestProject, t: TestContext): Promise<string> {
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	return id;
}

/** The land of the job `id` with `inject`, quiet: undefined when it lands, else what it threw. */
function failedLand(p: TestProject, id: string, inject: LandInjection): Promise<unknown> {
	const out: CommandText = { line: () => undefined, diagnostic: () => undefined };
	return landJob(request(id), p.root, out, inject).then(
		() => undefined,
		(error: unknown) => error,
	);
}

/** A failure's class, code and next, or the value itself when it is no LimenError. */
const outcomeOf = (failed: unknown): unknown =>
	failed instanceof LimenError ? [failed.class, failed.code, failed.next] : failed;

// R-187 Change 3, R-134 open point 2: land's merge was git merge in the checkout, which nothing compared with the HEAD
// the checks read, so a commit made on the target after them rode on the land.
test("a commit made on the target after land built its merge and before the target moves ends the land in STATE_CHANGED: nothing merged, no landed marker, and the commit stays the target's tip", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = await landableJob(p, t);
	let hand = "";
	const beforeMove = async (): Promise<void> => {
		await writeFile(join(p.root, "hand.txt"), "by hand\n");
		git(p.root, "add", "hand.txt");
		git(p.root, "commit", "-q", "-m", "a commit on the target while land merges");
		hand = git(p.root, "rev-parse", "HEAD");
	};
	const failed = await failedLand(p, id, { beforeMove });
	assert.deepEqual(
		[outcomeOf(failed), hand === "" ? "the seam did not run" : git(p.root, "rev-parse", "HEAD")],
		[["transient", "STATE_CHANGED", `limen land ${id}`], hand],
	);
	assert.deepEqual([git(p.root, "status", "--porcelain"), jobRecord(p, id)?.landed], ["", undefined]);
});

// R-187 Change 3, R-134 open point 2: the hold step moves the target back off a commit through the one mover of main,
// so a land that merged onto that commit would bring it back.
test("a hold step's move of the target off a commit after land built its merge ends the land in STATE_CHANGED, and the target stays at that commit's parent", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = await landableJob(p, t);
	await writeFile(join(p.root, "held.txt"), "a commit the hold moves off\n");
	git(p.root, "add", "held.txt");
	git(p.root, "commit", "-q", "-m", "a commit the hold moves off");
	const [held, parent] = [git(p.root, "rev-parse", "HEAD"), git(p.root, "rev-parse", "HEAD~1")];
	// As the hold step moves main through the one mover: HEAD back by compare-and-swap, then the checkout after it.
	const beforeMove = async (): Promise<void> => {
		git(p.root, "update-ref", "HEAD", parent, held);
		git(p.root, "read-tree", "-m", "-u", held, parent);
	};
	const failed = await failedLand(p, id, { beforeMove });
	assert.deepEqual(
		[outcomeOf(failed), git(p.root, "rev-parse", "HEAD"), git(p.root, "status", "--porcelain")],
		[["transient", "STATE_CHANGED", `limen land ${id}`], parent, ""],
	);
	assert.equal(jobRecord(p, id)?.landed, undefined);
});

// R-085 Change 5 (R-187 open point 4 (b)): CHECKOUT_BEHIND said "main of <root> moved" whatever branch the land moved,
// so a land onto another checked-out branch named the wrong one.
test("CHECKOUT_BEHIND: a land onto another checked-out branch that the checkout cannot follow names it", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = await landableJob(p, t);
	git(p.root, "checkout", "-q", "-b", "feature");
	const branch = jobRecord(p, id)?.branch ?? "";
	// Another session writes a file the merge brings after the land's checks and before the branch moves.
	const beforeMove = async (): Promise<void> => {
		const [path = ""] = git(p.root, "diff", "--name-only", "HEAD", branch).split("\n");
		await writeFile(join(p.root, path), "another session's text\n");
	};
	const failed = await failedLand(p, id, { beforeMove });
	const message = failed instanceof LimenError ? failed.message : String(failed);
	assert.deepEqual(
		[outcomeOf(failed), message.startsWith(`feature of ${p.root} moved from `)],
		[["environment", "CHECKOUT_BEHIND", `limen land ${id}`], true],
		message,
	);
});

// R-187 Change 4, R-140 open point 3 (b), R-156 open point 2: a STATE_CHANGED of the close's re-read says "so it wrote
// nothing; run it again", which land put after "merged onto main, but its tickets stay active:", so the land said it
// wrote nothing though its merge was written.
test("a close whose held facts change before its lock fails with a message that says the merge onto the target is written and only the close wrote nothing", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const id = await landableJob(p, t);
	const target = git(p.root, "branch", "--show-current");
	const closeChecked = async (): Promise<void> => {
		await appendFile(join(p.root, TICKET), "\nAnother session adds a line.\n");
		git(p.root, "commit", "-q", "-am", "F001: another session edits the ticket");
	};
	const failed = await failedLand(p, id, { closeChecked });
	const message = failed instanceof LimenError ? failed.message : String(failed);
	assert.deepEqual(
		[
			outcomeOf(failed),
			message.includes(`job ${id} merged onto ${target}, and that merge is written; only its close wrote nothing`),
			/so it wrote nothing|the land wrote nothing/.test(message),
			jobRecord(p, id)?.landed !== undefined,
			jobRecord(p, id)?.land?.closed,
		],
		[["transient", "STATE_CHANGED", `limen land ${id}`], true, false, true, undefined],
		message,
	);
});
