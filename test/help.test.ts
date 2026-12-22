// The help Limen generates from its command registry: the general help, one command's help and the docs sections.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { docsSections, entryHelp, generalHelp } from "../src/help.ts";
import { EXIT_CODES, FINAL_LINE_KEYS } from "../src/outcome.ts";
import { PROJECT_LIMITS } from "../src/project/limits.ts";
import { REGISTRY } from "../src/registry.ts";
import { outputText, readOutcome } from "./final-line.ts";
import { LIMEN, republish } from "./test-project.ts";

// `--help` reads only the module switches of the published copy of the project at the cwd, so a folder outside every
// repository serves, and every module is off there (G1.10).
const outside = mkdtempSync(join(tmpdir(), "limen-help-"));
after(() => rmSync(outside, { recursive: true, force: true }));
/** The folder of the projects' published copies, which the knob LIMEN_COPY_ROOT names for every run here (R-137). */
const copies = mkdtempSync(join(tmpdir(), "limen-help-copies-"));
after(() => rmSync(copies, { recursive: true, force: true }));

/** A new Git repository whose checkout's limits file holds `text`. */
function repository(name: string, text: string): string {
	const root = mkdtempSync(join(tmpdir(), `limen-help-${name}-`));
	after(() => rmSync(root, { recursive: true, force: true }));
	execFileSync("git", ["init", "-q", root]);
	mkdirSync(join(root, ".agents/limen"), { recursive: true });
	writeFileSync(join(root, PROJECT_LIMITS), text);
	return root;
}

const GROUP_ON = '{ "modules": { "group": true } }\n';
/** A Git repository whose published limits file switches the group module on and no other (T-19 (5)'s fixture). */
const groupOn = repository("group", GROUP_ON);
await republish(groupOn, copies);
/** A Git repository whose checkout switches the group module on while its published copy switches none. */
const groupOnlyInCheckout = repository("checkout", "{}\n");
await republish(groupOnlyInCheckout, copies);
writeFileSync(join(groupOnlyInCheckout, PROJECT_LIMITS), GROUP_ON);
/** A Git repository whose checkout switches the group module on and which has no published copy (D-181 (3)). */
const unpublished = repository("unpublished", GROUP_ON);
const ENV = {
	PATH: process.env.PATH ?? "/usr/bin:/bin",
	HOME: outside,
	NODE_NO_WARNINGS: "1",
	LIMEN_TEST_MODE: "1",
	LIMEN_COPY_ROOT: copies,
};
const DOCS = fileURLToPath(new URL("../docs/commands.md", import.meta.url));
const WIDTH = 100;

function limen(args: readonly string[], cwd = outside) {
	const run = spawnSync(process.execPath, [LIMEN, ...args], { cwd, encoding: "utf8", env: ENV });
	return { stdout: run.stdout, stderr: run.stderr, status: run.status ?? 1 };
}

/** The exit status of `limen <args>`, run beside the others. */
function status(args: readonly string[]): Promise<number | null> {
	const child = spawn(process.execPath, [LIMEN, ...args], { cwd: outside, env: ENV, stdio: "ignore" });
	return new Promise((resolve) => child.on("close", resolve));
}

