// src/project/project-wake.ts on fixture projects: the writer of a project's wake, once per kind and key, its
// folders taken only as folders and its file only as a regular file (R-052 Decision 8), the reader the coordinator's
// hook lists them with, the header of the hold wake, computed from git alone (R-134 Change 4), the header of the
// check wake, from the check's record and the repository file beside the copy (R-122 Change 3), and the header of the
// escalation wake, from the question file and the records (R-178 Change 8).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import type { QuestionResolved } from "../../src/job/record.ts";
import { LimenError } from "../../src/outcome.ts";
import {
	leaveProjectWake,
	projectWakeHeader,
	projectWakes,
	projectWakesFolder,
} from "../../src/project/project-wake.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { withEnvironment } from "../environment.ts";
import { git, repository, republish, writeRecord } from "../plant.ts";

const SHA = "0123456789abcdef0123456789abcdef01234567";

/** A project folder in the OS temporary folder, removed after the test. */
async function project(t: TestContext): Promise<string> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-project-wake-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await mkdir(join(root, ".limen"), { recursive: true });
	return root;
}

test("a project's wake is left once per kind and commit, its kind and full commit in a regular file of its folder", async (t) => {
	const root = await project(t);
	const left = [await leaveProjectWake(root, "hold", SHA), await leaveProjectWake(root, "hold", SHA)];
	const folder = join(projectWakesFolder(root), `hold-${SHA.slice(0, 12)}`);
	assert.deepEqual(
		[left, await readdir(projectWakesFolder(root)), await readFile(join(folder, "wake"), "utf8")],
		[[true, false], [`hold-${SHA.slice(0, 12)}`], `hold ${SHA}\n`],
	);
	assert.ok((await lstat(join(folder, "wake"))).isFile());
});

// R-052 Decision 8: a job can write `.limen/`, so a link there would lead the writer out of the project.
test("a symbolic link at the folder of the project's wakes is refused with BAD_DATA, and nothing is written through it", async (t) => {
	const root = await project(t);
	const elsewhere = join(root, "..", "elsewhere");
	await mkdir(elsewhere);
	await symlink(elsewhere, projectWakesFolder(root));
	await assert.rejects(
		leaveProjectWake(root, "hold", SHA),
		(error) => error instanceof LimenError && error.code === "BAD_DATA",
	);
	assert.deepEqual(await readdir(elsewhere), []);
});

test("the reader gives each wake by its folder, kind and commit, and names an entry that is a link or holds another commit", async (t) => {
	const root = await project(t);
	await leaveProjectWake(root, "hold", SHA);
	const folder = projectWakesFolder(root);
	const other = "fedcba9876543210fedcba9876543210fedcba98";
	await mkdir(join(folder, `hold-${other.slice(0, 12)}`));
	await writeFile(join(folder, `hold-${other.slice(0, 12)}`, "wake"), `hold ${SHA}\n`);
	await symlink(join(folder, `hold-${SHA.slice(0, 12)}`), join(folder, "hold-aaaaaaaaaaaa"));
	const found = projectWakes(root);
	assert.deepEqual(
		[found.wakes, found.damaged.map((line) => line.slice(folder.length + 1))],
		[
			[{ folder: join(folder, `hold-${SHA.slice(0, 12)}`), kind: "hold", key: SHA }],
			[
				"hold-aaaaaaaaaaaa: a symbolic link, not a folder",
				`hold-${other.slice(0, 12)}: its wake names no kind and key of the folder's name`,
			],
		],
	);
});

test("a project with no folder of wakes has none, and the reader writes nothing", async (t) => {
	const root = await project(t);
	assert.deepEqual([projectWakes(root), existsSync(projectWakesFolder(root))], [{ wakes: [], damaged: [] }, false]);
});

