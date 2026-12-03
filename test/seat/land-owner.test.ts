// The owner channel's action `land-owner` (seat/owner-channel.ts) end to end on fixtures, with a local bare repository
// in GitHub's place and the agents' checkout beside it: the action after the channel's run, the seat sweep's owner step
// (src/runtime/owner-step.ts) that brings the commit into the agents' `main`, the next run that publishes it and its
// copy, each refusal of the action, and each of the three run again (D-182 (3), R-135).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { type OwnerChannelInput, runOwnerChannel } from "../../seat/owner-channel.ts";
import { MAX_OUTPUT_BYTES, type Ran, type RunOptions, runProgram } from "../../seat/program.ts";
import { copyLayout, readCopyState } from "../../src/project/published-copy.ts";
import { ownerStep } from "../../src/runtime/owner-step.ts";
import { withEnvironment } from "../environment.ts";
import { git, repository, writeRecord } from "../plant.ts";

const NOW = new Date("2026-12-03T10:00:00.000Z");
const NAME = "synchronizer";
const LIMITS = ".agents/limen/limits.json";
/** The user id the tests run with, the agents' account of the fixture. */
const UID = process.getuid?.() ?? 1000;

/** The agents' checkout, GitHub's bare repository, and the owner channel's folders. */
type Fixture = {
	readonly checkout: string;
	readonly remote: string;
	readonly credentials: string;
	readonly state: string;
	readonly copies: string;
	readonly passwd: string;
};

/**
 * The project `synchronizer` of the agents' account: a checkout with `.limen/jobs/`, registered, and a bare clone of
 * it in GitHub's place, as after the owner's last hand push (D-182 (4)), with its entry among the service's credentials
 * beside the token; the folder of the copies is the tests' LIMEN_COPY_ROOT, which the seat sweep reads.
 */
async function fixture(t: TestContext): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-land-owner-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const home = join(dir, "agents");
	const [credentials, state, copies] = [join(dir, "credentials"), join(dir, "state"), join(dir, "copies")];
	for (const folder of [credentials, state, copies, join(home, ".limen")]) {
		await mkdir(folder, { recursive: true });
	}
	const checkout = join(home, NAME);
	await repository(checkout);
	await mkdir(join(checkout, ".limen", "jobs"), { recursive: true });
	const remote = join(dir, `${NAME}.git`);
	git(dir, "clone", "-q", "--bare", checkout, remote);
	await writeFile(join(credentials, `owner_${NAME}.checkout`), `${checkout}\n`);
	await writeFile(join(credentials, `owner_${NAME}.remote`), `${remote}\n`);
	await writeFile(join(credentials, "token"), "owner-channel-test-token\n", { mode: 0o600 });
	await writeFile(join(home, ".limen", "projects"), `${checkout}\n`);
	const passwd = join(dir, "passwd");
	await writeFile(passwd, `agents:x:${UID}:${UID}::${home}:/bin/sh\n`);
	withEnvironment(t, { LIMEN_COPY_ROOT: copies, LIMEN_HOME: join(dir, "limen-home") });
	return { checkout, remote, credentials, state, copies, passwd };
}

function input(f: Fixture, args: readonly string[], env: NodeJS.ProcessEnv, run = runProgram): OwnerChannelInput {
	return {
		args,
		passwd: f.passwd,
		env,
		uid: UID,
		rootUid: UID,
		run,
		unitFolder: join(f.state, "..", "units"),
		tokenFile: join(f.state, "..", "owner-token"),
		entryFolder: join(f.state, "..", "owner"),
		copyFolder: f.copies,
		stateFolder: f.state,
		stdin: async () => "",
		now: () => NOW,
	};
}

/** One run of the owner channel's service, with a runner that records each program it starts. */
async function run(f: Fixture, calls: (readonly string[])[] = []): Promise<number> {
	const env = { CREDENTIALS_DIRECTORY: f.credentials, STATE_DIRECTORY: f.state, PATH: process.env.PATH };
	const recording = (argv: readonly [string, ...string[]], options?: RunOptions): Ran => {
		calls.push(argv);
		return runProgram(argv, options);
	};
	const ran = await runOwnerChannel(input(f, ["run"], env, recording));
	assert.equal(ran.code, 0, ran.stderr);
	return ran.code;
}

/** The forced command's `land-owner synchronizer <commit>`, as ssh runs it: no service folder in its environment. */
const landOwner = (f: Fixture, commit: string) =>
	runOwnerChannel(
		input(f, ["command"], { SSH_ORIGINAL_COMMAND: `land-owner ${NAME} ${commit}`, PATH: process.env.PATH }),
	);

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

/** An owner change as the coordinator prepares one: a commit of `files` on the branch `branch` from `start`; its id. */
async function ownerChange(
	f: Fixture,
	files: Readonly<Record<string, string>> = { [LIMITS]: "{}\n" },
	branch = "limen/owner/limits",
	start = "main",
): Promise<string> {
	git(f.checkout, "checkout", "-q", "-b", branch, start);
	const sha = await commitFiles(f.checkout, files, "an owner change");
	git(f.checkout, "checkout", "-q", "main");
	return sha;
}

