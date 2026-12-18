// src/project/limits.ts: the limits, quality's landings among them, the job limit, the test-line cap, the gate command
// and the module switches of the limits file of a project's published copy, the only place that sets them.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { wakeGraceMs } from "../../src/job/wake-delivery.ts";
import { LimenError } from "../../src/outcome.ts";
import { MAX_OPEN_DECISIONS } from "../../src/owner/questions.ts";
import { limitCount, limitMs, PROJECT_LIMITS, projectLimits } from "../../src/project/limits.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { withEnvironment } from "../environment.ts";
import { republish, testCopyRoot } from "../test-project.ts";

/** A project folder in the OS temporary folder whose checkout's limits file holds `text`; none when it is undefined. */
async function checkout(t: TestContext, text?: string): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-limits-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	if (text !== undefined) {
		await mkdir(join(root, ".agents/limen"), { recursive: true });
		await writeFile(join(root, PROJECT_LIMITS), text);
	}
	return root;
}

/** A project as `checkout` makes it, with its published copy of the same files in the test's folder of copies. */
async function project(t: TestContext, text?: string): Promise<string> {
	const root = await checkout(t, text);
	await publish(t, root);
	return root;
}

/** Publishes the checkout of `root` as it is now, as the owner channel does after a publication; the copy's link. */
async function publish(t: TestContext, root: string): Promise<string> {
	return republish(root, await testCopyRoot(t));
}

