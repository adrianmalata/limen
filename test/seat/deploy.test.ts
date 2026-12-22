// seat/deploy.ts on a bare origin and its clone as the checkout, and its check of the seat sweep's units.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { runDeploy, seatServices, VERIFICATIONS, type Verification } from "../../seat/deploy.ts";
import type { Ran, Runner } from "../../seat/program.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import type { JobRecord } from "../../src/job/record.ts";
import { LimenError, type Outcome } from "../../src/outcome.ts";
import { platform } from "../../src/platform/platform.ts";
import { renderUnit, sweepUnits, usageUnits } from "../../src/platform/systemd-units.ts";
import { jobScope } from "../../src/runtime/launcher.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { fakeCgroup, fakeSystemd, git, writeRecord } from "../test-project.ts";

// The deployment's git gets this process's environment (`deployTo`), so the laptop's own git configuration must not
// reach the fixtures.
process.env.GIT_CONFIG_GLOBAL = "/dev/null";
process.env.GIT_CONFIG_NOSYSTEM = "1";
// A-025: the deployment refuses a release folder that is not root's alone. The test's account stands for root
// (LIMEN_ROOT_UID) up to each fixture's own folder (LIMEN_ROOT_TOP, which `fixture` sets), knobs read in test mode.
process.env.LIMEN_TEST_MODE = "1";
process.env.LIMEN_ROOT_UID = String(process.getuid?.() ?? 0);

const SCRIPT = fileURLToPath(new URL("../../seat/deploy.ts", import.meta.url));
const PACKAGE = fileURLToPath(new URL("../..", import.meta.url));
const NOW = Date.parse("2026-11-19T06:30:00Z");
const TAG = "deployed-2026-11-19-063000";
const JOB = "2026-11-19-demo-1a2b3c4d";
const MISSING = "0123456789abcdef0123456789abcdef01234567";
/** The bound of one verification and of one run of the real entry point. */
const BOUND_MS = 60_000;

type Fixture = {
	readonly dir: string;
	/** The checkout the script deploys into; detached at `older`. */
	readonly repo: string;
	readonly passwd: string;
	/** The registry of the agents' account, the only home of `passwd` that has one. */
	readonly registry: string;
	/** A project listed in the registry, with a finished job. */
	readonly project: string;
	/** A folder with no `.limen/`, listed in the registry after the project. */
	readonly tools: string;
	readonly older: string;
	/** Pushed to origin's `main` after the clone, so only the script's fetch brings it. */
	readonly newer: string;
	/** On origin's branch `adrian-rebuild`, which the clone has, and not on `main`. */
	readonly rebuild: string;
};

function commit(work: string, file: string, text: string): string {
	writeFileSync(join(work, file), text);
	git(work, "add", file);
	git(work, "commit", "-q", "-m", file);
	return git(work, "rev-parse", "HEAD");
}

async function fixture(t: TestContext): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-deploy-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [work, origin, repo] = [join(dir, "work"), join(dir, "origin.git"), join(dir, "repo")];
	await mkdir(work);
	git(work, "init", "-q", "-b", "main");
	git(work, "config", "user.email", "limen@example.test");
	git(work, "config", "user.name", "Limen Test");
	const older = commit(work, "README.md", "older\n");
	// The rebuild's branch, whose commits the deployment took until D-282 (3), holds a commit that `main` does not.
	git(work, "checkout", "-q", "-b", "adrian-rebuild");
	const rebuild = commit(work, "rebuild.txt", "rebuild\n");
	git(work, "checkout", "-q", "main");
	git(dir, "clone", "-q", "--bare", work, origin);
	git(dir, "clone", "-q", "--branch", "main", origin, repo);
	git(repo, "checkout", "-q", "--detach", older);
	// The release folder is root's alone up to the fixture's folder, whatever the umask made of the clone's mode.
	await chmod(repo, 0o755);
	process.env.LIMEN_ROOT_TOP = dir;
	const newer = commit(work, "newer.txt", "newer\n");
	git(work, "push", "-q", origin, "main");
	const [home, project, tools] = [join(dir, "agents"), join(dir, "project"), join(dir, "tools")];
	const done = join(project, ".limen", "jobs", "2026-11-18-done-0a0b0c0d");
	await Promise.all([mkdir(join(home, ".limen"), { recursive: true }), mkdir(tools)]);
	await writeRecord(done, { state: "done" });
	// The second line is a junk registration: a folder with no `.limen/`.
	const registry = join(home, ".limen", "projects");
	await writeFile(registry, `${project}\n${tools}\n`);
	const passwd = join(dir, "passwd");
	await writeFile(passwd, `root:x:0:0:root:${join(dir, "root")}:/bin/sh\nagents:x:1000:1000::${home}:/bin/sh\n`);
	return { dir, repo, passwd, registry, project, tools, older, newer, rebuild };
}

/** The fixture's unit folder, where a test writes the service of a seat service it installs. */
const unitFolder = (f: Fixture) => join(f.dir, "units");
/** The installed service of the alerts in the fixture's unit folder, which a fixture has only when a test writes it. */
const alertsService = (f: Fixture) => join(unitFolder(f), "limen-alerts.service");
/** A units step that fails loudly: a test that does not install its service never gets to it. */
const NO_UNITS_STEP = (account: string): Verification => ({
	name: "alerts units",
	argv: [process.execPath, "-e", `console.error("the units step ran for ${account}"); process.exit(9)`],
	timeoutMs: BOUND_MS,
});

/** The units step of each seat service a test gives, by the service's name; every other one fails loudly. */
type Steps = Readonly<Partial<Record<string, (account: string) => Verification>>>;

/** What `systemctl is-active` answers for a unit systemd does not hold, the research runner's on most seats (E-18). */
const NOT_LOADED: Ran = { status: 4, stdout: "inactive\n", stderr: "" };

