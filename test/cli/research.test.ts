// `limen research submit` (src/research/submission.ts): the registered coordinator's question, queued for the research
// account as its record in the project's `.limen/research/` and its request in the spool, under a folder name built
// from its words (D-251 (3), (7)); each refusal with the snapshot and the spool unchanged (T-38); and the job slot a
// queued question holds, against another question and a spawn, until it ends (D-251 (10), R-200, R-202).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdir } from "node:fs/promises";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { copyLayout } from "../../src/project/published-copy.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	limen,
	moduleRequest,
	type Run,
	registerThisProcess,
	republish,
	type TestProject,
	testProject,
	writeLimits,
} from "../test-project.ts";

/** A test project with its spool folder beside it, which the knob LIMEN_RESEARCH_SPOOL names for each submit. */
type Research = { readonly p: TestProject; readonly spool: string };

/** The spool folder of a test project, from its root, as the snapshot's extra folder names it. */
const SPOOL = "../spool";
/** A question that names its source, and the slug of its words without the URL, cut at a word within 40 characters. */
const QUESTION = "Why does URL.parse return null where new URL throws? Read https://nodejs.org/api/url.html";
const SLUG = "why-does-url-parse-return-null-where-new";
/** The form of a folder's name: the submit's local date, then the slug. */
const DATED = /^\d{4}-\d{2}-\d{2}-/;

/**
 * A fresh test project whose published limits switch the research module on, unless `off`, with maxJobs `maxJobs` (the
 * fixture's otherwise), this process its registered coordinator unless `stranger`, and an empty spool folder.
 */
async function researching(
	t: TestContext,
	options: { readonly off?: true; readonly stranger?: true; readonly maxJobs?: number } = {},
): Promise<Research> {
	const p = await testProject();
	t.after(() => p.cleanup());
	const limits = options.maxJobs === undefined ? {} : { maxJobs: options.maxJobs };
	await writeLimits(p.root, { ...limits, modules: { research: options.off === undefined } });
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	if (options.stranger === undefined) {
		await registerThisProcess(p.root);
	}
	const spool = join(p.parent, "spool");
	await mkdir(spool);
	return { p, spool };
}

/** Runs `limen research submit <question>` in the project, with its spool, or the folder `spool` in its place. */
function submit(r: Research, question: string, spool = r.spool): Run {
	return limen(r.p, ["research", "submit", question], { env: { LIMEN_RESEARCH_SPOOL: spool } });
}

/** A submit of `question` with the snapshot of the project and the spool before it and after it (T-38 (4)). */
function refusedSubmit(r: Research, question: string, spool = r.spool) {
	const before = snapshot(r.p.root, [SPOOL]);
	const run = submit(r, question, spool);
	return { run, before, after: snapshot(r.p.root, [SPOOL]) };
}

/** The names of the question records of the test project, in order. */
function records(r: Research): string[] {
	const folder = join(r.p.root, ".limen", "research");
	return existsSync(folder) ? readdirSync(folder).sort() : [];
}

/** The JSON of `file`. */
const json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** The folder a successful submit names in its text, `queued <folder>: …`. */
function queuedFolder(run: Run): string {
	assert.equal(run.status, 0, run.stderr);
	return /^queued (\S+):/.exec(outputText(run))?.[1] ?? "";
}

// D-251 (3), (7); R-200 Change 5: the record holds the slot, and the spool's file names the project's id first.
test("limen research submit: a question is queued as <date>-<slug>, its slug cut at a word within 40 characters: its record, its request in the spool and its folder in the text", async (t) => {
	const r = await researching(t);
	const run = submit(r, QUESTION);
	const folder = queuedFolder(run);
	const id = coordinatorId(r.p.root);
	const record = json(join(r.p.root, ".limen", "research", `${folder}.json`));
	const submitted = typeof record === "object" && record !== null && "submitted" in record ? record.submitted : null;
	assert.deepEqual(
		[
			readOutcome(run),
			DATED.test(folder) && folder.slice(11),
			outputText(run),
			records(r),
			record,
			readdirSync(r.spool),
			json(join(r.spool, `${id}.${folder}.json`)),
		],
		[
			{ class: "ok", code: null, next: null },
			SLUG,
			`queued ${folder}: Why does URL.parse return null where…\n`,
			[`${folder}.json`],
			{ version: 1, folder, question: QUESTION, submitted, session: null, state: "queued" },
			[`${id}.${folder}.json`],
			{ version: 1, project: id, root: r.p.root, folder, question: QUESTION },
		],
	);
	assert.ok(typeof submitted === "string" && !Number.isNaN(Date.parse(submitted)), String(submitted));
});

