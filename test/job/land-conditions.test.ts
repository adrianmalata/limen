// src/job/land-conditions.ts: land's conditions over the job records of a project in the OS temporary folder, whose
// branch `limen/work` holds the landed job's commits: the run at the tip, the newest review on the branch and its
// answers for the job's Judgments, and the exception of a change that touches only spec/ (A-012, A-013, A-031, R-071).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { branchLandSync, type LandPlace, landReading } from "../../src/job/land-conditions.ts";
import {
	type CriteriaRun,
	type CriterionResult,
	type JobRecord,
	jobFolders,
	readRecord,
	readRecordSync,
} from "../../src/job/record.ts";
import type { Review } from "../../src/job/verdict.ts";
import { LimenError } from "../../src/outcome.ts";
import { checkNext } from "../final-line.ts";
import { git, repository, TICKET, writeRecord } from "../test-project.ts";

/** The landed job, its branch, and the reviewers of its branch, the second one started after the first. */
const WORK = "2026-12-07-work-1a2b3c4d";
const BRANCH = "limen/work";
const REVIEW = "2026-12-07-review-5e6f7a8b";
const LATER = "2026-12-07-review-9a8b7c6d";
/** The start of each record, so `startOrder` sorts the job, the review and the later review in that order. */
const STARTS: Readonly<Record<string, string>> = {
	[WORK]: "2026-12-07T10:00:00.000Z",
	[REVIEW]: "2026-12-07T11:00:00.000Z",
	[LATER]: "2026-12-07T12:00:00.000Z",
};
/** The job's criteria: a Judgment and a Check of its ticket. */
const CRITERIA = [
	{ id: "AC-1", kind: "judgment", text: "The importer reads one file." },
	{ id: "AC-2", kind: "check", text: "test -s src/import.ts" },
] as const satisfies JobRecord["criteria"];

/** A project of the test: its root, a Git repository whose main has one commit, and main's commit. */
type Project = { readonly root: string; readonly base: string };

/** A fresh project in the OS temporary folder, removed after the test. */
async function project(t: TestContext): Promise<Project> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-land-conditions-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	await repository(root);
	return { root, base: git(root, "rev-parse", "HEAD") };
}

/** Commits `files` on `limen/work`, made from main at the first call, and returns the branch's new tip. */
async function commitOnBranch(p: Project, files: Readonly<Record<string, string>>): Promise<string> {
	const exists = git(p.root, "branch", "--list", BRANCH) !== "";
	git(p.root, "checkout", "-q", ...(exists ? [BRANCH] : ["-b", BRANCH]));
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(p.root, path)), { recursive: true });
		await writeFile(join(p.root, path), text);
	}
	git(p.root, "add", "--", ...Object.keys(files));
	git(p.root, "commit", "-q", "-m", `the work: ${Object.keys(files).join(", ")}`);
	const tip = git(p.root, "rev-parse", "HEAD");
	git(p.root, "checkout", "-q", "main");
	return tip;
}

/** The folder of the job `id` of the project. */
function folder(p: Project, id: string): string {
	return join(p.root, ".limen", "jobs", id);
}

/** A result of a criteria run of the ID `id` with `command`, ended with `exit` and the tail `tail`. */
function result(id: string, command: string, exit: number, tail = ""): CriterionResult {
	return { id, command, exit, signal: null, timedOut: false, ms: 5, tail, cut: { lines: 0, bytes: 0 } };
}

/** A criteria run at `tip` with `outcome`, the reason `reason` and `results`. */
function run(
	tip: string,
	outcome: CriteriaRun["outcome"],
	results: readonly CriterionResult[] = [result("AC-2", "test -s src/import.ts", 0), result("AC-gate", "true", 0)],
	reason: string | null = null,
): CriteriaRun {
	return {
		tip,
		startedAt: "2026-12-07T10:30:00.000Z",
		endedAt: outcome === "pending" ? null : "2026-12-07T10:31:00.000Z",
		outcome,
		reason,
		results,
		runner: { unit: "limen-run-0a0b0c0d.scope", starts: 1, at: "2026-12-07T10:30:00.000Z" },
	};
}

