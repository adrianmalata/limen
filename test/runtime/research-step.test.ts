// src/runtime/research-step.ts: the seat sweep's step that settles each open research question of a project from the
// research state (R-202): its reports and its judgment filed on main, a refusal, a failed run, a lost request, the
// module switched off, a result with no record, a filing tried again, the job slot each end frees or keeps, the
// one project's wake each end leaves (R-215), and the wait and the re-queue after the 5-hour limit (R-216).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { projectWakes } from "../../src/project/project-wake.ts";
import type { JobRoute } from "../../src/project/routes.ts";
import {
	type QuestionRecord,
	questionRecordFile,
	questionRecordIn,
	queuedQuestions,
	queueQuestion,
	refuseRequest,
} from "../../src/research/requests.ts";
import {
	collectRun,
	makeResultsFolder,
	makeSourcesFolder,
	type RunEnd,
	type RunKey,
	writeSourcesIndex,
} from "../../src/research/runs.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { researchStep } from "../../src/runtime/research-step.ts";
import { withEnvironment } from "../environment.ts";
import {
	commitWithBoard,
	git,
	repository,
	republish,
	testCopyRoot,
	writeLimits,
	writeRoutes,
} from "../test-project.ts";

/** The question of each test, which names its one source, and its folder. */
const QUESTION = "Does the page say so? Read https://example.org/docs/";
const FOLDER = "2026-12-11-does-the-page-say-so";
/** The route each run of the fixtures ran on, as the scan collects it with the run (R-202). */
const ROUTE: JobRoute = { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high", timeout: 2_700_000 };

/** A project on main with the research module on in its published copy, and the research state's folders. */
type Fixture = { readonly root: string; readonly project: string; readonly state: string; readonly spool: string };

async function fixture(t: TestContext, options: { readonly off?: true } = {}): Promise<Fixture> {
	const parent = await realpath(await mkdtemp(join(tmpdir(), "limen-research-step-")));
	t.after(() => rm(parent, { recursive: true, force: true }));
	const root = join(parent, "repo");
	await repository(root);
	await writeLimits(root, { modules: { research: options.off === undefined } });
	await writeRoutes(root);
	await mkdir(join(root, "spec"));
	await commitWithBoard(root, "limits");
	const [state, spool] = [join(parent, "state"), join(parent, "spool")];
	await Promise.all([mkdir(state), mkdir(spool)]);
	withEnvironment(t, { LIMEN_RESEARCH_STATE: state, LIMEN_RESEARCH_SPOOL: spool });
	await republish(root, await testCopyRoot(t));
	return { root, project: coordinatorId(root), state, spool };
}

/** Queues the question of `f` as the submit does, then takes its spool request as the scan does, which makes its folder. */
async function queued(f: Fixture, folder = FOLDER): Promise<void> {
	await queueQuestion({ root: f.root, project: f.project, folder, question: QUESTION, session: null });
	await makeResultsFolder({ project: f.project, folder });
	await unlink(join(f.spool, `${f.project}.${folder}.json`));
}

/**
 * Collects run `n` of the question of `f` as the scan does, `done` with `report` unless `fields` say otherwise, and
 * for a done researcher's run its index of fetched sources, holding no source.
 */
async function collected(f: Fixture, n: number, fields: Partial<RunEnd> = {}): Promise<RunKey> {
	const run: RunKey = { project: f.project, folder: FOLDER, n };
	const end: RunEnd = {
		version: 1,
		...run,
		role: n === 3 ? "judge" : "researcher",
		state: "done",
		failure: null,
		resetAt: null,
		report: n === 3 ? "D1: open: one side / the other side" : `The page says so, says run ${n}.`,
		startedAt: "2026-12-11T10:00:00.000Z",
		endedAt: "2026-12-11T10:20:00.000Z",
		route: ROUTE,
		...fields,
	};
	await collectRun(end);
	if (n < 3 && end.state === "done") {
		await makeSourcesFolder(run);
		await writeSourcesIndex(run, []);
	}
	return run;
}

/** A sink of the step's lines. */
function sink(): { readonly lines: string[]; readonly out: { line: (text: string) => void; diagnostic: () => void } } {
	const lines: string[] = [];
	return { lines, out: { line: (text) => lines.push(text), diagnostic: () => {} } };
}

/** One run of the step for the project of `f`: its lines and the codes of the failures it returns. */
async function step(f: Fixture): Promise<{ readonly lines: string[]; readonly codes: unknown[] }> {
	const { lines, out } = sink();
	const failures = await researchStep(f.root, out);
	const codes = failures.map(({ error }) => (error instanceof Error && "code" in error ? error.code : error));
	return { lines, codes };
}

/** The question's record of `f`, read by the one validator of a question's record (T-27 (2)). */
async function record(f: Fixture, folder = FOLDER): Promise<QuestionRecord> {
	const file = questionRecordFile(f.root, folder);
	return questionRecordIn(file, folder, await readFile(file, "utf8"));
}

/** The paths the commit `commit` of the project of `f` changes, and its trailer. */
function commitOf(f: Fixture, commit: string): { readonly paths: string[]; readonly trailer: string } {
	return {
		paths: git(f.root, "diff-tree", "--no-commit-id", "--name-only", "-r", commit).split("\n"),
		trailer: git(f.root, "log", "-1", "--format=%(trailers:key=Limen-Command,valueonly)", commit),
	};
}

const path = (file: string) => `spec/research/${FOLDER}/${file}`;

// B16: report n is on main as soon as run n is collected done with its index, so it stays when the judge later fails.
test("a question whose run 1 is collected done with its index gets report-1.md filed on main in a commit of its own, and stays queued", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	const before = git(f.root, "rev-parse", "main");
	const { lines, codes } = await step(f);
	const main = git(f.root, "rev-parse", "main");
	const held = await record(f);
	assert.deepEqual(
		{
			codes,
			lines,
			commit: commitOf(f, main),
			parent: git(f.root, "rev-parse", "main~1"),
			state: held.state,
			filed: held.filed,
		},
		{
			codes: [],
			lines: [`filed ${path("report-1.md")} of the research question ${FOLDER} in ${main.slice(0, 12)}`],
			commit: { paths: [path("report-1.md")], trailer: `file-research ${FOLDER}` },
			parent: before,
			state: "queued",
			filed: [{ path: path("report-1.md"), commit: main }],
		},
	);
});

