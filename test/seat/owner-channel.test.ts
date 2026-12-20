// seat/owner-channel.ts on fixtures: its run, credential helper, forced command and its actions, install and units.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import {
	chmod,
	lstat,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	readlink,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { type OwnerChannelInput, runOwnerChannel } from "../../seat/owner-channel.ts";
import { MAX_OUTPUT_BYTES, type Ran, type RunOptions, runProgram } from "../../seat/program.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import { OWNER_SERVICE, OWNER_TIMER, ownerChannelUnitFiles } from "../../seat/units.ts";
import type { Landed } from "../../src/job/record.ts";
import type { Outcome } from "../../src/outcome.ts";
import { copyLayout, readCopyState, treeName } from "../../src/project/published-copy.ts";
import { ownerStep } from "../../src/runtime/owner-step.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import { git, repository, writeRecord } from "../test-project.ts";

const NOW = new Date("2026-12-02T10:00:00.000Z");
/** The write token of the fixtures, which no argument and no environment of a run may hold. */
const TOKEN = "owner-channel-test-token-5e6f7a8b";
const ACCOUNT = "owner-test";
const ACCOUNT_UID = "998";
/** The user id the tests run with; the fixtures count it as root's, so the files they write are root's. */
const UID = process.getuid?.() ?? 1000;

type Project = { readonly name: string; readonly checkout: string; readonly remote: string };
type Fixture = {
	readonly dir: string;
	readonly passwd: string;
	readonly registry: string;
	readonly credentials: string;
	readonly state: string;
	readonly copies: string;
	readonly units: string;
	readonly tokenFile: string;
	readonly entryFolder: string;
	readonly projects: readonly Project[];
};

/**
 * Projects of the agents' account, each a checkout with `.limen/jobs/` and a bare clone of it in GitHub's place, as
 * after the owner's last hand push (D-182 (4)), with their entries among the service's credentials beside the token.
 */
async function fixture(t: TestContext, names: readonly string[] = ["synchronizer"]): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-owner-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const home = join(dir, "agents");
	const [credentials, state, copies, units] = [
		join(dir, "credentials"),
		join(dir, "state"),
		join(dir, "copies"),
		join(dir, "units"),
	];
	for (const folder of [credentials, state, copies, units, join(home, ".limen")]) {
		await mkdir(folder, { recursive: true });
	}
	const projects: Project[] = [];
	for (const name of names) {
		const checkout = join(home, name);
		await repository(checkout);
		await mkdir(join(checkout, ".limen", "jobs"), { recursive: true });
		const remote = join(dir, `${name}.git`);
		git(dir, "clone", "-q", "--bare", checkout, remote);
		await writeFile(join(credentials, `owner_${name}.checkout`), `${checkout}\n`);
		await writeFile(join(credentials, `owner_${name}.remote`), `${remote}\n`);
		projects.push({ name, checkout, remote });
	}
	await writeFile(join(credentials, "token"), `${TOKEN}\n`, { mode: 0o600 });
	const registry = join(home, ".limen", "projects");
	await writeFile(registry, projects.map(({ checkout }) => `${checkout}\n`).join(""));
	const passwd = join(dir, "passwd");
	await writeFile(
		passwd,
		[
			`root:x:0:0:root:${join(dir, "root")}:/bin/sh`,
			`agents:x:${UID}:${UID}::${home}:/bin/sh`,
			`${ACCOUNT}:x:${ACCOUNT_UID}:${ACCOUNT_UID}::${join(dir, "owner-home")}:/bin/sh`,
			"",
		].join("\n"),
	);
	const [tokenFile, entryFolder] = [join(dir, "owner-token"), join(dir, "owner")];
	return { dir, passwd, registry, credentials, state, copies, units, tokenFile, entryFolder, projects };
}

/** One program a run started: its words and its options. */
type Call = { readonly argv: readonly string[]; readonly options: RunOptions | undefined };

/** A runner that records each program and runs it for real, unless `answer` gives what it did instead. */
function recording(calls: Call[], answer: (argv: readonly string[]) => Ran | undefined = () => undefined) {
	return (argv: readonly [string, ...string[]], options?: RunOptions): Ran => {
		calls.push({ argv, options });
		return answer(argv) ?? runProgram(argv, options);
	};
}

function input(f: Fixture, args: readonly string[], overrides: Partial<OwnerChannelInput> = {}): OwnerChannelInput {
	return {
		args,
		passwd: f.passwd,
		env: { CREDENTIALS_DIRECTORY: f.credentials, STATE_DIRECTORY: f.state, PATH: process.env.PATH },
		uid: UID,
		rootUid: UID,
		run: recording([]),
		unitFolder: f.units,
		tokenFile: f.tokenFile,
		entryFolder: f.entryFolder,
		copyFolder: f.copies,
		stateFolder: f.state,
		stdin: async () => "",
		now: () => NOW,
		...overrides,
	};
}

const run = (f: Fixture, overrides: Partial<OwnerChannelInput> = {}) => runOwnerChannel(input(f, ["run"], overrides));

/**
 * The final line of the tool's run `ran` (T-02), read as every caller of Limen reads it, which checks its class against
 * the exit code; a failure without one fails the test.
 */
const ended = (ran: SeatOutcome): Outcome => readOutcome({ status: ran.code, stdout: ran.stdout, stderr: ran.stderr });

/** The last line of the failure's message of the run `ran`, which ends with the step that sets it right. */
const lastLine = (ran: SeatOutcome): string | undefined =>
	outputText({ status: ran.code, stdout: ran.stdout, stderr: ran.stderr }).trimEnd().split("\n").at(-1);

/** How many commits the tests made, so each job and commit has a name of its own. */
let made = 0;

/** A commit of `files` on the checked-out branch of `checkout`, an empty one for none; its id. */
async function commitFiles(
	checkout: string,
	files: Readonly<Record<string, string>>,
	message: string,
): Promise<string> {
	for (const [path, text] of Object.entries(files)) {
		await mkdir(dirname(join(checkout, path)), { recursive: true });
		await writeFile(join(checkout, path), text);
		git(checkout, "add", path);
	}
	git(checkout, "commit", "-q", "--allow-empty", "-m", message);
	return git(checkout, "rev-parse", "HEAD");
}

/** A job's branch merged in the agents' checkout as `limen land` merges one: the job's id and its marker, unwritten. */
async function mergeJob(
	project: Project,
	files: Readonly<Record<string, string>>,
): Promise<{ readonly id: string; readonly landed: Landed }> {
	made += 1;
	const branch = `limen/job-${made}`;
	const from = git(project.checkout, "rev-parse", "HEAD");
	git(project.checkout, "checkout", "-q", "-b", branch);
	await commitFiles(project.checkout, files, `job ${made}`);
	git(project.checkout, "checkout", "-q", "main");
	git(project.checkout, "merge", "-q", "--no-edit", branch);
	const sha = git(project.checkout, "rev-parse", "HEAD");
	return { id: `2026-12-02-job-${made}`, landed: { sha, from, at: NOW.toISOString() } };
}

/** A land in the agents' checkout as `limen land` makes one: a job's branch merged, and its record's marker. */
async function land(project: Project, files: Readonly<Record<string, string>>): Promise<string> {
	const { id, landed } = await mergeJob(project, files);
	await writeRecord(join(project.checkout, ".limen", "jobs", id), { state: "done", landed });
	return landed.sha;
}

/** The project's only fixture project. */
const only = (f: Fixture): Project => {
	const [project] = f.projects;
	assert.ok(project);
	return project;
};
const githubMain = (project: Project) => git(project.remote, "rev-parse", "main");
const layoutOf = (f: Fixture, project: Project) => copyLayout(project.checkout, f.copies);

test("a run publishes a land on GitHub's main and writes the copy of its tree and the state beside it", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const sha = await land(project, { "src/a.ts": "export const a = 1;\n" });
	const ran = await run(f);
	assert.equal(ran.code, 0, ran.stderr);
	const layout = layoutOf(f, project);
	assert.deepEqual(
		[
			githubMain(project),
			await readlink(layout.link),
			await readFile(join(layout.link, "src/a.ts"), "utf8"),
			await readCopyState(layout.state),
		],
		[
			sha,
			treeName(layout, sha),
			"export const a = 1;\n",
			{ version: 1, project: project.name, sha, blocked: null, failures: null },
		],
	);
	assert.ok(ran.stdout.includes(`main of ${project.name}: published ${sha.slice(0, 12)} on main`), ran.stdout);
});

