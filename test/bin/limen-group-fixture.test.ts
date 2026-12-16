// The manual group fixture, bin/limen-group-fixture.mjs: the ticket, the board and the owner files it commits, and the
// seat steps, the start tool's command and the group start it prints for the lead, the project's coordinator on the
// seat (R-208 Decision 4, R-222).
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { PLANT_LIMITS } from "../../src/project/limits.ts";
import { PLANT_ROUTES } from "../../src/project/routes.ts";
import { COORDINATOR_START } from "../../src/runtime/coordinator-registration.ts";
import { ticketAcceptance } from "../../src/spec/acceptance.ts";
import { boardDiffers } from "../../src/spec/board.ts";
import { checkTicketText } from "../../src/spec/ticket-check.ts";
import { checkNext } from "../final-line.ts";
import { engineInstallRoot, fakeSystemd } from "../plant.ts";

const FIXTURE = fileURLToPath(new URL("../../bin/limen-group-fixture.mjs", import.meta.url));
const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));
/** The ticket's folder the fixture commits, which its group start names. */
const FEATURE = "spec/features/active/F001-clamp";

/** What the fixture prints for a new repository in a temporary folder that is removed after `t`, and that repository. */
async function fixture(t: TestContext): Promise<{ readonly output: string; readonly repository: string }> {
	const folder = await mkdtemp(join(tmpdir(), "limen-group-fixture-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	const repository = join(folder, "repository");
	// The fixture's `limen init` checks the system requirements: the tests' systemd and an install root whose Pi CLI
	// file is the fake engine, which it reads in the test mode the test gives it, as a test's every Limen process does.
	const systemd = await fakeSystemd(folder);
	const run = spawnSync(process.execPath, [FIXTURE, repository], {
		encoding: "utf8",
		env: {
			...systemd,
			LIMEN_TEST_MODE: "1",
			LIMEN_ENGINE_DIR: await engineInstallRoot(folder, "engine"),
			HOME: folder,
			TMPDIR: tmpdir(),
			GIT_CONFIG_GLOBAL: "/dev/null",
			GIT_CONFIG_NOSYSTEM: "1",
		},
	});
	assert.equal(run.status, 0, run.stderr);
	return { output: run.stdout, repository };
}

/** The text the fixture's commit holds at `path` of `repository`. */
function committedText(repository: string, path: string): string {
	return execFileSync("git", ["-C", repository, "show", `HEAD:${path}`], { encoding: "utf8" });
}

/** The JSON the fixture's commit holds at `path` of `repository`. */
function committed(repository: string, path: string): unknown {
	return JSON.parse(committedText(repository, path));
}

/** The field `key` of the JSON value `value`; undefined when `value` is no object or holds no such field. */
function jsonField(value: unknown, key: string): unknown {
	return typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;
}

// R-208 Change 5, D-254 (2): every `limen group` command refuses while the group module is off in the published limits
// file, and a start takes its teams from the team list of the published routes file, so the fixture commits both, which
// the owner channel publishes once the seat steps it prints are taken.
test("the group fixture commits the group module switched on and a team list of three routes, each a provider, model and reasoning level", async (t) => {
	const { repository } = await fixture(t);
	const team = jsonField(committed(repository, PLANT_ROUTES), "team");
	const entries: readonly unknown[] | undefined = Array.isArray(team) ? team : undefined;
	const values = (entry: unknown): Record<string, unknown> =>
		typeof entry === "object" && entry !== null ? { ...entry } : {};
	const word = (value: unknown) => typeof value === "string" && /^\S+$/.test(value);
	assert.deepEqual(
		{
			group: jsonField(jsonField(committed(repository, PLANT_LIMITS), "modules"), "group"),
			teams: entries?.length,
			fields: entries?.map((entry) => Object.keys(values(entry)).sort()),
			words: entries?.every((entry) => Object.values(values(entry)).every(word)),
		},
		{
			group: true,
			teams: 3,
			fields: [0, 1, 2].map(() => ["model", "provider", "thinking"]),
			words: true,
		},
	);
});

// R-222 Change 1, A-115: a group start reads its ticket's criteria through the check of the ticket's text, which refused
// the fixture's heading and paragraph at step 8.1, so the fixture commits a ticket that even the strict form passes, the
// one `limen ticket commit` runs, whose one criterion runs the project's tests.
test("R-222: the group fixture commits a ticket that the strict ticket check passes, with npm test as its one Check", async (t) => {
	const { repository } = await fixture(t);
	const path = `${FEATURE}/ticket.md`;
	const text = committedText(repository, path);
	assert.deepEqual(
		{ check: checkTicketText(path, text, "changed"), acceptance: ticketAcceptance(text) },
		{
			check: { errors: [], warnings: [], acceptance: [] },
			acceptance: { valid: true, criteria: [{ id: "AC-1", kind: "check", text: "npm test" }] },
		},
		text,
	);
});

// R-222 Change 2 and Decision 1: with no gate command a land job's review records CRITERIA_NOT_RUN, and a team's worker
// needs a slot beside the teams' own jobs, which a group start holds at once.
test("R-222: the group fixture commits the gate command npm test and one job slot more than its teams", async (t) => {
	const { repository } = await fixture(t);
	const limits = committed(repository, PLANT_LIMITS);
	const team = jsonField(committed(repository, PLANT_ROUTES), "team");
	assert.ok(Array.isArray(team), "the committed routes file holds a team list");
	assert.deepEqual(
		{ gateCommand: jsonField(limits, "gateCommand"), maxJobs: jsonField(limits, "maxJobs") },
		{ gateCommand: "npm test", maxJobs: team.length + 1 },
	);
});

// R-222 Change 3, D-268 (1): a seat runs only the routes its logins serve, and `limen init` writes the worker's route
// for the seat's own, so every team takes that route and the fixture names no provider.
test("R-222: every team of the group fixture runs on the provider, model and reasoning level of the worker's route", async (t) => {
	const { repository } = await fixture(t);
	const routes = committed(repository, PLANT_ROUTES);
	const worker = jsonField(routes, "worker");
	const route = Object.fromEntries(["provider", "model", "thinking"].map((key) => [key, jsonField(worker, key)]));
	assert.deepEqual(jsonField(routes, "team"), [route, route, route]);
});

// R-222 Decision 2: land and `limen ticket check` refuse BOARD_DIFFERS while the committed board differs from the one
// the ticket folders generate, and `limen init` writes its board before the fixture's ticket exists.
test("R-222: the group fixture commits the board that its ticket folders generate", async (t) => {
	const { repository } = await fixture(t);
	assert.equal(await boardDiffers(repository), false);
});

// R-208 Decision 4, A-033, D-179 (4): the lead is the project's coordinator, which only root's start tool registers and
// which gets no LIMEN_* name, so the fixture prints no export for it and no Pi started by hand, which would refuse
// NOT_COORDINATOR; LIMEN_JOB_AGENT_DIR is a removed name since R-127.
test("R-208: the group fixture prints no LIMEN_* export and no Pi started by hand", async (t) => {
	const { output } = await fixture(t);
	assert.deepEqual(
		{
			exports: output.split("\n").filter((line) => /^\s*export\s/.test(line)),
			limen: output.includes("LIMEN_"),
			pi: output.split("\n").filter((line) => /^\s*pi\s/.test(line)),
		},
		{ exports: [], limen: false, pi: [] },
		output,
	);
});

/** The anchor a heading of a Markdown file in docs/ gets: its words in lower case, joined by hyphens. */
function anchor(heading: string): string {
	return heading
		.toLowerCase()
		.replace(/[^a-z0-9 -]/g, "")
		.trim()
		.replace(/ +/g, "-");
}

/** Each `docs/<file>#<anchor>` that `line` names, with whether that file holds a heading of that anchor. */
function sections(line: string): readonly (readonly [string, boolean])[] {
	return [...line.matchAll(/(docs\/[\w./-]+\.md)#([a-z0-9-]+)/g)].map(([named = "", file = "", id = ""]) => {
		const headings = readFileSync(join(PACKAGE, file), "utf8")
			.split("\n")
			.flatMap((text) => (/^#{1,6} /.test(text) ? [anchor(text.replace(/^#+ /, ""))] : []));
		return [named, headings.includes(id)] as const;
	});
}

// R-208 Decision 4: the fixture cannot take the seat's own steps, so it names each by the section of the docs that holds
// it, then the start tool's command for the fixture's folder, then the start the coordinator runs, which parses.
test("R-208: the group fixture prints the seat steps by their sections of the docs, then the start tool's command, then the coordinator's group start", async (t) => {
	const { output, repository } = await fixture(t);
	const lines = output.split("\n").map((line) => line.trim());
	const steps = ["1. ", "2. ", "3. "].map((number) => lines.findIndex((line) => line.startsWith(number)));
	const start = lines.indexOf(`${COORDINATOR_START} ${repository}`);
	const group = `limen group start ${FEATURE} --detached --timeout 30m --rounds draft,critique,final --workers 1`;
	const begin = lines.indexOf(group);
	const named = steps.map((index) => sections(lines[index] ?? ""));
	assert.deepEqual(
		{
			order: [...steps, start, begin].every((index, at, all) => index >= 0 && (at === 0 || index > (all[at - 1] ?? 0))),
			named: named.map((found) => found.length > 0 && found.every(([, held]) => held)),
		},
		{ order: true, named: [true, true, true] },
		`${output}\n${JSON.stringify(named)}`,
	);
	checkNext(group);
});