// B16: each file in its own commit, in run order, under one coverage entry.
test("a question whose runs 1 and 2 are collected done gets report-1.md and then report-2.md filed, each in a commit of its own", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	await collected(f, 2);
	const { codes } = await step(f);
	const [second, first] = git(f.root, "log", "-2", "--format=%H", "main").split("\n");
	assert.deepEqual(
		[codes, commitOf(f, first ?? "").paths, commitOf(f, second ?? "").paths, (await record(f)).filed],
		[
			[],
			[path("report-1.md")],
			[path("report-2.md")],
			[
				{ path: path("report-1.md"), commit: first },
				{ path: path("report-2.md"), commit: second },
			],
		],
	);
});

// B16, §6: no judgment stands in spec/ without both its reports.
test("a question whose run 3 is collected done while run 2 waits for its index files report 1 alone and no judgment", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	await collectRun({
		version: 1,
		project: f.project,
		folder: FOLDER,
		n: 2,
		role: "researcher",
		state: "done",
		failure: null,
		resetAt: null,
		report: "report 2",
		startedAt: null,
		endedAt: "2026-12-11T10:20:00.000Z",
	});
	await collected(f, 3);
	await step(f);
	const held = await record(f);
	assert.deepEqual(
		[held.state, held.filed],
		["queued", [{ path: path("report-1.md"), commit: git(f.root, "rev-parse", "main") }]],
	);
});

// D-251 (10), T-35 Check: the judgment's filing ends the question and stores its count of open divergences.
test("a question whose reports are filed and whose run 3 is collected done gets judgment.md filed with its open count, ends done and holds no slot", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	await collected(f, 2);
	await step(f);
	await collected(f, 3);
	const { lines, codes } = await step(f);
	const main = git(f.root, "rev-parse", "main");
	const held = await record(f);
	assert.deepEqual(
		{ codes, lines, state: held.state, judgment: held.judgment, last: held.filed, slots: queuedQuestions(f.root) },
		{
			codes: [],
			lines: [
				`filed ${path("judgment.md")} of the research question ${FOLDER} in ${main.slice(0, 12)}`,
				`the research question ${FOLDER} is done`,
			],
			state: "done",
			judgment: { open: 1, line: null },
			last: [
				{ path: path("report-1.md"), commit: git(f.root, "rev-parse", "main~2") },
				{ path: path("report-2.md"), commit: git(f.root, "rev-parse", "main~1") },
				{ path: path("judgment.md"), commit: main },
			],
			slots: [],
		},
	);
});