/** Writes the record of the done job `id` on `limen/work` with `fields`, started at its time of `STARTS`. */
async function job(p: Project, id: string, fields: Partial<JobRecord>): Promise<JobRecord> {
	const startedAt = STARTS[id] ?? "2026-12-07T09:00:00.000Z";
	const record = { state: "done", branch: BRANCH, base: p.base, startedAt, ...fields } as const;
	await writeRecord(folder(p, id), record);
	const written = readRecordSync(folder(p, id));
	assert.ok(written, `no record of ${id}`);
	return written;
}

/** Writes the landed job of the ticket with its criteria and `runs`, and returns its record. */
function work(p: Project, runs: readonly CriteriaRun[], fields: Partial<JobRecord> = {}): Promise<JobRecord> {
	return job(p, WORK, { role: "worker", ticket: TICKET, criteria: CRITERIA, criteriaRuns: runs, ...fields });
}

/** A review whose line 1 named `verdict` at `candidate` and that answered each of `met` met. */
function review(verdict: "PASS" | "FAIL", candidate: string, met: readonly string[] = ["AC-1", "AC-tests"]): Review {
	const answers = met.map((id) => ({ id, answer: "met" as const, evidence: "read in the diff" }));
	const findings =
		verdict === "FAIL"
			? [
					{
						weight: "blocking",
						certainty: "proven",
						text: "the import drops a row",
						evidence: "src/import.ts:3",
					} as const,
				]
			: [];
	return { verdict, sha: candidate.slice(0, 12), reason: null, answers, findings };
}

/** A review whose reply Limen could not read, so it holds no verdict (A-013 V1). */
const NO_VERDICT: Review = {
	verdict: null,
	sha: null,
	reason: "line 1 is not PASS <sha> or FAIL <sha>",
	answers: [],
	findings: [],
};

/** Writes the done reviewer `id` of `limen/work` at `candidate` with `fields`, its criteria the job's Judgment's. */
function reviewer(p: Project, id: string, candidate: string, fields: Partial<JobRecord>): Promise<JobRecord> {
	const criteria = [CRITERIA[0], { id: "AC-tests", kind: "judgment", text: "No test was weakened." }] as const;
	return job(p, id, { role: "reviewer", candidate, base: candidate, ticket: TICKET, criteria, ...fields });
}

/** The place of a land of the job of `record` at `tip`, whose own call is `limen land <id>`. */
function place(p: Project, record: JobRecord, tip: string): LandPlace {
	return { root: p.root, id: record.id, record, branch: BRANCH, tip, again: `limen land ${record.id}` };
}

/** A reading as the tests compare it: met, or the refusal's code, message and next. */
type Read = "met" | { readonly code: string; readonly message: string; readonly next: string | null };

/** The reading of the land at `at`, through the record module's reads, its `next` checked as a command main runs. */
async function reading(at: LandPlace): Promise<Read> {
	const read = await landReading({ jobs: jobFolders, record: readRecord }, at);
	if (read.met) {
		return "met";
	}
	checkNext(read.refusal.next);
	return { code: read.refusal.code, message: read.refusal.message, next: read.refusal.next };
}

/** The code and next of the reading of the land at `at`, or "met". */
async function codeOf(at: LandPlace): Promise<unknown> {
	const read = await reading(at);
	return read === "met" ? read : { code: read.code, next: read.next };
}

/**
 * The review of the tip `tip` that a refusal names in `next`: the spawn of a reviewer of the job's ticket, the
 * project's F001, by its number, pinned to the tip (R-181).
 */
function reviewOfTip(tip: string): string {
	return `limen spawn reviewer F001 --head ${tip}`;
}

// A-012, A-013 V3, A-031 (7): the conditions of a change outside spec/ hold with a passed run and a PASS at the tip.
test("land's conditions are met by a passed run and a PASS at the tip that answers the job's Judgment met", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	assert.equal(await reading(place(p, record, tip)), "met");
});

// A-013 V2: a change outside spec/ needs a review; the refusal names the review of the tip.
test("land's conditions refuse a change outside spec/ with no review on the branch as NO_REVIEW, with the review of the tip in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "NO_REVIEW",
		message: `land refused: no review of ${BRANCH} is recorded, and its change touches src/import.ts outside spec/, so it lands only on a PASS at the commit it merges, ${tip.slice(0, 12)}; review that commit`,
		next: reviewOfTip(tip),
	});
});

