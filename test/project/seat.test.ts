// src/project/seat.ts: the seat's project registry under contention past a dead lock, and a rewrite that keeps its ACL.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
	closeSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	openSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
	writeSync,
} from "node:fs";
import { mkdir, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { TEMPORARY_NAME } from "../../src/atomic-write.ts";
import { type LockRecord, lockPath } from "../../src/lock.ts";
import { platform } from "../../src/platform/platform.ts";
import { republish, start, switchModules, testProject, until } from "../test-project.ts";

const SEAT_MODULE = new URL("../../src/project/seat.ts", import.meta.url).href;
const PROCESSES = 41;

/** The ACL a fake getfacl prints for the registry: the account's own entries and one read grant, as the alerts' is. */
const ACL = ["user::rw-", "user:reader:r--", "group::r--", "mask::r--", "other::---", ""].join("\n");

/** A getfacl that records its words in the seat folder and prints `ACL`, which the test writes there. */
const GETFACL = ['printf "%s\\n" "$@" > "$LIMEN_HOME/getfacl.args"', 'cat "$LIMEN_HOME/acl.txt"'];

/**
 * A setfacl that records its words, what it reads from stdin, its last word's file as it is then, and the registry as
 * it is then, each in the seat folder.
 */
const SETFACL = [
	'printf "%s\\n" "$@" > "$LIMEN_HOME/setfacl.args"',
	'cat > "$LIMEN_HOME/setfacl.stdin"',
	"for target; do :; done",
	'cat "$target" > "$LIMEN_HOME/setfacl.target"',
	'cat "$LIMEN_HOME/.limen/projects" > "$LIMEN_HOME/setfacl.registry"',
];

/** A setfacl that fails as one does on a file system that takes no ACL. */
const FAILING_SETFACL = [
	"cat > /dev/null",
	"for target; do :; done",
	'echo "setfacl: $target: Operation not supported" >&2',
	"exit 1",
];

/**
 * A new seat folder for the test `t`, holding `.limen/`, a registry with `registry` when it is given, and a folder
 * `bin` of the shell scripts `programs` by name; removed after the test.
 */
function seat(
	t: TestContext,
	registry: string | undefined,
	programs: Readonly<Record<string, readonly string[]>>,
): { readonly home: string; readonly registry: string; readonly bin: string } {
	const home = mkdtempSync(join(tmpdir(), "limen-seat-acl-"));
	t.after(() => rmSync(home, { recursive: true, force: true }));
	const bin = join(home, "bin");
	mkdirSync(join(home, ".limen"));
	mkdirSync(bin);
	for (const [name, lines] of Object.entries(programs)) {
		writeFileSync(join(bin, name), `${["#!/bin/sh", ...lines].join("\n")}\n`, { mode: 0o755 });
	}
	writeFileSync(join(home, "acl.txt"), ACL);
	const file = join(home, ".limen", "projects");
	if (registry !== undefined) {
		writeFileSync(file, registry);
	}
	return { home, registry: file, bin };
}

/**
 * Registers `project` in a process of its own, in test mode, with the seat folder `home` and the PATH `path`: its exit
 * code, its stderr, and the class, code and message of the error the registration failed with, which it prints first.
 */
function register(
	home: string,
	path: string,
	project: string,
): { readonly status: number | null; readonly stderr: string; readonly failure: string } {
	const script = [
		`import { registerProject } from ${JSON.stringify(SEAT_MODULE)};`,
		"await registerProject(process.argv[1]).catch((error) => {",
		"\tconsole.log(JSON.stringify({ class: error.class, code: error.code, message: error.message }));",
		"\tthrow error;",
		"});",
	].join("\n");
	const run = spawnSync(process.execPath, ["--input-type=module", "--eval", script, project], {
		// Test mode, in which alone the seat folder is read from LIMEN_HOME (src/config.ts).
		env: { ...process.env, LIMEN_TEST_MODE: "1", LIMEN_HOME: home, PATH: path },
		encoding: "utf8",
	});
	return { status: run.status, stderr: run.stderr, failure: run.stdout };
}

/** The text of the file `name` in the seat folder `home`, or undefined when there is none. */
function recorded(home: string, name: string): string | undefined {
	return existsSync(join(home, name)) ? readFileSync(join(home, name), "utf8") : undefined;
}

// D-107: the alerts', the poller's and the owner channel's installs grant each its read on the registry by ACL, and a
// rename would give the new file none, so the old file's ACL goes onto the temp before the rename.
test("a registration copies the registry's ACL with getfacl -cp into setfacl for the temp, before the rename", (t) => {
	const { home, registry, bin } = seat(t, "/srv/old\n", { getfacl: GETFACL, setfacl: SETFACL });
	const run = register(home, `${bin}:${process.env.PATH}`, "/srv/new");
	const [flag, input, temporary = ""] = (recorded(home, "setfacl.args") ?? "").trimEnd().split("\n");
	assert.deepEqual(
		{
			status: run.status,
			getfacl: recorded(home, "getfacl.args"),
			setfacl: [
				flag,
				input,
				dirname(temporary),
				basename(temporary).startsWith("projects."),
				TEMPORARY_NAME.test(temporary),
			],
			stdin: recorded(home, "setfacl.stdin"),
			temporary: recorded(home, "setfacl.target"),
			registryThen: recorded(home, "setfacl.registry"),
			registryNow: readFileSync(registry, "utf8"),
		},
		{
			status: 0,
			getfacl: `-cp\n${registry}\n`,
			setfacl: ["-P", "--set-file=-", dirname(registry), true, true],
			stdin: ACL,
			temporary: "/srv/old\n/srv/new\n",
			registryThen: "/srv/old\n",
			registryNow: "/srv/old\n/srv/new\n",
		},
		run.stderr,
	);
});

test("the first registration, with no registry yet, copies no ACL", (t) => {
	const { home, registry, bin } = seat(t, undefined, { getfacl: GETFACL, setfacl: SETFACL });
	const run = register(home, `${bin}:${process.env.PATH}`, "/srv/new");
	assert.deepEqual(
		[run.status, readFileSync(registry, "utf8"), recorded(home, "getfacl.args"), recorded(home, "setfacl.args")],
		[0, "/srv/new\n", undefined, undefined],
		run.stderr,
	);
});

// No install of Limen set an ACL on a seat without getfacl, since each runs setfacl of the same package.
test("a registration with no getfacl on PATH rewrites the registry and runs no setfacl", (t) => {
	const { home, registry, bin } = seat(t, "/srv/old\n", { setfacl: SETFACL });
	const run = register(home, bin, "/srv/new");
	assert.deepEqual(
		[run.status, readFileSync(registry, "utf8"), recorded(home, "setfacl.args")],
		[0, "/srv/old\n/srv/new\n", undefined],
		run.stderr,
	);
});

test("REGISTRY_ACL: a registration whose setfacl fails is an environment failure with setfacl's message, and leaves the registry as it was and no temp", (t) => {
	const { home, registry, bin } = seat(t, "/srv/old\n", { getfacl: GETFACL, setfacl: FAILING_SETFACL });
	const run = register(home, `${bin}:${process.env.PATH}`, "/srv/new");
	const failure = run.failure === "" ? {} : JSON.parse(run.failure);
	assert.deepEqual(
		{
			failed: run.status !== 0,
			failure: [failure.class, failure.code],
			said:
				String(failure.message).includes("setfacl: ") && String(failure.message).includes("Operation not supported"),
			registry: readFileSync(registry, "utf8"),
			temporaries: readdirSync(dirname(registry)).filter((name) => TEMPORARY_NAME.test(name)),
		},
		{
			failed: true,
			failure: ["environment", "REGISTRY_ACL"],
			said: true,
			registry: "/srv/old\n",
			temporaries: [],
		},
		run.stderr,
	);
});

// D-029, A-087: a registration lost while processes took over a dead registry lock together drops a project from the
// seat sweep and the alerts. Each process meets the dead lock at the same moment: it pauses on a FIFO first.
test("A-087: 41 processes that register at once past a registry lock whose owner is dead leave 41 entries", async (t) => {
	const home = mkdtempSync(join(tmpdir(), "limen-seat-"));
	t.after(() => rmSync(home, { recursive: true, force: true }));
	const registry = join(home, ".limen", "projects");
	const [ready, gate] = [join(home, "ready"), join(home, "gate")];
	mkdirSync(ready, { recursive: true });
	mkdirSync(join(home, ".limen"));
	const bootId = platform.bootId();
	const dead: LockRecord = {
		pid: 999_999_999,
		born: "1",
		...(bootId === undefined ? {} : { bootId }),
		token: "d".repeat(32),
		since: "2026-11-20T00:00:00.000Z",
	};
	writeFileSync(lockPath({ file: registry }), `${JSON.stringify(dead)}\n`);
	execFileSync("mkfifo", [gate]);
	const projects = Array.from({ length: PROCESSES }, (_, index) => join(home, `project-${index}`));
	const script = [
		'import { closeSync, openSync, readSync, writeFileSync } from "node:fs";',
		`import { registerProject } from ${JSON.stringify(SEAT_MODULE)};`,
		`writeFileSync(${JSON.stringify(ready)} + "/" + process.pid, "");`,
		`const fd = openSync(${JSON.stringify(gate)}, "r");`,
		"readSync(fd, Buffer.alloc(1));",
		"closeSync(fd);",
		"await registerProject(process.argv[1]);",
	].join("\n");
	const hold = openSync(gate, "r+");
	t.after(() => closeSync(hold));
	const children = projects.map((project) => {
		const child = spawn(process.execPath, ["--input-type=module", "--eval", script, project], {
			// Test mode, in which alone the seat folder is read from LIMEN_HOME (src/config.ts).
			env: { ...process.env, LIMEN_TEST_MODE: "1", LIMEN_HOME: home },
			stdio: ["ignore", "ignore", "pipe"],
		});
		let stderr = "";
		child.stderr.on("data", (chunk) => (stderr += chunk));
		return { child, done: once(child, "exit").then(([code]) => ({ code, stderr })) };
	});
	t.after(() => {
		for (const { child } of children) {
			child.kill("SIGKILL");
		}
	});
	// A child that fails before the FIFO never writes its ready file; count it, so the wait still ends.
	await until(
		home,
		() => readdirSync(ready).length + children.filter(({ child }) => child.exitCode !== null).length >= PROCESSES,
		t.signal,
	);
	writeSync(hold, "x".repeat(PROCESSES));
	const results = await Promise.all(children.map(({ done }) => done));
	assert.deepEqual(
		results.filter(({ code }) => code !== 0),
		[],
	);
	assert.deepEqual(readFileSync(registry, "utf8").trim().split("\n").sort(), projects.toSorted());
});

// D-029, R-019: beside A-087's test above, an older Limen's lock folder, which src/lock.ts reads as a folder lock, met
// by CLI processes at once: 40 workspace inits and 8 seat sweeps, whose sweep drops the registered folders that are gone
// (src/runtime/sweeping.ts).
test("40 workspace inits and 8 seat sweeps that meet an older Limen's registry lock folder with a dead owner at once leave every workspace registered, and the sweeps drop the two gone folders", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const registry = join(p.parent, ".limen/projects"),
		lock = `${registry}.lock`,
		gate = join(p.parent, "registry-gate"),
		ready = join(p.parent, "registry-ready"),
		barrier = join(p.parent, "registry-barrier.mjs");
	const projects = Array.from({ length: 40 }, (_, index) => join(p.parent, `seat-${index}`));
	await Promise.all([...projects, ready].map((dir) => mkdir(dir)));
	await Promise.all(projects.map((dir) => switchModules(dir, ["workspace"])));
	// A workspace has no published main, so only the fixture gives each one a copy, which holds its switch (D-181 (3)).
	await Promise.all(projects.map((dir) => republish(dir, p.env.LIMEN_COPY_ROOT)));
	await writeFile(registry, `${p.root}\n${join(p.parent, "gone-one")}\n${join(p.parent, "gone-two")}\n`);
	// A lock whose owner died long ago: a pid no process holds, an mtime far past any freshness window, and the marker of
	// a reclaimer that died mid-claim inside it.
	await mkdir(lock);
	await writeFile(join(lock, "owner"), "999999999\n");
	await writeFile(join(lock, "reclaimer"), "999999998.0");
	await utimes(lock, new Date(0), new Date(0));
	execFileSync("mkfifo", [gate]);
	// Each process pauses at its first touch of the registry or its lock, so every one meets the dead lock together; one
	// write releases all. The lock module (src/lock.ts) touches the lock first, through node:fs/promises.
	await writeFile(
		barrier,
		`import fs from "node:fs"; import { syncBuiltinESMExports } from "node:module";
let waited = false;
const pause = (path) => {
	if (!waited && String(path).startsWith(${JSON.stringify(registry)})) {
		waited = true;
		fs.writeFileSync(${JSON.stringify(ready)} + "/" + process.pid, "");
		const fd = fs.openSync(${JSON.stringify(gate)}, "r");
		fs.readSync(fd, Buffer.alloc(1));
		fs.closeSync(fd);
	}
};
for (const [module, names] of [[fs, ["existsSync", "mkdirSync"]], [fs.promises, ["open", "mkdir", "readFile", "stat", "link"]]]) {
	for (const name of names) {
		const original = module[name];
		module[name] = (path, ...rest) => {
			pause(path);
			return original(path, ...rest);
		};
	}
}
syncBuiltinESMExports();
`,
	);
	const hold = openSync(gate, "r+");
	const env = { NODE_OPTIONS: `${p.env.NODE_OPTIONS} --import=${barrier}` };
	const children = [
		...projects.map((project) => start(p, ["workspace", "init"], { cwd: project, env })),
		...Array.from({ length: 8 }, () => start(p, ["seat", "sweep"], { env })),
	];
	// A child that fails before its first registry touch never reaches the barrier; count it so the wait still ends.
	await until(
		ready,
		() => readdirSync(ready).length + children.filter(({ child }) => child.exitCode !== null).length >= children.length,
		t.signal,
	);
	writeSync(hold, "x".repeat(children.length));
	const results = await Promise.all(children.map((child) => child.done));
	closeSync(hold);
	const broken = results.filter((result) => result.status !== 0 || /ENOTEMPTY/.test(result.stdout + result.stderr));
	assert.deepEqual(broken, []);
	assert.deepEqual(new Set(readFileSync(registry, "utf8").trim().split("\n")), new Set([p.root, ...projects]));
});
