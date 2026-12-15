// src/integrations/github-review.ts: matchedGithubJob, which finds the job of a GitHub claim among a project's jobs.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	type GithubClaim,
	githubBranch,
	githubMarker,
	matchedGithubJob,
} from "../../src/integrations/github-review.ts";
import { HOSTED_FILES, writeFiles, writeRecord } from "../plant.ts";

test("matchedGithubJob matches a GitHub job without a hosted file and an old hosted one, and refuses another shape", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-github-review-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const claim = (id: number): GithubClaim => ({
		repo: "acme/widget",
		id,
		pr: 4,
		actor: "alice",
		url: "u",
		base: "a".repeat(40),
		baseRef: "main",
		head: "b".repeat(40),
	});
	const [work, review, other] = [claim(104), claim(105), claim(106)];
	const jobs = join(root, ".limen/jobs");
	await writeRecord(join(jobs, "work"), {
		state: "running",
		role: "worker",
		branch: githubBranch(work),
		base: "c".repeat(40),
	});
	await writeFiles(join(jobs, "work"), { "task.md": `${githubMarker(work)}\nCoordinator task: Fix it\n` });
	await writeRecord(join(jobs, "old-review"), {
		state: "done",
		role: "reviewer",
		branch: githubBranch(review),
		candidate: review.head ?? null,
		base: review.base ?? null,
	});
	await writeFiles(join(jobs, "old-review"), { ...HOSTED_FILES, "task.md": `${githubMarker(review)}\nReview PR #4\n` });
	await writeRecord(join(jobs, "other"), { state: "done", branch: "main" });
	await writeFiles(join(jobs, "other"), { "task.md": `${githubMarker(other)}\n` });
	assert.deepEqual(await matchedGithubJob(root, work), {
		id: "work",
		branch: githubBranch(work),
		state: "running",
		review: false,
	});
	assert.deepEqual(await matchedGithubJob(root, review), {
		id: "old-review",
		branch: githubBranch(review),
		state: "done",
		review: true,
	});
	await assert.rejects(matchedGithubJob(root, other), {
		code: "GITHUB_CONFLICT",
		message: /^conflicting job other for /,
	});
});
