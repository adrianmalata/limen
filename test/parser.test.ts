// The shared parser: every argument error is a usage error with the command's usage line, and the rules of a word.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { LimenError } from "../src/outcome.ts";
import { type Command, limenCommand, parse, usage } from "../src/parser.ts";
import { outputText, readOutcome } from "./final-line.ts";
import { snapshot } from "./snapshot.ts";
import { limen as inProject, LIMEN, testProject } from "./test-project.ts";

// A parse error happens before any command reads a project, so a folder outside every repository serves.
const outside = mkdtempSync(join(tmpdir(), "limen-parser-"));
after(() => rmSync(outside, { recursive: true, force: true }));
const LAND_USAGE = "usage: limen land <job> [--onto <branch>] [--keep-open] [--note <text>]";

function limen(args: readonly string[]) {
	const run = spawnSync(process.execPath, [LIMEN, ...args], {
		cwd: outside,
		encoding: "utf8",
		env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: outside, NODE_NO_WARNINGS: "1" },
	});
	return { stdout: run.stdout, stderr: run.stderr, status: run.status ?? 1 };
}

/** The parser's answer to `words` for `command`, or the usage error it throws. */
function refusal(command: Command, words: readonly string[]): LimenError {
	try {
		parse(command, words);
	} catch (error) {
		assert.ok(error instanceof LimenError, String(error));
		return error;
	}
	throw new Error(`${words.join(" ")} parsed`);
}

test("BAD_ARGUMENT: the parser error of an unknown flag is exactly two lines and the final line on stderr", () => {
	const run = limen(["land", "a1b2c3d4", "--ontoo", "main"]);
	assert.equal(run.status, 2, run.stderr);
	assert.equal(
		run.stderr,
		`limen land: unknown flag --ontoo\n${LAND_USAGE}\n{"class":"usage","code":"BAD_ARGUMENT","next":"limen land --help"}\n`,
	);
});

// One case per kind of error the parser finds in a command's words.
const ERRORS = {
	"a missing value": [["land", "a1b2c3d4", "--onto"], "limen land: missing the value of --onto"],
	"a missing positional": [["land"], "limen land: missing <job>"],
	"an extra positional": [["land", "a1b2c3d4", "b2c3d4e5"], 'limen land: unexpected argument "b2c3d4e5"'],
} as const;
for (const [kind, [args, first]] of Object.entries(ERRORS)) {
	test(`BAD_ARGUMENT: ${kind} exits 2 with the usage line in the message and limen land --help in next`, () => {
		const run = limen(args);
		assert.equal(run.status, 2, run.stderr);
		assert.deepEqual(readOutcome(run), { class: "usage", code: "BAD_ARGUMENT", next: "limen land --help" });
		assert.equal(outputText(run), `${first}\n${LAND_USAGE}\n`);
	});
}

const NOTE: Command = {
	name: "note",
	schema: [
		{ flag: "label", value: "label", dashValue: true, about: "a label" },
		{ flag: "tag", value: "tag", about: "a tag" },
		{ flag: "yes", about: "a switch" },
		{ positional: "text", type: "text", about: "the words" },
	],
};

test("a lone -- ends the flags, so a word after it that starts with -- is text", () => {
	const parsed = parse(NOTE, ["first", "--", "--yes", "last"]);
	assert.deepEqual([parsed.get("text"), parsed.has("yes")], ["first --yes last", false]);
});

test("a word that starts with one dash, and a lone dash, are positionals", () => {
	assert.deepEqual(parse(NOTE, ["-x", "-", "--yes"]).list("text"), ["-x", "-"]);
});

test("a separate value that starts with -- is the value of a flag that allows it, and a missing value otherwise", () => {
	assert.equal(parse(NOTE, ["--label", "--yes", "words"]).get("label"), "--yes");
	assert.equal(
		refusal(NOTE, ["--tag", "--yes", "words"]).message.split("\n")[0],
		"limen note: missing the value of --tag",
	);
});

// T-18's migration, R-085 Change 1: the table of old names left the parser at the end of the rebuild, so a former
// command is an unknown command and a former flag an unknown flag, each with no pointer to what replaced it.
test("UNKNOWN_COMMAND: the former command limen jobs exits 2, with limen --help in next", () => {
	const run = limen(["jobs"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0]],
		[2, { class: "usage", code: "UNKNOWN_COMMAND", next: "limen --help" }, 'unknown command "jobs"'],
		run.stderr,
	);
});

test("BAD_ARGUMENT: the former flag of limen spawn --role worker exits 2, with spawn's help in next", () => {
	const run = limen(["spawn", "--role", "worker", "work"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run).split("\n")[0]],
		[2, { class: "usage", code: "BAD_ARGUMENT", next: "limen spawn --help" }, "limen spawn: unknown flag --role"],
		run.stderr,
	);
});

test("BAD_ARGUMENT: the former flag of limen land --yes exits 2, with land's help in next", () => {
	const run = limen(["land", "a1b2c3d4", "--yes"]);
	assert.deepEqual(
		[run.status, readOutcome(run), outputText(run)],
		[
			2,
			{ class: "usage", code: "BAD_ARGUMENT", next: "limen land --help" },
			`limen land: unknown flag --yes\n${LAND_USAGE}\n`,
		],
		run.stderr,
	);
});