// R-201 B4: the scan's refusal ends the question and frees its slot.
test("a question the scan refused ends refused with the refusal's code and message, files nothing and holds no slot", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	const message = "word 5 of the question has the form of a random key";
	await refuseRequest(
		{ version: 1, project: f.project, root: f.root, folder: FOLDER, question: QUESTION },
		{ code: "RESEARCH_SECRET", message },
	);
	await unlink(join(f.spool, `${f.project}.${FOLDER}.json`));
	const main = git(f.root, "rev-parse", "main");
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		[codes, lines, held.state, held.refusal, git(f.root, "rev-parse", "main"), queuedQuestions(f.root)],
		[
			[],
			[`the research question ${FOLDER} is refused: RESEARCH_SECRET`],
			"refused",
			{ code: "RESEARCH_SECRET", message },
			main,
			[],
		],
	);
});

// R-210 Change 2: a collected failed run stops the question; what was filed stays.
test("a question whose run 2 is collected failed ends failed with the run's kind and detail, keeps report 1 filed and holds no slot", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	await collected(f, 2, {
		state: "failed",
		failure: { kind: "timeout", detail: "timeout after 60000ms" },
		report: null,
	});
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		[codes, lines.at(-1), held.state, held.failure, held.filed, queuedQuestions(f.root)],
		[
			[],
			`the research question ${FOLDER} failed: timeout, run 2: timeout after 60000ms`,
			"failed",
			{ kind: "timeout", detail: "run 2: timeout after 60000ms" },
			[{ path: path("report-1.md"), commit: git(f.root, "rev-parse", "main") }],
			[],
		],
	);
});

/** Writes the submit's time `submitted` into the question's record of `f`. */
async function submittedAt(f: Fixture, submitted: string): Promise<void> {
	const file = join(f.root, ".limen", "research", `${FOLDER}.json`);
	await writeFile(file, JSON.stringify({ ...(await record(f)), submitted }));
}

// B8 (a): the scan makes the results folder before it removes the spool's file, so a record with none of the three
// lost its request.
test("a queued question with no spool request, no refusal and no results folder ends failed, its request lost, once two sweep periods passed", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	await unlink(join(f.spool, `${f.project}.${FOLDER}.json`));
	await submittedAt(f, new Date(Date.now() - 2.5 * 60_000).toISOString());
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		[codes, lines, held.state, held.failure, queuedQuestions(f.root)],
		[
			[],
			[`the research question ${FOLDER} failed: request-lost, its request was lost`],
			"failed",
			{ kind: "request-lost", detail: "its request was lost" },
			[],
		],
	);
});

// B8 (a): the grace covers the scan's minute between the submit and its take.
test("a queued question with no spool request, no refusal and no results folder stays queued within two sweep periods of its submit", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	await unlink(join(f.spool, `${f.project}.${FOLDER}.json`));
	await submittedAt(f, new Date(Date.now() - 90_000).toISOString());
	const { lines } = await step(f);
	assert.deepEqual([lines, (await record(f)).state], [[], "queued"]);
});

// B8 (a): a request still in the spool is the scan's to take, however old.
test("a queued question whose request waits in the spool stays queued past two sweep periods", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	await submittedAt(f, "2026-12-01T10:00:00.000Z");
	const { lines } = await step(f);
	assert.deepEqual([lines, (await record(f)).state], [[], "queued"]);
});

// B8 (a): the scan makes the results folder when it takes the request, so a question whose run 1 runs past the grace
// has that folder and lost no request.
test("a queued question with no spool request and no refusal but with its results folder stays queued past two sweep periods and holds its slot", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await submittedAt(f, new Date(Date.now() - 2.5 * 60_000).toISOString());
	const { lines, codes } = await step(f);
	assert.deepEqual(
		[codes, lines, (await record(f)).state, queuedQuestions(f.root).map(({ folder }) => folder)],
		[[], [], "queued", [FOLDER]],
	);
});

