/* PL: Test narzędzia rebuild-cost.mjs na transkryptach-fiksturach zapisanych w katalogu tymczasowym, nigdy na
   prawdziwych transkryptach Claude Code; jeden test sprawdza jeden mechanizm (T-29). Pokrywa: id wiadomości liczone
   raz w pliku i między plikami, linie sidechain transkryptu głównego, wagi i zapis cache bez podziału TTL, okno po
   pierwszym wywołaniu API przebiegu, role z `effort` i rolę `unknown` bez meta.json, statystyki roli, podział kosztu
   i grupy treści implementera (Bash według polecenia, odczyt zapisanego wyniku pod grupą jego wywołania), linie
   nieznanego kształtu, raport, `--out`, domyślny folder oraz wyjścia z kodem 2. Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-rebuild-cost.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { measure, render } from "./rebuild-cost.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const TOOL = resolve(import.meta.dirname, "rebuild-cost.mjs");
const work = mkdtempSync(join(tmpdir(), "rebuild-cost-"));
after(() => rmSync(work, { recursive: true, force: true }));

const T0 = Date.parse("2026-12-04T10:00:00.000Z");
const MINUTE = 60_000;
const stamp = (minute) => new Date(T0 + minute * MINUTE).toISOString();

let serial = 0;
const nextId = (prefix) => {
	serial += 1;
	return `${prefix}_${serial}`;
};

/** A call's `usage`: `write5m` and `write1h` form the `cache_creation` split, which `split: false` leaves out. */
function usage({ input = 0, output = 0, read = 0, write5m = 0, write1h = 0, split = true }) {
	const value = {
		input_tokens: input,
		output_tokens: output,
		cache_read_input_tokens: read,
		cache_creation_input_tokens: write5m + write1h,
	};
	if (split) {
		value.cache_creation = { ephemeral_5m_input_tokens: write5m, ephemeral_1h_input_tokens: write1h };
	}
	return value;
}

/** The line of one API call; a subagent's lines carry `isSidechain: true`, as Claude Code writes them. */
function call({ id = nextId("msg"), minute = 0, tokens = {}, content = [{ type: "text", text: "ok" }], side = false }) {
	return {
		type: "assistant",
		isSidechain: side,
		timestamp: stamp(minute),
		message: { id, role: "assistant", content, usage: usage(tokens) },
	};
}

const agentCall = (options) => call({ ...options, side: true });
const toolUse = (id, name, input = {}) => ({ type: "tool_use", id, name, input });
const read = (id, path) => toolUse(id, "Read", { file_path: path.startsWith("/") ? path : join(ROOT, path) });

/** The `user` line with the result of tool call `id`. */
function result(id, content, side = false) {
	return {
		type: "user",
		isSidechain: side,
		timestamp: stamp(0),
		message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content }] },
	};
}

function writeLines(path, lines) {
	mkdirSync(dirname(path), { recursive: true });
	const text = lines.map((line) => (typeof line === "string" ? line : JSON.stringify(line))).join("\n");
	writeFileSync(path, `${text}\n`);
}

const project = () => mkdtempSync(join(work, "project-"));
const mainSession = (dir, session, lines) => writeLines(join(dir, `${session}.jsonl`), lines);

/** A subagent run of `session`, with its `meta.json` unless `meta` is undefined. */
function subagent(dir, session, agent, meta, lines) {
	const folder = join(dir, session, "subagents");
	writeLines(join(folder, `${agent}.jsonl`), lines);
	if (meta !== undefined) {
		writeFileSync(join(folder, `${agent}.meta.json`), JSON.stringify(meta));
	}
}

const implementer = (dir, lines) => subagent(dir, "s1", "agent-impl", { agentType: "rebuild-implementer" }, lines);

function near(actual, expected) {
	assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
}

const tool = (args, env = process.env) => spawnSync(process.execPath, [TOOL, ...args], { encoding: "utf8", env });

test("a message id on several lines counts once", () => {
	const dir = project();
	const line = (block) => call({ id: "msg_one", tokens: { input: 100 }, content: [block] });
	mainSession(dir, "s1", [line({ type: "thinking", thinking: "…" }), line(toolUse("t1", "Bash")), result("t1", "x")]);
	const report = measure(dir);
	near(report.total, 100);
	assert.equal(report.roles[0].meanCalls, 1);
});

