/* PL: Narzędzie sesji głównej z etapu 5 (D-015): sprawdza, że nowe i zmienione testy ticketu padają przed zmianą,
   z kodem 0, gdy padają (oczekiwane), a kodem 1, gdy przechodzą na HEAD albo gdy nie ma żadnego testu. Rozpakowuje
   `git archive HEAD` do prywatnego TMPDIR bramki (jako repo z jednym commitem; od 23.11 nie do /tmp, punkt otwarty 3
   R-018), kopiuje tam nowe i zmienione pliki spod test/ z drzewa roboczego i uruchamia nowe i zmienione pliki testów
   w środowisku bramki, od D-216 (3) bez `--test-force-exit`, bo wymuszone wyjście gubi raporty z kolejki stdout pliku
   (A-098, R-158); od 7.12 polecenia gita w kopii idą z `maintenance.auto=false` i `gc.auto=0`, bo odłączona
   konserwacja gita pisałaby w kopii podczas jej usuwania, a usuwanie kopii ponawia się przy błędach przejściowych pod
   obciążeniem bramki (evidence/fails-before-leftover). Od D-146 (7) z `--out <plik>` zapisuje cały przebieg (stdout
   i stderr w kolejności), werdykt i kod wyjścia atomowo do pliku, bo konsola dostaje tylko 40 ostatnich linii;
   nieznana opcja, `--out` bez pliku i plik `--out` w checkoucie poza `node_modules/` (np. pomyłkowo podana ścieżka
   testu) dają kod 2. Stan: działa; test w tools/test-fails-before.mjs. */
// Usage: node adrian-rebuild/tools/fails-before.mjs [--out <file>] [<test path>…]
//   Without paths it takes every new or changed file under test/ from `git status`.
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { takeOut, writeAtomicWith } from "./atomic-write.mjs";
import { gateEnv, repoRoot } from "./gate-env.mjs";

const TEST_FILE = /\.test\.(ts|mts|mjs|js)$/;
const IDENTITY = ["-c", "user.name=fails-before", "-c", "user.email=fails-before@example.invalid"];
// `git commit` starts a detached `git maintenance run --auto` that outlives the call, so it could write in the copy's
// .git while the tool removes the copy and leave a folder behind (`evidence/fails-before-leftover/ticket.md` →
// Problem); no git call in the copy starts one.
const NO_MAINTENANCE = ["-c", "maintenance.auto=false", "-c", "gc.auto=0"];

function run(command, args, options) {
	const result = spawnSync(command, args, { maxBuffer: 1 << 30, ...options });
	if (result.status !== 0) {
		throw new Error(`${command} ${args.join(" ")} exited with ${result.status}: ${String(result.stderr).trim()}`);
	}
	return result.stdout;
}

/** New and changed paths under test/ (renames by their new path; deletions skipped). */
function changedTests(repo) {
	const fields = run("git", ["-C", repo, "status", "--porcelain=v1", "-z", "--untracked-files=all"])
		.toString("utf8")
		.split("\0")
		.filter(Boolean);
	const paths = [];
	for (let index = 0; index < fields.length; index += 1) {
		const entry = fields[index];
		if (entry[0] === "R" || entry[0] === "C") {
			index += 1;
		}
		if (!entry.slice(0, 2).includes("D") && entry.slice(3).startsWith("test/")) {
			paths.push(entry.slice(3));
		}
	}
	return paths;
}

/** Makes the empty folder `work` a throwaway repository holding HEAD, with the given working-tree files over it. */
function fillWithHead(work, repo, paths) {
	const archive = run("git", ["-C", repo, "archive", "--format=tar", "HEAD"]);
	run("tar", ["-x", "-C", work], { input: archive });
	const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
	run("git", ["-C", work, ...NO_MAINTENANCE, "init", "-q"], { env });
	run("git", ["-C", work, ...NO_MAINTENANCE, "add", "-A"], { env });
	run("git", ["-C", work, ...NO_MAINTENANCE, ...IDENTITY, "commit", "-q", "--allow-empty", "-m", "HEAD"], { env });
	for (const path of paths) {
		mkdirSync(dirname(join(work, path)), { recursive: true });
		copyFileSync(join(repo, path), join(work, path));
	}
	if (existsSync(join(repo, "node_modules"))) {
		symlinkSync(join(repo, "node_modules"), join(work, "node_modules"));
	}
}

const USAGE = "usage: node adrian-rebuild/tools/fails-before.mjs [--out <file>] [<test path>…]";
/** Refuses the arguments before anything runs, with exit 2 and the usage, as `gate.mjs` refuses another argument. */
function refuse(reason) {
	console.error(`fails-before: ${reason}; ${USAGE}`);
	process.exit(2);
}