// B9 (a), G1.10: off means no module behaviour, so the question ends and nothing is filed for it afterwards.
test("a queued question of a project whose research module is off ends failed, module off, and its collected run is not filed", async (t) => {
	const f = await fixture(t, { off: true });
	await queued(f);
	await collected(f, 1);
	const main = git(f.root, "rev-parse", "main");
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		[codes, lines, held.state, held.failure, held.filed, git(f.root, "rev-parse", "main"), queuedQuestions(f.root)],
		[
			[],
			[`the research question ${FOLDER} failed: module-off, the research module is off`],
			"failed",
			{ kind: "module-off", detail: "the research module is off" },
			undefined,
			main,
			[],
		],
	);
	assert.deepEqual((await step(f)).lines, []);
});

// B8 (a): a request a job wrote past the submit has no record, so nothing of it reaches spec/.
test("a results folder of the project with no record gets one line that names its folder, and nothing is filed", async (t) => {
	const f = await fixture(t);
	const stray = "2026-12-11-written-past-the-submit";
	await makeResultsFolder({ project: f.project, folder: stray });
	const main = git(f.root, "rev-parse", "main");
	const { lines, codes } = await step(f);
	assert.deepEqual(
		[codes, lines, git(f.root, "rev-parse", "main")],
		[
			[],
			[
				`the research state holds results of ${stray}, which no question of this project records; nothing is filed for it`,
			],
			main,
		],
	);
});

// B6 (i): a failed try keeps the file pending with its reason, and the next sweep run tries again.
test("FILING_NOT_ON_MAIN: a checkout off main keeps report 1 pending with that reason, and the next run on main files it and drops the reason", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	git(f.root, "checkout", "-q", "-b", "elsewhere");
	const off = await step(f);
	const pending = (await record(f)).pending;
	git(f.root, "checkout", "-q", "main");
	const again = await step(f);
	const held = await record(f);
	assert.deepEqual(
		{
			codes: off.codes,
			pending,
			again: again.codes,
			now: [held.pending, held.filed],
		},
		{
			codes: ["FILING_NOT_ON_MAIN"],
			pending: {
				file: "report-1.md",
				reason: `the report 1 of ${FOLDER} waits: HEAD of ${f.root} is refs/heads/elsewhere, not refs/heads/main, and its filing commits on main in this checkout; check out main and end the merge there (FILING_NOT_ON_MAIN)`,
			},
			again: [],
			now: [undefined, [{ path: path("report-1.md"), commit: git(f.root, "rev-parse", "main") }]],
		},
	);
});

/** The project's wakes of `f`, each as `<kind> <key>`. */
const wakesOf = (f: Fixture) => projectWakes(f.root).wakes.map(({ kind, key }) => `${kind} ${key}`);

// R-215 Change 1, B13: the coordinator hears a question once, when it ends, and never while it waits for its runs.
test("a question that ends done leaves one project's wake research keyed by its folder, none before, and a run again leaves no other", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1);
	await collected(f, 2);
	await step(f);
	const waiting = wakesOf(f);
	await collected(f, 3);
	await step(f);
	const ended = wakesOf(f);
	await step(f);
	assert.deepEqual([waiting, ended, wakesOf(f)], [[], [`research ${FOLDER}`], [`research ${FOLDER}`]]);
});

// R-215 Change 1, B13: the scan's refusal ends the question, so its coordinator hears of it as of a judgment.
test("a question the scan refused leaves one project's wake research keyed by its folder", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	await refuseRequest(
		{ version: 1, project: f.project, root: f.root, folder: FOLDER, question: QUESTION },
		{ code: "RESEARCH_NO_SOURCE", message: "the question names no source" },
	);
	await unlink(join(f.spool, `${f.project}.${FOLDER}.json`));
	await step(f);
	assert.deepEqual([(await record(f)).state, wakesOf(f)], ["refused", [`research ${FOLDER}`]]);
});

// R-215 Change 1, B13: a failed run ends the question, so its coordinator hears of it as of a judgment.
test("a question whose run failed leaves one project's wake research keyed by its folder", async (t) => {
	const f = await fixture(t);
	await queued(f);
	await collected(f, 1, { state: "failed", failure: { kind: "exit", detail: "pi exited 1" }, report: null });
	await step(f);
	assert.deepEqual([(await record(f)).state, wakesOf(f)], ["failed", [`research ${FOLDER}`]]);
});