test("a sidechain line of a main transcript counts for no one", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 100 } }), call({ tokens: { input: 1000 }, side: true })]);
	const report = measure(dir);
	assert.deepEqual(
		report.roles.map(({ role, cost }) => [role, cost]),
		[["main", 100]],
	);
});

test("a message id in two transcripts counts once, for the run that ends first", () => {
	const dir = project();
	const shared = call({ id: "msg_shared", minute: 0, tokens: { input: 100 } });
	// The copy sorts first by name, so only the order by first and last call gives the original its call.
	mainSession(dir, "b-original", [shared]);
	mainSession(dir, "a-copy", [shared, call({ minute: 5, tokens: { input: 10 } })]);
	const report = measure(dir);
	near(report.total, 110);
	assert.equal(report.mainSessions, 2);
});

test("the weights are input 1, output 5, cache read 0.05, cache write 1.25 at 5 minutes and 2 at 1 hour", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 1000, output: 200, read: 10000, write5m: 1000, write1h: 2000 } })]);
	near(measure(dir).total, 1000 + 1000 + 500 + 1250 + 4000);
});

test("a cache write without its 5-minute and 1-hour split counts at the 5-minute weight", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { write5m: 400, split: false } })]);
	near(measure(dir).total, 500);
});

test("a run counts when its first API call is at or after --since and before --until", () => {
	const dir = project();
	mainSession(dir, "early", [
		call({ minute: 0, tokens: { input: 1 } }),
		call({ minute: 90, tokens: { input: 10000 } }),
	]);
	mainSession(dir, "at-since", [call({ minute: 60, tokens: { input: 10 } })]);
	mainSession(dir, "inside", [call({ minute: 90, tokens: { input: 100 } })]);
	mainSession(dir, "at-until", [call({ minute: 120, tokens: { input: 1000 } })]);
	const report = measure(dir, { since: T0 + 60 * MINUTE, until: T0 + 120 * MINUTE });
	near(report.total, 110);
	assert.equal(report.mainSessions, 2);
});

test("the main sessions count as main and each subagent run under its agentType with its effort, - when none", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 100 } })]);
	subagent(dir, "s1", "agent-a", { agentType: "rebuild-implementer", description: "R-160" }, [
		agentCall({ tokens: { input: 1000 } }),
	]);
	subagent(dir, "s1", "agent-b", { agentType: "rebuild-reviewer", effort: "high" }, [
		agentCall({ tokens: { input: 10 } }),
	]);
	const report = measure(dir);
	assert.deepEqual(
		report.roles.map(({ role, effort, cost }) => [role, effort, cost]),
		[
			["rebuild-implementer", "-", 1000],
			["main", "-", 100],
			["rebuild-reviewer", "high", 10],
		],
	);
	assert.deepEqual([report.mainSessions, report.subagentRuns], [1, 2]);
});

test("a subagent run without its meta.json counts under the role unknown", () => {
	const dir = project();
	subagent(dir, "s1", "agent-a", undefined, [agentCall({ tokens: { input: 10 } })]);
	assert.deepEqual(
		measure(dir).roles.map(({ role, effort }) => [role, effort]),
		[["unknown", "-"]],
	);
});

test("a role's row gives its share, runs, mean cost a run, mean calls and median peak context", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 100 } })]);
	mainSession(dir, "s2", [call({ tokens: { input: 20, read: 200, write5m: 80 } }), call({ tokens: { input: 10 } })]);
	mainSession(dir, "s3", [
		call({ tokens: { input: 200 } }),
		call({ tokens: { output: 2 } }),
		call({ tokens: { input: 50 } }),
	]);
	subagent(dir, "s1", "agent-a", { agentType: "rebuild-reviewer" }, [agentCall({ tokens: { input: 500 } })]);
	const main = measure(dir).roles.find(({ role }) => role === "main");
	near(main.share, 0.5);
	assert.equal(main.runs, 3);
	near(main.meanCost, 500 / 3);
	assert.equal(main.meanCalls, 2);
	assert.equal(main.medianPeak, 200);
});

