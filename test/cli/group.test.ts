// `limen group`: what start, status, share, stop, land and close write and refuse, and a group's rounds and its wake.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdir, readdir, readFile, rename, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, before, describe, type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { arrayOf, string } from "../../src/boundary.ts";
import { acceptBatch, observeBatch } from "../../src/job/group-events.ts";
import { type GroupRun, readRun } from "../../src/job/group-registry.ts";
import type { CriteriaRun, JobRecord } from "../../src/job/record.ts";
import { engineInstallAt } from "../../src/platform/engine-install.ts";
import { platform } from "../../src/platform/platform.ts";
import { copyLayout } from "../../src/project/published-copy.ts";
import { synthesisRule } from "../../src/runtime/context-message.ts";
import { COORDINATOR_START } from "../../src/runtime/coordinator-registration.ts";
import { checkedJson } from "../checked-json.ts";
import { outputText, readOutcome, shellWords } from "../final-line.ts";
import { snapshot } from "../snapshot.ts";
import {
	commitFeature,
	commitGroupPacket,
	editRecord,
	engineArgs,
	engineEvents,
	engineInstallRoot,
	FINAL,
	GROUP_SETTINGS,
	git,
	groupFinished,
	groupMembers,
	groupsOn,
	jobDir,
	jobFile,
	jobRecord,
	LOST_FILER,
	landable,
	limen,
	liveProcess,
	memberEnv,
	moduleRequest,
	pastArmedLimit,
	publishTeams,
	type RunOptions,
	ranGroup,
	registerThisProcess,
	release,
	repository,
	republish,
	reviewToFile,
	scopeCalls,
	start,
	startedJob,
	TEAM_ROUTE,
	type TestProject,
	TICKET,
	testProject,
	until,
	waitJob,
	writeFiles,
	writeLimits,
	writeRecord,
	writeRoutes,
} from "../test-project.ts";

const MEMBER = "2026-11-19-f001-team-1-worker-1a2b3c4d";

/** Two routes the fake engine runs, each a team's, which a test's routes file gives its group in order (R-208). */
const TEAMS = [
	{ provider: "p", model: "m-1", thinking: "high" },
	{ provider: "p", model: "m-2", thinking: "low" },
] as const;

// R-208 Change 2, A-030: a group's teams are the entries of the team list of the published routes file, in order, and
// the run records each team's route, which its jobs and their workers take from it (R-152 Decision 7); no flag gives one.
test("limen group start: the teams are the entries of the published routes file's team list, team-1 first, and the run records each team's route", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	await publishTeams(p, TEAMS);
	const started = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = (await readdir(join(p.root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	const run = await runOf(p, id);
	const members: readonly { readonly id: string; readonly team: string }[] = run.members;
	assert.deepEqual(
		[run.teams, run.routes, members.map((member) => [member.team, jobRecord(p, member.id)?.route.model])],
		[
			["team-1", "team-2"],
			{ "team-1": { engine: "pi", ...TEAMS[0] }, "team-2": { engine: "pi", ...TEAMS[1] } },
			[
				["team-1", "m-1"],
				["team-2", "m-2"],
			],
		],
	);
	for (const member of members) {
		waitJob(p, member.id);
	}
});

// R-208 Change 1, A-030: with the group module on a start needs the team list, and no default stands in for it, so the
// start refuses before it writes, naming the published file and the field, with the owner's request in next.
test("ROUTE_MISSING: group start with no team list in the published routes file exits 4, names the file and the field, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	await publishTeams(p, null);
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	const outcome = readOutcome(run);
	assert.deepEqual(
		[
			run.status,
			outcome.class,
			outcome.code,
			outcome.next?.startsWith("limen ask --kind request --need 'the team list"),
			outputText(run),
			snapshot(p.root),
		],
		[
			4,
			"environment",
			"ROUTE_MISSING",
			true,
			`${link}/.agents/limen/routes.json has no team list; every group start refuses until the owner sets the team list, one route of provider, model and thinking per team in that file through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

const at = new Date().toISOString();
/** The transitions of a job that ran: started, then ran, then ended. */
const RAN = [
	{ from: null, to: "starting", at },
	{ from: "starting", to: "running", at },
	{ from: "running", to: "done", at },
] as const;
/** The transitions of a job whose launch failed before it ran. */
const NEVER_RAN = [
	{ from: null, to: "starting", at },
	{ from: "starting", to: "failed", at },
] as const;
/**
 * The coordinator's session a run written before R-206 names in its older field, which nothing reads now (R-206
 * Decision 1).
 */
const OLDER_SESSION = "r092-session";

/**
 * Registers this process as the coordinator of `p`'s project, its groups' too, as the start tool does (A-033, R-206
 * Change 3): every `limen` the test runs descends from it. The coordinator's environment, which needs nothing of its
 * own.
 */
async function asCoordinator(p: TestProject): Promise<Record<string, string>> {
	await registerThisProcess(p.root);
	return {};
}

/**
 * A run of two teams on the project's route whose start, before R-092, stopped after team-1: team-2 has no job. Its
 * member's role is `coordinator`, as every run before R-208 names a team's job, which its reader takes as `team`.
 */
async function partialRun(p: TestProject, fields: Record<string, unknown> = {}) {
	const now = Date.now();
	const route = { engine: "pi", provider: "p", model: "m", thinking: "high" };
	const run = {
		id: "partial-group",
		root: p.root,
		feature: dirname(TICKET),
		lead: OLDER_SESSION,
		startedAt: now,
		teams: ["team-1", "team-2"],
		routes: { "team-1": route, "team-2": route },
		workersPerTeam: 0,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [{ id: MEMBER, team: "team-1", role: "coordinator", deadline: now + 60 * 60_000, round: 0 }],
		...fields,
	};
	await mkdir(join(p.root, ".limen/groups", run.id), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	return run;
}

/** The run.json of the group `id` as it is now. */
async function runOf(p: TestProject, id: string) {
	return JSON.parse(await readFile(join(p.root, ".limen/groups", id, "run.json"), "utf8"));
}

// T-10: the wrap-up reserve of the registry; a --timeout no longer than it leaves the teams no time to work.
test("GROUP_TIMEOUT_SHORT: group start with a --timeout of 1m exits 2, names the 60-second wrap-up reserve and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET), "--timeout", "1m"], { env });
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).split("\n")[0], snapshot(p.root)],
		[
			2,
			"GROUP_TIMEOUT_SHORT",
			"group timeout must leave a 60-second wrap-up reserve; run limen group start FEATURE with --timeout above 60s",
			before,
		],
		run.stderr,
	);
});

// The refusals of the words of group start and group status, on one test project with the group module on and this
// process its registered coordinator: each refuses before it writes, so no test sees another's.
describe("group start and group status refuse words they cannot take", () => {
	let q: TestProject;
	before(async () => {
		q = await testProject({ modules: ["group"] });
		await asCoordinator(q);
	});
	after(() => q.cleanup());
	/** `limen group start` with `words`; the run and the snapshots before and after it. */
	const refusedStart = (words: readonly string[]) => {
		const before = snapshot(q.root);
		const run = limen(q, ["group", "start", ...words]);
		return { run, before, after: snapshot(q.root) };
	};
	/** `limen group status` with `words`; the run and the snapshots before and after it. */
	const refusedStatus = (words: readonly string[]) => {
		const before = snapshot(q.root);
		const run = limen(q, ["group", "status", ...words]);
		return { run, before, after: snapshot(q.root) };
	};

	test("BAD_FEATURE: group start of a folder outside spec/features exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart(["spec"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_FEATURE", before], run.stderr);
	});

	test("BAD_ROUND: group start with a round no template names exits 2, names the known rounds, and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart([dirname(TICKET), "--rounds", "draft,nosuch"]);
		assert.deepEqual(
			[run.status, readOutcome(run).code, outputText(run).startsWith('unknown group round "nosuch"'), after],
			[2, "BAD_ROUND", true, before],
			run.stderr,
		);
	});

	// The final round writes the group's one result, so no round may follow it (T-35 (1)).
	test("FINAL_NOT_LAST: group start with a round after final exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart([dirname(TICKET), "--rounds", "final,draft"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "FINAL_NOT_LAST", before], run.stderr);
	});

	test("BAD_WORKERS: group start with --workers of no whole number exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart([dirname(TICKET), "--workers", "many"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_WORKERS", before], run.stderr);
	});

	test("BAD_DURATION: group start with a --timeout of no duration exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart([dirname(TICKET), "--timeout", "soon"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_DURATION", before], run.stderr);
	});

	test("BAD_TEAM_EXTENSION: group start with a --team-extension of no team-N=PATH form exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStart([dirname(TICKET), "--team-extension", "wrong"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_TEAM_EXTENSION", before], run.stderr);
	});

	test("GROUP_PACKET_MISSING: group start of a ticket folder with no ticket exits 1, names the ticket, and leaves the snapshot identical", () => {
		const folder = "spec/features/active/F009-missing";
		const { run, before, after } = refusedStart([folder]);
		assert.deepEqual(
			[run.status, readOutcome(run).code, outputText(run).includes(`missing ${folder}/ticket.md`), after],
			[1, "GROUP_PACKET_MISSING", true, before],
			run.stderr,
		);
	});

	test("BAD_GROUP_ID: group status of a word that is no group's id exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStatus(["no.such.group"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "BAD_GROUP_ID", before], run.stderr);
	});

	test("GROUP_NOT_FOUND: group status of a group id with no run exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStatus(["3f2a9c1e-7b4d-4e8a-9c0f-1a2b3c4d5e6f"]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "GROUP_NOT_FOUND", before], run.stderr);
	});

	// The coordinator names the group it acts on; only a member's environment gives one.
	test("NO_GROUP: group status with no group id from the coordinator exits 2 and leaves the snapshot identical", () => {
		const { run, before, after } = refusedStatus([]);
		assert.deepEqual([run.status, readOutcome(run).code, after], [2, "NO_GROUP", before], run.stderr);
	});
});

// T-10: the registry's default time limit of a group, the one deadline of all its rounds (A-075).
test("a group start with no --timeout gives its group a deadline 90 minutes after its start", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.equal(run.status, 0, run.stderr);
	const [id = ""] = await readdir(join(p.root, ".limen/groups"));
	const { startedAt, deadline } = await runOf(p, id);
	assert.equal(Math.round((deadline - startedAt) / 60_000), 90);
});

// G1.10: a module is off by default and its commands refuse with the file and the field that switch it on, the
// published copy's file, which the owner changes through the owner channel's land-owner (R-137 Change 3).
test("MODULE_OFF: group start with the group module off exits 1, names the file and the field, and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const { link } = copyLayout(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "MODULE_OFF", next: moduleRequest("group") },
			`the group module is off in this project; the owner switches it on in ${link}/.agents/limen/limits.json ("modules": {"group": true}) through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

// T-01 (R-044 Decision 19 F1): a limits file the shared step cannot read fails the command; it is no switch that is off.
test("LIMITS_UNREADABLE: group start in a project whose limits file is a folder exits 4, names the file and leaves the snapshot identical", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	await rm(join(p.root, ".agents/limen/limits.json"));
	await mkdir(join(p.root, ".agents/limen/limits.json"), { recursive: true });
	const link = await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	const { class: kind, code, next } = readOutcome(run);
	// T-21 (1), R-068 Change 10: `next` asks the owner for a readable file, with the reason the read gave.
	assert.deepEqual(
		[
			run.status,
			kind,
			code,
			next?.startsWith(
				"limen ask --kind request --need '.agents/limen/limits.json readable in the published copy (EISDIR",
			),
			outputText(run).startsWith(`${link}/.agents/limen/limits.json cannot be read: EISDIR`),
		],
		[4, "environment", "LIMITS_UNREADABLE", true, true],
		run.stderr,
	);
	assert.deepEqual(snapshot(p.root), before);
});

// T-19: the shared step of a module comes after the help, so the help of a module that is off still prints.
test("limen group --help and limen group start --help exit 0 with the group module off", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const runs = [limen(p, ["group", "--help"]), limen(p, ["group", "start", "--help"])];
	assert.deepEqual(
		runs.map((run) => [run.status, outputText(run).split("\n", 1)[0]]),
		[
			[0, "group: several agents on one ticket"],
			[0, "limen group start <folder> …"],
		],
		runs.map((run) => run.stderr).join("\n"),
	);
});

// A-033, D-254 (3), R-206 Change 3: a group's coordinator is the project's registered one, a state condition in place
// of the registration of an older Limen's group hook. A-029: the job and group variables GROUP_COORDINATOR_ONLY reads
// are a mistake guard, so a shell that dropped them and declares a session of its own still is no registered
// coordinator, and the start refuses.
test("NOT_COORDINATOR: group start from a process that is not the project's registered coordinator exits 1, names the coordinator's start, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const env = { PI_SESSION_ID: "own-session-1a2b" };
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("has no live registered coordinator"), snapshot(p.root)],
		[1, { class: "refused", code: "NOT_COORDINATOR", next: null }, true, before],
		run.stderr,
	);
});

