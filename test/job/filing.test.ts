// src/job/filing.ts: Limen files a done review's verdict and a research question's reports and judgment on main.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { emptyRecord, type JobRecord, readRecordOf } from "../../src/job/record.ts";
import type { Review } from "../../src/job/verdict.ts";
import { judgeTips } from "../../src/project/coverage-rule.ts";
import { repositoryReader } from "../../src/project/git.ts";
import type { QuestionRecord } from "../../src/research/requests.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	commitWithBoard,
	editRecord,
	fresh,
	git,
	jobDir,
	jobRecord,
	LOST_FILER,
	limen,
	repository,
	reviewReply,
	reviewToFile,
	spawnJob,
	type TestProject,
	TICKET,
	waitJob,
} from "../test-project.ts";

/** The folder of the project's ticket F001, where its reviews are filed. */
const FOLDER = "spec/features/active/F001-demo";
const FIRST = "2026-12-07-review-1a2b3c4d";
const SECOND = "2026-12-07-review-5e6f7a8b";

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

/**
 * The record that the terminal claim of the job `id` in its folder `dir` holds, read by the record module's validator
 * (T-27 (2)) from a copy as a folder's record.json, since the module exports no reader of a claim.
 */
async function claimedRecord(t: TestContext, dir: string, id: string): Promise<JobRecord> {
	const copy = await mkdtemp(join(tmpdir(), "limen-claim-"));
	t.after(() => rm(copy, { recursive: true, force: true }));
	await copyFile(join(dir, "terminal"), join(copy, "record.json"));
	return (await readRecordOf(copy, id)) ?? assert.fail(`${copy} holds no record`);
}