// Change 4 of R-014, written out so that a change of wording or layout fails here: the lines above the modules.
const COMMAND_LINES = [
	"limen: coding jobs, each in its own git worktree",
	"",
	"Jobs: spawn starts a job; the others act on one job",
	'  limen spawn <role> ["FNNN|task"] …',
	// R-079 Change 5: the quality pass takes no task, since Limen writes it.
	"      start a worker or reviewer by FNNN, quality with Limen's task, a module role with its task",
	'  limen continue <job> "instruction" …       resume a finished job in its worktree',
	'  limen steer <job> "text"                   send a correction to a running job',
	// R-186, T-19 (2): --done declares a job done, with the summary the taste gives it.
	'  limen stop <job> [--done] ["reason"]       stop a running job; --done "reason" to declare it done',
	"  limen abandon <job>                        give up on a job and keep its work on a branch",
	"  limen land <job> [--onto <branch>] [--keep-open] [--note <text>]",
	"                                             merge a finished job; refuses until its conditions hold",
	"  limen diff <job>                           the change a job made against its base",
	"  limen show <job> [--result]                one job's record; --result prints its result",
	"  limen open <job>                           open the job's log tab in Herdr",
	"",
	// R-068 Change 1: the owner's group, its header and both summaries from the stage-3 draft (help-registry.mjs).
	"Owner conversation: questions, answers and decisions that involve the owner",
	"  limen ask --kind decision|request …        put a decision or a request to the owner",
	"  limen answer <Q-NNN> --source <path:line> --quote <text>",
	"                                             close a question with a quote from a file on main",
	// R-072, A-034: the owner's decisions in the conversation, the third command of the owner's group (T-18).
	'  limen decide --quote <text> ["decision"] …',
	"                                             record the owner's decision, quoted from this session",
	// R-178, T-19 (2): the fourth command of the owner's group (T-18), with the summary the taste gives it.
	"  limen escalate <FNNN> …",
	"      report a ticket that used all its review rounds, in four checked parts",
	"",
	"This project",
	"  limen init [--drop-leftovers]",
	"      set up Limen here; --drop-leftovers deletes files Limen no longer reads",
	// R-275, D-300 (2): the short form of the coordinator's start.
	"  limen start <project folder>               start the project's coordinator in this Herdr pane",
	// R-067, T-20 (2): the list filter by the record's ticket.
	"  limen status [--all] [--ticket <FNNN>]",
	"      what runs, what landed, what waits for the owner; --all lists every job",
	"  limen stats [--sessions <dir>] [--signals]",
	"      jobs, tokens, lead time per land; --signals recurring patterns; --sessions coordinator turns",
	// R-146, D-204 (2): the forecast from the project's own lands, a read of this project.
	"  limen forecast [<FNNN> …] [--milestone <path#anchor>]",
	"      how long a ticket, a series, a milestone or the project takes, from this project's lands",
	"  limen board",
	"      the board generated from the ticket folders, with each active ticket's jobs",
	// R-085 Decision 1 (D-279 (1)): the board is a step of migrate since R-164, so the line names it.
	"  limen migrate [--dry-run]",
	"      move older job records, tickets and the board to the current formats; --dry-run writes nothing",
	"  limen replay <branch>",
	"      put the covered commits of a held branch back on main as new commits",
	"",
	"Tickets: files under spec/features/",
	// R-145 Change 3: with --estimate the full usage is wider than 100 characters, so the line shows the title alone.
	'  limen ticket new "what becomes true" …    write a ticket in planned/ with the next free number',
	"  limen ticket start <FNNN>",
	"      move a planned ticket to active/ in one commit, when its work begins",
	'  limen ticket drop <FNNN> "why"',
	"      give up on a planned or active ticket: it moves to dropped/ with why, in one commit",
	"  limen ticket renumber <FNNN> <FMMM>       give a planned ticket a free number, in one commit",
	"  limen ticket commit <FNNN>",
	"      commit a planned or active ticket's folder after an edit, once its ticket check passes",
	"  limen ticket check [<branch>]",
	"      the check land runs: main's board, and the tickets a branch changes",
	"  limen ticket done <FNNN> … [--on <date>]  close a ticket that landed without limen land",
	"",
	// R-066 Change 3, T-18: the group of `limen spec fix`, which rewrites the map's sources too since R-167.
	"Spec: the board, spec/build.md, generated from spec/features/",
	"  limen spec fix  commit spec/build.md from the ticket folders and rewrite the map's moved sources",
	"",
	"Handoff: the notes a coordinator session leaves for the next one",
	"  limen handoff show [<name>] [--sha256 <hex>]",
	"      a previous coordinator session's handoff note; the newest without a name",
	"",
	"Seat: all projects on this machine",
	"  limen seat queue                           the start queue and its CPU and memory reading",
	// R-085 Decision 1 (D-279 (1)): the daily close of leftover Herdr tabs is a step of the sweep since R-101.
	"  limen seat sweep [--install] [--uninstall] [--status]",
	"      end dead jobs, resume quota jobs; prune, retire, close old tabs daily; --install: every minute",
	"",
];
// D-122 (1), T-19 (5): the modules header says only what is true now, the owner channel's land-owner since R-135, and
// each module line its switch.
const MODULES_HEADER = "Modules: off by default; the owner switches them on in limits.json through the owner channel";
/** The module lines outside every project, where no file switches a module on (G1.10). */
const MODULES_OFF = [
	MODULES_HEADER,
	"  limen github connect|disconnect|status|show|doctor …",
	"                                             [off] answer @limen mentions on GitHub pull requests",
	// R-205: group land makes the job of a group's final result, before its close.
	"  limen group start|status|share|stop|land|close …",
	"                                             [off] several agents on one ticket",
	"  limen picture build|serve …",
	"      [off] the architecture map check and the job activity feed",
	"  limen workspace init",
	"      [off] a folder outside Git with several Git repositories; each job works in one (--repo)",
	// R-200 Decision 11, R-202 (4(a) 1): Limen files a question's reports and judgment, so the line says what it gives.
	"  limen research submit …                    [off] questions answered from the sources they name",
];
/** The module lines in a project whose limits file switches the group module on and no other. */
const MODULES_GROUP_ON = [
	MODULES_HEADER,
	"  limen github connect|disconnect|status|show|doctor …",
	"                                             [off] answer @limen mentions on GitHub pull requests",
	"  limen group start|status|share|stop|land|close …",
	"                                             [on] several agents on one ticket",
	"  limen picture build|serve …",
	"      [off] the architecture map check and the job activity feed",
	"  limen workspace init",
	"      [off] a folder outside Git with several Git repositories; each job works in one (--repo)",
	"  limen research submit …                    [off] questions answered from the sources they name",
];
const CLOSING = [
	"",
	"Exit codes: 0 ok · 1 refused · 2 usage · 3 transient · 4 environment · 5 internal.",
	"The last output line is JSON {class, code, next, ids?}.",
];
// T-19, R-185: land's summary is the owner's wording, and --yes went with the question it skipped.
const LAND = [
	"limen land <job> [--onto <branch>] [--keep-open] [--note <text>]",
	"merge a finished job; refuses until its conditions hold",
	"kind: change",
	"",
	"  <job>              the job's full id or its 8-character token",
	"  --onto <branch>    refuse unless <branch> is the checked-out branch",
	"  --keep-open        keep the ticket active, because more slices remain",
	"  --note <text>      at most 120 words the closed ticket's outcome.md ends with",
	"",
	"Example: limen land a1b2c3d4",
];
// R-098, D-098 (3): the flag that names the coordinator's sessions; R-138: the flag of the signals view.
const STATS = [
	"limen stats [--sessions <dir>] [--signals]",
	"jobs, tokens, lead time per land; --signals recurring patterns; --sessions coordinator turns",
	"kind: read",
	"",
	"  --sessions <dir>    the folder of the coordinator's Pi sessions, or a copy of it",
	"  --signals           print only the recurring patterns, each from 3 events",
	"",
	"Example: limen stats --sessions ../coordinator-sessions",
];

