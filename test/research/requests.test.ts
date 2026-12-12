// src/research/requests.ts: the one reader of a request in the spool, which the research account's scan takes it
// through (R-201 Change 3): a request it reads, and each file it finds no request, named in words that hold none of
// the file's text (A-008); the queued request the scan writes with its runs' routes and reads back (R-214); and a
// question's record in each of its states, one of R-200's form among them (R-202).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { limitValue } from "../../src/limit-registry.ts";
import { queueRequest, readQueuedRequest, readSpoolRequest } from "../../src/research/requests.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";

/** The project's root a request names, which the reader only hashes, and its id. */
const ROOT = "/home/agents/synchronizer";
const PROJECT = coordinatorId(ROOT);
const FOLDER = "2026-12-10-why-does-url-parse-return-null";
/** The request's file name in the spool: `<project id>.<folder>.json`. */
const NAME = `${PROJECT}.${FOLDER}.json`;
/** A question that no file name and no reason of the reader may hold. */
const QUESTION = "Why does URL.parse return null where new URL throws? Read https://nodejs.org/api/url.html";
const REQUEST = { version: 1, project: PROJECT, root: ROOT, folder: FOLDER, question: QUESTION } as const;

/** A new spool folder for the test `t`, removed after it. */
async function spool(t: TestContext): Promise<string> {
	const folder = await realpath(await mkdtemp(join(tmpdir(), "limen-spool-")));
	t.after(() => rm(folder, { recursive: true, force: true }));
	return folder;
}

/** Writes `text` as the spool's file `name` and reads it through the reader. */
async function read(t: TestContext, text: string, name = NAME) {
	const path = join(await spool(t), name);
	await writeFile(path, text);
	return readSpoolRequest(path);
}

/** The request's JSON with `fields` over the valid request's. */
const requestText = (fields: Readonly<Record<string, unknown>> = {}) => JSON.stringify({ ...REQUEST, ...fields });

/** Whether `why`, a reason the reader gives, holds no word of the question. */
const holdsNoQuestion = (why: string) => !QUESTION.split(" ").some((word) => word.length > 3 && why.includes(word));

test("a request of the submit's form is read with its five fields", async (t) => {
	assert.deepEqual(await read(t, `${JSON.stringify(REQUEST, null, "\t")}\n`), REQUEST);
});

test("a file of 16,385 bytes is no request, and one of 16,384 bytes is read", async (t) => {
	const most = limitValue("research-request-bytes");
	const padding = most - Buffer.byteLength(requestText());
	const exact = requestText({ question: `${QUESTION}${" ".repeat(padding)}` });
	assert.equal(Buffer.byteLength(exact), most);
	assert.deepEqual(await read(t, exact), { ...REQUEST, question: `${QUESTION}${" ".repeat(padding)}` });
	assert.deepEqual(await read(t, `${exact} `), {
		why: "a file of 16,385 bytes, more than the 16,384 a request may have",
	});
});

test("a name that is not <project id>.<folder>.json is no request, whatever the file holds", async (t) => {
	for (const name of [`${PROJECT}.${FOLDER}.txt`, `${PROJECT.slice(1)}.${FOLDER}.json`, `${PROJECT}.Folder.json`]) {
		assert.deepEqual(await read(t, requestText(), name), { why: "a name that is not <project id>.<folder>.json" });
	}
});

// AC-7: the reader opens with O_NOFOLLOW, so a link to a valid request is never read.
test("a symbolic link at a request's name is no request, though it leads to one", async (t) => {
	const folder = await spool(t);
	await writeFile(join(folder, "elsewhere"), requestText());
	await symlink(join(folder, "elsewhere"), join(folder, NAME));
	assert.deepEqual(await readSpoolRequest(join(folder, NAME)), { why: "a symbolic link" });
});

test("a folder and a FIFO at a request's name are no request, named by their kind", async (t) => {
	const folder = await spool(t);
	await mkdir(join(folder, NAME));
	assert.deepEqual(await readSpoolRequest(join(folder, NAME)), { why: "a folder" });
	const fifo = join(folder, `${PROJECT}.2026-12-10-other.json`);
	execFileSync("mkfifo", [fifo]);
	assert.deepEqual(await readSpoolRequest(fifo), { why: "a FIFO" });
});

test("a text that is not JSON, or no object, is no request", async (t) => {
	assert.deepEqual(await read(t, `${QUESTION}\n`), { why: "a text that is not JSON" });
	assert.deepEqual(await read(t, JSON.stringify([QUESTION])), { why: "a text that is not an object" });
});