// A-013's Direction, D-243 (2): the verdict that counts is the newest review's, so an older PASS lets no FAIL pass.
test("land's conditions refuse a newest review that failed the tip as REVIEW_FAILED, though an older one passed it", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	await reviewer(p, LATER, tip, { review: review("FAIL", tip, ["AC-tests"]) });
	assert.deepEqual(await codeOf(place(p, record, tip)), {
		code: "REVIEW_FAILED",
		next: `limen show ${LATER} --result`,
	});
});

// R-070, R-185 Decision (4): once Limen filed the failed review on main, the continuation's task names its file on a
// line of its own (R-183), so the instruction names the review alone.
test("land's conditions name a continuation of the job that addresses the filed review for a newest review that failed the tip", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	const path = "spec/features/active/F001-demo/review-1.md";
	const runner = { unit: "limen-run-0a0b0c0e.scope", starts: 1, at: "2026-12-07T11:30:00.000Z" };
	const filing = { outcome: "filed", path, commit: p.base, runner, endedAt: "2026-12-07T11:31:00.000Z" } as const;
	await reviewer(p, REVIEW, tip, { review: review("FAIL", tip, ["AC-tests"]), filing });
	assert.deepEqual(await codeOf(place(p, record, tip)), {
		code: "REVIEW_FAILED",
		next: `limen continue ${WORK} 'Address the blocking findings of review ${REVIEW}.'`,
	});
});

// A-013 V3: a FAIL at a commit the branch moved past since needs a review of the new tip, never a land.
test("land's conditions refuse a newest review that failed an older commit as REVIEW_FAILED, with the review of the tip in next", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 2;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, older, { review: review("FAIL", older, ["AC-tests"]) });
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "REVIEW_FAILED", next: reviewOfTip(tip) });
});

// A-013 V1: a review whose reply Limen could not read is no verdict, and no verdict lets no land pass.
test("land's conditions refuse a newest review that ended with no verdict as NO_VERDICT, naming its reason and the review of the tip", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	await reviewer(p, LATER, tip, { review: NO_VERDICT });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "NO_VERDICT",
		message: `land refused: the newest review of ${BRANCH}, job ${LATER}, ended done with no verdict: line 1 is not PASS <sha> or FAIL <sha>; a review with no verdict lets no land pass, so review the commit it merges, ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// The verdict of a review that has not ended is still to come: its wake says when to land again.
test("land's conditions refuse a newest review that is still running as NO_VERDICT, with the land again in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, tip, { state: "running" });
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "NO_VERDICT", next: `limen land ${WORK}` });
});

// A-013 V3: a new commit after a PASS needs a new review when it touches a path outside spec/.
test("land's conditions refuse a PASS at an older commit whose change since touches a path outside spec/ as REVIEW_NOT_AT_TIP", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "spec/notes.md": "notes\n", "src/export.ts": "export const out = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, older, { review: review("PASS", older) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "REVIEW_NOT_AT_TIP",
		message: `land refused: the newest review of ${BRANCH}, job ${REVIEW}, is a PASS at ${older.slice(0, 12)}, and this land merges ${tip.slice(0, 12)}, whose change from the PASS's commit touches src/export.ts outside spec/; a new commit needs a new review, so review ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// D-152, D-243 (3): a commit after the PASS that touches only spec/ needs no new review; its run at the tip must pass.
test("land's conditions are met by a PASS at an older commit whose change since touches only spec/, with a passed run at the tip", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "spec/notes.md": "notes\n" });
	const record = await work(p, [run(older, "passed"), run(tip, "passed")]);
	await reviewer(p, REVIEW, older, { review: review("PASS", older) });
	assert.equal(await reading(place(p, record, tip)), "met");
});