test("the implementer's cost splits into cache reads, cache writes, input and output", () => {
	const dir = project();
	implementer(dir, [agentCall({ tokens: { input: 100, output: 20, read: 2000, write5m: 80, write1h: 50 } })]);
	const { classes } = measure(dir).implementer;
	near(classes.cacheRead, 100);
	near(classes.cacheWrite, 200);
	near(classes.input, 100);
	near(classes.output, 100);
});

/** An implementer run with one tool result of each kind of group. */
function groupedRun(dir) {
	implementer(dir, [
		agentCall({ id: "m1", content: [read("t1", "adrian-rebuild/taste.md")] }),
		result("t1", "a".repeat(400), true),
		agentCall({ id: "m2", content: [read("t2", "adrian-rebuild/R-160-some-slug/ticket.md")] }),
		agentCall({ id: "m2", content: [read("t3", "adrian-rebuild/R-161-other-slug/ticket.md")] }),
		result("t2", "b".repeat(40), true),
		result("t3", [{ type: "text", text: "c".repeat(80) }], true),
		agentCall({ content: [read("t4", "src/job/job.ts")] }),
		result("t4", "d".repeat(8), true),
		agentCall({ content: [read("t5", "package.json")] }),
		result("t5", "e".repeat(4), true),
		agentCall({ content: [read("t6", "/elsewhere/notes.txt")] }),
		result("t6", "f".repeat(12), true),
		agentCall({ content: [toolUse("t7", "Bash", { command: "ls" })] }),
		result("t7", "g".repeat(16), true),
		agentCall({ content: [toolUse("t8", "Grep", { pattern: "x" })] }),
		result("t8", "h".repeat(20), true),
		agentCall({ tokens: { write5m: 100 } }),
	]);
}

test("the implementer's tool results group by Read path in adrian-rebuild/ with R-*, by top folder, and by tool", () => {
	const dir = project();
	groupedRun(dir);
	const groups = Object.fromEntries(
		measure(dir).implementer.groups.map(({ name, tokens, results }) => [name, [tokens, results]]),
	);
	assert.deepEqual(groups, {
		"Read adrian-rebuild/taste.md": [100, 1],
		"Read adrian-rebuild/R-*/ticket.md": [30, 2],
		"Read src/": [2, 1],
		"Read ./": [1, 1],
		"Read (outside the repository)": [3, 1],
		"Bash ls": [4, 1],
		Grep: [5, 1],
	});
});

test("the implementer's Bash results group by command: node --test, a tool of tools/, grep, the file readers, git's and npm's subcommand", () => {
	const dir = project();
	const commands = [
		"node --test test/job/synthesis.test.ts",
		"node --test test/cli/land.test.ts",
		"node adrian-rebuild/tools/check.mjs",
		"git grep -n x -- src",
		"grep -rn x src",
		"sed -n 1,20p src/quote.ts",
		"cat src/quote.ts",
		"git diff --stat",
		"npx tsc --noEmit",
		"npm run check",
		"node bin/limen status",
		"wc -l src/quote.ts",
	];
	implementer(dir, [
		...commands.flatMap((command, index) => [
			agentCall({ content: [toolUse(`b${index}`, "Bash", { command })] }),
			result(`b${index}`, "x".repeat(4), true),
		]),
		agentCall({ content: [toolUse("b-none", "Bash")] }),
		result("b-none", "x".repeat(4), true),
		agentCall({}),
	]);
	const groups = Object.fromEntries(measure(dir).implementer.groups.map(({ name, results }) => [name, results]));
	assert.deepEqual(groups, {
		"Bash node --test": 2,
		"Bash tools/check.mjs": 1,
		"Bash grep": 2,
		"Bash sed/cat/head/tail": 2,
		"Bash git diff": 1,
		"Bash npx tsc": 1,
		"Bash npm run": 1,
		"Bash node bin/limen": 1,
		"Bash wc": 1,
		"Bash (no command)": 1,
	});
});

/** The group of each Bash command of an implementer run, with its count of results. */
function bashGroups(commands) {
	const dir = project();
	implementer(dir, [
		...commands.flatMap((command, index) => [
			agentCall({ content: [toolUse(`c${index}`, "Bash", { command })] }),
			result(`c${index}`, "x".repeat(4), true),
		]),
		agentCall({}),
	]);
	return Object.fromEntries(measure(dir).implementer.groups.map(({ name, results }) => [name, results]));
}