test("a request whose field is refused is no request, and the reason names the field and never its value", async (t) => {
	const cases: ReadonlyArray<readonly [Readonly<Record<string, unknown>>, string]> = [
		[{ version: 2 }, "a request whose version is not 1"],
		[{ project: "XYZ" }, "a request whose project is not a project's id, 12 hexadecimal digits"],
		[{ root: "home/agents/synchronizer" }, "a request whose root is not an absolute path"],
		[{ question: [QUESTION] }, "a request whose question is not a string"],
		[{ folder: QUESTION }, "a request whose folder is not a question's folder name, <YYYY-MM-DD>-<slug>"],
	];
	for (const [fields, why] of cases) {
		const found = await read(t, requestText(fields));
		assert.ok("why" in found, JSON.stringify(found));
		assert.ok(found.why.startsWith(why), found.why);
		assert.ok(holdsNoQuestion(found.why), found.why);
	}
});

test("a request with a field of no request's names none of the field's text", async (t) => {
	const found = await read(t, requestText({ [QUESTION]: QUESTION }));
	assert.deepEqual(found, {
		why: "a request with a field that is not one of the fields version, project, root, folder or question",
	});
});

test("a request whose project or folder is not its file's name is no request", async (t) => {
	const other = coordinatorId("/home/agents/ledger");
	assert.deepEqual(await read(t, requestText({ project: other, root: "/home/agents/ledger" })), {
		why: "a request whose project or folder is not its file's name",
	});
	assert.deepEqual(await read(t, requestText({ folder: "2026-12-10-other" })), {
		why: "a request whose project or folder is not its file's name",
	});
});

test("a request whose project is not the id of its root is no request", async (t) => {
	assert.deepEqual(await read(t, requestText({ root: "/home/agents/ledger" })), {
		why: "a request whose project is not the id of its root",
	});
});

/** The routes of a question's three runs, two researchers' and the judge's, each another model (D-251 (2)). */
const ROUTES = [
	{ provider: "openai-codex", model: "gpt-6.1-sol", thinking: "high", timeout: 2_400_000 },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "high", timeout: 3_000_000 },
	{ provider: "pi-claude", model: "claude-opus-5-5", thinking: "xhigh", timeout: 2_700_000 },
] as const;

/** A new state folder of the research account for the test `t`, through its knob; its queue folder. */
async function queueFolder(t: TestContext): Promise<string> {
	const state = await realpath(await mkdtemp(join(tmpdir(), "limen-research-state-")));
	t.after(() => rm(state, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_RESEARCH_STATE: state });
	return join(state, "queue");
}

// R-214 Change 2: the scan reads every route of a question's runs when it queues it, so each run is handed its own.
test("a queued request holds the request whole and the routes of its three runs in run order, and reads back as written", async (t) => {
	const queue = await queueFolder(t);
	await queueRequest(REQUEST, ROUTES);
	assert.deepEqual(JSON.parse(await readFile(join(queue, NAME), "utf8")), { ...REQUEST, routes: ROUTES });
	assert.deepEqual(await readQueuedRequest(NAME), { ...REQUEST, routes: ROUTES });
});

/** Writes `value` as the queued request `NAME` into a new queue folder for the test `t`, and reads it back. */
async function readQueued(t: TestContext, value: Readonly<Record<string, unknown>>) {
	const queue = await queueFolder(t);
	await mkdir(queue);
	await writeFile(join(queue, NAME), JSON.stringify(value));
	return readQueuedRequest(NAME);
}

// R-214 Migration: nothing of research ran on the seat, so a queued request of R-210's form, one route, is none, with
// a reason.
test("a queued request that holds one route in place of its runs' routes is none, and the reason names the fields a queued request holds", async (t) => {
	assert.deepEqual(await readQueued(t, { ...REQUEST, route: ROUTES[0] }), {
		why: "a queued request with a field that is not one of the fields version, project, root, folder, question or routes",
	});
});

// R-214 Change 3: the scan hands run n the queued request's route n, so the request holds one for each run.
test("a queued request whose routes are those of two runs only is none, and the reason says a question has two researchers and a judge", async (t) => {
	assert.deepEqual(await readQueued(t, { ...REQUEST, routes: ROUTES.slice(0, 2) }), {
		why: "a queued request whose routes are not one for each run of its question, two researchers and a judge",
	});
});

/** A record of R-200's form: its six fields, state queued (R-202 Migration). */
const R200_RECORD = {
	version: 1,
	folder: FOLDER,
	question: QUESTION,
	submitted: "2026-12-10T09:00:00.000Z",
	session: null,
	state: "queued",
} as const;