test("a second run with nothing new pushes nothing and changes neither the copy nor the state", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	await land(project, { "src/a.ts": "a\n" });
	assert.equal((await run(f)).code, 0);
	const layout = layoutOf(f, project);
	const before = [
		await readlink(layout.link),
		await readFile(layout.state, "utf8"),
		(await lstat(layout.state)).mtimeMs,
	];
	const calls: Call[] = [];
	const again = await run(f, { run: recording(calls) });
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual(
		[await readlink(layout.link), await readFile(layout.state, "utf8"), (await lstat(layout.state)).mtimeMs],
		before,
	);
	assert.deepEqual(
		calls.filter(({ argv }) => argv.includes("push") || argv.includes("checkout-index")),
		[],
	);
});

// A-006, z. 14: an uncovered commit is never published, and the commits after it wait with it.
test("an uncovered commit stops publication at the commit before it, records the block, and is no failure", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const covered = await land(project, { "src/a.ts": "a\n" });
	const hand = await commitFiles(project.checkout, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	await land(project, { "src/b.ts": "b\n" });
	const ran = await run(f);
	assert.equal(ran.code, 0, ran.stderr);
	const layout = layoutOf(f, project);
	assert.deepEqual(
		[githubMain(project), await readlink(layout.link), (await readCopyState(layout.state))?.blocked],
		[covered, treeName(layout, covered), { sha: hand, reason: "uncovered", since: NOW.toISOString(), runs: 1 }],
	);
});

test("a block keeps its first time while the same commit holds, at a later run", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const hand = await commitFiles(project.checkout, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	assert.equal((await run(f)).code, 0);
	const later = await run(f, { now: () => new Date(NOW.getTime() + 60_000) });
	assert.equal(later.code, 0, later.stderr);
	const blocked = (await readCopyState(layoutOf(f, project).state))?.blocked;
	assert.deepEqual([blocked?.sha, blocked?.reason, blocked?.since], [hand, "uncovered", NOW.toISOString()]);
});

// R-055, Decision 14 (F3): the alerts ring a block once a second run still finds it, so a land that one run met
// between its merge and its marker write raises no alarm.
test("a block counts the runs that found the same commit held for the same reason", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	await commitFiles(project.checkout, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	const counts: unknown[] = [];
	for (const minute of [0, 1]) {
		const ran = await run(f, { now: () => new Date(NOW.getTime() + minute * 60_000) });
		assert.equal(ran.code, 0, ran.stderr);
		counts.push((await readCopyState(layoutOf(f, project).state))?.blocked?.runs);
	}
	assert.deepEqual(counts, [1, 2]);
});

// R-055, Decision 14 (F3): markers read before the fetch would miss a land that wrote its marker meanwhile, and
// hold the land's commits as uncovered.
test("a run reads the land markers after it fetched the agents' main, so a marker written during that fetch publishes its land", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const { id, landed } = await mergeJob(project, { "src/a.ts": "a\n" });
	const pending = join(f.dir, "pending", id);
	await writeRecord(pending, { state: "done", landed });
	const marking = (argv: readonly [string, ...string[]], options?: RunOptions): Ran => {
		const ran = runProgram(argv, options);
		if (argv.includes("fetch") && argv.includes(project.checkout) && existsSync(pending)) {
			renameSync(pending, join(project.checkout, ".limen", "jobs", id));
		}
		return ran;
	};
	const ran = await run(f, { run: marking });
	assert.equal(ran.code, 0, ran.stderr);
	assert.equal(githubMain(project), landed.sha);
});

/** A runner that fails each fetch from `remote`, as an unreachable GitHub does, and runs every other call. */
const failingFetch = (calls: Call[], remote: string) =>
	recording(calls, (argv) =>
		argv.includes("fetch") && argv.includes(remote)
			? { status: 128, stdout: "", stderr: "fatal: unable to access the remote: timed out\n" }
			: undefined,
	);

// T-02: a run of one project's failures counts in its state file; the other projects still publish.
test("a failed fetch counts a failed run in the project's state and exits 4, while the next project still publishes", async (t) => {
	const f = await fixture(t, ["ledger", "synchronizer"]);
	const [ledger, synchronizer] = f.projects;
	assert.ok(ledger && synchronizer);
	const sha = await land(synchronizer, { "src/s.ts": "s\n" });
	const failed = await run(f, { run: failingFetch([], ledger.remote) });
	const later = await run(f, { run: failingFetch([], ledger.remote), now: () => new Date(NOW.getTime() + 60_000) });
	assert.deepEqual(
		[failed.code, ended(failed).code, later.code, ended(later).code],
		[4, "RUN_INCOMPLETE", 4, "RUN_INCOMPLETE"],
		failed.stderr,
	);
	assert.match(later.stderr, /cannot publish main of ledger, 2 failed runs in a row since 2026-12-02T10:00:00.000Z/);
	assert.deepEqual(
		[(await readCopyState(layoutOf(f, ledger).state))?.failures, githubMain(synchronizer)],
		[
			{ runs: 2, since: NOW.toISOString(), last: "git fetch failed: fatal: unable to access the remote: timed out" },
			sha,
		],
	);
});

test("a run that publishes again after failed runs ends their count", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const failed = await run(f, { run: failingFetch([], project.remote) });
	assert.deepEqual([failed.code, ended(failed).code], [4, "RUN_INCOMPLETE"], failed.stderr);
	const ran = await run(f);
	assert.equal(ran.code, 0, ran.stderr);
	assert.equal((await readCopyState(layoutOf(f, project).state))?.failures, null);
});

/**
 * Sets the remote of the fixture's only project in its entry to the GitHub address `address`, and gives a runner that
 * answers each call naming that address as an unreachable GitHub does and runs every other call, so no test reaches
 * the network; the run then fails its publication, after the repository file.
 */
async function githubRemote(f: Fixture, address: string) {
	await writeFile(join(f.credentials, `owner_${only(f).name}.remote`), `${address}\n`);
	return recording([], (argv) =>
		argv.includes(address)
			? { status: 128, stdout: "", stderr: "fatal: unable to access GitHub: the tests' runner\n" }
			: undefined,
	);
}

/** The path of the repository file of the fixture's only project, `<id>.repository` beside its state file. */
const repositoryPath = (f: Fixture) => layoutOf(f, only(f)).state.replace(/\.state$/, ".repository");

/** The repository file of the fixture's only project, as JSON text, and its mode. */
async function repositoryFileOf(f: Fixture): Promise<readonly [string, number]> {
	const path = repositoryPath(f);
	return [await readFile(path, "utf8"), (await lstat(path)).mode & 0o777];
}

// R-122 Change 1, Decision 4: the repository whose check runs the seat sweep reads comes from root's entry alone.
test("R-122: a run writes the repository file of its entry's GitHub address beside the copy, mode 0644, whatever the publication does", async (t) => {
	const f = await fixture(t);
	const runner = await githubRemote(f, "https://github.com/example/synchronizer.git");
	const ran = await run(f, { run: runner });
	assert.deepEqual(
		[ran.code, ended(ran).code, await repositoryFileOf(f)],
		[
			4,
			"RUN_INCOMPLETE",
			[
				`${JSON.stringify({ version: 1, project: "synchronizer", repository: "example/synchronizer" }, null, "\t")}\n`,
				0o644,
			],
		],
	);
});

test("R-122: a run writes the repository file again once the entry's remote names another repository", async (t) => {
	const f = await fixture(t);
	await run(f, { run: await githubRemote(f, "https://github.com/example/synchronizer.git") });
	await run(f, { run: await githubRemote(f, "https://github.com/example/synchronizer-moved") });
	const [text] = await repositoryFileOf(f);
	assert.equal(
		text,
		`${JSON.stringify({ version: 1, project: "synchronizer", repository: "example/synchronizer-moved" }, null, "\t")}\n`,
	);
});

test("R-122: a run whose entry's remote is no GitHub address writes no repository file and says so", async (t) => {
	const f = await fixture(t);
	const ran = await run(f);
	assert.deepEqual(
		[
			ran.code,
			existsSync(repositoryPath(f)),
			ran.stdout.includes(
				"main of synchronizer: no repository file, since its remote is no https://github.com/<owner>/<name> address",
			),
		],
		[0, false, true],
	);
});

/** The names of the trees beside the project's link, in its folder of copies. */
const trees = async (f: Fixture, project: Project) =>
	(await readdir(f.copies)).filter((name) => name.startsWith(`.${layoutOf(f, project).id}-`)).sort();

test("the copy's swap keeps the previous tree for a reader that resolved the old link, and removes older trees", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const layout = layoutOf(f, project);
	const first = await land(project, { "src/a.ts": "first\n" });
	assert.equal((await run(f)).code, 0);
	const second = await land(project, { "src/a.ts": "second\n" });
	assert.equal((await run(f)).code, 0);
	const kept = [await trees(f, project), await readFile(join(f.copies, treeName(layout, first), "src/a.ts"), "utf8")];
	const third = await land(project, { "src/a.ts": "third\n" });
	assert.equal((await run(f)).code, 0);
	assert.deepEqual(
		[kept, await trees(f, project), await readFile(join(layout.link, "src/a.ts"), "utf8")],
		[
			[[treeName(layout, first), treeName(layout, second)].sort(), "first\n"],
			[treeName(layout, second), treeName(layout, third)].sort(),
			"third\n",
		],
	);
});