// A-031 (7), (8): a failed run names each failed ID with its command, its exit code and its output tail, and the
// continuation that makes them pass.
test("land's conditions refuse a failed run at the tip as RUN_NOT_PASSED, naming the failed ID, its command, its exit code and its output tail", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const failed = [result("AC-2", "test -s src/import.ts", 0), result("AC-gate", "true", 1, "3 tests\n1 failed")];
	const record = await work(p, [run(tip, "failed", failed)]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "RUN_NOT_PASSED",
		message: [
			`land refused: Limen's run of the criteria of job ${WORK} at ${tip.slice(0, 12)}, the commit this land merges, failed, and land merges only a tip whose run passed; continue the job to make each failed ID pass, and its done end runs them again:`,
			`Criteria at ${tip.slice(0, 12)}: failed (1 of 2 passed; failed AC-gate)`,
			"AC-gate `true`: exit 1",
			"  3 tests",
			"  1 failed",
		].join("\n"),
		next: `limen continue ${WORK} 'The criteria run at ${tip.slice(0, 12)} failed: AC-gate exit 1. Make each pass, then commit.'`,
	});
});

// A-031 (7): a run that has not ended is no passed run yet; the job's wake says when to land again.
test("land's conditions refuse a pending run at the tip as RUN_NOT_PASSED, with the land again in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "pending", [])]);
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "RUN_NOT_PASSED", next: `limen land ${WORK}` });
});

// A-031 (7): a run at an older tip is no run of the commit the land merges.
test("land's conditions refuse a job of a ticket with no run at the tip as RUN_NOT_PASSED, with the job shown in next", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 2;\n" });
	const record = await work(p, [run(older, "passed")]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "RUN_NOT_PASSED", next: `limen show ${WORK}` });
});

// D-224 (3), D-243 (5): only the gate skipped for a change of spec/ alone lets a run that is not run pass.
test("land's conditions refuse a run at the tip that is not run for another reason as RUN_NOT_PASSED, naming the reason", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const reason = "AC-gate not run: the limits file sets no gateCommand";
	const record = await work(p, [run(tip, "not run", [result("AC-2", "test -s src/import.ts", 0)], reason)]);
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	const read = await reading(place(p, record, tip));
	assert.deepEqual(read === "met" ? read : [read.code, read.message.split("\n").at(-1), read.next], [
		"RUN_NOT_PASSED",
		`Criteria at ${tip.slice(0, 12)}: not run: ${reason}`,
		`limen show ${WORK}`,
	]);
});

// D-224 (2), (3), D-243 (5), T-34 (2): a survey's notes, a change of spec/ alone, need no gate, no review and no met
// Judgment, so a run not run only for the skipped gate, its Check passed, lets the land pass.
test("land's conditions are met for a change only in spec/ whose run is not run only for the gate it skips, with no review and no Judgment answered", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "spec/features/active/F001-demo/notes.md": "The answers.\n" });
	const skipped = "AC-gate not run: the change touches only spec/";
	const record = await work(p, [run(tip, "not run", [result("AC-2", "test -s notes.md", 0)], skipped)]);
	assert.equal(await reading(place(p, record, tip)), "met");
});

// A-013: the coordinator cannot override a FAIL, so a review that failed a change of spec/ alone still refuses.
test("land's conditions refuse a newest review that failed a change only in spec/ as REVIEW_FAILED", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "spec/features/active/F001-demo/notes.md": "The answers.\n" });
	const skipped = "AC-gate not run: the change touches only spec/";
	const record = await work(p, [run(tip, "not run", [result("AC-2", "test -s notes.md", 0)], skipped)]);
	await reviewer(p, REVIEW, tip, { review: review("FAIL", tip, ["AC-tests"]) });
	assert.deepEqual(await codeOf(place(p, record, tip)), {
		code: "REVIEW_FAILED",
		next: `limen show ${REVIEW} --result`,
	});
});

