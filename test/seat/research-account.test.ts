// seat/research-account.ts: root's install of the spool and the scan's and runner's units through a recording runner,
// the scan of each file of a temporary spool into a temporary state folder, against a project's published copy, and
// its advance of each queued question's runs (R-201, R-210).
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import type { Ran } from "../../seat/program.ts";
import { type ResearchInput, runResearch } from "../../seat/research-account.ts";
import {
	RESEARCH_RUN_SERVICE,
	RESEARCH_RUN_TIMER,
	RESEARCH_SERVICE,
	RESEARCH_TIMER,
	researchUnitFiles,
} from "../../seat/units.ts";
import { PLANT_LIMITS } from "../../src/project/limits.ts";
import { PLANT_ROUTES } from "../../src/project/routes.ts";
import {
	collectedPath,
	collectRun,
	endPath,
	handOffName,
	type RunEnd,
	type RunKey,
	readCollected,
	readHandOff,
	workFolder,
} from "../../src/research/runs.ts";
import { scanQuestion } from "../../src/research/scanner.ts";
import { coordinatorId } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";
import { republish, writeLimits, writeRoutes } from "../plant.ts";

const SCRIPT = fileURLToPath(new URL("../../seat/research-account.ts", import.meta.url));
const ACCOUNT = "research-test";
const AGENTS = "agents";
/** The user id the tests run with; the fixtures count it as root's. */
const UID = process.getuid?.() ?? 1000;
/** The research account's uid and the agents' primary group, as the fixture's password file names them. */
const RESEARCH_UID = "997";
const AGENTS_GID = "1001";
/** A question that names its source and holds no secret, and one whose sixth word has a random key's form. */
const QUESTION = "Why does URL.parse return null where new URL throws? Read https://nodejs.org/api/url.html";
const SECRET_QUESTION = "Read https://nodejs.org/api/url.html with the word Zq8xV3mN7pR2tY6wK9bL in mind.";
/** The route of a researcher in the plant's routes file: its fields, and its time limit of 90 minutes. */
const ROUTE = { provider: "p", model: "m", thinking: "high", timeout: 90 * 60_000 };

type Fixture = {
	readonly dir: string;
	readonly passwd: string;
	/** The agents' home, whose registry names a project, so the install takes it for an agents' account. */
	readonly registry: string;
	readonly units: string;
	readonly spool: string;
	readonly state: string;
	readonly copies: string;
	/** The runner's state folder, whose work folders the scan reads an end file from. */
	readonly run: string;
};

async function fixture(t: TestContext): Promise<Fixture> {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "limen-research-")));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const home = join(dir, "agents");
	const [units, spool, state, copies, run] = [
		join(dir, "units"),
		join(dir, "spool"),
		join(dir, "state"),
		join(dir, "copies"),
		join(dir, "run"),
	];
	await mkdir(join(home, ".limen"), { recursive: true });
	await Promise.all([units, spool, state, copies, run].map((folder) => mkdir(folder)));
	const registry = join(home, ".limen", "projects");
	// B12: a registered root below /home, which the runner's unit hides; it need not exist.
	await writeFile(registry, "/home/agents/project\n");
	const passwd = join(dir, "passwd");
	await writeFile(
		passwd,
		[
			`root:x:0:0:root:${join(dir, "root")}:/bin/sh`,
			`${AGENTS}:x:1000:${AGENTS_GID}::${home}:/bin/sh`,
			`agents-twin:x:1000:${AGENTS_GID}::${join(dir, "twin")}:/bin/sh`,
			`${ACCOUNT}:x:${RESEARCH_UID}:997::${join(dir, "research-home")}:/usr/sbin/nologin`,
			"",
		].join("\n"),
	);
	withEnvironment(t, {
		LIMEN_RESEARCH_SPOOL: spool,
		LIMEN_RESEARCH_STATE: state,
		LIMEN_RESEARCH_RUN: run,
		LIMEN_COPY_ROOT: copies,
	});
	return { dir, passwd, registry, units, spool, state, copies, run };
}

/** A runner that records every program it is asked to run and answers each with `answer`, success by default. */
function runner(answer: (argv: readonly string[]) => Ran = () => ({ status: 0, stdout: "", stderr: "" })) {
	const calls: string[] = [];
	const run = (argv: readonly [string, ...string[]]): Ran => {
		calls.push(argv.join(" "));
		return answer(argv);
	};
	return { calls, run };
}

function input(f: Fixture, args: readonly string[], overrides: Partial<ResearchInput> = {}): ResearchInput {
	return {
		args,
		passwd: f.passwd,
		uid: UID,
		rootUid: UID,
		run: runner(() => assert.fail("a scan starts no program")).run,
		unitFolder: f.units,
		...overrides,
	};
}

