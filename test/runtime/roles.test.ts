// src/runtime/roles.ts: the role table's tools, skills and read-only flag of each job role, the coordinator session's
// entry beside the table, a role's preamble from the package alone, and the one role no engine runs (A-081, E-5, D-123,
// A-042, R-205).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { LimenError } from "../../src/outcome.ts";
import { coordinatorArgv } from "../../src/runtime/coordinator-session.ts";
import {
	COORDINATOR_SESSION,
	ENGINE_ROLES,
	JOB_ROLES,
	type JobRole,
	resolvePreamble,
} from "../../src/runtime/roles.ts";
import { snapshot } from "../snapshot.ts";
import { repository } from "../test-project.ts";

const TEMPLATES = fileURLToPath(new URL("../../templates", import.meta.url));

// R-040, T-25 (1): the table is the one list of job roles, and the preamble of each role an engine runs is its package
// template.
test("every role of the table that an engine runs has its template templates/<role>.md in the package", () => {
	assert.deepEqual(
		ENGINE_ROLES.filter((role) => !existsSync(join(TEMPLATES, `${role.name}.md`))).map((role) => role.name),
		[],
	);
});

// E-5: a session with no Pi tool gets Claude Code's own tools back, and Pi filters a registered tool the list does not
// name, so the list of every role a job's engine runs holds Limen's `finish`. A-114, D-262 (2): the research runner
// never reads `finish`'s handoff, so the roles it starts lack the tool and their final message is their report.
test("E-5: no tool list of a role an engine runs is empty, every role a job's engine runs holds finish, and no role the research runner starts holds it", () => {
	const names = (roles: readonly JobRole[]) => roles.map((role) => role.name);
	const runner = ENGINE_ROLES.filter((role) => role.startedBy === "runner");
	const job = ENGINE_ROLES.filter((role) => role.startedBy !== "runner");
	assert.deepEqual(
		{
			empty: names(ENGINE_ROLES.filter((role) => role.tools.length === 0)),
			jobWithoutFinish: names(job.filter((role) => !role.tools.includes("finish"))),
			runnerWithFinish: names(runner.filter((role) => role.tools.includes("finish"))),
		},
		{ empty: [], jobWithoutFinish: [], runnerWithFinish: [] },
	);
});

// R-205 Change 1: a group's land job is done at its creation, so its role has no engine, no tool and no template, and it
// writes, since its job holds a tip whose criteria Limen runs.
test("group-land is the one role of the table no engine runs: the group module's, with no tool, no skill and no template, and not read-only", () => {
	const engineless = JOB_ROLES.filter((role) => !ENGINE_ROLES.includes(role));
	assert.deepEqual(
		engineless.map((role) => [role.name, role.module, role.tools, role.skills, role.readOnly]),
		[["group-land", "group", [], [], false]],
	);
	assert.equal(existsSync(join(TEMPLATES, "group-land.md")), false);
});

// A-081 (T-33 drops the scout): the read-only roles get no write or edit tool, and the quality role writes its
// findings file, so it is a writer (R-045 Decision 1).
test("A-081: exactly the reviewer, the judge and the researcher are read-only, and none of them holds edit or write", () => {
	const readOnly = JOB_ROLES.filter((role) => role.readOnly);
	assert.deepEqual(
		{
			readOnly: readOnly.map((role) => role.name),
			writing: readOnly.filter((role) => role.tools.some((tool) => tool === "edit" || tool === "write")),
		},
		{ readOnly: ["reviewer", "judge", "researcher"], writing: [] },
	);
});

// R-208 Change 4, T-18: `coordinator` names only the owner-facing coordinator, which is no job, so a group's team is
// the role `team`, the word of its key in the routes file, whose preamble is the package's templates/team.md.
test("T-18: a group's team is the job role team of the group module, which writes, with its preamble templates/team.md, and no job role is named coordinator", async (t) => {
	const root = await project(t);
	const team = JOB_ROLES.find((role) => role.name === "team");
	assert.deepEqual(
		{
			team: [team?.module, team?.readOnly, resolvePreamble(root, "team")],
			coordinator: JOB_ROLES.filter((role) => role.name === "coordinator"),
		},
		{ team: ["group", false, join(TEMPLATES, "team.md")], coordinator: [] },
	);
});

// D-123: the coordinator's start tool applies the coordinator's entry; it is no table key, since the owner-facing
// coordinator is no job. R-052: Pi's allowlist also filters a hook's tools, so the entry names `handoff`.
test("D-123: the coordinator session's entry holds Pi's four default tools and handoff, no skill, and is not read-only", () => {
	assert.deepEqual(
		{ ...COORDINATOR_SESSION, keyed: JOB_ROLES.some((role) => role === COORDINATOR_SESSION) },
		{ tools: ["read", "bash", "edit", "write", "handoff"], skills: [], readOnly: false, keyed: false },
	);
});

