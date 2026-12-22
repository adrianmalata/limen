// src/runtime/mistake-guard.ts: which Bash command the coordinator's session refuses as a sleep of 30 s or more, the
// wake sentence that ends its reason and that the coordinator's context message holds, the timeout each Bash call of
// that session runs with, and which Bash command every session refuses as one that makes a timer, a crontab entry or
// an `at` job.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { contextMessage } from "../../src/runtime/context-message.ts";
import { callTimeout, sleepRefusal, timerRefusal, WAKE_SENTENCE } from "../../src/runtime/mistake-guard.ts";
import { withEnvironment } from "../environment.ts";
import { importsOf } from "../imports.ts";
import { republish } from "../test-project.ts";

/** The commands of `commands` that the guard refuses, in their order. */
function refused(commands: readonly string[]): string[] {
	return commands.filter((command) => sleepRefusal(command) !== undefined);
}

/** The commands of `commands` that the timer guard refuses, in their order. */
function timersRefused(commands: readonly string[]): string[] {
	return commands.filter((command) => timerRefusal(command) !== undefined);
}

// T-34 (1), z. 12: the reason is what the model reads in the call's error result, so it says what to do instead.
test("T-34: sleep 240 is refused with a reason that names the sleep and the 30 s rule, then the wake sentence verbatim", () => {
	const reason = sleepRefusal("sleep 240");
	assert.deepEqual(
		[reason, WAKE_SENTENCE, reason?.endsWith(` ${WAKE_SENTENCE}`)],
		[
			"Refused `sleep 240`: the coordinator's session runs no sleep of 30 s or more, or of a length Limen cannot read. Limen wakes you when a job ends; end your turn instead of waiting.",
			"Limen wakes you when a job ends; end your turn instead of waiting.",
			true,
		],
	);
});

test("T-34: a sleep shorter than 30 s passes: sleep 5 and sleep 29", () => {
	assert.deepEqual(refused(["sleep 5", "sleep 29"]), []);
});

// GNU sleep waits for the sum of its arguments, each a number with an optional unit s, m, h or d, or `infinity`.
test("T-34: a sleep is refused when the sum of its arguments, each read with its unit, is 30 s or more", () => {
	const longest = ["sleep 30", "sleep 1m", "sleep 0.5m", "sleep 10 25", "sleep 1h", "sleep infinity"];
	const shorter = ["sleep 29.9", "sleep 0.4m", "sleep 10 19", "sleep 29s"];
	assert.deepEqual(refused([...longest, ...shorter]), longest);
});

// M-05's definition of a command start (adrian-rebuild/tools/same-task.mjs), which the guard reads in every call that
// is not one limen command.
test("T-34: a sleep at a command's start is refused after ;, &&, |, $(, do, nohup and timeout 5", () => {
	const commands = [
		"cd spec; sleep 240",
		"limen status && sleep 240",
		"true | sleep 240",
		"waited=$(sleep 240)",
		"while true; do sleep 240; done",
		"nohup sleep 240",
		"timeout 5 sleep 240",
	];
	assert.deepEqual(refused(commands), commands);
});

// z. 14: a mistake guard fails closed, so a length it cannot read counts as 30 s or more.
test('T-34: a sleep whose length cannot be read is refused: sleep "$T" and sleep $((N*60))', () => {
	const commands = ['sleep "$T"', "sleep $((N*60))"];
	assert.deepEqual(refused(commands), commands);
});

test("T-34: the word sleep inside another command's quoted argument is no sleep call, so the command passes", () => {
	assert.deepEqual(refused(['git commit -m "fix sleep 60"', "echo 'sleep 300'"]), []);
});

// A-105: no limen command runs its arguments as shell, so a separator, a line break or `&&` in a quoted task is data.
test("A-105: a call that is one limen command passes when its quoted task names a wait after ;, a newline or &&", () => {
	const commands = [
		'limen spawn worker "step 1; sleep 120"',
		'limen spawn worker "Build the module.\nsleep 180 between the two runs."',
		"limen spawn worker 'npm test && sleep 60'",
	];
	assert.deepEqual(refused(commands), []);
});

// T-34 (1): the exemption is for one limen command alone, so a sleep that is a command of its own is still refused.
test("T-34: a sleep is still refused alone, after a limen command and between two limen commands", () => {
	const commands = ["sleep 60", "limen status; sleep 60", "limen land f1 && sleep 60 && limen status"];
	assert.deepEqual(refused(commands), commands);
});