const INSTALL = ["install", "--account", ACCOUNT, "--agents", AGENTS] as const;

/** The install's probes of the seat tools it needs (T-12), each a call that prints only a version. */
const PROBES = ["setfacl --version", "systemd-analyze --version", "systemctl --version"];

/** The four units of the research account, the scan's and the runner's, in the order the install writes them. */
const UNITS = [RESEARCH_SERVICE, RESEARCH_TIMER, RESEARCH_RUN_SERVICE, RESEARCH_RUN_TIMER];

/** The verification of the four units in `f`'s unit folder. */
const verifyCommand = (f: Fixture) => `systemd-analyze verify ${UNITS.map((unit) => join(f.units, unit)).join(" ")}`;

/** The commands of an install for `f`: the probes, the spool and its default ACL, the four units and both timers. */
const installCommands = (f: Fixture) => [
	...PROBES,
	`install -d -o ${RESEARCH_UID} -g ${AGENTS_GID} -m 1770 ${f.spool}`,
	`setfacl -d -m u:${ACCOUNT}:r-- ${f.spool}`,
	verifyCommand(f),
	"systemctl daemon-reload",
	`systemctl enable --now ${RESEARCH_TIMER}`,
	`systemctl enable --now ${RESEARCH_RUN_TIMER}`,
];

const unitText = (name: string) =>
	(researchUnitFiles(ACCOUNT).find((unit) => unit.file === name) ?? assert.fail(name)).text;