// R-206 Change 3: a coordinator's command names its group, and only the registered coordinator is a group's
// coordinator, so the coordinator's session a run written before R-206 names passes for none.
test("NOT_COORDINATOR: group status of a run from a process that is not the registered coordinator, with the run's older coordinator session, exits 1 and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const run = await partialRun(p);
	const before = snapshot(p.root);
	const status = limen(p, ["group", "status", run.id], { env: { PI_SESSION_ID: OLDER_SESSION } });
	assert.deepEqual(
		[status.status, readOutcome(status).code, snapshot(p.root)],
		[1, "NOT_COORDINATOR", before],
		status.stderr,
	);
});

// A-029, W2: the job variable is a mistake guard checked before the registered coordinator, so a job's start refuses
// first with the coordinator's own word and names the session that starts a group.
test("GROUP_COORDINATOR_ONLY: group start from a limen job exits 1, names the coordinator's session and its start, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = { ...(await asCoordinator(p)), LIMEN_JOB: "1" };
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "GROUP_COORDINATOR_ONLY", next: null },
			`only the project's registered coordinator starts a group: run limen group start in its session, which ${COORDINATOR_START} <project root> starts; a job starts no group\n`,
			before,
		],
		run.stderr,
	);
});

// Q-173 settlement 10: the main guard refuses a Limen session's own git commit, so the refusal names the one Limen
// command that commits the ticket's folder, its group/ files included, and the start passes after it.
test("GROUP_PACKET_UNCOMMITTED: group start with an uncommitted brief exits 1, names limen ticket commit in next and leaves the snapshot identical, and starts once that command committed it", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const brief = join(dirname(TICKET), "group", "brief.md");
	await mkdir(join(p.root, dirname(brief)), { recursive: true });
	await writeFile(join(p.root, brief), "# Brief\n\nCompare the two parsers.\n");
	const before = snapshot(p.root);
	const refusal = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[refusal.status, readOutcome(refusal), outputText(refusal), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "GROUP_PACKET_UNCOMMITTED", next: "limen ticket commit F001" },
			`group packet ${brief} is not committed; run limen ticket commit F001 before starting\n`,
			before,
		],
		refusal.stderr,
	);
	const committed = limen(p, ["ticket", "commit", "F001"], { env });
	assert.equal(committed.status, 0, committed.stderr);
	await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const started = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = (await readdir(join(p.root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	waitJob(p, (await runOf(p, id)).members[0]?.id ?? "");
});

// D-254 (2), T-35 (1), R-206 Change 6: a group gives one final result, which one parser reads, so a start whose
// --rounds lacks final gets it as its last round.
test("limen group start: --rounds without final gets final as its last round, and the start says so", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const args = ["group", "start", dirname(TICKET), "--rounds", "draft,critique"];
	const started = limen(p, args, { env });
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = (await readdir(join(p.root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	const run = await runOf(p, id);
	assert.deepEqual(
		[run.rounds, outputText(started).split("\n")[0]],
		[
			["draft", "critique", "final"],
			"--rounds lacks final, the round that writes the group's one result, so Limen added it last: draft → critique → final",
		],
	);
	waitJob(p, run.members[0]?.id ?? "");
});

// D-262 (7), Q-173 settlement 7, T-35 (1): the final round synthesizes the results of earlier rounds, so a start whose
// --rounds holds final alone gets draft before it, says so as it says an added final, and runs the draft first.
test("limen group start: --rounds final alone gets draft before it, the start says so, and the first round is the draft", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const started = limen(p, ["group", "start", dirname(TICKET), "--rounds", "final"], { env });
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = (await readdir(join(p.root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	const run = await runOf(p, id);
	const first: { readonly id: string; readonly round: number } | undefined = run.members[0];
	assert.deepEqual(
		[
			run.rounds,
			outputText(started).split("\n")[0],
			first?.round,
			jobRecord(p, first?.id ?? "")?.label?.endsWith(" · draft"),
		],
		[
			["draft", "final"],
			"--rounds holds final alone, which synthesizes the results of earlier rounds, so Limen added draft before it: draft → final",
			0,
			true,
		],
	);
	waitJob(p, first?.id ?? "");
});

// T-02, R-208 Change 6 (review round 2, note 2): a run whose read fails in the file system, here its folder a file
// (ENOTDIR), is a failure of the environment with a code of its own, which names the run's file, not a raw error.
test("GROUP_UNREADABLE: group status of a run whose folder is a file exits 4, names the run's file, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const id = "unreadable-group";
	await mkdir(join(p.root, ".limen/groups"), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", id), "a file where the run's folder was\n");
	const before = snapshot(p.root);
	const status = limen(p, ["group", "status", id], { env });
	const file = join(p.root, ".limen/groups", id, "run.json");
	assert.deepEqual(
		[
			status.status,
			readOutcome(status),
			outputText(status).startsWith(`the run file ${file} of group ${id} cannot be read: ENOTDIR`),
			snapshot(p.root),
		],
		[4, { class: "environment", code: "GROUP_UNREADABLE", next: null }, true, before],
		status.stderr,
	);
});

// R-206 Change 7, T-01: a member's group comes from its environment, so a group id it gives is a usage error with a code.
test("MEMBER_GROUP_ID: group status from a member that gives a group id exits 2, names group status without one, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const run = await partialRun(p);
	const member = {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: MEMBER,
		LIMEN_CONTEXT_ROOT: p.root,
		LIMEN_GROUP_ID: run.id,
		LIMEN_TEAM_ID: "team-1",
	};
	const before = snapshot(p.root);
	const status = limen(p, ["group", "status", run.id], { env: member });
	assert.deepEqual(
		[status.status, readOutcome(status), snapshot(p.root)],
		[2, { class: "usage", code: "MEMBER_GROUP_ID", next: "limen group status" }, before],
		status.stderr,
	);
});

// Before R-092 the start wrote run.json, then a team's spawn refused (here: a job folder of an older Limen) and the start
// wrote activation-error.json; now each team's spawn is checked in the start's validate (D-061, NOT_MIGRATED is the
// environment's failure of D-057 (6)).
test("NOT_MIGRATED: group start whose team spawn finds a job folder of an older Limen exits 4 and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	await mkdir(join(p.root, ".limen/jobs/2026-01-01-old-1a2b3c4d"));
	await writeFile(join(p.root, ".limen/jobs/2026-01-01-old-1a2b3c4d/state"), "done\n");
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(p.root)], [4, "NOT_MIGRATED", before], run.stderr);
});

// A-014: a group start launches one job per team at once, so it refuses when the running jobs and its teams together
// are more than maxJobs, before it writes its run, rather than start some teams and fail on the next.
test("MAX_JOBS: group start of two teams with maxJobs 1 exits 1, names both numbers and the file, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	await writeLimits(p.root, { maxJobs: 1, modules: { group: true } });
	await writeRoutes(p.root, {}, TEAMS);
	const link = await republish(p.root, p.env.LIMEN_COPY_ROOT);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "MAX_JOBS", next: "limen status" },
			`maxJobs is 1 in ${link}/.agents/limen/limits.json, and no job holds a slot; the 2 team jobs of this group start would make 2 jobs run at once, so it refuses until the owner raises maxJobs through the owner channel's land-owner\n`,
			before,
		],
		run.stderr,
	);
});

// R-048 Decision 2: the start's validate checks each team's engine, the job agent folder included (`preflightEngine`,
// src/runtime/engine.ts), so a seat whose root has not made that folder yet gets no run and no team job.
test("JOB_AGENT_FOLDER: group start with a missing job agent folder exits 4, names the folder and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const root = await engineInstallRoot(p.parent, "engine-without-agent-folder", ["agent"]);
	const missing = engineInstallAt(root).agentFolder;
	const env = { ...(await asCoordinator(p)), LIMEN_ENGINE_DIR: root };
	const before = snapshot(p.root);
	const run = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run).code,
			outputText(run).includes(`the job agent folder ${missing} is missing`),
			snapshot(p.root),
		],
		[4, "JOB_AGENT_FOLDER", true, before],
		run.stderr,
	);
});

// T-38 (3): the team jobs after run.json are steps that run.json records (each team's member); before R-092 the same
// start run again returned the open run and started no team (`group-control.ts:212-213`).
test("limen group start: run again on a run that has a team with no job, it starts that team and leaves the started one alone", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = await partialRun(p);
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "done", transitions: RAN });
	const again = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.equal(again.status, 0, again.stderr);
	const roles = (await runOf(p, run.id)).members.map((member: { team: string; role: string; id: string }) => [
		member.team,
		member.role,
		member.id === MEMBER,
	]);
	// R-208 Change 4: the run's older member reads as a team's job, and the start writes the run with its role `team`.
	assert.deepEqual(roles, [
		["team-1", "team", true],
		["team-2", "team", false],
	]);
});

// T-38 (3): a team whose launch failed after its member was recorded has a job that never ran; the same start run
// again gives its slot to a new job of that team, as its Start line says, and leaves the started team alone.
test("group start run again on a run whose team's job never ran starts a new job for that team in its place", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const failed = "2026-11-21-f001-team-2-9c8d7e6f";
	const now = Date.now();
	const run = await partialRun(p, {
		members: [
			{ id: MEMBER, team: "team-1", role: "coordinator", deadline: now + 60 * 60_000, round: 0 },
			{ id: failed, team: "team-2", role: "coordinator", deadline: now + 60 * 60_000, round: 0 },
		],
		startFailure: { team: "team-2", message: "the worktree could not be made", at: now },
	});
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "done", transitions: RAN });
	await writeRecord(join(p.root, ".limen/jobs", failed), { state: "failed", transitions: NEVER_RAN });
	const again = limen(p, ["group", "start", dirname(TICKET)], { env });
	assert.equal(again.status, 0, again.stderr);
	const rerun = await runOf(p, run.id);
	const team2 = rerun.members.filter((member: { team: string }) => member.team === "team-2");
	assert.deepEqual(
		[rerun.members.length, team2[0]?.id, team2.length, team2[1]?.id === failed, rerun.startFailure],
		[3, failed, 2, false, undefined],
	);
});

// The step record is additive: a run.json written before R-092 has no startFailure and reads as it did.
test("limen group status: a run written before R-092 shows the lines it showed before, with no Start line", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const old = await partialRun(p);
	const lines = limen(p, ["group", "status", old.id], { env }).stdout.split("\n");
	assert.deepEqual(
		[lines[0], lines[2], lines.some((line) => line.startsWith("Start:"))],
		[`Group ${old.feature} (${old.id})`, "Stopped: no · Closed: no", false],
	);
});

test("group status of a run whose start failed for a team names that team and the rerun on a Start line", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = await partialRun(p, { startFailure: { team: "team-2", message: "the base moved", at: Date.now() } });
	const lines = limen(p, ["group", "status", run.id], { env }).stdout.split("\n");
	assert.equal(
		lines[3],
		"Start: team-2 did not start: the base moved; run the same limen group start again to start it",
	);
});

/**
 * A start of two teams whose first team's checkout moves main, so the second team's spawn, checked before run.json,
 * finds its base changed after it (T-38 (3)); returns the start's run and its group id.
 */
async function partialStart(p: TestProject) {
	const env = await asCoordinator(p);
	const hooks = join(p.parent, "hooks");
	const moved = join(p.parent, "moved");
	await mkdir(hooks);
	const commit = `env -u GIT_DIR -u GIT_WORK_TREE -u GIT_INDEX_FILE git -C '${p.root}' commit -q --allow-empty -m moved`;
	await writeFile(join(hooks, "post-checkout"), `#!/bin/sh\n[ -e '${moved}' ] && exit 0\n: > '${moved}'\n${commit}\n`, {
		mode: 0o755,
	});
	git(p.root, "config", "core.hooksPath", hooks);
	await publishTeams(p, TEAMS);
	const args = ["group", "start", dirname(TICKET)];
	const first = limen(p, args, { env });
	const [id = ""] = await readdir(join(p.root, ".limen/groups")).then((names) =>
		names.filter((n) => !n.startsWith(".")),
	);
	return { first, id };
}

test("GROUP_PARTIAL_START: a team whose spawn fails after run.json ends the start in exit 3 and is recorded as its startFailure", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const { first, id } = await partialStart(p);
	const partial = await runOf(p, id);
	assert.deepEqual(
		[
			first.status,
			readOutcome(first),
			partial.members.map((member: { team: string }) => member.team),
			partial.startFailure?.team,
		],
		[
			3,
			{
				class: "transient",
				code: "GROUP_PARTIAL_START",
				next: `limen group start ${dirname(TICKET)}`,
			},
			["team-1"],
			"team-2",
		],
		first.stderr,
	);
});

// The state a GROUP_PARTIAL_START leaves, written: team-1's job ran, team-2 has none, and the run records the step.
test("group start run again after GROUP_PARTIAL_START starts the team it recorded and clears startFailure", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = await partialRun(p, { startFailure: { team: "team-2", message: "the base moved", at: Date.now() } });
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "done", transitions: RAN });
	const again = limen(p, ["group", "start", dirname(TICKET)], { env });
	const whole = await runOf(p, run.id);
	assert.deepEqual(
		[again.status, whole.members.map((member: { team: string }) => member.team), whole.startFailure],
		[0, ["team-1", "team-2"], undefined],
		again.stderr,
	);
});

