// seat/github-setup.ts on a fixture seat: a temporary folder stands for `/`, and an injected runner answers the system
// programs, records each call and the setup's files present at that call, and makes the poller's account and group.
import assert from "node:assert/strict";
import fs, { appendFileSync, existsSync, mkdirSync, type PathLike, symlinkSync } from "node:fs";
import fsPromises, {
	chmod,
	lstat,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rename,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test, { type TestContext } from "node:test";
import { runGithubSetup } from "../../seat/github-setup.ts";
import type { Ran, Runner } from "../../seat/program.ts";
import type { SeatOutcome } from "../../seat/tool-outcome.ts";
import { githubUnitFiles } from "../../seat/units.ts";
import { projectState } from "../../src/integrations/github-review.ts";
import type { Outcome } from "../../src/outcome.ts";
import { outputText, readOutcome } from "../final-line.ts";

const UID = process.getuid?.() ?? -1;
const GID = process.getgid?.() ?? -1;
const WORKER_UID = UID + 1;
const REPO = "acme/widget";

/** The fixture seat: its root, the worker's home and registry, two registered projects and root's key source. */
type Seat = {
	readonly root: string;
	readonly home: string;
	readonly registry: string;
	/** A registered project with its owner files, `.agents/limen/limits.json`. */
	readonly project: string;
	/** A registered project with no `.agents/` yet. */
	readonly other: string;
	readonly key: string;
};

/** Writes `text` at `path` below a folder it makes first, with `mode`. */
async function put(path: string, text: string, mode = 0o644): Promise<void> {
	await mkdir(join(path, ".."), { recursive: true });
	await writeFile(path, text, { mode });
	await chmod(path, mode);
}

/**
 * A seat in a new temporary folder: the password and group files with the worker and no poller account, the root-owned
 * release CLI and Node (the test's account stands for root), root's key source, the worker's registry of two projects,
 * and the folders the system has (`/etc/sudoers.d`, the unit folder).
 */
async function fixtureSeat(t: TestContext): Promise<Seat> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-github-setup-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	const home = join(root, "home", "worker");
	const [project, other] = [join(root, "srv", "project"), join(root, "srv", "other")];
	await put(
		join(root, "etc", "passwd"),
		`root:x:0:0:root:/root:/bin/sh\nworker:x:${WORKER_UID}:${GID}::${home}:/bin/sh\n`,
	);
	await put(join(root, "etc", "group"), `root:x:0:\nworker:x:${GID}:\n`);
	await mkdir(join(root, "etc", "sudoers.d"), { recursive: true });
	await mkdir(join(root, "etc", "systemd", "system"), { recursive: true });
	await put(join(root, "opt", "limen", "bin", "limen"), "#!/usr/bin/env node\n", 0o755);
	await put(join(root, "usr", "bin", "node"), "node\n", 0o755);
	const key = join(root, "root", "app.pem");
	await put(key, "-----BEGIN TEST KEY-----\n", 0o600);
	await chmod(join(root, "root"), 0o700);
	await mkdir(join(project, ".limen"), { recursive: true });
	await put(join(project, ".agents", "limen", "limits.json"), '{ "modules": { "github": true } }\n');
	await mkdir(join(other, ".limen"), { recursive: true });
	const registry = join(home, ".limen", "projects");
	await put(registry, `${project}\n${other}\n`);
	return { root, home, registry, project, other, key };
}

/** The files the setup writes, by a short name, and where each lies in the seat `seat`. */
function written(seat: Seat): ReadonlyArray<readonly [string, string]> {
	return [
		["key", join(seat.root, "etc/limen-github/app.pem")],
		["pin", join(projectState(seat.project, join(seat.root, "var/lib/limen-github/state")), "repo")],
		["settings", join(seat.root, "etc/limen-github/poller.json")],
		["sudoers", join(seat.root, "etc/sudoers.d/limen-github")],
		["units", join(seat.root, "etc/systemd/system/limen-github.service")],
	];
}

const ran = (stdout = "", status = 0): Ran => ({ status, stdout, stderr: status === 0 ? "" : "refused" });

/**
 * The final line of the setup's run `outcome` (T-02), read as every caller of Limen reads it, which checks its class
 * against the exit code; a failure without one fails the test.
 */
const ended = (outcome: SeatOutcome): Outcome =>
	readOutcome({ status: outcome.code, stdout: outcome.stdout, stderr: outcome.stderr });