// R-200 Decision 7, Decision 10 (2): a URL gives no slug words, and a question of none takes the word question.
test("limen research submit: a question whose words are only URLs is queued as <date>-question", async (t) => {
	const r = await researching(t);
	const folder = queuedFolder(submit(r, "https://nodejs.org/api/url.html https://example.com/docs?"));
	assert.deepEqual([DATED.test(folder) && folder.slice(11), records(r)], ["question", [`${folder}.json`]]);
});

// D-251 (3): a name a project's question or spec/research/ holds already takes the next free number.
test("limen research submit: a name that a queued question or a folder of spec/research/ holds takes -2, then -3", async (t) => {
	const r = await researching(t);
	const first = queuedFolder(submit(r, QUESTION));
	await mkdir(join(r.p.root, "spec", "research", `${first}-2`), { recursive: true });
	const second = queuedFolder(submit(r, QUESTION));
	assert.deepEqual([second, records(r)], [`${first}-3`, [`${first}-3.json`, `${first}.json`]]);
});

test("RESEARCH_TOO_LONG: a question of 2,001 characters exits 1, names both numbers, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t);
	const question = `Read https://nodejs.org/api/url.html ${"a".repeat(1964)}`;
	const { run, before, after } = refusedSubmit(r, question);
	assert.deepEqual(
		[[...question].length, run.status, readOutcome(run), outputText(run), after],
		[
			2001,
			1,
			{ class: "refused", code: "RESEARCH_TOO_LONG", next: null },
			"the question has 2,001 characters, more than the 2,000 a research question may have; shorten it and submit it again\n",
			before,
		],
		run.stderr,
	);
});

// A-008: no message holds the text the scanner found.
test("RESEARCH_SECRET: a question that holds a GitHub token exits 1, names the form and not the token, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t);
	const token = `ghp_${"a1B2".repeat(9)}`;
	const { run, before, after } = refusedSubmit(r, `Why does ${token} fail at https://docs.github.com/en/rest?`);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes("a GitHub token"),
			`${run.stdout}${run.stderr}`.includes(token),
			after,
		],
		[1, { class: "refused", code: "RESEARCH_SECRET", next: null }, true, false, before],
		run.stderr,
	);
});

// R-200 Decision 9: a word of a digit and a letter, 20 characters or more, at 3.5 bits a character or more.
test("RESEARCH_SECRET: a question with a word of a random key's form exits 1, names the word's place and not the word, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t);
	const key = "Kq7Zp2Xv9Lm4Tb8Rw1Ns";
	const { run, before, after } = refusedSubmit(r, `Read https://nodejs.org/api/url.html and try ${key} there.`);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).startsWith("word 5 of the question "),
			`${run.stdout}${run.stderr}`.includes(key),
			after,
		],
		[1, { class: "refused", code: "RESEARCH_SECRET", next: null }, true, false, before],
		run.stderr,
	);
});

// D-251 (4): a question names its sources.
test("RESEARCH_NO_SOURCE: a question that names no source exits 1, names the two forms of a source, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t);
	const { run, before, after } = refusedSubmit(r, "Why does URL.parse return null where new URL throws?");
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("@<7 to 40 hexadecimal digits>"), after],
		[1, { class: "refused", code: "RESEARCH_NO_SOURCE", next: null }, true, before],
		run.stderr,
	);
});

// R-200 Decision 5: a seat without the research install's spool folder is the file system's failure (T-02).
test("RESEARCH_NO_SPOOL: a submit with no spool folder exits 4, names the folder, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t);
	const missing = join(r.p.parent, "no-spool");
	const { run, before, after } = refusedSubmit(r, QUESTION, missing);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(missing), after],
		[4, { class: "environment", code: "RESEARCH_NO_SPOOL", next: null }, true, before],
		run.stderr,
	);
});

// Gate 2 §2, T-41: only the registered coordinator submits (D-251 (10)).
test("NOT_COORDINATOR: a submit by a process that is no registered coordinator exits 1 and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t, { stranger: true });
	const { run, before, after } = refusedSubmit(r, QUESTION);
	assert.deepEqual(
		[run.status, readOutcome(run), after],
		[1, { class: "refused", code: "NOT_COORDINATOR", next: null }, before],
		run.stderr,
	);
});