// R-152 Decision 7, R-208 review round 2 (note 5): the open run recorded its teams and their routes, which its team jobs
// take, so the same start run again reads no routes file, and a team list that left the published copy since the
// partial start refuses nothing: the team left starts on the route its run recorded.
test("group start run again after GROUP_PARTIAL_START, with no team list in the published routes file, starts the team left on its recorded route", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const routes = { "team-1": { engine: "pi", ...TEAMS[0] }, "team-2": { engine: "pi", ...TEAMS[1] } };
	const startFailure = { team: "team-2", message: "the base moved", at: Date.now() };
	const run = await partialRun(p, { routes, startFailure });
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "done", transitions: RAN });
	await publishTeams(p, null);
	const again = limen(p, ["group", "start", dirname(TICKET)], { env });
	const whole = await runOf(p, run.id);
	const team2: { readonly id: string } | undefined = whole.members.find(
		(member: { team: string }) => member.team === "team-2",
	);
	const route = jobRecord(p, team2?.id ?? "")?.route;
	assert.deepEqual(
		[again.status, readOutcome(again).code, [route?.provider, route?.model, route?.thinking], whole.startFailure],
		[0, null, ["p", "m-2", "low"], undefined],
		again.stderr,
	);
	waitJob(p, team2?.id ?? "");
});

// A-029, W2: a member's group variables are a mistake guard; stopping a group is its coordinator's.
test("GROUP_COORDINATOR_ONLY: group stop by a team member exits 1, names group status in next, and leaves the snapshot identical", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const run = await partialRun(p);
	const member = {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: MEMBER,
		LIMEN_CONTEXT_ROOT: p.root,
		LIMEN_GROUP_ID: run.id,
		LIMEN_TEAM_ID: "team-1",
	};
	const before = snapshot(p.root);
	const stop = limen(p, ["group", "stop"], { env: member });
	assert.deepEqual(
		[stop.status, readOutcome(stop), outputText(stop), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "GROUP_COORDINATOR_ONLY", next: "limen group status" },
			"only the project's registered coordinator may stop the group; run limen group status to inspect your group's members\n",
			before,
		],
		stop.stderr,
	);
});

/** A run whose one member job runs with no pid in its record, so its own stop refuses and the group's stop cannot confirm it. */
async function unstoppable(p: TestProject) {
	const env = await asCoordinator(p);
	const run = await partialRun(p);
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), {
		state: "running",
		label: "team-1",
		group: run.id,
		team: "team-1",
	});
	const stop = () => limen(p, ["group", "stop", run.id], { env });
	const report = async () =>
		JSON.parse(await readFile(join(p.root, ".limen/groups", run.id, "stop-report.json"), "utf8")).failures;
	return { run, stop, report };
}

// Before R-092 a member that could not be stopped was a refusal after the stopped flag, the slots, the member stops and
// stop-report.json; after its first write a stop's failure takes the class T-02 gives its cause. Before R-099 that
// class was transient here too, so a timer retried a stop that every rerun ends the same way: a record that runs with
// no pid names no process to signal, a state of the seat's files that the sweep ends (A-056).
test("GROUP_STOP_INCOMPLETE: group stop of a member that runs with no pid exits 4, names limen seat sweep in next and reports the member", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const { run, stop, report } = await unstoppable(p);
	const first = stop();
	assert.deepEqual(
		[first.status, readOutcome(first), (await runOf(p, run.id)).stopped, (await report()).length],
		[4, { class: "environment", code: "GROUP_STOP_INCOMPLETE", next: "limen seat sweep" }, true, 1],
		first.stderr,
	);
});

test("group stop run again after GROUP_STOP_INCOMPLETE takes the same steps and ends the same way", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const { stop, report } = await unstoppable(p);
	const first = stop();
	const firstReport = await report();
	const second = stop();
	assert.deepEqual(
		[second.status, readOutcome(second), await report()],
		[first.status, readOutcome(first), firstReport],
		second.stderr,
	);
});

/**
 * A run whose one member runs as a process that outlives the stop's wait: a child of this test, in the test's process
 * group, so the stop's signal to the group the member's pid would lead reaches no process, as for a member that the
 * stop asked to end and that has not ended yet. The project's environment names the child, so its cleanup ends it.
 */
async function lingering(p: TestProject) {
	const run = await partialRun(p);
	const child = spawn("sleep", ["300"], { env: p.env, stdio: "ignore" });
	const found = await platform.processInfo(child.pid ?? 0);
	assert.equal(found.kind, "present", "the member's process runs");
	const identity = {
		pid: child.pid ?? 0,
		born: found.kind === "present" ? found.process.born : null,
		bootId: platform.bootId() ?? null,
	};
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), {
		state: "running",
		label: "team-1",
		group: run.id,
		team: "team-1",
		identity,
	});
	return run;
}

/** How long `group stop` waits for each member it stopped to end, 6 s on its clock (src/job/group-control.ts). */
const MEMBER_END_MS = 6_000;

// T-02: a member that the stop signalled and that has not ended within the stop's wait may still end, and the same
// stop run again stops or checks it again, so the stop exits 3, which a timer retries. The one wait is the stop's own,
// which ran on the machine's time until R-266; the project's clock moves past it once it is armed.
test("GROUP_STOP_INCOMPLETE: group stop of a member still live after the stop's wait exits 3 and names the same stop in next", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = await lingering(p);
	const stop = await pastArmedLimit(p, ["group", "stop", run.id], MEMBER_END_MS, t.signal, { env });
	assert.deepEqual(
		[stop.armed, stop.status, readOutcome(stop)],
		[true, 3, { class: "transient", code: "GROUP_STOP_INCOMPLETE", next: `limen group stop ${run.id}` }],
		stop.stderr,
	);
});

/** The job of team-2's reserved slot in `stoppable`'s run, which never started, so it has no record. */
const RESERVED = "2026-11-19-f001-team-2-worker-5e6f7a8b";

/**
 * A run of two teams on the project `p`: team-1's member runs as a sleeping child of this test in a process group of
 * its own, as a job's engine runs, with no wrapper, so the stop that signals it ends its job; team-2's member is a
 * reserved slot whose job never started. The child goes after the test `t`.
 */
async function stoppable(p: TestProject, t: TestContext) {
	const deadline = Date.now() + 60 * 60_000;
	const run = await partialRun(p, {
		members: [
			{ id: MEMBER, team: "team-1", role: "coordinator", deadline, round: 0 },
			{ id: RESERVED, team: "team-2", role: "coordinator", deadline, round: 0 },
		],
	});
	const { identity } = await liveProcess(t);
	const startedAt = new Date().toISOString();
	await writeRecord(jobDir(p, MEMBER), {
		state: "running",
		label: "team-1",
		group: run.id,
		team: "team-1",
		identity,
		startedAt,
	});
	return run;
}

// D-076: group stop's success test. The stop marks the run stopped, so no member starts any more, ends each live member
// with the group's reason and the reserved slot as well, and reports no member it could not stop. It runs beside the
// test (`start`): the member is this test's child, which only this process reaps, so a stop that blocked the test would
// find the exited child still in its process group while it waits for that group to end.
test("limen group stop: the run is stopped, its live member and its reserved slot end stopped, and the stop reports no failure", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	const env = await asCoordinator(p);
	const run = await stoppable(p, t);
	const stop = await start(p, ["group", "stop", run.id], { env }).done;
	const [member, reserved] = [jobRecord(p, MEMBER), jobRecord(p, RESERVED)];
	assert.deepEqual(
		{
			status: stop.status,
			stdout: stop.stdout.split("\n"),
			stopped: (await runOf(p, run.id)).stopped,
			member: [member?.state, member?.stopRequested],
			reserved: [reserved?.state, reserved?.group, reserved?.team],
			report: JSON.parse(await readFile(join(p.root, ".limen/groups", run.id, "stop-report.json"), "utf8")).failures,
		},
		{
			status: 0,
			stdout: [
				`stopped ${MEMBER}: group stopped by the coordinator`,
				"group stopped; recovery work and unread events retained until close",
				'{"class":"ok","code":null,"next":null}',
				"",
			],
			stopped: true,
			member: ["stopped", "group stopped by the coordinator"],
			reserved: ["stopped", run.id, "team-2"],
			report: [],
		},
		stop.stderr,
	);
});

/** The team job of a finished group's `final` round, done on its own branch with one commit past its base. */
const FINAL_JOB = "2026-12-10-f001-team-1-final-5a6b7c8d";
/** The branch of `FINAL_JOB`, as a team job's spawn names it. */
const FINAL_BRANCH = `limen/${FINAL_JOB}`;
/** The coordinator's environment: none of its own, since it is the registered one (`groupProject`, R-206 Change 3). */
const COORDINATOR: Readonly<Record<string, string>> = {};

/** A finished run with the tip and the base of its final job. */
type FinishedRun = { readonly run: { readonly id: string }; readonly tip: string; readonly base: string };

/**
 * A run of one team whose one round, `final`, ended with `FINAL_JOB` done on `FINAL_BRANCH`, one commit past main's
 * HEAD in its own worktree, as the end of a group's last round leaves it (src/job/group-rounds.ts); `fields` change the
 * run, `record` the final job's record, and `files`, by path, are written in that commit beside its result. Neither the
 * run nor the record holds a field that R-205 added (D-079).
 */
async function finishedRun(
	p: TestProject,
	fields: Readonly<Record<string, unknown>> = {},
	record: Partial<JobRecord> = {},
	files: Readonly<Record<string, string>> = {},
): Promise<FinishedRun> {
	const base = git(p.root, "rev-parse", "HEAD");
	const worktree = join(p.parent, "final-worktree");
	git(p.root, "worktree", "add", "-q", "-b", FINAL_BRANCH, worktree, base);
	for (const [path, text] of Object.entries({ "result.txt": "the group's one result\n", ...files })) {
		await mkdir(dirname(join(worktree, path)), { recursive: true });
		await writeFile(join(worktree, path), text);
	}
	git(worktree, "add", "-A");
	git(worktree, "commit", "-q", "-m", "F001 the group's one result");
	const now = Date.now();
	const route = { engine: "pi", provider: "p", model: "m", thinking: "high" };
	const run = {
		id: "land-group",
		root: p.root,
		feature: dirname(TICKET),
		lead: OLDER_SESSION,
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": route },
		workersPerTeam: 0,
		rounds: ["final"],
		round: 0,
		finishedAt: now,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [{ id: FINAL_JOB, team: "team-1", role: "coordinator", deadline: now + 60 * 60_000, round: 0 }],
		...fields,
	};
	await mkdir(join(p.root, ".limen/groups", run.id), { recursive: true });
	await writeFile(join(p.root, ".limen/groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	await writeRecord(jobDir(p, FINAL_JOB), {
		state: "done",
		transitions: RAN,
		role: "coordinator",
		label: "F001 team-1 m · final",
		group: run.id,
		team: "team-1",
		branch: FINAL_BRANCH,
		base,
		worktree,
		ticket: TICKET,
		startedAt: at,
		finishedAt: at,
		...record,
	});
	return { run, tip: git(worktree, "rev-parse", "HEAD"), base };
}

/**
 * A finished run's `limen group land` by its coordinator, which exits 0: the run, its final job's tip and base, the
 * land job; `files` are written in the final job's commit (`finishedRun`).
 */
async function landedGroup(
	p: TestProject,
	files: Readonly<Record<string, string>> = {},
): Promise<FinishedRun & { readonly id: string }> {
	const finished = await finishedRun(p, {}, {}, files);
	const landed = limen(p, ["group", "land", finished.run.id], { env: COORDINATOR });
	assert.equal(landed.status, 0, landed.stderr);
	return { ...finished, id: startedJob(landed) };
}

/**
 * A test project with `modules` on, the group module by default, whose registered coordinator, its groups' too, is this
 * process (`asCoordinator`), removed after `t`.
 */
async function groupProject(t: TestContext, modules: readonly "group"[] = ["group"]): Promise<TestProject> {
	const p = await testProject({ modules });
	t.after(() => p.cleanup());
	await asCoordinator(p);
	return p;
}

// A-045, D-254 (3): the land job holds a branch of its own at the final job's tip, the ticket's criteria as a spawn
// records them (A-031 (2)) and the run its done end writes, and names its group in landsGroup, never in group, which
// land refuses (R-203).
test("limen group land: a finished run gives a done group-land job on limen/<id> at its final job's tip, with landsGroup, no group and a criteria run there, and next reviews that tip", async (t) => {
	const p = await groupProject(t);
	const { run, tip, base } = await finishedRun(p);
	const landed = limen(p, ["group", "land", run.id], { env: COORDINATOR });
	assert.equal(landed.status, 0, landed.stderr);
	const id = startedJob(landed);
	const record = jobRecord(p, id);
	assert.deepEqual(
		{
			outcome: readOutcome(landed),
			record: [record?.state, record?.role, record?.branch, record?.base, record?.worktree, record?.group],
			lands: [record?.landsGroup, record?.ticket, record?.criteria?.map((one) => one.id)],
			runs: record?.criteriaRuns?.map((one) => one.tip),
			branch: git(p.root, "rev-parse", `limen/${id}`),
			landJob: (await readRun(p.root, run.id)).landJob,
		},
		{
			outcome: { class: "ok", code: null, next: `limen spawn reviewer F001 --head ${tip}`, ids: { job: id } },
			record: ["done", "group-land", `limen/${id}`, base, null, null],
			lands: [run.id, TICKET, ["AC-1"]],
			runs: [tip],
			branch: tip,
			landJob: id,
		},
		landed.stderr,
	);
});

