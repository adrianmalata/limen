// src/job/landing.ts: in a terminal, `limen land` asks its question after the lines the owner reads to decide, and a
// no refuses before the merge; a commit added to the job's branch after the checks is never merged, and a review that
// fails the tip after them ends the land before its merge.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { landJob } from "../../src/job/landing.ts";
import { type CommandText, LimenError } from "../../src/outcome.ts";
import { withEnvironment } from "../environment.ts";
import { editRecord, git, jobDir, jobRecord, landable, lockReleased, plant, spawnJob, waitJob } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

// AC-10 within D-061 (3): the note comes once, with the question, so the wrapper holds no copy of it for the end.
// R-103: the answer comes between the land's checks and its first write, and a no was an untyped refusal.
test("LAND_CANCELLED: in a terminal, land asks after the uncommitted-files note, and a no refuses with the snapshot identical", async (t) => {
	const p = await plant();
	t.after(() => p.cleanup());
	// This land runs in-process, so this process reads the plant's published copy, where its test-line cap is (R-137).
	withEnvironment(t, { LIMEN_COPY_ROOT: p.env.LIMEN_COPY_ROOT ?? "" });
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	await lockReleased(p, id, t.signal);
	await landable(p, id);
	await writeFile(join(p.root, "draft.txt"), "another session drafts\n");
	const held: string[] = [];
	const out: CommandText = { line: (text) => held.push(text), diagnostic: (text) => held.push(text) };
	const questions: string[] = [];
	const ask = async (question: string): Promise<boolean> => {
		questions.push(question);
		return false;
	};
	const again = `limen land ${id}`;
	const request = {
		query: { word: id },
		yes: false,
		keepOpen: false,
		onto: undefined,
		note: undefined,
		again,
		withoutNote: again,
	};
	const before = snapshot(p.root);
	const refused = await landJob(request, p.root, out, ask).then(
		() => undefined,
		(error: unknown) => error,
	);
	const label = jobRecord(p, id)?.label ?? "";
	const target = git(p.root, "branch", "--show-current");
	assert.deepEqual(
		[
			refused instanceof LimenError ? [refused.class, refused.code, refused.next] : refused,
			questions,
			held,
			snapshot(p.root),
		],
		[
			["refused", "LAND_CANCELLED", null],
			[
				`land: 1 uncommitted file in ${p.root} stay untouched; none is in this merge\nLand ${label} onto ${target}? [y/N] `,
			],
			[],
			before,
		],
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
	// The answer comes between the checks and the land's lock, where a late writer in the worktree commits.
	const ask = async (): Promise<boolean> => {
		git(worktree, "commit", "-q", "--allow-empty", "-m", "a commit after the checks");
		return true;
	};
	const again = `limen land ${id}`;
	const request = {
		query: { word: id },
		yes: false,
		keepOpen: false,
		onto: undefined,
		note: undefined,
		again,
		withoutNote: again,
	};
	const before = git(p.root, "rev-parse", "HEAD");
	const failed = await landJob(request, p.root, out, ask).then(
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
	// The answer comes between the checks and the land's lock, where the newest review's end turns it into a FAIL.
	const ask = async (): Promise<boolean> => {
		await editRecord(jobDir(p, reviewer), (record) => ({
			review: {
				verdict: "FAIL",
				sha: record.candidate?.slice(0, 12) ?? "",
				reason: null,
				answers: [],
				findings: [{ weight: "blocking", certainty: "proven", text: "it breaks main", evidence: "README.md:1" }],
			},
		}));
		return true;
	};
	const again = `limen land ${id}`;
	const request = {
		query: { word: id },
		yes: false,
		keepOpen: false,
		onto: undefined,
		note: undefined,
		again,
		withoutNote: again,
	};
	const before = git(p.root, "rev-parse", "HEAD");
	const failed = await landJob(request, p.root, out, ask).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.deepEqual(
		[
			failed instanceof LimenError ? [failed.class, failed.code, failed.next] : failed,
			git(p.root, "rev-parse", "HEAD"),
			jobRecord(p, id)?.landed,
		],
		[["transient", "STATE_CHANGED", again], before, undefined],
	);
});