test("T-19: limen --help outside every project prints the general help of Change 4, each module [off], and ends with the success line", () => {
	const run = limen(["--help"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "ok", code: null, next: null });
	assert.deepEqual(outputText(run).split("\n"), [...COMMAND_LINES, ...MODULES_OFF, ...CLOSING, ""]);
});

// T-19 (5): the golden of the whole help in a project with one module on and the rest off.
test("T-19: limen --help in a project whose limits file switches the group module on marks it [on] and every other module [off]", () => {
	const run = limen(["--help"], groupOn);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [...COMMAND_LINES, ...MODULES_GROUP_ON, ...CLOSING, ""]);
});

// A-011 (a), T-19 (5): the marks are the switches every reader takes, so they come from the published copy, never from
// the checkout that a job can write.
test("T-19: limen --help in a project whose checkout switches the group module on while its published copy does not marks every module [off]", () => {
	const run = limen(["--help"], groupOnlyInCheckout);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [...COMMAND_LINES, ...MODULES_OFF, ...CLOSING, ""]);
});

// D-181 (3): a project with no copy has no switch on, and the help, which only reads, still prints there.
test("T-19: limen --help in a project with no published copy marks every module [off], though its checkout switches one on, and exits 0", () => {
	const run = limen(["--help"], unpublished);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [...COMMAND_LINES, ...MODULES_OFF, ...CLOSING, ""]);
});

// A-084: the generated section of docs/commands.md stays the same in every project, so it shows every module off.
test("A-084: the docs section of the public commands shows the modules header and every module [off]", () => {
	const lines = docsSections().public.split("\n");
	const header = lines.indexOf(MODULES_HEADER);
	assert.deepEqual(lines.slice(header, header + MODULES_OFF.length), MODULES_OFF);
});

