// src/job/filing.ts: Limen files a done review's verdict on main (A-035, R-070): the filing its end writes, the commit
// of `limen file-review` with the file it adds, a second review of one round, a run again, a try that committed and
// recorded nothing, a checkout that is not on main, and the ends that get no filing.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { emptyRecord, type JobRecord } from "../../src/job/record.ts";
import type { Review } from "../../src/job/verdict.ts";
import { judgeTips } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	editRecord,
	git,
	jobDir,
	jobRecord,
	LOST_FILER,
	limen,
	type Plant,
	plant,
	reviewReply,
	reviewToFile,
	spawnJob,
	TICKET,
	waitJob,
} from "../plant.ts";

/** The folder of the plant's ticket F001, where its reviews are filed. */
const FOLDER = "spec/features/active/F001-demo";
const FIRST = "2026-12-07-review-1a2b3c4d";
const SECOND = "2026-12-07-review-5e6f7a8b";

/** A fresh plant, removed after the test. */
async function fresh(t: TestContext): Promise<Plant> {
	const p = await plant();
	t.after(() => p.cleanup());
	return p;
}

/** The text a filing of the review `id` of F001 at round `round` holds: the header from its record, then its reply. */
function filedText(id: string, candidate: string, verdict: "PASS" | "FAIL", round = 1): string {
	const answers = verdict === "PASS" ? ["- AC-1: met", "- AC-tests: met"] : ["- AC-1: not met", "- AC-tests: met"];
	const reply = reviewReply(verdict, candidate)
		.split("\n")
		.map((line) => line.trimEnd())
		.join("\n")
		.trimEnd();
	const header = [
		`# Review ${round} of F001`,
		"",
		`- Job: ${id}`,
		`- Candidate: ${candidate}`,
		`- Verdict: ${verdict}`,
	];
	return `${[...header, ...answers, "", reply].join("\n")}\n`;
}

/** The subject, the trailer and the paths of the commit `commit` of the plant, and its parents. */
function commitOf(p: Plant, commit: string) {
	return {
		subject: git(p.root, "log", "-1", "--format=%s", commit),
		trailer: git(p.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)", commit),
		paths: git(p.root, "diff-tree", "--no-commit-id", "--name-only", "-r", commit).split("\n"),
		parents: git(p.root, "rev-list", "--parents", "-n", "1", commit).split(" ").slice(1),
	};
}