// AC-7 of R-205: only a wrapper moves a job to running, and the land job's record never ran, holds no route and its
// folder no context message, which a wrapper needs before an engine starts (src/runtime/wrapper.ts).
test("a group's land job goes from starting to done with no route and no context message, so no engine ran it", async (t) => {
	const p = await groupProject(t);
	const { id } = await landedGroup(p);
	const record = jobRecord(p, id);
	assert.deepEqual(
		{
			transitions: record?.transitions.map(({ from, to }) => [from, to]),
			route: [record?.route.engine, record?.route.model],
			context: existsSync(join(jobDir(p, id), "context.md")),
		},
		{
			transitions: [
				[null, "starting"],
				["starting", "done"],
			],
			route: [null, null],
			context: false,
		},
	);
});

// A-070: a land's outcome lists the job's commits as its record holds them; the land job has no worktree to count them
// in, so its done end counts them in its repository.
test("a group's land job records the final result's commit since its base, counted in its repository", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	const subject = git(p.root, "log", "-1", "--format=%s", tip);
	assert.deepEqual(
		jobRecord(p, id)?.commits?.map((line) => line.replace(/^\S+ /, "")),
		[subject],
	);
});

// A-013 V2, R-205 Change 3: land takes the land job as any done job of its ticket, so its passed run lets it reach the
// review it lacks.
test("NO_REVIEW: land of a group's land job whose criteria run passed exits 1, names the review of its tip, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const before = snapshot(p.root);
	const refusal = limen(p, ["land", id]);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal), jobRecord(p, id)?.criteriaRuns?.[0]?.outcome, snapshot(p.root)],
		[1, { class: "refused", code: "NO_REVIEW", next: `limen spawn reviewer F001 --head ${tip}` }, "passed", before],
		refusal.stderr,
	);
});

// A-045, T-26 (2): land is the one command that merges a group's result, as it merges any job.
test("limen land: a group's land job with a PASS at its tip and a passed run merges the final result and closes its ticket", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	await landable(p, id);
	const landing = limen(p, ["land", id]);
	assert.deepEqual(
		[landing.status, git(p.root, "merge-base", "--is-ancestor", tip, "HEAD"), git(p.root, "log", "-1", "--format=%s")],
		[0, "", `Close F001: landed by ${id}`],
		landing.stderr,
	);
});

// R-205 Change 3, R-181 Decision (2): a ticket's reviewer reviews the ticket's newest finished job with unlanded work,
// which a group's land job is once the final result is on it.
test("a reviewer spawned by its ticket's number after group land reviews the land job's branch at its tip", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const review = startedJob(limen(p, ["spawn", "reviewer", "F001", "--note", "say reviewed"]));
	const record = jobRecord(p, review);
	assert.deepEqual([record?.branch, record?.candidate, waitJob(p, review)], [`limen/${id}`, tip, "done"]);
});

// R-205 Change 3, A-015: a worker of the ticket takes over the branch of its ticket's newest finished job, the land
// job's too, as the repair after a FAIL of its review does, since the land job has no worktree to continue in.
test("a worker spawned by its ticket's number after group land works on the land job's branch", async (t) => {
	const p = await groupProject(t);
	const { id } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const worker = startedJob(limen(p, ["spawn", "worker", "F001", "--note", "say repaired"]));
	assert.deepEqual([jobRecord(p, worker)?.branch, waitJob(p, worker)], [`limen/${id}`, "done"]);
});

/** The file of the first review of the project's ticket that a filing names on main (R-070). */
const LAND_REVIEW_FILE = join(dirname(TICKET), "review-1.md");
/** The job of the review of a land job's tip, which `landJobReview` writes. */
const LAND_REVIEW = "2026-12-10-review-9a8b7c6d";

/**
 * Writes a reviewer of the project's ticket that ended done with `verdict` at `tip`, the tip of the land job `id`'s
 * branch, as its end writes it (`reviewToFile`): with `filed`, filed on main, its file committed there as Limen's filing
 * commits it (R-070); without, its filing still pending.
 */
async function landJobReview(
	p: TestProject,
	id: string,
	tip: string,
	verdict: "PASS" | "FAIL",
	filed: boolean,
): Promise<void> {
	const fields = { branch: `limen/${id}`, candidate: tip };
	if (!filed) {
		await reviewToFile(p, LAND_REVIEW, { verdict, fields });
		return;
	}
	await writeFile(join(p.root, LAND_REVIEW_FILE), "# Review 1 of F001\n");
	git(p.root, "add", LAND_REVIEW_FILE);
	git(p.root, "commit", "-qm", `Review F001: ${verdict} by a reviewer\n\nLimen-Command: file-review F001`);
	const endedAt = new Date().toISOString();
	const runner = { unit: LOST_FILER, starts: 1, at: endedAt };
	const commit = git(p.root, "rev-parse", "HEAD");
	const filing = { outcome: "filed", path: LAND_REVIEW_FILE, commit, runner, endedAt } as const;
	await reviewToFile(p, LAND_REVIEW, { verdict, fields: { ...fields, filing } });
}

/**
 * The refusal of `args` in `p` once the land job `id` ended and the runner of its criteria let go of its folder, which
 * `waitJob` waits for, with the snapshots before and after it.
 */
function settledRefusal(p: TestProject, id: string, args: readonly string[]) {
	assert.equal(waitJob(p, id), "done");
	const before = snapshot(p.root);
	const run = limen(p, args);
	return { run, before, after: snapshot(p.root) };
}

/** The job that the command line `line` of a refusal, its `next` or a fix it names, starts in `p` when run as given. */
function startedBy(p: TestProject, line: string | null | undefined): string {
	return startedJob(limen(p, shellWords(line ?? "limen").slice(1)));
}

// AC-7 of R-205: no continuation starts an engine for the land job, since it holds no worktree. R-205 Decision 6: so the
// refusal names the new worker of its ticket that takes over its branch (R-181 Decision (2)), which starts as given.
test("JOB_NO_WORKTREE: continue of a group's land job exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await landedGroup(p);
	const { run, before, after } = settledRefusal(p, id, ["continue", id, "go on"]);
	const worker = startedBy(p, readOutcome(run).next);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "JOB_NO_WORKTREE", next: "limen spawn worker F001" },
			`parent record ${id} has no worktree path: no engine runs job ${id}, so no continuation of it starts, and a new worker of ticket F001 takes over its branch limen/${id} in its place\n`,
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 5: no continue resumes the land job (JOB_NO_WORKTREE), so the repair of a FAIL at its tip is a new
// worker of its ticket, which takes over its branch (R-181 Decision (2)); the refusal's next starts it as given.
test("REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	await landJobReview(p, id, tip, "FAIL", true);
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const worker = startedBy(p, readOutcome(run).next);
	const head = `land refused: the newest review of limen/${id}, job ${LAND_REVIEW}, is a FAIL at ${tip.slice(0, 12)}, and no land overrides a FAIL`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "REVIEW_FAILED", next: "limen spawn worker F001" },
			`${head}; no engine runs job ${id}, so no continuation of it fixes its blocking findings, filed as main:${LAND_REVIEW_FILE}: a new worker of ticket F001 takes over limen/${id} and fixes them, then review the new tip\n`,
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-183 Decision (1): the worker that takes over the land job's branch after a filed FAIL gets the filed review in its
// task, as a continuation of a writing job gets it on a line of its own.
test("the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	await landJobReview(p, id, tip, "FAIL", true);
	const { run } = settledRefusal(p, id, ["land", id]);
	const worker = startedBy(p, readOutcome(run).next);
	const task = await readFile(join(jobDir(p, worker), "task.md"), "utf8");
	waitJob(p, worker);
	assert.ok(task.endsWith(`## Prior findings\n\nmain:${LAND_REVIEW_FILE}\n`), task);
});

// R-205 Decision 5, R-183 Decision (2): a worker's task names the filed review, so before the filing the refusal prints
// the findings and names the worker spawn that follows it.
test("REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	await landJobReview(p, id, tip, "FAIL", false);
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const head = `land refused: the newest review of limen/${id}, job ${LAND_REVIEW}, is a FAIL at ${tip.slice(0, 12)}, and no land overrides a FAIL`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "REVIEW_FAILED", next: `limen show ${LAND_REVIEW} --result` },
			`${head}; read its blocking findings with limen show ${LAND_REVIEW} --result; no engine runs job ${id}, so no continuation of it fixes them: once they are filed on main, limen spawn worker F001 starts a new worker of ticket F001 that takes over limen/${id} and fixes them, then review the new tip\n`,
			before,
		],
		run.stderr,
	);
});

/** A run at `tip` of the land job's criteria with `outcome`, `results` and `reason`, as Limen's runner ends one. */
function landRun(
	tip: string,
	outcome: CriteriaRun["outcome"],
	results: CriteriaRun["results"],
	reason: string | null = null,
): CriteriaRun {
	const runner = { unit: "limen-run-0a0b0c80.scope", starts: 1, at };
	return { tip, startedAt: at, endedAt: at, outcome, reason, results, runner };
}

/** Puts `run` in the record of the land job `id` of `p`, in place of the run Limen's runner ended at its done end. */
async function ranLandJob(p: TestProject, id: string, run: CriteriaRun): Promise<void> {
	assert.equal(waitJob(p, id), "done");
	await editRecord(jobDir(p, id), () => ({ criteriaRuns: [run] }));
}

// R-205 Decision 6, A-031 (8): a failed run at the land job's tip is the likelier way a land of it is refused, and no
// continue resumes it, so the instruction a continuation would get from the failed IDs goes in the worker spawn's --note.
test("RUN_NOT_PASSED: land of a group's land job whose run at its tip failed exits 1, names the worker spawn with the failed IDs as its note in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	const cut = { lines: 0, bytes: 0 };
	const gate = { id: "AC-gate", command: "true", exit: 1, signal: null, timedOut: false, ms: 5, tail: "1 failed", cut };
	await ranLandJob(p, id, landRun(tip, "failed", [gate]));
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const worker = startedBy(p, readOutcome(run).next);
	const short = tip.slice(0, 12);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{
				class: "refused",
				code: "RUN_NOT_PASSED",
				next: `limen spawn worker F001 --note 'The criteria run at ${short} failed: AC-gate exit 1. Make each pass, then commit.'`,
			},
			[
				`land refused: Limen's run of the criteria of job ${id} at ${short}, the commit this land merges, failed, and land merges only a tip whose run passed; no engine runs job ${id}, so no continuation of it makes each failed ID pass: a new worker of ticket F001 takes over limen/${id} and makes each pass, and its done end runs them again:`,
				`Criteria at ${short}: failed (0 of 1 passed; failed AC-gate)`,
				"AC-gate `true`: exit 1",
				"  1 failed",
				"",
			].join("\n"),
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 8, T-07: a spawn's --note takes at most 120 words, so the note of a failed run names as many failed IDs
// as fit, how many more failed and the command that lists them all. Here 11 words of the instruction, 9 of the rest's
// phrase and 3 for each ID shown leave room for 33 of the 45 IDs.
test("RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs than a note holds exits 1, names in next's note as many as fit, how many more failed and limen show, which starts a worker on its branch, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	const cut = { lines: 0, bytes: 0 };
	const failed = Array.from({ length: 45 }, (_, index) => ({
		id: `AC-${index + 1}`,
		command: "false",
		exit: 1,
		signal: null,
		timedOut: false,
		ms: 5,
		tail: "",
		cut,
	}));
	await ranLandJob(p, id, landRun(tip, "failed", failed));
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const worker = startedBy(p, readOutcome(run).next);
	const shown = failed.slice(0, 33).map((result) => `${result.id} exit 1`);
	const note = `The criteria run at ${tip.slice(0, 12)} failed: ${shown.join(", ")}, and 12 more IDs that limen show ${id} lists. Make each pass, then commit.`;
	assert.deepEqual(
		[run.status, readOutcome(run), note.split(/\s+/).length, after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next: `limen spawn worker F001 --note '${note}'` },
			119,
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 6: a run not run at the land job's tip is shown, and the end done at its tip that Limen then runs is a
// new worker's of its ticket, since no continue resumes the land job.
test("RUN_NOT_PASSED: land of a group's land job whose run at its tip is not run exits 1, names the worker spawn that ends done at its tip, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	const reason = "AC-gate not run: the limits file sets no gateCommand";
	await ranLandJob(p, id, landRun(tip, "not run", [], reason));
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const short = tip.slice(0, 12);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "RUN_NOT_PASSED", next: `limen show ${id}` },
			[
				`land refused: Limen's run of the criteria of job ${id} at ${short}, the commit this land merges, is not run, and land merges only a tip whose run passed; no engine runs job ${id}, so no continuation of it ends it done again: limen spawn worker F001 starts a new worker of ticket F001 that takes over limen/${id} and ends done at its tip, which Limen then runs:`,
				`Criteria at ${short}: not run: ${reason}`,
				"",
			].join("\n"),
			before,
		],
		run.stderr,
	);
});

/** What REVIEW_GIVEN says first of the reviewer `LAND_REVIEW` of `p` that gave its FAIL. */
function givenFail(p: TestProject): string {
	const sha = jobRecord(p, LAND_REVIEW)?.review?.sha;
	return `job ${LAND_REVIEW} is a reviewer that gave its verdict FAIL on ${sha}, and a continue would review the same candidate again and re-roll that verdict`;
}