/** A runner that answers `systemctl is-active` with `answer` and records each call in `calls`. */
function systemctl(answer: Ran, calls: string[] = []): Runner {
	return (argv) => {
		calls.push(argv.join(" "));
		return argv[0] === "systemctl" && argv[1] === "is-active" ? answer : assert.fail(argv.join(" "));
	};
}

function deployTo(
	f: Fixture,
	sha: string,
	verifications: readonly Verification[] = [],
	env: NodeJS.ProcessEnv = process.env,
	steps: Steps = {},
	run: Runner = systemctl(NOT_LOADED),
) {
	const services = seatServices(f.repo, unitFolder(f)).map((service) => ({
		...service,
		step: steps[service.name] ?? NO_UNITS_STEP,
	}));
	const input = { args: [sha], repo: f.repo, passwd: f.passwd, now: () => NOW, verifications, env, services, run };
	return runDeploy(input);
}
const head = (f: Fixture) => git(f.repo, "rev-parse", "HEAD");
/**
 * The final line of the deployment's run `run` (T-02), read as every caller of Limen reads it, which checks its class
 * against the exit code; a failure without one fails the test.
 */
const ended = (run: SeatOutcome): Outcome => readOutcome({ status: run.code, stdout: run.stdout, stderr: run.stderr });
/** The lines of the failure's message of the run `run`, the last one without the step that ends it. */
const listed = (run: SeatOutcome): string[] => {
	const lines = outputText({ status: run.code, stdout: run.stdout, stderr: run.stderr }).trimEnd().split("\n");
	return [...lines.slice(0, -1), (lines.at(-1) ?? "").replace(/; wait until .*$/, "")];
};
const tags = (f: Fixture) => git(f.repo, "tag", "--list");
/** The bare repository the fixture's checkout fetches from. */
const origin = (f: Fixture) => join(f.dir, "origin.git");
const fetched = (f: Fixture) => git(f.repo, "rev-parse", "origin/main");

/** The project's job `JOB` with the record fields `fields`. */
async function jobFolder(f: Fixture, fields: Partial<JobRecord>): Promise<void> {
	await writeRecord(join(f.project, ".limen", "jobs", JOB), fields);
}
/** A job its spawner, this process, still sets up. */
const SETTING_UP = { state: "starting", spawnerPid: process.pid } as const;

test("JOBS_RUNNING: a job its spawner still sets up refuses the deployment before the fetch, naming the job and its label, with the wait and the deployment again as its step", async (t) => {
	const f = await fixture(t);
	await jobFolder(f, { ...SETTING_UP, label: "demo job" });
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [1, f.older, "", f.older], run.stderr);
	assert.deepEqual(ended(run), { class: "refused", code: "JOBS_RUNNING", next: null });
	assert.ok(
		run.stderr
			.split("\n")
			.includes(
				`${f.project}  ${JOB}  demo job; wait until it ends, then run the same command again: node ${f.repo}/seat/deploy.ts ${f.newer}`,
			),
		run.stderr,
	);
});

test("a job whose wrapper's process group is alive refuses the deployment before the fetch", async (t) => {
	const f = await fixture(t);
	const wrapper = spawn(process.execPath, ["-e", `setTimeout(() => {}, ${BOUND_MS})`], {
		detached: true,
		stdio: "ignore",
	});
	wrapper.unref();
	try {
		const pid = wrapper.pid ?? 0;
		const info = await platform.processInfo(pid);
		const born = info.kind === "present" ? info.process.born : null;
		await jobFolder(f, { state: "running", identity: { pid, born, bootId: platform.bootId() ?? null } });
		const run = await deployTo(f, f.newer);
		assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [1, f.older, "", f.older], run.stderr);
		assert.ok(listed(run).includes(`${f.project}  ${JOB}`), run.stderr);
	} finally {
		wrapper.kill("SIGKILL");
	}
});

// R-027 Out of scope, R-032 (c): a wrapper killed alone leaves its engine in the job's scope, which a checkout in place
// would change under it, so the gate asks whether the job holds any process, not whether its wrapper lives. Root runs
// the gate, and root's user manager knows no scope of the agents' account, so the cgroup answers (review round 1,
// note 7).
test("R-032: a running job whose wrapper is dead while its scope's cgroup is populated refuses the deployment, though systemctl says inactive", async (t) => {
	const f = await fixture(t);
	const systemd = await fakeSystemd(f.dir);
	const inactive = join(f.dir, "inactive");
	mkdirSync(inactive);
	writeFileSync(join(inactive, "systemctl"), "#!/bin/sh\necho inactive\nexit 3\n", { mode: 0o755 });
	withEnvironment(t, { ...systemd, PATH: `${inactive}:${systemd.PATH}` });
	const unit = jobScope(JOB);
	const folder = join(systemd.LIMEN_CGROUP_ROOT, fakeCgroup(unit));
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "cgroup.events"), "populated 1\nfrozen 0\n");
	const scope = { unit, cgroup: fakeCgroup(unit), memoryPeakBytes: null, cpuMicroseconds: null, oomKills: null };
	const identity = { pid: 2_147_483_646, born: "1", bootId: platform.bootId() ?? null };
	await jobFolder(f, { state: "running", label: "engine left", identity, scope });
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [1, f.older, "", f.older], run.stderr);
	assert.ok(listed(run).includes(`${f.project}  ${JOB}  engine left`), run.stderr);
});

// D-057 (1): the deployment runs before the migration, so it reads a folder an older Limen wrote as that Limen did.
test("a job folder an older Limen wrote whose spawner still sets it up refuses the deployment, naming its label", async (t) => {
	const f = await fixture(t);
	const dir = join(f.project, ".limen", "jobs", JOB);
	await mkdir(dir);
	await writeFile(join(dir, "starting"), `${process.pid}\n`);
	await writeFile(join(dir, "label"), "older job\n");
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [1, f.older, "", f.older], run.stderr);
	assert.ok(listed(run).includes(`${f.project}  ${JOB}  older job`), run.stderr);
});