/** The last line of the failure's message of the run `outcome`, which ends with the step that sets it right. */
const lastLine = (outcome: SeatOutcome): string | undefined =>
	outputText({ status: outcome.code, stdout: outcome.stdout, stderr: outcome.stderr }).trimEnd().split("\n").at(-1);

/** What a fixture's runner answers: the worker's groups, whether its own sudo succeeds, and a step run at a program. */
type Answers = {
	readonly groups?: string;
	readonly sudo?: boolean;
	/** Runs when the setup calls the program `program`, before its answer, as another account acting in between. */
	readonly during?: { readonly program: string; readonly act: () => void };
};

/**
 * A runner for `seat`: `id -nG worker` answers `groups`, the worker's own `sudo -n -l` succeeds only with `sudo`,
 * `groupadd` and `useradd` add the poller's group and account (the test's own ids) to the seat's files, and every other
 * program succeeds. Each call is kept with the seat's root as `<root>` and the setup's files present at that call.
 */
function seatRunner(seat: Seat, answers: Answers = {}) {
	const calls: string[] = [];
	const run: Runner = (argv) => {
		const present = written(seat).flatMap(([name, path]) => (existsSync(path) ? [name] : []));
		calls.push(`${argv.join(" ").replaceAll(seat.root, "<root>")} [${present.join(" ")}]`);
		const [program] = argv;
		if (answers.during?.program === program) {
			answers.during.act();
		}
		if (program === "id") {
			return ran(`${answers.groups ?? "worker"}\n`);
		}
		if (program === "sudo") {
			return answers.sudo ? ran() : ran("", 1);
		}
		if (program === "groupadd") {
			appendFileSync(join(seat.root, "etc", "group"), `limen-github:x:${GID}:\n`);
		}
		if (program === "useradd") {
			const line = `limen-github:x:${UID}:${GID}::/var/lib/limen-github:/usr/sbin/nologin\n`;
			appendFileSync(join(seat.root, "etc", "passwd"), line);
			mkdirSync(join(seat.root, "var", "lib", "limen-github"), { recursive: true });
		}
		return ran();
	};
	return { run, calls };
}

/** The install's arguments for `seat` with `rest` after them. */
const install = (seat: Seat, rest: readonly string[] = ["--pin", seat.project, REPO]) => [
	"install",
	"--worker",
	"worker",
	"--app-id",
	"7",
	"--key",
	seat.key,
	...rest,
];

/** Runs the setup on `seat` with `args`, `run`, and the test's account as root unless `uid` names another. */
function setup(seat: Seat, args: readonly string[], run: Runner, uid = UID) {
	return runGithubSetup({ args, root: seat.root, uid, rootUid: UID, run });
}

/** A seat with one install run on it, and that run's outcome and calls. */
async function installed(t: TestContext) {
	const seat = await fixtureSeat(t);
	const { run, calls } = seatRunner(seat);
	const outcome = await setup(seat, install(seat), run);
	assert.equal(outcome.code, 0, outcome.stderr);
	return { seat, outcome, calls };
}

/** The probes of the system tools the setup needs, which it runs before any change (T-12). */
const PROBES = ["setfacl --version []", "visudo -V []", "systemd-analyze --version []", "systemctl --version []"];

// The order of the shell script the setup replaces (A-047, D-010): the account, the folders and the key,
// the read rights, root's pins, the settings, the sudo policy, the units.
test("an install makes the account, the folders and the key, the grants, the pins, the settings, the sudo policy and the units, in that order", async (t) => {
	const { calls } = await installed(t);
	const traverse = [
		"<root>/home/worker",
		"<root>/home/worker/.limen",
		"<root>/srv",
		"<root>/srv/other",
		"<root>/srv/project",
	];
	const read = ["<root>/home/worker/.limen/projects"];
	const units = "<root>/etc/systemd/system/limen-github.service <root>/etc/systemd/system/limen-github.timer";
	assert.deepEqual(calls, [
		"id -nG worker []",
		"sudo -n -u worker sudo -n -l []",
		...PROBES,
		"groupadd limen-github []",
		"useradd --system --home-dir /var/lib/limen-github --create-home --shell /usr/sbin/nologin --gid limen-github limen-github []",
		"usermod -aG limen-github worker []",
		`setfacl -P -m u:limen-github:--x ${traverse.join(" ")} [key]`,
		`setfacl -P -m u:limen-github:r-- ${read.join(" ")} [key]`,
		"visudo -cf <root>/etc/sudoers.d/limen-github.new [key pin settings]",
		"setfacl -P -m u:worker:--x <root>/etc/sudoers.d [key pin settings sudoers]",
		`systemd-analyze verify ${units} [key pin settings sudoers units]`,
		"systemctl daemon-reload [key pin settings sudoers units]",
		"runuser -u limen-github -- test -r <root>/etc/limen-github/app.pem [key pin settings sudoers units]",
	]);
});