/** How many jobs the tests landed, so each has a name of its own. */
let landed = 0;

/** A land in the agents' checkout as `limen land` makes one: a job's branch with `files` merged, and its marker. */
async function land(f: Fixture, files: Readonly<Record<string, string>>): Promise<string> {
	landed += 1;
	const from = git(f.checkout, "rev-parse", "HEAD");
	git(f.checkout, "checkout", "-q", "-b", `limen/job-${landed}`);
	await commitFiles(f.checkout, files, `job ${landed}`);
	git(f.checkout, "checkout", "-q", "main");
	git(f.checkout, "merge", "-q", "--no-edit", `limen/job-${landed}`);
	const sha = git(f.checkout, "rev-parse", "HEAD");
	await writeRecord(join(f.checkout, ".limen", "jobs", `2026-12-03-job-${landed}`), {
		state: "done",
		landed: { sha, from, at: NOW.toISOString() },
	});
	return sha;
}

/** The seat sweep's owner step on the fixture's project; the lines it said. */
async function sweep(f: Fixture): Promise<string[]> {
	const lines: string[] = [];
	await ownerStep(f.checkout, { line: (text) => lines.push(text), diagnostic: () => {} });
	return lines;
}

/** The land-owner record of `sha` beside the project's state file. */
const recordPath = (f: Fixture, sha: string) =>
	join(copyLayout(f.checkout, f.copies).state.replace(/\.state$/, ".owner"), sha);
const main = (f: Fixture) => git(f.checkout, "rev-parse", "main");
const github = (f: Fixture) => git(f.remote, "rev-parse", "main");

/** An owner change recorded by the owner's action after a run, as the owner step finds it; its id. */
async function recorded(f: Fixture): Promise<string> {
	const sha = await ownerChange(f);
	await run(f);
	const action = await landOwner(f, sha.slice(0, 12));
	assert.equal(action.code, 0, action.stderr);
	return sha;
}

// D-182 (3), R-135 Change 1: the owner channel records the owner's decision beside the copy.
test("land-owner records a commit on limen/owner/<name> that changes an owner file alone with its full id beside the state file", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f);
	await run(f);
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
	const f = await fixture(t);
	const sha = await ownerChange(f);
	await run(f);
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
	const f = await fixture(t);
	const sha = await recorded(f);
	const lines = await sweep(f);
	assert.deepEqual(
		[main(f), lines],
		[sha, [`brought the owner change ${sha.slice(0, 12)} into main of ${f.checkout} by fast-forward`]],
	);
});

// A-006 (3): an owner file reaches the published main only through the owner channel's record.
test("the owner channel's next run publishes an owner change the owner step brought by fast-forward, and its copy holds the owner file", async (t) => {
	const f = await fixture(t);
	const sha = await recorded(f);
	await sweep(f);
	await run(f);
	const layout = copyLayout(f.checkout, f.copies);
	assert.deepEqual([github(f), await readFile(join(layout.link, LIMITS), "utf8")], [sha, "{}\n"]);
});

test("the seat sweep's owner step brings a recorded owner change into a main that moved on by a merge with its one land-owner trailer", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f);
	const moved = await land(f, { "src/a.ts": "a\n" });
	await run(f);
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
	const f = await fixture(t);
	const sha = await ownerChange(f);
	await land(f, { "src/a.ts": "a\n" });
	await run(f);
	assert.equal((await landOwner(f, sha)).code, 0);
	await sweep(f);
	const merge = main(f);
	await run(f);
	const layout = copyLayout(f.checkout, f.copies);
	assert.deepEqual(
		[github(f), await readFile(join(layout.link, LIMITS), "utf8"), (await readCopyState(layout.state))?.blocked],
		[merge, "{}\n", null],
	);
});

/** The refusal of the action for the commit `sha` after a run: exit 1, no record, and the message's pattern. */
async function refused(f: Fixture, sha: string, message: RegExp): Promise<void> {
	const action = await landOwner(f, sha);
	assert.deepEqual([action.code, existsSync(recordPath(f, sha))], [1, false], action.stderr);
	assert.match(action.stderr, message);
}

test("land-owner refuses with exit 1 and writes nothing for a commit that also changes a file under src/", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f, { [LIMITS]: "{}\n", "src/a.ts": "a\n" });
	await run(f);
	await refused(
		f,
		sha,
		/changes files that are no owner files: src\/a\.ts; an owner change changes owner files alone$/m,
	);
});