// T-25 (1): the deployment lists job folders as every other reader does, through jobFolderNames (src/job/record.ts).
test("a hidden folder below .limen/jobs/ is no job, so one a live spawner seems to set up does not refuse the deployment", async (t) => {
	const f = await fixture(t);
	const dir = join(f.project, ".limen", "jobs", `.${JOB}`);
	await mkdir(dir);
	await writeFile(join(dir, "starting"), `${process.pid}\n`);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f)], [0, f.newer, TAG], run.stderr);
	assert.ok(run.stdout.split("\n").includes(`  ${f.project}: 0 running jobs`), run.stdout);
});

test("a file in the place of .limen/jobs/ refuses the deployment with exit 4 before the fetch, naming the path", async (t) => {
	const f = await fixture(t);
	const jobs = join(f.project, ".limen", "jobs");
	await rm(jobs, { recursive: true });
	await writeFile(jobs, "not a folder\n");
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.ok(run.stderr.includes(`cannot read ${jobs}: ENOTDIR`), run.stderr);
});

// A-025: every coordinator and job runs the release's code, so a release folder that another account
// can change is refused before the fetch and the checkout, and the deployment repairs nothing: the owner is root's step.
test("a release folder that its group can write refuses the deployment with exit 4 before the fetch, naming it, and HEAD and the tags stay", async (t) => {
	const f = await fixture(t);
	await chmod(f.repo, 0o775);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.ok(run.stderr.includes(`${f.repo} is writable by its group or by others (mode 775)`), run.stderr);
});

test("a folder above the release folder that others can write refuses the deployment with exit 4 before the fetch, naming that folder", async (t) => {
	const f = await fixture(t);
	await chmod(f.dir, 0o707);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.ok(run.stderr.includes(`${f.dir} is writable by its group or by others (mode 707)`), run.stderr);
});

test("NOT_ON_BRANCH: a commit that only origin's adrian-rebuild holds is refused, naming origin/main, and HEAD and the tags stay", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.rebuild);
	assert.deepEqual([run.code, head(f), tags(f)], [1, f.older, ""], run.stderr);
	assert.deepEqual(ended(run), { class: "refused", code: "NOT_ON_BRANCH", next: null });
	const refusal = `refused: ${f.rebuild} is not a commit of origin/main; it is not an ancestor of the branch; deploy a commit of main: the full SHA of the release to deploy`;
	assert.ok(run.stderr.includes(refusal), run.stderr);
});

test("a commit the checkout does not have is refused, naming the branch, and HEAD and the tags stay", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, MISSING);
	assert.deepEqual([run.code, head(f), tags(f)], [1, f.older, ""], run.stderr);
	assert.match(run.stderr, /origin\/main/);
});

test("a newer commit of the branch is fetched, checked out detached and tagged once", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	assert.deepEqual(
		[head(f), git(f.repo, "rev-parse", "--abbrev-ref", "HEAD"), git(f.repo, "tag", "--points-at", f.newer), tags(f)],
		[f.newer, "HEAD", TAG, TAG],
	);
	for (const part of [f.newer, f.older, TAG]) {
		assert.ok(run.stdout.includes(part), `${part} is not in: ${run.stdout}`);
	}
});

// R-194 Decision 5: a coordinator's process keeps the hooks' code it loaded at its start, so its next step is a new
// start, not `/reload`. A return to a release from before R-275 has no `limen start`, which would exit 2 there.
test("a deployment names limen start as the coordinators' next step when the release it deployed holds that command, and the start tool by its path when it does not", async (t) => {
	const f = await fixture(t);
	const work = join(f.dir, "work");
	const command = "src/commands/start.ts";
	await mkdir(join(work, "src", "commands"), { recursive: true });
	const starts = commit(work, command, "export {};\n");
	git(work, "push", "-q", origin(f), "main");
	const next = (run: SeatOutcome) =>
		/ and run (.+ start) <project root> in its pane again,/.exec(run.stdout)?.[1] ?? run.stdout + run.stderr;
	const named = [next(await deployTo(f, starts))];
	git(f.repo, "tag", "-d", TAG);
	named.push(next(await deployTo(f, f.older)));
	assert.deepEqual(named, ["limen start", `/usr/bin/node ${f.repo}/seat/coordinator.ts start`]);
	assert.ok(
		existsSync(join(PACKAGE, command)),
		`this release has ${command}, by which the deployment knows the command`,
	);
});

test("a failed verification returns the checkout to the previous commit and exits 4 with no tag", async (t) => {
	const f = await fixture(t);
	const fails: Verification = { name: "fails", argv: [process.execPath, "-e", "process.exit(3)"], timeoutMs: BOUND_MS };
	const run = await deployTo(f, f.newer, [fails]);
	assert.deepEqual([run.code, head(f), tags(f)], [4, f.older, ""], run.stderr);
	assert.ok(run.stderr.includes(`verification "fails" failed`), run.stderr);
	assert.ok(run.stderr.includes(`back at the previous commit ${f.older}`), run.stderr);
});

test("a verification runs as its own process in the new checkout", async (t) => {
	const f = await fixture(t);
	const reads: Verification = {
		name: "reads newer.txt",
		argv: [process.execPath, "-e", 'process.getBuiltinModule("node:fs").accessSync("newer.txt")'],
		timeoutMs: BOUND_MS,
	};
	const run = await deployTo(f, f.newer, [reads]);
	assert.deepEqual([run.code, head(f), tags(f)], [0, f.newer, TAG], run.stderr);
});

test("deploying the commit the checkout already holds runs every step and tags it", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.older);
	assert.deepEqual(
		[run.code, head(f), fetched(f), git(f.repo, "tag", "--points-at", f.older)],
		[0, f.older, f.newer, TAG],
		run.stderr,
	);
});

test("CHECKOUT_DIRTY: a changed tracked file in the checkout refuses the deployment and lists the file, the step ending the list", async (t) => {
	const f = await fixture(t);
	await writeFile(join(f.repo, "README.md"), "changed\n");
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, ended(run).code, head(f), tags(f)], [1, "CHECKOUT_DIRTY", f.older, ""], run.stderr);
	assert.ok(
		run.stderr.split("\n").some((line) => line.startsWith(" M README.md; find where the changes come from")),
		run.stderr,
	);
});