// R-134 Change 4: the header comes from git alone: the held commit, its branch, its commits not on main, the command.
test("the hold wake's header names the held commit, its branch, its commits not on main and the replay command", async (t) => {
	const root = await project(t);
	await repository(root);
	const copy = git(root, "rev-parse", "HEAD");
	git(root, "commit", "-q", "--allow-empty", "-m", "uncovered U");
	const held = git(root, "rev-parse", "HEAD");
	git(root, "commit", "-q", "--allow-empty", "-m", "covered B");
	const branch = `limen/held/${held.slice(0, 12)}`;
	git(root, "branch", branch);
	git(root, "reset", "-q", "--hard", copy);
	const folder = join(projectWakesFolder(root), `hold-${held.slice(0, 12)}`);
	assert.equal(
		projectWakeHeader(root, { folder, kind: "hold", key: held }),
		[
			`Limen held commit ${held.slice(0, 12)}, which held the publication of main: main went back to the published commit, and ${branch} holds 2 commits that main does not.`,
			`Run limen replay ${branch} to put its covered commits back on main; the uncovered change becomes a ticket or is dropped.`,
		].join("\n"),
	);
});

test("the hold wake has no header once a person deleted its held branch", async (t) => {
	const root = await project(t);
	await repository(root);
	const held = git(root, "rev-parse", "HEAD");
	const folder = join(projectWakesFolder(root), `hold-${held.slice(0, 12)}`);
	assert.equal(projectWakeHeader(root, { folder, kind: "hold", key: held }), undefined);
});

/** The record of `SHA` in the project at `root`, where the seat sweep's checks step writes it (R-122 Change 2). */
const recordPath = (root: string) => join(root, ".limen", "checks", SHA);

/** The record of `SHA` with two failed runs, and with `runs` as the ids of the failed runs when given (R-196). */
const checkRecordText = (runs?: unknown) =>
	`${JSON.stringify({ version: 1, sha: SHA, at: "2026-12-03T01:00:00.000Z", failed: 2, runs })}\n`;

/**
 * The project at `root` as the seat sweep's checks step leaves a failed commit: the record of `SHA` with two failed
 * runs, with `runs` as their ids when given, the owner channel's repository file `example/repo` beside its copy in a
 * folder of copies of the test; the repository file's path and the wake's folder.
 */
async function failedCheck(
	t: TestContext,
	root: string,
	runs?: readonly number[],
): Promise<{ readonly file: string; readonly folder: string }> {
	const copies = join(root, "..", "copies");
	await mkdir(copies);
	withEnvironment(t, { LIMEN_COPY_ROOT: copies });
	const file = copyLayout(root, copies).state.replace(/\.state$/, ".repository");
	await writeFile(file, `${JSON.stringify({ version: 1, project: "repo", repository: "example/repo" })}\n`);
	await mkdir(join(root, ".limen", "checks"));
	await writeFile(recordPath(root), checkRecordText(runs));
	return { file, folder: join(projectWakesFolder(root), `check-${SHA.slice(0, 12)}`) };
}

// R-122 Change 3, Decision 5: the header holds Limen's validated fields alone and the URL Limen builds.
test("the check wake's header of a record without run ids, as a0.7.0 writes it, names the commit, its failed runs, its checks page and a fix ticket", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	assert.equal(
		projectWakeHeader(root, { folder, kind: "check", key: SHA }),
		`check runs failed on the published main ${SHA.slice(0, 12)}: 2 failed; https://github.com/example/repo/commit/${SHA}/checks; open a fix ticket`,
	);
});

// R-196 Change 3, A-110: the seat's gh prints no log through `gh run view`, so the header names the two `gh api` forms
// that print a run's jobs and a job's log, built from the repository file and the record's validated ids alone.
test("R-196: the check wake's header names the jobs command of each failed run of its record, then the command of a job's log", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root, [47710988965, 47710988970]);
	const jobs = (id: number) =>
		`the jobs of failed run ${id}: gh api repos/example/repo/actions/runs/${id}/jobs --jq '.jobs[] | [.id, .conclusion, .name] | @tsv'`;
	assert.equal(
		projectWakeHeader(root, { folder, kind: "check", key: SHA }),
		[
			`check runs failed on the published main ${SHA.slice(0, 12)}: 2 failed`,
			`https://github.com/example/repo/commit/${SHA}/checks`,
			jobs(47710988965),
			jobs(47710988970),
			"a job's log: gh api repos/example/repo/actions/jobs/<job id>/logs",
			"open a fix ticket",
		].join("; "),
	);
});