// R-201 B1 as Decision 6 amends it: the agents' group reads the spool, since the atomic-write module's folder sync
// opens the folder to read once the submit placed a request; the default ACL lets the scan read each file whatever the
// agents' umask, and the sticky bit keeps a file from being removed by any account but its own and the folder's owner.
test("install makes the spool the research account's with the agents' group and mode 1770, gives it the default ACL, writes the four units, verifies them, reloads and enables both timers", async (t) => {
	const f = await fixture(t);
	const { calls, run } = runner();
	const ran = await runResearch(input(f, INSTALL, { run }));
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(calls, installCommands(f));
	assert.deepEqual(
		await Promise.all(UNITS.map((name) => readFile(join(f.units, name), "utf8"))),
		UNITS.map((name) => unitText(name)),
	);
	assert.match(ran.stdout, /enabled limen-research-run\.timer: each minute it runs one handed run's engine/);
});

test("install takes its two flags in either order", async (t) => {
	const f = await fixture(t);
	const { calls, run } = runner();
	const ran = await runResearch(input(f, ["install", "--agents", AGENTS, "--account", ACCOUNT], { run }));
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(calls, installCommands(f));
});

test("install run again writes and verifies no unit, and makes the spool, sets its ACL, reloads and enables as before", async (t) => {
	const f = await fixture(t);
	assert.equal((await runResearch(input(f, INSTALL, { run: runner().run }))).code, 0);
	const before = await stat(join(f.units, RESEARCH_SERVICE));
	const again = runner();
	const ran = await runResearch(input(f, INSTALL, { run: again.run }));
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(
		again.calls,
		installCommands(f).filter((call) => !call.startsWith("systemd-analyze verify")),
	);
	assert.equal((await stat(join(f.units, RESEARCH_SERVICE))).ino, before.ino);
});

/** An install of `f` with `args` that must refuse with exit 1, run no program and write no unit; its stderr. */
async function refusedInstall(f: Fixture, args: readonly string[], overrides: Partial<ResearchInput> = {}) {
	const { calls, run } = runner();
	const ran = await runResearch(input(f, args, { run, ...overrides }));
	assert.equal(ran.code, 1, ran.stderr);
	assert.deepEqual(calls, []);
	assert.deepEqual(await readdir(f.units), []);
	return ran.stderr;
}

test("install refuses with exit 1 and runs nothing when it does not run as root", async (t) => {
	const f = await fixture(t);
	const stderr = await refusedInstall(f, INSTALL, { rootUid: UID + 1 });
	assert.match(stderr, /runs only as root/);
});

test("install refuses with exit 1 and runs nothing when the research account or the agents' account does not exist, naming it", async (t) => {
	const f = await fixture(t);
	const research = await refusedInstall(f, ["install", "--account", "nobody-here", "--agents", AGENTS]);
	assert.match(research, /the account nobody-here does not exist/);
	const agents = await refusedInstall(f, ["install", "--account", ACCOUNT, "--agents", "nobody-here"]);
	assert.match(agents, /the account nobody-here does not exist/);
});

// G2 B2c: the scan runs outside the agents' account, on an account of its own.
test("install refuses with exit 1 and runs nothing for a research account of uid 0, naming it", async (t) => {
	const f = await fixture(t);
	const stderr = await refusedInstall(f, ["install", "--account", "root", "--agents", AGENTS]);
	assert.match(stderr, /refused: root has uid 0/);
});

test("install refuses with exit 1 and runs nothing for a research account that is the agents' account by name or by uid", async (t) => {
	const f = await fixture(t);
	const same = await refusedInstall(f, ["install", "--account", AGENTS, "--agents", AGENTS]);
	assert.match(same, /refused: agents is the agents' account/);
	const twin = await refusedInstall(f, ["install", "--account", "agents-twin", "--agents", AGENTS]);
	assert.match(twin, /refused: agents-twin is the agents' account/);
});

test("install refuses with exit 1 and runs nothing for a research account whose home holds a Limen registry, naming it", async (t) => {
	const f = await fixture(t);
	const passwd = (await readFile(f.passwd, "utf8")).replace(join(f.dir, "research-home"), join(f.dir, "agents"));
	await writeFile(f.passwd, passwd);
	const stderr = await refusedInstall(f, INSTALL);
	assert.ok(stderr.includes(`refused: the home of ${ACCOUNT} holds the Limen registry ${f.registry}`), stderr);
});

test("install exits 4 naming setfacl when it cannot run, before any change", async (t) => {
	const f = await fixture(t);
	const { calls, run } = runner((argv) =>
		argv[0] === "setfacl"
			? { status: null, stdout: "", stderr: "", error: "spawnSync setfacl ENOENT" }
			: { status: 0, stdout: "", stderr: "" },
	);
	const ran = await runResearch(input(f, INSTALL, { run }));
	assert.equal(ran.code, 4, ran.stderr);
	assert.match(ran.stderr, /setfacl cannot run/);
	assert.deepEqual(calls, ["setfacl --version"]);
	assert.deepEqual(await readdir(f.units), []);
});

test("units writes the units for the account, verifies them and reloads, and makes no spool", async (t) => {
	const f = await fixture(t);
	const { calls, run } = runner();
	const ran = await runResearch(input(f, ["units", "--account", ACCOUNT], { run }));
	assert.equal(ran.code, 0, ran.stderr);
	assert.deepEqual(calls, [verifyCommand(f), "systemctl daemon-reload"]);
	assert.equal(await readFile(join(f.units, RESEARCH_RUN_SERVICE), "utf8"), unitText(RESEARCH_RUN_SERVICE));
});

// B12: the runner's unit hides /home and /root alone, so a repository outside them would be readable to a research run.
// The root is fixed, not the fixture's: the temporary folder lies below /home when TMPDIR does, as the gate sets it.
// It need not exist: the registry reader takes a missing root for one that is not a project, which the check refuses.
test("install and units refuse with exit 1 and run nothing for a registered project root outside /home and /root, naming it", async (t) => {
	const f = await fixture(t);
	const outside = "/srv/agents/project";
	await writeFile(f.registry, `/home/agents/project\n${outside}\n`);
	for (const args of [INSTALL, ["units", "--account", ACCOUNT]]) {
		const stderr = await refusedInstall(f, args);
		assert.ok(
			stderr.includes(`refused: the project root ${outside} of ${f.registry} lies outside /home and /root`),
			stderr,
		);
	}
});

// Decision 12 (4), B12: a run reads a repository by its real path, so a root that links outside /home and /root is
// refused whatever its text. The link's target, /usr, lies outside both wherever the temporary folder lies; where the
// fixture lies below /home, as under the gate, the real path alone refuses it.
test("install and units refuse with exit 1 and run nothing for a registered project root that links outside /home and /root, naming its text and its real path", async (t) => {
	const f = await fixture(t);
	const root = join(f.dir, "agents", "project");
	await symlink("/usr", root);
	const real = await realpath(root);
	await writeFile(f.registry, `/home/agents/project\n${root}\n`);
	for (const args of [INSTALL, ["units", "--account", ACCOUNT]]) {
		const stderr = await refusedInstall(f, args);
		const named = `refused: the project root ${root} of ${f.registry}, whose real path is ${real}, lies outside /home and /root`;
		assert.ok(stderr.includes(named), stderr);
	}
});

test("a wrong use exits 2 and names the four subcommands", async (t) => {
	const f = await fixture(t);
	const wrong = [
		[],
		["install", "--account", ACCOUNT],
		["scan", "--now"],
		["run", "--now"],
		["units", "--agents", AGENTS],
	];
	for (const args of wrong) {
		const ran = await runResearch(input(f, args));
		assert.equal(ran.code, 2, `${args.join(" ")}: ${ran.stderr}`);
		assert.match(ran.stderr, /scan\n.*run\n.*install --account <research account> --agents <agents' account>\n.*units/);
	}
});

test("the entry point runs as a program: without a subcommand it exits 2", () => {
	const ran = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8", timeout: 60_000 });
	assert.equal(ran.status, 2, ran.stderr);
	assert.match(ran.stderr, /install --account/);
});

/**
 * A project for `f` whose published copy switches the research module on, unless `off`, and holds the plant's routes,
 * or a routes file with no researcher entry when `noResearcher`; its root, which only its id names in the copy.
 */
async function project(
	t: TestContext,
	f: Fixture,
	options: { readonly off?: true; readonly noResearcher?: true } = {},
): Promise<string> {
	const root = await realpath(await mkdtemp(join(tmpdir(), "limen-research-project-")));
	t.after(() => rm(root, { recursive: true, force: true }));
	await writeLimits(root, { modules: { research: options.off === undefined } });
	await writeRoutes(root);
	if (options.noResearcher) {
		await writeFile(join(root, PLANT_ROUTES), `${JSON.stringify({ worker: { ...ROUTE, timeout: "90m" } })}\n`);
	}
	await republish(root, f.copies);
	return root;
}

/** A request of the submit's form for the project at `root`, and its name in the spool. */
function requestOf(root: string, question = QUESTION, folder = "2026-12-10-why-does-url-parse") {
	const request = { version: 1, project: coordinatorId(root), root, folder, question };
	return { request, name: `${request.project}.${folder}.json` };
}

/** Writes `text` as the spool file `name`, as the submit or a job of the agents' account writes it. */
const spoolFile = (f: Fixture, name: string, text: string) => writeFile(join(f.spool, name), text);

/** The JSON of the file `name` of the state folder's `part`, or undefined when there is none. */
async function stateFile(f: Fixture, part: "queue" | "refused", name: string): Promise<unknown> {
	const text = await readFile(join(f.state, part, name), "utf8").catch(() => undefined);
	return text === undefined ? undefined : JSON.parse(text);
}

/** The names of the state folder's `part`, none while it is not there. */
const stateNames = (f: Fixture, part: "queue" | "refused") => readdir(join(f.state, part)).catch(() => []);

const scan = (f: Fixture) => runResearch(input(f, ["scan"]));

/** The journal line of a hand-off of run `n` of a question of the project `project`, which names no folder. */
const handed = (project: string, n: number) => `handed run ${n} of a question of project ${project} to the runner`;
/** The journal line of the fetch of run `n`'s sources, with its counts, which names no URL, path or quote (R-211). */
const fetchedLine = (project: string, n: number, counts: string) =>
	`fetched the sources of run ${n} of a question of project ${project}: ${counts}`;

test("a scan writes a valid request whole into the queue with the researcher route of its project's copy, and removes it from the spool", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f));
	await spoolFile(f, name, `${JSON.stringify(request, null, "\t")}\n`);
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout, ran.stderr], [0, `queued ${name}\n${handed(request.project, 1)}\n`, ""]);
	assert.deepEqual(await stateFile(f, "queue", name), { ...request, route: ROUTE });
	assert.deepEqual([await readdir(f.spool), await stateNames(f, "refused")], [[], []]);
	assert.equal((await stat(join(f.state, "queue"))).mode & 0o777, 0o700);
});