// R-210 B17, Decision 9: the runner is a oneshot, so while it runs systemd prints activating and exits 3; the printed
// state decides, as scopeState reads it (src/platform/linux.ts).
test("a research runner that is active or activating refuses the deployment with exit 1 before the fetch, naming its unit", async (t) => {
	const f = await fixture(t);
	for (const answer of [
		{ status: 0, stdout: "active\n", stderr: "" },
		{ status: 3, stdout: "activating\n", stderr: "" },
	]) {
		const calls: string[] = [];
		const run = await deployTo(f, f.newer, [], process.env, {}, systemctl(answer, calls));
		assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [1, f.older, "", f.older], run.stderr);
		assert.match(run.stderr, /refused: limen-research-run\.service is activ(e|ating), so a research run runs/);
		assert.deepEqual(ended(run).code, "RESEARCH_RUNNING");
		assert.match(run.stderr, /; wait until systemctl is-active limen-research-run\.service prints inactive/);
		assert.deepEqual(calls, ["systemctl is-active limen-research-run.service"]);
	}
});

test("a research runner that is inactive or failed with exit 3, or inactive with exit 4, lets the deployment go on", async (t) => {
	for (const answer of [
		{ status: 3, stdout: "inactive\n", stderr: "" },
		{ status: 3, stdout: "failed\n", stderr: "" },
		NOT_LOADED,
	]) {
		const f = await fixture(t);
		const run = await deployTo(f, f.newer, [], process.env, {}, systemctl(answer));
		assert.deepEqual([run.code, head(f)], [0, f.newer], run.stderr);
	}
});

test("an is-active of the research runner that exits 1 ends the deployment with exit 4 before the fetch", async (t) => {
	const f = await fixture(t);
	const failing = systemctl({ status: 1, stdout: "", stderr: "Failed to connect to bus" });
	const run = await deployTo(f, f.newer, [], process.env, {}, failing);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.match(run.stderr, /systemctl is-active limen-research-run\.service failed: Failed to connect to bus/);
});

test("no project registry under any home directory refuses the deployment with exit 4 before the fetch", async (t) => {
	const f = await fixture(t);
	await writeFile(f.passwd, `root:x:0:0:root:${join(f.dir, "root")}:/bin/sh\n`);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.match(run.stderr, /no project registry/);
});

test("the entry point exits 2 with the final line of a usage error and asks for the full SHA without an argument and with a short SHA", () => {
	for (const args of [[], ["abc1234"]]) {
		const run = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", timeout: BOUND_MS });
		assert.equal(run.status, 2, `${args.join(" ")}: ${run.stderr}`);
		assert.deepEqual(readOutcome(run), { class: "usage", code: "BAD_ARGUMENT", next: null });
		assert.match(run.stderr, /full 40-character commit SHA/);
	}
});

// The deployment takes a commit of Limen's own SHA-1 repository alone, SHA1_ID of src/git-names.ts.
test("the entry point refuses a 64-digit SHA-256 id as it refuses a short SHA: exit 2 with the final line of a usage error", () => {
	const run = spawnSync(process.execPath, [SCRIPT, "0123456789abcdef".repeat(4)], {
		encoding: "utf8",
		timeout: BOUND_MS,
	});
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "usage", code: "BAD_ARGUMENT", next: null });
	assert.match(run.stderr, /full 40-character commit SHA/);
});

test("a job label with control characters is printed escaped, and the refusal holds no raw control character", async (t) => {
	const f = await fixture(t);
	await jobFolder(f, { ...SETTING_UP, label: "demo \u001b]0;owned\u0007 job" });
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 1, run.stderr);
	assert.doesNotMatch(run.stderr.replaceAll("\n", ""), /\p{Cc}/u);
	assert.ok(listed(run).includes(`${f.project}  ${JOB}  demo \\x1b]0;owned\\x07 job`), run.stderr);
});

test("a git that cannot start fails the deployment with exit 4, not the network's 3, and HEAD stays", async (t) => {
	const f = await fixture(t);
	const noGit = join(f.dir, "no-git");
	await mkdir(noGit);
	const run = await deployTo(f, f.newer, [], { ...process.env, PATH: noGit });
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.match(run.stderr, /cannot run git/);
});

test("a GIT_DIR in the script's environment does not move the deployment to another repository", async (t) => {
	const f = await fixture(t);
	const other = join(f.dir, "other");
	await mkdir(other);
	git(other, "init", "-q", "-b", "main");
	git(other, "config", "user.email", "limen@example.test");
	git(other, "config", "user.name", "Limen Test");
	const otherHead = commit(other, "other.txt", "other\n");
	const run = await deployTo(f, f.newer, [], { ...process.env, GIT_DIR: join(other, ".git") });
	assert.deepEqual([run.code, head(f), git(other, "rev-parse", "HEAD")], [0, f.newer, otherHead], run.stderr);
});

test("a deployment prints each registry and each project it checked before the deployed line", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	const lines = run.stdout.split("\n");
	assert.deepEqual(lines.slice(0, 3), [
		`checked registry ${f.registry}: 1 project`,
		`  ${f.project}: 0 running jobs`,
		`  ${f.tools}: not a project (no .limen/)`,
	]);
	assert.ok(lines[3]?.startsWith(`deployed ${f.newer} `), run.stdout);
});

/** Registries that hold no project: the registry's text, and the lines the list gives below the registry's own line. */
const NO_PROJECT: readonly {
	readonly name: string;
	readonly text: (f: Fixture) => string;
	readonly listed: (f: Fixture) => readonly string[];
}[] = [
	{ name: "an empty registry", text: () => "", listed: () => [] },
	{
		name: "a registry of a non-absolute line only",
		text: () => "relative/project\n",
		listed: () => ["  relative/project: skipped (not an absolute path)"],
	},
	{
		name: "a registry of a root with no .limen/",
		text: (f) => `${f.tools}\n`,
		listed: (f) => [`  ${f.tools}: not a project (no .limen/)`],
	},
];