test("a Bash command's leading cd, variable assignments and timeout are passed over to the command it runs", () => {
	assert.deepEqual(
		bashGroups([
			"cd limen && node --test test/quote.test.ts",
			"S=scratchpad; cat $S/notes.txt",
			"F=x.txt A=1 sed -n 1,5p $F",
			"timeout 600 node --test test/cli/land.test.ts",
		]),
		{ "Bash node --test": 2, "Bash sed/cat/head/tail": 2 },
	);
});

test("a group shows a path outside the repository by its last part, quoted or not, from / or from ~", () => {
	assert.deepEqual(
		bashGroups([
			"/usr/bin/git status",
			"node /home/someone/scripts/peaks.mjs",
			'node "/home/someone/scripts/quoted.mjs"',
			"node ~/scripts/tilde.mjs",
			"'/home/someone/bin/tool' --flag",
		]),
		{
			"Bash git status": 1,
			"Bash node peaks.mjs": 1,
			"Bash node quoted.mjs": 1,
			"Bash node tilde.mjs": 1,
			"Bash tool": 1,
		},
	);
});

test("a Read of a result Claude Code saved to a file counts under the group of the call that made it, read back", () => {
	const dir = project();
	const saved = "/home/someone/.claude/projects/p/s1/tool-results/b0abc.txt";
	implementer(dir, [
		agentCall({ content: [toolUse("t1", "Bash", { command: "node --test test/cli/land.test.ts" })] }),
		result("t1", `Output too large (90KB). Full output saved to: ${saved}\n\nPreview (first 2KB):\nok`, true),
		agentCall({ content: [read("t2", saved)] }),
		result("t2", "y".repeat(400), true),
		agentCall({ content: [read("t3", "/home/someone/other.txt")] }),
		result("t3", "z".repeat(4), true),
		agentCall({}),
	]);
	const groups = Object.fromEntries(measure(dir).implementer.groups.map(({ name, tokens }) => [name, tokens]));
	assert.deepEqual(Object.keys(groups).sort(), [
		"Bash node --test",
		"Bash node --test (read back)",
		"Read (outside the repository)",
	]);
	near(groups["Bash node --test (read back)"], 100);
});

test("a tool result costs its tokens once at its run's mean write weight and 0.05 on each later call", () => {
	const dir = project();
	// Mean write weight (100 × 1.25 + 100 × 2) / 200 = 1.625; the call after a result writes it, every later one reads it.
	implementer(dir, [
		agentCall({ tokens: { write5m: 100 }, content: [toolUse("t1", "Bash")] }),
		result("t1", "a".repeat(400), true),
		agentCall({ tokens: { write1h: 100 }, content: [toolUse("t2", "Grep")] }),
		result("t2", "b".repeat(160), true),
		agentCall({ content: [toolUse("t3", "Glob")] }),
		result("t3", "c".repeat(32), true),
		agentCall({ content: [toolUse("t4", "Write")] }),
		result("t4", "d".repeat(40), true),
	]);
	const costs = Object.fromEntries(measure(dir).implementer.groups.map(({ name, cost }) => [name, cost]));
	near(costs["Bash (no command)"], 100 * (1.625 + 0.05 * 2));
	near(costs.Grep, 40 * (1.625 + 0.05));
	near(costs.Glob, 8 * 1.625);
	near(costs.Write, 0);
});

test("the shares of the implementer's content groups sum to 100 %", () => {
	const dir = project();
	groupedRun(dir);
	near(
		measure(dir).implementer.groups.reduce((sum, { share }) => sum + share, 0),
		1,
	);
});

test("a line of unknown shape is skipped and counted, and a line of another known type is not", () => {
	const dir = project();
	mainSession(dir, "s1", [
		call({ tokens: { input: 100 } }),
		{ type: "assistant", timestamp: stamp(1), message: { id: "msg_no_usage", content: [] } },
		"[1,2]",
		{ no: "type" },
		{ type: "summary", summary: "a known line the tool does not need" },
	]);
	const report = measure(dir);
	assert.equal(report.unknownLines, 3);
	near(report.total, 100);
});