// T-38 (3), as the escalation step leaves the wake a cut run left none of: the end is written first, so a run cut before
// its wake leaves a question that ended with none, and the next run leaves it.
test("a question that ended with no wake, as a run cut before it leaves one, gets its wake from the next run", async (t) => {
	const f = await fixture(t);
	await queueQuestion({ root: f.root, project: f.project, folder: FOLDER, question: QUESTION, session: null });
	const failure = { kind: "request-lost", detail: "its request was lost" };
	await writeFile(
		join(f.root, ".limen", "research", `${FOLDER}.json`),
		JSON.stringify({ ...(await record(f)), state: "failed", failure }),
	);
	const { lines, codes } = await step(f);
	assert.deepEqual([codes, lines, wakesOf(f)], [[], [], [`research ${FOLDER}`]]);
});

const MINUTE = 60_000;
/** An ISO time `minutes` from now: in the past when negative. */
const fromNow = (minutes: number) => new Date(Date.now() + minutes * MINUTE).toISOString();
/** The time 5 minutes after the ISO time `reset`, when the resume after that reset is due (A-016 (3)). */
const fiveAfter = (reset: string) => new Date(Date.parse(reset) + 5 * MINUTE).toISOString();

/** The fields of a run's end that the 5-hour limit stopped at `endedAt`, with the engine's reset `resetAt`. */
function limitEnd(resetAt: string | null, endedAt: string): Partial<RunEnd> {
	const failure = { kind: "quota", detail: "the subscription limit stopped the engine" } as const;
	return { state: "failed", failure, resetAt, report: null, endedAt };
}

/** The spool's request of the question of `f`, as JSON, or undefined while the spool holds none. */
async function spoolRequest(f: Fixture): Promise<unknown> {
	const text = await readFile(join(f.spool, `${f.project}.${FOLDER}.json`), "utf8").catch(() => undefined);
	return text === undefined ? undefined : JSON.parse(text);
}

// B11, B13: a run the 5-hour limit stopped keeps its question queued, holding its slot, until 5 minutes after the
// reset its collected end holds, and a wait wakes nobody, as a job's resume does not.
test("a question whose run is collected failed on the subscription limit stays queued with that end's reset and no resume, writes no request before the reset plus 5 minutes, and leaves no wake", async (t) => {
	const f = await fixture(t);
	await queued(f);
	const [resetAt, endedAt] = [fromNow(-4), fromNow(-60)];
	await collected(f, 1, limitEnd(resetAt, endedAt));
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		{
			codes,
			lines,
			state: held.state,
			quota: held.quota,
			slots: queuedQuestions(f.root).map(({ folder }) => folder),
			spool: await readdir(f.spool),
			wakes: wakesOf(f),
		},
		{
			codes: [],
			lines: [
				`the research question ${FOLDER} waits for the subscription limit's reset: run 1, resume 1 of 3 at ${fiveAfter(resetAt)}`,
			],
			state: "queued",
			quota: { run: 1, endedAt, resetAt, resumes: 0, due: fiveAfter(resetAt), requeued: false },
			slots: [FOLDER],
			spool: [],
			wakes: [],
		},
	);
});

// B11, D-251 (12): at the reset plus 5 minutes the step writes the question's request again, in the submit's form,
// which the research account's scan takes as the re-queue of the stopped run, and counts the resume once.
test("a question whose run's reset passed 5 minutes ago gets its request written in the spool again, in the submit's form, with one resume counted, and a run again writes nothing more", async (t) => {
	const f = await fixture(t);
	await queued(f);
	const [resetAt, endedAt] = [fromNow(-6), fromNow(-60)];
	await collected(f, 1, limitEnd(resetAt, endedAt));
	const first = await step(f);
	const again = await step(f);
	assert.deepEqual(
		{
			codes: [first.codes, again.codes],
			lines: [first.lines, again.lines],
			request: await spoolRequest(f),
			quota: (await record(f)).quota,
		},
		{
			codes: [[], []],
			lines: [[`queued the research question ${FOLDER} again after the subscription limit: run 1, resume 1 of 3`], []],
			request: { version: 1, project: f.project, root: f.root, folder: FOLDER, question: QUESTION },
			quota: { run: 1, endedAt, resetAt, resumes: 1, due: fiveAfter(resetAt), requeued: true },
		},
	);
});