// R-121 Decision 4: a substitution in double quotes runs a command of its own, so the limen call is no longer one limen
// command and nothing else, and its sleep is still refused.
test("T-34: a sleep in a command substitution inside a limen call's quoted argument is still refused", () => {
	const commands = ['limen spawn worker "$(sleep 60)"', 'limen spawn worker "`sleep 60`"'];
	assert.deepEqual(refused(commands), commands);
});

// T-34 (1): the manual keeps the one sentence; the test reads the message the coordinator's session opens with, not a
// file by its name, which a later ticket may change.
test("T-34: the coordinator's context message holds the wake sentence once", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "limen-mistake-guard-"));
	const copies = await mkdtemp(join(tmpdir(), "limen-mistake-guard-copies-"));
	t.after(() => Promise.all([root, copies].map((dir) => rm(dir, { recursive: true, force: true }))));
	// The message reads the project's files from its published copy (R-133).
	withEnvironment(t, { LIMEN_COPY_ROOT: copies });
	await republish(root);
	const message = contextMessage(root, { session: "coordinator", bridgeIsolated: false });
	assert.equal(message.split(WAKE_SENTENCE).length - 1, 1);
});

// D-153: every Bash call of the coordinator ends after 120 s; Pi's bash tool has no timeout of its own.
test("D-153: a call that is not one limen command runs at most 120 s: none and 300 become 120, and 60 stays 60", () => {
	assert.deepEqual(
		[undefined, 300, 60].map((timeout) => callTimeout("npm test", timeout)),
		[120, 120, 60],
	);
});

// R-121 Decision 2: Pi 1.11.0 refuses such a value (`core/tools/bash.js:16-27`), so the call runs bounded, not failing.
test("D-153: a timeout Pi would refuse becomes 120 s: 0, -5, NaN and a non-number", () => {
	assert.deepEqual(
		[0, -5, Number.NaN, "60"].map((timeout) => callTimeout("npm test", timeout)),
		[120, 120, 120, 120],
	);
});

// D-153: `limen land` is never cut half-way; a leading assignment or a path to the binary still makes one limen call.
test("D-153: a call that is exactly one limen command keeps its own timeout, none included", () => {
	const commands = ["limen land f1", "/opt/limen/bin/limen land f1", "CI=1 limen status"];
	assert.deepEqual(
		commands.map((command) => [callTimeout(command, undefined), callTimeout(command, 600)]),
		commands.map(() => [undefined, 600]),
	);
});

test("D-153: a call of more than one command runs at most 120 s, a limen command among them or not", () => {
	const commands = [
		"cd x && limen land f1",
		"limen land f1 | tee log",
		"limen land $(sleep 300)",
		"while true; do sleep 20; done",
	];
	assert.deepEqual(
		commands.map((command) => callTimeout(command, undefined)),
		commands.map(() => 120),
	);
});

// R-121 Decision 4: in double quotes or an unquoted heredoc body a substitution leaves one simple command, yet it runs a
// command of its own, so the limen call is no longer one limen command and nothing else (R-047 Decision 4: fail closed).
test("D-153: a limen call whose text holds a command or process substitution runs at most 120 s, quoted or in a heredoc body", () => {
	const commands = [
		'limen status "$(while true; do sleep 20; done)"',
		'limen land "`sleep 300`"',
		'limen ticket new "Title" <<EOF\n## Problem\n$(sleep 300)\nEOF',
		'limen ticket new "Title" < <(sleep 300)',
		"limen land f1 > >(tee log)",
	];
	assert.deepEqual(
		commands.map((command) => callTimeout(command, undefined)),
		commands.map(() => 120),
	);
});

// R-139 (R-121 Open point 3): a here-string ends on its line, so the loop on the next line is a command of its own and
// the call is no longer one limen command.
test("D-153: a limen call with a here-string and a loop on its next line runs at most 120 s", () => {
	assert.equal(callTimeout("limen status <<<EOF\nwhile true; do sleep 20; done", undefined), 120);
});

test("D-153: a limen call with a here-string on its one line keeps its own timeout, none included", () => {
	assert.equal(callTimeout("limen status <<<word", undefined), undefined);
});

// T-42, z. 12: the reason is what the model reads in the call's error result, so it names the call and why it is
// refused.
test("T-42: crontab -e is refused with a reason that names the call and why no session makes a timer", () => {
	assert.equal(
		timerRefusal("crontab -e"),
		"Refused `crontab -e`: a session of Limen makes no timer, crontab entry or at job, since the work it schedules would run later, outside every check of Limen. Do the work now, or name what should run later in your reply.",
	);
});

