/* PL: Test narzędzia context-size.mjs (M-01, R-039, R-042) w obu formach. Forma nowa: kod drzewa roboczego
   zatwierdzony w repozytorium tymczasowym, gdzie raport daje wiersz dla każdej roli z szablonów (od R-165 bez
   keepera), wiadomość kontekstową o rozmiarze jej pliku wzorcowego z test/runtime/context-message/ dla ról, które mają
   taki plik (od R-078 bez sędziego i badacza, bo przebieg badań nie dostaje wiadomości kontekstowej), oraz niepuste
   cue (także cue budzenia koordynatora) z pierwszego handlera hooka (od R-110 są trzy), a bez `src/job/task-note.ts`
   (od R-042) żadnej linii o notatce zadania; rola zespołu grupy to od R-208 `team`. Forma stara: ref a0.3.0, gdzie
   zostają kolumny promptu systemowego, rozmiary notatki i zespół grupy jako `coordinator.md`; od R-259 także ref
   a0.8.0, którego projekt testowy to jeszcze `test/plant.ts`, z wierszem dla każdej roli jego własnych szablonów
   (lista z gita, nie z drzewa roboczego), bo narzędzie wraca tam do starej nazwy modułu. Przebiegi idą bez `pi`
   na PATH, bo fikstura daje atrapę (od R-127 fiksturę robi projekt testowy refu z instalacją silnika i kopią
   opublikowaną, więc repozytorium tymczasowe ma też `test/`), a raport trafia do katalogu tymczasowego systemu.
   Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-context-size.mjs   (from the repo root)
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { rolesOf } from "./role-context.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const REPO = join(TOOLS, "..", "..");
const SIZE = join(TOOLS, "context-size.mjs");
/** The paths of the code that context-size.mjs extracts at a ref (role-context.mjs), the test project's among them. */
const CODE = ["bin", "src", "hook", "templates", "test", "package.json"];
/** The older ref: the tag of stage 3, whose hooks appended Limen's text to Pi's system prompt. */
const OLDER = "a0.3.0";
/**
 * The tag of stage 8, the "before" of stage 9's close, whose test project is still the module `test/plant.ts` with its
 * `plant()`, the name before R-259 (R-259 Decision 2).
 */
const OLD_MODULE_REF = "a0.8.0";
const IDENTITY = ["-c", "user.name=context-size", "-c", "user.email=context-size@example.invalid"];
/**
 * Each row's name with the reference file of its context message (test/runtime/context-message/), or null for the
 * judge and the researcher: a research run gets no context message, so no reference holds theirs, though the report
 * still measures the message the code builds for their templates (R-078, D-262 (4)).
 */
const ROWS = [
	["coordinator (owner-facing)", "owner-facing-coordinator.md"],
	["judge", null],
	["quality", "quality.md"],
	["researcher", null],
	["reviewer", "reviewer.md"],
	["team", "group-team.md"],
	["worker", "worker.md"],
];
/** The rows whose context message has a reference file. */
const REFERENCED = ROWS.filter(([, reference]) => reference !== null);
/** The rows of the older ref, whose group team had the preamble `coordinator.md` and a role of that name (R-208). */
const OLDER_ROWS = [...ROWS.filter(([name]) => name !== "team").map(([name]) => name), "group team (`coordinator.md`)"];

function run(command, args, options = {}) {
	const result = spawnSync(command, args, { encoding: "utf8", maxBuffer: 1 << 30, ...options });
	assert.equal(result.status, 0, `${command} ${args.join(" ")}: ${result.stderr}`);
	return result.stdout;
}

/** A folder in the OS temporary folder, removed after the test `t`. */
function temporary(t, prefix) {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	return dir;
}

/** A scratch repository whose one commit holds the working tree's code, so its HEAD is the code under test. */
function scratch(t) {
	const dir = temporary(t, "limen-size-scratch-");
	for (const path of CODE) {
		cpSync(join(REPO, path), join(dir, path), { recursive: true });
	}
	const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
	run("git", ["init", "-q"], { cwd: dir, env });
	run("git", ["add", "-A"], { cwd: dir, env });
	run("git", [...IDENTITY, "commit", "-q", "-m", "code"], { cwd: dir, env });
	return dir;
}

/** PATH without a folder that holds a `pi`, so the measurement runs as on a host with no Pi. */
function pathWithoutPi() {
	return (process.env.PATH ?? "")
		.split(":")
		.filter((dir) => dir && !existsSync(join(dir, "pi")))
		.join(":");
}

/**
 * The report of context-size.mjs at `ref`, run in the repository `cwd`, written to a temporary file; `args` adds
 * options such as `--project`.
 */
function measure(t, cwd, ref, args = []) {
	const out = join(temporary(t, "limen-size-report-"), "sizes.md");
	const command = [SIZE, ref, ...args, "--out", out];
	run(process.execPath, command, { cwd, env: { ...process.env, PATH: pathWithoutPi() } });
	return readFileSync(out, "utf8");
}

/** The row of the table of `report` whose first cell is `name`. */
function row(report, name) {
	return report.split("\n").find((line) => line.startsWith(`| ${name} |`));
}

/** The first cell of each row of the context message table of `report`, in its order. */
function messageRows(report) {
	const lines = report.slice(report.indexOf("| Role | Context message | Cue |")).split("\n").slice(2);
	const table = lines.slice(
		0,
		lines.findIndex((line) => !line.startsWith("| ")),
	);
	return table.map((line) => line.split(" | ")[0]?.slice(2));
}