// R-135 Decision 5: only a commit on a branch limen/owner/<name> is a proposed owner change, not one made by hand on main.
test("land-owner refuses with exit 1 and writes nothing for a commit no limen/owner branch reaches", async (t) => {
	const f = await fixture(t);
	const sha = await commitFiles(f.checkout, { [LIMITS]: "{}\n" }, "an owner change made on main by hand");
	await run(f);
	await refused(f, sha, /no branch limen\/owner\/<name> of the agents' repository reaches/);
});

// R-135 Decision 1: the parent must be on main, so the commit brings nothing a job wrote.
test("land-owner refuses with exit 1 and writes nothing for a commit whose parent is not on the agents' main", async (t) => {
	const f = await fixture(t);
	git(f.checkout, "checkout", "-q", "-b", "limen/job-off");
	const off = await commitFiles(f.checkout, { "src/a.ts": "a\n" }, "a job's commit main does not hold");
	git(f.checkout, "checkout", "-q", "main");
	const sha = await ownerChange(f, { [LIMITS]: "{}\n" }, "limen/owner/limits", off);
	await run(f);
	await refused(f, sha, new RegExp(`the parent ${off.slice(0, 12)} of ${sha.slice(0, 12)} is not on the agents' main`));
});

// R-135 Decision 2: a merge is refused at the action, so the rule judges one diff.
test("land-owner refuses with exit 1 and writes nothing for a merge commit", async (t) => {
	const f = await fixture(t);
	const side = await ownerChange(f, { ".agents/limen/routes.json": "{}\n" }, "limen/owner/side");
	git(f.checkout, "checkout", "-q", "-b", "limen/owner/limits");
	await commitFiles(f.checkout, { [LIMITS]: "{}\n" }, "an owner change");
	git(f.checkout, "merge", "-q", "--no-edit", side);
	const merge = git(f.checkout, "rev-parse", "HEAD");
	git(f.checkout, "checkout", "-q", "main");
	await run(f);
	await refused(f, merge, /has 2 parents, and an owner change is one commit that brings nothing but itself/);
});

// T-10, R-135 Decision 3: publishing an owner file that is too large refuses, at the context message's 1,000 lines.
test("land-owner refuses with exit 1 and writes nothing for an owner file over 1,000 lines", async (t) => {
	const f = await fixture(t);
	const style = "- a line\n".repeat(1001);
	const sha = await ownerChange(f, { ".agents/limen/styleguide.md": style });
	await run(f);
	await refused(f, sha, /longer than 1000 lines: \.agents\/limen\/styleguide\.md \(1001 lines\)$/m);
});

// T-10, R-135 Decision 12 (F2): the action reads an owner file whole, so one its runner cannot read is too large.
test("land-owner refuses with exit 1 and writes nothing for an owner file larger than its runner's output", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f, { ".agents/limen/styleguide.md": "a".repeat(MAX_OUTPUT_BYTES + 1) });
	await run(f);
	const named = `\\.agents/limen/styleguide\\.md \\(${MAX_OUTPUT_BYTES + 1} bytes\\)`;
	await refused(f, sha, new RegExp(`too large to publish, over ${MAX_OUTPUT_BYTES} bytes: ${named}$`, "m"));
});

test("land-owner refuses with exit 1 and writes nothing for a commit that changes no file", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f, {});
	await run(f);
	await refused(f, sha, /changes no file; an owner change changes owner files alone$/m);
});

// R-135 Risk: the action reads the clone as of the last run, so a commit made since waits for the next one.
test("land-owner refuses with exit 1 and writes nothing for a commit the owner channel's last run did not fetch", async (t) => {
	const f = await fixture(t);
	await run(f);
	const sha = await ownerChange(f);
	await refused(f, sha, /names no one commit of the owner channel's clone of synchronizer, as of its last run/);
});

test("land-owner refuses with exit 1 and writes nothing while the owner channel has no clone of the project", async (t) => {
	const f = await fixture(t);
	const sha = await ownerChange(f);
	await run(f);
	await rm(join(f.state, `${NAME}.git`), { recursive: true });
	await refused(f, sha, /has no clone of synchronizer in .* yet; its next run makes it$/m);
});

// T-28 (3): run again, the action changes nothing.
test("land-owner of a commit recorded already exits 0 and leaves the record byte for byte", async (t) => {
	const f = await fixture(t);
	const sha = await recorded(f);
	const path = recordPath(f, sha);
	const before = [await readFile(path, "utf8"), (await lstat(path)).mtimeMs];
	const again = await landOwner(f, sha);
	assert.equal(again.code, 0, again.stderr);
	assert.deepEqual([await readFile(path, "utf8"), (await lstat(path)).mtimeMs], before);
});

// R-135 Change 1: a commit already on the agents' main exits 0 and writes nothing.
test("land-owner of a recorded commit the owner step brought into the agents' main exits 0 and writes nothing", async (t) => {
	const f = await fixture(t);
	const sha = await recorded(f);
	await sweep(f);
	await run(f);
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
	const f = await fixture(t);
	const sha = await recorded(f);
	await sweep(f);
	const lines = await sweep(f);
	assert.deepEqual([main(f), lines], [sha, []]);
});

// T-28 (3): run again, the owner channel pushes nothing.
test("a second run of the owner channel after it published an owner change pushes nothing", async (t) => {
	const f = await fixture(t);
	await recorded(f);
	await sweep(f);
	await run(f);
	const calls: (readonly string[])[] = [];
	await run(f, calls);
	assert.deepEqual(
		calls.filter((argv) => argv.includes("push")),
		[],
	);
});