// A-008: the refusal names the rule and the word's place, never the question's text.
test("a scan refuses a request whose question holds a secret, with the scanner's code and message and no text of the question", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f), SECRET_QUESTION);
	await spoolFile(f, name, JSON.stringify(request));
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout], [0, `refused ${name}: RESEARCH_SECRET\n`], ran.stderr);
	const refusal = scanQuestion(SECRET_QUESTION);
	assert.deepEqual(await stateFile(f, "refused", name), {
		version: 1,
		project: request.project,
		folder: request.folder,
		code: "RESEARCH_SECRET",
		message: refusal?.message,
	});
	const text = await readFile(join(f.state, "refused", name), "utf8");
	assert.ok(!text.includes("Zq8xV3mN7pR2tY6wK9bL") && !text.includes("nodejs.org"), text);
	assert.ok(!ran.stdout.includes("Zq8xV3mN7pR2tY6wK9bL"), ran.stdout);
	assert.deepEqual([await readdir(f.spool), await stateNames(f, "queue")], [[], []]);
	assert.equal((await stat(join(f.state, "refused"))).mode & 0o777, 0o755);
});

test("a scan refuses a request whose project's copy has the research module off, with MODULE_OFF", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f, { off: true }));
	await spoolFile(f, name, JSON.stringify(request));
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout], [0, `refused ${name}: MODULE_OFF\n`], ran.stderr);
	const refusal = await stateFile(f, "refused", name);
	assert.ok(JSON.stringify(refusal).includes(`${PLANT_LIMITS} (\\"modules\\": {\\"research\\": true})`));
	assert.deepEqual([await readdir(f.spool), await stateNames(f, "queue")], [[], []]);
});

