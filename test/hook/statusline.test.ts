// hook/statusline.ts: the coordinator's Polish status line from a fake context and a usage.json the test writes: its
// lines, `?` for a reading that does not hold, the warning for a file that does not read, the cut to the width, a new
// reading at the next read, and no handler in a job.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import limenStatusline, { USAGE_READ_MS } from "../../hook/statusline.ts";
import { USAGE_FRESH_MS, type UsageReading, usageFile, writeUsage } from "../../src/project/provider-usage.ts";
import type { PiFooter, PiFooterFactory } from "../../src/runtime/pi-api.ts";
import { inTemporaryProject, teardown, withEnvironment } from "../environment.ts";
import { republish, testCopyRoot } from "../test-project.ts";

/** The time of every test: 21:00 UTC, 22:00 in Warsaw, whose winter time is UTC + 1. */
const NOW = Date.parse("2026-12-01T21:00:00.000Z");
const MINUTE = 60_000;
/** A width that holds every line whole. */
const WIDE = 200;
const iso = (time: number): string => new Date(time).toISOString();

/** A reading taken a minute before NOW (synthetic): the 5-hour window at 32 % until 22:40 UTC, the 7-day at 12.4 %. */
const READING: UsageReading = {
	version: 1,
	attemptedAt: iso(NOW - MINUTE),
	failure: null,
	readAt: iso(NOW - MINUTE),
	windows: {
		fiveHour: { utilization: 32, resetsAt: "2026-12-01T22:40:00.000Z" },
		sevenDay: { utilization: 12.4, resetsAt: "2026-12-05T08:00:00.000Z" },
	},
};

/** The first entry of the session's branch: 47 h 47 min 29 s before NOW. */
const STARTED = iso(NOW - ((47 * 60 + 47) * 60 + 29) * 1000);