const SPAWN_LIKE: Command = {
	name: "spawn",
	schema: [
		{ positional: "task", type: "text", replacedBy: "task-file", about: "the task" },
		{ flag: "task-file", value: "file", about: "the task's file" },
	],
};
const STEER_LIKE: Command = {
	name: "steer",
	schema: [
		{ positional: "job", type: "job", replacedBy: "running", about: "the job" },
		{ flag: "running", about: "every running job" },
		{ positional: "text", type: "text", about: "the correction" },
	],
};

test("the flag that stands in for a positional takes its place, so the words go to the next positional", () => {
	const parsed = parse(STEER_LIKE, ["--running", "fix", "the", "test"]);
	assert.deepEqual([parsed.has("job"), parsed.get("text")], [false, "fix the test"]);
});

test("a final text whose flag stands in for it still takes the words, which its command then judges", () => {
	assert.equal(parse(SPAWN_LIKE, ["--task-file", "task.md", "Short", "title"]).get("task"), "Short title");
	assert.equal(parse(SPAWN_LIKE, ["--task-file", "task.md"]).has("task"), false);
});

/** A command whose flag takes a ticket number, as `status --ticket` does (R-067). */
const STATUS_LIKE: Command = {
	name: "status",
	schema: [{ flag: "ticket", value: "FNNN", type: "ticket", about: "the ticket" }],
};

test("a flag of type ticket takes a ticket number in any case and refuses any other word with the form", () => {
	assert.deepEqual(
		[
			parse(STATUS_LIKE, ["--ticket", "f012"]).get("ticket"),
			refusal(STATUS_LIKE, ["--ticket", "F12"]).message.split("\n")[0],
			usage(STATUS_LIKE),
		],
		["f012", 'limen status: --ticket takes a ticket number such as F012, not "F12"', "status [--ticket <FNNN>]"],
	);
});

test("an abbreviated usage line ends with … only when it hides a flag", () => {
	const shown: Command = {
		name: "probe",
		abbreviated: true,
		schema: [{ flag: "model", value: "model", required: true, about: "the model" }],
	};
	const hiding: Command = { ...shown, schema: [...shown.schema, { flag: "label", value: "label", about: "a label" }] };
	assert.deepEqual([usage(shown), usage(hiding)], ["probe --model <model>", "probe --model <model> …"]);
});

// `--help` asks for help only where it stands as a flag of its own: not as a flag's value, and not after `--`. D-044:
// spawn's own refusal of a reviewer with no candidate, exit 1, shows that the parser gave it the command of --prepare;
// a parser refusal exits 2. Since R-067 removed --label, --prepare is a flag that takes a value starting with `--`.
test("a --help that is the value of a flag asks for no help, so spawn runs with it as its --prepare and refuses the reviewer with no candidate itself", async (t) => {
	const p = await testProject();
	t.after(() => p.cleanup());
	const before = snapshot(p.root);
	const run = inProject(p, ["spawn", "reviewer", "F001", "--prepare", "--help"]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, run.stdout.includes("limen spawn <role>"), snapshot(p.root)],
		[1, "NO_CANDIDATE", false, before],
	);
	assert.match(outputText(run), /ticket F001 has no finished worker/);
});

test("a --help after a lone -- asks for no help, so it reads as a positional", () => {
	const run = limen(["land", "--", "--help"]);
	assert.deepEqual([run.status === 0, run.stdout.includes("limen land <job>")], [false, false]);
});

/** A command with an optional positional, a flag with a value and a switch, for the lines `Parsed` builds back. */
const PROBE: Command = {
	name: "probe run",
	schema: [
		{ positional: "group", type: "word", optional: true, about: "a group" },
		{ flag: "timeout", value: "duration", about: "a limit" },
		{ flag: "yes", about: "a switch" },
	],
};

// D-046 (5): a `next` that repeats the call is built from the words the parser read, each value as it was given.
test("commandLine builds the call back from its values, a positional that starts with -- after a lone --", () => {
	const line = parse(PROBE, ["--yes", "--timeout", "5s", "--", "--odd"]).commandLine();
	assert.equal(line, "limen probe run --timeout 5s --yes -- --odd");
	const again = parse(PROBE, line.split(" ").slice(3));
	assert.deepEqual([again.get("group"), again.get("timeout"), again.has("yes")], ["--odd", "5s", true]);
});

test("commandLine with the names it keeps builds only those parts of the call", () => {
	const values = parse(PROBE, ["g1", "--timeout", "5s", "--yes"]);
	assert.equal(values.commandLine(["group", "yes"]), "limen probe run g1 --yes");
});

test("limenCommand quotes a word with a special character so that a shell reads it back as one word", () => {
	assert.equal(
		limenCommand("ticket check", { positionals: ["it's a branch"] }),
		"limen ticket check 'it'\\''s a branch'",
	);
});