// R-205 Decision 6, R-178 Decision (5): a reviewer that gave its verdict is not continued, and the job it reviewed, the
// land job, has no continuation either, so the repair of the filed FAIL is a new worker of its ticket.
test("REVIEW_GIVEN: continue of the reviewer whose filed FAIL failed a group's land job's tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	await landJobReview(p, id, tip, "FAIL", true);
	const { run, before, after } = settledRefusal(p, id, ["continue", LAND_REVIEW, "go on"]);
	const worker = startedBy(p, readOutcome(run).next);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "REVIEW_GIVEN", next: "limen spawn worker F001" },
			`${givenFail(p)}; no engine runs job ${id}, so no continuation of it fixes its blocking findings, filed as main:${LAND_REVIEW_FILE}: a new worker of ticket F001 takes over limen/${id} and fixes them, then review the new tip\n`,
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 6, R-183 Decision (2): before the filing a worker's spawn waits for it, so the refusal prints the
// findings and names the worker spawn that follows the filing, as land's REVIEW_FAILED does.
test("REVIEW_GIVEN: continue of the reviewer whose FAIL of a group's land job's tip is not filed yet exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	await landJobReview(p, id, tip, "FAIL", false);
	const { run, before, after } = settledRefusal(p, id, ["continue", LAND_REVIEW, "go on"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after],
		[
			1,
			{ class: "refused", code: "REVIEW_GIVEN", next: `limen show ${LAND_REVIEW} --result` },
			`${givenFail(p)}; read its blocking findings with limen show ${LAND_REVIEW} --result; no engine runs job ${id}, so no continuation of it fixes them: once they are filed on main, limen spawn worker F001 starts a new worker of ticket F001 that takes over limen/${id} and fixes them, then review the new tip\n`,
			before,
		],
		run.stderr,
	);
});

// R-205 Decision 6, D-181 (5): only Limen's commands write the board, and the land job, which no continue resumes, holds
// the final team's change of it, so the worker that takes over its branch restores it, with the continuation's words.
test("BRANCH_CHANGES_BOARD: land of a group's land job whose branch changes spec/build.md exits 1, names the worker spawn that restores it in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const board = `${await readFile(join(p.root, "spec/build.md"), "utf8")}\nA line the final team added.\n`;
	const { id, tip } = await landedGroup(p, { "spec/build.md": board });
	await landJobReview(p, id, tip, "PASS", true);
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const worker = startedBy(p, readOutcome(run).next);
	assert.deepEqual(
		[run.status, readOutcome(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{
				class: "refused",
				code: "BRANCH_CHANGES_BOARD",
				next: "limen spawn worker F001 --note 'Restore spec/build.md as it was at your base'",
			},
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 6, R-165 Decision (3): the strict ticket check's fix line names the job's own way to change its branch,
// which for the land job is the worker of its ticket that takes it over, and that line starts it as given.
test("TICKET_CHECK_FAILED: land of a group's land job whose branch adds a failing ticket exits 1, names the worker spawn that fixes it on its fix line, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const bare = "spec/features/planned/F002-bare/ticket.md";
	const { id, tip } = await landedGroup(p, { [bare]: "# F002 · A planned ticket with no front matter\n" });
	await landJobReview(p, id, tip, "PASS", true);
	const { run, before, after } = settledRefusal(p, id, ["land", id]);
	const fix = outputText(run)
		.split("\n")
		.find((line) => line.startsWith("fix: "));
	const worker = startedBy(p, fix?.slice("fix: ".length));
	assert.deepEqual(
		[run.status, readOutcome(run), fix, after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "TICKET_CHECK_FAILED", next: `limen land ${id}` },
			"fix: limen spawn worker F001 --note 'Fix the tickets limen ticket check names'",
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Decision 2: a coordinator that lost the output gets the same job and review again, and nothing is written.
test("limen group land run again on a run that records its land job exits 0 with the same job and review and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run, id, tip } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const before = snapshot(p.root);
	const again = limen(p, ["group", "land", run.id], { env: COORDINATOR });
	assert.deepEqual(
		[again.status, readOutcome(again), snapshot(p.root)],
		[0, { class: "ok", code: null, next: `limen spawn reviewer F001 --head ${tip}`, ids: { job: id } }, before],
		again.stderr,
	);
});

// T-38 (3): the run's landJob is the land's last step, so a land whose last step failed records the job it made when it
// runs again, and makes no second one.
test("group land run again after its last step failed records the land job it made in run.json and makes no second job", async (t) => {
	const p = await groupProject(t);
	const { run, id, tip } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const path = join(p.root, ".limen/groups", run.id, "run.json");
	const { landJob: _made, ...unrecorded } = JSON.parse(await readFile(path, "utf8"));
	await writeFile(path, `${JSON.stringify(unrecorded)}\n`);
	const jobs = await readdir(join(p.root, ".limen/jobs"));
	const again = limen(p, ["group", "land", run.id], { env: COORDINATOR });
	assert.deepEqual(
		[
			again.status,
			readOutcome(again),
			(await readRun(p.root, run.id)).landJob,
			await readdir(join(p.root, ".limen/jobs")),
		],
		[0, { class: "ok", code: null, next: `limen spawn reviewer F001 --head ${tip}`, ids: { job: id } }, id, jobs],
		again.stderr,
	);
});

/** The refusal of `limen group land` of the run `id` by `env`, with the snapshots before and after it. */
function refusedLand(p: TestProject, id: string, env: Readonly<Record<string, string>> = COORDINATOR) {
	const before = snapshot(p.root);
	const run = limen(p, ["group", "land", ...(id === "" ? [] : [id])], { env });
	return { run, before, after: snapshot(p.root) };
}

// A-075: rounds advance in code, so a land waits for the last one to end.
test("GROUP_NOT_FINISHED: group land of a run whose last round has not ended exits 1, names group status, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p, { finishedAt: undefined });
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal), after],
		[1, { class: "refused", code: "GROUP_NOT_FINISHED", next: `limen group status ${run.id}` }, before],
		refusal.stderr,
	);
});

test("GROUP_CLOSED: group land of a closed run exits 1 and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p, { closed: true, stopped: true });
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual([refusal.status, readOutcome(refusal).code, after], [1, "GROUP_CLOSED", before], refusal.stderr);
});

// T-35 (2): only the final round's job is the group's one result; with no final round there is none.
test("GROUP_NO_FINAL: group land of a run with no final round exits 1, names its rounds, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p, { rounds: ["draft", "critique"], round: 1 });
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal).code, outputText(refusal).includes("draft → critique"), after],
		[1, "GROUP_NO_FINAL", true, before],
		refusal.stderr,
	);
});

test("GROUP_NO_FINAL: group land of a run whose final job ended failed exits 1, names that job, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const failed = [
		{ from: null, to: "starting", at },
		{ from: "starting", to: "running", at },
		{ from: "running", to: "failed", at },
	] as const;
	const { run } = await finishedRun(p, {}, { state: "failed", transitions: failed });
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal).code, outputText(refusal).includes(FINAL_JOB), after],
		[1, "GROUP_NO_FINAL", true, before],
		refusal.stderr,
	);
});

// A-029, W2: a member's group variables are a mistake guard; landing a group's result is its coordinator's.
test("GROUP_COORDINATOR_ONLY: group land by a team member exits 1, names group status in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p);
	const member = {
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: FINAL_JOB,
		LIMEN_CONTEXT_ROOT: p.root,
		LIMEN_GROUP_ID: run.id,
		LIMEN_TEAM_ID: "team-1",
	};
	const { run: refusal, before, after } = refusedLand(p, "", member);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal), outputText(refusal), after],
		[
			1,
			{ class: "refused", code: "GROUP_COORDINATOR_ONLY", next: "limen group status" },
			"only the project's registered coordinator may land the group's final result; run limen group status to inspect your group's members\n",
			before,
		],
		refusal.stderr,
	);
});

// G1.10: group land is a command of the group module.
test("MODULE_OFF: group land with the group module off exits 1 and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t, []);
	const { run } = await finishedRun(p);
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual(
		[refusal.status, readOutcome(refusal), after],
		[1, { class: "refused", code: "MODULE_OFF", next: moduleRequest("group") }, before],
		refusal.stderr,
	);
});

// T-27 (2): run.json is data from outside, so a landJob that is no job id is damaged data, not an id to print.
test("GROUP_RECORD: group land of a run whose landJob is no job id exits 1 and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p, { landJob: "../elsewhere" });
	const { run: refusal, before, after } = refusedLand(p, run.id);
	assert.deepEqual([refusal.status, readOutcome(refusal).code, after], [1, "GROUP_RECORD", before], refusal.stderr);
});

// D-079: the fields R-205 adds are optional, so a run and a record written before it read as they did.
test("a run.json and a job record written before R-205 read with no landJob and no landsGroup", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p);
	const [read, record] = [await readRun(p.root, run.id), jobRecord(p, FINAL_JOB)];
	assert.deepEqual(
		[Object.hasOwn(read, "landJob"), record?.state, record !== undefined && Object.hasOwn(record, "landsGroup")],
		[false, "done", false],
	);
});

// R-206 Decision 1, D-079: a run the code before R-206 wrote names its coordinator's session and pane in two fields of
// the group's older word, which nothing reads now. T-18, R-260 Decision 1: the run's reader takes them under the names
// `coordinatorSession` and `coordinatorPane`, so group land's write of the run keeps them under those names alone.
test("a run file written before R-206 keeps its coordinator's session and pane under their names of now", async (t) => {
	const p = await groupProject(t);
	const { run, tip } = await finishedRun(p, { lead: OLDER_SESSION, leadPane: "w1:p1" });
	const landed = limen(p, ["group", "land", run.id], { env: COORDINATOR });
	const read = await readRun(p.root, run.id);
	const written = await runOf(p, run.id);
	const fields = ["lead", "leadPane", "coordinatorSession", "coordinatorPane"];
	assert.deepEqual(
		[
			landed.status,
			readOutcome(landed).next,
			fields.filter((field) => Object.hasOwn(read, field)),
			[read.coordinatorSession, read.coordinatorPane],
			fields.filter((field) => Object.hasOwn(written, field)),
			[written.coordinatorSession, written.coordinatorPane],
		],
		[
			0,
			`limen spawn reviewer F001 --head ${tip}`,
			["coordinatorSession", "coordinatorPane"],
			[OLDER_SESSION, "w1:p1"],
			["coordinatorSession", "coordinatorPane"],
			[OLDER_SESSION, "w1:p1"],
		],
		landed.stderr,
	);
	waitJob(p, startedJob(landed));
});

// R-206 Change 7, 4(b)2: the coordinator reads the final result and the findings it did not hear in the group's
// result, whose path group status shows once the group finished.
test("limen group status of a finished run shows the path of its result", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p);
	const status = limen(p, ["group", "status", run.id], { env: COORDINATOR });
	assert.deepEqual(
		[status.status, outputText(status).split("\n")[1]],
		[0, `Finished after round 1 of 1 (final) · result: ${p.root}/.limen/groups/${run.id}/result.md`],
		status.stderr,
	);
});

// R-206 Change 8, R-205 Decisions 6 and 8: group land's next is the review of the land job's tip, so after a failed run
// there the reviewer's spawn refuses, and its next is the worker that takes over the branch, the failed IDs in its note.
test("CRITERIA_FAILED: a reviewer's spawn at a group's land job's tip whose run failed exits 1, names the worker spawn with the failed IDs as its note in next, which starts a worker on its branch, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id, tip } = await landedGroup(p);
	const cut = { lines: 0, bytes: 0 };
	const gate = { id: "AC-gate", command: "true", exit: 1, signal: null, timedOut: false, ms: 5, tail: "1 failed", cut };
	await ranLandJob(p, id, landRun(tip, "failed", [gate]));
	const review = ["spawn", "reviewer", "F001", "--head", tip];
	const { run, before, after } = settledRefusal(p, id, review);
	const worker = startedBy(p, readOutcome(run).next);
	const short = tip.slice(0, 12);
	const note = `The criteria run at ${short} failed: AC-gate exit 1. Make each pass, then commit.`;
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), after, jobRecord(p, worker)?.branch],
		[
			1,
			{ class: "refused", code: "CRITERIA_FAILED", next: `limen spawn worker F001 --note '${note}'` },
			[
				`Limen's run of the criteria of job ${id} at the candidate ${short} failed, and a review starts only once the run at its candidate passed; no engine runs job ${id}, so no continuation of it makes each failed ID pass: a new worker of ticket F001 takes over limen/${id} and makes each pass, and its done end runs them again:`,
				`Criteria at ${short}: failed (0 of 1 passed; failed AC-gate)`,
				"AC-gate `true`: exit 1",
				"  1 failed",
				"",
			].join("\n"),
			before,
			`limen/${id}`,
		],
		run.stderr,
	);
	waitJob(p, worker);
});

// R-205 Change 4: close names the land job of the run's final result with its state.
test("limen group close: a run that records its land job closes and names that job and its state", async (t) => {
	const p = await groupProject(t);
	const { run, id } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	const closed = limen(p, ["group", "close", run.id], { env: COORDINATOR });
	assert.deepEqual(
		[closed.status, outputText(closed).split("\n").includes(`land job ${id} of the final result: done`)],
		[0, true],
		`${closed.stdout}${closed.stderr}`,
	);
});

