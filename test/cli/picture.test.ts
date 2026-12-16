// `limen picture build`: `--strict` refuses a map with an error diagnostic and writes nothing, its `--json` model
// included (T-38, D-061), and the model pins the project's open requests (R-080); `limen picture serve` refuses a port
// it cannot take.
import assert from "node:assert/strict";
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { outputText, readOutcome } from "../final-line.ts";
import { git, limen, plant } from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** A module node whose id does not match its file name, an error of the map. */
const MISNAMED = `---
schema: architecture-map/1
kind: module
id: demo.other
project: demo
title: demo.other
status: ready
parent: demo
sources:
  - README.md
---
`;

test("PICTURE_INVALID: picture build --strict with an error diagnostic exits 1, lists it and names the build again in next", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeFile(join(p.root, ".limen/picture/nodes/misnamed.md"), MISNAMED);
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--strict"]);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "PICTURE_INVALID", next: "limen picture build --strict" }, before],
		run.stdout,
	);
	assert.match(outputText(run), /^error node\.file-name \S*misnamed\.md/m);
	assert.match(run.stdout, /^picture: \d+ places, \d+ edges\n$/);
});

test("PICTURE_INVALID: picture build --strict --dir names the same folder in next", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeFile(join(p.root, ".limen/picture/nodes/misnamed.md"), MISNAMED);
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--strict", "--dir", ".limen/picture"]);
	assert.deepEqual(
		[run.status, readOutcome(run).next, snapshot(p.root)],
		[1, "limen picture build --dir .limen/picture --strict", before],
		run.stdout,
	);
});

// D-045 (5.1): the fix is prose, so it leaves `next` for the stderr line after the refusal's own.
test("PICTURE_INVALID: picture build --strict says on stderr to fix the errors listed above", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeFile(join(p.root, ".limen/picture/nodes/misnamed.md"), MISNAMED);
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--strict"]);
	assert.deepEqual(
		[outputText(run).trimEnd().split("\n").slice(-2), snapshot(p.root)],
		[["picture build --strict: 1 error in the map, its tickets or its board", "fix the errors listed above"], before],
	);
});

// Before R-092 the build wrote the --json model before the strict check refused.
test("PICTURE_INVALID: picture build --strict --json with an error diagnostic writes no model and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeFile(join(p.root, ".limen/picture/nodes/misnamed.md"), MISNAMED);
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--strict", "--json", ".limen/model/picture.json"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [1, "PICTURE_INVALID", before], run.stderr);
	assert.match(run.stdout, /^picture: \d+ places, \d+ edges\n$/);
});

test("limen picture build: --json of a map with no error writes the model and says where", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const run = limen(p, ["picture", "build", "--strict", "--json", ".limen/model/picture.json"]);
	assert.equal(run.status, 0, run.stderr);
	const model = JSON.parse(await readFile(join(p.root, ".limen/model/picture.json"), "utf8"));
	assert.equal(model.nodes.length > 0, true);
	assert.match(run.stdout, new RegExp(`; wrote ${join(p.root, ".limen/model/picture.json")}\n`));
});

/**
 * The coordinator's open questions about the plant's ticket F001, as `limen ask` writes their files: a request and a
 * decision.
 */
const QUESTIONS = [
	{
		id: "Q-001",
		kind: "request",
		asked: "2026-12-05T08:00:00.000Z",
		question: "Do you give a GitHub token?",
		ticket: "F001",
		need: "a GitHub token with read access",
		without: "the poller stays off",
	},
	{
		id: "Q-002",
		kind: "decision",
		asked: "2026-12-06T09:00:00.000Z",
		question: "Export dates in UTC or in local time?",
		ticket: "F001",
		know: "the ticket names no time zone",
		options: ["UTC", "local time"],
		recommend: "a",
		because: "the files are compared across machines",
		rule: "the owner picks the date format",
	},
] as const;
/** The pin of the request Q-001 on F001's work item, which touches the module demo.place (R-080 Change 1). */
const REQUEST_PIN = { work: "f001", date: "2026-12-05", text: "Do you give a GitHub token?", scope: "demo.place" };