test("T-19: limen land --help prints its usage line, its summary, its kind, one line per part and its example", () => {
	const run = limen(["land", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [...LAND, ""]);
});

test("T-19: limen stats --help prints its usage line, its summary, its kind, its flag and its example", () => {
	const run = limen(["stats", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(outputText(run).split("\n"), [...STATS, ""]);
});

// D-251 (6), R-202 Change 8: the summary says what Limen does with a question, now that it files its results.
test("T-19: limen research submit --help gives the summary that names the two reports and the judgment Limen files", () => {
	const run = limen(["research", "submit", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(
		outputText(run).split("\n")[1],
		"queue a question whose sources it names; Limen files two reports and a judgment in spec/research/",
	);
});

// R-085 Decision 1 (D-279 (1)), T-19 (2): the binding records the account and the registration the coordinator, so the
// summary says what the command lets happen, a usage criterion (z. 13).
test("T-19: limen github connect --help gives the summary of the mentions it lets reach the coordinator", () => {
	const run = limen(["github", "connect", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(
		outputText(run).split("\n")[1],
		"let @limen mentions on this project's GitHub origin reach its registered coordinator",
	);
});

// D-041 (6), R-103: the kind was left out of a command's help while read commands still wrote.
test("T-19: the help of every registry entry says its kind on the line after its summary", () => {
	const wrong = REGISTRY.filter((entry) => {
		const lines = entryHelp(entry).split("\n");
		return lines[lines.indexOf(entry.summary) + 1] !== `kind: ${entry.kind}`;
	}).map((entry) => entry.name);
	assert.deepEqual(wrong, []);
});

test("T-10: no line of the general help or of any command's help is wider than 100 characters", () => {
	const wide = [generalHelp(), ...REGISTRY.map(entryHelp)]
		.flatMap((text) => text.split("\n"))
		.filter((line) => line.length > WIDTH);
	assert.deepEqual(wide, []);
});

test("T-19: no internal command appears in limen --help", () => {
	const help = generalHelp();
	const internal = REGISTRY.filter((entry) => entry.visibility === "internal");
	assert.ok(internal.length > 0);
	for (const entry of internal) {
		const [group, sub] = entry.name.split(" ");
		const named = new RegExp(`limen ${entry.name}(?: |$)`, "m").test(help);
		const listed = help.split("\n").some((line) => line.startsWith(`  limen ${group} `) && line.includes(`|${sub}`));
		assert.deepEqual([named, listed], [false, false], entry.name);
	}
});

test("T-19: limen <name> --help exits 0 for every registry entry, internal ones included", async () => {
	const names = REGISTRY.map((entry) => entry.name);
	const statuses = await Promise.all(names.map((name) => status([...name.split(" "), "--help"])));
	assert.deepEqual(
		names.filter((_, index) => statuses[index] !== 0),
		[],
	);
});

test("T-02: the last two lines of the help come from EXIT_CODES and the keys of the final line", () => {
	const codes = Object.entries(EXIT_CODES).map(([name, code]) => `${code} ${name}`);
	const keys = FINAL_LINE_KEYS.map(({ key, optional }) => (optional ? `${key}?` : key));
	assert.deepEqual(generalHelp().split("\n").slice(-2), [
		`Exit codes: ${codes.join(" · ")}.`,
		`The last output line is JSON {${keys.join(", ")}}.`,
	]);
});

test("A-084: both registry sections of docs/commands.md equal the text the registry generates", () => {
	const docs = readFileSync(DOCS, "utf8");
	for (const [name, text] of Object.entries(docsSections())) {
		const begin = `<!-- registry:${name}:begin -->\n`;
		const end = `<!-- registry:${name}:end -->`;
		const start = docs.indexOf(begin);
		const stop = docs.indexOf(end);
		assert.ok(start >= 0 && stop > start, `docs/commands.md has no ${name} section`);
		assert.equal(docs.slice(start + begin.length, stop), text, `regenerate the ${name} section of docs/commands.md`);
	}
});

test("BAD_ARGUMENT: limen <group> alone exits 2 with the group's lines and limen <group> --help in next", () => {
	const run = limen(["ticket"]);
	assert.equal(run.status, 2, run.stderr);
	assert.deepEqual(readOutcome(run), { class: "usage", code: "BAD_ARGUMENT", next: "limen ticket --help" });
	const lines = outputText(run).split("\n");
	assert.deepEqual(lines.slice(0, 2), [
		"limen ticket: name one of its commands",
		"Tickets: files under spec/features/",
	]);
	assert.ok(
		lines.some((line) => line.startsWith('  limen ticket new "what becomes true"')),
		outputText(run),
	);
});

// D-254 (2), R-206 Change 6: a group gives one final result, so the line of --rounds says that a start adds final.
test("limen group start --help says on the line of --rounds that the start adds final last when it is missing", () => {
	const run = limen(["group", "start", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	const rounds = outputText(run)
		.split("\n")
		.find((line) => line.trimStart().startsWith("--rounds"));
	assert.equal(
		rounds?.replace(/\s+/g, " ").trim(),
		"--rounds <rounds> the rounds in order, by commas; default draft; Limen adds final",
	);
});

test("T-19: limen <group> --help prints the group's title and the lines of its public subcommands", () => {
	const run = limen(["group", "--help"]);
	assert.equal(run.status, 0, run.stderr);
	const lines = outputText(run).split("\n");
	assert.equal(lines[0], "group: several agents on one ticket");
	assert.deepEqual(
		lines.filter((line) => line.startsWith("  limen ")).map((line) => line.split(" ").slice(3, 5).join(" ")),
		["group start", "group status", "group share", "group stop", "group land", "group close"],
	);
});