// R-205 Decision 7, T-38: the land job is no member, so its line never fails the close; a record that cannot be read
// gives the reading's code on that line, as a missing one gives "no record in .limen/jobs/".
test("limen group close: a run whose land job's record is damaged closes, exits 0 and names that job with the reading's code", async (t) => {
	const p = await groupProject(t);
	const { run, id } = await landedGroup(p);
	assert.equal(waitJob(p, id), "done");
	await writeFile(join(jobDir(p, id), "record.json"), "{ damaged\n");
	const closed = limen(p, ["group", "close", run.id], { env: COORDINATOR });
	const line = `land job ${id} of the final result: its record in .limen/jobs/ cannot be read (BAD_DATA)`;
	assert.deepEqual(
		[closed.status, closed.stdout.split("\n").includes(line), (await readRun(p.root, run.id)).closed],
		[0, true, true],
		`${closed.stdout}${closed.stderr}`,
	);
});

/** The project's own feature, whose group packet `commitGroupPacket` commits. */
const FEATURE = dirname(TICKET);
/** A feature beside the project's own, which a group of three rounds works on (`commitFeature`). */
const ROUNDS = join(dirname(FEATURE), "F002-rounds");
/** The real hook that a coordinator's session runs to hear each group once, by its project wake (R-206). */
const WAKE_HOOK = fileURLToPath(new URL("../../hook/wake.ts", import.meta.url));
/** The Pi session of the registered coordinator; no command of the coordinator needs it (R-206 Change 3). */
const SESSION = "group-coordinator";

/** A session of the registered coordinator on the fake engine: its folder, and the end of its run. */
type HeldCoordinator = { readonly dir: string; end(signal: AbortSignal): Promise<void> };

/**
 * Starts a session of the registered coordinator of `p` that runs the real hook/wake.ts, held open on the fake engine's
 * gate, and returns once its run blocks there, bounded by the test whose `signal` it is given; `end` releases the gate,
 * and the session's last turn ends it, a wait that the test whose signal `end` is given bounds (R-246).
 */
async function heldCoordinator(p: TestProject, signal: AbortSignal): Promise<HeldCoordinator> {
	const dir = join(p.parent, "coordinator");
	await mkdir(dir);
	await writeFile(join(dir, "task.md"), "block\n");
	const args = ["--extension", WAKE_HOOK, "--session-dir", join(dir, "session"), `@${join(dir, "task.md")}`];
	const session = spawn(p.pi, args, { cwd: p.root, env: { ...p.env, PI_SESSION_ID: SESSION }, stdio: "ignore" });
	await until(dir, () => existsSync(join(dir, "fake-blocked-1")), signal);
	return {
		dir,
		end: async (ends) => {
			await release(dir, ends);
			if (session.exitCode === null && session.signalCode === null) {
				await once(session, "exit", { signal: ends });
			}
		},
	};
}

/** Each message of the coordinator's session in `dir` with a group's delivery, which a coordinator never gets (A-080). */
const deliveries = (dir: string) =>
	engineEvents(dir).filter((entry) => entry.text?.startsWith("[limen-group-delivery:"));
/** Each message of the coordinator's session in `dir` that names the group `id` first: its wake (R-206 Change 1). */
const groupWakes = (dir: string, id: string) =>
	engineEvents(dir).filter((entry) => entry.text?.startsWith(`Group ${id} `));
/**
 * Resolves once the coordinator's session confirmed the wake of the group `id` of `p`: no session injects a wake again
 * after it moved its claim to `notify/delivered/<session>`, so every wake the group causes is recorded then
 * (test/hook/wake.test.ts).
 */
const groupWakeDelivered = (p: TestProject, id: string, signal: AbortSignal) =>
	until(
		join(p.root, ".limen"),
		() => existsSync(join(p.root, ".limen", "project-wakes", `group-${id}`, "notify", "delivered", SESSION)),
		signal,
	);
/** The path of the final result of the group `id` of `p`, whose final round is its round `rounds`, by team-1's job. */
const finalResult = (p: TestProject, id: string, rounds: number) =>
	join(p.root, ".limen/groups", id, "rounds", `${rounds}-final`, "team-1.md");
/** The folder of the group `id` of `p` in the group registry. */
const groupFolderOf = (p: TestProject, id: string) => join(p.root, ".limen/groups", id);
/** The team and the role of each member of the group `id` of `p`, in order. */
const rolesOf = (p: TestProject, id: string) => groupMembers(p, id).map((member) => `${member.team} ${member.role}`);

// A-080, R-206: the coordinator hears a group once, by the project's wake, after the group's own final round, which a
// start whose --rounds lacks it gets last (Change 6).
test("two concurrent activations by the coordinator start one roster in one group folder, with a final round, and the coordinator hears the group once, by its wake", async (t) => {
	const p = await groupProject(t);
	await commitGroupPacket(p);
	const coordinator = await heldCoordinator(p, t.signal);
	const run = () => start(p, ["group", "start", FEATURE, ...GROUP_SETTINGS], { env: COORDINATOR }).done;
	const started = await Promise.all([run(), run()]);
	// T-38 (2): a start that found no run, while the other wrote one first, writes nothing and exits 3; a start that
	// found the run goes on with it. Either way one start succeeded, and the groups folder holds one group.
	const outcomes = started.map((result) => (result.status === 0 ? "ok" : readOutcome(result).code));
	assert.ok(
		outcomes.includes("ok") && outcomes.every((code) => code === "ok" || code === "STATE_CHANGED"),
		outcomes.join(", "),
	);
	const groups = readdirSync(join(p.root, ".limen/groups"));
	assert.deepEqual(groupsOn(p, FEATURE), groups);
	assert.equal(groups.length, 1, groups.join(", "));
	const group = groups[0] ?? "";
	const groupFolder = groupFolderOf(p, group);
	const [team1 = "", team2 = ""] = groupMembers(p, group).map((member) => member.id);
	for (const id of [team1, team2]) {
		assert.equal(waitJob(p, id), "done");
	}
	await groupWakeDelivered(p, group, t.signal);
	const final = groupMembers(p, group)[2]?.id ?? "";
	assert.equal(waitJob(p, final), "done");
	// The draft's team-1 result, which the final round's team-1 read, and the final result, the fake's reply to that
	// round, which holds no divergence line, so the wake names it no synthesis (A-113).
	assert.equal(readFileSync(join(groupFolder, "rounds/1-draft/team-1.md"), "utf8"), `${FINAL.text}\n`);
	assert.deepEqual(
		[
			JSON.parse(readFileSync(join(groupFolder, "run.json"), "utf8")).rounds,
			rolesOf(p, group),
			groupWakes(coordinator.dir, group).map((entry) => entry.text),
			deliveries(coordinator.dir),
		],
		[
			["draft", "final"],
			["team-1 team", "team-2 team", "team-1 team"],
			[
				[
					`Group ${group} finished: its final result ${finalResult(p, group, 2)} is no synthesis, since it holds no divergence line.`,
					`Run limen group land ${group} to make a job at its final result's tip, which review and limen land take as any job.`,
				].join("\n"),
			],
			[],
		],
	);
	await coordinator.end(t.signal);
});

/**
 * A PATH whose `git` moves the folder `from` to `to` at the first check that a commit holds the ticket of `FEATURE`,
 * then passes every call to the project's git. A group start makes that check after its first list of the runs and
 * before its second, so the run in `from` appears between the two, by no clock and with nothing that waits.
 */
async function pathWithRunBetweenLists(p: TestProject, from: string, to: string): Promise<string> {
	const folder = join(p.parent, "git-between-lists");
	await mkdir(folder);
	const script = [
		"#!/bin/sh",
		`case "$1 $3" in "cat-file "*":${FEATURE}/ticket.md") [ ! -d '${from}' ] || mv '${from}' '${to}' || exit 1 ;; esac`,
		`PATH='${p.env.PATH}' exec git "$@"`,
	];
	await writeFile(join(folder, "git"), `${script.join("\n")}\n`, { mode: 0o755 });
	return `${folder}:${p.env.PATH}`;
}

// A-127, T-38 (2): a run another start wrote after this one found none is open, not a prior run whose members must be
// over, so the re-check under the lock ends this start, and the same command goes on with that run.
test("STATE_CHANGED: group start that another start's open run with a live member overtakes between its two lists of the runs exits 3, names the same start in next, and leaves the snapshot identical to one with that run alone", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "running", transitions: RAN.slice(0, 2) });
	const written = groupFolderOf(p, id);
	const before = snapshot(p.root);
	const aside = join(p.parent, "other-start");
	await rename(written, aside);
	const env = { ...COORDINATOR, PATH: await pathWithRunBetweenLists(p, aside, written) };
	const run = limen(p, ["group", "start", FEATURE], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), readdirSync(join(p.root, ".limen/groups")), snapshot(p.root)],
		[3, { class: "transient", code: "STATE_CHANGED", next: `limen group start ${FEATURE}` }, [id], before],
		run.stderr,
	);
});

// A stopped or closed run makes room for a new one only once its members are over: a live one still writes its worktree.
test("GROUP_RUN_LIVE: group start after a stopped or a closed run whose member still runs exits 1, names that run's status in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "running", transitions: RAN.slice(0, 2) });
	for (const ended of [{ stopped: true }, { closed: true }]) {
		const { id } = await partialRun(p, ended);
		const before = snapshot(p.root);
		const run = limen(p, ["group", "start", FEATURE], { env: COORDINATOR });
		assert.deepEqual(
			[run.status, readOutcome(run), outputText(run).includes("is not over (its state is running)"), snapshot(p.root)],
			[1, { class: "refused", code: "GROUP_RUN_LIVE", next: `limen group status ${id}` }, true, before],
			`${JSON.stringify(ended)}: ${run.stderr}`,
		);
	}
});

test("a member's finish completes while another process holds the group lock; its lifecycle event follows once it frees", async (t) => {
	const p = await groupProject(t);
	const { id: group, team1 } = await ranGroup(p);
	// A group's member gives its worker task words (R-181 Decision (4)).
	const spawned = limen(p, ["spawn", "worker", "--detached", "block"], { env: memberEnv(p, group, team1, "team-1") });
	const worker = startedJob(spawned);
	const groupFolder = groupFolderOf(p, group);
	// A live owner (this test process) holds the group lock; a live owner is never evicted.
	const lock = join(groupFolder, ".lock");
	await until(
		groupFolder,
		() => {
			try {
				mkdirSync(lock);
			} catch {
				return false;
			}
			writeFileSync(join(lock, "owner"), `${process.pid}\n`);
			return true;
		},
		t.signal,
	);
	await release(jobDir(p, worker), t.signal);
	// `waitJob` returns once the wrapper the record names has exited, after its lifecycle step: the step skipped the held
	// group lock.
	assert.equal(waitJob(p, worker), "done");
	await rm(lock, { recursive: true });
	// `group status` shares lifecycle events only when it gets the group lock, and live member hooks take it for a
	// moment, so it reads again at each change in the group's folder until the event is there; one more read must still
	// show exactly one. Each event is one JSON file in the group's folder.
	const doneEvents = () => {
		const status = limen(p, ["group", "status", group], { env: COORDINATOR });
		assert.equal(status.status, 0, status.stderr);
		const dir = join(groupFolder, "events");
		const names = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".json")) : [];
		const events: Array<{ author: string; text: string }> = names.map((name) =>
			JSON.parse(readFileSync(join(dir, name), "utf8")),
		);
		return events.filter((event) => event.author === worker && event.text.endsWith(": state done")).length;
	};
	let seen = 0;
	await until(
		groupFolder,
		() => {
			seen = doneEvents();
			return seen > 0;
		},
		t.signal,
	);
	assert.deepEqual([seen, doneEvents()], [1, 1]);
});

/**
 * The texts of every batch of the events of the group `group` of `p` that its member `id` has now, each marked
 * processed as its next answer marks it (hook/group-peer.ts), in order: what its session reads, in its tool results or
 * at the end of its run.
 */
async function batchesOf(p: TestProject, group: string, id: string): Promise<string> {
	const run = await readRun(p.root, group);
	const member = run.members.find((entry) => entry.id === id);
	assert.ok(member, `${id} is a member of group ${group}`);
	const identity = { run, member, recipient: id };
	let read = "";
	for (let batch = await acceptBatch(identity); batch; batch = await acceptBatch(identity)) {
		await observeBatch(identity, batch.token, true);
		read += batch.text;
	}
	return read;
}

// A-080, R-206 Change 4: the coordinator gets no turn per finding: a share queues no receipt for the coordinator, whose
// session loads no group hook, and the group's result lists the findings instead (src/job/group-rounds.ts).
test("each recipient reads a finding once, and a share queues no receipt for the coordinator", async (t) => {
	const p = await groupProject(t);
	const { id: group, team1, team2 } = await ranGroup(p);
	const author = memberEnv(p, group, team2, "team-2");
	assert.equal(limen(p, ["group", "share", "first finding"], { env: author }).status, 0);
	assert.match(await batchesOf(p, group, team1), /first finding/);
	// A later finding orders the counts: a repeat of the first would have arrived before it.
	assert.equal(limen(p, ["group", "share", "later finding"], { env: author }).status, 0);
	const later = await batchesOf(p, group, team1);
	assert.match(later, /later finding/);
	assert.doesNotMatch(later, /first finding/);
	assert.deepEqual(
		readdirSync(join(groupFolderOf(p, group), "receipts")).filter((recipient) => recipient.startsWith("coordinator")),
		[],
	);
});