/** The permission bits of `path`, its owner and its group. */
async function placed(path: string): Promise<readonly [string, number, number]> {
	const info = await lstat(path);
	return [(info.mode & 0o7777).toString(8), info.uid, info.gid];
}

test("T-03: the install writes the settings file of version 1 with the App, the worker's uid and its registry, root's, group limen-github, mode 0640", async (t) => {
	const { seat } = await installed(t);
	const settings = join(seat.root, "etc/limen-github/poller.json");
	assert.deepEqual(
		[await placed(settings), JSON.parse(await readFile(settings, "utf8"))],
		[["640", UID, GID], { version: 1, appId: 7, workerUid: WORKER_UID, projectsFile: seat.registry }],
	);
});

test("the install leaves the key the poller's at 0600, its folder 0750, the state 0710, the pin root's at 0640 in a 0750 folder", async (t) => {
	const { seat } = await installed(t);
	const pin = projectState(seat.project, join(seat.root, "var/lib/limen-github/state"));
	const paths = [
		"etc/limen-github",
		"etc/limen-github/app.pem",
		"var/lib/limen-github",
		"var/lib/limen-github/state",
	].map((path) => join(seat.root, path));
	assert.deepEqual(await Promise.all([...paths, pin, join(pin, "repo")].map(placed)), [
		["750", UID, GID],
		["600", UID, GID],
		["710", UID, GID],
		["710", UID, GID],
		["750", UID, GID],
		["640", UID, GID],
	]);
	assert.deepEqual(
		[await readFile(join(seat.root, "etc/limen-github/app.pem"), "utf8"), await readFile(join(pin, "repo"), "utf8")],
		["-----BEGIN TEST KEY-----\n", `${REPO}\n`],
	);
});

test("the install writes the narrow sudo policy at 0440 once visudo checked it, and leaves no candidate beside it", async (t) => {
	const { seat } = await installed(t);
	const sudoers = join(seat.root, "etc/sudoers.d/limen-github");
	assert.deepEqual(
		[(await placed(sudoers))[0], await readFile(sudoers, "utf8"), await readdir(join(seat.root, "etc/sudoers.d"))],
		[
			"440",
			[
				'Defaults:limen-github secure_path="/usr/bin:/usr/local/bin"',
				"limen-github ALL=(worker) NOPASSWD: /opt/limen/bin/limen github ensure *",
				"limen-github ALL=(worker) NOPASSWD: /opt/limen/bin/limen github deliver *",
				"",
			].join("\n"),
			["limen-github"],
		],
	);
});

test("the install writes both units of seat/units.ts and ends with the next steps, the timer off until the doctor passes", async (t) => {
	const { seat, outcome } = await installed(t);
	const units = await Promise.all(
		githubUnitFiles().map(async ({ file }) => ({
			file,
			text: await readFile(join(seat.root, "etc/systemd/system", file), "utf8"),
		})),
	);
	const last = outcome.stdout.trim().split("\n").at(-1) ?? "";
	assert.deepEqual(units, githubUnitFiles());
	assert.match(last, /^Setup installed with the timer disabled and stopped\./);
	assert.match(last, /node \/opt\/limen\/seat\/github-setup\.ts install again with --pin/);
	assert.match(last, /systemctl enable --now limen-github\.timer/);
});

// A-011 (a), R-137 Change 6: the poller reads the github switch from the project's published copy, which every account
// reads, so the rights R-044 OP 9 gave it on the checkout's .agents/, .agents/limen/ and limits file go, and no project
// is named for lacking that file.
test("R-137: the install grants the poller no right on a project's .agents/, .agents/limen/ or limits file and names no project for lacking one", async (t) => {
	const { seat, outcome, calls } = await installed(t);
	const agents = join(seat.project, ".agents").replaceAll(seat.root, "<root>");
	assert.deepEqual(
		[
			calls.filter((call) => call.startsWith("setfacl") && call.includes(agents)),
			outcome.stdout.includes("has no .agents/limen/limits.json"),
		],
		[[], false],
		outcome.stdout,
	);
});