// D-243 (2), A-013 V1, R-071 review round 1 (2): the newest review governs a change only in spec/ too, so a review that
// ended with no verdict refuses it, though a change only in spec/ needs no review.
test("land's conditions refuse a change only in spec/ whose newest review ended with no verdict as NO_VERDICT, with the review of the tip in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "spec/features/active/F001-demo/notes.md": "The answers.\n" });
	const skipped = "AC-gate not run: the change touches only spec/";
	const record = await work(p, [run(tip, "not run", [result("AC-2", "test -s notes.md", 0)], skipped)]);
	await reviewer(p, REVIEW, tip, { review: NO_VERDICT });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "NO_VERDICT",
		message: `land refused: the newest review of ${BRANCH}, job ${REVIEW}, ended done with no verdict: line 1 is not PASS <sha> or FAIL <sha>; a review with no verdict lets no land pass, so review the commit it merges, ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// R-071 review round 1 (2): a land while the review of a change only in spec/ runs would skip the FAIL it may give.
test("land's conditions refuse a change only in spec/ whose newest review is still running as NO_VERDICT, with the land again in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "spec/features/active/F001-demo/notes.md": "The answers.\n" });
	const skipped = "AC-gate not run: the change touches only spec/";
	const record = await work(p, [run(tip, "not run", [result("AC-2", "test -s notes.md", 0)], skipped)]);
	await reviewer(p, REVIEW, tip, { state: "running" });
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "NO_VERDICT", next: `limen land ${WORK}` });
});

// R-071 review round 1 (4): a review record from before Limen recorded a review's candidate names no commit, so the
// refusal says so instead of naming an empty one.
test("land's conditions name a newest FAIL whose record holds no candidate as one at no recorded commit, with the review of the tip in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await job(p, REVIEW, { role: "reviewer", base: tip, review: review("FAIL", tip, ["AC-tests"]) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "REVIEW_FAILED",
		message: `land refused: the newest review of ${BRANCH}, job ${REVIEW}, is a FAIL at no recorded commit, and no land overrides a FAIL; review the commit this land merges, ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// R-071 review round 1 (4): a PASS whose record names no commit is no PASS at the commit the land merges (A-013 V3).
test("land's conditions refuse a newest PASS whose record holds no candidate as REVIEW_NOT_AT_TIP, naming it as one at no recorded commit", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await job(p, REVIEW, { role: "reviewer", base: tip, review: review("PASS", tip) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "REVIEW_NOT_AT_TIP",
		message: `land refused: the newest review of ${BRANCH}, job ${REVIEW}, is a PASS at no recorded commit, and a land needs a PASS at the commit it merges, ${tip.slice(0, 12)}; review that commit`,
		next: reviewOfTip(tip),
	});
});