test("a registry that holds no project refuses the deployment with exit 4 before the fetch, naming the registry", async (t) => {
	for (const { name, text } of NO_PROJECT) {
		const f = await fixture(t);
		await writeFile(f.registry, text(f));
		const run = await deployTo(f, f.newer);
		assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], `${name}: ${run.stderr}`);
		assert.ok(run.stderr.includes(f.registry), `${name}: ${run.stderr}`);
	}
});

test("a refusal for no project also prints the list", async (t) => {
	for (const { name, text, listed } of NO_PROJECT) {
		const f = await fixture(t);
		await writeFile(f.registry, text(f));
		const run = await deployTo(f, f.newer);
		assert.equal(run.code, 4, `${name}: ${run.stderr}`);
		assert.equal(run.stdout, [`checked registry ${f.registry}: 0 projects`, ...listed(f), ""].join("\n"), name);
	}
});

test("a registry that cannot be read refuses the deployment with exit 4 before the fetch, naming its path", async (t) => {
	const f = await fixture(t);
	// A folder in the registry's place fails the read with EISDIR for every user, root included.
	await rm(f.registry);
	await mkdir(f.registry);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.ok(run.stderr.includes(`cannot read ${f.registry}`), run.stderr);
});

test("a refusal for a running job also prints the list of what was checked", async (t) => {
	const f = await fixture(t);
	await jobFolder(f, { ...SETTING_UP, label: "demo job" });
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 1, run.stderr);
	assert.deepEqual(run.stdout.split("\n"), [
		`checked registry ${f.registry}: 1 project`,
		`  ${f.project}: 1 running job`,
		`  ${f.tools}: not a project (no .limen/)`,
		"",
	]);
});

test("a registry line with a control character is printed escaped in the list", async (t) => {
	const f = await fixture(t);
	await writeFile(f.registry, `${f.project}\n${f.dir}/odd \u001b]0;owned\u0007\rdir\n`);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	assert.doesNotMatch(run.stdout.replaceAll("\n", ""), /\p{Cc}/u);
	const escaped = `  ${f.dir}/odd \\x1b]0;owned\\x07\\x0ddir: not a project (no .limen/)`;
	assert.ok(run.stdout.split("\n").includes(escaped), run.stdout);
});

test("a registered root whose .limen cannot be read refuses the deployment with exit 4 before the fetch, naming it", async (t) => {
	const f = await fixture(t);
	const loop = join(f.dir, "loop");
	await mkdir(loop);
	// A symlink to itself fails every stat with ELOOP, for every user, root included.
	await symlink(".limen", join(loop, ".limen"));
	await writeFile(f.registry, `${f.project}\n${loop}\n`);
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f), fetched(f)], [4, f.older, "", f.older], run.stderr);
	assert.ok(run.stderr.includes(`cannot read ${join(loop, ".limen")}: ELOOP`), run.stderr);
});

/** Writes an installed alerts service into the fixture's unit folder, with `user` as its User= line. */
async function installAlerts(f: Fixture, user: string): Promise<void> {
	await mkdir(join(f.dir, "units"), { recursive: true });
	await writeFile(alertsService(f), `[Unit]\nDescription=alerts\n\n[Service]\nType=oneshot\n${user}\n`);
}

// D-085: the units of the new tag come from the new tag's code, so the step runs as its own process in the checkout.
test("D-085: an installed alerts service makes the deployment run the new checkout's units step for the account in its User=", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	const seen = join(f.dir, "units-step");
	const step = (account: string): Verification => ({
		name: "alerts units",
		argv: [
			process.execPath,
			"-e",
			`const fs = process.getBuiltinModule("node:fs");
fs.writeFileSync(${JSON.stringify(seen)}, ${JSON.stringify(account)} + " " + fs.readFileSync("newer.txt", "utf8"));
console.log("limen-alerts.service: rewritten");`,
		],
		timeoutMs: BOUND_MS,
	});
	const run = await deployTo(f, f.newer, [], process.env, { alerts: step });
	assert.deepEqual([run.code, head(f), tags(f)], [0, f.newer, TAG], run.stderr);
	assert.equal(await readFile(seen, "utf8"), "alerts-test newer\n");
	assert.ok(run.stdout.split("\n").includes("alerts: limen-alerts.service: rewritten"), run.stdout);
});

test("D-085: a failed alerts units step returns the checkout to the previous commit and exits 4 with no tag", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	const fails = (): Verification => ({
		name: "alerts units",
		argv: [process.execPath, "-e", 'console.error("systemd-analyze verify failed"); process.exit(4)'],
		timeoutMs: BOUND_MS,
	});
	const run = await deployTo(f, f.newer, [], process.env, { alerts: fails });
	assert.deepEqual([run.code, head(f), tags(f)], [4, f.older, ""], run.stderr);
	assert.ok(run.stderr.includes('verification "alerts units" failed'), run.stderr);
	assert.ok(run.stderr.includes(`back at the previous commit ${f.older}`), run.stderr);
});

// R-226 Decision 1 (review round 1, note 2): an internal error after the checkout is a bug of the tool, not a failure
// of the environment, so it keeps class internal, and the tool prints the stack of the error it wraps.
test("INTERNAL: an internal Limen error after the checkout ends the deployment with exit 5, the checkout back in its message and the error as its cause", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	const broken = new LimenError({
		class: "internal",
		code: "INTERNAL",
		message: "the alerts units step holds no account",
		next: null,
	});
	const throws = (): Verification => {
		throw broken;
	};
	const run = await deployTo(f, f.newer, [], process.env, { alerts: throws });
	assert.deepEqual(
		[run.code, ended(run), head(f), tags(f), run.stderr.split("\n")[0], run.stderr.includes(`\n${broken.stack}\n`)],
		[
			5,
			{ class: "internal", code: "INTERNAL", next: null },
			f.older,
			"",
			`unexpected failure after the checkout of ${f.newer}; the checkout is back at the previous commit ${f.older}`,
			true,
		],
		run.stderr,
	);
});

