/* PL: Test narzędzia fails-before.mjs na fiksturze (D-015): w tymczasowym repo test, który sprawdza zmienione
   zachowanie, pada na HEAD (narzędzie kończy się kodem 0), test, który przechodzi już na HEAD, daje błąd (kod 1),
   a brak nowego testu też daje kod 1; od 23.11 także, że kopia HEAD leży w prywatnym TMPDIR bramki i że kopia, której
   nie dało się zrobić, nie zostaje w nim (punkt otwarty 3 R-018). Od D-146 (7) także `--out`: plik ma cały przebieg
   dłuższy niż 40 linii ogona konsoli, werdykt i kod wyjścia, który się nie zmienia; `--out` bez pliku, nieznana opcja
   i plik `--out` w checkoucie poza `node_modules/` (śledzony, nowy test albo ignorowany plik lokalny) niczego nie
   uruchamiają i niczego nie zmieniają, plik poza
   checkoutem jest zapisywany, a stary plik nie przetrwa biegu, który skończył się przed zapisem. Od D-216 (3) także,
   że proces pliku testów kończy się sam, a nie wymuszonym wyjściem (jego timer po teście zdąży zapisać sondę). Od 7.12
   także, że każde wywołanie gita w kopii (`init`, `add`, `commit`) ma `-c maintenance.auto=false -c gc.auto=0`, co
   pokazuje shim gita na PATH zapisujący argumenty, bo odłączona konserwacja gita pisałaby w kopii podczas jej usuwania.
   Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-fails-before.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

const tool = join(import.meta.dirname, "fails-before.mjs");
const work = mkdtempSync(join(tmpdir(), "fails-before-fixture-"));
after(() => rmSync(work, { recursive: true, force: true }));
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

function git(...args) {
	const result = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", ...args], {
		cwd: work,
		env,
	});
	assert.equal(result.status, 0, result.stderr.toString("utf8"));
}
function write(path, text) {
	mkdirSync(dirname(join(work, path)), { recursive: true });
	writeFileSync(join(work, path), text);
}
const run = (...paths) => spawnSync("node", [tool, ...paths], { cwd: work, env, encoding: "utf8" });
const testOf = (body) => `import assert from "node:assert/strict";\nimport { test } from "node:test";\n${body}\n`;

git("init", "-q");
// `local/` stands for an ignored folder only this laptop holds, such as the rebuild's inputs: no `--out` target.
write(".gitignore", "node_modules/\nlocal/\n");
write("lib.mjs", "export const value = 1;\n");
git("add", "-A");
git("commit", "-q", "-m", "base");

test("D-015: no new or changed test file is an error", () => {
	assert.equal(run().status, 1);
});

test("D-015: a test of the changed behaviour fails at HEAD, so the tool exits 0", () => {
	write("lib.mjs", "export const value = 2;\n");
	write(
		"test/value.test.mjs",
		testOf('import { value } from "../lib.mjs";\ntest("value is 2", () => assert.equal(value, 2));'),
	);
	const result = run();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /fail at HEAD/);
});

test("R-018 open point 3: the copy of HEAD lies in the gate's private TMPDIR, where the tests run", () => {
	const probe = join(work, ".where-probe");
	write(
		"test/where.test.mjs",
		testOf(
			'import { writeFileSync } from "node:fs";\n' +
				'test("records its folder", () => {\n' +
				"\tconst where = { cwd: process.cwd(), tmpdir: process.env.TMPDIR };\n" +
				"\twriteFileSync(process.env.FAILS_BEFORE_PROBE, JSON.stringify(where));\n" +
				'\tassert.fail("on purpose, so that the tool exits 0");\n' +
				"});",
		),
	);
	const result = spawnSync("node", [tool, "test/where.test.mjs"], {
		cwd: work,
		env: { ...env, XDG_CACHE_HOME: join(work, ".cache-home"), FAILS_BEFORE_PROBE: probe },
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	const where = JSON.parse(readFileSync(probe, "utf8"));
	// The tool removes the copy before it exits, so the folder that held it is what is left to resolve.
	assert.equal(realpathSync(dirname(where.cwd)), realpathSync(where.tmpdir), `the copy ran in ${where.cwd}`);
});

test("R-018 open point 3: a copy that cannot be made is removed, so the private folder keeps no leftover", () => {
	const cache = join(work, ".cache-failed");
	const gate = join(cache, "limen-rebuild-gate");
	// The OS temporary folder is the gate's here too, so a copy made outside the cleanup would be left in sight.
	mkdirSync(gate, { recursive: true });
	const result = spawnSync("node", [tool, "test/missing.test.mjs"], {
		cwd: work,
		env: { ...env, XDG_CACHE_HOME: cache, TMPDIR: gate },
		encoding: "utf8",
	});
	assert.notEqual(result.status, 0, result.stdout);
	assert.match(result.stderr, /ENOENT/);
	assert.deepEqual(
		readdirSync(gate).filter((name) => name.startsWith("fails-before-")),
		[],
	);
});

/** A `git` first on PATH that records its arguments and then runs the real git in its place; returns PATH and its log. */
function recordingGit() {
	const bin = mkdtempSync(join(tmpdir(), "fails-before-git-"));
	after(() => rmSync(bin, { recursive: true, force: true }));
	const log = join(bin, "calls");
	const real = spawnSync("sh", ["-c", "command -v git"], { env, encoding: "utf8" }).stdout.trim();
	// Each call is its argument count and its arguments, each ended by NUL, which no argument can hold.
	writeFileSync(
		join(bin, "git"),
		`#!/bin/sh\nprintf '%s\\0' "$#" "$@" >> ${JSON.stringify(log)}\nexec ${JSON.stringify(real)} "$@"\n`,
		{ mode: 0o755 },
	);
	return { path: `${bin}:${env.PATH}`, log };
}