/** Each path below the seat's root with its mode, and a file's text: what a refusal must leave as it was. */
async function tree(root: string): Promise<string[]> {
	const lines: string[] = [];
	for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
		const path = join(entry.parentPath, entry.name);
		const mode = ((await lstat(path)).mode & 0o7777).toString(8);
		const text = entry.isFile() ? await readFile(path, "utf8") : "";
		lines.push(`${relative(root, path)} ${mode} ${text}`);
	}
	return lines.sort();
}

/** The calls of a refused install: only the checks, no program that changes the seat. */
const CHECKS = /^(?:id -nG|sudo -n -u|setfacl --version|visudo -V|systemd-analyze --version|systemctl --version)/;

/** Runs the setup on a fresh fixture seat that `prepare` changes first, and the state of its tree before and after. */
async function refused(
	t: TestContext,
	args: (seat: Seat) => readonly string[],
	options: Answers & { readonly prepare?: (seat: Seat) => Promise<void> } = {},
	uid = UID,
) {
	const seat = await fixtureSeat(t);
	await options.prepare?.(seat);
	const { run, calls } = seatRunner(seat, options);
	const before = await tree(seat.root);
	const outcome = await setup(seat, args(seat), run, uid);
	return { outcome, calls, changes: calls.filter((call) => !CHECKS.test(call)), before, after: await tree(seat.root) };
}

test("NOT_ROOT: the install refuses a run that is not root's with exit 1 and changes nothing", async (t) => {
	const run = await refused(t, install, {}, UID + 1);
	assert.deepEqual(
		[run.outcome.code, ended(run.outcome), run.calls, run.after],
		[1, { class: "refused", code: "NOT_ROOT", next: null }, [], run.before],
	);
	assert.match(run.outcome.stderr, /runs only as root/);
});

test("the install refuses a worker in the sudo group with exit 1 and changes nothing", async (t) => {
	const run = await refused(t, install, { groups: "worker sudo" });
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /sudo/);
});

test("the install refuses a worker whose own sudo -n -l succeeds with exit 1 and changes nothing", async (t) => {
	const run = await refused(t, install, { sudo: true });
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /sudo/);
});

test("the install refuses a key in the worker's home with exit 1 and changes nothing", async (t) => {
	const inHome = (seat: Seat) => join(seat.home, "app.pem");
	const run = await refused(t, (seat) => ["install", "--worker", "worker", "--app-id", "7", "--key", inHome(seat)], {
		prepare: (seat) => put(inHome(seat), "-----BEGIN TEST KEY-----\n", 0o600),
	});
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /home/);
});

test("the install refuses a pin of a project the worker's registry does not list with exit 1 and changes nothing", async (t) => {
	const run = await refused(t, (seat) => install(seat, ["--pin", join(seat.root, "srv", "unlisted"), REPO]));
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /does not list/);
});

test("the install refuses a pin with a malformed owner/repo as a usage error, exit 2, and changes nothing", async (t) => {
	const run = await refused(t, (seat) => install(seat, ["--pin", seat.project, "acme widget"]));
	assert.deepEqual([run.outcome.code, run.calls, run.after], [2, [], run.before]);
	assert.match(run.outcome.stderr, /owner\/repo/);
});

// The setup installs no Node and checks out no release any more (D-008); it refuses until root's are there.
test("the install refuses a release CLI that is missing with exit 1, names the next step and changes nothing", async (t) => {
	const run = await refused(t, install, { prepare: (seat) => rm(join(seat.root, "opt/limen/bin/limen")) });
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /\/opt\/limen\/bin\/limen/);
	assert.deepEqual(ended(run.outcome).code, "ROOT_FILE_UNSAFE");
	assert.match(lastLine(run.outcome) ?? "", /; as root, .*agent-setup\.md/);
});

/** Root's release tree of Node, as phase 4 of docs/seat/agent-setup.md installs it below `/opt`. */
const NODE_TREE = "opt/node-v26.15.0-linux-x64";