/**
 * The rows of the context message table of a report at the tag `ref`: the owner-facing coordinator's, then one for each
 * role of the tag's own templates, which git lists (`rolesOf`), so no change of the working tree's roles moves them.
 * Each is the role's name, as from R-208 on, where a group team is the role `team`.
 */
function rowsAt(ref) {
	const files = run("git", ["ls-tree", "--name-only", `${ref}:templates`], { cwd: REPO }).split("\n");
	return ["coordinator (owner-facing)", ...rolesOf(files)];
}

/** A test's skip at the local tag `ref`: none where this repository holds it, else why a fresh clone skips it. */
function withoutTag(ref) {
	return spawnSync("git", ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], { cwd: REPO }).status === 0
		? false
		: `no ${ref} in this repository; a fresh clone has no local tags`;
}

test("for a ref with the context message module, the report gives each role's context message, the size of its reference, and the cue", (t) => {
	const report = measure(t, scratch(t), "HEAD");
	const sized = REFERENCED.map(([name, reference]) => {
		const bytes = readFileSync(join(REPO, "test/runtime/context-message", reference)).length;
		return [name, row(report, name)?.split(" | ")[1]?.startsWith(`${bytes} B ≈`)];
	});
	assert.deepEqual(
		{ header: report.includes("\n| Role | Context message | Cue |\n"), sized },
		{ header: true, sized: REFERENCED.map(([name]) => [name, true]) },
	);
});

// From R-110 on the communication hook has three handlers of before_agent_start: the turn cue's first, then the change
// notice's, which gives a text only on a change, and the board digest's, which gives none in a job, so a job's cue
// taken from either would be empty.
// The coordinator's cell holds its wake cue too ("<size>; wake <size>"), so every size in a cell is checked.
test("for a ref with the context message module, each role's cue is the turn cue, which is never empty", (t) => {
	const report = measure(t, scratch(t), "HEAD");
	const cues = ROWS.map(([name]) => {
		const cell = row(report, name)?.split(" | ")[2] ?? "";
		const sizes = (cell.match(/\d+(?= B ≈)/g) ?? []).map(Number);
		return [name, sizes.length > 0 && sizes.every((size) => size > 0)];
	});
	assert.deepEqual(
		cues,
		ROWS.map(([name]) => [name, true]),
	);
});

test("for a ref with the context message module, the report has a row for each role template of the ref and no other", (t) => {
	const report = measure(t, scratch(t), "HEAD");
	assert.deepEqual(
		messageRows(report),
		ROWS.map(([name]) => name),
	);
});

// R-259 Decision 2: a ref before R-259 holds its test project as `test/plant.ts` with `plant()`, so the measurement
// falls back to that module for it; without the fallback no ref before R-259, a0.8.0 among them, could be measured.
test(`for ${OLD_MODULE_REF}, a ref whose test project is the module of the older name, the report has a row for each role`, {
	skip: withoutTag(OLD_MODULE_REF),
}, (t) => {
	const report = measure(t, REPO, OLD_MODULE_REF);
	assert.deepEqual(messageRows(report), rowsAt(OLD_MODULE_REF));
});

// From R-133 on a job's message reads the published copy, and from R-048 on it holds the project's AGENTS.md, so a
// project's file reaches the measured message only when the fixture publishes the copy again after copying it.
test("with --project, a project's AGENTS.md reaches the worker's context message through the published copy", (t) => {
	const dir = scratch(t);
	const project = temporary(t, "limen-size-project-");
	const rules = "# Project rules\n\nKeep the probe's line in every job's message.\n";
	writeFileSync(join(project, "AGENTS.md"), rules);
	const bytes = (report) => Number(row(report, "worker")?.split(" | ")[1]?.match(/^\d+/)?.[0]);
	const without = bytes(measure(t, dir, "HEAD"));
	const withProject = bytes(measure(t, dir, "HEAD", ["--project", project]));
	assert.ok(
		withProject >= without + rules.length,
		`worker: ${without} B without the project, ${withProject} B with it`,
	);
});

// R-042 cut src/job/task-note.ts, so a ref from it on has no note to measure; an older ref keeps the note's sizes.
test("for a ref without the task note module, the report has the context message table and no line on the note", (t) => {
	const dir = scratch(t);
	const report = measure(t, dir, "HEAD");
	assert.deepEqual(
		{
			module: existsSync(join(dir, "src/job/task-note.ts")),
			header: report.includes("\n| Role | Context message | Cue |\n"),
			note: report.split("\n").filter((line) => /note start|note check|steer suffix/.test(line)),
		},
		{ module: false, header: true, note: [] },
	);
});

test(`for an older ref, ${OLDER}, the report keeps the system prompt's columns and the roles of that ref's templates`, {
	skip: withoutTag(OLDER),
}, (t) => {
	const report = measure(t, REPO, OLDER);
	const header = "| Role | Preamble | Limen block | Limen tools | Fixed per request | Per prompt | Once per session |";
	assert.deepEqual(
		{
			header: report.includes(`\n${header}\n`),
			rows: OLDER_ROWS.map((name) => Boolean(row(report, name))),
			cut: ["scout", "picture"].map((name) => Boolean(row(report, name))),
			note: report.includes("\nPer event (job roles): note check "),
		},
		{ header: true, rows: OLDER_ROWS.map(() => true), cut: [false, false], note: true },
	);
});
