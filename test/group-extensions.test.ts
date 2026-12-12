// Group extension selections: one plant per test, the fake engine as `pi` (it records the argv it got), real bin/limen.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { chmod, mkdir, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { type GroupRun, readRun } from "../src/job/group-cabinet.ts";
import { readOutcome } from "./final-line.ts";
import {
	editRecord,
	git,
	jobDir,
	jobFile,
	jobRecord,
	limen,
	plant,
	publishTeams,
	type RunOptions,
	registerThisProcess,
	startedJob,
	TICKET,
	until,
	waitJob,
} from "./plant.ts";
import { snapshot } from "./snapshot.ts";

/** The coordinator's environment: none of its own, since the coordinator is the registered one (R-206 Change 3). */
const coordinatorEnv: Readonly<Record<string, string>> = {};
/**
 * Each of the two teams' routes, the team list of the published routes file (R-208); a team's workers and
 * continuations take it from the group's run, never from a flag (R-152).
 */
const team = { provider: "fixture", model: "fixture", thinking: "high" } as const;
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
	const p = await plant({ modules: ["group"] });
	const feature = dirname(TICKET);
	await mkdir(join(p.root, feature, "group/teams"), { recursive: true });
	for (const path of ["group/brief.md", "group/teams/team-1.md", "group/teams/team-2.md"]) {
		await writeFile(join(p.root, feature, path), `# ${path}\n`);
	}
	git(p.root, "add", "-A");
	git(p.root, "commit", "-q", "-m", "group packet");
	// The packet is in the ticket's folder, and a team's job needs the folder's last commit on main published (R-065);
	// the published routes file gives the group its two teams.
	await publishTeams(p, [team, team]);
	// The group's coordinator is the project's registered one, this process, from which every limen of the test descends
	// (R-206).
	await registerThisProcess(p.root);
	// A job loads only extensions that root alone can change, which the plant's own account stands in for up to the
	// plant's folder (LIMEN_ROOT_UID, LIMEN_ROOT_TOP); each mode is given, so no umask makes a fixture group-writable.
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
		limen(p, args, { ...options, env: { ...coordinatorEnv, ...options.env } });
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
		const argv: string[] = JSON.parse(await readFile(join(jobDir(p, id), "fake-argv.json"), "utf8"));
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
/** The one group of a plant, read from its record: the final line carries no group id (D-022). */
async function onlyGroup(root: string): Promise<GroupRun> {
	const ids = (await readdir(join(root, ".limen/groups"))).filter((name) => !name.startsWith("."));
	assert.equal(ids.length, 1, ids.join(", "));
	return readRun(root, ids[0] ?? "");
}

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
		const refused = f.launch(run, coordinator.team, "--extension", f.privatePath);
		assert.match(`${refused.status} ${refused.stderr}`, /^2 .*recorded team extensions/s);
		const child = f.launch(
			run,
			coordinator.team,
			...(coordinator.team === "team-1" ? expected.flatMap((path) => ["--extension", path]) : []),
		);
		assert.equal(child.status, 0, child.stderr);
		const id = startedJob(child);
		await f.checkJob(id, expected);
		const bad = f.resume(id, "--extension", f.privatePath);
		assert.match(`${bad.status} ${bad.stderr}`, /^2 .*recorded team extensions/s);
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
		// Jobs of the group and its round driver write in .limen/ here, so this status is the check; GROUP_REVIEW_BRANCH
		// of test/cli/spawn.test.ts compares the snapshot on a written run.
		assert.equal(f.launch(run, coordinator.team, "--review", "--branch", "main").status, 1);
		const review = f.launch(run, coordinator.team, "--review", "--branch", branch);
		assert.equal(review.status, 0, review.stderr);
		await f.checkJob(startedJob(review), expected);
		// As above: GROUP_ALLOWANCE of test/cli/continue.test.ts compares the snapshot on a written run.
		assert.equal(f.resume(continuedId).status, 1, "continuation uses the total launch allowance");
		assert.match(f.resume(coordinator.id).stderr, /next group round/);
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
	// No job runs in the plant, and its registered coordinator, this process, writes nothing in it.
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

// Two concurrent starts ending in one run is s8's first test; here a repeated start must keep the first selections.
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
	// The path comes from the run's record, not from the command line, so the launch is refused, not misused (T-02).
	const gone = f.launch(run, "team-2");
	assert.deepEqual([gone.status, readOutcome(gone).code], [1, "EXTENSION_GONE"], gone.stderr);
	assert.match(gone.stderr, /cannot use extension/);
	assert.equal((await readRun(f.root, run.id)).members.length, 3);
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