// R-133 Decision 12 F5: a link whose tree is gone is a missing copy to the prompts, whose refusal names this service's
// run as the remedy, so a run writes the tree again though the link already names main's tip.
test("a run whose copy's link names main's tip but whose tree is gone writes the tree again", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const sha = await land(project, { "src/a.ts": "kept\n" });
	assert.equal((await run(f)).code, 0);
	const layout = layoutOf(f, project);
	await rm(join(f.copies, treeName(layout, sha)), { recursive: true, force: true });
	const again = await run(f);
	assert.equal(again.code, 0, again.stderr);
	const file = join(layout.link, "src/a.ts");
	assert.deepEqual(
		[await readlink(layout.link), existsSync(file) && (await readFile(file, "utf8"))],
		[treeName(layout, sha), "kept\n"],
	);
});

/** Each entry below `folder`, with its permission bits, a link's own. */
async function modes(folder: string): Promise<ReadonlyArray<readonly [string, number]>> {
	const found: [string, number][] = [];
	for (const name of await readdir(folder, { recursive: true })) {
		const info = await lstat(join(folder, name));
		if (!info.isSymbolicLink()) {
			found.push([name, info.mode & 0o777]);
		}
	}
	return found;
}

// D-181 (2): the agents' account reads the copy and writes none of it, whatever umask the run started with.
test("no entry of the copy is writable by group or others, though the run starts with umask 0002", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const sha = await land(project, { "src/a.ts": "a\n", "bin/tool": "#!/bin/sh\n", "docs/deep/note.md": "note\n" });
	const earlier = process.umask(0o002);
	t.after(() => process.umask(earlier));
	assert.equal((await run(f)).code, 0);
	const tree = join(f.copies, treeName(layoutOf(f, project), sha));
	const found = await modes(tree);
	assert.ok(found.length >= 5, JSON.stringify(found));
	assert.deepEqual(
		found.filter(([, mode]) => (mode & 0o022) !== 0),
		[],
	);
});

// R-055, Decision 3: `git archive` honours export-ignore of the published tree, the index tools do not.
test("an export-ignore attribute of the published tree leaves no file out of the copy", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	await land(project, { ".gitattributes": "CLAUDE.md export-ignore\n*.md export-ignore\n", "notes.md": "kept\n" });
	assert.equal((await run(f)).code, 0);
	assert.equal(await readFile(join(layoutOf(f, project).link, "notes.md"), "utf8"), "kept\n");
});

// Decision 12 (4): the token reaches git only through the helper, which reads the service's credential.
test("the token appears in no argument and no environment of any program a run starts", async (t) => {
	const f = await fixture(t);
	await land(only(f), { "src/a.ts": "a\n" });
	const calls: Call[] = [];
	assert.equal((await run(f, { run: recording(calls) })).code, 0);
	const pushed = calls.find(({ argv }) => argv.includes("push"));
	const words = calls.flatMap(({ argv, options }) => [...argv, ...Object.values(options?.env ?? {})]);
	assert.deepEqual(
		[
			words.filter((word) => word?.includes(TOKEN)),
			pushed?.argv.includes("credential.helper=/usr/bin/node /opt/limen/seat/owner-channel.ts credential"),
		],
		[[], true],
	);
});

// R-055, Decision 14 (F4): upload-pack runs in the agents' checkout and reads its configuration, so the local fetch
// gets neither the folder of the service's credentials nor the helper that reads the token there.
test("the fetch from the agents' checkout runs with no CREDENTIALS_DIRECTORY and no credential helper", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const calls: Call[] = [];
	const ran = await run(f, { run: recording(calls) });
	assert.equal(ran.code, 0, ran.stderr);
	const local = calls.filter(({ argv }) => argv.includes("fetch") && argv.includes(project.checkout));
	assert.deepEqual(
		local.map(({ argv, options }) => [
			Object.hasOwn(options?.env ?? {}, "CREDENTIALS_DIRECTORY"),
			argv.some((word) => word.startsWith("credential.helper")),
		]),
		[[false, false]],
	);
});

/** The gc a run starts in a project's clone: in the foreground, so the oneshot service leaves no detached process. */
const GC = ["-c", "gc.autoDetach=false", "gc", "--auto", "--quiet"];

// R-055, Decision 14 (F5): the fetches pass --no-auto-gc, since a gc git detaches would outlive the oneshot service,
// so without a gc of the run's own the clones' loose objects pile up.
test("right after each project's fetches a run starts a gc of that project's clone in the foreground", async (t) => {
	const f = await fixture(t, ["ledger", "synchronizer"]);
	const calls: Call[] = [];
	const ran = await run(f, { run: recording(calls) });
	assert.equal(ran.code, 0, ran.stderr);
	const afterFetches = f.projects.map(({ name }) => {
		const ofClone = calls.filter(({ argv }) => argv[1] === `--git-dir=${join(f.state, `${name}.git`)}`);
		const fetched = ofClone.findLastIndex(({ argv }) => argv.includes("fetch"));
		return ofClone[fetched + 1]?.argv.slice(2);
	});
	assert.deepEqual(afterFetches, [GC, GC]);
});

test("the credential helper answers GitHub's HTTPS request with the token of the service's credential, and nothing else", async (t) => {
	const f = await fixture(t);
	const asked = (stdin: string, operation = "get") =>
		runOwnerChannel(input(f, ["credential", operation], { stdin: async () => stdin }));
	const github = await asked("protocol=https\nhost=github.com\n\n");
	const other = await asked("protocol=https\nhost=example.test\n\n");
	const stored = await asked("protocol=https\nhost=github.com\nusername=x\npassword=y\n\n", "store");
	assert.deepEqual(
		[github, other.stdout, stored.stdout],
		[{ code: 0, stdout: `username=x-access-token\npassword=${TOKEN}\n`, stderr: "" }, "", ""],
	);
});

// D-117 (3): the registry only names a registered project that has no entry.
test("a registered project with no entry is named in the run's output and never published", async (t) => {
	const f = await fixture(t);
	const stray = join(f.dir, "agents", "stray");
	await mkdir(join(stray, ".limen"), { recursive: true });
	await writeFile(f.registry, `${only(f).checkout}\n${stray}\n`);
	const ran = await run(f);
	assert.equal(ran.code, 0, ran.stderr);
	assert.ok(
		ran.stdout
			.split("\n")
			.includes(`main of ${stray}: registered, but no entry (owner_<project>.checkout and .remote)`),
		ran.stdout,
	);
});

/** The lines of the output `text` that start with `start`. */
const linesFrom = (text: string, start: string) => text.split("\n").filter((line) => line.startsWith(start));

/** Node's words of a read of a folder: Node 24, the lowest Node that engines names, ends them at `read` (A-123). */
const FOLDER_READ = "EISDIR: illegal operation on a directory, read";

/**
 * `text` with Node 26's words of a read of the folder `path`, which name the path after `read`, in Node 24's, which do
 * not, so a line compares equal on every Node that engines names and on no other words (A-123).
 */
const inNode24Words = (text: string, path: string) => text.replace(`${FOLDER_READ} '${path}'`, FOLDER_READ);

/**
 * A registered root of the fixture whose `.limen` is a link to itself, whose every stat fails with ELOOP, for every
 * account, root's included; its path.
 */
async function loopRoot(f: Fixture): Promise<string> {
	const loop = join(f.dir, "agents", "loop");
	await mkdir(loop);
	await symlink(".limen", join(loop, ".limen"));
	await writeFile(f.registry, `${only(f).checkout}\n${loop}\n`);
	return loop;
}

// R-249 review round 1, finding 2 (T-01): the run dropped a registry it could not read with no word.
test("a registry the owner channel's run cannot read is named in its output with the read's reason", async (t) => {
	const f = await fixture(t);
	await rm(f.registry);
	await mkdir(f.registry);
	const ran = await run(f);
	const lines = linesFrom(ran.stdout, `cannot read the registry ${f.registry}: `);
	assert.deepEqual(
		[ran.code, lines.map((line) => inNode24Words(line, f.registry))],
		[0, [`cannot read the registry ${f.registry}: ${FOLDER_READ}; a project of it with no entry is not named`]],
		ran.stderr,
	);
});