/** The fake Pi context of the tests' coordinator session, but its UI, which `started` gives. */
const SESSION = {
	cwd: process.cwd(),
	model: { provider: "pi-claude", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
	thinkingLevel: "xhigh",
	getContextUsage: () => ({ tokens: 334_000, contextWindow: 1_000_000, percent: 33.4 }),
	sessionManager: {
		getSessionId: () => "session-1",
		buildContextEntries: () => [],
		getBranch: () => [
			{ type: "model_change", id: "a", parentId: null, timestamp: STARTED },
			{ type: "message", id: "b", parentId: "a", timestamp: iso(NOW - MINUTE) },
		],
	},
};

/** A theme that marks each coloured text with its colour's name, so the lines show where Pi's dim colour goes. */
const THEME = { fg: (color: string, text: string) => `<${color}>${text}</${color}>` };

/** Today's line without "Koszt", from SESSION and READING (A-047, D-178 (5)). */
const FIRST =
	"<dim>Opus 5.5 (xhigh), Czas: 47h 47min 29s, Sesja: 33% ███░░░░░░░, 5h (23:40): 32% ███░░░░░░░, 7d: 12% █░░░░░░░░░</dim>";
/** The line from SESSION when no reading holds: the 5-hour and 7-day limits unknown. */
const UNKNOWN = "<dim>Opus 5.5 (xhigh), Czas: 47h 47min 29s, Sesja: 33% ███░░░░░░░, 5h: ?, 7d: ?</dim>";

/**
 * Mocks the clock and the intervals of `t` at NOW, and gives the test a seat folder of its own in a coordinator's
 * session, whose working directory is a published project of its own, since the hook's factory reads the group switch
 * of its copy (R-137), never the checkout the tests run from; the path of the seat's usage.json, not written yet. Both
 * folders go as steps of the test's teardown, after a footer the test starts has ended (`started`, A-122).
 */
async function seat(t: TestContext): Promise<string> {
	t.mock.timers.enable({ apis: ["Date", "setInterval"], now: NOW });
	const home = await mkdtemp(join(tmpdir(), "limen-statusline-"));
	teardown(t, () => rm(home, { recursive: true, force: true }));
	withEnvironment(t, { LIMEN_JOB: "", LIMEN_GROUP_ID: "", LIMEN_CONTEXT_ROOT: "", LIMEN_HOME: home });
	await republish(await inTemporaryProject(t, "limen-statusline-project-"), await testCopyRoot(t));
	return usageFile(join(home, ".limen"));
}

/**
 * The footer a session's start set, a wait until a request to draw again finds `text` in its lines, and the warnings
 * the hook gave through the UI's `notify`, each as its message and level.
 */
type Started = {
	readonly footer: PiFooter;
	readonly until: (text: string) => Promise<void>;
	readonly warnings: readonly (readonly [string, string])[];
};

/**
 * The footer that the hook sets when the tests' coordinator session starts, `statuses` being the status texts the
 * session's hooks set; the footer ends after `t`, before the folders of `seat` go, as a step of the test's teardown.
 */
async function started(t: TestContext, statuses: ReadonlyMap<string, string> = new Map()): Promise<Started> {
	const handlers = new Map<string, unknown>();
	limenStatusline({ on: (name: string, handler: unknown) => handlers.set(name, handler) });
	const start = handlers.get("session_start");
	assert.ok(typeof start === "function", "the hook handles session_start");
	const made: PiFooter[] = [];
	let wait: { readonly text: string; readonly resolve: () => void } | undefined;
	const tui = {
		requestRender() {
			if (wait && made[0]?.render(WIDE).join("\n").includes(wait.text)) {
				wait.resolve();
				wait = undefined;
			}
		},
	};
	const warnings: (readonly [string, string])[] = [];
	const ui = {
		notify(message: string, level: string) {
			warnings.push([message, level]);
		},
		setStatus() {},
		// Pi 1.11.0 calls the factory at once, in setFooter (`modes/interactive/interactive-mode.js:2149-2166`).
		setFooter(factory: PiFooterFactory | undefined) {
			if (factory) {
				made.push(factory(tui, THEME, { getExtensionStatuses: () => statuses }));
			}
		},
	};
	await start({ type: "session_start", reason: "startup" }, { ...SESSION, ui });
	const [footer] = made;
	assert.ok(footer, "the hook sets a footer");
	teardown(t, () => footer.dispose());
	return { footer, until: (text) => new Promise<void>((resolve) => (wait = { text, resolve })), warnings };
}

test("with no status set the footer is one line in Polish: the model and its level, Czas, Sesja, 5h with its reset in Warsaw's time and 7d, with no Koszt", async (t) => {
	await writeUsage(await seat(t), READING);
	assert.deepEqual((await started(t)).footer.render(WIDE), [FIRST]);
});

test("D-178: with statuses set, a second line shows them as Pi's own footer does, sorted by key, each on one line, joined by a space", async (t) => {
	await writeUsage(await seat(t), READING);
	const statuses = new Map([
		["limen", "limen 1 · F001 work"],
		["bridge", "claude\tready\n"],
	]);
	assert.deepEqual((await started(t, statuses)).footer.render(WIDE), [FIRST, "claude ready limen 1 · F001 work"]);
});

test("a missing usage.json, one that is not JSON, a reading 11 minutes old and one with no request that succeeded each show the limits as ?", async (t) => {
	const file = await seat(t);
	await mkdir(dirname(file), { recursive: true });
	const cases: Readonly<Record<string, UsageReading | string | undefined>> = {
		missing: undefined,
		"not JSON": "{",
		"11 minutes old": { ...READING, readAt: iso(NOW - 11 * MINUTE) },
		"no reading": { ...READING, readAt: null, windows: { fiveHour: null, sevenDay: null } },
	};
	const shown: Record<string, string | undefined> = {};
	for (const [name, content] of Object.entries(cases)) {
		await rm(file, { force: true });
		if (typeof content === "string") {
			await writeFile(file, content);
		} else if (content) {
			await writeUsage(file, content);
		}
		shown[name] = (await started(t)).footer.render(WIDE)[0];
	}
	assert.deepEqual(shown, { missing: UNKNOWN, "not JSON": UNKNOWN, "11 minutes old": UNKNOWN, "no reading": UNKNOWN });
});

/** The warning that names the usage.json at `file` when its text is not JSON. */
const notJson = (file: string): readonly [string, string] => [
	`The status line shows the limits as ?: ${file}: expected JSON, got "{"`,
	"warning",
];

/** Gives the seat's usage.json at `file` a text that is not JSON. */
async function damage(file: string): Promise<void> {
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, "{");
}