/**
 * Whether the `--out` file may be removed and replaced: it lies outside the checkout at `repo` or below its
 * `node_modules/`, where the protocol puts it. A test path written after `--out` by mistake (`--out test/x.test.ts`)
 * would otherwise be deleted and then overwritten by the run of the changed tests, so an untracked test would be lost
 * (review round 1, F1), and an ignored file may be one only this laptop holds, such as the rebuild's inputs (round 2).
 */
function replaceable(repo, file) {
	const path = relative(repo, resolve(file));
	const outside = path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);
	return outside || path.startsWith(`node_modules${sep}`);
}

let parsed;
try {
	parsed = takeOut(process.argv.slice(2));
} catch (error) {
	refuse(error.message);
}
const { file, rest: listed } = parsed;
const options = listed.filter((word) => word.startsWith("-"));
if (options.length > 0) {
	// A mistyped option would be copied as a path and end the run with a stack trace, keeping nothing (D-146 (7)).
	refuse(`unknown options: ${options.join(" ")}`);
}
const repo = repoRoot();
if (file !== undefined) {
	if (!replaceable(repo, file)) {
		refuse(`--out ${file} lies in the checkout outside node_modules/, so the run would replace a file of it`);
	}
	// A run that ends before its rename must not leave an earlier run's file to be read as its own (D-130, D-146 (7)).
	rmSync(resolve(file), { force: true });
}
const paths = listed.length > 0 ? listed : changedTests(repo);
const tests = paths.filter((path) => TEST_FILE.test(path));
if (tests.length === 0) {
	console.error("fails-before: no new or changed test file under test/");
	process.exit(1);
}
// A parent `node --test` passes NODE_TEST_CONTEXT down, which turns the inner run into its subtest and hides its exit.
const { NODE_TEST_CONTEXT, ...base } = process.env;
const env = gateEnv(repo, base);
// The copy lies in the gate's private TMPDIR, where the tests run: the code under test refuses a path below a folder
// other users can write, as the GitHub poller's `privatePath` does with its own module path (R-018, open point 3).
const work = mkdtempSync(join(env.TMPDIR, "fails-before-"));
// No `--test-force-exit` (A-098, D-216 (3)): its exit drops the reports still queued on a file's stdout, so a run could
// count fewer tests than it ran (R-158 → Cause); a file's process ends by itself once its event loop is empty.
const testRun = (stdio) =>
	spawnSync("node", ["--test", "--test-timeout=180000", ...tests], {
		cwd: work,
		env,
		stdio,
		encoding: "utf8",
		maxBuffer: 1 << 30,
	});

/** The tool's exit code and verdict line for a finished run at HEAD: the tests must fail there to show the change. */
function verdict(result) {
	if (result.status === 0) {
		return { code: 1, line: `fails-before: ${tests.join(", ")} pass at HEAD, so they do not show the change` };
	}
	return { code: 0, line: `fails-before: ${tests.join(", ")} fail at HEAD (exit ${result.status ?? result.signal})` };
}

/** Prints the verdict with the run's last 40 lines, on stdout when the tests fail at HEAD as they must. */
function report({ code, line }, output) {
	const tail = output.trim().split("\n").slice(-40).join("\n");
	(code === 0 ? console.log : console.error)(`${line}\n${tail}`);
}

try {
	fillWithHead(work, repo, paths);
	if (file === undefined) {
		const result = testRun("pipe");
		const outcome = verdict(result);
		report(outcome, `${result.stdout}${result.stderr}`);
		process.exitCode = outcome.code;
	} else {
		// D-146 (7): the console keeps only the tail, so with several failing tests it names the last; the whole run goes
		// to the file, written by the run into the temporary file itself, so stdout and stderr keep their order (D-130).
		const code = writeAtomicWith(resolve(file), (fd, temp) => {
			const outcome = verdict(testRun(["pipe", fd, fd]));
			report(outcome, readFileSync(temp, "utf8"));
			writeSync(fd, `${outcome.line}\nfails-before: exit ${outcome.code}\n`);
			return outcome.code;
		});
		console.error(`fails-before: exit ${code}; the whole run is in ${file}`);
		process.exitCode = code;
	}
} finally {
	// Under the gate's load a removal can meet a transient EBUSY, EMFILE, ENFILE, ENOTEMPTY or EPERM, on which `rmSync`
	// without retries throws at once, leaves the copy and replaces the tool's own outcome
	// (`evidence/fails-before-leftover/ticket.md` → Problem, fact 3).
	rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