/** The value of each `flag` in `argv`, in order. */
function values(argv: readonly string[], flag: string): string[] {
	return argv.flatMap((arg, index) => (arg === flag ? [argv[index + 1] ?? ""] : []));
}

// D-123, A-081, E-6: Pi's `--tools` replaces its defaults, and `--no-skills` loads only the `--skill` paths.
test("D-123: the coordinator's argv names the session entry's tools once in --tools, holds --no-skills and names no skill", () => {
	const argv = coordinatorArgv("0123456789ab", { provider: "pi-claude", model: "claude-opus-5-5", thinking: "high" });
	assert.deepEqual(
		[values(argv, "--tools"), argv.includes("--no-skills"), values(argv, "--skill")],
		[[COORDINATOR_SESSION.tools.join(",")], true, COORDINATOR_SESSION.skills],
	);
});

/** A project folder with no file of its own, removed after `t`. */
async function project(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "limen-roles-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	return root;
}

// A-042: role prompts always come from the package, so a project file of the role's name replaces nothing.
test("resolvePreamble returns the package's templates/worker.md although the project holds .agents/limen/worker.md", async (t) => {
	const root = await project(t);
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	await writeFile(join(root, ".agents/limen/worker.md"), "# The project's own worker role\n");
	assert.equal(resolvePreamble(root, "worker"), join(TEMPLATES, "worker.md"));
});

/** The refusal of a role outside the role table (src/runtime/roles.ts), as resolvePreamble words it. */
const notJobRole = (role: string) =>
	`${role} is no job role; a job runs as worker, reviewer, judge, researcher, quality, team or group-member`;

// A-042: a project file no longer adds a role, so a role outside the package's table refuses.
test("ROLE_UNKNOWN: a role the package has no template for refuses, naming the job roles, although the project holds .agents/limen/<role>.md, and leaves the snapshot identical", async (t) => {
	const root = await project(t);
	await repository(root);
	await mkdir(join(root, ".agents/limen"), { recursive: true });
	await writeFile(join(root, ".agents/limen/tester.md"), "# The project's own tester role\n");
	const before = snapshot(root);
	assert.throws(
		() => resolvePreamble(root, "tester"),
		(error) => error instanceof LimenError && error.code === "ROLE_UNKNOWN" && error.message === notJobRole("tester"),
	);
	assert.deepEqual(snapshot(root), before);
});

// R-205 Change 1, AC-7: no spawn or continue starts an engine for a role no engine runs; spawn's first word is an
// argument (exit 2), a continued parent's role a record's (exit 1), as ROLE_UNKNOWN's.
test("ROLE_NO_ENGINE: group-land as spawn's role exits 2 and as a parent record's role exits 1, and leaves the snapshot identical", async (t) => {
	const root = await project(t);
	await repository(root);
	const before = snapshot(root);
	const refusals = (["argument", "record"] as const).map((source) => {
		try {
			resolvePreamble(root, "group-land", source);
			return "started";
		} catch (error) {
			return error instanceof LimenError ? [error.class, error.code] : String(error);
		}
	});
	assert.deepEqual(
		{ refusals, snapshot: snapshot(root) },
		{
			refusals: [
				["usage", "ROLE_NO_ENGINE"],
				["refused", "ROLE_NO_ENGINE"],
			],
			snapshot: before,
		},
	);
});

// R-045 Change 1, T-25 (1): the role table is the one list of job roles, so a part file of the context message in
// templates/ is no role, and no job runs without the table's tools for its role.
test("ROLE_UNKNOWN: --role manual and --role styleguide refuse although their templates exist, and leave the snapshot identical", async (t) => {
	const root = await project(t);
	await repository(root);
	const before = snapshot(root);
	const refusals = ["manual", "styleguide"].map((role) => {
		assert.ok(existsSync(join(TEMPLATES, `${role}.md`)), `templates/${role}.md exists`);
		try {
			resolvePreamble(root, role);
			return "started";
		} catch (error) {
			return error instanceof LimenError ? [error.code, error.message] : String(error);
		}
	});
	assert.deepEqual(
		{ refusals, snapshot: snapshot(root) },
		{
			refusals: [
				["ROLE_UNKNOWN", notJobRole("manual")],
				["ROLE_UNKNOWN", notJobRole("styleguide")],
			],
			snapshot: before,
		},
	);
});
