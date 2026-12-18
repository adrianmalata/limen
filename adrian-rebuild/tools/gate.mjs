/* PL: Bramka testów przebudowy (D-001, od D-015 w Node zamiast w powłoce): uruchamia `npm run check` w środowisku
   z gate-env.mjs (prywatny TMPDIR, shim gita tylko przy git < 2.36), żeby laptop dał ten sam wynik co seat. Od D-105
   spisuje też ignorowane pliki checkoutu poza `node_modules/` i bez plików wymiany edytora przed biegiem i po nim,
   a każdy nowy kończy bramkę porażką z jego nazwą. Kończy się kodem `npm run check`, gdy ten nie jest 0, a inaczej 1
   przy nowym pliku. Od D-130 z `--out <plik>` zapisuje całe wyjście `npm run check` (stdout i stderr w kolejności),
   własne linie i kod wyjścia atomowo do pliku, żeby test, który padł, dało się nazwać. Od D-213 po `npm run check`
   uruchamia też `node --test` na `adrian-rebuild/tools/test-*.mjs` (z limitem czasu testu), bo narzędzia importują
   moduły produktu; plik `--out` ma wtedy wyjście obu biegów, kod wyjścia to kod pierwszej porażki, a brak plików testów
   jest porażką. Oba biegi startują bez `NODE_TEST_CONTEXT`, bo `node --test`, który go dziedziczy, pomija swoje pliki
   i kończy się kodem 0. Niczego nie instaluje.
   Stan: przyjęta jako bramka przebudowy; test w tools/test-gate.mjs. */
// Usage: node adrian-rebuild/tools/gate.mjs [--out <file>]   (from anywhere inside the repository)
import { spawnSync } from "node:child_process";
import { readdirSync, realpathSync, rmSync, writeSync } from "node:fs";
import { join, resolve } from "node:path";
import { takeOut, writeAtomicWith } from "./atomic-write.mjs";
import { gateEnv, repoRoot, TOOLS_LINE } from "./gate-env.mjs";

// D-105 (1): a test that writes into the checkout hides in its ignored files (R-102's `.limen/refusals/`), which
// neither `git status` nor the review guard shows. `node_modules/` holds the gate's own helper, and an open editor's
// swap file must not fail the gate, as it must not fail `check.mjs` (D-032).
const IGNORED = [
	"ls-files",
	"-z",
	"--others",
	"--ignored",
	"--exclude-standard",
	"--",
	":(exclude,glob)**/node_modules/**",
	":(exclude,glob)**/.*.swp",
];

/** The ignored files of the checkout at `repo` that the gate watches; a failed listing is an error, never empty. */
function ignoredFiles(repo) {
	// The listing holds the rebuild's vendored engine sources and grows with them, so spawnSync's default 1 MiB buffer
	// would one day fail the gate with ENOBUFS while no new file exists.
	const result = spawnSync("git", ["-C", repo, ...IGNORED], { encoding: "utf8", maxBuffer: 1 << 30 });
	if (result.error !== undefined || result.status !== 0) {
		throw new Error(`gate: git ls-files failed: ${result.error?.message ?? result.stderr.trim()}`);
	}
	return new Set(result.stdout.split("\0").filter((path) => path !== ""));
}

// D-213: the rebuild's tools import product modules, so a change that breaks one fails the gate of the ticket that made
// it; R-152 removed an export `seat-check.mjs` imported, and only a run of the tools' tests shows that.
const TOOLS = join("adrian-rebuild", "tools");
const TOOL_TEST = /^test-.*\.mjs$/;

/** The test files of the rebuild's tools in the repository at `repo`, sorted; a missing folder throws. */
function toolTests(repo) {
	return readdirSync(join(repo, TOOLS))
		.filter((name) => TOOL_TEST.test(name))
		.sort()
		.map((name) => join(TOOLS, name));
}

/** The code of a finished run named `name`: its own, or 1 when a signal or an error ended it, which `say` states. */
function codeOf(name, result, say) {
	if (result.status === null) {
		say(`gate: ${name} ended by ${result.signal ?? result.error?.message}`);
		return 1;
	}
	return result.status;
}