// R-249 review round 1, finding 2 (T-01): the run dropped a registered root it could not read with no word.
test("a registered root whose .limen the owner channel's run cannot read is named in its output with the read's reason", async (t) => {
	const f = await fixture(t);
	const loop = await loopRoot(f);
	const ran = await run(f);
	const [line, ...more] = linesFrom(ran.stdout, `main of ${loop}: `);
	assert.deepEqual(
		[ran.code, line?.split(": ELOOP")[0], more],
		[
			0,
			`main of ${loop}: registered with no entry, but cannot read ${join(loop, ".limen")}, so whether it is a project is unknown`,
			[],
		],
		ran.stdout,
	);
});

// R-249, T-02: a failure of the publication that is no ChannelFailure is a bug of the tool, never one project's problem.
test("INTERNAL: an error of a project's publication that is no failure of its run, a bug, ends the run as an internal error, exit 5", async (t) => {
	const f = await fixture(t);
	const runner = recording([], (argv) => {
		if (argv.includes("fetch")) {
			throw new TypeError("a bug of the publication");
		}
		return undefined;
	});
	const ran = await run(f, { run: runner });
	assert.deepEqual(
		[ran.code, ended(ran), ran.stderr.startsWith("internal error: TypeError: a bug of the publication\n")],
		[5, { class: "internal", code: "INTERNAL", next: null }, true],
		ran.stderr,
	);
});

// R-156: the block names the published commit, which the agents' main left and its repair returns to.
test("a diverged agents' main holds publication with the reason diverged at the published commit and is no failure", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const base = githubMain(project);
	git(project.checkout, "commit", "-q", "--amend", "-m", "the first commit, rewritten");
	const ran = await run(f);
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(
		[githubMain(project), (await readCopyState(layoutOf(f, project).state))?.blocked],
		[base, { sha: base, reason: "diverged", since: NOW.toISOString(), runs: 1 }],
	);
});

// R-156: before, the block named the agents' tip, so each commit on a diverged main started a block that rang again.
test("a new commit on a diverged agents' main keeps the block and its first time, and counts one more run", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const base = githubMain(project);
	git(project.checkout, "commit", "-q", "--amend", "-m", "the first commit, rewritten");
	assert.equal((await run(f)).code, 0);
	await commitFiles(project.checkout, { "src/later.ts": "later\n" }, "a later commit on the diverged main");
	const ran = await run(f, { now: () => new Date(NOW.getTime() + 60_000) });
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual((await readCopyState(layoutOf(f, project).state))?.blocked, {
		sha: base,
		reason: "diverged",
		since: NOW.toISOString(),
		runs: 2,
	});
});

test("a run without its credentials folder exits 4 naming CREDENTIALS_DIRECTORY and starts no program", async (t) => {
	const f = await fixture(t);
	const calls: Call[] = [];
	const ran = await run(f, { env: { STATE_DIRECTORY: f.state }, run: recording(calls) });
	assert.deepEqual([ran.code, ended(ran).code, calls], [4, "NOT_IN_SERVICE", []], ran.stderr);
	assert.match(ran.stderr, /CREDENTIALS_DIRECTORY is not set/);
});

test("command exits 2 on an empty and an unknown action, naming the known ones and the code of each, and runs nothing", async (t) => {
	const f = await fixture(t);
	const calls: Call[] = [];
	const asked = (words: string | undefined) =>
		runOwnerChannel(
			input(f, ["command"], {
				env: words === undefined ? {} : { SSH_ORIGINAL_COMMAND: words },
				run: recording(calls),
			}),
		);
	const [empty, unknown] = [await asked(undefined), await asked("rm -rf /")];
	assert.deepEqual(
		[empty.code, ended(empty).code, unknown.code, ended(unknown).code, calls],
		[2, "BAD_ARGUMENT", 2, "UNKNOWN_COMMAND", []],
	);
	const known = "hold, land-owner, round, abandon";
	assert.match(
		empty.stderr,
		new RegExp(`^the owner channel was asked no action; its actions: ${known}; ask for one: ${known}$`, "m"),
	);
	const named = `^the owner channel was asked the unknown action "rm"; its actions: ${known}; ask for one: ${known}$`;
	assert.match(unknown.stderr, new RegExp(named, "m"));
});

/** The forced command asked `words` over ssh, as the account's key runs it: no service folder in its environment. */
const forced = (f: Fixture, words: string, overrides: Partial<OwnerChannelInput> = {}) =>
	runOwnerChannel(input(f, ["command"], { env: { SSH_ORIGINAL_COMMAND: words }, ...overrides }));

/** A project whose publication a hand commit holds after one run: the hand commit and the path of its hold record. */
async function heldByHand(f: Fixture): Promise<{ readonly hand: string; readonly record: string }> {
	const project = only(f);
	const hand = await commitFiles(project.checkout, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	assert.equal((await run(f)).code, 0);
	return { hand, record: layoutOf(f, project).state.replace(/\.state$/, ".hold") };
}

// T-22 (1), R-134 Change 1: the owner channel only records the hold where the agents' account reads it.
test("hold writes the hold record beside the state file with the blocked commit's full id, and names the held branch", async (t) => {
	const f = await fixture(t);
	const { hand, record } = await heldByHand(f);
	const held = await forced(f, `hold synchronizer ${hand.slice(0, 12)}`);
	assert.equal(held.code, 0, held.stderr);
	assert.deepEqual(JSON.parse(await readFile(record, "utf8")), {
		version: 1,
		project: "synchronizer",
		sha: hand,
		at: NOW.toISOString(),
	});
	assert.ok(held.stdout.includes(`onto limen/held/${hand.slice(0, 12)}`), held.stdout);
});

test("the hold record is mode 0644 though the forced command starts with umask 0002", async (t) => {
	const f = await fixture(t);
	const { hand, record } = await heldByHand(f);
	const mask = process.umask(0o002);
	try {
		assert.equal((await forced(f, `hold synchronizer ${hand}`)).code, 0);
	} finally {
		process.umask(mask);
	}
	assert.equal((await lstat(record)).mode & 0o777, 0o644);
});

// T-28 (3): run again, the action changes nothing.
test("hold of the commit already held exits 0 and leaves the hold record byte for byte", async (t) => {
	const f = await fixture(t);
	const { hand, record } = await heldByHand(f);
	assert.equal((await forced(f, `hold synchronizer ${hand}`)).code, 0);
	const before = [await readFile(record, "utf8"), (await lstat(record)).mtimeMs];
	const again = await forced(f, `hold synchronizer ${hand.slice(0, 12)}`, {
		now: () => new Date(NOW.getTime() + 60_000),
	});
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual([await readFile(record, "utf8"), (await lstat(record)).mtimeMs], before);
});

// R-134 Decision 6: one hold record per project, and the commit that holds publication now is the one to hold.
test("hold of another blocked commit replaces the hold record with that commit", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const { hand, record } = await heldByHand(f);
	assert.equal((await forced(f, `hold synchronizer ${hand}`)).code, 0);
	// The first hand commit goes aside, as the hold step moves it, and a second one holds publication at the next run.
	git(project.checkout, "reset", "-q", "--hard", "HEAD~1");
	const second = await commitFiles(project.checkout, { "src/again.ts": "by hand again\n" }, "another hand commit");
	assert.equal((await run(f)).code, 0);
	const later = new Date(NOW.getTime() + 60_000);
	const held = await forced(f, `hold synchronizer ${second.slice(0, 12)}`, { now: () => later });
	assert.equal(held.code, 0, held.stderr);
	assert.deepEqual(JSON.parse(await readFile(record, "utf8")), {
		version: 1,
		project: "synchronizer",
		sha: second,
		at: later.toISOString(),
	});
});

// R-134 Decision 1: the action takes only the commit that holds publication, so a mistyped one moves nothing aside.
test("COMMIT_NOT_BLOCKING: hold refuses with exit 1 and writes nothing for a commit the state does not name as blocked, and names the hold of the one it names", async (t) => {
	const f = await fixture(t);
	const { hand, record } = await heldByHand(f);
	const other = await forced(f, "hold synchronizer 0123456789ab");
	assert.deepEqual(
		[other.code, ended(other).code, existsSync(record)],
		[1, "COMMIT_NOT_BLOCKING", false],
		other.stderr,
	);
	assert.match(
		other.stderr,
		new RegExp(`^refused: 0123456789ab is not ${hand.slice(0, 12)}, the commit that holds`, "m"),
	);
	assert.equal(lastLine(other)?.endsWith(`; run hold synchronizer ${hand.slice(0, 12)}`), true, other.stderr);
});

// R-134 Change 1: a commit is named by 12 to 40 hex digits, so a shorter prefix of the blocked commit is refused too.
test("COMMIT_ID_FORM: hold refuses with exit 1 and writes nothing for a prefix of the blocked commit shorter than 12 hex digits", async (t) => {
	const f = await fixture(t);
	const { hand, record } = await heldByHand(f);
	const short = await forced(f, `hold synchronizer ${hand.slice(0, 11)}`);
	assert.deepEqual([short.code, ended(short).code, existsSync(record)], [1, "COMMIT_ID_FORM", false], short.stderr);
	assert.match(
		short.stderr,
		new RegExp(
			`^refused: ${hand.slice(0, 11)} is no commit of 12 to 40 hex digits; usage: hold <project> <commit>$`,
			"m",
		),
	);
});