test("a scan refuses a request whose project has no published copy, with MODULE_OFF", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf("/home/agents/no-copy");
	await spoolFile(f, name, JSON.stringify(request));
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout], [0, `refused ${name}: MODULE_OFF\n`], ran.stderr);
	assert.match(JSON.stringify(await stateFile(f, "refused", name)), /has no published copy/);
});

test("a scan refuses a request whose project's copy names no researcher route, with ROUTE_MISSING", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f, { noResearcher: true }));
	await spoolFile(f, name, JSON.stringify(request));
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout], [0, `refused ${name}: ROUTE_MISSING\n`], ran.stderr);
	assert.match(JSON.stringify(await stateFile(f, "refused", name)), /has no researcher entry/);
	assert.deepEqual(await stateNames(f, "queue"), []);
});

// AC-7: a link, a folder, a FIFO, an oversized file and a bad name name no project, so each goes with no refusal.
test("a scan removes a link, a folder, a FIFO, an oversized file and a bad name with a journal line each, and writes no refusal", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f));
	const target = join(f.dir, "target.json");
	await writeFile(target, JSON.stringify(request));
	const link = `${request.project}.2026-12-10-a-link.json`;
	await symlink(target, join(f.spool, link));
	const folder = `${request.project}.2026-12-10-b-folder.json`;
	await mkdir(join(f.spool, folder));
	const fifo = `${request.project}.2026-12-10-c-fifo.json`;
	execFileSync("mkfifo", [join(f.spool, fifo)]);
	const large = name.replace(".json", "-d.json");
	const text = `${JSON.stringify(request)}${" ".repeat(20_000)}`;
	await spoolFile(f, large, text);
	// `z` sorts after every hexadecimal digit, so the bad name comes last whatever the project's id.
	await spoolFile(f, "zz-bad-name.json", JSON.stringify(request));
	const ran = await scan(f);
	assert.equal(ran.code, 0, ran.stderr);
	const size = Buffer.byteLength(text).toLocaleString("en-US");
	assert.deepEqual(ran.stdout.split("\n"), [
		`removed ${link}: a symbolic link`,
		`removed ${folder}: a folder`,
		`removed ${fifo}: a FIFO`,
		`removed ${large}: a file of ${size} bytes, more than the 16,384 a request may have`,
		"removed zz-bad-name.json: a name that is not <project id>.<folder>.json",
		"",
	]);
	assert.deepEqual(
		[await readdir(f.spool), await stateNames(f, "queue"), await stateNames(f, "refused")],
		[[], [], []],
	);
	assert.equal(await readFile(target, "utf8"), JSON.stringify(request));
});

test("a scan leaves a temporary file of the atomic-write module where it is", async (t) => {
	const f = await fixture(t);
	const { request, name } = requestOf(await project(t, f));
	const temporary = `${name}.4242.0123456789abcdef.tmp`;
	await spoolFile(f, temporary, JSON.stringify(request));
	const ran = await scan(f);
	assert.deepEqual([ran.code, ran.stdout], [0, ""], ran.stderr);
	assert.deepEqual(await readdir(f.spool), [temporary]);
});

test("a scan removes a request whose project is not the id of its root, with no refusal and nothing queued", async (t) => {
	const f = await fixture(t);
	const root = await project(t, f);
	const { request, name } = requestOf(root);
	await spoolFile(f, name, JSON.stringify({ ...request, root: `${root}-other` }));
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[0, `removed ${name}: a request whose project is not the id of its root\n`],
		ran.stderr,
	);
	assert.deepEqual(
		[await readdir(f.spool), await stateNames(f, "queue"), await stateNames(f, "refused")],
		[[], [], []],
	);
});