/**
 * A units step that writes, for `account`, the version of the checkout it runs in, `newer` or `older`, into the file
 * `units` of the fixture's unit folder, as a units step writes that version's units; with `failsOn`, it fails in the
 * checkout of that version instead.
 */
const versionedUnits =
	(f: Fixture, failsOn?: "older" | "newer") =>
	(account: string): Verification => ({
		name: "alerts units",
		argv: [
			process.execPath,
			"-e",
			`const fs = process.getBuiltinModule("node:fs");
const version = fs.existsSync("newer.txt") ? "newer" : "older";
if (version === ${JSON.stringify(failsOn ?? "")}) { console.error("systemd-analyze verify failed in " + version); process.exit(4); }
fs.writeFileSync(${JSON.stringify(join(f.dir, "units", "units"))}, ${JSON.stringify(account)} + " " + version + "\\n");
console.log("limen-alerts.service: rewritten for " + version);`,
		],
		timeoutMs: BOUND_MS,
	});

// D-107 (R-033 open point 6): before this, a tag that failed after the units step put the checkout back and left the
// new version's units loaded. A tag of this name on another commit makes `git tag` fail after the units step.
test("D-107: a tag that fails after the alerts units step returns the checkout and runs the previous checkout's units step, so its units are in place", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	git(f.repo, "tag", TAG, f.rebuild);
	const run = await deployTo(f, f.newer, [], process.env, { alerts: versionedUnits(f) });
	assert.deepEqual(
		[run.code, head(f), git(f.repo, "rev-parse", TAG), await readFile(join(f.dir, "units", "units"), "utf8")],
		[4, f.older, f.rebuild, "alerts-test older\n"],
		run.stderr,
	);
	assert.ok(run.stderr.includes(`git tag ${TAG} ${f.newer} failed`), run.stderr);
	assert.ok(run.stderr.includes(`back at the previous commit ${f.older}`), run.stderr);
	assert.ok(run.stderr.includes(`the alerts' units of the previous commit ${f.older} are in place again`), run.stderr);
});

test("D-107: when the previous checkout's units step fails after a failed tag, the deployment names it as its second error", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	git(f.repo, "tag", TAG, f.rebuild);
	const run = await deployTo(f, f.newer, [], process.env, { alerts: versionedUnits(f, "older") });
	assert.deepEqual([run.code, head(f)], [4, f.older], run.stderr);
	assert.ok(run.stderr.includes(`git tag ${TAG} ${f.newer} failed`), run.stderr);
	assert.ok(run.stderr.includes(`back at the previous commit ${f.older}`), run.stderr);
	assert.ok(run.stderr.includes("second error: the alerts units step of the previous commit failed"), run.stderr);
	assert.ok(run.stderr.includes("systemd-analyze verify failed in older"), run.stderr);
});

test("D-085: without an installed alerts service the deployment says the alerts are not installed and names the install command", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	const install = `node ${join(f.repo, "seat", "alerts.ts")} install --account <account>`;
	assert.ok(run.stdout.split("\n").includes(`alerts: not installed; to install them, as root: ${install}`), run.stdout);
});

test("an installed alerts service with no account in User= refuses the deployment with exit 4 before the checkout", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "Type=simple");
	const run = await deployTo(f, f.newer);
	assert.deepEqual([run.code, head(f), tags(f)], [4, f.older, ""], run.stderr);
	assert.ok(run.stderr.includes(alertsService(f)), run.stderr);
});

/** Writes an installed service `file` into the fixture's unit folder, with `user` as its User= line. */
async function installService(f: Fixture, file: string, user: string): Promise<void> {
	await mkdir(unitFolder(f), { recursive: true });
	await writeFile(join(unitFolder(f), file), `[Unit]\nDescription=${file}\n\n[Service]\nType=oneshot\n${user}\n`);
}

/** A units step of the seat service `name` that writes the account it got and prints one line of its own. */
const recordedStep =
	(f: Fixture, name: string) =>
	(account: string): Verification => ({
		name: `${name} units`,
		argv: [
			process.execPath,
			"-e",
			`process.getBuiltinModule("node:fs").writeFileSync(${JSON.stringify(join(f.dir, `${name} step`))}, ${JSON.stringify(account)});
console.log(${JSON.stringify(`${name} rewritten`)});`,
		],
		timeoutMs: BOUND_MS,
	});

// R-055, Change 6: the owner channel's units come from the new tag's code, as the alerts' do.
test("R-055: an installed owner channel service makes the deployment run the new checkout's units step for the account in its User=", async (t) => {
	const f = await fixture(t);
	await installService(f, "limen-owner-channel.service", "User=owner-test");
	const run = await deployTo(f, f.newer, [], process.env, { "owner channel": recordedStep(f, "owner") });
	assert.deepEqual([run.code, head(f), await readFile(join(f.dir, "owner step"), "utf8")], [0, f.newer, "owner-test"]);
	assert.ok(run.stdout.split("\n").includes("owner channel: owner rewritten"), run.stdout);
});

// R-126's open point 3: a change of the GitHub poller's units reached the seat only when root ran the setup again.
test("R-055: an installed GitHub module service makes the deployment run the new checkout's units step", async (t) => {
	const f = await fixture(t);
	await installService(f, "limen-github.service", "User=limen-github");
	const run = await deployTo(f, f.newer, [], process.env, { "GitHub module": recordedStep(f, "github") });
	assert.deepEqual([run.code, head(f)], [0, f.newer], run.stderr);
	assert.ok(run.stdout.split("\n").includes("GitHub module: github rewritten"), run.stdout);
});