// R-134 Decision 1: a diverged main is a person's matter, which a hold would not mend; R-156: the next names the
// repair of the seat's manual, and the block names the published commit.
test("hold refuses with exit 1 and writes nothing for a diverged block, and names the repair of a diverged main", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	await land(project, { "src/a.ts": "a\n" });
	assert.equal((await run(f)).code, 0);
	const published = githubMain(project);
	git(project.checkout, "reset", "-q", "--hard", "HEAD~1");
	await commitFiles(project.checkout, { "src/r.ts": "rewritten\n" }, "a rewritten main");
	assert.equal((await run(f)).code, 0);
	const refused = await forced(f, `hold synchronizer ${published}`);
	assert.deepEqual(
		[refused.code, ended(refused).code, existsSync(layoutOf(f, project).state.replace(/\.state$/, ".hold"))],
		[1, "MAIN_DIVERGED", false],
		refused.stderr,
	);
	assert.match(
		refused.stderr,
		/\(diverged\), which a hold does not mend; repair the agents' main as docs\/seat\/README\.md → The owner channel → Repair of a diverged main says$/m,
	);
});

// R-134 Decision 6: under ssh the action reads no entry of root's, so it finds the project by its state file's name.
test("PROJECT_NOT_FOUND: hold refuses with exit 1 a project no state file names, and names the projects there", async (t) => {
	const f = await fixture(t);
	await heldByHand(f);
	const refused = await forced(f, "hold ledger 0123456789ab");
	assert.deepEqual([refused.code, ended(refused).code], [1, "PROJECT_NOT_FOUND"], refused.stderr);
	assert.match(
		refused.stderr,
		/names the project ledger; the projects there: synchronizer; name one of them: hold <project> <commit>$/m,
	);
});

/** A project with its state file after one run, and the path of its escalation record of `id` (R-178 Change 6). */
async function escalatable(f: Fixture, id = "Q-003"): Promise<string> {
	assert.equal((await run(f)).code, 0);
	return join(layoutOf(f, only(f)).state.replace(/\.state$/, ".escalation"), id);
}

// A-015 L3, R-178 Decision (2): the owner channel only records the owner's resolution where the agents' account reads
// it, with mode 0644 whatever umask the session has.
test("round writes the escalation record beside the state file with the project, the question, the action and the time, mode 0644", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	const mask = process.umask(0o002);
	let ran: Awaited<ReturnType<typeof forced>>;
	try {
		ran = await forced(f, "round synchronizer Q-003");
	} finally {
		process.umask(mask);
	}
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(
		[JSON.parse(await readFile(record, "utf8")), (await lstat(record)).mode & 0o777, ran.stdout.includes("Q-003")],
		[{ version: 1, project: "synchronizer", question: "Q-003", action: "round", at: NOW.toISOString() }, 0o644, true],
	);
});

test("abandon writes the escalation record beside the state file with the action abandon", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	const ran = await forced(f, "abandon synchronizer Q-003");
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(JSON.parse(await readFile(record, "utf8")), {
		version: 1,
		project: "synchronizer",
		question: "Q-003",
		action: "abandon",
		at: NOW.toISOString(),
	});
});

// T-28 (3): run again, the action changes nothing.
test("round of a question recorded with round already exits 0 and leaves the escalation record byte for byte", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	assert.equal((await forced(f, "round synchronizer Q-003")).code, 0);
	const before = [await readFile(record, "utf8"), (await lstat(record)).mtimeMs];
	const again = await forced(f, "round synchronizer Q-003", { now: () => new Date(NOW.getTime() + 60_000) });
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual([await readFile(record, "utf8"), (await lstat(record)).mtimeMs], before);
});

// R-178 Change 6: one file per question, so one owner action resolves one escalation.
test("abandon of a question recorded with round refuses with exit 1 and leaves the escalation record byte for byte", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	assert.equal((await forced(f, "round synchronizer Q-003")).code, 0);
	const before = await readFile(record, "utf8");
	const other = await forced(f, "abandon synchronizer Q-003");
	assert.deepEqual(
		[other.code, ended(other).code, await readFile(record, "utf8")],
		[1, "QUESTION_CLOSED", before],
		other.stderr,
	);
	assert.match(other.stderr, /^refused: Q-003 of synchronizer is recorded with round already/m);
});

// R-178 review round 1 (3): two actions on one question at the same moment both find no record, and only the first
// writes; the other answers from the record that won. The action asks the time after its check and before its write,
// so the round of this test lands between the two.
test("abandon whose question a round recorded after its check refuses with exit 1 and leaves the round's record byte for byte", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	const won = `${JSON.stringify({ version: 1, project: "synchronizer", question: "Q-003", action: "round", at: NOW.toISOString() })}\n`;
	const now = () => {
		if (!existsSync(record)) {
			mkdirSync(dirname(record), { recursive: true });
			writeFileSync(record, won, { mode: 0o644 });
		}
		return NOW;
	};
	const other = await forced(f, "abandon synchronizer Q-003", { now });
	assert.deepEqual(
		[other.code, ended(other).code, await readFile(record, "utf8"), await readdir(dirname(record))],
		[1, "QUESTION_CLOSED", won, ["Q-003"]],
		other.stderr,
	);
	assert.match(other.stderr, /^refused: Q-003 of synchronizer is recorded with round already/m);
});

// R-178 Decision (8): under ssh the action checks only the form of the question's number.
test("round refuses with exit 1 and writes nothing for a question number of another form", async (t) => {
	const f = await fixture(t);
	const record = await escalatable(f);
	const refused = await Promise.all(["Q-3", "q-003", "../Q-003"].map((id) => forced(f, `round synchronizer ${id}`)));
	assert.deepEqual(
		[refused.map((ran) => [ran.code, ended(ran).code]), existsSync(dirname(record))],
		[refused.map(() => [1, "QUESTION_ID_FORM"]), false],
	);
	assert.match(
		refused[0]?.stderr ?? "",
		/^refused: Q-3 is no question number such as Q-007; usage: round <project> <Q-NNN>$/m,
	);
});

// R-134 Change 2: the originals of a replay's commits must be in the clone when the rule judges their copies.
test("a run fetches the agents' held branches into the clone, and keeps one a person deleted since", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	const hand = await commitFiles(project.checkout, { "src/hand.ts": "by hand\n" }, "a hand commit on main");
	git(project.checkout, "branch", `limen/held/${hand.slice(0, 12)}`, hand);
	assert.equal((await run(f)).code, 0);
	git(project.checkout, "branch", "-D", `limen/held/${hand.slice(0, 12)}`);
	assert.equal((await run(f)).code, 0);
	const clone = join(f.state, `${project.name}.git`);
	assert.equal(git(f.state, `--git-dir=${clone}`, "rev-parse", `refs/owner/held/${hand.slice(0, 12)}`), hand);
});

// R-135 Change 2, Decision 5: the action land-owner judges a commit in the clone, as of the last run, with no fetch of
// its own, and a branch a job deleted since takes nothing from it.
test("a run fetches the agents' limen/owner branches into the clone's proposed refs, and keeps one a person deleted since", async (t) => {
	const f = await fixture(t);
	const project = only(f);
	git(project.checkout, "checkout", "-q", "-b", "limen/owner/limits");
	const change = await commitFiles(project.checkout, { ".agents/limen/limits.json": "{}\n" }, "an owner change");
	git(project.checkout, "checkout", "-q", "main");
	assert.equal((await run(f)).code, 0);
	git(project.checkout, "branch", "-D", "limen/owner/limits");
	assert.equal((await run(f)).code, 0);
	const clone = join(f.state, `${project.name}.git`);
	assert.equal(git(f.state, `--git-dir=${clone}`, "rev-parse", "refs/owner/proposed/limits"), change);
});

test("the entry point exits 2 and names the subcommands without one", async (t) => {
	const f = await fixture(t);
	const ran = await runOwnerChannel(input(f, []));
	assert.deepEqual([ran.code, ended(ran).code], [2, "BAD_ARGUMENT"], ran.stderr);
	assert.match(ran.stderr, /^no subcommand\nusage: node \/opt\/limen\/seat\/owner-channel\.ts run$/m);
});

/** A runner that records each program and answers each with success, the install's fake systemd and tools. */
function fakeRunner(answer: (argv: readonly string[]) => Ran = () => ({ status: 0, stdout: "", stderr: "" })) {
	const calls: string[] = [];
	const runner = (argv: readonly [string, ...string[]]): Ran => {
		calls.push(argv.join(" "));
		return answer(argv);
	};
	return { calls, runner };
}

