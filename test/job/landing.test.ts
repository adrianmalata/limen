// src/job/landing.ts: `limen land` asks nothing, in a terminal or out of it, and prints the lines of its checks before
// its merge; a commit added to the job's branch after the checks is never merged, and a review that fails the tip after
// them ends the land before its merge.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { type LandRequest, landJob } from "../../src/job/landing.ts";
import { type CommandText, LimenError } from "../../src/outcome.ts";
import { withEnvironment } from "../environment.ts";
import { editRecord, git, jobDir, jobRecord, landable, lockReleased, plant, spawnJob, waitJob } from "../plant.ts";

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
	const p = await plant();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the plant's published copy, where its test-line cap is (R-137).
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, t.signal);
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
	const p = await plant();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the plant's published copy, where its test-line cap is (R-137).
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
	const p = await plant();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the plant's published copy, where its test-line cap is (R-137).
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