/**
 * Writes the usage reading taken at `readAt` whose 5-hour window is full and resets at `resetsAt` into the seat folder
 * this process's `LIMEN_HOME` names, which the test makes its own, in the format of src/project/provider-usage.ts.
 */
async function usageReading(t: TestContext, readAt: string, resetsAt: string): Promise<void> {
	const home = await realpath(await mkdtemp(join(tmpdir(), "limen-research-step-home-")));
	t.after(() => rm(home, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_HOME: home });
	await mkdir(join(home, ".limen"));
	const windows = { fiveHour: { utilization: 100, resetsAt }, sevenDay: { utilization: 10, resetsAt: null } };
	const reading = { version: 1, attemptedAt: readAt, failure: null, readAt, windows };
	await writeFile(join(home, ".limen", "usage.json"), JSON.stringify(reading));
}

// A-016 (1), (4): an end that holds no reset takes the reset of the shared usage reading taken after it, which reaches
// the record only as the time of the resume, never as the end's reset.
test("a question whose run's end holds no reset takes the usage reading's reset: its request is written 5 minutes after it, and its record keeps no reset of its own", async (t) => {
	const f = await fixture(t);
	await queued(f);
	const [reset, endedAt] = [fromNow(-6), fromNow(-30)];
	await usageReading(t, fromNow(-1), reset);
	await collected(f, 1, limitEnd(null, endedAt));
	const { lines, codes } = await step(f);
	assert.deepEqual(
		{ codes, lines, request: (await spoolRequest(f)) !== undefined, quota: (await record(f)).quota },
		{
			codes: [],
			lines: [`queued the research question ${FOLDER} again after the subscription limit: run 1, resume 1 of 3`],
			request: true,
			quota: { run: 1, endedAt, resetAt: null, resumes: 1, due: fiveAfter(reset), requeued: true },
		},
	);
});

// A-016 (5), D-251 (12): after 3 resumes a fourth stop on the limit ends the question, which frees its slot and leaves
// its wake as any failure does (R-215).
test("a question whose run stops on the subscription limit again after 3 resumes ends failed, kind quota-exhausted, holds no slot and leaves its wake", async (t) => {
	const f = await fixture(t);
	await queued(f);
	for (const minutes of [-90, -80, -70]) {
		await collected(f, 1, limitEnd(fromNow(-10), fromNow(minutes)));
		assert.deepEqual((await step(f)).codes, []);
		// As the research account's scan takes the request: it removes the stopped run, then the spool's file.
		await rm(join(f.state, "results", `${f.project}.${FOLDER}`, "1"), { recursive: true });
		await unlink(join(f.spool, `${f.project}.${FOLDER}.json`));
	}
	await collected(f, 1, limitEnd(fromNow(-10), fromNow(-60)));
	const { lines, codes } = await step(f);
	const held = await record(f);
	assert.deepEqual(
		{ codes, lines, state: held.state, failure: held.failure, slots: queuedQuestions(f.root), wakes: wakesOf(f) },
		{
			codes: [],
			lines: [
				`the research question ${FOLDER} failed: quota-exhausted, run 1: the subscription limit stopped it again after 3 resumes`,
			],
			state: "failed",
			failure: { kind: "quota-exhausted", detail: "run 1: the subscription limit stopped it again after 3 resumes" },
			slots: [],
			wakes: [`research ${FOLDER}`],
		},
	);
});

// Migration: a record of R-200's form, six fields and state queued, reads, holds its slot and is advanced.
test("a record of R-200's form holds its slot and gets report-1.md filed by the step", async (t) => {
	const f = await fixture(t);
	await queued(f);
	const r200 = {
		version: 1,
		folder: FOLDER,
		question: QUESTION,
		submitted: "2026-12-10T09:00:00.000Z",
		session: null,
		state: "queued",
	};
	await writeFile(join(f.root, ".limen", "research", `${FOLDER}.json`), `${JSON.stringify(r200, null, "\t")}\n`);
	const slots = queuedQuestions(f.root).map(({ folder }) => folder);
	await collected(f, 1);
	const { codes } = await step(f);
	assert.deepEqual(
		[slots, codes, (await record(f)).filed],
		[[FOLDER], [], [{ path: path("report-1.md"), commit: git(f.root, "rev-parse", "main") }]],
	);
});