/** Root's token file and entries folder for the fixture's projects, each of root's with its mode. */
async function rootFiles(f: Fixture): Promise<void> {
	await writeFile(f.tokenFile, `${TOKEN}\n`, { mode: 0o600 });
	await mkdir(f.entryFolder, { mode: 0o700 });
	for (const { name, checkout } of f.projects) {
		await writeFile(join(f.entryFolder, `${name}.checkout`), `${checkout}\n`, { mode: 0o600 });
		await writeFile(join(f.entryFolder, `${name}.remote`), `https://github.com/example/${name}.git\n`, {
			mode: 0o600,
		});
	}
}

const install = (f: Fixture, runner: OwnerChannelInput["run"], overrides: Partial<OwnerChannelInput> = {}) =>
	runOwnerChannel(input(f, ["install", "--account", ACCOUNT], { run: runner, ...overrides }));

/** Every folder above `path` but `/`. */
function above(path: string): string[] {
	const found: string[] = [];
	for (let folder = dirname(path); folder !== dirname(folder); folder = dirname(folder)) {
		found.push(folder);
	}
	return found;
}

test("install grants the account its read rights by ACL, makes the folder of the copies its own, writes and verifies the units, enables the timer and runs the service once", async (t) => {
	const f = await fixture(t);
	await rootFiles(f);
	const { checkout } = only(f);
	const { calls, runner } = fakeRunner();
	const ran = await install(f, runner);
	assert.equal(ran.code, 0, ran.stderr);
	const traverse = [...new Set([...above(checkout), checkout, join(checkout, ".limen"), ...above(f.registry)])].sort();
	const units = ownerChannelUnitFiles(ACCOUNT).map((unit) => join(f.units, unit.file));
	assert.deepEqual(calls.slice(5), [
		`setfacl -P -m u:${ACCOUNT}:--x ${traverse.join(" ")}`,
		`setfacl -P -R -m u:${ACCOUNT}:rX,d:u:${ACCOUNT}:rX ${join(checkout, ".git")} ${join(checkout, ".limen/jobs")}`,
		`setfacl -P -m u:${ACCOUNT}:r-- ${f.registry}`,
		`install -d -o root -g root -m 0755 ${f.dir}`,
		`install -d -o ${ACCOUNT_UID} -m 0755 ${f.copies}`,
		`systemd-analyze verify ${units.join(" ")}`,
		"systemctl daemon-reload",
		`systemctl enable --now ${OWNER_TIMER}`,
		`systemctl start ${OWNER_SERVICE}`,
	]);
	assert.ok(ran.stdout.includes(`${join(checkout, ".limen/archive")} does not exist yet`), ran.stdout);
	for (const unit of ownerChannelUnitFiles(ACCOUNT)) {
		assert.equal(await readFile(join(f.units, unit.file), "utf8"), unit.text);
	}
});

// R-249 review round 1, finding 2 (T-01): the install dropped a registry it could not read with no word.
test("install names a registry it cannot read in its output with the read's reason", async (t) => {
	const f = await fixture(t);
	await rootFiles(f);
	await rm(f.registry);
	await mkdir(f.registry);
	const ran = await install(f, fakeRunner().runner);
	const lines = linesFrom(ran.stdout, `cannot read the registry ${f.registry}: `);
	assert.deepEqual(
		[ran.code, lines.map((line) => inNode24Words(line, f.registry))],
		[0, [`cannot read the registry ${f.registry}: ${FOLDER_READ}; the account gets no read right on it`]],
		ran.stderr,
	);
});

// R-249 review round 1, finding 2 (T-01): the install read the registry's lines and dropped one it could not read.
test("install names a registered root whose .limen it cannot read in its output with the read's reason", async (t) => {
	const f = await fixture(t);
	await rootFiles(f);
	const loop = await loopRoot(f);
	const ran = await install(f, fakeRunner().runner);
	const [line, ...more] = linesFrom(ran.stdout, `cannot read ${join(loop, ".limen")}`);
	assert.deepEqual(
		[ran.code, line?.split(": ELOOP")[0], more],
		[0, `cannot read ${join(loop, ".limen")} of ${loop}, which the registry ${f.registry} names`, []],
		ran.stdout,
	);
});

test("install run again writes and verifies no unit, and grants, reloads, enables and runs as before", async (t) => {
	const f = await fixture(t);
	await rootFiles(f);
	assert.equal((await install(f, fakeRunner().runner)).code, 0);
	const { calls, runner } = fakeRunner();
	const again = await install(f, runner);
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual(
		[calls.some((call) => call.startsWith("systemd-analyze verify")), calls.at(-1)],
		[false, `systemctl start ${OWNER_SERVICE}`],
	);
	assert.ok(again.stdout.includes(`${OWNER_SERVICE} and ${OWNER_TIMER} unchanged in ${f.units}; reloaded`));
});

// R-055, Decision 15 (F8): a step that wrote another account's units or skipped the verification would still exit 0
// and end with the reload, so the test reads the unit files and every call.
test("units writes this version's units for the account, verifies them and reloads", async (t) => {
	const f = await fixture(t);
	const { calls, runner } = fakeRunner();
	const ran = await runOwnerChannel(input(f, ["units", "--account", ACCOUNT], { run: runner }));
	assert.equal(ran.code, 0, ran.stderr);
	const rendered = ownerChannelUnitFiles(ACCOUNT);
	const paths = rendered.map((unit) => join(f.units, unit.file));
	assert.deepEqual(
		[await Promise.all(paths.map((path) => readFile(path, "utf8"))), calls],
		[rendered.map((unit) => unit.text), [`systemd-analyze verify ${paths.join(" ")}`, "systemctl daemon-reload"]],
	);
});

test("NOT_ROOT: units refuses with exit 1 when it does not run as root", async (t) => {
	const f = await fixture(t);
	const refused = await runOwnerChannel(input(f, ["units", "--account", ACCOUNT], { uid: UID + 1 }));
	assert.deepEqual([refused.code, ended(refused).code], [1, "NOT_ROOT"], refused.stderr);
});

/**
 * The refusal of an install whose fixture `change` made wrong: exit 1, the code `code` of its final line, the message's
 * pattern, and no program run.
 */
async function refusedInstall(
	t: TestContext,
	change: (f: Fixture) => Promise<Partial<OwnerChannelInput> | undefined>,
	code: string,
	message: RegExp,
): Promise<void> {
	const f = await fixture(t);
	await rootFiles(f);
	const overrides = await change(f);
	const { calls, runner } = fakeRunner();
	const ran = await install(f, runner, overrides ?? {});
	assert.deepEqual([ran.code, ended(ran), calls], [1, { class: "refused", code, next: null }, []], ran.stderr);
	assert.match(ran.stderr, message);
}

test("NOT_ROOT: install refuses with exit 1 and runs nothing when it does not run as root, and ends with the final line", async (t) => {
	await refusedInstall(
		t,
		async () => ({ uid: UID + 1 }),
		"NOT_ROOT",
		/^refused: install writes units into .*, so it runs only as root; as root: node \/opt\/limen\/seat\/owner-channel\.ts install --account <account>$/m,
	);
});

test("ACCOUNT_MISSING: install refuses with exit 1 and runs nothing for an account that does not exist", async (t) => {
	await refusedInstall(
		t,
		async (f) => {
			await writeFile(f.passwd, `agents:x:${UID}:${UID}::${join(f.dir, "agents")}:/bin/sh\n`);
			return undefined;
		},
		"ACCOUNT_MISSING",
		/^refused: the account owner-test does not exist/m,
	);
});

// R-225 Decision 1: the read of a file the tools need is shared and throws Limen's error type, which the owner channel's
// entry ends with its message and its final line, not as an internal error.
test("PATH_UNREADABLE: install with a password file it cannot read exits 4 naming the file, with its final line, and runs nothing", async (t) => {
	const f = await fixture(t);
	await rootFiles(f);
	await rm(f.passwd);
	await mkdir(f.passwd);
	const { calls, runner } = fakeRunner();
	const ran = await install(f, runner);
	assert.equal(ran.code, 4, ran.stderr);
	const output = { status: ran.code, stdout: ran.stdout, stderr: ran.stderr };
	const message = outputText(output);
	assert.deepEqual(
		[
			readOutcome(output),
			message.startsWith(`cannot read ${f.passwd}: EISDIR`),
			message.endsWith(
				`; make ${f.passwd} readable, then run node /opt/limen/seat/owner-channel.ts install --account ${ACCOUNT}\n`,
			),
			calls,
		],
		[{ class: "environment", code: "PATH_UNREADABLE", next: null }, true, true, []],
		ran.stderr,
	);
});