test("R-055: without an installed owner channel or GitHub module service the deployment says each is not installed", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	const owner = `node ${join(f.repo, "seat", "owner-channel.ts")} install --account <account>`;
	assert.ok(run.stdout.split("\n").includes(`owner channel: not installed; to install it, as root: ${owner}`));
	assert.ok(
		run.stdout.split("\n").some((line) => line.startsWith("GitHub module: not installed;")),
		run.stdout,
	);
});

// D-107 with several seat services: each step that wrote the new version's units is run again from the previous one.
test("R-055: a failed owner channel units step returns the checkout and runs the alerts' units step of the previous commit again", async (t) => {
	const f = await fixture(t);
	await installAlerts(f, "User=alerts-test");
	await installService(f, "limen-owner-channel.service", "User=owner-test");
	const fails = (): Verification => ({
		name: "owner channel units",
		argv: [process.execPath, "-e", 'console.error("systemd-analyze verify failed"); process.exit(4)'],
		timeoutMs: BOUND_MS,
	});
	const run = await deployTo(f, f.newer, [], process.env, { alerts: versionedUnits(f), "owner channel": fails });
	assert.deepEqual(
		[run.code, head(f), tags(f), await readFile(join(f.dir, "units", "units"), "utf8")],
		[4, f.older, "", "alerts-test older\n"],
		run.stderr,
	);
	assert.ok(run.stderr.includes('verification "owner channel units" failed'), run.stderr);
	assert.ok(run.stderr.includes(`the alerts' units of the previous commit ${f.older} are in place again`), run.stderr);
});

// R-055: the owner channel's service joined the alerts' among the services whose units a tag renders again.
test("D-085: the seat services are the alerts, the owner channel, the GitHub module and the research scan, each with its units step in the new checkout", () => {
	const services = seatServices("/opt/limen", "/etc/systemd/system");
	assert.deepEqual(
		services.map(({ name, service, step }) => [name, service, step("an-account").argv.slice(1)]),
		[
			["alerts", "/etc/systemd/system/limen-alerts.service", ["seat/alerts.ts", "units", "--account", "an-account"]],
			[
				"owner channel",
				"/etc/systemd/system/limen-owner-channel.service",
				["seat/owner-channel.ts", "units", "--account", "an-account"],
			],
			["GitHub module", "/etc/systemd/system/limen-github.service", ["seat/github-setup.ts", "units"]],
			[
				"research",
				"/etc/systemd/system/limen-research-scan.service",
				["seat/research-account.ts", "units", "--account", "an-account"],
			],
		],
	);
});

// R-201 Change 4: the research scan's units come from the new tag's code, as the alerts' and the owner channel's do.
test("an installed research scan service makes the deployment run the new checkout's units step for the account in its User=", async (t) => {
	const f = await fixture(t);
	await installService(f, "limen-research-scan.service", "User=research-test");
	const run = await deployTo(f, f.newer, [], process.env, { research: recordedStep(f, "research") });
	assert.deepEqual(
		[run.code, head(f), await readFile(join(f.dir, "research step"), "utf8")],
		[0, f.newer, "research-test"],
		run.stderr,
	);
	assert.ok(run.stdout.split("\n").includes("research: research rewritten"), run.stdout);
});

test("without an installed research scan service the deployment says it is not installed and names its install", async (t) => {
	const f = await fixture(t);
	const run = await deployTo(f, f.newer);
	assert.equal(run.code, 0, run.stderr);
	const install = `node ${join(f.repo, "seat", "research-account.ts")} install --account <research account> --agents <agents' account>`;
	assert.ok(run.stdout.split("\n").includes(`research: not installed; to install it, as root: ${install}`), run.stdout);
});

const SWEEP_UNITS_TOOL = fileURLToPath(new URL("../../seat/sweep-units.ts", import.meta.url));
const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");

// R-032 (g), R-056: the deployment verifies the units and the nftables rules of the version it deploys, rendered by
// that version's code.
test("D-010: the deployment's verifications are the sweep units' check and the egress rules' check, each run from the new checkout under root's Node", () => {
	assert.deepEqual(VERIFICATIONS, [
		{ name: "sweep units", argv: [process.execPath, join("seat", "sweep-units.ts")], timeoutMs: BOUND_MS },
		{ name: "egress rules", argv: [process.execPath, join("seat", "egress.ts"), "rules"], timeoutMs: BOUND_MS },
	]);
});

// D-010, R-056: a release whose nftables rules `nft -c` refuses is not deployed. The fixture's checkout holds no seat/,
// so the check runs this package's tool by its absolute path, in the checkout, with a fake nft first on PATH.
test("R-056: a failing egress rules check returns the checkout to the previous commit and exits 4 with no tag", async (t) => {
	const f = await fixture(t);
	const egress = VERIFICATIONS.find(({ name }) => name === "egress rules");
	assert.ok(egress, "no egress rules verification");
	const [node, tool = "", ...args] = egress.argv;
	const bin = join(f.dir, "bin");
	await mkdir(bin);
	const nft = '#!/bin/sh\necho "Error: Could not process rule: Operation not supported" >&2\nexit 1\n';
	await writeFile(join(bin, "nft"), nft, { mode: 0o755 });
	const check: Verification = { ...egress, argv: [node, join(PACKAGE_ROOT, tool), ...args] };
	const run = await deployTo(f, f.newer, [check], { ...process.env, PATH: `${bin}:${process.env.PATH ?? ""}` });
	assert.deepEqual([run.code, head(f), tags(f)], [4, f.older, ""], run.stderr);
	assert.ok(run.stderr.includes('verification "egress rules" failed (exit 4)'), run.stderr);
	assert.ok(run.stderr.includes("Operation not supported"), run.stderr);
	assert.ok(run.stderr.includes(`back at the previous commit ${f.older}`), run.stderr);
});

/** The proxy names of src/config.ts's allow-list, which the check takes from its own environment (R-056). */
const PROXY_NAMES = [
	"HTTPS_PROXY",
	"https_proxy",
	"HTTP_PROXY",
	"http_proxy",
	"NO_PROXY",
	"no_proxy",
	"NODE_USE_ENV_PROXY",
];
/** The one proxy name the check's environment holds in these tests. */
const CHECK_PROXY = [["HTTPS_PROXY", "http://127.0.0.1:3128"]] as const;