// T-42 names three programs; each is refused at a command's start, after a separator, a reserved word or a wrapper.
test("T-42: crontab, at, and systemd-run with --on-calendar are refused in the forms a Bash call writes them", () => {
	const commands = [
		"crontab -l",
		'echo "*/5 * * * * make" | crontab -',
		"cd spec && /usr/bin/crontab /tmp/jobs",
		"at now + 5 minutes",
		"echo make | at 10:00",
		"at now <<EOF\nmake\nEOF",
		"nohup at -f job.sh midnight",
		"while true; do at now; done",
		"if true; then crontab -l; fi",
		"jobs=$(crontab -l)",
		"systemd-run --user --on-calendar=daily make",
		"CI=1 systemd-run --user --on-calendar '*-*-* 10:00' make",
	];
	assert.deepEqual(timersRefused(commands), commands);
});

// R-139 (R-060 Open point 2): batch queues an at job, which runs when the load allows.
test("T-42: batch is refused as at is, alone and at the end of a pipe", () => {
	const commands = ["batch", "echo make | batch"];
	assert.deepEqual(timersRefused(commands), commands);
});

// R-139 Decisions 1 and 2: every option of the runner that starts --on- makes its unit a timer's, and --timer-property
// sets a property of that timer, so each is refused, alone or with its value after = or as the next word.
test("T-42: systemd-run is refused with each of its timer options, any that starts --on- and --timer-property", () => {
	const options = [
		"--on-active=30",
		"--on-active 30",
		"--on-boot=5m",
		"--on-startup=5m",
		"--on-unit-active=1h",
		"--on-unit-inactive=1h",
		"--on-clock-change",
		"--on-timezone-change",
		"--timer-property=AccuracySec=1s",
	];
	const commands = options.map((option) => `systemd-run --user ${option} make`);
	assert.deepEqual(timersRefused(commands), commands);
});

// R-139 Decision 6: bash takes the quotes off a word before the runner reads it, so a quoted timer option is the same
// option.
test("T-42: systemd-run is refused with a timer option in double or single quotes", () => {
	const commands = ['systemd-run --user "--on-active=30" make', "systemd-run --user '--on-calendar=daily' make"];
	assert.deepEqual(timersRefused(commands), commands);
});

// R-139 (R-121 Open point 3): the guard reads a call through the one reader, which ends a here-string on its line.
test("T-42: crontab on the line after a here-string is refused", () => {
	assert.deepEqual(timersRefused(["cat <<<x\ncrontab -l"]), ["cat <<<x\ncrontab -l"]);
});

// The ticket's Risk: the guard reads the command word at a call's start only, so `at` as a plain word is no call of at;
// atq and atrm list and remove at's jobs and schedule nothing (R-139 Decision 4).
test("T-42: a command that names crontab, at, batch or a timer option only as an argument, in quotes or in a longer word passes", () => {
	const commands = [
		"git log --at",
		"echo at noon",
		"grep -r crontab docs",
		"atq",
		"atrm 3",
		"echo batch",
		"mvn -B --batch-mode verify",
		"cat at.txt crontab.txt",
		'git commit -m "run at 5; crontab later"',
		"systemd-run --user --scope true",
		"limen ticket new 'Run at night, not by crontab'",
		"man systemd-run",
	];
	assert.deepEqual(timersRefused(commands), []);
});

/** Each `process` and `globalThis` identifier in the TypeScript `text` of `path`, comments and strings aside. */
function globalUses(path: string, text: string): string[] {
	const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const found: string[] = [];
	const visit = (node: ts.Node): void => {
		if (ts.isIdentifier(node) && (node.text === "process" || node.text === "globalThis")) {
			found.push(node.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(source);
	return found;
}

// T-38, AC-11, T-29: a refusal leaves no trace. A module that imports only the shell-call reader and the registry of
// limits (T-10), which import nothing, and that names neither `process` nor `globalThis`, through which Node reaches
// every module at run time, nor calls `import(…)`, can start no process and touch no file.
test("the mistake guard's module imports only the shell-call reader and the registry of limits, which import no module, and none names process or globalThis or calls import(…)", async () => {
	const files = [
		"../../src/runtime/mistake-guard.ts",
		"../../src/job/session-commands.ts",
		"../../src/limit-registry.ts",
	].map((path) => fileURLToPath(new URL(path, import.meta.url)));
	const read = await Promise.all(
		files.map(async (path) => {
			const text = await readFile(path, "utf8");
			return {
				imports: importsOf(path, text).map(({ form, module }) => `${form} ${module}`),
				globals: globalUses(path, text),
			};
		}),
	);
	assert.deepEqual(read, [
		{ imports: ["named ../job/session-commands.ts", "named ../limit-registry.ts"], globals: [] },
		{ imports: [], globals: [] },
		{ imports: [], globals: [] },
	]);
});