/**
 * Makes the fixture's `/usr/bin/node` root's link to `bin/node` of root's release tree of Node, as phase 4 of
 * docs/seat/agent-setup.md does (A-111), every folder of the tree at 0755.
 */
async function linkedNode(seat: Seat): Promise<void> {
	const node = join(seat.root, NODE_TREE, "bin", "node");
	await put(node, "node\n", 0o755);
	for (const folder of ["opt", NODE_TREE, `${NODE_TREE}/bin`]) {
		await chmod(join(seat.root, folder), 0o755);
	}
	await rm(join(seat.root, "usr/bin/node"));
	await symlink(node, join(seat.root, "usr/bin/node"));
}

// A-111: since step 7.11 root's Node on the seat is phase 4's release tree, and /usr/bin/node a link into it.
test("the install accepts a /usr/bin/node that is root's link into root's release tree of Node", async (t) => {
	const seat = await fixtureSeat(t);
	await linkedNode(seat);
	const { run } = seatRunner(seat);
	const outcome = await setup(seat, install(seat), run);
	assert.equal(outcome.code, 0, outcome.stderr);
});

/** A pattern of `part`, a path below the seat's root, named as a part another account than root could change. */
const shared = (part: string) => new RegExp(`/${part.replaceAll(".", "\\.")}, which is not root's alone`);

// A-111, AC-6: an account that can write any of these could swap the Node the poller runs or point the link elsewhere.
for (const [what, part] of [
	["the file the link names", `${NODE_TREE}/bin/node`],
	["a folder above that file", NODE_TREE],
	["the folder that holds the link", "usr/bin"],
] as const) {
	test(`the install refuses a /usr/bin/node link when ${what} is writable by others, with exit 1, names it and changes nothing`, async (t) => {
		const run = await refused(t, install, {
			prepare: async (seat) => {
				await linkedNode(seat);
				await chmod(join(seat.root, part), 0o777);
			},
		});
		assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
		assert.match(run.outcome.stderr, shared(part));
	});
}

// A-111, AC-6: a second link on the way could lie in a folder another account writes, such as the worker's home, and
// only the first link's folder is judged, so the setup takes a link only to the real file itself.
test("the install refuses a /usr/bin/node link that leads through another link in the worker's home, with exit 1, naming it", async (t) => {
	const run = await refused(t, install, {
		prepare: async (seat) => {
			await linkedNode(seat);
			const hop = join(seat.home, "node");
			await symlink(join(seat.root, NODE_TREE, "bin", "node"), hop);
			await rm(join(seat.root, "usr/bin/node"));
			await symlink(hop, join(seat.root, "usr/bin/node"));
		},
	});
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /\/home\/worker\/node, which leads through another link/);
});

test("the install refuses a missing root's Node with exit 1, and its next step installs it as phase 4 of the seat setup says", async (t) => {
	const run = await refused(t, install, { prepare: (seat) => rm(join(seat.root, "usr/bin/node")) });
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(
		lastLine(run.outcome) ?? "",
		/; as root, install root's Node as docs\/seat\/agent-setup\.md phase 4 says, then run the setup again$/,
	);
});

// R-228 Change 3: the setup's walk is the module of root ownership's, which answers a part that is not there by the
// time it reads it as missing, a refusal, where the setup's own walk ended with PATH_UNREADABLE.
test("ROOT_FILE_UNSAFE: the install refuses root's Node whose folder is gone when the walk reads it, with exit 1, naming that folder", async (t) => {
	const seat = await fixtureSeat(t);
	const { run } = seatRunner(seat);
	const folder = join(seat.root, "usr", "bin");
	const real = fs.statSync;
	const gone = Object.assign(new Error(`ENOENT: no such file or directory, stat '${folder}'`), { code: "ENOENT" });
	const mocked = t.mock.method(fs, "statSync", (path: PathLike, options?: fs.StatSyncOptions) => {
		if (path === folder) {
			throw gone;
		}
		return real(path, options);
	});
	// The module of root ownership imports statSync by name, so it sees the mock only after the named exports are synced.
	syncBuiltinESMExports();
	t.after(() => {
		mocked.mock.restore();
		syncBuiltinESMExports();
	});
	const outcome = await setup(seat, install(seat), run);
	assert.deepEqual(
		[outcome.code, outcome.stderr.includes(`lies below ${folder}, which is missing`)],
		[1, true],
		outcome.stderr || outcome.stdout,
	);
	assert.equal(ended(outcome).code, "ROOT_FILE_UNSAFE");
});

