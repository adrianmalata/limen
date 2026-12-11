// src/research/runs.ts: a research run's hand-off, work folder, end file and collected run, each written and read back
// in temporary state folders, and the readers' refusals of a file another account or an engine wrote (R-210).
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { limitValue } from "../../src/limit-registry.ts";
import {
	collectedPath,
	collectRun,
	endPath,
	type HandOff,
	handOffName,
	handOffNames,
	type RunEnd,
	readCollected,
	readEnd,
	readHandOff,
	runOfName,
	runState,
	workFolder,
	writeEnd,
	writeHandOff,
} from "../../src/research/runs.ts";
import { withEnvironment } from "../environment.ts";

const PROJECT = "0123456789ab";
const FOLDER = "2026-12-11-why-does-url-parse";
const RUN = { project: PROJECT, folder: FOLDER, n: 1 } as const;
const HAND_OFF = {
	version: 1,
	...RUN,
	role: "researcher",
	question: "Why does URL.parse return null? Read https://nodejs.org/api/url.html",
	route: { provider: "p", model: "m", thinking: "high", timeout: 90 * 60_000 },
} as const satisfies HandOff;
const END = {
	version: 1,
	...RUN,
	role: "researcher",
	state: "done",
	failure: null,
	resetAt: null,
	report: "URL.parse returns null for an invalid URL.",
	startedAt: "2026-12-11T10:00:00.000Z",
	endedAt: "2026-12-11T10:20:00.000Z",
} as const satisfies RunEnd;

type Fixture = { readonly state: string; readonly run: string };

async function fixture(t: TestContext): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-runs-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [state, run] = [join(dir, "state"), join(dir, "run")];
	await Promise.all([mkdir(state), mkdir(run)]);
	withEnvironment(t, { LIMEN_RESEARCH_STATE: state, LIMEN_RESEARCH_RUN: run });
	return { state, run };
}

/** The text of a run's file as the module writes it: JSON with tabs and a line end. */
const fileText = (value: object) => `${JSON.stringify(value, null, "\t")}\n`;

test("a hand-off is written into runs/ of the scan's state, a file of mode 0600 in a folder of mode 0700, and read back whole", async (t) => {
	const f = await fixture(t);
	await writeHandOff(HAND_OFF);
	const name = `${PROJECT}.${FOLDER}.1.json`;
	assert.equal(handOffName(RUN), name);
	assert.deepEqual(await handOffNames(), [name]);
	assert.deepEqual(await readHandOff(name), HAND_OFF);
	assert.equal(await readFile(join(f.state, "runs", name), "utf8"), fileText(HAND_OFF));
	const modes = [await stat(join(f.state, "runs")), await stat(join(f.state, "runs", name))].map(
		(info) => info.mode & 0o777,
	);
	assert.deepEqual(modes, [0o700, 0o600]);
});

test("a hand-off is never replaced: a second write of its name fails with EEXIST and leaves the first", async (t) => {
	await fixture(t);
	await writeHandOff(HAND_OFF);
	await assert.rejects(writeHandOff({ ...HAND_OFF, question: "Another. Read https://example.org" }), {
		code: "EEXIST",
	});
	assert.deepEqual(await readHandOff(handOffName(RUN)), HAND_OFF);
});

test("a missing hand-off reads as none, and a name of another form is no hand-off and no name of the list", async (t) => {
	const f = await fixture(t);
	await mkdir(join(f.state, "runs"));
	await writeFile(join(f.state, "runs", "notes.json"), "{}\n");
	assert.equal(await readHandOff(handOffName(RUN)), undefined);
	assert.deepEqual(await readHandOff("notes.json"), { why: "a name that is not <project id>.<folder>.<n>.json" });
	assert.deepEqual(await handOffNames(), []);
	assert.deepEqual(runOfName(`${PROJECT}.${FOLDER}.2.json`), { ...RUN, n: 2 });
});

test("a hand-off whose project, folder or n is not its name's is no hand-off", async (t) => {
	const f = await fixture(t);
	await mkdir(join(f.state, "runs"));
	await writeFile(join(f.state, "runs", `${PROJECT}.${FOLDER}.2.json`), fileText(HAND_OFF));
	assert.deepEqual(await readHandOff(`${PROJECT}.${FOLDER}.2.json`), {
		why: "a hand-off whose project, folder or n is not its name's",
	});
});

// Decision 2: the request's folder text, which a job of the agents' account chooses, never names the engine's folder.
test("a run's work folder is the SHA-256 of its hand-off's name in the runner's state, and holds no text of the folder", async (t) => {
	const f = await fixture(t);
	const name = handOffName(RUN);
	const work = workFolder(name);
	assert.equal(runState(), f.run);
	assert.equal(work, join(f.run, "work", createHash("sha256").update(name).digest("hex")));
	assert.ok(!work.includes(FOLDER) && !work.includes("url-parse"), work);
});