/** Writes `QUESTIONS` into the coordinator's question folder of the checkout at `root`. */
async function writeQuestions(root: string): Promise<void> {
	await mkdir(join(root, ".limen", "questions"), { recursive: true });
	for (const question of QUESTIONS) {
		await writeFile(join(root, ".limen", "questions", `${question.id}.json`), `${JSON.stringify(question)}\n`);
	}
}

// R-080 Change 2 and Decision 3: the model pins the open requests of the records; a decision stays in limen status.
test("limen picture build: --json pins an open request about a ticket of the model on its work item, and no open decision about it", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeQuestions(p.root);
	const run = limen(p, ["picture", "build", "--json", ".limen/model/picture.json"]);
	assert.equal(run.status, 0, run.stderr);
	const model = JSON.parse(await readFile(join(p.root, ".limen/model/picture.json"), "utf8"));
	assert.deepEqual(model.pins.requests, [REQUEST_PIN]);
});

// R-080 Change 2 and Decision 7 (5): a job worktree holds no question of its own, so the build reads the requests of the
// primary checkout, as `picture serve` reads its jobs. The run carries the project as a job's environment does, so the
// module switch is the project's (Decision 2).
test("limen picture build: in a linked worktree with --dir naming the map, --json pins the open requests of the primary checkout", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await writeQuestions(p.root);
	const worktree = join(p.parent, "worktree");
	git(p.root, "worktree", "add", "-q", "--detach", worktree, "HEAD");
	const json = join(p.parent, "picture.json");
	const run = limen(p, ["picture", "build", "--dir", join(p.root, ".limen/picture"), "--json", json], {
		cwd: worktree,
		env: { LIMEN_CONTEXT_ROOT: p.root },
	});
	assert.equal(run.status, 0, run.stderr);
	const model = JSON.parse(await readFile(json, "utf8"));
	assert.deepEqual(model.pins.requests, [REQUEST_PIN]);
});

test("PICTURE_NO_MAP: picture build --dir of a folder that does not exist exits 1, names it, and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const missing = join(p.root, ".limen/no-map");
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--dir", missing]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(missing), snapshot(p.root)],
		[1, "PICTURE_NO_MAP", true, before],
		run.stderr,
	);
});

// T-01: a map folder that could not be read for another reason than its absence read as no map at all, PICTURE_NO_MAP.
test("picture build --dir of a folder whose nodes cannot be listed exits 4 with the listing's failure and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const map = join(p.parent, "locked-map");
	await mkdir(join(map, "nodes"), { recursive: true });
	// The folder is empty, so the plant's removal takes it whatever its mode.
	await chmod(join(map, "nodes"), 0o000);
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--dir", map]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, /EACCES/.test(outputText(run)), snapshot(p.root)],
		[4, "CHECK_FAILED", true, before],
		run.stderr,
	);
});

// T-02: a port the command cannot take is a usage error (exit 2), where it was an untyped refusal (exit 1).
test("BAD_PORT: picture serve --port of a word that is no port exits 2 and names the port", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	const run = limen(p, ["picture", "serve", "--port", "http"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run)],
		[
			2,
			{ class: "usage", code: "BAD_PORT", next: null },
			'invalid picture serve port "http"; give a number from 0 to 65535\n',
		],
		run.stderr,
	);
});

// Before R-092 a map path that is a file ended in a plain Error, UNTYPED.
test("PICTURE_NOT_A_FOLDER: picture build where .limen/picture is a file exits 1 and leaves the snapshot identical", async (t) => {
	const p = await plant({ modules: ["picture"] });
	t.after(() => p.cleanup());
	await rm(join(p.root, ".limen/picture"), { recursive: true });
	await writeFile(join(p.root, ".limen/picture"), "no map\n");
	const before = snapshot(p.root);
	const run = limen(p, ["picture", "build", "--strict"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, snapshot(p.root)],
		[1, "PICTURE_NOT_A_FOLDER", before],
		run.stderr,
	);
});