// readUsage's contract (src/project/provider-usage.ts): a caller treats a file that does not read as no reading and
// names it. Each wait starts after its tick, whose clock draws run at once, so it ends at the draw of that tick's read;
// the bound fails a read that never draws.
test("T-01: a usage.json that does not read is named in one warning over two reads", { timeout: 10_000 }, async (t) => {
	const file = await seat(t);
	await damage(file);
	const { until, warnings } = await started(t);
	t.mock.timers.tick(USAGE_READ_MS);
	await until("5h: ?, 7d: ?");
	assert.deepEqual(warnings, [notJson(file)]);
});

test("a usage.json that reads again and then does not read is named again", { timeout: 10_000 }, async (t) => {
	const file = await seat(t);
	await damage(file);
	const { until, warnings } = await started(t);
	await writeUsage(file, READING);
	t.mock.timers.tick(USAGE_READ_MS);
	await until("5h (23:40): 32%");
	await damage(file);
	t.mock.timers.tick(USAGE_READ_MS);
	await until("5h: ?, 7d: ?");
	assert.deepEqual(warnings, [notJson(file), notJson(file)]);
});

// The quota resume's age rule (src/project/provider-usage.ts), so the line and the resume never disagree about
// whether a reading holds; the drawing applies it at its own time, with no new read.
test("a reading exactly USAGE_FRESH_MS old shows its limits, and a millisecond later the same reading shows them as ?", async (t) => {
	await writeUsage(await seat(t), { ...READING, readAt: iso(NOW - USAGE_FRESH_MS) });
	const { footer } = await started(t);
	const before = footer.render(WIDE)[0];
	t.mock.timers.tick(1);
	assert.deepEqual([before, footer.render(WIDE)[0]], [FIRST, UNKNOWN]);
});

// The bound fails a read that never draws the new reading, which the wait below would otherwise await for ever.
test("the line follows usage.json: a new reading shows after the next read", { timeout: 10_000 }, async (t) => {
	const file = await seat(t);
	await writeUsage(file, READING);
	const { footer, until } = await started(t);
	const fiveHour = { utilization: 41, resetsAt: "2026-12-01T22:40:00.000Z" };
	await writeUsage(file, { ...READING, readAt: iso(NOW), windows: { ...READING.windows, fiveHour } });
	const shown = until("5h (23:40): 41%");
	t.mock.timers.tick(USAGE_READ_MS);
	await shown;
	assert.deepEqual(footer.render(WIDE), [
		"<dim>Opus 5.5 (xhigh), Czas: 47h 47min 34s, Sesja: 33% ███░░░░░░░, 5h (23:40): 41% ████░░░░░░, 7d: 12% █░░░░░░░░░</dim>",
	]);
});

test("each line is cut to the width with ..., and an escape sequence in a status takes no column and is closed before the ...", async (t) => {
	await writeUsage(await seat(t), READING);
	const statuses = new Map([["limen", "\u001b[32mlimen\u001b[39m 2 · F001 work r1 · F002 review r1 · F003 work"]]);
	assert.deepEqual((await started(t, statuses)).footer.render(40), [
		"<dim>Opus 5.5 (xhigh), Czas: 47h 47min 29s...</dim>",
		"\u001b[32mlimen\u001b[39m 2 · F001 work r1 · F002 review \u001b[0m<dim>...</dim>",
	]);
});

// A-047: the status line loads only in coordinators; a job's set holds no statusline (src/runtime/hook-set.ts).
test("in a job's session the hook registers no handler", (t) => {
	withEnvironment(t, { LIMEN_JOB: "1", LIMEN_GROUP_ID: "" });
	const handlers: string[] = [];
	limenStatusline({ on: (name: string) => handlers.push(name) });
	assert.deepEqual(handlers, []);
});