// The key's source is copied into the poller's key, so a link that another account could point elsewhere stays refused.
test("the install refuses a key source that is a symbolic link with exit 1 and changes nothing", async (t) => {
	const linked = (seat: Seat) => join(seat.root, "root", "linked.pem");
	const run = await refused(t, (seat) => ["install", "--worker", "worker", "--app-id", "7", "--key", linked(seat)], {
		prepare: (seat) => symlink(seat.key, linked(seat)),
	});
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /linked\.pem is a symbolic link/);
});

// The migration: a seat the shell script set up holds poller.env and the units that load it; the install rewrites both
// units without it, stops the timer first, and removes the file, naming it.
test("an install over the shell script's setup removes poller.env, names it, stops the timer first and rewrites both units", async (t) => {
	const seat = await fixtureSeat(t);
	const units = join(seat.root, "etc/systemd/system");
	await put(join(seat.root, "etc/limen-github/poller.env"), "LIMEN_GITHUB_APP_ID=7\n", 0o600);
	await put(join(units, "limen-github.service"), "[Service]\nEnvironmentFile=/etc/limen-github/poller.env\n");
	await put(join(units, "limen-github.timer"), "[Timer]\nOnBootSec=1min\n");
	const { run, calls } = seatRunner(seat);
	const outcome = await setup(seat, install(seat), run);
	assert.equal(outcome.code, 0, outcome.stderr);
	const changes = calls.filter((call) => !CHECKS.test(call));
	const texts = await Promise.all(githubUnitFiles().map(({ file }) => readFile(join(units, file), "utf8")));
	assert.deepEqual(
		[
			changes.slice(0, 2),
			existsSync(join(seat.root, "etc/limen-github/poller.env")),
			outcome.stdout.includes("removed /etc/limen-github/poller.env"),
			texts,
		],
		[
			["systemctl disable --now limen-github.timer [units]", "systemctl stop limen-github.service [units]"],
			false,
			true,
			githubUnitFiles().map(({ text }) => text),
		],
	);
});

/** The state root of the fixture seat `seat`, and its project's folder there. */
const stateRoot = (seat: Seat) => join(seat.root, "var/lib/limen-github/state");
const projectFolder = (seat: Seat) => projectState(seat.project, stateRoot(seat));

/** A folder `<root>/outside` at 0755 that a link below the poller's folders names, and its mode and owner. */
async function outside(seat: Seat): Promise<string> {
	const folder = join(seat.root, "outside");
	await mkdir(folder);
	await chmod(folder, 0o755);
	return folder;
}

/**
 * Places, before the install, a symbolic link at `link(seat)`, below a folder the poller's account owns, naming the
 * folder `<root>/outside`; the install must refuse it before any change and leave the folder as it was (A-025).
 */
async function linkedRefusal(t: TestContext, link: (seat: Seat) => string) {
	const run = await refused(t, install, {
		prepare: async (seat) => {
			await mkdir(join(link(seat), ".."), { recursive: true });
			await symlink(await outside(seat), link(seat));
		},
	});
	return run;
}

// Review round 1, finding 1: root chowned and chmodded by path, so a link the poller's account placed below its home
// moved root's change onto the folder the link names.
test("the install refuses a state root that is a symbolic link with exit 1, names it, and leaves the folder it names as it was", async (t) => {
	const run = await linkedRefusal(t, stateRoot);
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /var\/lib\/limen-github\/state is a symbolic link/);
});

test("the install refuses a project's state folder that is a symbolic link with exit 1 and leaves the folder it names as it was", async (t) => {
	const run = await linkedRefusal(t, projectFolder);
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /is a symbolic link/);
});

test("the install refuses a pin that is a symbolic link with exit 1 and leaves the folder it names as it was", async (t) => {
	const run = await linkedRefusal(t, (seat) => join(projectFolder(seat), "repo"));
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /repo is a symbolic link/);
});

