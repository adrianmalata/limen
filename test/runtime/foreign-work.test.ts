// src/runtime/foreign-work.ts: which command line is an engine's, the report's file and format as its reader takes it,
// and the lines `limen seat sweep --status` shows of it.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import {
	engineOf,
	type ForeignWork,
	foreignWorkFile,
	foreignWorkLines,
	readForeignWork,
	writeForeignWork,
} from "../../src/runtime/foreign-work.ts";

/** A report with nothing in it, of the time `at`. */
const EMPTY = {
	version: 1,
	at: "2026-12-02T10:00:00.000Z",
	timers: [],
	crontab: [],
	atJobs: [],
	engines: [],
	unread: [],
} satisfies ForeignWork;

/** A folder in the OS temporary folder for one test, removed after it. */
async function folder(t: TestContext): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), "limen-foreign-work-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

// R-060 Decision 6: Pi and Claude Code, wherever installed, by the program the command line runs or the CLI file Node
// runs, so an engine the account started from its own PATH counts too.
test("an engine is a pi or claude program, or Node running Pi's or Claude Code's CLI file, wherever installed", () => {
	const lines: ReadonlyArray<readonly string[]> = [
		["pi", "--mode", "json"],
		["/home/agents/.local/bin/claude", "--print"],
		["/usr/bin/node", "/opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js", "--offline"],
		["node", "/home/agents/.npm/lib/node_modules/@anthropic-ai/claude-code/cli.js"],
	];
	assert.deepEqual(
		lines.map((argv) => engineOf(argv)),
		["pi", "claude", "pi", "claude"],
	);
});

test("a program whose name only starts with pi or claude, Node running another file, or another program naming a CLI file is no engine", () => {
	const lines: ReadonlyArray<readonly string[]> = [
		["pipe"],
		["claude-helper", "--version"],
		["node", "/opt/limen/bin/limen", "seat", "sweep"],
		["node", "/home/agents/tools/cli.js"],
		["bash", "-c", "pi --mode json"],
		["vim", "/opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js"],
		[],
	];
	assert.deepEqual(
		lines.map((argv) => engineOf(argv)),
		lines.map(() => undefined),
	);
});

test("the report's file is foreign-work.json in the Limen home it is given", () => {
	assert.equal(foreignWorkFile("/home/agents/.limen"), "/home/agents/.limen/foreign-work.json");
});

test("a report written whole reads back as it was written, and no report reads as nothing", async (t) => {
	const dir = await folder(t);
	const path = foreignWorkFile(dir);
	const before = await readForeignWork(path);
	const engine = { pid: 4242, engine: "claude", born: "12345", startedAt: null, command: "claude" } as const;
	const report: ForeignWork = { ...EMPTY, timers: ["backup.timer"], engines: [engine] };
	await writeForeignWork(path, report);
	assert.deepEqual([before, await readForeignWork(path)], [undefined, report]);
});

// T-27 (2): the alerts read the file on their own account, so a damaged one is a typed error that names the field.
test("BAD_DATA: a report of another version reads as the typed error that names the file and the field", async (t) => {
	const path = foreignWorkFile(await folder(t));
	await writeFile(path, `${JSON.stringify({ ...EMPTY, version: 2 })}\n`);
	const read = await readForeignWork(path);
	assert.ok(read instanceof LimenError, String(read));
	assert.deepEqual([read.code, read.message.startsWith(`${path}: version: expected 1`)], ["BAD_DATA", true]);
});

// T-01: only a missing file is the expected absence; a path that holds no readable file is the environment's failure.
test("REPORT_UNREADABLE: a report path that holds a folder reads as the environment's typed error that names it", async (t) => {
	const path = foreignWorkFile(await folder(t));
	await mkdir(path);
	const read = await readForeignWork(path);
	assert.ok(read instanceof LimenError, String(read));
	assert.deepEqual([read.code, read.message.startsWith(`cannot read ${path}: `)], ["REPORT_UNREADABLE", true]);
});

test("--status says no report is there before a run wrote one, and no foreign work when a run found none", () => {
	assert.deepEqual(
		[foreignWorkLines(undefined), foreignWorkLines(EMPTY)],
		[
			["No report of foreign work yet; the next run of the sweep writes it"],
			["No foreign work found at 2026-12-02T10:00:00.000Z"],
		],
	);
});

// T-01, T-10: a listing the run could not read is named, and a control character a line holds is escaped, so a crontab
// line cannot add a line to what the owner reads.
test("--status names each listing the run could not read, and escapes a control character of a line", () => {
	const report: ForeignWork = {
		...EMPTY,
		crontab: ["* * * * * echo a\u001b[2Jb"],
		unread: ["the at jobs: atq failed"],
	};
	assert.deepEqual(foreignWorkLines(report), [
		"Foreign work (1) found at 2026-12-02T10:00:00.000Z; Limen stops and removes none of it:",
		"  crontab entry: * * * * * echo a\\u001b[2Jb",
		"  not read: the at jobs: atq failed",
	]);
});
