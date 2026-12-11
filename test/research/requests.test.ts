// src/research/requests.ts: the one reader of a request in the spool, which the research account's scan takes it
// through (R-201 Change 3): a request it reads, and each file it finds no request, named in words that hold none of
// the file's text (A-008); and the queued request the scan writes with its runs' routes and reads back (R-214).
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