// R-196 Change 2, T-27 (2): the ids reach the header, so a record holds them only as 1 to 100 ascending positive safe
// integers, each once.
test("R-196: the check wake has no header while its record's run ids are not 1 to 100 ascending positive safe integers", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	const page = Array.from({ length: 100 }, (_, index) => index + 1);
	const header = async (runs: unknown) => {
		await writeFile(recordPath(root), checkRecordText(runs));
		return projectWakeHeader(root, { folder, kind: "check", key: SHA });
	};
	const refused: (string | undefined)[] = [];
	for (const runs of [[], [2, 1], [1, 1], [0], ["1"], [1.5], [2 ** 53], "1", [...page, 101]]) {
		refused.push(await header(runs));
	}
	assert.deepEqual([refused, typeof (await header(page))], [Array(9).fill(undefined), "string"]);
});

test("the check wake has no header while its record is damaged", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	await writeFile(recordPath(root), '{"version":1}\n');
	assert.equal(projectWakeHeader(root, { folder, kind: "check", key: SHA }), undefined);
});

test("the check wake has no header while the repository file beside the copy is damaged", async (t) => {
	const root = await project(t);
	const { file, folder } = await failedCheck(t, root);
	await writeFile(file, "not json\n");
	assert.equal(projectWakeHeader(root, { folder, kind: "check", key: SHA }), undefined);
});

// R-052 Decision 8: a job can write `.limen/`, so a link in place of the record is no record.
test("the check wake has no header while its record is a symbolic link to a record elsewhere", async (t) => {
	const root = await project(t);
	const { folder } = await failedCheck(t, root);
	const elsewhere = join(root, "..", "elsewhere");
	await writeFile(elsewhere, await readFile(recordPath(root), "utf8"));
	await rm(recordPath(root));
	await symlink(elsewhere, recordPath(root));
	assert.equal(projectWakeHeader(root, { folder, kind: "check", key: SHA }), undefined);
});

/** The ticket F012 as a record's path names it. */
const F012 = "spec/features/active/F012-login/ticket.md";
/** The worker of F012 and its later repair, the ticket's newest writing job. */
const WORKER = "2026-12-05-worker-1a2b3c4d";
const REPAIR = "2026-12-06-repair-5e6f7a8b";

/**
 * A project with a published copy whose limits set no `maxReviewRounds`, so 3, whose ticket F012 used its 3 rounds, by
 * three reviews with the verdict FAIL in the job archive, with a worker and its later repair live, a reviewer of it
 * started after both, and the escalation Q-004 of F012 that the owner resolved as `resolved` says; the wake's folder.
 */
