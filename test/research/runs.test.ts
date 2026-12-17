// src/research/runs.ts: a research run's hand-off, work folder, end file and collected run, written and read back.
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
	failedSource,
	fetchedSources,
	type HandOff,
	handOffName,
	handOffNames,
	hasSourcesIndex,
	keepSource,
	makeSourcesFolder,
	type RunEnd,
	readCollected,
	readEnd,
	readHandOff,
	runOfName,
	runState,
	workFolder,
	writeEnd,
	writeHandOff,
	writeSourcesIndex,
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

/** A failure of another kind than quota, which an end file of a failed run may hold. */
const TIMEOUT = { kind: "timeout", detail: "timeout after 10ms" };
/** The reset time of an end file's quota failure. */
const RESET_AT = "2026-12-11T15:00:00.000Z";

/** Why the reader refuses `end` written as run 1's end file, or the whole read when it does not refuse it. */
async function refusal(end: object): Promise<string> {
	const read = await readEnd(await endFile(fileText(end)), RUN);
	return read !== undefined && "why" in read ? read.why : JSON.stringify(read);
}

test("an end file of another run is no end", async (t) => {
	await fixture(t);
	assert.equal(await refusal({ ...END, n: 2 }), "an end file whose project, folder or n is not its run's");
});

test("an end file whose state is done and that holds a failure is no end", async (t) => {
	await fixture(t);
	assert.equal(await refusal({ ...END, failure: TIMEOUT }), "an end file whose state and failure do not agree");
});

test("an end file whose state is failed and that holds no failure is no end", async (t) => {
	await fixture(t);
	assert.equal(await refusal({ ...END, state: "failed" }), "an end file whose state and failure do not agree");
});

test("an end file with a reset time and a failure of another kind than quota is no end", async (t) => {
	await fixture(t);
	const end = { ...END, state: "failed", failure: TIMEOUT, resetAt: RESET_AT };
	assert.equal(await refusal(end), "an end file with a resetAt and no quota failure");
});

test("an end file of a quota failure with its reset time reads whole", async (t) => {
	await fixture(t);
	const quota = { ...END, state: "failed", failure: { kind: "quota", detail: "error" }, resetAt: RESET_AT };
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

/** A page the question names, the text the fetch kept of it, and a page whose fetch failed. */
const PAGE = "https://nodejs.org/api/url.html";
const PAGE_TEXT = "URL.parse(input) returns null when input cannot be parsed.\n";
const MISSING = "https://nodejs.org/api/other.html";
/** The folder of the collected run `RUN` in the state folder `state`, which holds its end, its index and its sources. */
const runFolder = (state: string) => join(state, "results", `${PROJECT}.${FOLDER}`, "1");
/** The file of a kept source: the SHA-256 hex of its key in the run's `sources/`. */
const sourceFile = (state: string, form: string) =>
	join(runFolder(state), "sources", createHash("sha256").update(form).digest("hex"));

/** The collected run `RUN` with its sources folder, `PAGE` kept and `MISSING` failed, indexed as the fetch does. */
async function fetchedRun(): Promise<void> {
	await collectRun(END);
	assert.equal(await makeSourcesFolder(RUN), undefined);
	const kept = await keepSource(RUN, PAGE, Buffer.from(PAGE_TEXT));
	await writeSourcesIndex(RUN, [kept, failedSource(MISSING, "the server answered 404")]);
}

// R-211 Change 2, R-199 Decision 9: R-202's check looks a text up by the key the fetch kept it under.
test("a collected run's fetched sources are found by their key, and a failed key or another form finds nothing", async (t) => {
	const f = await fixture(t);
	assert.equal(await hasSourcesIndex(RUN), false);
	await fetchedRun();
	assert.equal(await hasSourcesIndex(RUN), true);
	const fetched = await fetchedSources(RUN);
	assert.deepEqual(
		[fetched(PAGE), fetched(MISSING), fetched("https://nodejs.org/api/")],
		[PAGE_TEXT, undefined, undefined],
	);
	assert.equal(await readFile(sourceFile(f.state, PAGE), "utf8"), PAGE_TEXT);
	assert.deepEqual(JSON.parse(await readFile(join(runFolder(f.state), "sources.json"), "utf8")), {
		version: 1,
		sources: [
			{ form: PAGE, file: createHash("sha256").update(PAGE).digest("hex"), status: "fetched", bytes: 59, reason: null },
			{ form: MISSING, file: null, status: "failed", bytes: null, reason: "the server answered 404" },
		],
	});
});

// Decision 2: the folder is made once, so a second make finds what is there and makes nothing.
test("a run's sources folder is made once, mode 0755, and a second make gives what stands there", async (t) => {
	const f = await fixture(t);
	await collectRun(END);
	assert.equal(await makeSourcesFolder(RUN), undefined);
	assert.equal((await stat(join(runFolder(f.state), "sources"))).mode & 0o777, 0o755);
	assert.equal((await makeSourcesFolder(RUN))?.isDirectory(), true);
});

// B14: a kept source is written once, so no later write changes the text a quote is checked in.
test("a kept source is never replaced: a second keep of its key fails with EEXIST and leaves the first", async (t) => {
	const f = await fixture(t);
	await collectRun(END);
	assert.equal(await makeSourcesFolder(RUN), undefined);
	await keepSource(RUN, PAGE, Buffer.from("x"));
	await assert.rejects(keepSource(RUN, PAGE, Buffer.from("y")), { code: "EEXIST" });
	assert.equal(await readFile(sourceFile(f.state, PAGE), "utf8"), "x");
});

test("a symbolic link at a fetched source's file finds nothing, though it leads to the text", async (t) => {
	const f = await fixture(t);
	await fetchedRun();
	const elsewhere = join(f.state, "elsewhere");
	await writeFile(elsewhere, PAGE_TEXT);
	await rm(sourceFile(f.state, PAGE));
	await symlink(elsewhere, sourceFile(f.state, PAGE));
	assert.equal((await fetchedSources(RUN))(PAGE), undefined);
});

test("a run with no index, an index that does not read, or an index whose file is not its key's finds nothing", async (t) => {
	const f = await fixture(t);
	await fetchedRun();
	const index = join(runFolder(f.state), "sources.json");
	const written = await readFile(index, "utf8");
	await rm(index);
	assert.equal((await fetchedSources(RUN))(PAGE), undefined);
	await writeFile(index, "not json");
	assert.equal((await fetchedSources(RUN))(PAGE), undefined);
	await writeFile(index, written.replace(/"file": "[0-9a-f]+"/, `"file": "${"0".repeat(64)}"`));
	assert.equal((await fetchedSources(RUN))(PAGE), undefined);
	await writeFile(index, written);
	assert.equal((await fetchedSources(RUN))(PAGE), PAGE_TEXT);
});

// T-10: the reader reads no source larger than the fetch keeps.
test("a fetched source of 5,242,881 bytes finds nothing, and one of 5,242,880 bytes is found", async (t) => {
	const f = await fixture(t);
	await fetchedRun();
	const cap = limitValue("research-source-bytes");
	await writeFile(sourceFile(f.state, PAGE), "a".repeat(cap));
	assert.equal((await fetchedSources(RUN))(PAGE)?.length, 5_242_880);
	await writeFile(sourceFile(f.state, PAGE), "a".repeat(cap + 1));
	assert.equal((await fetchedSources(RUN))(PAGE), undefined);
});