test("ACCOUNT_NOT_OWN: install refuses with exit 1 and runs nothing for an account of uid 0", async (t) => {
	await refusedInstall(
		t,
		async (f) => {
			await writeFile(f.passwd, `${ACCOUNT}:x:0:0::/root:/bin/sh\n`);
			return undefined;
		},
		"ACCOUNT_NOT_OWN",
		/^refused: owner-test has uid 0, root's/m,
	);
});

// R-134 Decision 11: OpenSSH runs a forced command through the login shell, which nologin and false refuse.
test("LOGIN_SHELL_REFUSES: install refuses with exit 1 and runs nothing for an account whose login shell is nologin or false", async (t) => {
	for (const shell of ["/usr/sbin/nologin", "/bin/false"]) {
		await refusedInstall(
			t,
			async (f) => {
				await writeFile(f.passwd, `${ACCOUNT}:x:${ACCOUNT_UID}:${ACCOUNT_UID}::/nonexistent:${shell}\n`);
				return undefined;
			},
			"LOGIN_SHELL_REFUSES",
			new RegExp(`^refused: the login shell of owner-test is ${shell}, which refuses every command`, "m"),
		);
	}
});

// Decision 12 (6): an account that owns an entry's checkout is the agents', whose jobs would then hold the token.
test("ACCOUNT_NOT_OWN: install refuses with exit 1 and runs nothing for an account that owns an entry's checkout", async (t) => {
	await refusedInstall(
		t,
		async (f) => {
			await writeFile(f.passwd, `${ACCOUNT}:x:${UID}:${UID}::${join(f.dir, "agents")}:/bin/sh\n`);
			return undefined;
		},
		"ACCOUNT_NOT_OWN",
		/^refused: owner-test owns the checkout .*, so it is the agents' account/m,
	);
});

test("ROOT_FILE_UNSAFE: install refuses with exit 1 and runs nothing when the token file is missing or not mode 0600", async (t) => {
	await refusedInstall(
		t,
		async (f) => rm(f.tokenFile).then(() => undefined),
		"ROOT_FILE_UNSAFE",
		/^refused: the token file .* is missing; as root, write .* \(install -o root -g root -m 0600\), then /m,
	);
	await refusedInstall(
		t,
		async (f) => chmod(f.tokenFile, 0o644).then(() => undefined),
		"ROOT_FILE_UNSAFE",
		/^refused: the token file .* must be a regular file of root's with mode 0600; it is a file, root's, mode 0644; as root, write /m,
	);
});

test("install refuses with exit 1 and runs nothing for an entries folder that is not mode 0700, empty, or holds a remote off GitHub", async (t) => {
	await refusedInstall(
		t,
		async (f) => chmod(f.entryFolder, 0o755).then(() => undefined),
		"ROOT_FILE_UNSAFE",
		/^refused: the entries folder .* must be a folder of root's with mode 0700; it is a folder, root's, mode 0755; as root, make /m,
	);
	await refusedInstall(
		t,
		async (f) => {
			for (const name of await readdir(f.entryFolder)) {
				await rm(join(f.entryFolder, name));
			}
			return undefined;
		},
		"ENTRIES_INVALID",
		/^refused: .* holds no entry, so the owner channel would publish nothing; as root, write each project's /m,
	);
	await refusedInstall(
		t,
		async (f) => {
			await writeFile(join(f.entryFolder, "synchronizer.remote"), "https://example.test/synchronizer.git\n");
			return undefined;
		},
		"ENTRIES_INVALID",
		/^refused: the entry file .*synchronizer\.remote holds no address that starts with https:\/\/github\.com\/ on one line; as root, write each project's /m,
	);
});

// The owner channel's action `land-owner` end to end: the action after the channel's run, the seat sweep's owner step
// (src/runtime/owner-step.ts) that brings the commit into the agents' `main`, the next run that publishes it and its
// copy, each refusal of the action, and each of the three run again (D-182 (3), R-135).
const NAME = "synchronizer";
const LIMITS = ".agents/limen/limits.json";

/** The one project of the fixture, by its checkout and GitHub's bare repository, beside the fixture's folders. */
type OwnerStepFixture = Fixture & Project;

/**
 * The fixture of the project `synchronizer` alone, whose folder of the copies is the tests' LIMEN_COPY_ROOT and whose
 * Limen home is a folder of its own, which the seat sweep's owner step reads in this process.
 */
async function ownerStepFixture(t: TestContext): Promise<OwnerStepFixture> {
	const f = await fixture(t, [NAME]);
	withEnvironment(t, { LIMEN_COPY_ROOT: f.copies, LIMEN_HOME: join(f.dir, "limen-home") });
	return { ...f, ...only(f) };
}

/** One run of the owner channel's service, which exits 0, with a runner that records each program it starts. */
async function ranChannel(f: Fixture, calls: Call[] = []): Promise<void> {
	const ran = await run(f, { run: recording(calls) });
	assert.equal(ran.code, 0, ran.stderr);
}

/** The forced command's `land-owner synchronizer <commit>`, as ssh runs it: no service folder in its environment. */
const landOwner = (f: Fixture, commit: string) =>
	runOwnerChannel(
		input(f, ["command"], { env: { SSH_ORIGINAL_COMMAND: `land-owner ${NAME} ${commit}`, PATH: process.env.PATH } }),
	);

/** An owner change as the coordinator prepares one: a commit of `files` on the branch `branch` from `start`; its id. */
async function ownerChange(
	f: OwnerStepFixture,
	files: Readonly<Record<string, string>> = { [LIMITS]: "{}\n" },
	branch = "limen/owner/limits",
	start = "main",
): Promise<string> {
	git(f.checkout, "checkout", "-q", "-b", branch, start);
	const sha = await commitFiles(f.checkout, files, "an owner change");
	git(f.checkout, "checkout", "-q", "main");
	return sha;
}

/** The seat sweep's owner step on the fixture's project; the lines it said. */
async function sweep(f: OwnerStepFixture): Promise<string[]> {
	const lines: string[] = [];
	await ownerStep(f.checkout, { line: (text) => lines.push(text), diagnostic: () => {} });
	return lines;
}

/** The land-owner record of `sha` beside the project's state file. */
const recordPath = (f: OwnerStepFixture, sha: string) => join(layoutOf(f, f).state.replace(/\.state$/, ".owner"), sha);
const main = (f: OwnerStepFixture) => git(f.checkout, "rev-parse", "main");

/** An owner change recorded by the owner's action after a run, as the owner step finds it; its id. */
async function recorded(f: OwnerStepFixture): Promise<string> {
	const sha = await ownerChange(f);
	await ranChannel(f);
	const action = await landOwner(f, sha.slice(0, 12));
	assert.equal(action.code, 0, action.stderr);
	return sha;
}

// D-182 (3), R-135 Change 1: the owner channel records the owner's decision beside the copy.
test("land-owner records a commit on limen/owner/<name> that changes an owner file alone with its full id beside the state file", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f);
	await ranChannel(f);
	const action = await landOwner(f, sha.slice(0, 12));
	assert.equal(action.code, 0, action.stderr);
	assert.deepEqual(JSON.parse(await readFile(recordPath(f, sha), "utf8")), {
		version: 1,
		project: NAME,
		sha,
		at: NOW.toISOString(),
	});
	assert.ok(action.stdout.includes("the next sweep with no job running brings it into main"), action.stdout);
});

// D-181 (2): the agents' account reads the records and writes none, whatever umask the ssh session has.
test("the land-owner record is mode 0644 and its folder 0755 though the forced command starts with umask 0002", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f);
	await ranChannel(f);
	const mask = process.umask(0o002);
	try {
		assert.equal((await landOwner(f, sha)).code, 0);
	} finally {
		process.umask(mask);
	}
	const path = recordPath(f, sha);
	assert.deepEqual([(await lstat(path)).mode & 0o777, (await lstat(dirname(path))).mode & 0o777], [0o644, 0o755]);
});

test("the seat sweep's owner step brings a recorded owner change whose parent is main's tip into main by fast-forward", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await recorded(f);
	const lines = await sweep(f);
	assert.deepEqual(
		[main(f), lines],
		[sha, [`brought the owner change ${sha.slice(0, 12)} into main of ${f.checkout} by fast-forward`]],
	);
});

// A-006 (3): an owner file reaches the published main only through the owner channel's record.
test("the owner channel's next run publishes an owner change the owner step brought by fast-forward, and its copy holds the owner file", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await recorded(f);
	await sweep(f);
	await ranChannel(f);
	const layout = copyLayout(f.checkout, f.copies);
	assert.deepEqual([githubMain(f), await readFile(join(layout.link, LIMITS), "utf8")], [sha, "{}\n"]);
});

