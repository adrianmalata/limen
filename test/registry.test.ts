// The command registry: each entry's fields, the wrapper's hold on its ids, and the coverage T-28 derives from it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { START_ENTRY } from "../seat/coordinator.ts";
import { projectState, readableClaimPath } from "../src/integrations/github-review.ts";
import { tokenOf } from "../src/job/id.ts";
import { main } from "../src/main.ts";
import { OLD_FLAGS } from "../src/old-names.ts";
import { SHARED_CODES } from "../src/operation.ts";
import { LimenError } from "../src/outcome.ts";
import { parse } from "../src/parser.ts";
import { platform } from "../src/platform/platform.ts";
import { MODULES } from "../src/project/modules.ts";
import { type Entry, GROUPS, REGISTRY } from "../src/registry.ts";
import {
	type Case,
	type Code,
	codesWithoutTest,
	codeTestsWithoutSnapshot,
	commandsWithoutSuccessTest,
	type Declaring,
	declarationProblems,
	type Kinded,
	sitesOf,
	type Thrown,
	testCases,
	thrownCodes,
} from "./coverage.ts";
import { withEnvironment } from "./environment.ts";
import { readOutcome } from "./final-line.ts";
import { knownFilesBelow } from "./known-files.ts";
import { jobDir, jobRecord, limen, type Plant, plant, spawnJob, waitJob, writeRecord } from "./plant.ts";
import { snapshot } from "./snapshot.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OBJECTS = [
	"job",
	"owner",
	"project",
	"ticket",
	"spec",
	"handoff",
	"seat",
	"github",
	"group",
	"picture",
	"workspace",
	"research",
];
const TYPES = ["job", "ticket", "text", "path", "branch", "word"];
/** Every field a registry entry may hold, as `Entry` of src/registry.ts declares it. */
const ENTRY_FIELDS: ReadonlySet<string> = new Set<keyof Entry>([
	"name",
	"schema",
	"abbreviated",
	"object",
	"kind",
	"visibility",
	"caller",
	"summary",
	"ids",
	"refuses",
	"example",
	"irreversible",
	"eachProject",
	"handler",
]);
// Change 1: the entries that return identifiers, with their keys; every other entry returns none (D-022).
const IDS = {
	spawn: ["job"],
	continue: ["job"],
	"github review": ["job"],
	"github work": ["job"],
	// R-205: the land job of a group's final result.
	"group land": ["job"],
	// R-068: a question's number, Q-NNN (T-37, D-022).
	ask: ["question"],
	answer: ["question"],
	// R-178: the escalation is a question of its own kind, Q-NNN too.
	escalate: ["question"],
	// R-180: `--answers` names the question the decision closes; R-074: and the ticket that records it in docs/.
	decide: ["question", "ticket"],
};
const TICKET_IDS = {
	"ticket new": ["ticket"],
	"ticket start": ["ticket"],
	"ticket drop": ["ticket"],
	"ticket renumber": ["ticket"],
	"ticket commit": ["ticket"],
};

const byName = (name: string): Entry | undefined => REGISTRY.find((entry) => entry.name === name);

/** The code files git knows below `folders`, each with its path from the repository root and its text. */
async function codeBelow(folders: readonly string[], pattern = /\.ts$/): Promise<Code[]> {
	const paths = (await knownFilesBelow(ROOT, folders)).filter((path) => pattern.test(path));
	return Promise.all(paths.map(async (path) => ({ path: relative(ROOT, path), text: await readFile(path, "utf8") })));
}

test("T-19: every exported command handler under src/commands/ is the handler of a registry entry", async () => {
	// A set of unknown values, so an export's value, of no known type, is looked up with no cast (T-27 (2)).
	const handlers: ReadonlySet<unknown> = new Set(REGISTRY.map((entry) => entry.handler));
	const loose: string[] = [];
	const files = (await knownFilesBelow(ROOT, ["src/commands"])).filter((path) =>
		/^src\/commands\/[^/]+\.ts$/.test(relative(ROOT, path)),
	);
	for (const path of files) {
		const exports: Record<string, unknown> = await import(path);
		for (const [name, value] of Object.entries(exports)) {
			if (name.endsWith("Command") && typeof value === "function" && !handlers.has(value)) {
				loose.push(`${relative(ROOT, path)}: ${name}`);
			}
		}
	}
	assert.ok(files.length > 20, `${files.length} command files found`);
	assert.deepEqual(loose, []);
});

// R-014 gave an entry its fields.
test("T-19: every registry entry has every field of an entry with an allowed value", () => {
	assert.equal(new Set(REGISTRY.map((entry) => entry.name)).size, REGISTRY.length, "entry names are unique");
	for (const entry of REGISTRY) {
		const problems = [
			/^[a-z][a-z-]*(?: [a-z][a-z-]*)?$/.test(entry.name) ? "" : "name",
			OBJECTS.includes(entry.object) ? "" : "object",
			entry.kind === "read" || entry.kind === "change" ? "" : "kind",
			(entry.visibility === "internal") === Boolean(entry.caller?.trim()) ? "" : "visibility and caller",
			entry.summary.trim() && !entry.summary.endsWith(".") ? "" : "summary",
			entry.example.startsWith(`limen ${entry.name}`) ? "" : "example",
			typeof entry.handler === "function" ? "" : "handler",
			...entry.schema.map((part) => {
				if ("positional" in part) {
					return TYPES.includes(part.type) && part.about.trim() ? "" : `positional ${part.positional}`;
				}
				return "flag" in part && !part.about.trim() ? `flag ${part.flag}` : "";
			}),
		].filter(Boolean);
		assert.deepEqual(problems, [], entry.name);
	}
});

// R-014 Change 1: the ids keys of each command are those `IDS` and `TICKET_IDS` above list for it.
test("D-022: an entry declares the ids keys listed for its command and no others", () => {
	const declared = Object.fromEntries(
		REGISTRY.filter((entry) => entry.ids.length).map((entry) => [entry.name, entry.ids]),
	);
	assert.deepEqual(declared, { ...IDS, ...TICKET_IDS });
});