test("a scan takes the spool's files in name order, whatever order they were written in", async (t) => {
	const f = await fixture(t);
	const root = await project(t, f);
	const first = requestOf(root, QUESTION, "2026-12-10-a");
	const second = requestOf(root, QUESTION, "2026-12-10-b");
	const third = requestOf(root, QUESTION, "2026-12-10-c");
	for (const each of [third, first, second]) {
		await spoolFile(f, each.name, JSON.stringify(each.request));
	}
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[
			0,
			[
				`queued ${first.name}`,
				`queued ${second.name}`,
				`queued ${third.name}`,
				...Array.from({ length: 3 }, () => handed(first.request.project, 1)),
				"",
			].join("\n"),
		],
		ran.stderr,
	);
});

test("a scan leaves a folder it cannot remove in the spool, takes the files after it, and then exits 4 naming it", async (t) => {
	const f = await fixture(t);
	const root = await project(t, f);
	const full = `${coordinatorId(root)}.2026-12-10-a.json`;
	await mkdir(join(f.spool, full));
	await writeFile(join(f.spool, full, "inside"), "");
	const after = requestOf(root, QUESTION, "2026-12-10-b");
	await spoolFile(f, after.name, JSON.stringify(after.request));
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[4, `queued ${after.name}\n${handed(coordinatorId(root), 1)}\n`],
		ran.stderr,
	);
	assert.ok(ran.stderr.includes(full) && ran.stderr.includes("ENOTEMPTY"), ran.stderr);
	assert.deepEqual(await readdir(f.spool), [full]);
	assert.deepEqual(await stateNames(f, "queue"), [after.name]);
});

test("a scan without a spool folder exits 4 and names the install", async (t) => {
	const f = await fixture(t);
	await rm(f.spool, { recursive: true });
	const ran = await scan(f);
	assert.equal(ran.code, 4, ran.stderr);
	assert.match(ran.stderr, /install --account <research account> --agents <agents' account>/);
});

/**
 * A question of `f`'s project, `question` in the folder `folder` unless others are given, queued by a scan, which
 * hands run 1 to the runner; its request and its run 1.
 */
async function queuedQuestion(t: TestContext, f: Fixture, question = QUESTION, folder?: string) {
	const { request, name } = requestOf(await project(t, f), question, folder);
	await spoolFile(f, name, JSON.stringify(request));
	assert.equal((await scan(f)).code, 0);
	const run: RunKey = { project: request.project, folder: request.folder, n: 1 };
	return { request, run };
}

/** Writes the end file `end` of `run` into the run's work folder, as the runner does; or the text `text`. */
async function runnerEnd(run: RunKey, fields: Partial<RunEnd>, text?: string): Promise<RunEnd> {
	const end: RunEnd = {
		version: 1,
		...run,
		role: "researcher",
		state: "done",
		failure: null,
		resetAt: null,
		report: `report ${run.n}`,
		startedAt: "2026-12-11T10:00:00.000Z",
		endedAt: "2026-12-11T10:20:00.000Z",
		...fields,
	};
	const work = workFolder(handOffName(run));
	await mkdir(work, { recursive: true });
	await writeFile(endPath(work), text ?? JSON.stringify(end));
	return end;
}

// R-210 Change 2, Decision 1: the scan, which runs no model, decides a question's runs; the journal names no folder.
test("a scan hands a queued question's run 1 to the runner, role researcher, with its question and route, in a line that names no folder", async (t) => {
	const f = await fixture(t);
	const { request, run } = await queuedQuestion(t, f);
	assert.deepEqual(await readHandOff(handOffName(run)), {
		version: 1,
		...run,
		role: "researcher",
		question: QUESTION,
		route: ROUTE,
	});
	const again = await scan(f);
	assert.deepEqual([again.code, again.stdout], [0, ""], again.stderr);
	assert.ok(!handed(request.project, 1).includes(request.folder));
});

test("a scan collects a run whose work folder holds an end file, removes its hand-off and, after a done run 1, hands run 2 at once", async (t) => {
	const f = await fixture(t);
	const { request, run } = await queuedQuestion(t, f);
	const end = await runnerEnd(run, {});
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[
			0,
			[
				`collected run 1 of a question of project ${request.project}: done`,
				fetchedLine(request.project, 1, "0 fetched, 0 failed"),
				handed(request.project, 2),
				"",
			].join("\n"),
		],
		ran.stderr,
	);
	assert.deepEqual(await readCollected(run), end);
	assert.equal(await readHandOff(handOffName(run)), undefined);
	const second = { ...run, n: 2 };
	assert.deepEqual(await readHandOff(handOffName(second)), {
		version: 1,
		...second,
		role: "researcher",
		question: QUESTION,
		route: ROUTE,
	});
	const results = join(f.state, "results", `${request.project}.${request.folder}`);
	assert.deepEqual(
		[(await stat(results)).mode & 0o777, (await stat(join(results, "1", "end.json"))).mode & 0o777],
		[0o755, 0o644],
	);
});