test("an end file is written once into its work folder, mode 0600, and a second write returns false and leaves the first", async (t) => {
	await fixture(t);
	const work = workFolder(handOffName(RUN));
	await mkdir(work, { recursive: true });
	assert.equal(await writeEnd(work, END), true);
	assert.equal(await writeEnd(work, { ...END, report: "another" }), false);
	assert.deepEqual(await readEnd(endPath(work), RUN), END);
	assert.equal((await stat(endPath(work))).mode & 0o777, 0o600);
});

/** Writes `text` as the end file of the run's work folder; its path. */
async function endFile(text: string): Promise<string> {
	const work = workFolder(handOffName(RUN));
	await mkdir(work, { recursive: true });
	await writeFile(endPath(work), text);
	return endPath(work);
}

// T-10: the engine's unit can write its work folder, so the reader reads no more than the cap of a file of any size.
test("an end file of 1,048,576 bytes reads, and an end file of 1,048,577 bytes is no end", async (t) => {
	await fixture(t);
	const cap = limitValue("research-end-bytes");
	const base = Buffer.byteLength(fileText({ ...END, report: "" }));
	const full = { ...END, report: "x".repeat(cap - base) };
	assert.equal(Buffer.byteLength(fileText(full)), 1_048_576);
	assert.deepEqual(await readEnd(await endFile(fileText(full)), RUN), full);
	const over = fileText({ ...END, report: "x".repeat(cap - base + 1) });
	assert.deepEqual(await readEnd(await endFile(over), RUN), {
		why: "a file of 1,048,577 bytes, more than the 1,048,576 an end file may have",
	});
});

test("a symbolic link at an end file's name is no end, though it leads to one", async (t) => {
	const f = await fixture(t);
	const target = join(f.run, "elsewhere.json");
	await writeFile(target, fileText(END));
	const work = workFolder(handOffName(RUN));
	await mkdir(work, { recursive: true });
	await symlink(target, endPath(work));
	assert.deepEqual(await readEnd(endPath(work), RUN), { why: "a symbolic link" });
});

// A-008: a reason names the field and what it expects, never the value the file holds there.
test("an end file whose field is refused is no end, and the reason names the field and never its value", async (t) => {
	await fixture(t);
	const read = await readEnd(await endFile(fileText({ ...END, state: "finished-by-hand-secret" })), RUN);
	assert.deepEqual(read, { why: 'an end file whose state is not one of "done" or "failed"' });
	const kind = await readEnd(await endFile(fileText({ ...END, failure: { kind: "made-up", detail: "" } })), RUN);
	const why = kind !== undefined && "why" in kind ? kind.why : JSON.stringify(kind);
	assert.ok(why.startsWith("an end file whose failure.kind is not one of "), why);
	const extra = await readEnd(await endFile(fileText({ ...END, secretField: 1 })), RUN);
	assert.ok(extra !== undefined && "why" in extra && !extra.why.includes("secretField"), JSON.stringify(extra));
});

test("an end file of another run, one whose state and failure do not agree, and one with a reset time and no quota is no end", async (t) => {
	await fixture(t);
	const failure = { kind: "timeout", detail: "timeout after 10ms" };
	const cases = [
		{ ...END, n: 2 },
		{ ...END, failure },
		{ ...END, state: "failed" },
		{ ...END, state: "failed", failure, resetAt: "2026-12-11T15:00:00.000Z" },
	];
	const reasons = [];
	for (const end of cases) {
		const read = await readEnd(await endFile(fileText(end)), RUN);
		reasons.push(read !== undefined && "why" in read ? read.why : JSON.stringify(read));
	}
	assert.deepEqual(reasons, [
		"an end file whose project, folder or n is not its run's",
		"an end file whose state and failure do not agree",
		"an end file whose state and failure do not agree",
		"an end file with a resetAt and no quota failure",
	]);
	const quota = {
		...END,
		state: "failed",
		failure: { kind: "quota", detail: "error" },
		resetAt: "2026-12-11T15:00:00.000Z",
	};
	assert.deepEqual(await readEnd(await endFile(fileText(quota)), RUN), quota);
});

test("a collected run goes to results/<project>.<folder>/<n>/end.json of the scan's state, folders 0755 and file 0644, once", async (t) => {
	const f = await fixture(t);
	assert.equal(await readCollected(RUN), undefined);
	await collectRun(END);
	const path = join(f.state, "results", `${PROJECT}.${FOLDER}`, "1", "end.json");
	assert.equal(collectedPath(RUN), path);
	assert.deepEqual(await readCollected(RUN), END);
	const modes = [join(f.state, "results"), join(f.state, "results", `${PROJECT}.${FOLDER}`), join(path, ".."), path];
	assert.deepEqual(
		await Promise.all(modes.map(async (each) => (await stat(each)).mode & 0o777)),
		[0o755, 0o755, 0o755, 0o644],
	);
	await assert.rejects(collectRun({ ...END, report: "another" }), { code: "EEXIST" });
});