// R-162 Change 1, A-031 (7): a review of a ticket's job starts only once Limen's run at its candidate passed, so spawn
// declares each way that run can fall short (T-28 (1)).
test("spawn declares the refusals of a review whose candidate's criteria run failed, is pending or is not run", () => {
	const codes = ["CRITERIA_FAILED", "CRITERIA_NOT_RUN", "CRITERIA_PENDING"];
	assert.deepEqual(
		codes.filter((code) => !byName("spawn")?.refuses.includes(code)),
		[],
	);
});

// D-039: the plain rule, with no exception left.
test("T-18: a top-level entry acts on a job, the owner or the project, and a subcommand on its group", () => {
	const misplaced = REGISTRY.filter((entry) => {
		const [first, sub] = entry.name.split(" ");
		return sub === undefined ? !["job", "owner", "project"].includes(entry.object) : entry.object !== first;
	}).map((entry) => `${entry.name} acts on ${entry.object}`);
	assert.deepEqual(misplaced, []);
});

// D-039, D-042: the last command that a later ticket moved, group wait, went with R-207, and with it the field that
// named that ticket and the rule's exception for it, so an entry holds only the fields `Entry` declares.
test("D-039: every registry entry holds only the fields an entry declares, so none names a ticket that moves it", () => {
	const extra = REGISTRY.flatMap((entry) =>
		Object.keys(entry)
			.filter((key) => !ENTRY_FIELDS.has(key))
			.map((key) => `${entry.name}: ${key}`),
	);
	assert.deepEqual(extra, []);
});

// T-28 (3): each command marked irreversible, with its test file and the titles of its tests of running it again and
// of losing nothing.
const IRREVERSIBLE = {
	abandon: {
		file: "test/cli/abandon.test.ts",
		again: "a second abandon after all its steps prints the branch, exits 0 and changes nothing",
		kept: "abandon keeps every changed, deleted and untracked file of the worktree on its branch byte for byte, and no ignored one",
	},
	land: {
		file: "test/cli/land.test.ts",
		again: "a second land after all its steps prints the steps' line, exits 0 and changes nothing",
		kept: "land keeps the merge, the closed ticket and every commit of the job's branch on the target, so the branch it deletes loses nothing",
	},
	migrate: {
		file: "test/cli/migrate.test.ts",
		again: "a second run has nothing to do, exits 0 and changes nothing",
		kept: "limen migrate: a valid older job becomes a record holding every value of its files, and its content files stay",
	},
	replay: {
		file: "test/cli/replay.test.ts",
		again: "a second replay recreates nothing, exits 0 and leaves main as it was",
		kept: "replay keeps every commit of the held branch: each is on main by its patch-id or named as left, and the branch stays",
	},
	"ticket start": {
		file: "test/cli/ticket.test.ts",
		again: "a second ticket start of a started ticket says so, exits 0 and changes nothing",
		kept: "ticket start keeps every committed file of the ticket's folder byte for byte in active/",
	},
	"ticket drop": {
		file: "test/cli/ticket.test.ts",
		again: "a second ticket drop of a dropped ticket says so, exits 0 and changes nothing",
		kept: "ticket drop keeps every committed file of the ticket's folder byte for byte in dropped/",
	},
	"ticket renumber": {
		file: "test/cli/ticket.test.ts",
		again: "a second ticket renumber of a renumbered ticket says so, exits 0 and changes nothing",
		kept: "ticket renumber keeps every committed file of the ticket's folder byte for byte under its new number",
	},
	"ticket commit": {
		file: "test/cli/ticket.test.ts",
		again: "a second ticket commit with nothing changed in the ticket's folder says so, exits 0 and changes nothing",
		kept: "T-22: ticket commit commits the ticket folder and the board alone, and every other change of the checkout stays uncommitted and untouched",
	},
	// D-075: the irreversible mark of `ticket done` comes with R-065.
	"ticket done": {
		file: "test/cli/ticket.test.ts",
		again:
			"ticket done run again on a ticket its own close closed, with no job left to mark, says so, exits 0 and changes nothing",
		kept: "ticket done keeps every committed file of the ticket's folder byte for byte in done/",
	},
	// A-045, R-066 Change 3.
	"spec fix": {
		file: "test/cli/spec-fix.test.ts",
		again: "a second spec fix on a board that matches spec/features/ says so, exits 0 and changes nothing",
		kept: "spec fix keeps every other change of the checkout uncommitted and untouched, and the old board in its parent",
	},
};

test("T-28 (3): the irreversible entries are changes with tests of running them again and of losing nothing", () => {
	const marked = REGISTRY.filter((entry) => entry.irreversible).map((entry) => entry.name);
	assert.deepEqual(marked, Object.keys(IRREVERSIBLE));
	for (const [name, { file, again, kept }] of Object.entries(IRREVERSIBLE)) {
		assert.equal(byName(name)?.kind, "change", name);
		const text = readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), "utf8");
		for (const title of [again, kept]) {
			assert.ok(text.includes(`test(${JSON.stringify(title)},`), `${file} has no test "${title}"`);
		}
	}
});

test("T-18: an entry that acts on one job takes a required job, except spawn, which creates it", () => {
	const without = REGISTRY.filter((entry) => entry.object === "job" && entry.name !== "spawn")
		.filter((entry) => !entry.schema.some((part) => "positional" in part && part.type === "job" && !part.optional))
		.map((entry) => entry.name);
	assert.deepEqual(without, []);
});

/** The words of a shell line: a double-quoted part is one word. */
function words(line: string): string[] {
	return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2] ?? "");
}

test("D-041: every example in the registry goes through the real parser of its entry", () => {
	for (const entry of REGISTRY) {
		const [limen, ...rest] = words(entry.example);
		assert.equal(limen, "limen", entry.name);
		const length = entry.name.split(" ").length;
		assert.equal(rest.slice(0, length).join(" "), entry.name, entry.example);
		assert.doesNotThrow(() => parse(entry, rest.slice(length)), entry.example);
	}
});

test("T-19: every group a public entry belongs to has a header, and every module a summary for its line", () => {
	const objects = new Set(REGISTRY.filter((entry) => entry.visibility === "public").map((entry) => entry.object));
	const missing = [...objects].filter((object) => {
		const group = GROUPS.find((candidate) => candidate.object === object);
		return !group || !("module" in group ? group.summary : group.header).trim();
	});
	assert.deepEqual(missing, []);
});