/** A new project folder for the test `t` whose `.limen/research/` holds each of `records` under its folder's name. */
async function withRecords(t: TestContext, records: readonly Readonly<Record<string, unknown>>[]): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-research-records-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, ".limen", "research"), { recursive: true });
	for (const record of records) {
		await writeFile(join(root, ".limen", "research", `${String(record.folder)}.json`), JSON.stringify(record));
	}
	return root;
}

// R-202 Migration, B7: version 1 keeps R-200's records, and a field added later is optional.
test("a record of R-200's form reads as queued, with none of the fields of a later state", async (t) => {
	const { questionRecords } = await import("../../src/research/requests.ts");
	const root = await withRecords(t, [R200_RECORD]);
	assert.deepEqual(questionRecords(root), [R200_RECORD]);
});

const COMMIT = "0123456789abcdef0123456789abcdef01234567";

// B7: done, refused and failed end a question, each with the fields that say how.
test("records of the states after queued read with their fields: done with its filed files and its judgment's count, refused with its refusal, failed with its failure and a pending filing", async (t) => {
	const { questionRecords } = await import("../../src/research/requests.ts");
	const filed = (folder: string, file: string) => ({ path: `spec/research/${folder}/${file}`, commit: COMMIT });
	const done = {
		...R200_RECORD,
		folder: "2026-12-10-a",
		state: "done",
		filed: ["report-1.md", "report-2.md", "judgment.md"].map((file) => filed("2026-12-10-a", file)),
		judgment: { open: 2, line: null },
	};
	const refused = {
		...R200_RECORD,
		folder: "2026-12-10-b",
		state: "refused",
		refusal: { code: "RESEARCH_SECRET", message: "word 5 of the question has the form of a random key" },
	};
	const failed = {
		...R200_RECORD,
		folder: "2026-12-10-c",
		state: "failed",
		filed: [filed("2026-12-10-c", "report-1.md")],
		pending: { file: "report-2.md", reason: "the checkout is off main (FILING_NOT_ON_MAIN)" },
		failure: { kind: "timeout", detail: "run 2: timeout after 60000ms" },
	};
	const root = await withRecords(t, [done, refused, failed]);
	assert.deepEqual(questionRecords(root), [done, refused, failed]);
});

// A-113, R-217 Migration: a judgment that holds no divergence line counts nothing and names no line; the count and the
// line that breaks a judgment's form, which records written before it hold, read as before.
test("A-113: a done record's judgment reads as a count, as the line that breaks its form, or as no divergence line", async (t) => {
	const { questionRecords } = await import("../../src/research/requests.ts");
	const judgments = [
		{ open: 0, line: null },
		{ open: null, line: 3 },
		{ open: null, line: null },
	];
	const records = judgments.map((judgment, index) => {
		const folder = `2026-12-12-${"abc"[index]}`;
		const filed = ["report-1.md", "report-2.md", "judgment.md"].map((file) => ({
			path: `spec/research/${folder}/${file}`,
			commit: COMMIT,
		}));
		return { ...R200_RECORD, folder, state: "done", filed, judgment };
	});
	const root = await withRecords(t, records);
	assert.deepEqual(
		questionRecords(root).map(({ judgment }) => judgment),
		judgments,
	);
});

// T-27 (2): a record whose state and fields disagree is damaged, so no reader guesses which one holds.
test("a record whose state and fields disagree, or whose filed file is no file of its folder, is BAD_DATA naming the field", async (t) => {
	const { questionRecords } = await import("../../src/research/requests.ts");
	const cases: ReadonlyArray<readonly [Readonly<Record<string, unknown>>, string]> = [
		[{ state: "refused" }, "refusal"],
		[{ state: "failed" }, "failure"],
		[{ state: "done" }, "judgment"],
		[{ refusal: { code: "MODULE_OFF", message: "off" } }, "refusal"],
		[{ filed: [{ path: "spec/research/2026-12-10-other/report-1.md", commit: COMMIT }] }, "filed.0.path"],
	];
	const fields: unknown[] = [];
	for (const [changed] of cases) {
		const root = await withRecords(t, [{ ...R200_RECORD, ...changed }]);
		try {
			questionRecords(root);
			fields.push("read");
		} catch (error) {
			fields.push(error instanceof Error && "field" in error ? [Reflect.get(error, "code"), error.field] : error);
		}
	}
	assert.deepEqual(
		fields,
		cases.map(([, field]) => ["BAD_DATA", field]),
	);
});