test("the seat sweep's owner step brings a recorded owner change into a main that moved on by a merge with its one land-owner trailer", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f);
	const moved = await land(f, { "src/a.ts": "a\n" });
	await ranChannel(f);
	assert.equal((await landOwner(f, sha)).code, 0);
	await sweep(f);
	assert.deepEqual(
		[
			git(f.checkout, "rev-list", "--parents", "-n", "1", "main").split(" ").slice(1),
			git(f.checkout, "log", "-1", "--format=%B", "main"),
		],
		[[moved, sha], `Land owner change ${sha.slice(0, 12)}\n\nLimen-Command: land-owner ${sha}`],
	);
});

// R-135 Change 5: rule (3) covers the owner step's merge by the record of its second parent.
test("the owner channel's next run publishes the owner step's merge of an owner change, and its copy holds the owner file", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f);
	await land(f, { "src/a.ts": "a\n" });
	await ranChannel(f);
	assert.equal((await landOwner(f, sha)).code, 0);
	await sweep(f);
	const merge = main(f);
	await ranChannel(f);
	const layout = copyLayout(f.checkout, f.copies);
	assert.deepEqual(
		[githubMain(f), await readFile(join(layout.link, LIMITS), "utf8"), (await readCopyState(layout.state))?.blocked],
		[merge, "{}\n", null],
	);
});

/**
 * The refusal of the action for the commit `sha` after a run: exit 1, the code `code` of its final line, no record, and
 * the message's pattern.
 */
async function refused(f: OwnerStepFixture, sha: string, code: string, message: RegExp): Promise<void> {
	const action = await landOwner(f, sha);
	assert.deepEqual(
		[action.code, ended(action), existsSync(recordPath(f, sha))],
		[1, { class: "refused", code, next: null }, false],
		action.stderr,
	);
	assert.match(action.stderr, message);
}

/** The step a refusal of the commit itself ends with: the coordinator prepares the change again (R-135). */
const PREPARE = "; the coordinator prepares the change again as one commit on the current main";

test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for a commit that also changes a file under src/", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f, { [LIMITS]: "{}\n", "src/a.ts": "a\n" });
	await ranChannel(f);
	await refused(
		f,
		sha,
		"OWNER_CHANGE_INVALID",
		new RegExp(
			`changes files that are no owner files: src/a\\.ts; an owner change changes owner files alone${PREPARE}`,
		),
	);
});

// R-135 Decision 5: only a commit on a branch limen/owner/<name> is a proposed owner change, not one made by hand on main.
test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for a commit no limen/owner branch reaches", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await commitFiles(f.checkout, { [LIMITS]: "{}\n" }, "an owner change made on main by hand");
	await ranChannel(f);
	await refused(f, sha, "OWNER_CHANGE_INVALID", /no branch limen\/owner\/<name> of the agents' repository reaches/);
});

// R-135 Decision 1: the parent must be on main, so the commit brings nothing a job wrote.
test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for a commit whose parent is not on the agents' main", async (t) => {
	const f = await ownerStepFixture(t);
	git(f.checkout, "checkout", "-q", "-b", "limen/job-off");
	const off = await commitFiles(f.checkout, { "src/a.ts": "a\n" }, "a job's commit main does not hold");
	git(f.checkout, "checkout", "-q", "main");
	const sha = await ownerChange(f, { [LIMITS]: "{}\n" }, "limen/owner/limits", off);
	await ranChannel(f);
	await refused(
		f,
		sha,
		"OWNER_CHANGE_INVALID",
		new RegExp(`the parent ${off.slice(0, 12)} of ${sha.slice(0, 12)} is not on the agents' main`),
	);
});

// R-135 Decision 2: a merge is refused at the action, so the rule judges one diff.
test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for a merge commit", async (t) => {
	const f = await ownerStepFixture(t);
	const side = await ownerChange(f, { ".agents/limen/routes.json": "{}\n" }, "limen/owner/side");
	git(f.checkout, "checkout", "-q", "-b", "limen/owner/limits");
	await commitFiles(f.checkout, { [LIMITS]: "{}\n" }, "an owner change");
	git(f.checkout, "merge", "-q", "--no-edit", side);
	const merge = git(f.checkout, "rev-parse", "HEAD");
	git(f.checkout, "checkout", "-q", "main");
	await ranChannel(f);
	await refused(
		f,
		merge,
		"OWNER_CHANGE_INVALID",
		/has 2 parents, and an owner change is one commit that brings nothing but itself/,
	);
});

// T-10, R-135 Decision 3: publishing an owner file that is too large refuses, at the context message's 1,000 lines.
test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for an owner file over 1,000 lines", async (t) => {
	const f = await ownerStepFixture(t);
	const style = "- a line\n".repeat(1001);
	const sha = await ownerChange(f, { ".agents/limen/styleguide.md": style });
	await ranChannel(f);
	await refused(
		f,
		sha,
		"OWNER_CHANGE_INVALID",
		new RegExp(`longer than 1000 lines: \\.agents/limen/styleguide\\.md \\(1001 lines\\)${PREPARE}`),
	);
});

// T-10, R-135 Decision 12 (F2): the action reads an owner file whole, so one its runner cannot read is too large.
test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for an owner file larger than its runner's output", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f, { ".agents/limen/styleguide.md": "a".repeat(MAX_OUTPUT_BYTES + 1) });
	await ranChannel(f);
	const named = `\\.agents/limen/styleguide\\.md \\(${MAX_OUTPUT_BYTES + 1} bytes\\)`;
	await refused(
		f,
		sha,
		"OWNER_CHANGE_INVALID",
		new RegExp(`too large to publish, over ${MAX_OUTPUT_BYTES} bytes: ${named}${PREPARE}`),
	);
});

test("OWNER_CHANGE_INVALID: land-owner refuses with exit 1 and writes nothing for a commit that changes no file", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f, {});
	await ranChannel(f);
	await refused(
		f,
		sha,
		"OWNER_CHANGE_INVALID",
		new RegExp(`changes no file; an owner change changes owner files alone${PREPARE}`),
	);
});

// R-135 Risk: the action reads the clone as of the last run, so a commit made since waits for the next one.
test("COMMIT_NOT_FOUND: land-owner refuses with exit 1 and writes nothing for a commit the owner channel's last run did not fetch", async (t) => {
	const f = await ownerStepFixture(t);
	await ranChannel(f);
	const sha = await ownerChange(f);
	await refused(
		f,
		sha,
		"COMMIT_NOT_FOUND",
		/names no one commit of the owner channel's clone of synchronizer, as of its last run/,
	);
});

test("CLONE_MISSING: land-owner refuses with exit 1 and writes nothing while the owner channel has no clone of the project", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await ownerChange(f);
	await ranChannel(f);
	await rm(join(f.state, `${NAME}.git`), { recursive: true });
	await refused(
		f,
		sha,
		"CLONE_MISSING",
		/has no clone of synchronizer in .* yet; its next run makes it; after the next run of limen-owner-channel\.service: land-owner <project> <commit>$/m,
	);
});

// T-28 (3): run again, the action changes nothing.
test("land-owner of a commit recorded already exits 0 and leaves the record byte for byte", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await recorded(f);
	const path = recordPath(f, sha);
	const before = [await readFile(path, "utf8"), (await lstat(path)).mtimeMs];
	const again = await landOwner(f, sha);
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual([await readFile(path, "utf8"), (await lstat(path)).mtimeMs], before);
});

// R-135 Change 1: a commit already on the agents' main exits 0 and writes nothing.
test("land-owner of a recorded commit the owner step brought into the agents' main exits 0 and writes nothing", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await recorded(f);
	await sweep(f);
	await ranChannel(f);
	const folder = dirname(recordPath(f, sha));
	const before = [await readFile(recordPath(f, sha), "utf8"), (await lstat(folder)).mtimeMs];
	const again = await landOwner(f, sha);
	assert.deepEqual(
		[again.code, await readFile(recordPath(f, sha), "utf8"), (await lstat(folder)).mtimeMs],
		[0, ...before],
	);
	assert.match(again.stdout, /is recorded and on the agents' main already, so nothing changes$/m);
});

// T-28 (3): run again, the step moves nothing.
test("a second owner step after it brought an owner change into main moves nothing and says nothing", async (t) => {
	const f = await ownerStepFixture(t);
	const sha = await recorded(f);
	await sweep(f);
	const lines = await sweep(f);
	assert.deepEqual([main(f), lines], [sha, []]);
});

// T-28 (3): run again, the owner channel pushes nothing.
test("a second run of the owner channel after it published an owner change pushes nothing", async (t) => {
	const f = await ownerStepFixture(t);
	await recorded(f);
	await sweep(f);
	await ranChannel(f);
	const calls: Call[] = [];
	await ranChannel(f, calls);
	assert.deepEqual(
		calls.filter(({ argv }) => argv.includes("push")),
		[],
	);
});
