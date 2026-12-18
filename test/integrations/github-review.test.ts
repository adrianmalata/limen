// src/integrations/github-review.ts: matchedGithubJob, which finds the job of a GitHub claim among a project's jobs,
// and readBinding, which reads a project's binding at the boundary.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	bindingPath,
	type GithubClaim,
	githubBranch,
	githubMarker,
	matchedGithubJob,
	readBinding,
} from "../../src/integrations/github-review.ts";
import { HOSTED_FILES, writeFiles, writeRecord } from "../test-project.ts";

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

// T-27 (2), R-229 Decision 1: the binding is data on disk that the poller and the coordinator's commands read, so one
// that does not read is the typed error naming the file and the field, as every other boundary's.
test("BAD_DATA: a binding whose user is no account name reads as the typed error that names the file and the field", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-github-binding-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, ".limen/github"), { recursive: true });
	await writeFile(
		bindingPath(root),
		JSON.stringify({ repo: "acme/widget", user: 7, connectedAt: "2026-11-19T00:00:00Z" }),
	);
	await assert.rejects(readBinding(root), (error: Error & Partial<Record<string, unknown>>) => {
		assert.deepEqual(
			[error.class, error.code, error.file, error.field],
			["environment", "BAD_DATA", bindingPath(root), "user"],
			error.message,
		);
		return true;
	});
});