// The link can also come after the checks: root then changes each folder below the poller's home through a descriptor
// opened with O_NOFOLLOW, which a link fails, never by path.
test("a state root that becomes a symbolic link during the install ends it with exit 4 and its owner and mode reach no folder through it", async (t) => {
	const seat = await fixtureSeat(t);
	const folder = await outside(seat);
	const placeLink = () => symlinkSync(folder, stateRoot(seat));
	const { run } = seatRunner(seat, { during: { program: "usermod", act: placeLink } });
	const outcome = await setup(seat, install(seat), run);
	assert.deepEqual([outcome.code, (await lstat(folder)).mode & 0o7777], [4, 0o755], outcome.stderr);
	assert.match(outcome.stderr, /var\/lib\/limen-github\/state/);
});

// Review round 1, finding 2: root granted on the registry by its path, which a link of the agents' account can name.
test("the install refuses a registry that is a symbolic link with exit 1 and grants nothing", async (t) => {
	const run = await refused(t, install, {
		prepare: async (seat) => {
			const real = join(seat.root, "elsewhere", "projects");
			await mkdir(join(real, ".."), { recursive: true });
			await rename(seat.registry, real);
			await symlink(real, seat.registry);
		},
	});
	assert.deepEqual([run.outcome.code, run.changes, run.after], [1, [], run.before]);
	assert.match(run.outcome.stderr, /only along a real path/);
});

/**
 * Makes `realpath` of node:fs/promises, as the setup imports it, fail with EACCES for the path `denied` and pass every
 * other path to the real one, until the test `t` ends. A path whose stat passes cannot fail realpath by its modes, so
 * the failure is made where the setup calls it.
 */
function deniedRealpath(t: TestContext, denied: string): void {
	const real = fsPromises.realpath;
	const failure = Object.assign(new Error(`EACCES: permission denied, realpath '${denied}'`), { code: "EACCES" });
	const mocked = t.mock.method(fsPromises, "realpath", (path: PathLike) =>
		path === denied ? Promise.reject(failure) : real(path),
	);
	// The setup imports realpath by name, so it sees the mock only after the named exports are synced.
	syncBuiltinESMExports();
	t.after(() => {
		mocked.mock.restore();
		syncBuiltinESMExports();
	});
}

// N6, T-01: a read of the validate that fails for another reason than a missing path is the environment's failure, named
// by its path and its reason, never an internal error.
test("PATH_UNREADABLE: the install with a registered project whose realpath fails with EACCES exits 4 naming the path, and changes nothing", async (t) => {
	const seat = await fixtureSeat(t);
	const { run, calls } = seatRunner(seat);
	const before = await tree(seat.root);
	deniedRealpath(t, seat.project);
	const outcome = await setup(seat, install(seat), run);
	assert.equal(outcome.code, 4, outcome.stderr);
	assert.deepEqual(
		[
			outcome.code,
			ended(outcome),
			outcome.stderr.startsWith(`cannot read ${seat.project}: EACCES: permission denied`),
			calls.filter((call) => !CHECKS.test(call)),
			await tree(seat.root),
		],
		[4, { class: "environment", code: "PATH_UNREADABLE", next: null }, true, [], before],
		outcome.stderr,
	);
});

// R-055 (R-126's open point 3): `seat/deploy.ts` runs this step of the new version at each deployment.
test("units writes this version's poller units, verifies them and reloads, then writes nothing again, and changes nothing else", async (t) => {
	const seat = await fixtureSeat(t);
	const first = seatRunner(seat);
	const wrote = await setup(seat, ["units"], first.run);
	const again = seatRunner(seat);
	const kept = await setup(seat, ["units"], again.run);
	const units = "<root>/etc/systemd/system/limen-github.service <root>/etc/systemd/system/limen-github.timer";
	assert.deepEqual(
		[wrote.code, first.calls, kept.code, again.calls],
		[
			0,
			[`systemd-analyze verify ${units} [units]`, "systemctl daemon-reload [units]"],
			0,
			["systemctl daemon-reload [units]"],
		],
		wrote.stderr,
	);
	for (const unit of githubUnitFiles()) {
		assert.equal(await readFile(join(seat.root, "etc/systemd/system", unit.file), "utf8"), unit.text);
	}
});

test("units refuses with exit 1 and runs nothing unless it runs as root", async (t) => {
	const seat = await fixtureSeat(t);
	const { run, calls } = seatRunner(seat);
	const outcome = await setup(seat, ["units"], run, UID + 1);
	assert.deepEqual([outcome.code, calls], [1, []], outcome.stderr);
});