// D-251 (6), R-200 Decisions 6 and 11, R-202 Change 8: both research lines say what is true once Limen files a
// question's reports and judgment.
test("the research module's summary and research submit's summary say what a question gives once Limen files it", () => {
	const group = GROUPS.find((candidate) => candidate.object === "research");
	assert.deepEqual(
		[group !== undefined && "module" in group ? group.summary : undefined, byName("research submit")?.summary],
		[
			"questions answered from the sources they name",
			"queue a question whose sources it names; Limen files two reports and a judgment in spec/research/",
		],
	);
});

test("every removed flag of src/old-names.ts is a removed part of its command's schema", () => {
	const absent = OLD_FLAGS.filter(
		(old) => !byName(old.command)?.schema.some((part) => "removed" in part && part.removed === old.name.slice(2)),
	).map((old) => `${old.command} ${old.name}`);
	assert.deepEqual(absent, []);
});

test("T-25: no file in src/ reads process.argv, and no command handler takes the raw words", async () => {
	const files = await codeBelow(["src"]);
	const found = files
		.filter(({ text }) => text.includes("process.argv") || /export (?:async )?function \w+Command\(args\b/.test(text))
		.map(({ path }) => path);
	assert.ok(files.length > 50, `${files.length} files of src/ found`);
	assert.deepEqual(found, []);
});

test("UNDECLARED_IDS: a handler that returns an ids key its entry does not declare ends with exit code 5", async (t) => {
	const probe: Entry = {
		name: "probe",
		object: "project",
		kind: "read",
		visibility: "public",
		summary: "a probe",
		schema: [],
		ids: [],
		refuses: [],
		example: "limen probe",
		handler: async () => ({ next: null, ids: { job: "2026-11-19-probe-a1b2c3d4" } }),
	};
	const errors: string[] = [];
	t.mock.method(console, "error", (line: unknown) => errors.push(String(line)));
	t.mock.method(console, "log", () => {});
	// LIMEN_HERDR 0: this in-process run reaches no Herdr of the machine; the helper turns test mode on.
	withEnvironment(t, { LIMEN_HERDR: "0" });
	await main(["probe"], process.cwd(), [probe]);
	const code = process.exitCode;
	process.exitCode = 0;
	assert.equal(code, 5);
	const output = { status: 5, stdout: "", stderr: `${errors.join("\n")}\n` };
	assert.deepEqual(readOutcome(output), { class: "internal", code: "UNDECLARED_IDS", next: null });
});

// D-061 (3): a command's text reaches its streams when the command ends, in the order it gave it, and the text it gave
// before it failed is printed with the failure.
test("T-26: the wrapper prints a command's text when the command ends, the text before a failure too", async (t) => {
	const stdout: string[] = [];
	const stderr: string[] = [];
	t.mock.method(console, "log", (line: unknown) => stdout.push(String(line)));
	t.mock.method(console, "error", (line: unknown) => stderr.push(String(line)));
	let printedWhileRunning = -1;
	const probe: Entry = {
		name: "probe",
		object: "project",
		kind: "read",
		visibility: "public",
		summary: "a probe",
		schema: [],
		ids: [],
		refuses: ["PROBE_REFUSED"],
		example: "limen probe",
		handler: async (_values, _cwd, out) => {
			out.line("first");
			out.diagnostic("noted");
			out.line("second");
			printedWhileRunning = stdout.length + stderr.length;
			throw new LimenError({ class: "refused", code: "PROBE_REFUSED", message: "probe refused", next: null });
		},
	};
	// LIMEN_HERDR 0: this in-process run reaches no Herdr of the machine; the helper turns test mode on.
	withEnvironment(t, { LIMEN_HERDR: "0" });
	await main(["probe"], process.cwd(), [probe]);
	const status = process.exitCode === undefined ? null : Number(process.exitCode);
	process.exitCode = 0;
	const output = { status, stdout: `${stdout.join("\n")}\n`, stderr: `${stderr.join("\n")}\n` };
	assert.deepEqual(
		[printedWhileRunning, stdout, stderr.slice(0, -1), readOutcome(output)],
		[0, ["first", "second"], ["noted", "probe refused"], { class: "refused", code: "PROBE_REFUSED", next: null }],
	);
});

// D-045 (6), D-075: status and show were change commands while they reaped dead jobs; R-032 made the reap the seat
// sweep's alone, so they are reads.
test("D-045: status and show, which no longer reap, are read commands; seat sweep is a change", () => {
	assert.deepEqual(Object.fromEntries(["status", "show", "seat sweep"].map((name) => [name, byName(name)?.kind])), {
		status: "read",
		show: "read",
		"seat sweep": "change",
	});
});

// D-039, R-032: the ticket that moves a command leaves no entry of the name it moved; R-032 moved sweep.
test("D-039: the registry holds no sweep, which became the seat's seat sweep", () => {
	assert.deepEqual(
		REGISTRY.filter((entry) => entry.name === "sweep").map((entry) => entry.name),
		[],
	);
});

// D-097 (4) (b), (k), R-101: prune, retire and the close of leftover Herdr tabs became daily steps of the seat sweep.
test("D-039: the registry holds no prune and no close, which became daily steps of the seat sweep", () => {
	assert.deepEqual(
		REGISTRY.filter((entry) => ["prune", "close"].includes(entry.name)).map((entry) => entry.name),
		[],
	);
});

test("the code scan reads a literal, both branches, a constant and a caller's argument, and names an unreadable refusal", () => {
	const text = [
		'const KEPT = "KEPT_CODE";',
		'throw refused("LITERAL", "a");',
		'throw usageError(ok ? "YES" : "NO", "b");',
		'throw new LimenError({ class: "refused", code: KEPT, message: "c", next: null });',
		'const bad = (code: string) => refused(code, "d");',
		'throw bad("PASSED");',
		'throw environmentError("NOT_A_REFUSAL", "e");',
		'throw refused(compute(), "g");',
		'function refused(code: string) { return new LimenError({ class: "refused", code, message: "", next: null }); }',
	].join("\n");
	const { thrown, unreadable } = thrownCodes([{ path: "src/a.ts", text }]);
	assert.deepEqual(
		{ thrown: thrown.map(({ at, code, refusal }) => `${at} ${code} ${refusal}`), unreadable },
		{
			thrown: [
				"src/a.ts:2 LITERAL true",
				"src/a.ts:3 YES true",
				"src/a.ts:3 NO true",
				"src/a.ts:4 KEPT_CODE true",
				"src/a.ts:5 PASSED true",
				"src/a.ts:7 NOT_A_REFUSAL false",
			],
			unreadable: ['src/a.ts:8: refused(compute(), "g")'],
		},
	);
});

test("the code scan names each code of a LimenError whose class is no literal, and only a rewrap of one failure makes none", () => {
	const text = [
		'throw new LimenError({ class: failure.class, code: "MADE_HERE", message: "a", next: null });',
		'throw new LimenError({ class: error.class, code: error.code, message: "b", next: null });',
		'throw new LimenError({ class: failure.class, code: other.code, message: "c", next: null });',
		'throw new LimenError({ class: pick(), code: "PICKED", message: "d", next: null });',
	].join("\n");
	const { thrown, unknownClass, unreadable } = thrownCodes([{ path: "src/d.ts", text }]);
	assert.deepEqual(
		{ thrown, unknownClass: unknownClass.map(({ at, code }) => `${at} ${code}`), unreadable },
		{
			thrown: [],
			unknownClass: ["src/d.ts:1 MADE_HERE", "src/d.ts:4 PICKED"],
			unreadable: ['src/d.ts:3: new LimenError({ class: failure.class, code: other.code, message: "c", next: null })'],
		},
	);
});

test("the unknown-class list holds one entry per site, as its file and code, so a new site of a listed code changes it", () => {
	const site = 'throw new LimenError({ class: failure.class, code: "LISTED", message: "", next: null });';
	const { unknownClass } = thrownCodes([
		{ path: "src/a.ts", text: [site, site].join("\n") },
		{ path: "src/b.ts", text: site },
	]);
	assert.deepEqual(sitesOf(unknownClass), ["src/a.ts LISTED", "src/a.ts LISTED", "src/b.ts LISTED"]);
});

test("the code scan reads a parameter named like a constant of its file from the function's callers, as the language's scopes do", () => {
	const text = [
		'const code = "FILE_WIDE";',
		'function bad(code: string) { return refused(code, "a"); }',
		'throw bad("PASSED_IN");',
		'throw refused(code, "b");',
		'words.forEach((code) => refused(code, "c"));',
	].join("\n");
	const { thrown, unreadable } = thrownCodes([{ path: "src/c.ts", text }]);
	assert.deepEqual(
		{ thrown: thrown.map(({ at, code }) => `${at} ${code}`), unreadable },
		{ thrown: ["src/c.ts:2 PASSED_IN", "src/c.ts:4 FILE_WIDE"], unreadable: ['src/c.ts:5: refused(code, "c")'] },
	);
});

test("the code scan reads a code destructured from a call of the file's own function from that property's literals there, and no other", () => {
	const text = [
		'function problemOf(word: string) { return word ? { code: "FIRST", problem: "" } : { code: "SECOND", problem: "" }; }',
		'const elsewhere = { code: "ELSEWHERE" };',
		"const { code } = problemOf(word);",
		'throw new LimenError({ class: word ? "usage" : "refused", code, message: "", next: null });',
		'function fromOutside() { const { code } = imported(word); throw refused(code, "a"); }',
	].join("\n");
	const { thrown, unreadable } = thrownCodes([{ path: "src/b.ts", text }]);
	assert.deepEqual(
		{ thrown: thrown.map(({ at, code, refusal }) => `${at} ${code} ${refusal}`), unreadable },
		{
			thrown: ["src/b.ts:4 FIRST true", "src/b.ts:4 SECOND true"],
			unreadable: ['src/b.ts:5: refused(code, "a")'],
		},
	);
});

test("the code scan reads a name from its innermost declaration, so each function's local constant gives its own code", () => {
	const text = [
		'function one() { const code = "FIRST_LOCAL"; throw refused(code, "a"); }',
		'function two() { const code = "SECOND_LOCAL"; throw refused(code, "b"); }',
	].join("\n");
	assert.deepEqual(
		thrownCodes([{ path: "src/e.ts", text }]).thrown.map(({ at, code }) => `${at} ${code}`),
		["src/e.ts:1 FIRST_LOCAL", "src/e.ts:2 SECOND_LOCAL"],
	);
});

test("the code scan names as unreadable a name bound otherwise than as a string constant, even where the file gives a code property literals", () => {
	const computed = [
		'const problem = { code: "A_PROPERTY", message: "" };',
		'function computed(word: string) { const code = lookup(word); throw refused(code, "a"); }',
	].join("\n");
	const other = [
		'const problem = { changing: "A_PROPERTY", imported: "A_PROPERTY" };',
		'function changing() { let changing = "NOT_CONSTANT"; throw refused(changing, "b"); }',
		'import { code as imported } from "./other.ts";',
		'throw refused(imported, "c");',
	].join("\n");
	assert.deepEqual(
		thrownCodes([
			{ path: "src/f.ts", text: computed },
			{ path: "src/g.ts", text: other },
		]),
		{
			thrown: [],
			unknownClass: [],
			unreadable: [
				'src/f.ts:2: refused(code, "a")',
				'src/g.ts:2: refused(changing, "b")',
				'src/g.ts:4: refused(imported, "c")',
			],
		},
	);
});

test("the declaration check names an undeclared refusal, a stale or no-refusal code, a shared code made nowhere or declared again, and a code declared twice", () => {
	const thrown: Thrown[] = [
		{ at: "src/a.ts:1", code: "DECLARED", refusal: true },
		{ at: "src/a.ts:2", code: "UNDECLARED", refusal: true },
		{ at: "src/a.ts:3", code: "SHARED", refusal: false },
		{ at: "src/a.ts:4", code: "ENVIRONMENT", refusal: false },
	];
	const entries = [
		{ name: "one", refuses: ["DECLARED", "STALE", "ENVIRONMENT"] },
		{ name: "two", refuses: ["DECLARED", "SHARED", "DECLARED"] },
	];
	assert.deepEqual(declarationProblems(thrown, entries, ["SHARED", "GONE"]), [
		"UNDECLARED is undeclared: src/a.ts:2",
		"one declares ENVIRONMENT, which no refusal or usage error of the code carries",
		"one declares STALE, which no refusal or usage error of the code carries",
		"the shared GONE is made nowhere",
		"two declares DECLARED twice",
		"two declares SHARED, which no refusal or usage error of the code carries",
		"two declares the shared SHARED again",
	]);
});

test("the test reader counts each snapshot a test takes, itself or through the file's functions, a function that takes two as two, and none its file does not import", () => {
	const text = [
		'import { snapshot } from "../snapshot.ts";',
		"function quiet(root: string) { return snapshot(root); }",
		"const viaQuiet = (root: string) => quiet(root);",
		"function twice(root: string) { const before = snapshot(root); act(); return [before, snapshot(root)]; }",
		'test("A_CODE: compares the snapshots itself", () => { const before = snapshot(root); same(snapshot(root), before); });',
		'test("B_CODE: compares them through two helpers", async () => { const before = viaQuiet(root); same(viaQuiet(root), before); });',
		'test("E_CODE: compares them through a function that takes it twice", () => { twice(root); });',
		'test("F_CODE: takes the snapshot once", () => { snapshot(root); });',
		'test("G_CODE: takes it once through a function of its own body", () => { const take = () => snapshot(root); take(); });',
		`test(\`C_CODE: \${kind} takes none\`, () => { other(); });`,
	].join("\n");
	const alone = 'test("D_CODE: calls a snapshot its file does not import", () => { snapshot(root); snapshot(root); });';
	const cases = testCases([
		{ path: "test/a.test.ts", text },
		{ path: "test/b.test.ts", text: alone },
	]);
	assert.deepEqual(
		cases.map(({ file, name, snapshots }) => `${file}: ${name}: ${snapshots}`),
		[
			"test/a.test.ts: A_CODE: compares the snapshots itself: 2",
			"test/a.test.ts: B_CODE: compares them through two helpers: 2",
			"test/a.test.ts: E_CODE: compares them through a function that takes it twice: 2",
			"test/a.test.ts: F_CODE: takes the snapshot once: 1",
			"test/a.test.ts: G_CODE: takes it once through a function of its own body: 1",
			`test/a.test.ts: C_CODE: \${kind} takes none: 0`,
			"test/b.test.ts: D_CODE: calls a snapshot its file does not import: 0",
		],
	);
});

// N2: a test runs a command through the plant's `limen`, and the scan reads which one by the words it gives there.
test("the test reader reads the first two words of each run of the plant's limen, itself or through the file's functions, and a word it computes as unread", () => {
	const text = [
		'import { limen } from "../plant.ts";',
		"function refusedLand(id: string) { return limen(p, ['land', id]); }",
		"const viaHelper = () => refusedLand('a1b2c3d4');",
		"test('literal words', () => { limen(p, ['ticket', 'new', 'x']); });",
		"test('a spread after the first word', () => { limen(p, ['spawn', ...words]); });",
		"test('a computed first word, and words that are no list', () => { limen(p, [name, 'x']); limen(p, args); });",
		"test('no word', () => { limen(p, []); });",
		"test('through two functions of the file', () => { viaHelper(); });",
	].join("\n");
	const other = [
		'import { limen } from "./other.ts";',
		"test('a limen its file does not import from the plant', () => { limen(p, ['spawn']); });",
	].join("\n");
	const cases = testCases([
		{ path: "test/a.test.ts", text },
		{ path: "test/b.test.ts", text: other },
	]);
	assert.deepEqual(
		cases.map(({ name, runs }) => [name, runs]),
		[
			["literal words", [["ticket", "new"]]],
			["a spread after the first word", [["spawn", undefined]]],
			["a computed first word, and words that are no list", [[undefined], [undefined]]],
			["no word", [[]]],
			["through two functions of the file", [["land", undefined]]],
			["a limen its file does not import from the plant", []],
		],
	);
});

// N2, Change 1: the scan holds a refusal test to the snapshot by the command it runs, not by the entry that declares its
// code, so a unit test of a shared code is held to nothing, and a change command's refusal test is held whichever entry
// declares its code. A test of a code no entry declares, an environment failure's, is no refusal test (T-28 (1)).
test("the snapshot scan names each refusal test that runs a change command, or one whose words it cannot read, with fewer than two snapshots, and no unit test of a shared code", () => {
	const text = [
		'import { limen } from "../plant.ts";',
		'import { snapshot } from "../snapshot.ts";',
		"test('S_CODE: a unit test of a shared code runs no command', () => { assert.throws(() => parse(entry, ['--x'])); });",
		"test('A_CODE: a change command refuses between two snapshots', () => { const before = snapshot(root); limen(p, ['change', id]); same(snapshot(root), before); });",
		"test('B_CODE: a change command refuses with a code a read command declares and takes no snapshot', () => { limen(p, ['change', id]); });",
		"test('C_CODE: a change command of a group takes the snapshot once', () => { snapshot(root); limen(p, ['group', 'change']); });",
		"test('D_CODE: a run whose words the test computes takes no snapshot', () => { limen(p, words); });",
		"test('E_CODE: a group word with a computed subcommand takes no snapshot', () => { limen(p, ['group', sub]); });",
		"test('R_CODE: a read command refuses and takes no snapshot', () => { limen(p, ['read']); });",
		"test('U_CODE: a removed command refuses with a shared code and takes no snapshot', () => { limen(p, ['removed', 'x']); });",
		"test('F_CODE: a change command fails in its environment and takes no snapshot', () => { limen(p, ['change']); });",
		"test('a change command succeeds and takes no snapshot', () => { limen(p, ['change']); });",
	].join("\n");
	const entries: readonly Kinded[] = [
		{ name: "change", kind: "change", refuses: ["A_CODE"] },
		{ name: "group change", kind: "change", refuses: ["C_CODE"] },
		{ name: "read", kind: "read", refuses: ["B_CODE", "D_CODE", "E_CODE", "R_CODE"] },
	];
	const cases = testCases([{ path: "test/a.test.ts", text }]);
	assert.deepEqual(codeTestsWithoutSnapshot(entries, ["S_CODE", "U_CODE"], cases), [
		"test/a.test.ts: B_CODE: a change command refuses with a code a read command declares and takes no snapshot",
		"test/a.test.ts: C_CODE: a change command of a group takes the snapshot once",
		"test/a.test.ts: D_CODE: a run whose words the test computes takes no snapshot",
		"test/a.test.ts: E_CODE: a group word with a computed subcommand takes no snapshot",
	]);
});

// R-239 Decision 3: the scan reads no run through a method or a function of another module (`f.start(…)`), so a test in
// which it reads no run fails safe: a change command's code holds it to the snapshot, as before N2; a unit test of a
// shared code or of a read command's code stays held to nothing, and a run the scan reads decides as above.
test("the snapshot scan holds a refusal test in which it reads no run to the snapshot by its code, when a change command declares that code", () => {
	const text = [
		'import { limen } from "../plant.ts";',
		'import { snapshot } from "../snapshot.ts";',
		'import { refuseStart } from "./fixture.ts";',
		"test('M_CODE: a change command refuses through the method of a fixture and takes the snapshot once', () => { const f = fixture(); snapshot(f.root); f.start('--x'); });",
		"test('N_CODE: a change command refuses through the method of a fixture between two snapshots', () => { const f = fixture(); const before = snapshot(f.root); f.start('--x'); same(snapshot(f.root), before); });",
		"test('K_CODE: a change command refuses through a function of another module and takes no snapshot', () => { refuseStart(p); });",
		"test('V_CODE: a test of a change command code runs a read command and takes no snapshot', () => { limen(p, ['read']); });",
		"test('S_CODE: a unit test of a shared code runs no command', () => { assert.throws(() => parse(entry, ['--x'])); });",
		"test('R_CODE: a unit test of a code only a read command declares runs no command', () => { assert.throws(() => show('x')); });",
	].join("\n");
	const entries: readonly Kinded[] = [
		{ name: "change", kind: "change", refuses: ["K_CODE", "M_CODE", "N_CODE", "V_CODE"] },
		{ name: "read", kind: "read", refuses: ["R_CODE"] },
	];
	const cases = testCases([{ path: "test/a.test.ts", text }]);
	assert.deepEqual(codeTestsWithoutSnapshot(entries, ["S_CODE"], cases), [
		"test/a.test.ts: K_CODE: a change command refuses through a function of another module and takes no snapshot",
		"test/a.test.ts: M_CODE: a change command refuses through the method of a fixture and takes the snapshot once",
	]);
});

/** The tests of the readers below: two codes, a longer code, a code named later, and two command names. */
const CASES: readonly Case[] = [
	{ file: "test/a.test.ts", name: "A_CODE: refuses and compares the snapshots", snapshots: 2, runs: [] },
	{ file: "test/a.test.ts", name: "B_CODE: refuses and compares nothing", snapshots: 0, runs: [] },
	{ file: "test/a.test.ts", name: "C_CODEX: names a longer code", snapshots: 0, runs: [] },
	{ file: "test/a.test.ts", name: "a test that names C_CODE: later", snapshots: 2, runs: [] },
	{ file: "test/b.test.ts", name: "limen group status: shows the round", snapshots: 0, runs: [] },
	{ file: "test/b.test.ts", name: "limen status shows the jobs", snapshots: 0, runs: [] },
];

test("the CODE test reader names a code whose name only a longer code or a later word holds", () => {
	assert.deepEqual(codesWithoutTest(["A_CODE", "B_CODE", "C_CODE"], CASES), ["C_CODE"]);
});

test("the success reader names a command whose name starts only a longer command's test or lacks the colon", () => {
	assert.deepEqual(commandsWithoutSuccessTest(["group status", "group", "status"], CASES), ["group", "status"]);
});

// G1.10, R-044 Decision 4: the shared step refuses every module command while its module is off, so each declares the
// code; the one that acts on every registered project checks each project's switch itself and never throws it.
test("every entry of a module declares MODULE_OFF, except github poll, which skips each project whose switch is off", () => {
	const modules = new Set(GROUPS.flatMap((group) => ("module" in group ? [group.object] : [])));
	const entries = REGISTRY.filter((entry) => modules.has(entry.object));
	assert.ok(entries.length > 10, `${entries.length} module entries`);
	assert.deepEqual(
		entries
			.filter((entry) => entry.refuses.includes("MODULE_OFF") === Boolean(entry.eachProject))
			.map(({ name }) => name),
		[],
	);
	assert.deepEqual(
		REGISTRY.filter((entry) => entry.eachProject).map(({ name }) => name),
		["github poll"],
	);
});

/**
 * The entries that declare codes (T-28 (1), D-075): the registry's, and the coordinator's start tool, a seat file and
 * no `limen` command, whose path throws a refusal of src/ (seat/coordinator.ts).
 */
const DECLARING: readonly Declaring[] = [...REGISTRY, START_ENTRY];

/** The refusal and usage codes of src/ and hook/, and the names of every test file. */
async function coverage(): Promise<{ readonly thrown: ReturnType<typeof thrownCodes>; readonly cases: Case[] }> {
	const [code, tests] = await Promise.all([codeBelow(["src", "hook"]), codeBelow(["test"], /\.test\.ts$/)]);
	return { thrown: thrownCodes(code), cases: testCases(tests) };
}

/**
 * The sites of a `new LimenError` whose class is no literal and that is no rewrap of one failure, one entry per site as
 * its file and code, each with why its class is never a refusal or usage error. The declaration scan cannot read that
 * class, so a new such site, even one with a listed code, fails the test below until it is listed here with its reason
 * or its class is written as a literal.
 */
const UNKNOWN_CLASS: readonly { readonly file: string; readonly code: string; readonly why: string }[] = [
	{
		file: "src/job/group-control.ts",
		code: "GROUP_PARTIAL_START",
		why: "its class is that of the team's failed start after stepFailure (src/operation.ts), which makes a refusal there REFUSED_AFTER_VALIDATE",
	},
	{
		file: "src/job/group-control.ts",
		code: "GROUP_STOP_INCOMPLETE",
		why: "its class is that of a member's failed stop: environment for a running member with no pid, else the class after stepFailure (src/operation.ts), which makes a refusal there REFUSED_AFTER_VALIDATE",
	},
];

test("T-28 (1): every refusal and usage code of src/ and hook/ is declared by an entry or the shared list, and each declared code is thrown", async () => {
	const { thrown } = await coverage();
	assert.ok(thrown.thrown.length > 100, `${thrown.thrown.length} codes found`);
	assert.deepEqual(
		{
			unreadable: thrown.unreadable,
			unknownClass: sitesOf(thrown.unknownClass),
			problems: declarationProblems(thrown.thrown, DECLARING, SHARED_CODES),
		},
		{ unreadable: [], unknownClass: UNKNOWN_CLASS.map(({ file, code }) => `${file} ${code}`).sort(), problems: [] },
	);
});

/**
 * The declared codes that no command can end with, each with why: no `CODE: …` test can run the command that refuses
 * with it, so the test below takes it as named here (R-239 → Risk); R-082 asserts zero (D-269 (3)).
 */
const UNREACHED: readonly { readonly code: string; readonly why: string }[] = [
	{
		code: "BAD_PRIORITY",
		why: "spawn's and continue's schema gives --priority the choices 1, 2 and 3, so the parser refuses any other value with BAD_ARGUMENT before parsePriority (src/runtime/start-queue.ts) reads it, and no other caller passes a priority",
	},
];

test("T-28 (1): every declared code has a test named CODE: …, but a code no command can end with", async () => {
	const { cases } = await coverage();
	const declared = [...SHARED_CODES, ...DECLARING.flatMap((entry) => entry.refuses)];
	assert.deepEqual(codesWithoutTest(declared, cases), UNREACHED.map(({ code }) => code).sort());
});

test("T-38: every refusal test that runs a change command through the plant's limen compares the shared snapshot", async () => {
	const { cases } = await coverage();
	assert.deepEqual(codeTestsWithoutSnapshot(REGISTRY, SHARED_CODES, cases), []);
});

/**
 * D-076: the registry commands that no test named `limen <command words>: …` proves on success yet; for a read
 * command that test is its golden test of the whole output. The list may only shrink. Its one entry is `github doctor`
 * (D-277): the CLI runs the doctor on its default seat, whose root-owned paths and uids no test can make, and R-253
 * gives the doctor a seat a test can build, with its success test, which brings the list to zero.
 */
const WITHOUT_SUCCESS_TEST: readonly string[] = ["github doctor"];

test("T-28: every registry command has a success test named limen <command words>: …, except the listed ones, and no listed one has", async () => {
	const { cases } = await coverage();
	const names = REGISTRY.map((entry) => entry.name);
	assert.deepEqual(commandsWithoutSuccessTest(names, cases), [...WITHOUT_SUCCESS_TEST].sort());
});

/** The read commands the test below cannot run, each with why; every other read command of the registry runs there. */
const READS_NOT_RUN: Readonly<Record<string, string>> = {
	"picture serve": "it serves the activity until it is stopped, so it never ends for the snapshot after it",
};
/** A read command's end in a failure: its exit code, its code and why it ends so. */
type ReadFailure = { readonly exit: number; readonly code: string; readonly why: string };
/**
 * The read commands that end in a failure on the test project below, each with its exit code, its code and why it ends
 * so there; every other read command that runs there exits 0, so any other end, a crash included, fails the test.
 */
const READ_REFUSALS: Readonly<Record<string, ReadFailure>> = {
	"github doctor": {
		exit: 4,
		code: "GITHUB_DOCTOR_FAILED",
		why: "a test project is no seat: the stub of `id` gives the poller no uid, a failed check of the seat on every machine, and doctor's failed checks are the seat's (T-02 class 4)",
	},
	"github ensure": {
		exit: 1,
		code: "GITHUB_DISCONNECTED",
		why: "the project is bound to no GitHub repository, so the doorbell has no binding to deliver through",
	},
	forecast: {
		exit: 1,
		code: "FORECAST_NO_HISTORY",
		why: "the project's one job finished and landed nothing, so its records hold fewer lands than a forecast reads (R-146)",
	},
};
/**
 * The account's tools on the test project's PATH: in no group with sudo and with no sudo of its own, so `github
 * ensure` passes its privilege check and reads the project's binding on an account that is not root; under uid 0
 * `assertUnprivileged` refuses before it runs `id`, so the stubs cannot hold there. A getfacl that reads no ACL stands
 * for the one `github doctor` requires on PATH (R-228 review round 1, note 4), so the doctor runs its checks on a
 * machine without the package acl too.
 */
const UNPRIVILEGED = { id: "#!/bin/sh\necho staff\n", sudo: "#!/bin/sh\nexit 1\n", getfacl: "#!/bin/sh\nexit 1\n" };
/**
 * The jobs of the test below: the finished one by its token, its branch and the root of its project, a running one
 * whose wrapper is dead by its token, and the folder of the project's coordinator sessions.
 */
type Jobs = {
	readonly token: string;
	readonly branch: string;
	readonly root: string;
	readonly dead: string;
	readonly sessions: string;
};
/** The claim of the readable copy the test project's poller state holds, which `github show` prints. */
const CLAIM = "104";
/** The words after its name that each read command takes on the test project; a command not named takes none. */
const READ_ARGUMENTS: Readonly<Record<string, (jobs: Jobs) => readonly string[]>> = {
	show: (jobs) => [jobs.dead],
	stats: (jobs) => ["--sessions", jobs.sessions],
	"ticket check": (jobs) => [jobs.branch],
	"github ensure": (jobs) => [jobs.root],
	"github show": (jobs) => [jobs.root, CLAIM],
};
/** The folder of the test project's coordinator sessions, beside its root, which `stats --sessions` reads (D-098 (3)). */
const SESSIONS = "../coordinator-sessions";
/** The root of the GitHub poller's state of the test project, beside its root (LIMEN_GITHUB_STATE_DIR). */
const POLLER_STATE = "../poller";
/**
 * The seat's folder of a test project, beside its root (LIMEN_HOME, test/plant.ts), the folder of its coordinator
 * sessions and the root of the poller's state, which the snapshot digests too.
 */
const SEAT = ["../.limen", SESSIONS, POLLER_STATE] as const;
/** A running job whose wrapper is gone: a pid no process holds, under this boot, as a wrapper killed alone leaves
 * it. */
const DEAD_JOB = "2026-11-24-dead-wrapper-5e6f7a8b";

/**
 * A test project with every module on, so each module's read command runs as it does in a project that uses it, with
 * one job that ran, committed and finished, with its transcript, one running job whose wrapper is dead, which a reap
 * would end, with the start-queue entry it left, one archived handoff note, and one readable claim copy in the
 * poller's state beside it, on an account with no sudo; removed after the test.
 */
async function readProject(t: TestContext): Promise<{ p: Plant; jobs: Jobs }> {
	const p = await plant({ modules: MODULES });
	t.after(() => p.cleanup());
	for (const [name, text] of Object.entries(UNPRIVILEGED)) {
		await writeFile(join(p.bin, name), text, { mode: 0o755 });
	}
	// The folders become read-only below, so the runner of its criteria releases the job's lock first, as `waitJob` waits.
	const id = spawnJob(p, "commit");
	assert.equal(waitJob(p, id), "done");
	const record = jobRecord(p, id);
	assert.ok(record?.branch, `job ${id} has a branch`);
	const session = readdirSync(join(jobDir(p, id), "session"));
	assert.ok(
		session.some((name) => name.endsWith(".jsonl")),
		`job ${id} has a transcript: ${session.join(", ")}`,
	);
	const identity = { pid: 2_147_483_646, born: "1", bootId: platform.bootId() ?? null };
	const startedAt = new Date().toISOString();
	await writeRecord(jobDir(p, DEAD_JOB), {
		state: "running",
		label: "dead",
		branch: "limen/dead",
		identity,
		startedAt,
	});
	await writeFile(join(jobDir(p, DEAD_JOB), "task.md"), "block\n");
	await writeFile(join(jobDir(p, DEAD_JOB), "log"), "");
	// Its entry of the start queue, which its dead wrapper left; `seat queue` lists it as dead and leaves it there.
	const entries = join(p.parent, ".limen", "start-queue", "entries");
	await mkdir(entries, { recursive: true });
	const entry = {
		id: DEAD_JOB,
		jobDir: jobDir(p, DEAD_JOB),
		label: "dead",
		priority: 2,
		queuedAt: 1,
		pid: identity.pid,
	};
	await writeFile(join(entries, `${DEAD_JOB}.json`), `${JSON.stringify(entry)}\n`);
	// One coordinator session with one turn, which `stats --sessions` reads and leaves as it was.
	const sessions = join(p.root, SESSIONS);
	await mkdir(sessions);
	const usage = { input: 1, output: 2, cacheRead: 3, cacheWrite: 4 };
	const message = { role: "assistant", content: [], provider: "p", model: "m", usage };
	const turn = { type: "message", id: "a", parentId: null, timestamp: startedAt, message };
	await writeFile(join(sessions, "2026-11-24T00-00-00-000Z_0b1c.jsonl"), `${JSON.stringify(turn)}\n`);
	// One archived handoff note, which `handoff show` hashes and prints, its newest (R-052).
	await mkdir(join(p.root, ".limen", "handoffs"), { recursive: true });
	await writeFile(join(p.root, ".limen", "handoffs", "2026-11-24T00-00-00-000Z.md"), "Next: land F012.\n");
	// One readable claim copy in the poller's state, which `github show` prints (R-058).
	const copy = readableClaimPath(projectState(p.root, join(p.root, POLLER_STATE)), CLAIM);
	await mkdir(dirname(copy), { recursive: true });
	const claim = { repo: "acme/widget", id: Number(CLAIM), pr: 7, actor: "alice", url: "u", kind: "issue" };
	await writeFile(copy, `${JSON.stringify({ ...claim, title: "Fix", body: "It crashes.", discussion: "" })}\n`);
	const jobs = {
		token: tokenOf(id) ?? id,
		branch: record.branch,
		root: p.root,
		dead: tokenOf(DEAD_JOB) ?? DEAD_JOB,
		sessions,
	};
	return { p, jobs };
}

/** Runs `work` with the folders `folders` and all below them read-only, and gives their write right back after it. */
async function readOnly<T>(folders: readonly string[], work: () => T): Promise<T> {
	execFileSync("chmod", ["-R", "a-w", ...folders]);
	try {
		return work();
	} finally {
		execFileSync("chmod", ["-R", "u+w", ...folders]);
	}
}

// D-045 (6.3), T-04: a read run on a project leaves its files, `.limen/` and the seat as they were, and needs no write
// right there; status and show are reads since R-032, and a dead job is left to the seat sweep. `stats` runs with
// `--sessions`, so the folder of coordinator sessions it reads stays as it was too (D-098 (3)), and `github show` reads
// a claim copy in a read-only state of the poller (R-058 Decision 9).
test("T-04: every read command of the registry, run on a read-only .limen/ with a dead running job, leaves the project and the seat unchanged", async (t) => {
	const { p, jobs } = await readProject(t);
	const reads = REGISTRY.filter((entry) => entry.kind === "read").map((entry) => entry.name);
	const runs = reads.filter((read) => !Object.hasOwn(READS_NOT_RUN, read));
	assert.deepEqual(
		[
			...Object.keys(READS_NOT_RUN).filter((name) => !reads.includes(name)),
			...Object.keys(READ_REFUSALS).filter((name) => !runs.includes(name)),
			...["status", "show"].filter((name) => !runs.includes(name)),
		],
		[],
		"an exception names a read command that the test runs or names as not run, or status or show is no read",
	);
	const wrong: string[] = [];
	const state = join(p.root, POLLER_STATE);
	await readOnly([join(p.root, ".limen"), join(p.parent, ".limen"), jobs.sessions, state], () => {
		for (const name of runs) {
			const before = snapshot(p.root, SEAT);
			const run = limen(p, [...name.split(" "), ...(READ_ARGUMENTS[name]?.(jobs) ?? [])], {
				env: { LIMEN_REAP_CONFIRM_MS: "1", LIMEN_GITHUB_STATE_DIR: state },
			});
			const code = READ_REFUSALS[name]?.code ?? null;
			if (run.status !== (READ_REFUSALS[name]?.exit ?? 0) || readOutcome(run).code !== code) {
				wrong.push(`${name} exited ${run.status}, not as ${code ?? "a success"}: ${run.stderr.trim()}`);
			}
			if (!isDeepStrictEqual(snapshot(p.root, SEAT), before)) {
				wrong.push(`${name} changed the project or the seat`);
			}
		}
	});
	assert.deepEqual([wrong, jobRecord(p, DEAD_JOB)?.state], [[], "running"]);
});