/**
 * A folder of the test for the sweep units' check: a fake `systemd-analyze` on PATH that exits `status` with `said`
 * and copies each file it is given into `seen`, a home and a temporary folder of its own, both empty, at `tmp`, or a
 * temporary folder that is not there, at `gone`, when `temporary` names it. The check's environment holds
 * `CHECK_PROXY` and no other proxy name.
 */
async function sweepUnitsCheck(t: TestContext, status: number, said = "", temporaryName: "tmp" | "gone" = "tmp") {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-sweep-units-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const [bin, seen, home] = [join(dir, "bin"), join(dir, "seen"), join(dir, "home")];
	await Promise.all([bin, seen, home, join(dir, "tmp")].map((folder) => mkdir(folder)));
	const temporary = join(dir, temporaryName);
	const fake = [
		"#!/bin/sh",
		`printf '%s\\n' "$*" > ${join(seen, "args")}`,
		`shift; for file in "$@"; do cp "$file" ${seen}/; done`,
		...(said ? [`echo "${said}" >&2`] : []),
		`exit ${status}`,
	];
	await writeFile(join(bin, "systemd-analyze"), `${fake.join("\n")}\n`, { mode: 0o755 });
	const own = Object.entries(process.env).filter(([name]) => !PROXY_NAMES.includes(name));
	const env = {
		...Object.fromEntries(own),
		...Object.fromEntries(CHECK_PROXY),
		PATH: `${bin}:${process.env.PATH ?? ""}`,
		HOME: home,
		TMPDIR: temporary,
	};
	const run = spawnSync(process.execPath, [SWEEP_UNITS_TOOL], { cwd: dir, env, encoding: "utf8", timeout: BOUND_MS });
	return { run, seen, home, temporary };
}

/** The four units of the sweep's install, its pair and the usage poll's (R-059), in the order the check gives them. */
const INSTALLED = ["limen-sweep.service", "limen-sweep.timer", "limen-usage.service", "limen-usage.timer"];

// R-059: the install writes the usage poll's units beside the sweep's, so the deployment verifies the four.
test("R-032: the sweep units' check verifies the sweep's and the usage poll's units rendered for its checkout in a temporary folder, then removes it, and writes no home", async (t) => {
	const { run, seen, home, temporary } = await sweepUnitsCheck(t, 0);
	assert.equal(run.status, 0, run.stderr);
	const args = (await readFile(join(seen, "args"), "utf8")).trim().split(" ");
	// The check renders the services with its own proxy names, as an install writes the installing shell's (R-056), and
	// with the declared PATH, whatever its own PATH holds, so the check and the install write one text (R-128).
	const units = [...sweepUnits(PACKAGE_ROOT, CHECK_PROXY), ...usageUnits(PACKAGE_ROOT, CHECK_PROXY)];
	const expected = units.map((unit) => renderUnit(unit));
	assert.deepEqual(
		{
			verb: args[0],
			files: args.slice(1).map((path) => path.slice(path.lastIndexOf("/") + 1)),
			inTemporary: args.slice(1).every((path) => path.startsWith(`${temporary}/`)),
			texts: await Promise.all(INSTALLED.map((name) => readFile(join(seen, name), "utf8"))),
			left: [await readdir(temporary), await readdir(home)],
			said: run.stdout,
		},
		{
			verb: "verify",
			files: INSTALLED,
			inTemporary: true,
			texts: expected,
			left: [[], []],
			said: `verified limen-sweep.service, limen-sweep.timer, limen-usage.service and limen-usage.timer of ${PACKAGE_ROOT}\n`,
		},
	);
});

// R-249, D-269 (4) (a): the check is a seat tool, so its failure is Limen's error type, its step at its message's end,
// with T-02's final line.
test("UNITS_INVALID: a sweep units' check that systemd-analyze fails exits 4 with what it said, its step and its final line", async (t) => {
	const { run } = await sweepUnitsCheck(t, 1, "limen-sweep.service: Unknown key name 'Foo'");
	assert.deepEqual(
		[run.status, readOutcome(run)],
		[4, { class: "environment", code: "UNITS_INVALID", next: null }],
		run.stderr,
	);
	assert.ok(
		run.stderr.startsWith(
			"systemd-analyze verify failed for limen-sweep.service, limen-sweep.timer, limen-usage.service and limen-usage.timer (exit 1):\n",
		),
		run.stderr,
	);
	assert.match(
		run.stderr,
		/Unknown key name 'Foo'; fix the units of src\/platform\/systemd-units\.ts in a new commit, then deploy that commit$/m,
	);
});

// R-249 review round 1, note 9 (T-29 (3)): the folder's removal is a mechanism of its own, apart from the failure's class.
test("R-032: a sweep units' check that systemd-analyze fails removes the folder it verified the units in", async (t) => {
	const { run, temporary } = await sweepUnitsCheck(t, 1, "limen-sweep.service: Unknown key name 'Foo'");
	// The check failed, whatever its class, so the removal is that of a failed check.
	assert.deepEqual([run.status === 0, await readdir(temporary)], [false, []], run.stderr);
});

// R-249, D-269 (4) (a): a check that cannot make its temporary folder ended as an unhandled rejection, exit 1, with no
// class of T-02.
test("STEP_FAILED: a sweep units' check whose temporary folder is not there exits 4 naming it, with its final line", async (t) => {
	const { run, temporary } = await sweepUnitsCheck(t, 0, "", "gone");
	assert.deepEqual(
		[
			run.status,
			run.stderr.startsWith(`cannot verify the sweep units: ENOENT: no such file or directory, mkdtemp '${temporary}/`),
			readOutcome(run),
		],
		[4, true, { class: "environment", code: "STEP_FAILED", next: null }],
		run.stderr,
	);
});
