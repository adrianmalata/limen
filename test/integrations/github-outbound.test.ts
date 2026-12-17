// src/integrations/github-outbound.ts: how much of a job's result or log a terminal comment on GitHub carries (T-10),
// and how a pass reads the repository's visibility (A-026).
import assert from "node:assert/strict";
import test from "node:test";
import { readVisibility, terminalComment } from "../../src/integrations/github-outbound.ts";
import type { GithubClaim } from "../../src/integrations/github-review.ts";

/** Claim 104 on pull request 7, a task's request. */
const CLAIM = {
	repo: "acme/widget",
	id: 104,
	pr: 7,
	actor: "alice",
	url: "https://github.com/acme/widget/pull/7#issuecomment-104",
	base: "a".repeat(40),
	baseRef: "main",
	head: "b".repeat(40),
} satisfies GithubClaim;
/** The finished work job of claim 104. */
const JOB = { id: "2026-11-20-pr-7-task-1a2b3c4d", state: "done", branch: "limen/github-pr-7-104", review: false };
/** A repository GitHub says is private, where a terminal comment carries the job's evidence. */
const PRIVATE = { private: true };

/** The text in the fenced block of a terminal comment: the evidence it carries. */
function fenced(comment: string): string | undefined {
	return /```text\n([\s\S]*?)\n```/.exec(comment)?.[1];
}

test("a terminal comment in a private repository carries the first 1600 characters of the job's result", () => {
	const result = `${"r".repeat(1600)}LEFT-OUT`;
	assert.equal(fenced(terminalComment(CLAIM, JOB, { result, log: "" }, PRIVATE)), "r".repeat(1600));
});

test("a terminal comment of a job with no result carries the last 10 lines of its log", () => {
	const lines = Array.from({ length: 12 }, (_, index) => `log line ${index + 1}`);
	assert.equal(
		fenced(terminalComment(CLAIM, JOB, { result: "", log: `${lines.join("\n")}\n` }, PRIVATE)),
		lines.slice(2).join("\n"),
	);
});

// T-02: a failure of the visibility's read that is no Limen error is a defect of the code, which ends the pass as
// itself (class 5); the read took it for a repository whose visibility is unknown.
test("readVisibility throws a failure of its read that is no Limen error on, as a defect", async () => {
	const defect = new TypeError("a defect of the read");
	await assert.rejects(
		readVisibility(() => Promise.reject(defect)),
		(error: unknown) => error === defect,
	);
});