// A-035, R-070 Change 2: the verdict lived only in the reviewer's result; Limen now files it on main at the end.
test("limen file-review: a reviewer of F001 that ends done with a PASS gets a pending filing in its terminal record, and its runner commits review-1.md on main", async (t) => {
	const p = await fresh(t);
	const worker = spawnJob(p, `commit\nsay done\nTicket: ${TICKET}`);
	assert.equal(waitJob(p, worker), "done");
	const branch = jobRecord(p, worker)?.branch ?? "";
	const candidate = git(p.root, "rev-parse", branch);
	const before = git(p.root, "rev-parse", "main");
	const reply = `PASS ${candidate.slice(0, 12)}\\nAC-1: met: the plant holds its one ticket  \\nAC-tests: met: no test changed`;
	const review = spawnJob(p, `finish ${reply}`, ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	const claimed: JobRecord = JSON.parse(readFileSync(join(jobDir(p, review), "terminal"), "utf8"));
	const filing = jobRecord(p, review)?.filing;
	const main = git(p.root, "rev-parse", "main");
	const path = `${FOLDER}/review-1.md`;
	const tips = {
		git: repositoryReader(p.root),
		base: before,
		candidate: main,
		markers: [],
		held: [],
		ownerChanges: [],
	};
	const expected = [
		"# Review 1 of F001",
		"",
		`- Job: ${review}`,
		`- Candidate: ${candidate}`,
		"- Verdict: PASS",
		"- AC-1: met",
		"- AC-tests: met",
		"",
		`PASS ${candidate.slice(0, 12)}`,
		"AC-1: met: the plant holds its one ticket",
		"AC-tests: met: no test changed",
	];
	assert.deepEqual(
		{
			pending: [claimed.filing?.outcome, claimed.filing?.runner.starts],
			filed: filing?.outcome === "filed" && [filing.path, filing.commit, filing.runner.unit],
			commit: commitOf(p, main),
			text: git(p.root, "show", `main:${path}`),
			checkout: readFileSync(join(p.root, path), "utf8"),
			status: git(p.root, "status", "--porcelain", "--", "spec"),
			covered: judgeTips(tips).covered.get(main),
		},
		{
			pending: ["pending", 1],
			filed: [path, main, claimed.filing?.runner.unit],
			commit: {
				subject: `Review F001: PASS by ${review}`,
				trailer: "file-review F001",
				paths: [path],
				parents: [before],
			},
			text: expected.join("\n"),
			checkout: `${expected.join("\n")}\n`,
			status: "",
			covered: "command",
		},
	);
});

// R-070 Decision 1: two reviewers of one ticket spawned before either has a verdict share a round, and neither
// verdict may be lost, so the one filed second takes its job's token.
test("a second review of the same round, filed after the first, is filed as review-<round>-<token>.md", async (t) => {
	const p = await fresh(t);
	const candidate = await reviewToFile(p, FIRST);
	await reviewToFile(p, SECOND, { verdict: "FAIL" });
	const first = limen(p, ["file-review", FIRST]);
	const second = limen(p, ["file-review", SECOND]);
	const main = git(p.root, "rev-parse", "main");
	const path = `${FOLDER}/review-1-5e6f7a8b.md`;
	assert.deepEqual(
		{
			statuses: [first.status, second.status],
			paths: [FIRST, SECOND].map((id) => {
				const filing = jobRecord(p, id)?.filing;
				return filing?.outcome === "filed" ? filing.path : filing?.outcome;
			}),
			subject: commitOf(p, main).subject,
			text: git(p.root, "show", `main:${path}`),
			said: outputText(second).trimEnd(),
		},
		{
			statuses: [0, 0],
			paths: [`${FOLDER}/review-1.md`, path],
			subject: `Review F001: FAIL by ${SECOND}`,
			text: filedText(SECOND, candidate, "FAIL").trimEnd(),
			said: `filed ${path} of job ${SECOND} in ${main.slice(0, 12)}`,
		},
		`${first.stderr}${second.stderr}`,
	);
});

// T-02: a run with nothing to do says so and exits 0, as the sweep's runner finds after a runner it replaced.
test("a run of limen file-review again after its review is filed says there is nothing to file, exits 0 and commits nothing", async (t) => {
	const p = await fresh(t);
	await reviewToFile(p, FIRST);
	assert.equal(limen(p, ["file-review", FIRST]).status, 0);
	const main = git(p.root, "rev-parse", "main");
	const again = limen(p, ["file-review", FIRST]);
	assert.deepEqual(
		[again.status, outputText(again).trimEnd(), readOutcome(again), git(p.root, "rev-parse", "main")],
		[
			0,
			`nothing to file: job ${FIRST} filed ${FOLDER}/review-1.md in ${main.slice(0, 12)}`,
			{ class: "ok", code: null, next: null },
			main,
		],
		again.stderr,
	);
});

// T-38 (3): a try that committed and then failed before it recorded anything is finished by the next try, which finds
// its file by the job the header names and makes no second commit.
test("a try after one that committed the file and recorded nothing records filed from that file and commits nothing", async (t) => {
	const p = await fresh(t);
	await reviewToFile(p, FIRST);
	assert.equal(limen(p, ["file-review", FIRST]).status, 0);
	const main = git(p.root, "rev-parse", "main");
	const at = new Date().toISOString();
	await editRecord(jobDir(p, FIRST), () => ({
		filing: { outcome: "pending", reason: null, runner: { unit: LOST_FILER, starts: 1, at } },
	}));
	const run = limen(p, ["file-review", FIRST]);
	const filing = jobRecord(p, FIRST)?.filing;
	assert.deepEqual(
		[
			run.status,
			outputText(run).trimEnd(),
			filing?.outcome === "filed" && [filing.path, filing.commit],
			git(p.root, "rev-parse", "main"),
		],
		[
			0,
			`filed ${FOLDER}/review-1.md of job ${FIRST}, which ${main.slice(0, 12)} committed already`,
			[`${FOLDER}/review-1.md`, main],
			main,
		],
		run.stderr,
	);
});

/** The parts of a failed try of the filing of `id`: its exit, its code, main, and the reason on its filing. */
function failedTry(p: Plant, id: string) {
	const run = limen(p, ["file-review", id]);
	const filing = jobRecord(p, id)?.filing;
	return {
		status: run.status,
		code: readOutcome(run).code,
		main: git(p.root, "rev-parse", "main"),
		filing: [filing?.outcome, filing?.outcome === "pending" ? filing.reason : undefined],
		logged: readFileSync(join(jobDir(p, id), "log"), "utf8").includes("the review was not filed: "),
	};
}

// R-070 Decision 4, R-134 Decision 7: a move of main moves the branch HEAD names, so the filer refuses another branch
// and a merge in progress, as the sweep's movers do, and the sweep tries again.
test("FILING_NOT_ON_MAIN: a checkout on another branch, or with a merge in progress, moves nothing and leaves the filing pending with that reason", async (t) => {
	const p = await fresh(t);
	await reviewToFile(p, FIRST);
	const main = git(p.root, "rev-parse", "main");
	git(p.root, "checkout", "-q", "-b", "elsewhere");
	const branch = failedTry(p, FIRST);
	git(p.root, "checkout", "-q", "main");
	writeFileSync(join(p.root, ".git", "MERGE_HEAD"), `${main}\n`);
	const merge = failedTry(p, FIRST);
	const reason = (part: string) =>
		`the review of job ${FIRST} waits: ${part}, and its filing commits on main in this checkout; check out main and end the merge there (FILING_NOT_ON_MAIN)`;
	assert.deepEqual(
		[branch, merge, git(p.root, "rev-parse", "elsewhere")],
		[
			{
				status: 4,
				code: "FILING_NOT_ON_MAIN",
				main,
				filing: ["pending", reason(`HEAD of ${p.root} is refs/heads/elsewhere, not refs/heads/main`)],
				logged: true,
			},
			{
				status: 4,
				code: "FILING_NOT_ON_MAIN",
				main,
				filing: ["pending", reason(`a merge is in progress in ${p.root} (MERGE_HEAD)`)],
				logged: true,
			},
			main,
		],
	);
});

/** A done reviewer's record of the ticket F001's round 1 whose review is `review`, with `fields`. */
function ended(review: Review, fields: Partial<JobRecord> = {}): JobRecord {
	const record = { ...emptyRecord("2026-12-07-review-9a8b7c6d"), state: "done", role: "reviewer" } as const;
	return { ...record, ticket: TICKET, round: 1, review, ...fields };
}

const PASSED: Review = { verdict: "PASS", sha: "0123456", reason: null, answers: [], findings: [] };

// R-070 Change 2, D-079: only a review with a verdict on a ticket's round is filed; a record from before R-069 holds
// no round, and its coordinator filed it by hand.
test("a reviewer whose reply gives no verdict, whose record has no ticket or no round, and a worker get no filing", async () => {
	// Imported here, so that the file's other tests run on a tree that has no such module, and fail by what they check.
	const { dueFiling } = await import("../../src/job/filing.ts");
	const none: Review = {
		verdict: null,
		sha: null,
		reason: "line 1 is not PASS <sha> or FAIL <sha>",
		answers: [],
		findings: [],
	};
	const due = dueFiling(ended(PASSED));
	const { ticket: _ticket, ...noTicket } = ended(PASSED);
	const { round: _round, ...noRound } = ended(PASSED);
	assert.deepEqual(
		{
			due: due?.outcome === "pending" && [due.reason, due.runner.starts, due.runner.unit.endsWith(".scope")],
			none: [
				dueFiling(ended(none)),
				dueFiling(noTicket),
				dueFiling(noRound),
				dueFiling(ended(PASSED, { role: "worker" })),
				dueFiling(ended(PASSED, { state: "failed" })),
			],
		},
		{ due: [null, 1, true], none: [undefined, undefined, undefined, undefined, undefined] },
	);
});