/**
 * The gate's runs, `npm run check` and then the tools' tests whatever the check's code (D-213), each with `stdio`, and
 * the code of the first that failed, or 0. `say` gets each of the gate's own lines. A tools folder that is missing or
 * holds no test is a failure, never a pass.
 */
function runAll(repo, stdio, say) {
	const env = gateEnv(repo);
	// A `node --test` that inherits a test runner's context skips its files and passes, so a gate started from inside a
	// test run would pass with no test run; the gate's runs start as runs of their own.
	delete env.NODE_TEST_CONTEXT;
	const codes = [codeOf("npm run check", spawnSync("npm", ["run", "check"], { cwd: repo, env, stdio }), say)];
	say(TOOLS_LINE);
	let tests = [];
	try {
		tests = toolTests(repo);
	} catch (error) {
		say(`gate: cannot list ${TOOLS}: ${error.message}`);
	}
	if (tests.length === 0) {
		say(`gate: no test-*.mjs in ${TOOLS}, so the tools' tests cannot pass (D-213)`);
		codes.push(1);
	} else {
		// The product check's test timeout (package.json), so a hanging test fails by name. A handle it leaves open still
		// holds its file's process, and so the gate (R-158, fact 3), which is why tests end their own handles, as `until()`
		// of test/test-project.ts does with its test's signal. No `--test-force-exit` (A-098, D-216): its exit drops
		// reports still queued on a file's stdout, so a run passes with tests unreported (R-158 → Cause).
		const run = spawnSync(process.execPath, ["--test", "--test-timeout=180000", ...tests], { cwd: repo, env, stdio });
		codes.push(codeOf(`node --test ${TOOLS}/test-*.mjs`, run, say));
	}
	return codes.find((code) => code !== 0) ?? 0;
}

/**
 * The gate's exit code after its runs ended with `code`: that code when it is not 0, else 1 when the runs left a new
 * ignored file or the listing after them failed; `say` gets each of the gate's own lines, and `own` is a file of the
 * gate itself, never counted.
 */
function verdict(repo, before, code, say, own) {
	let after;
	try {
		after = ignoredFiles(repo);
	} catch (error) {
		// A lost listing is no pass; said as a line, so the `--out` file keeps the runs' output with it (D-130).
		say(error.message);
		return code !== 0 ? code : 1;
	}
	const left = [...after].filter((path) => !before.has(path) && resolve(repo, path) !== own);
	for (const path of left) {
		say(`gate: the run left a new ignored file in the checkout: ${path} (D-105)`);
	}
	return code !== 0 ? code : left.length > 0 ? 1 : 0;
}

const { file, rest } = takeOut(process.argv.slice(2));
if (rest.length > 0) {
	// A mistyped option would run the whole check and keep nothing (D-130).
	console.error(`gate: unknown arguments: ${rest.join(" ")}; usage: node adrian-rebuild/tools/gate.mjs [--out <file>]`);
	process.exit(2);
}
if (file !== undefined) {
	// A run that ends before its rename must not leave an earlier run's file to be read as its own (D-130).
	rmSync(resolve(file), { force: true });
}
const repo = repoRoot();
const before = ignoredFiles(repo);
if (file === undefined) {
	const say = (line) => console.error(line);
	process.exitCode = verdict(repo, before, runAll(repo, "inherit", say), say);
} else {
	// D-130: a failed test becomes a finding only by its name (D-029), and a session's tool output can be cut, so the
	// whole run goes to the file. The runs write into the temporary file themselves, so stdout and stderr keep their
	// order.
	const code = writeAtomicWith(resolve(file), (fd, temp) => {
		const say = (line) => {
			console.error(line);
			writeSync(fd, `${line}\n`);
		};
		const exit = verdict(repo, before, runAll(repo, ["inherit", fd, fd], say), say, realpathSync(temp));
		writeSync(fd, `gate: exit ${exit}\n`);
		return exit;
	});
	console.error(`gate: exit ${code}; the whole output is in ${file}`);
	process.exitCode = code;
}