test("a scan collects run 2 and then waits: a question with both runs collected gets no hand-off", async (t) => {
	const f = await fixture(t);
	const { request, run } = await queuedQuestion(t, f);
	await runnerEnd(run, {});
	await scan(f);
	await runnerEnd({ ...run, n: 2 }, {});
	const ran = await scan(f);
	const lines = [`collected run 2 of a question of project ${request.project}: done`];
	assert.deepEqual(
		[ran.code, ran.stdout],
		[0, [...lines, fetchedLine(request.project, 2, "0 fetched, 0 failed"), ""].join("\n")],
	);
	const last = await scan(f);
	assert.deepEqual([last.code, last.stdout], [0, ""]);
	assert.deepEqual(await readdir(join(f.state, "runs")), []);
});

// R-202 settles a failed question: the scan stops it.
test("a scan collects a failed run 1 and stops the question: no hand-off of run 2, then and at the next scan", async (t) => {
	const f = await fixture(t);
	const { request, run } = await queuedQuestion(t, f);
	const failure = { kind: "timeout", detail: "timeout after 60000ms" } as const;
	await runnerEnd(run, { state: "failed", failure, report: null });
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[0, `collected run 1 of a question of project ${request.project}: failed, kind timeout\n`],
	);
	assert.deepEqual([(await scan(f)).stdout, await readdir(join(f.state, "runs"))], ["", []]);
});

// The engine can write its work folder: an end file the reader rejects is collected as the scan's own failure.
test("a scan collects an end file the reader rejects as failed, kind internal, with the reader's reason", async (t) => {
	const f = await fixture(t);
	const { run } = await queuedQuestion(t, f);
	await runnerEnd(run, {}, "not json at all");
	assert.equal((await scan(f)).code, 0);
	const collected = await readCollected(run);
	assert.ok(collected !== undefined && !("why" in collected), JSON.stringify(collected));
	assert.deepEqual(
		[collected.state, collected.failure, collected.report, collected.role],
		["failed", { kind: "internal", detail: "a text that is not JSON" }, null, "researcher"],
	);
});

// An end file of another role than its hand-off's names a run the scan did not hand over, so it is not the run's end.
test("a scan collects an end file whose role is not its hand-off's as failed, kind internal, with its hand-off's role", async (t) => {
	const f = await fixture(t);
	const { run } = await queuedQuestion(t, f);
	await runnerEnd(run, { role: "judge" });
	assert.equal((await scan(f)).code, 0);
	const collected = await readCollected(run);
	assert.ok(collected !== undefined && !("why" in collected), JSON.stringify(collected));
	assert.deepEqual(
		[collected.state, collected.failure, collected.role],
		["failed", { kind: "internal", detail: "an end file whose role is not its run's" }, "researcher"],
	);
});

test("a scan removes the hand-off of a collected run that an earlier scan left, so the runner never runs it again", async (t) => {
	const f = await fixture(t);
	const { request, run } = await queuedQuestion(t, f);
	await runnerEnd(run, { state: "failed", failure: { kind: "exit", detail: "the engine exited with code 1" } });
	await scan(f);
	await mkdir(join(f.state, "runs"), { recursive: true });
	const handOff = { version: 1, ...run, role: "researcher", question: QUESTION, route: ROUTE };
	await writeFile(join(f.state, "runs", handOffName(run)), JSON.stringify(handOff));
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[0, `removed the hand-off of run 1 of a question of project ${request.project}, which is collected\n`],
	);
	assert.equal(await readHandOff(handOffName(run)), undefined);
});