// R-071 review round 1 (1), R-054 Decision 5, z. 16: the job chose the path, so one that holds a newline is named escaped
// and adds no line of the job's own to what the coordinator reads.
test("land's conditions name a path outside spec/ that holds a newline escaped in REVIEW_NOT_AT_TIP, on the refusal's one line", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "src/x\ninjected line.ts": "export const x = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, older, { review: review("PASS", older) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "REVIEW_NOT_AT_TIP",
		message: `land refused: the newest review of ${BRANCH}, job ${REVIEW}, is a PASS at ${older.slice(0, 12)}, and this land merges ${tip.slice(0, 12)}, whose change from the PASS's commit touches src/x\\ninjected line.ts outside spec/; a new commit needs a new review, so review ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// D-243 (4), T-06, A-031 (4): every Judgment of the landed job's criteria needs met in the PASS's answers, by ID.
test("land's conditions refuse a PASS that answers no met for a Judgment of the job's criteria as JUDGMENT_NOT_MET, naming it", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const criteria = [...CRITERIA, { id: "AC-3", kind: "judgment", text: "A bad row stops the import." }] as const;
	const record = await work(p, [run(tip, "passed")], { criteria });
	await reviewer(p, REVIEW, tip, { review: review("PASS", tip) });
	assert.deepEqual(await reading(place(p, record, tip)), {
		code: "JUDGMENT_NOT_MET",
		message: `land refused: the PASS of job ${REVIEW} at ${tip.slice(0, 12)} answers no met for AC-3 of the criteria of job ${WORK}, and a land needs every Judgment met; review the commit it merges, ${tip.slice(0, 12)}`,
		next: reviewOfTip(tip),
	});
});

// T-06, R-177: a met the review carried over from the ticket's previous review is among its answers, and counts.
test("land's conditions take a met the PASS carried over for a Judgment of the job's criteria", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	const pass = review("PASS", tip, ["AC-tests"]);
	const carried = { id: "AC-1", answer: "met", evidence: `carried from job ${REVIEW} at ${tip}` } as const;
	await reviewer(p, LATER, tip, { review: { ...pass, answers: [...pass.answers, carried] } });
	assert.equal(await reading(place(p, record, tip)), "met");
});

// D-243 (7): a job with no recorded ticket, as one from before a0.6.0, holds no run, so it lands on a PASS at its tip.
test("land's conditions are met for a job with no recorded ticket and no run by a PASS at its tip", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await job(p, WORK, { role: "worker" });
	await job(p, REVIEW, { role: "reviewer", candidate: tip, base: tip, review: review("PASS", tip, []) });
	assert.equal(await reading(place(p, record, tip)), "met");
});

// D-243 (7), A-013 V2: A-013 holds for a job with no recorded ticket, so its change outside spec/ needs a review.
// R-181: only a ticket's number names a reviewer's spawn, so the refusal of a job with no ticket names none in next.
test("land's conditions refuse a job with no recorded ticket and no review as NO_REVIEW, with no reviewer's spawn in next", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await job(p, WORK, { role: "worker" });
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "NO_REVIEW", next: null });
});

// D-243 (8): the run read is the newest writing record's on the branch, as a review's spawn reads it, so the land of a
// parent whose continuation moved the tip waits for the continuation's run.
test("land's conditions read the run of the newest writing record on the branch, a continuation's, for the land of its parent", async (t) => {
	const p = await project(t);
	const older = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 2;\n" });
	const record = await work(p, [run(older, "passed")]);
	const child = "2026-12-07-repair-0e0f0a0b";
	await job(p, child, {
		role: "worker",
		parent: WORK,
		startedAt: "2026-12-07T10:40:00.000Z",
		ticket: TICKET,
		criteriaRuns: [run(tip, "pending", [])],
	});
	assert.deepEqual(await codeOf(place(p, record, tip)), { code: "RUN_NOT_PASSED", next: `limen land ${WORK}` });
});

// R-185, D-243 (9): the wake and `limen show` read the conditions with no wait, from the same records, at the branch's
// tip, so they state what land would decide.
test("land's sync statement for the wake gives the writing job and the refusal land's validate gives at the branch's tip", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await reviewer(p, REVIEW, tip, { review: review("FAIL", tip, ["AC-tests"]) });
	const sync = branchLandSync(p.root, record);
	const read = await landReading({ jobs: jobFolders, record: readRecord }, place(p, record, tip));
	assert.deepEqual(
		[sync?.writer, sync?.blocked === undefined ? "met" : [sync.blocked.code, sync.blocked.message, sync.blocked.next]],
		[WORK, read.met ? "met" : [read.refusal.code, read.refusal.message, read.refusal.next]],
	);
});

// R-255 Change 2: a tip git cannot read is git's failure, which land would end in with exit 4, so the statement names
// it; before, branchTip read it as a branch that is gone and the wake stated no land.
test("land's sync statement for the wake blocks the land with GIT_FAILED when git cannot read the branch's tip, and does not throw it", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await rm(join(p.root, ".git"), { recursive: true, force: true });
	const sync = branchLandSync(p.root, record);
	assert.deepEqual([sync?.writer, sync?.blocked?.class, sync?.blocked?.code], [WORK, "environment", "GIT_FAILED"]);
});

// Risk of R-071: a record that cannot be read may be of the branch, so the reading ends as a ticket's count does, with
// the one step of a damaged record, which leaves the folder where it is (R-237).
test("land's conditions end in BAD_DATA with the one step of a damaged record when a record of the project cannot be read", async (t) => {
	const p = await project(t);
	const tip = await commitOnBranch(p, { "src/import.ts": "export const rows = 1;\n" });
	const record = await work(p, [run(tip, "passed")]);
	await mkdir(folder(p, REVIEW), { recursive: true });
	await writeFile(join(folder(p, REVIEW), "record.json"), "{ not json\n");
	const failed = await landReading({ jobs: jobFolders, record: readRecord }, place(p, record, tip)).then(
		() => undefined,
		(error: unknown) => error,
	);
	assert.ok(failed instanceof LimenError, String(failed));
	assert.deepEqual(
		[
			failed.class,
			failed.code,
			failed.next,
			failed.message.endsWith(`, and leave the job folder ${folder(p, REVIEW)} where it is`),
		],
		["environment", "BAD_DATA", null, true],
	);
});