// D-076: group share's success test. The coordinator's finding is one event of its group, the coordinator's, and a
// queued receipt for each member it reaches; the share prints the event's id, which names its file (R-231).
test("limen group share: the coordinator's finding is one event of its group with a queued receipt for its member, and the share prints its id", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	const text = "Finding: the stale revisions conflict. Check: npm test";
	const before = Date.now();
	const run = limen(p, ["group", "share", id, text], { env: COORDINATOR });
	const [shared = ""] = run.stdout.split("\n");
	const file = `${shared}.json`;
	const events = join(groupFolderOf(p, id), "events");
	const event = JSON.parse(readFileSync(join(events, file), "utf8"));
	const receipt = join(groupFolderOf(p, id), "receipts", MEMBER, file);
	assert.deepEqual(
		{
			status: run.status,
			stdout: run.stdout.split("\n"),
			events: readdirSync(events),
			event,
			sharedAt: before <= event.at && event.at <= Date.now(),
			receipts: readdirSync(join(groupFolderOf(p, id), "receipts")),
			receipt: JSON.parse(readFileSync(receipt, "utf8")),
		},
		{
			status: 0,
			stdout: [shared, '{"class":"ok","code":null,"next":null}', ""],
			events: [file],
			event: { id: shared, at: event.at, author: "coordinator", team: "coordinator", kind: "finding", text },
			sharedAt: true,
			receipts: [MEMBER],
			receipt: { event: shared, recipient: MEMBER, attempts: 0, state: "queued" },
		},
		run.stderr,
	);
});

// T-10: the share's bound of the registry; a longer finding is linked as an artifact instead. A finding is an argument,
// so one out of bounds is a usage error (T-02), checked before anything is written (T-38 (1)).
test("SHARE_LENGTH: group share refuses a finding of more than 4000 characters, exits 2, names the bound, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "share", id, "x".repeat(4001)], { env });
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).startsWith("group share requires 1–4000 characters"),
			snapshot(p.root),
		],
		[2, { class: "usage", code: "SHARE_LENGTH", next: null }, true, before],
		run.stderr,
	);
});

// A closed group's members are over and its worktrees are released for pruning, so no finding reaches anyone.
test("GROUP_CLOSED: group share of a closed group exits 1 and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p, { stopped: true, closed: true });
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "share", id, "a finding"], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run), snapshot(p.root)],
		[
			1,
			{ class: "refused", code: "GROUP_CLOSED", next: null },
			`group ${dirname(TICKET)} (${id}) is closed, so it takes no finding\n`,
			before,
		],
		run.stderr,
	);
});

// The roster is the run's team list, which group status prints, so the refusal names it for the coordinator's group.
test("GROUP_TEAM_UNKNOWN: group share with --team of a team outside the roster exits 1, names group status in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "share", id, "--team", "team-9", "a finding"], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(p.root)],
		[1, { class: "refused", code: "GROUP_TEAM_UNKNOWN", next: `limen group status ${id}` }, before],
		run.stderr,
	);
});

// R-231 → Risk: a member that is not over may still write its worktree, so a close waits for it; the group's stop ends
// it, and its command is the refusal's next.
test("GROUP_RUN_LIVE: group close of a run whose member runs exits 1, names the group's stop in next, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "running", transitions: RAN.slice(0, 2) });
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "close", id], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes("is not over (its state is running)"), snapshot(p.root)],
		[1, { class: "refused", code: "GROUP_RUN_LIVE", next: `limen group stop ${id}` }, true, before],
		run.stderr,
	);
});

// A close releases the members' worktrees for pruning, so uncommitted work in one would be lost; git's status shows it.
test("GROUP_MEMBER_UNCOMMITTED: group close of a run whose member worktree holds uncommitted work exits 1, names the worktree, and leaves the snapshot identical", async (t) => {
	const p = await groupProject(t);
	const { id } = await partialRun(p);
	const tree = join(p.parent, "member-tree");
	await repository(tree);
	await writeFile(join(tree, "recovery.txt"), "keep me\n");
	await writeRecord(join(p.root, ".limen/jobs", MEMBER), { state: "done", transitions: RAN, worktree: tree });
	const env = await asCoordinator(p);
	const before = snapshot(p.root);
	const run = limen(p, ["group", "close", id], { env });
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).includes(`has uncommitted work in ${tree}`), snapshot(p.root)],
		[1, { class: "refused", code: "GROUP_MEMBER_UNCOMMITTED", next: null }, true, before],
		run.stderr,
	);
});

// D-076: group advance's success test, at the end of a group's last round, the advance that finishes it: an advance that
// starts a next round needs a whole run of the group, which the test of three rounds below makes. The finish writes the
// round's result, the group's result, the run's finish and the coordinator's wake, in that order (R-206).
test("limen group advance: a run whose final round's job ended done gets its round result and its result, is marked finished, and leaves its wake", async (t) => {
	const p = await groupProject(t);
	const { run } = await finishedRun(p, { finishedAt: undefined });
	await writeFile(join(jobDir(p, FINAL_JOB), "result"), "the group's one result\n");
	const before = Date.now();
	const advanced = limen(p, ["group", "advance", run.id], { env: COORDINATOR });
	const groupFolder = groupFolderOf(p, run.id);
	const round = join(groupFolder, "rounds", "1-final", "team-1.md");
	const finishedAt = (await readRun(p.root, run.id)).finishedAt ?? 0;
	const route = "pi p/m high";
	assert.deepEqual(
		{
			status: advanced.status,
			stdout: advanced.stdout,
			round: readFileSync(round, "utf8"),
			result: readFileSync(join(groupFolder, "result.md"), "utf8").split("\n"),
			finished: before <= finishedAt && finishedAt <= Date.now(),
			wake: readFileSync(join(p.root, ".limen", "project-wakes", `group-${run.id}`, "wake"), "utf8"),
		},
		{
			status: 0,
			stdout: '{"class":"ok","code":null,"next":null}\n',
			round: "the group's one result\n",
			result: [
				`Group ${FEATURE} (${run.id}) finished round 1 of 1 (final).`,
				`Final result (team-1, ${route}): ${round}`,
				"the group's one result",
				"Teams:",
				`- team-1 · ${route} · done after round 1 · ${FINAL_BRANCH}`,
				"Findings the teams shared: none",
				`All round results: ${groupFolder}/rounds/`,
				`Next: settle the final result's open divergences, run limen group land ${run.id} to make a job at its tip, which review and limen land take as any job, then run limen group close ${run.id}.`,
				"",
			],
			finished: true,
			wake: `group ${run.id}\n`,
		},
		advanced.stderr,
	);
});

/**
 * Commits the feature `ROUNDS` in `p`, publishes two teams on two routes, and starts a group of three rounds on it by
 * the registered coordinator: the group's id.
 */
async function threeRoundGroup(p: TestProject): Promise<string> {
	await commitFeature(p, ROUNDS);
	await publishTeams(p, [TEAM_ROUTE, { provider: "fake", model: "fake-2", thinking: "low" }]);
	const started = limen(p, ["group", "start", ROUNDS, "--rounds", "draft,critique,final"], { env: COORDINATOR });
	assert.equal(started.status, 0, started.stderr);
	const [id = ""] = groupsOn(p, ROUNDS);
	return id;
}

// A-080, T-35 (1), R-206: over a whole run of three rounds the coordinator gets no message but the group's one wake.
test("a second group runs two routes through draft, critique and final, and the coordinator hears it once, by its wake, and no other message of it", async (t) => {
	const p = await groupProject(t);
	const coordinator = await heldCoordinator(p, t.signal);
	const second = await threeRoundGroup(p);
	await groupWakeDelivered(p, second, t.signal);
	const result = readFileSync(join(p.root, ".limen/groups", second, "result.md"), "utf8");
	assert.deepEqual(
		[
			groupWakes(coordinator.dir, second).length,
			deliveries(coordinator.dir),
			result.includes(finalResult(p, second, 3)),
		],
		[1, [], true],
		result,
	);
	const jobs = groupMembers(p, second);
	// Every team continues in its own session into the critique; the final round is the first team's alone.
	const chain = jobs.map((job) => `${job.team} ${job.round} ${jobs.findIndex((other) => other.id === job.parent)}`);
	assert.deepEqual(chain, ["team-1 0 -1", "team-2 0 -1", "team-1 1 0", "team-2 1 1", "team-1 2 2"]);
	const argv = engineArgs(p, jobs[3]?.id ?? "");
	assert.deepEqual([argv[argv.indexOf("--model") + 1], argv[argv.indexOf("--thinking") + 1]], ["fake-2", "low"]);
	const finalTask = readFileSync(join(jobDir(p, jobs[4]?.id ?? ""), "task.md"), "utf8");
	assert.match(finalTask, /rounds\/1-draft\/team-2\.md[\s\S]*rounds\/2-critique\/team-2\.md/);
	// A-029: a team's job's end starts the next round in a systemd user scope of its own, so the end of the
	// member's scope, which follows, does not end it, and the rounds above ran.
	const advances = scopeCalls(p, "systemd-run").filter((words) => words.endsWith(` group advance ${second}`));
	const ownScope = /^--user --scope --quiet --collect --unit=limen-run-[0-9a-f]{8}\.scope --property=CPUWeight=20 -- /;
	assert.ok(advances.length > 0 && advances.every((words) => ownScope.test(words)), advances.join("\n"));
	await coordinator.end(t.signal);
});

// D-270 (3), §4 item 7: the two tests below only read one run of a group of three rounds, which their `before` makes.
describe("the continuation tasks of a group of three rounds", () => {
	let p: TestProject;
	let second = "";
	before(async () => {
		p = await testProject({ modules: ["group"] });
		await asCoordinator(p);
		second = await threeRoundGroup(p);
		await groupFinished(p, second);
	});
	after(() => p.cleanup());

	/** The task of the team job of the group's round `round`, counted from 0, which team-1 works in every round. */
	function secondGroupTask(round: number): string {
		const job = groupMembers(p, second).find((member) => member.team === "team-1" && member.round === round);
		return readFileSync(join(jobDir(p, job?.id ?? ""), "task.md"), "utf8").trimEnd();
	}

	// D-262 (7), Q-173 settlement 6: a round that is not the final one ends with the line that says what Limen does with
	// the team's final message.
	test("a team's continuation into the critique round ends with the line of its round 2 result", () => {
		assert.equal(
			secondGroupTask(1).split("\n").at(-1),
			"Your final message is your round 2 result; Limen saves it for the next round.",
		);
	});

	// D-262 (3) and (7), T-35: the synthesis rule follows the final round's instruction in its continuation and only
	// there, and says what the final message is, so the final round has no round line.
	test("the final round's continuation holds its instruction, the synthesis rule, then the team results, and no round line", () => {
		const task = secondGroupTask(2);
		const [instruction = "", rule, results = ""] = task.split("\n\n");
		assert.deepEqual(
			[
				instruction.startsWith("Round 3 of 3: final. "),
				rule,
				results.split("\n")[0],
				task.includes("Your final message is your round"),
			],
			[true, synthesisRule(), "Team results (read them; check claims against the code):", false],
			task,
		);
	});
});

test("close refuses a member with uncommitted work until it is clean", async (t) => {
	const p = await groupProject(t);
	const { id: group, team2 } = await ranGroup(p);
	assert.equal(limen(p, ["group", "stop", group], { env: COORDINATOR }).status, 0);
	const dirty = join(jobRecord(p, team2)?.worktree ?? "", "recovery.txt");
	await writeFile(dirty, "keep me\n");
	assert.equal(limen(p, ["group", "close", group], { env: COORDINATOR }).status, 1);
	assert.equal((await runOf(p, group)).closed, false);
	await rm(dirty);
	limen(p, ["group", "close", group], { env: COORDINATOR });
	assert.equal((await runOf(p, group)).closed, true);
});

// T-35 (4), R-206 (4(b)12): open divergences reach the owner only through limen ask, so the start, rounds, shares,
// wakes, stop and close of two whole groups write no question of the owner's.
test("no step of the two groups wrote the owner's questions", async (t) => {
	const p = await groupProject(t);
	const coordinator = await heldCoordinator(p, t.signal);
	const { id: group, team2 } = await ranGroup(p);
	const share = limen(p, ["group", "share", "a finding"], { env: memberEnv(p, group, team2, "team-2") });
	assert.equal(share.status, 0, share.stderr);
	await groupWakeDelivered(p, group, t.signal);
	await groupWakeDelivered(p, await threeRoundGroup(p), t.signal);
	for (const step of ["stop", "close"]) {
		const run = limen(p, ["group", step, group], { env: COORDINATOR });
		assert.equal(run.status, 0, `${step}: ${run.stdout}${run.stderr}`);
	}
	await coordinator.end(t.signal);
	assert.equal(existsSync(join(p.root, ".limen", "questions")), false);
});