/** The subject, the trailer and the paths of the commit `commit` of the project, and its parents. */
function commitOf(p: TestProject, commit: string) {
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
	const met = "AC-1: met: the project holds its one ticket  \\nAC-tests: met: no test changed";
	const reply = `PASS ${candidate.slice(0, 12)}\\n${met}`;
	const review = spawnJob(p, `finish ${reply}`, ["--review", "--branch", branch]);
	assert.equal(waitJob(p, review), "done");
	const claimed = await claimedRecord(t, jobDir(p, review), review);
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
		"AC-1: met: the project holds its one ticket",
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

/** The parts of a failed try of the filing of `id`: its exit, its code, main, and the outcome and reason of its filing. */
function failedTry(p: TestProject, id: string) {
	const run = limen(p, ["file-review", id]);
	const filing = jobRecord(p, id)?.filing;
	return {
		status: run.status,
		code: readOutcome(run).code,
		main: git(p.root, "rev-parse", "main"),
		filing: [filing?.outcome, filing?.outcome === "filed" ? undefined : filing?.reason],
		logged: readFileSync(join(jobDir(p, id), "log"), "utf8").includes("the review was not filed: "),
	};
}

/** The reason a try of the filing of `id` records when the checkout is off main for `part` (FILING_NOT_ON_MAIN). */
function offMain(id: string, part: string): string {
	return `the review of job ${id} waits: ${part}, and its filing commits on main in this checkout; check out main and end the merge there (FILING_NOT_ON_MAIN)`;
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
	const reason = (part: string) => offMain(FIRST, part);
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

/** The runner of a filing that the seat sweep recorded not filed after its second start (`recoverFiling`). */
const SECOND_START = { unit: LOST_FILER, starts: 2, at: "2026-12-08T10:01:00.000Z" } as const;
/** When the seat sweep recorded that filing not filed. */
const GAVE_UP = "2026-12-08T10:02:00.000Z";

/** A reviewer `id` of F001 that ended done with a PASS, whose filing the seat sweep ended not filed for `reason`. */
function notFiledReview(p: TestProject, id: string, reason: string): Promise<string> {
	return reviewToFile(p, id, {
		fields: { filing: { outcome: "not filed", reason, runner: SECOND_START, endedAt: GAVE_UP } },
	});
}

// R-198 Decision 1: the sweep gives up after its runner's second start, and a spawn's refusal names this command, which
// files the review, so the branch's work is not blocked for good.
test("limen file-review: a review whose filing ended not filed is filed on main, and its record holds filed with the runner it had", async (t) => {
	const p = await fresh(t);
	const candidate = await notFiledReview(p, FIRST, "a pre-commit hook refused the file");
	const before = git(p.root, "rev-parse", "main");
	const run = limen(p, ["file-review", FIRST]);
	const main = git(p.root, "rev-parse", "main");
	const path = `${FOLDER}/review-1.md`;
	const filing = jobRecord(p, FIRST)?.filing;
	assert.deepEqual(
		{
			status: run.status,
			said: outputText(run).trimEnd(),
			filed: filing?.outcome === "filed" && [filing.path, filing.commit, filing.runner, filing.endedAt === GAVE_UP],
			commit: commitOf(p, main),
			// Read only once filed, so a try that files nothing fails on the comparison, not on git.
			text: filing?.outcome === "filed" && git(p.root, "show", `main:${filing.path}`),
		},
		{
			status: 0,
			said: `filed ${path} of job ${FIRST} in ${main.slice(0, 12)}`,
			filed: [path, main, SECOND_START, false],
			commit: {
				subject: `Review F001: PASS by ${FIRST}`,
				trailer: "file-review F001",
				paths: [path],
				parents: [before],
			},
			text: filedText(FIRST, candidate, "PASS").trimEnd(),
		},
		run.stderr,
	);
});

// R-198 Decision 1: pending would hand the filing back to the sweep, whose two starts already ended it, so a failed try
// keeps not filed, with the new reason, and the next try is again the command's.
test("a failed try of a filing that ended not filed keeps it not filed with the try's reason and moves nothing", async (t) => {
	const p = await fresh(t);
	await notFiledReview(p, FIRST, "its runner ended twice with no filing: its scope is gone");
	const main = git(p.root, "rev-parse", "main");
	git(p.root, "checkout", "-q", "-b", "elsewhere");
	const tried = failedTry(p, FIRST);
	const filing = jobRecord(p, FIRST)?.filing;
	assert.deepEqual(
		{
			tried,
			kept: filing?.outcome === "not filed" && [filing.runner, filing.endedAt],
			elsewhere: git(p.root, "rev-parse", "elsewhere"),
		},
		{
			tried: {
				status: 4,
				code: "FILING_NOT_ON_MAIN",
				main,
				filing: ["not filed", offMain(FIRST, `HEAD of ${p.root} is refs/heads/elsewhere, not refs/heads/main`)],
				logged: true,
			},
			kept: [SECOND_START, GAVE_UP],
			elsewhere: main,
		},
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

/** The folder of the research question of the filing tests below, and its question, which names one source. */
const RESEARCH = "2026-12-11-does-the-page-say-so";
const QUESTION = "Does the page say so? Read https://example.org/docs/";
/** The route each run of the filing tests below ran on, as the scan collects it with the run. */
const RUN_ROUTE = { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high", timeout: 2_700_000 } as const;

/** A project on main with a generated board, and its id, with a research state folder for the test `t`. */
async function researchProject(t: TestContext): Promise<{ readonly root: string; readonly project: string }> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-research-filing-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await repository(root);
	await mkdir(join(root, "spec"));
	await commitWithBoard(root, "board");
	await mkdir(join(parent, "state"));
	withEnvironment(t, { LIMEN_RESEARCH_STATE: join(parent, "state") });
	return { root, project: coordinatorId(root) };
}

/**
 * Collects run `n` of the question of `project`, done with `report`, as the scan does, and for runs 1 and 2 the index
 * of the sources it fetched, `sources` by their normal form.
 */
async function collectedRun(
	project: string,
	n: number,
	report: string,
	sources: Readonly<Record<string, string>> = {},
): Promise<void> {
	const runs = await import("../../src/research/runs.ts");
	const run = { project, folder: RESEARCH, n };
	await runs.collectRun({
		version: 1,
		...run,
		role: n === 3 ? "judge" : "researcher",
		state: "done",
		failure: null,
		resetAt: null,
		report,
		startedAt: "2026-12-11T10:00:00.000Z",
		endedAt: "2026-12-11T10:20:00.000Z",
		route: RUN_ROUTE,
	});
	if (n < 3) {
		await runs.makeSourcesFolder(run);
		const kept = [];
		for (const [form, text] of Object.entries(sources)) {
			kept.push(await runs.keepSource(run, form, Buffer.from(text)));
		}
		await runs.writeSourcesIndex(run, kept);
	}
}

/** The question's record, queued. */
const QUESTION_RECORD: QuestionRecord = {
	version: 1,
	folder: RESEARCH,
	question: QUESTION,
	submitted: "2026-12-11T09:00:00.000Z",
	session: null,
	state: "queued",
};

/** The header lines every research file of run `n` of the question opens with after its title and blank line. */
function runHeader(n: number): string[] {
	return [
		`- Folder: ${RESEARCH}`,
		`- Run: ${n}`,
		`- Role: ${n === 3 ? "judge" : "researcher"}`,
		"- Route: pi-claude/claude-opus-5-5 high",
		"- End: done",
	];
}

/** The subject, the trailer and the paths of the commit `commit` of the repository at `root`, and its parents. */
function researchCommit(root: string, commit: string) {
	return {
		subject: git(root, "log", "-1", "--format=%s", commit),
		trailer: git(root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)", commit),
		paths: git(root, "diff-tree", "--no-commit-id", "--name-only", "-r", commit).split("\n"),
		parents: git(root, "rev-list", "--parents", "-n", "1", commit).split(" ").slice(1),
	};
}

// A-046, A-035's form: Limen files the report, a header from its own data and the final message verbatim, and each
// citation's certainty checked against the question's sources and the run's fetched ones (T-35 (2)).
test("a report is filed as report-<n>.md: its title, a header of Limen's data with each citation's certainty, a blank line and the final message verbatim", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	const report = [
		'The page says so: https://example.org/docs/a "the page says so"',
		'Elsewhere: https://other.example/x "a quote"',
	].join("\n");
	await collectedRun(project, 1, report, { "https://example.org/docs/a": "the page says so" });
	const before = git(root, "rev-parse", "main");
	const placed = await fileResearch(root, QUESTION_RECORD, "report-1.md", null);
	const main = git(root, "rev-parse", "main");
	const path = `spec/research/${RESEARCH}/report-1.md`;
	const text = [
		`# Report 1 of ${RESEARCH}`,
		"",
		...runHeader(1),
		"- Citation 1, line 1: proven",
		"- Citation 2, line 2: guessed: https://other.example/x is neither a URL the question names nor a URL under one",
		"",
		report,
		"",
	].join("\n");
	assert.deepEqual(
		{ placed, commit: researchCommit(root, main), text: readFileSync(join(root, path), "utf8") },
		{
			placed: { kind: "committed", path, commit: main },
			commit: {
				subject: `Research ${RESEARCH}: report 1`,
				trailer: `file-research ${RESEARCH}`,
				paths: [path],
				parents: [before],
			},
			text,
		},
	);
});

// T-10, B14: a reason of checkCitation names the cited source verbatim, with no length of its own.
test("T-10: a guessed citation's reason longer than 200 characters is cut to 200 in the filed header", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	const source = `https://other.example/${"a".repeat(250)}`;
	await collectedRun(project, 1, `See ${source} "a quote"`);
	await fileResearch(root, QUESTION_RECORD, "report-1.md", null);
	const reason = `${source} is neither a URL the question names nor a URL under one`;
	const head = "- Citation 1, line 1: guessed: ";
	const lines = git(root, "show", `main:spec/research/${RESEARCH}/report-1.md`).split("\n");
	const shown = (lines.find((line) => line.startsWith(head)) ?? "").slice(head.length);
	assert.deepEqual([[...shown].length, shown], [200, `${reason.slice(0, 199)}…`]);
});

// B4 (a), B13: the judgment's citations are checked against runs 1 and 2's fetched sources together, and its count is
// its open divergences and its resolved ones that the fetched sources do not prove (R-199 Decision 8).
test("a judgment is filed as judgment.md with its open count, its citations checked against the fetched sources of runs 1 and 2 together", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	await collectedRun(project, 1, "report 1", { "https://example.org/docs/b": "the page says no" });
	await collectedRun(project, 2, "report 2", { "https://example.org/docs/a": "the page says so" });
	const judgment = [
		'D1: resolved: https://example.org/docs/a "the page says so"',
		"D2: open: the first report / the second report",
		'D3: resolved: https://example.org/docs/b "the page says so"',
	].join("\n");
	await collectedRun(project, 3, judgment);
	const placed = await fileResearch(root, QUESTION_RECORD, "judgment.md", null);
	const text = [
		`# Judgment of ${RESEARCH}`,
		"",
		...runHeader(3),
		"- Open divergences: 2",
		"- Citation 1, line 1: proven",
		"- Citation 2, line 3: guessed: the quote does not stand, exactly and not blank, in the text fetched from https://example.org/docs/b",
		"",
		judgment,
		"",
	].join("\n");
	assert.deepEqual(
		[placed.judgment, readFileSync(join(root, `spec/research/${RESEARCH}/judgment.md`), "utf8")],
		[{ open: 2, line: null }, text],
	);
});

// R-199 Decision 3: a result that breaks the form is no synthesis, never a count of zero.
test("a judgment that is no synthesis is filed with the number of the line that breaks its form, and no count", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	await collectedRun(project, 1, "report 1");
	await collectedRun(project, 2, "report 2");
	await collectedRun(project, 3, "Both reports agree.\nD1: resolved:");
	const placed = await fileResearch(root, QUESTION_RECORD, "judgment.md", null);
	const lines = git(root, "show", `main:spec/research/${RESEARCH}/judgment.md`).split("\n");
	assert.deepEqual(
		[placed.judgment, lines.slice(2, 9)],
		[{ open: null, line: 2 }, [...runHeader(3), "- Synthesis: none, line 2 breaks its form", ""]],
	);
});

// A-113, D-262 (1): a judgment of prose alone counts nothing, so it is filed as no synthesis, never with a count of zero.
test("A-113: a judgment with no divergence line is filed as no synthesis with no divergence line, and no count", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	await collectedRun(project, 1, "report 1");
	await collectedRun(project, 2, "report 2");
	await collectedRun(project, 3, "Both reports agree on every point.\n\nNothing is left to settle.");
	const placed = await fileResearch(root, QUESTION_RECORD, "judgment.md", null);
	const lines = git(root, "show", `main:spec/research/${RESEARCH}/judgment.md`).split("\n");
	assert.deepEqual(
		[placed.judgment, lines.slice(2, 9)],
		[{ open: null, line: null }, [...runHeader(3), "- Synthesis: none, no divergence line", ""]],
	);
});

// T-38 (3): a try that committed and then failed before the record was written is finished by the next try, which
// finds the file on main by its title and makes no second commit.
test("a try of a research file whose path main holds with the file's title records that file and its commit, and commits nothing", async (t) => {
	const { fileResearch } = await import("../../src/job/filing.ts");
	const { root, project } = await researchProject(t);
	await collectedRun(project, 1, "report 1");
	const first = await fileResearch(root, QUESTION_RECORD, "report-1.md", null);
	const main = git(root, "rev-parse", "main");
	const again = await fileResearch(root, QUESTION_RECORD, "report-1.md", null);
	assert.deepEqual([again, git(root, "rev-parse", "main")], [{ kind: "found", path: first.path, commit: main }, main]);
});