/** A git call's `-C` folder, the `-c` settings before its subcommand, and the subcommand. */
function gitCall(args) {
	const call = { args, settings: [] };
	let at = 0;
	while (args[at] === "-C" || args[at] === "-c") {
		if (args[at] === "-C") {
			call.folder = args[at + 1];
		} else {
			call.settings.push(args[at + 1]);
		}
		at += 2;
	}
	return { ...call, command: args[at] };
}

/** The calls recorded by `recordingGit`, in their order. */
function gitCalls(log) {
	const fields = readFileSync(log, "utf8").split("\0");
	const calls = [];
	let index = 0;
	while (index < fields.length - 1) {
		const args = fields.slice(index + 1, index + 1 + Number(fields[index]));
		calls.push(gitCall(args));
		index += 1 + args.length;
	}
	return calls;
}

test("the git calls in the copy turn automatic maintenance off, so no Git process writes there while it is removed", () => {
	// `git commit` starts a detached `git maintenance run --auto`, which can write in the copy's .git after the call
	// returns, while the tool's removal walks it (`evidence/fails-before-leftover/ticket.md` → Problem).
	const cache = join(work, ".cache-maintenance");
	const copies = join(cache, "limen-rebuild-gate", "fails-before-");
	const { path, log } = recordingGit();
	write("test/maintenance.test.mjs", testOf('test("fails at HEAD", () => assert.fail("on purpose"));'));
	const result = spawnSync("node", [tool, "test/maintenance.test.mjs"], {
		cwd: work,
		env: { ...env, XDG_CACHE_HOME: cache, PATH: path },
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	const inCopy = gitCalls(log).filter((call) => call.folder?.startsWith(copies));
	assert.deepEqual(
		inCopy.map((call) => call.command),
		["init", "add", "commit"],
	);
	for (const call of inCopy) {
		for (const setting of ["maintenance.auto=false", "gc.auto=0"]) {
			assert.ok(call.settings.includes(setting), `git ${call.args.join(" ")} runs without -c ${setting}`);
		}
	}
});

test("D-015: a test that passes at HEAD is an error", () => {
	write("test/trivial.test.mjs", testOf('test("always true", () => assert.ok(true));'));
	const result = run("test/trivial.test.mjs");
	assert.equal(result.status, 1);
	assert.match(result.stderr, /pass at HEAD/);
});

test("D-216 (3): a changed test file's process ends by itself, not by a forced exit, so its reports all reach the run", () => {
	// A forced exit ends the file's process once its last test has reported, with reports still queued on its stdout
	// lost (A-098, R-158 → Cause); the timer below runs only in a process that ends when its event loop is empty.
	const probe = join(work, ".probe-ends-by-itself");
	write(
		"test/ends.test.mjs",
		testOf(
			'import { writeFileSync } from "node:fs";\n' +
				'test("fails at HEAD and leaves a timer", () => {\n' +
				`\tsetTimeout(() => writeFileSync(${JSON.stringify(probe)}, "ended by itself"), 1000);\n` +
				'\tassert.fail("on purpose");\n});',
		),
	);
	const result = run("test/ends.test.mjs");
	assert.equal(result.status, 0, result.stderr);
	assert.equal(existsSync(probe), true, "the file's process was ended before its timer ran");
});

const outOf = (path) => readFileSync(join(work, path), "utf8");
const MANY = Array.from({ length: 6 }, (_, index) => `failing-${index + 1} on purpose`);

test("D-146 (7): --out writes the whole run, the verdict and the exit line, past the console's 40-line tail", () => {
	write(
		"test/many.test.mjs",
		testOf(`for (const message of ${JSON.stringify(MANY)}) {\n\ttest(message, () => assert.fail(message));\n}`),
	);
	const result = run("--out", "node_modules/out/many.txt", "test/many.test.mjs");
	assert.equal(result.status, 0, result.stderr);
	const text = outOf("node_modules/out/many.txt");
	for (const message of MANY) {
		assert.ok(text.includes(message), `${message} is missing from the file:\n${text}`);
	}
	// The console keeps its tail, which the run outgrows: the first failure is only in the file (R-111 open point 8).
	assert.equal(result.stdout.includes(MANY[0]), false, result.stdout);
	assert.match(text, /fails-before: test\/many\.test\.mjs fail at HEAD \(exit 1\)\nfails-before: exit 0\n$/);
	assert.ok(
		result.stderr.includes("fails-before: exit 0; the whole run is in node_modules/out/many.txt"),
		result.stderr,
	);
	assert.deepEqual(readdirSync(join(work, "node_modules/out")), ["many.txt"]);
});

test("D-146 (7): with --out, a test that passes at HEAD gives its verdict and exit 1 in the file", () => {
	write("test/passing.test.mjs", testOf('test("passes at HEAD", () => assert.ok(true));'));
	const result = run("--out", "node_modules/out/passing.txt", "test/passing.test.mjs");
	assert.equal(result.status, 1, result.stdout);
	assert.match(
		outOf("node_modules/out/passing.txt"),
		/fails-before: test\/passing\.test\.mjs pass at HEAD, so they do not show the change\nfails-before: exit 1\n$/,
	);
});

/** A test file that leaves a probe file when it runs, so a refusal can show that nothing ran. */
function probed(path) {
	const probe = join(work, `.probe-${path.replaceAll("/", "-")}`);
	write(
		path,
		testOf(
			'import { writeFileSync } from "node:fs";\n' +
				`test("leaves a probe", () => {\n\twriteFileSync(${JSON.stringify(probe)}, "ran");\n\tassert.fail("on purpose");\n});`,
		),
	);
	return probe;
}

test("D-146 (7): --out without a file refuses with exit 2 and the usage before anything runs", () => {
	const probe = probed("test/no-file.test.mjs");
	const result = run("test/no-file.test.mjs", "--out");
	assert.equal(result.status, 2, result.stderr);
	assert.match(result.stderr, /^fails-before: --out needs a file; usage: /);
	assert.equal(existsSync(probe), false, "the test ran");
});

test("D-146 (7): an unknown option refuses with exit 2 and the usage before anything runs", () => {
	const probe = probed("test/option.test.mjs");
	const result = run("--output", "node_modules/out/option.txt", "test/option.test.mjs");
	assert.equal(result.status, 2, result.stderr);
	assert.match(result.stderr, /fails-before: unknown options: --output; usage: /);
	assert.equal(existsSync(probe), false, "the test ran");
});

test("D-146 (7): an earlier run's --out file is gone when this run ends before its own file is written", () => {
	write("node_modules/out/earlier.txt", "an earlier run\n");
	const result = run("--out", "node_modules/out/earlier.txt", "test/missing.test.mjs");
	assert.notEqual(result.status, 0, result.stdout);
	assert.equal(existsSync(join(work, "node_modules/out/earlier.txt")), false);
});

test("D-146 (7): an --out file in the checkout outside node_modules/ refuses with exit 2 and stays intact", () => {
	// A test path written after `--out` by mistake is untracked, and an ignored file may exist only on this laptop, so a
	// run that replaced either would lose it for good; a tracked file would lose its changes.
	const probe = probed("test/target.test.mjs");
	write("local/keep.txt", "only here\n");
	for (const path of ["test/target.test.mjs", "lib.mjs", "local/keep.txt"]) {
		const before = readFileSync(join(work, path), "utf8");
		const result = run("--out", path);
		assert.equal(result.status, 2, result.stderr);
		assert.ok(result.stderr.includes(`--out ${path} lies in the checkout outside node_modules/`), result.stderr);
		assert.equal(readFileSync(join(work, path), "utf8"), before, `${path} changed`);
	}
	assert.equal(existsSync(probe), false, "the test ran");
});

test("D-146 (7): an --out file outside the checkout is written", () => {
	const outside = mkdtempSync(join(tmpdir(), "fails-before-outside-"));
	after(() => rmSync(outside, { recursive: true, force: true }));
	write("test/outside.test.mjs", testOf('test("fails at HEAD", () => assert.fail("on purpose"));'));
	const result = run("--out", join(outside, "run.txt"), "test/outside.test.mjs");
	assert.equal(result.status, 0, result.stderr);
	assert.match(readFileSync(join(outside, "run.txt"), "utf8"), /fails-before: exit 0\n$/);
});