/** A local server of pages, each `the page says so`, for the test `t`: its origin and the path of each request. */
async function pages(t: TestContext): Promise<{ readonly base: string; readonly asked: string[] }> {
	const asked: string[] = [];
	const server = createServer((request, response) => {
		asked.push(request.url ?? "");
		response.end("the page says so");
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	t.after(() => server.close());
	const address = server.address();
	assert.ok(address !== null && typeof address === "object", "the server listens on a port");
	return { base: `http://127.0.0.1:${address.port}`, asked };
}

/** The index of the fetched sources of the collected `run`, as JSON, or undefined while there is none. */
async function sourcesIndex(run: RunKey): Promise<unknown> {
	const text = await readFile(join(collectedPath(run), "..", "sources.json"), "utf8").catch(() => undefined);
	return text === undefined ? undefined : JSON.parse(text);
}

/** A question that names the pages of `base`, and a report of a run that cites one of them. */
const pageQuestion = (base: string) => `Does the page say so? Read ${base}/docs/`;
const pageReport = (base: string) => `It does: ${base}/docs/a "the page says so"`;

// R-211 Change 1, Decision 4: the scan, which runs no model, fetches a done run's cited sources once the engine ended,
// and before it writes any later hand-off of the question.
test("a scan fetches a done run's cited sources before it hands run 2, with one journal line of the counts", async (t) => {
	const f = await fixture(t);
	const site = await pages(t);
	const { request, run } = await queuedQuestion(t, f, pageQuestion(site.base));
	await runnerEnd(run, { report: pageReport(site.base) });
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[
			0,
			[
				`collected run 1 of a question of project ${request.project}: done`,
				fetchedLine(request.project, 1, "1 fetched, 0 failed"),
				handed(request.project, 2),
				"",
			].join("\n"),
		],
		ran.stderr,
	);
	assert.deepEqual(site.asked, ["/docs/a"]);
	const index = await sourcesIndex(run);
	assert.ok(JSON.stringify(index).includes('"status":"fetched"'), JSON.stringify(index));
});

// AC-7, V-3: the missing index starts the fetch, so a scan cut between a run's collection and its index's write ends,
// at the next scan, in an index before any later hand-off of its question.
test("a scan cut after it collected a run fetches the run's sources at its next run, before it hands run 2", async (t) => {
	const f = await fixture(t);
	const site = await pages(t);
	const { request, run } = await queuedQuestion(t, f, pageQuestion(site.base));
	await collectRun(await runnerEnd(run, { report: pageReport(site.base) }));
	const ran = await scan(f);
	assert.deepEqual(
		[ran.code, ran.stdout],
		[
			0,
			[
				`removed the hand-off of run 1 of a question of project ${request.project}, which is collected`,
				fetchedLine(request.project, 1, "1 fetched, 0 failed"),
				handed(request.project, 2),
				"",
			].join("\n"),
		],
		ran.stderr,
	);
	assert.deepEqual(site.asked, ["/docs/a"]);
});

// R-211 Change 4: one fetched run a scan run keeps the scan unit's bound finite, so a second waits for the next run.
test("a scan fetches the sources of one collected run a run, and another question's run waits for the next scan with no hand-off", async (t) => {
	const f = await fixture(t);
	const site = await pages(t);
	const queued = [
		await queuedQuestion(t, f, pageQuestion(site.base), "2026-12-11-a"),
		await queuedQuestion(t, f, pageQuestion(site.base), "2026-12-11-b"),
	];
	// The scan takes the queue in name order, which the projects' ids decide.
	const named = ({ request }: (typeof queued)[number]) => `${request.project}.${request.folder}.json`;
	const [first, second] = queued.sort((one, other) => (named(one) < named(other) ? -1 : 1));
	assert.ok(first !== undefined && second !== undefined);
	for (const { run } of [first, second]) {
		await runnerEnd(run, { report: pageReport(site.base) });
	}
	const ran = await scan(f);
	const [one, two] = [first.request.project, second.request.project];
	assert.deepEqual(
		[ran.code, ran.stdout.split("\n")],
		[
			0,
			[
				`collected run 1 of a question of project ${one}: done`,
				fetchedLine(one, 1, "1 fetched, 0 failed"),
				handed(one, 2),
				`collected run 1 of a question of project ${two}: done`,
				"",
			],
		],
		ran.stderr,
	);
	assert.deepEqual(
		[await sourcesIndex(second.run), await readHandOff(handOffName({ ...second.run, n: 2 }))],
		[undefined, undefined],
	);
	const next = await scan(f);
	assert.deepEqual(
		[next.code, next.stdout],
		[0, `${fetchedLine(two, 1, "1 fetched, 0 failed")}\n${handed(two, 2)}\n`],
		next.stderr,
	);
});

test("a scan fetches nothing for a collected failed run: it writes no index", async (t) => {
	const f = await fixture(t);
	const site = await pages(t);
	const { run } = await queuedQuestion(t, f, pageQuestion(site.base));
	const failure = { kind: "timeout", detail: "timeout after 60000ms" } as const;
	await runnerEnd(run, { state: "failed", failure, report: pageReport(site.base) });
	assert.equal((await scan(f)).code, 0);
	assert.deepEqual([await sourcesIndex(run), site.asked], [undefined, []]);
});

test("run with no hand-off exits 0 and says nothing, and run with words exits 2", async (t) => {
	const f = await fixture(t);
	const ran = await runResearch(input(f, ["run"]));
	assert.deepEqual([ran.code, ran.stdout, ran.stderr], [0, "", ""]);
	assert.equal((await runResearch(input(f, ["run", "now"]))).code, 2);
});