async function escalated(t: TestContext, root: string, resolved?: QuestionResolved): Promise<string> {
	const copies = join(root, "..", "copies");
	withEnvironment(t, { LIMEN_COPY_ROOT: copies });
	await repository(root);
	await republish(root, copies);
	const review = { verdict: "FAIL", sha: "0123456", reason: null, answers: [], findings: [] } as const;
	for (const index of [1, 2, 3]) {
		const dir = join(root, ".limen", "archive", "2026-12", `2026-12-0${index}-review-${index}a2b3c4d`);
		await writeRecord(dir, { state: "done", role: "reviewer", ticket: F012, review });
	}
	const jobs = join(root, ".limen", "jobs");
	const live = (id: string, role: string, startedAt: string) =>
		writeRecord(join(jobs, id), { state: "done", role, ticket: F012, startedAt });
	await live(WORKER, "worker", "2026-12-05T09:00:00.000Z");
	await live(REPAIR, "worker", "2026-12-06T09:00:00.000Z");
	await live("2026-12-07-review-9c8d7e6f", "reviewer", "2026-12-07T09:00:00.000Z");
	await mkdir(join(root, ".limen", "questions"), { recursive: true });
	const question = {
		id: "Q-004",
		kind: "escalation",
		asked: "2026-12-07T10:00:00.000Z",
		question: "F012 used its 3 review rounds: one more round, or abandon?",
		ticket: "F012",
		problem: "the export fails on DST days",
		tried: "two repairs of the date code",
		why: "the fixture holds no DST day",
		alternatives: "split the ticket",
		...(resolved === undefined ? {} : { resolved }),
	};
	await writeFile(join(root, ".limen", "questions", "Q-004.json"), `${JSON.stringify(question)}\n`);
	return join(projectWakesFolder(root), "escalation-Q-004");
}

// R-178 Change 8, T-05 3a: after one more round the coordinator continues the job with the reviewer's findings.
test("the escalation wake's header after the owner's one more round names the next round, the raised limit and the ticket's newest writing job", async (t) => {
	const root = await project(t);
	const folder = await escalated(t, root, { by: "round", at: "2026-12-07T11:00:00.000Z" });
	assert.equal(
		projectWakeHeader(root, { folder, kind: "escalation", key: "Q-004" }),
		`Escalation Q-004 of F012: the owner gave one more round, 4 of 4; continue job ${REPAIR} with the filed review's findings`,
	);
});

// R-178 Change 8: the coordinator learns of an abandon the same way, and where the work of each abandoned job is.
test("the escalation wake's header after the owner's abandon names the branches that keep the ticket's abandoned work", async (t) => {
	const root = await project(t);
	const folder = await escalated(t, root, { by: "abandon", at: "2026-12-07T11:00:00.000Z" });
	const abandoned = { branch: `limen/abandon/${REPAIR}`, commit: SHA, at: "2026-12-07T11:00:01.000Z" };
	await writeRecord(join(root, ".limen", "jobs", REPAIR), {
		state: "done",
		role: "worker",
		ticket: F012,
		startedAt: "2026-12-06T09:00:00.000Z",
		abandoned,
	});
	assert.equal(
		projectWakeHeader(root, { folder, kind: "escalation", key: "Q-004" }),
		`Escalation Q-004 of F012: the owner abandoned F012; its work is kept on limen/abandon/${REPAIR}`,
	);
});

test("the escalation wake has no header while its question holds no resolution, is damaged or is gone", async (t) => {
	const root = await project(t);
	const folder = await escalated(t, root);
	const file = join(root, ".limen", "questions", "Q-004.json");
	const open = projectWakeHeader(root, { folder, kind: "escalation", key: "Q-004" });
	await writeFile(file, '{"id":"Q-004"}\n');
	const damaged = projectWakeHeader(root, { folder, kind: "escalation", key: "Q-004" });
	await rm(file);
	const gone = projectWakeHeader(root, { folder, kind: "escalation", key: "Q-004" });
	assert.deepEqual([open, damaged, gone], [undefined, undefined, undefined]);
});

// R-178 Decision (11): a wake of an escalation is keyed by the question's whole number.
test("a project's wake of an escalation is left once in a folder named after the question, which the reader gives back", async (t) => {
	const root = await project(t);
	const left = [
		await leaveProjectWake(root, "escalation", "Q-004"),
		await leaveProjectWake(root, "escalation", "Q-004"),
	];
	const folder = join(projectWakesFolder(root), "escalation-Q-004");
	assert.deepEqual(
		[left, projectWakes(root).wakes, await readFile(join(folder, "wake"), "utf8")],
		[[true, false], [{ folder, kind: "escalation", key: "Q-004" }], "escalation Q-004\n"],
	);
});