/** The error `read` throws, which must be Limen's. */
function thrown(read: () => unknown): LimenError {
	try {
		read();
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	assert.fail("the read returned");
}

test("T-03: LIMEN_PREPARE_MS and LIMEN_TOOL_STALL_MS set in the environment do not override prepare and toolStall", async (t) => {
	const root = await project(t, '{ "prepare": "20m", "toolStall": "15m" }\n');
	withEnvironment(t, { LIMEN_PREPARE_MS: "1000", LIMEN_TOOL_STALL_MS: "1000" });
	assert.deepEqual([limitMs("prepare", 1, root), limitMs("toolStall", 1, root)], [20 * 60_000, 15 * 60_000]);
});

// A-033: the grace before the alerts ring `no-coordinator` is a field of the file, read as prepare and toolStall are, so
// a file written before it keeps its other limits and gets the 15 minutes.
test("wakeGrace reads in the --timeout form, and a file of the rebuild-base form without it gives the wake grace of 15 minutes", async (t) => {
	const [older, set] = await Promise.all([
		project(t, '{ "prepare": "20m", "toolStall": "15m" }\n'),
		project(t, '{ "wakeGrace": "40m" }\n'),
	]);
	assert.deepEqual(
		[wakeGraceMs(older), wakeGraceMs(set), projectLimits(older).ignored, projectLimits(set).limits],
		[15 * 60_000, 40 * 60_000, [], { wakeGrace: 40 * 60_000 }],
	);
});

test("T-03: LIMEN_MAX_TOOL_CALLS set in the environment does not override toolCalls", async (t) => {
	const root = await project(t, '{ "toolCalls": 40 }\n');
	withEnvironment(t, { LIMEN_MAX_TOOL_CALLS: "1" });
	assert.equal(limitCount("toolCalls", 900, root), 40);
});

test("a limits file of the rebuild-base form, with prepare and toolStall, reads as it did, with every module off", async (t) => {
	const root = await project(t, '{ "prepare": "20m", "toolStall": "15m" }\n');
	assert.deepEqual(projectLimits(root), {
		limits: { prepare: 20 * 60_000, toolStall: 15 * 60_000 },
		modules: new Set(),
		ignored: [],
	});
});

// A-011 (a), T-03: a job can write the checkout, so a limit or a switch read there would be one the job set itself.
test("A-011: the limits and the module switches come from the published copy's limits file while the checkout's says otherwise", async (t) => {
	const root = await project(t, '{ "toolCalls": 40, "modules": { "group": true } }\n');
	await writeFile(join(root, PROJECT_LIMITS), '{ "toolCalls": 2, "modules": { "github": true } }\n');
	assert.deepEqual([limitCount("toolCalls", 900, root), projectLimits(root).modules], [40, new Set(["group"])]);
});

// D-181 (3): no reader falls back to the checkout, so a project with no copy has no limit and no switch to read.
test("NO_PUBLISHED_COPY: a read of the limits of a project with no published copy ends with exit code 4 naming the copy, though its checkout holds the file", async (t) => {
	const root = await checkout(t, '{ "toolCalls": 40, "modules": { "group": true } }\n');
	const { link } = copyLayout(root, await testCopyRoot(t));
	const errors = [thrown(() => projectLimits(root)), thrown(() => limitCount("toolCalls", 900, root))];
	assert.deepEqual(
		errors.map((error) => [error.class, error.code, error.message.includes(`${link} is missing`)]),
		[
			["environment", "NO_PUBLISHED_COPY", true],
			["environment", "NO_PUBLISHED_COPY", true],
		],
	);
});

// G1.10: a module is off by default, so a project with no file, or a file with no modules field, has every one off.
test("the modules field switches on each module it sets true, and no file or no field leaves every module off", async (t) => {
	const [on, none, other] = await Promise.all([
		project(t, '{ "modules": { "group": true, "picture": false, "research": true } }\n'),
		project(t),
		project(t, '{ "toolCalls": 40 }\n'),
	]);
	assert.deepEqual(
		[projectLimits(on), projectLimits(none).modules, projectLimits(other).modules],
		[{ limits: {}, modules: new Set(["group", "research"]), ignored: [] }, new Set(), new Set()],
	);
});

// T-27 (2): a switch is read on its own, as each limit is, so one bad entry leaves the module off and the others hold.
test("a module switch that is not a boolean and an unknown module name are each ignored and named, and the other switches hold", async (t) => {
	const root = await project(t, '{ "modules": { "group": "yes", "groups": true, "picture": true } }\n');
	const { modules, ignored } = projectLimits(root);
	assert.deepEqual(
		{ modules, ignored: ignored.map(({ message }) => message) },
		{
			modules: new Set(["picture"]),
			ignored: [
				'.agents/limen/limits.json: modules.group: expected true or false, got "yes"',
				".agents/limen/limits.json: modules.groups: expected one of the fields github, group, picture, workspace, research or quality, got true",
			],
		},
	);
});

test("a modules field that is not an object is ignored as a whole and named, and every module stays off", async (t) => {
	const root = await project(t, '{ "modules": ["group"], "toolCalls": 40 }\n');
	const { limits, modules, ignored } = projectLimits(root);
	assert.deepEqual(
		{ limits, modules, ignored: ignored.map(({ message }) => message) },
		{
			limits: { toolCalls: 40 },
			modules: new Set(),
			ignored: ['.agents/limen/limits.json: modules: expected an object, got ["group"]'],
		},
	);
});

// T-01: only nothing at the path is an expected absence, so a file the read fails on is no "every module off"; the
// file is the copy's, which the owner changes through the owner channel (R-137 Change 3).
test("LIMITS_UNREADABLE: a limits file that is a folder fails the read with a typed error that names the copy's file and land-owner, and nothing at its path reads as no file", async (t) => {
	const folder = await checkout(t);
	await mkdir(join(folder, PROJECT_LIMITS), { recursive: true });
	const link = await publish(t, folder);
	const error = thrown(() => projectLimits(folder));
	assert.deepEqual(
		[
			error.class,
			error.code,
			error.message.startsWith(`${join(link, PROJECT_LIMITS)} cannot be read: EISDIR`),
			error.message.endsWith("; the owner changes it through the owner channel's land-owner"),
		],
		["environment", "LIMITS_UNREADABLE", true, true],
		error.message,
	);
	const through = await checkout(t);
	await writeFile(join(through, ".agents"), "a file where a folder of the path would be\n");
	await publish(t, through);
	assert.deepEqual(projectLimits(through), { limits: {}, modules: new Set(), ignored: [] });
});

// T-03: a switch is a setting, so only the owner's file sets it; no environment variable switches a module on.
test("T-03: no environment variable switches a module on in a project whose file sets none", async (t) => {
	const root = await project(t, '{ "modules": { "github": true } }\n');
	withEnvironment(t, {
		LIMEN_MODULES: "group,picture",
		LIMEN_MODULE_GROUP: "1",
		LIMEN_GROUP: "1",
		LIMEN_PICTURE: "1",
		LIMEN_RESEARCH: "1",
	});
	assert.deepEqual(projectLimits(root).modules, new Set(["github"]));
});

test("a project with no limits file, or a file without toolCalls, keeps the cap its caller gives", async (t) => {
	const [none, other] = await Promise.all([project(t), project(t, '{ "prepare": "20m" }\n')]);
	assert.deepEqual([limitCount("toolCalls", 900, none), limitCount("toolCalls", 900, other)], [900, 900]);
});

test("a toolCalls that is not a positive integer is ignored with its reason, and an unknown key names toolCalls", async (t) => {
	const root = await project(t, '{ "toolCalls": 0, "timeout": "2h" }\n');
	const { limits, ignored } = projectLimits(root);
	assert.deepEqual(
		{ limits, ignored: ignored.map(({ message }) => message) },
		{
			limits: {},
			ignored: [
				".agents/limen/limits.json: toolCalls: expected an integer of at least 1, got 0",
				'.agents/limen/limits.json: timeout: expected one of the fields prepare, toolStall, toolCalls, wakeGrace, handoffPercent, maxJobs, testLineCap, maxOpenDecisions, maxReviewRounds, gateCommand, qualityLandings or modules, got "2h"',
			],
		},
	);
	assert.equal(limitCount("toolCalls", 900, root), 900);
	for (const value of ['"40"', "1.5", "-3"]) {
		await writeFile(join(root, PROJECT_LIMITS), `{ "toolCalls": ${value} }\n`);
		await publish(t, root);
		assert.deepEqual(
			projectLimits(root).ignored.map(({ message }) => message),
			[`.agents/limen/limits.json: toolCalls: expected an integer of at least 1, got ${value}`],
		);
	}
});

// R-052 Change 2, A-034: the coordinator's handoff limit is a field of the file, read as toolCalls is, so a file
// written before it keeps its other limits and the caller's 30.
test("handoffPercent reads as an integer from 1 to 99, a value outside it is ignored with its reason, and none keeps the caller's limit", async (t) => {
	const [set, older] = await Promise.all([
		project(t, '{ "handoffPercent": 45 }\n'),
		project(t, '{ "prepare": "20m", "toolStall": "15m" }\n'),
	]);
	assert.deepEqual(
		[limitCount("handoffPercent", 30, set), limitCount("handoffPercent", 30, older), projectLimits(older).ignored],
		[45, 30, []],
	);
	for (const value of ["0", "100", "2.5", '"40"']) {
		await writeFile(join(set, PROJECT_LIMITS), `{ "handoffPercent": ${value} }\n`);
		await publish(t, set);
		assert.deepEqual(
			[limitCount("handoffPercent", 30, set), projectLimits(set).ignored.map(({ message }) => message)],
			[30, [`.agents/limen/limits.json: handoffPercent: expected an integer from 1 to 99, got ${value}`]],
		);
	}
});

// T-05 (5), R-068 Change 6: the limit of open decisions is an optional field of the file, read as handoffPercent is, so
// a file without it keeps the default 2 of src/owner/questions.ts.
test("maxOpenDecisions reads as an integer of at least 1, a value that is not one is ignored with its reason, and none keeps the default", async (t) => {
	const [set, older] = await Promise.all([
		project(t, '{ "maxOpenDecisions": 4 }\n'),
		project(t, '{ "prepare": "20m", "toolStall": "15m" }\n'),
	]);
	assert.deepEqual(
		[
			limitCount("maxOpenDecisions", MAX_OPEN_DECISIONS, set),
			limitCount("maxOpenDecisions", MAX_OPEN_DECISIONS, older),
			MAX_OPEN_DECISIONS,
		],
		[4, 2, 2],
	);
	for (const value of ["0", "1.5", '"3"']) {
		await writeFile(join(set, PROJECT_LIMITS), `{ "maxOpenDecisions": ${value} }\n`);
		await publish(t, set);
		assert.deepEqual(
			[
				limitCount("maxOpenDecisions", MAX_OPEN_DECISIONS, set),
				projectLimits(set).ignored.map(({ message }) => message),
			],
			[2, [`.agents/limen/limits.json: maxOpenDecisions: expected an integer of at least 1, got ${value}`]],
		);
	}
});

// A-015 L1, R-069: the round limit of a ticket is an optional field of the file, read as maxOpenDecisions is, so a file
// without it, or with a value that is not an integer of at least 1, keeps the registry's 3 (src/job/rounds.ts).
test("maxReviewRounds reads as an integer of at least 1, a value that is not one is ignored with its reason, and none keeps 3", async (t) => {
	const root = await project(t, '{ "maxReviewRounds": 5 }\n');
	assert.equal(limitCount("maxReviewRounds", 3, root), 5);
	for (const value of ["0", "1.5", '"3"']) {
		await writeFile(join(root, PROJECT_LIMITS), `{ "maxReviewRounds": ${value} }\n`);
		await publish(t, root);
		assert.deepEqual(
			[limitCount("maxReviewRounds", 3, root), projectLimits(root).ignored.map(({ message }) => message)],
			[3, [`.agents/limen/limits.json: maxReviewRounds: expected an integer of at least 1, got ${value}`]],
		);
	}
});

// G1.13, R-079 Change 1: the landings that make a quality pass due are an optional field of the file, read as
// maxReviewRounds is, so a file without it, or with a value that is not an integer of at least 1, keeps the registry's 10.
test("qualityLandings reads as an integer of at least 1, a value that is not one is ignored with its reason, and none keeps 10", async (t) => {
	const [set, older] = await Promise.all([
		project(t, '{ "qualityLandings": 4 }\n'),
		project(t, '{ "prepare": "20m", "toolStall": "15m" }\n'),
	]);
	assert.deepEqual(
		[limitCount("qualityLandings", 10, set), limitCount("qualityLandings", 10, older), projectLimits(older).ignored],
		[4, 10, []],
	);
	for (const value of ["0", "1.5", '"3"']) {
		await writeFile(join(set, PROJECT_LIMITS), `{ "qualityLandings": ${value} }\n`);
		await publish(t, set);
		assert.deepEqual(
			[limitCount("qualityLandings", 10, set), projectLimits(set).ignored.map(({ message }) => message)],
			[10, [`.agents/limen/limits.json: qualityLandings: expected an integer of at least 1, got ${value}`]],
		);
	}
});

// A-014, T-03: the job limit is a field of the file, read as toolCalls is; its reader refuses a start without a valid
// one (src/job/job-slots.ts), so an invalid value is named here and sets nothing.
test("maxJobs reads as an integer of at least 1, and a value that is not one is ignored with its reason", async (t) => {
	const root = await project(t, '{ "maxJobs": 2 }\n');
	assert.deepEqual(projectLimits(root), { limits: { maxJobs: 2 }, modules: new Set(), ignored: [] });
	for (const value of ["0", "-1", "1.5", '"2"', "null"]) {
		await writeFile(join(root, PROJECT_LIMITS), `{ "maxJobs": ${value} }\n`);
		await publish(t, root);
		assert.deepEqual(
			[projectLimits(root).limits, projectLimits(root).ignored.map(({ message }) => message)],
			[{}, [`.agents/limen/limits.json: maxJobs: expected an integer of at least 1, got ${value}`]],
		);
	}
});

// T-11: the test-line cap is a field of the file, a number of lines and the folder they are counted in, read as a
// literal path, so no glob syntax and no path out of the project (T-12).
test("T-11: testLineCap reads as an object of lines, an integer of at least 1, and path, a relative path", async (t) => {
	const root = await project(t, '{ "testLineCap": { "lines": 3500, "path": "test" } }\n');
	const nested = await project(t, '{ "testLineCap": { "path": "src/tests", "lines": 1 } }\n');
	assert.deepEqual(
		[projectLimits(root), projectLimits(nested).limits],
		[
			{ limits: { testLineCap: { lines: 3500, path: "test" } }, modules: new Set(), ignored: [] },
			{ testLineCap: { lines: 1, path: "src/tests" } },
		],
	);
});

test("T-11: a testLineCap that is no such object, or whose lines or path does not hold, is ignored with its reason", async (t) => {
	const path = "a relative path with no .. segment";
	const refused: Readonly<Record<string, string>> = {
		"3500": "testLineCap: expected an object, got 3500",
		'{ "lines": 0, "path": "test" }': "testLineCap.lines: expected an integer of at least 1, got 0",
		'{ "lines": "10", "path": "test" }': 'testLineCap.lines: expected an integer of at least 1, got "10"',
		'{ "path": "test" }': "testLineCap.lines: expected an integer of at least 1, got nothing",
		'{ "lines": 10 }': `testLineCap.path: expected ${path}, got nothing`,
		'{ "lines": 10, "path": "" }': `testLineCap.path: expected ${path}, got ""`,
		'{ "lines": 10, "path": "/test" }': `testLineCap.path: expected ${path}, got "/test"`,
		'{ "lines": 10, "path": "../test" }': `testLineCap.path: expected ${path}, got "../test"`,
		'{ "lines": 10, "path": "test/../.." }': `testLineCap.path: expected ${path}, got "test/../.."`,
		'{ "lines": 10, "path": "test", "glob": "*.ts" }':
			'testLineCap.glob: expected one of the fields lines or path, got "*.ts"',
	};
	const root = await project(t, "{}\n");
	for (const [value, reason] of Object.entries(refused)) {
		await writeFile(join(root, PROJECT_LIMITS), `{ "testLineCap": ${value} }\n`);
		await publish(t, root);
		assert.deepEqual(
			[projectLimits(root).limits, projectLimits(root).ignored.map(({ message }) => message)],
			[{}, [`.agents/limen/limits.json: ${reason}`]],
			value,
		);
	}
});

// R-159 Decision 1: the project's gate command is a field of the file, one string that `sh` runs, read as maxJobs is.
test("gateCommand reads as a shell command that is not empty, and a value that is not one is ignored with its reason", async (t) => {
	const root = await project(t, '{ "gateCommand": "npm ci && npm run check" }\n');
	assert.deepEqual(projectLimits(root), {
		limits: { gateCommand: "npm ci && npm run check" },
		modules: new Set(),
		ignored: [],
	});
	for (const value of ['""', '" "', "1", '["npm","test"]', "null"]) {
		await writeFile(join(root, PROJECT_LIMITS), `{ "gateCommand": ${value} }\n`);
		await publish(t, root);
		assert.deepEqual(
			[projectLimits(root).limits, projectLimits(root).ignored.map(({ message }) => message)],
			[{}, [`.agents/limen/limits.json: gateCommand: expected a shell command that is not empty, got ${value}`]],
			value,
		);
	}
});

// T-03, R-159 Decision 1: the gate command has no default, and its reader gives the reason a run records for AC-gate,
// naming the copy's file and the field, instead of refusing, since the run happens after the job's end (D-217).
test("the gate command of a project is its copy's gateCommand, and a copy that sets none gives the reason, naming the file and the field", async (t) => {
	// Imported here, so that the file's other tests run on a limits module that has no such reader.
	const { gateCommand, limitsFile } = await import("../../src/project/limits.ts");
	const set = await project(t, '{ "maxJobs": 1, "gateCommand": "npm run check" }\n');
	const [none, unset, wrong] = await Promise.all([
		project(t),
		project(t, '{ "maxJobs": 1 }\n'),
		project(t, '{ "gateCommand": 7 }\n'),
	]);
	const fix =
		"the owner sets gateCommand, a shell command that is not empty, such as npm ci && npm run check, in that file through the owner channel's land-owner";
	assert.deepEqual(
		[set, none, unset, wrong].map((root) => gateCommand(root)),
		[
			{ command: "npm run check" },
			{ missing: `${limitsFile(none)} does not exist; ${fix}` },
			{ missing: `${limitsFile(unset)} sets no gateCommand; ${fix}` },
			{ missing: `${limitsFile(wrong)}: gateCommand: expected a shell command that is not empty, got 7; ${fix}` },
		],
	);
});

test("a limits file that is not a JSON object is ignored as a whole and named", async (t) => {
	const root = await project(t, '["prepare", "20m"]\n');
	const { limits, ignored } = projectLimits(root);
	assert.deepEqual(
		{ limits, ignored: ignored.map(({ message }) => message) },
		{ limits: {}, ignored: ['.agents/limen/limits.json: expected an object, got ["prepare","20m"]'] },
	);
});