// R-005 cut hosted groups; a run that a start with --tab wrote still reads.
test("limen group status reads a run.json that a group start with --tab wrote", async (t) => {
	const p = await testProject({ modules: ["group"] });
	t.after(() => p.cleanup());
	// The group's coordinator is the project's registered coordinator, this process, from which the test's limen descends
	// (R-206 Change 3); the run's older field of the coordinator's session names one that nothing reads now (R-206
	// Decision 1).
	await registerThisProcess(p.root);
	const now = Date.now();
	const run = {
		id: "old-tab-group",
		root: p.root,
		feature: dirname(TICKET),
		planningSource: "committed",
		lead: "old-session",
		startedAt: now - 60_000,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 0,
		rounds: ["draft"],
		round: 0,
		finishedAt: now,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		mode: "tab",
		members: [],
	};
	await writeFiles(join(p.root, ".limen/groups", run.id), { "run.json": `${JSON.stringify(run)}\n` });
	const shown = limen(p, ["group", "status", run.id]);
	assert.equal(shown.status, 0, shown.stderr);
	assert.match(
		shown.stdout,
		/^Group spec\/features\/active\/F001-demo \(old-tab-group\)\nFinished after round 1 of 1 /,
	);
});

// Group extension selections: one test project per test, the fake engine as `pi` (it records the argv it got), real
// bin/limen; each team's route is TEAM_ROUTE, the team list of the published routes file (R-208), which a team's
// workers and continuations take from the group's run, never from a flag (R-152).

const settings = ["--workers", "3", "--timeout", "30m"];
// A Herdr that opens log tabs: role spaces and tabs get IDs; every other verb, such as the tail command, answers empty.
const herdr = `#!/usr/bin/env node
const { randomUUID } = require('node:crypto');
const args = process.argv.slice(2);
const ok = (result) => console.log(JSON.stringify({ result }));
if (args[0] === 'workspace' && args[1] === 'list') ok({ workspaces: [] });
else if (args[0] === 'workspace' && args[1] === 'create') ok({ workspace: { workspace_id: 'w1' } });
else if (args[0] === 'tab' && args[1] === 'create') { const id = randomUUID(); ok({ tab: { tab_id: 'w1:t' + id }, root_pane: { pane_id: 'w1:p' + id } }); }
else ok({});
`;
async function fixture() {
	const p = await testProject({ modules: ["group"] });
	const feature = dirname(TICKET);
	await mkdir(join(p.root, feature, "group/teams"), { recursive: true });
	for (const path of ["group/brief.md", "group/teams/team-1.md", "group/teams/team-2.md"]) {
		await writeFile(join(p.root, feature, path), `# ${path}\n`);
	}
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "group packet");
	// The packet is in the ticket's folder, and a team's job needs the folder's last commit on main published (R-065);
	// the published routes file gives the group its two teams.
	await publishTeams(p, [TEAM_ROUTE, TEAM_ROUTE]);
	// The group's coordinator is the project's registered one, this process, from which every limen of the test descends
	// (R-206).
	await registerThisProcess(p.root);
	// A job loads only extensions that root alone can change, which the project's own account stands in for up to the
	// project's folder (LIMEN_ROOT_UID, LIMEN_ROOT_TOP); each mode is given, so no umask makes a fixture group-writable.
	const extensions = join(p.parent, "extensions");
	await mkdir(extensions, { mode: 0o755 });
	const common = join(extensions, "common.ts"),
		privatePath = join(extensions, "private = entry.ts");
	for (const path of [common, privatePath]) {
		await writeFile(path, "export default () => {};\n", { mode: 0o644 });
	}
	await symlink(common, join(extensions, "alias.ts"));
	await writeFile(join(p.parent, "herdr"), herdr, { mode: 0o755 });
	const mode = "--detached";
	const run = (args: readonly string[], options: RunOptions = {}) =>
		limen(p, args, { ...options, env: { ...COORDINATOR, ...options.env } });
	const start = (...extra: string[]) => run(["group", "start", feature, ...settings, mode, ...extra]);
	const member = (run: GroupRun, team: string) => ({
		LIMEN_JOB: "1",
		LIMEN_JOB_ID: run.members.find((entry) => entry.team === team && entry.role === "team")?.id ?? "",
		LIMEN_CONTEXT_ROOT: p.root,
		LIMEN_GROUP_ID: run.id,
		LIMEN_TEAM_ID: team,
	});
	// A group's member gives its worker or its reviewer task words, a reviewer's with --review before R-181 (Decision (4)).
	const launch = (group: GroupRun, team: string, ...extra: string[]) => {
		const role = extra.includes("--review") ? "reviewer" : "worker";
		const flags = extra.filter((word) => word !== "--review");
		return run(["spawn", role, "candidate", mode, ...flags], { env: member(group, team) });
	};
	const resume = (id: string, ...extra: string[]) => run(["continue", id, "follow-up", mode, ...extra]);
	const checkJob = async (id: string, selected: string[]) => {
		assert.equal(waitJob(p, id), "done");
		assert.deepEqual(jobRecord(p, id)?.extensions, selected);
		const recorded = join(jobDir(p, id), "fake-argv.json");
		const argv = checkedJson(recorded, await readFile(recorded, "utf8"), arrayOf(string));
		assert.ok(argv.includes("--no-extensions"));
		const loaded = argv.flatMap((arg, index) => (arg === "--extension" ? [argv[index + 1]] : []));
		for (const hook of ["finish", "steering", "communication", "group-peer"]) {
			assert.equal(loaded.filter((path) => path?.endsWith(`/hook/entry/${hook}-entry.ts`)).length, 1);
		}
		const chosen = loaded.filter((path) => path?.startsWith(extensions));
		assert.deepEqual(chosen, selected);
	};
	return { ...p, feature, extensions, common, privatePath, mode, run, start, launch, resume, checkJob };
}
/** The one group of a test project, read from its record: the final line carries no group id (D-022). */
async function onlyGroup(root: string): Promise<GroupRun> {
	const ids = (await readdir(join(root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	assert.equal(ids.length, 1, ids.join(", "));
	return readRun(root, ids[0] ?? "");
}

// The refusals of a team's spawns and continuations have tests of their own that compare the snapshot:
// GROUP_EXTENSIONS in test/cli/spawn.test.ts and test/cli/continue.test.ts, GROUP_REVIEW_BRANCH in
// test/cli/spawn.test.ts, and GROUP_EXTENSIONS_PARENT, GROUP_ALLOWANCE and GROUP_TEAM_JOB in
// test/cli/continue.test.ts. The run keeps two checks that those tests do not make, each with its reason above it.
test("Pi teams keep common and private selections through workers, reviews and continuation", async (context) => {
	const f = await fixture();
	context.after(f.cleanup);
	const started = f.start(
		"--extension",
		f.common,
		"--extension",
		join(f.extensions, "alias.ts"),
		"--team-extension",
		`team-2=${f.privatePath}`,
		"--team-extension",
		`team-2=${f.common}`,
	);
	assert.equal(started.status, 0, started.stderr);
	const run = await onlyGroup(f.root);
	assert.deepEqual({ ...run.teamExtensions }, { "team-1": [f.common], "team-2": [f.common, f.privatePath] });
	for (const coordinator of run.members) {
		const expected = run.teamExtensions?.[coordinator.team] ?? [];
		await f.checkJob(coordinator.id, expected);
		const child = f.launch(
			run,
			coordinator.team,
			...(coordinator.team === "team-1" ? expected.flatMap((path) => ["--extension", path]) : []),
		);
		assert.equal(child.status, 0, child.stderr);
		const id = startedJob(child);
		await f.checkJob(id, expected);
		// GROUP_EXTENSIONS_PARENT's test in test/cli/continue.test.ts checks the refusal's exit code, code and snapshot,
		// not these words, so the run keeps them.
		await editRecord(jobDir(f, id), () => ({ extensions: [] }));
		assert.match(f.resume(id).stderr, /parent does not match/);
		await editRecord(jobDir(f, id), () => ({ extensions: expected }));
		const continued = f.resume(id);
		assert.equal(continued.status, 0, continued.stderr);
		const continuedId = startedJob(continued);
		await f.checkJob(continuedId, expected);
		const entry = (await readRun(f.root, run.id)).members.find((entry) => entry.id === continuedId);
		assert.deepEqual([entry?.parent, entry?.team], [id, coordinator.team]);
		assert.ok(entry && entry.deadline <= run.deadline - run.reserveMs);
		const branch = jobRecord(f, id)?.branch ?? "";
		const review = f.launch(run, coordinator.team, "--review", "--branch", branch);
		assert.equal(review.status, 0, review.stderr);
		await f.checkJob(startedJob(review), expected);
		// GROUP_ALLOWANCE's test in test/cli/continue.test.ts fills the one slot with the worker alone, so only this run
		// shows that a team job's review and a worker's continuation each take a slot of the team's allowance.
		assert.equal(f.resume(continuedId).status, 1, "continuation uses the total launch allowance");
	}
});

test("a group started inside Herdr with no mode flag runs each team job detached, with a log tab", async (context) => {
	const f = await fixture();
	context.after(f.cleanup);
	const inside = { HERDR_ENV: "1", LIMEN_HERDR: join(f.parent, "herdr") };
	const started = f.run(["group", "start", f.feature, ...settings], { env: inside });
	assert.equal(started.status, 0, started.stderr);
	const run = await onlyGroup(f.root);
	assert.equal(run.members.length, 2);
	for (const member of run.members) {
		// `watch` is the mode of the log tab that follows a detached job's log.
		assert.equal(jobFile(f, member.id, "herdr/mode"), "watch", member.id);
		await f.checkJob(member.id, []);
	}
});

test("invalid group selections never activate or consume jobs, including later teams", async (context) => {
	const f = await fixture();
	context.after(f.cleanup);
	// No job runs in the project, and its registered coordinator, this process, writes nothing in it.
	const before = snapshot(f.root);
	// Each is an argument the command cannot take, a usage error (exit 2, T-02): a flag without its value, which the
	// parser refuses, and every selection the start checks before it writes (T-38 (1)).
	for (const [status, extra] of [
		[2, ["--team-extension", "team-2=missing.ts"]],
		[2, ["--team-extension", `team-9=${f.common}`]],
		[2, ["--team-extension", "team-2="]],
		[2, ["--team-extension", "wrong"]],
		[2, ["--extension"]],
		[2, ["--extension", "npm:package"]],
	] as const) {
		const result = f.start("--extension", f.common, ...extra);
		assert.deepEqual([result.status, snapshot(f.root)], [status, before], `${extra.join(" ")}: ${result.stderr}`);
	}
});

// Two concurrent starts ending in one run is the test of two concurrent activations above; here a repeated start must
// keep the first selections. A team's launch whose recorded extension is gone then refuses EXTENSION_GONE, which
// test/cli/spawn.test.ts proves on a written run.
test("a repeated start keeps the original selections, even after a path disappears", async (context) => {
	const f = await fixture();
	context.after(f.cleanup);
	// Two rounds, each team's draft and one team's final round, the fewest a start gives a group (D-262 (7)): the test
	// counts the three jobs once the final one ended, so no later round adds one while it counts them.
	const started = f.start("--team-extension", `team-2=${f.privatePath}`, "--rounds", "draft,final");
	assert.equal(started.status, 0, started.stderr);
	const run = await onlyGroup(f.root);
	assert.deepEqual(run.teamExtensions?.["team-1"], []);
	for (const member of run.members) {
		await f.checkJob(member.id, run.teamExtensions?.[member.team] ?? []);
	}
	const runFile = join(f.root, ".limen/groups", run.id, "run.json");
	const members = (): GroupRun["members"] => JSON.parse(readFileSync(runFile, "utf8")).members;
	// The final round's member is claimed in the run before its job's folder is made, which the wait for its end watches.
	const third = () => members()[2]?.id ?? "";
	await until(join(f.root, ".limen"), () => third() !== "" && existsSync(jobDir(f, third())), context.signal);
	const [, , final] = members();
	await f.checkJob(final?.id ?? "", run.teamExtensions?.[final?.team ?? ""] ?? []);
	await rm(f.common);
	await rm(f.privatePath);
	const repeated = f.start("--extension", "missing-again.ts");
	assert.equal(repeated.status, 0, repeated.stderr);
	assert.equal((await onlyGroup(f.root)).id, run.id);
	assert.deepEqual((await readRun(f.root, run.id)).teamExtensions, run.teamExtensions);
	assert.equal((await readdir(join(f.root, ".limen/jobs"))).length, 3);
});

// A-025 (R-128): a selection in a folder that others can write is code the agents' account could swap, so the start
// refuses it as an argument it cannot take, before it writes (T-38 (1)), and names that folder.
test("BAD_EXTENSION: a group start that selects an extension in a folder others can write, for every team or one, exits 2 naming the folder and leaves the snapshot identical", async (context) => {
	const f = await fixture();
	context.after(f.cleanup);
	const shared = join(f.parent, "shared");
	await mkdir(shared);
	await chmod(shared, 0o777);
	const unsafe = join(shared, "entry.ts");
	await writeFile(unsafe, "export default () => {};\n", { mode: 0o644 });
	const before = snapshot(f.root);
	for (const extra of [
		["--extension", unsafe],
		["--team-extension", `team-2=${unsafe}`],
	]) {
		const result = f.start(...extra);
		assert.deepEqual(
			[result.status, readOutcome(result).code, snapshot(f.root)],
			[2, "BAD_EXTENSION", before],
			`${extra.join(" ")}: ${result.stderr}`,
		);
		assert.ok(result.stderr.includes(`${shared} is writable by its group or by others (mode 777)`), result.stderr);
	}
});