// G1.11: research is a module, off by default.
test("MODULE_OFF: a submit with the research module off exits 1, names the file and the field, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t, { off: true });
	const { link } = copyLayout(r.p.root, r.p.env.LIMEN_COPY_ROOT);
	const { run, before, after } = refusedSubmit(r, QUESTION);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "MODULE_OFF", next: moduleRequest("research") },
			`the research module is off in this project; the owner switches it on in ${link}/.agents/limen/limits.json ("modules": {"research": true}) through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

/** The MAX_JOBS line of a start `what` while the one research question `folder` holds the one slot of the project. */
function questionHolds(r: Research, folder: string, what: string): string {
	const { link } = copyLayout(r.p.root, r.p.env.LIMEN_COPY_ROOT);
	return `maxJobs is 1 in ${link}/.agents/limen/limits.json, and 1 research question holds a slot: ${folder} (research question); ${what} would make 2 jobs run at once, so it refuses until a research question ends or the owner raises maxJobs through the owner channel's land-owner\n`;
}

// D-251 (10): a question holds one job slot of its project from its submit on, as a job does.
test("MAX_JOBS: a submit while a queued question holds the last slot exits 1, names the question as its holder, and leaves the snapshot and the spool unchanged", async (t) => {
	const r = await researching(t, { maxJobs: 1 });
	const folder = queuedFolder(submit(r, QUESTION));
	const { run, before, after } = refusedSubmit(r, "What does https://nodejs.org/api/fs.html say of rename?");
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "MAX_JOBS", next: "limen status" },
			questionHolds(r, folder, "this question"),
			before,
		],
		run.stderr,
	);
});

// D-251 (10): every start counts a queued question, a worker's spawn among them.
test("MAX_JOBS: a spawn while a queued question holds the last slot exits 1, names the question, and leaves the snapshot unchanged", async (t) => {
	const r = await researching(t, { maxJobs: 1 });
	const folder = queuedFolder(submit(r, QUESTION));
	const before = snapshot(r.p.root, [SPOOL]);
	const run = limen(r.p, ["spawn", "worker", "F001"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(r.p.root, [SPOOL])],
		[1, { class: "refused", code: "MAX_JOBS", next: "limen status" }, questionHolds(r, folder, "this start"), before],
		run.stderr,
	);
});

/** Writes `fields` over the record of the question `folder` of the project, as the research step ends it (R-202). */
function ended(r: Research, folder: string, fields: Readonly<Record<string, unknown>>): void {
	const file = join(r.p.root, ".limen", "research", `${folder}.json`);
	const record = json(file);
	writeFileSync(file, JSON.stringify({ ...(typeof record === "object" ? record : {}), ...fields }));
}

// D-251 (10), R-202 Change 2: a question holds its slot until it ends, done, refused or failed, and no longer.
test("a question that ended done, refused or failed holds no slot: the next submit takes the last one", async (t) => {
	const r = await researching(t, { maxJobs: 1 });
	const commit = "0123456789abcdef0123456789abcdef01234567";
	const ends: ReadonlyArray<(folder: string) => Readonly<Record<string, unknown>>> = [
		(folder) => ({
			state: "done",
			filed: ["report-1.md", "report-2.md", "judgment.md"].map((file) => ({
				path: `spec/research/${folder}/${file}`,
				commit,
			})),
			judgment: { open: 0, line: null },
		}),
		() => ({ state: "refused", refusal: { code: "RESEARCH_SECRET", message: "a key's form" } }),
		() => ({ state: "failed", failure: { kind: "timeout", detail: "run 1: timeout after 60000ms" } }),
	];
	const statuses: number[] = [];
	let folder = queuedFolder(submit(r, QUESTION));
	for (const end of ends) {
		ended(r, folder, end(folder));
		const next = submit(r, QUESTION);
		statuses.push(next.status);
		folder = next.status === 0 ? queuedFolder(next) : folder;
	}
	assert.deepEqual(statuses, [0, 0, 0]);
});

// T-38 (3), R-200 Decision 10 (9): the record is written first, and a request the spool refuses removes it again.
test("a submit whose request the spool refuses exits 4 and keeps no record, so the next submit takes the last slot", async (t) => {
	if (process.getuid?.() === 0) {
		t.skip("root writes into a folder of mode 0555");
		return;
	}
	const r = await researching(t, { maxJobs: 1 });
	await chmod(r.spool, 0o555);
	const failed = submit(r, QUESTION);
	const kept = records(r);
	await chmod(r.spool, 0o755);
	const folder = queuedFolder(submit(r, QUESTION));
	assert.deepEqual(
		[failed.status, readOutcome(failed).code, kept, records(r)],
		[4, "STEP_FAILED", [], [`${folder}.json`]],
		failed.stderr,
	);
});