test("the report names the window, the run counts, the total and a row per role", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ minute: 10, tokens: { input: 1000 } })]);
	implementer(dir, [agentCall({ minute: 11, tokens: { input: 2000 } })]);
	subagent(dir, "s1", "agent-b", { agentType: "rebuild-reviewer", effort: "high" }, [
		agentCall({ minute: 12, tokens: { input: 500 } }),
	]);
	const text = render(measure(dir, { since: T0, until: T0 + 60 * MINUTE }));
	assert.match(
		text,
		/^Window: runs whose first API call is at or after 2026-12-04T10:00:00\.000Z and before 2026-12-04T11:00:00\.000Z$/m,
	);
	assert.match(
		text,
		/^Runs: main sessions 1, subagent runs 2 \(3 transcripts read, 0 lines of unknown shape skipped\)$/m,
	);
	assert.match(text, /^Total: 0\.0 M token-equivalents \(3,500\)$/m);
	assert.match(text, /^rebuild-implementer +- +57\.1 % +1 /m);
	assert.match(text, /^main +- +28\.6 % +1 /m);
	assert.match(text, /^rebuild-reviewer +high +14\.3 % +1 /m);
});

test("the report splits the implementer's cost by class and lists its top 15 content groups with the rest summed", () => {
	const dir = project();
	const lines = [];
	for (let index = 1; index <= 17; index += 1) {
		lines.push(agentCall({ content: [toolUse(`t${index}`, `Tool${index}`)] }));
		lines.push(result(`t${index}`, "x".repeat((18 - index) * 40), true));
	}
	implementer(dir, [...lines, agentCall({ tokens: { input: 300, output: 20 } })]);
	const text = render(measure(dir));
	assert.match(
		text,
		/^rebuild-implementer cost by class: cache reads 0\.0 %, cache writes 0\.0 %, input 75\.0 %, output 25\.0 %$/m,
	);
	assert.match(text, /top 15 of 17 groups/);
	assert.match(text, /^Tool15 /m);
	assert.doesNotMatch(text, /^Tool16 /m);
	assert.match(text, /^Other 2 groups +\d+\.\d % +30 +2 +15$/m);
});

test("--out writes the printed report to the file, with no temporary file left", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 100 } })]);
	const out = join(work, "out", "report.txt");
	const run = tool(["--dir", dir, "--out", out]);
	assert.equal(run.status, 0, run.stderr);
	assert.equal(readFileSync(out, "utf8"), render(measure(dir)));
	assert.ok(run.stdout.startsWith(render(measure(dir))), run.stdout);
	assert.deepEqual(readdirSync(dirname(out)), ["report.txt"]);
});

test("without --dir the tool reads ~/.claude/projects/ and the repository path with each / as -", () => {
	const home = mkdtempSync(join(work, "home-"));
	mainSession(join(home, ".claude", "projects", ROOT.replaceAll("/", "-")), "s1", [call({ tokens: { input: 100 } })]);
	const run = tool([], { ...process.env, HOME: home });
	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stdout, /^Runs: main sessions 1, /m);
});

test("a missing folder exits 2 naming it", () => {
	const missing = join(work, "no-such-folder");
	const run = tool(["--dir", missing]);
	assert.equal(run.status, 2, run.stderr);
	assert.ok(run.stderr.includes(missing), run.stderr);
});

test("a line that is not JSON exits 2 naming its file and line", () => {
	const dir = project();
	mainSession(dir, "s1", [call({ tokens: { input: 100 } }), "{broken"]);
	const run = tool(["--dir", dir]);
	assert.equal(run.status, 2, run.stderr);
	assert.ok(run.stderr.includes(`${join(dir, "s1.jsonl")}:2`), run.stderr);
});

test("an unknown flag exits 2 naming it", () => {
	const run = tool(["--dir", project(), "--bogus"]);
	assert.equal(run.status, 2, run.stderr);
	assert.match(run.stderr, /--bogus/);
});

test("a --since that is no ISO time with a zone exits 2 naming it", () => {
	const run = tool(["--dir", project(), "--since", "2026-12-04T20:31"]);
	assert.equal(run.status, 2, run.stderr);
	assert.match(run.stderr, /--since 2026-12-04T20:31/);
});
