/* PL: Pomiar kosztu pracy przebudowy z transkryptów Claude Code tego projektu (sesje główne i ich subagenci): każde
   wywołanie API liczy się raz na id wiadomości, z wagami cennika API jako przybliżeniem limitu Max (wejście 1, wyjście
   5, odczyt cache 0,05, zapis cache 1,25 przy TTL 5 minut albo 2 przy 1 godzinie). Raport podaje okno czasu (po
   pierwszym wywołaniu API przebiegu), udział, przebiegi, średni koszt, średnią liczbę wywołań i medianę szczytu
   kontekstu każdej roli (`main`, `agentType` z `effort`), a dla rebuild-implementer podział kosztu i grupy treści
   wyników narzędzi, wyniki Bash według polecenia, a odczyt zapisanego dużego wyniku pod grupą wywołania, które go
   dało; linie nieznanego kształtu pomija i liczy. Zastępuje jednorazowe skrypty sesji 79
   (evidence/cost-2026-12-04.md), żeby zmierzyć D-220 (2) i (3) tą samą metodą. Stan: działa; test
   w tools/test-rebuild-cost.mjs. */
// Usage: node adrian-rebuild/tools/rebuild-cost.mjs [--dir <folder>] [--since <ISO time>] [--until <ISO time>]
//        [--out <file>]
// Exit 0 printed; 2 a bad flag, a missing folder or a line that is not JSON; 4 a read or write failure.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { writeAtomic } from "./atomic-write.mjs";

const REPO = resolve(import.meta.dirname, "../..");
const USAGE =
	"usage: node adrian-rebuild/tools/rebuild-cost.mjs [--dir <folder>] [--since <ISO time>] [--until <ISO time>] [--out <file>]";
// The weights of `evidence/cost-2026-12-04.md`: the API price list, a proxy for how the Max limits weigh a call.
const WEIGHT = { input: 1, output: 5, read: 0.05, write5m: 1.25, write1h: 2 };
const IMPLEMENTER = "rebuild-implementer";
const TOP = 15;
// A ticket folder of the rebuild: every ticket's copy of a file is one group.
const TICKET = /^adrian-rebuild\/R-\d{3}-[^/]+\//;
// A date, or a date and time with its zone: a time without one would be read in the local zone of whoever runs it.
const ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

/** A bad flag, a missing folder or a line that is not JSON: exit 2, with the flag, folder or line named. */
class UsageError extends Error {}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const contentOf = (message) => (Array.isArray(message?.content) ? message.content : []);

/**
 * The token counts of a call's `usage`, or undefined when one is not a count. The 1-hour part of a cache write comes
 * from the `cache_creation` split, and the rest of the write is at the 5-minute TTL, the API's default.
 */
function tokensOf(usage) {
	if (!isObject(usage)) {
		return undefined;
	}
	const write1h = isObject(usage.cache_creation) ? (usage.cache_creation.ephemeral_1h_input_tokens ?? 0) : 0;
	const tokens = {
		input: usage.input_tokens,
		output: usage.output_tokens,
		read: usage.cache_read_input_tokens ?? 0,
		write5m: (usage.cache_creation_input_tokens ?? 0) - write1h,
		write1h,
	};
	return Object.values(tokens).every((count) => Number.isFinite(count) && count >= 0) ? tokens : undefined;
}

const writeCost = (tokens) => tokens.write5m * WEIGHT.write5m + tokens.write1h * WEIGHT.write1h;

/** A call's cost by class, in token-equivalents. */
const classesOf = (tokens) => ({
	cacheRead: tokens.read * WEIGHT.read,
	cacheWrite: writeCost(tokens),
	input: tokens.input * WEIGHT.input,
	output: tokens.output * WEIGHT.output,
});

/** A tool result's text: the string, or the text blocks of a list joined; an image or other block adds nothing. */
function resultText(content) {
	if (typeof content === "string") {
		return content;
	}
	return Array.isArray(content)
		? content.map((block) => (typeof block?.text === "string" ? block.text : "")).join("")
		: "";
}

/** The bytes of a tool result's text (`resultText`). */
const textBytes = (content) => Buffer.byteLength(resultText(content));

// The file readers of `plan.md` → `## Commands`, one group, since each prints a file's lines.
const FILE_READERS = new Set(["sed", "cat", "head", "tail"]);
// Commands whose second word names what they do.
const SUBCOMMANDS = new Set(["git", "npm", "npx"]);
// Claude Code's line in a result it saved to a file whole, which a later Read reads back.
const SAVED = /saved to: (\S+)/;
// A variable's assignment, which `commandWords` passes over at a command's start, as it does `timeout <limit>`.
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;

/**
 * The words of the command a Bash call runs: its first part (split at `&&`, `||`, `;` and `|`) that is not a `cd` or
 * assignments alone, with leading assignments and `timeout <limit>` passed over, so the group names the command and
 * not the folder or a variable's value.
 */
function commandWords(command) {
	for (const part of command.split(/&&|\|\||;|\|/)) {
		const words = part
			.trim()
			.split(/\s+/)
			.filter((word) => word !== "");
		while (ASSIGNMENT.test(words[0] ?? "") || (words[0] === "timeout" && words.length > 2)) {
			words.splice(0, words[0] === "timeout" ? 2 : 1);
		}
		if (words.length > 0 && words[0] !== "cd") {
			return words;
		}
	}
	return [];
}

/**
 * A word as a group names it, its quotes taken off: a path from `/` or `~` by its last part, so no group names a home
 * folder or a seat path.
 */
function groupWord(word) {
	const bare = word.replace(/^["']|["']$/g, "");
	return bare.startsWith("/") || bare.startsWith("~") ? bare.slice(bare.lastIndexOf("/") + 1) : bare;
}

/**
 * The group of a Bash result by its command's first words (evidence/cost-2026-12-09.md → Reading 2): `node --test`,
 * a tool of `adrian-rebuild/tools/` by its name, `grep` and `git grep` as one, the file readers as one, git's, npm's
 * and npx's subcommand, `node` with its script, else the first word.
 */
function bashGroup(command) {
	const [rawFirst, rawSecond = ""] = typeof command === "string" ? commandWords(command) : [];
	if (rawFirst === undefined) {
		return "Bash (no command)";
	}
	const first = groupWord(rawFirst);
	const second = groupWord(rawSecond);
	if (first === "grep" || (first === "git" && second === "grep")) {
		return "Bash grep";
	}
	if (FILE_READERS.has(first)) {
		return "Bash sed/cat/head/tail";
	}
	if (first === "node" && second.startsWith("adrian-rebuild/tools/")) {
		return `Bash tools/${second.slice("adrian-rebuild/tools/".length)}`;
	}
	return first === "node" || SUBCOMMANDS.has(first) ? `Bash ${first} ${second}`.trimEnd() : `Bash ${first}`;
}

/**
 * The content group of a tool result by the call that produced it: a Read of a file of `adrian-rebuild/` by its path,
 * a ticket folder shown as `R-*`; a Read of a result Claude Code saved to a file by the group of the call that made
 * it, read back; a Read elsewhere in the repository by its top folder; a Bash result by its command (`bashGroup`); any
 * other tool by its name.
 */
function groupOf(use, saved) {
	if (use === undefined) {
		return "(no tool call found)";
	}
	if (use.name === "Bash") {
		return bashGroup(use.command);
	}
	if (use.name !== "Read") {
		return typeof use.name === "string" ? use.name : "(no tool name)";
	}
	if (typeof use.path !== "string") {
		return "Read (no file_path)";
	}
	if (saved.has(use.path)) {
		return `${saved.get(use.path)} (read back)`;
	}
	const inside = relative(REPO, resolve(REPO, use.path));
	if (inside === "" || inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
		return "Read (outside the repository)";
	}
	const parts = inside.split(sep);
	if (parts[0] === "adrian-rebuild") {
		return `Read ${parts.join("/").replace(TICKET, "adrian-rebuild/R-*/")}`;
	}
	return parts.length === 1 ? "Read ./" : `Read ${parts[0]}/`;
}

/** The JSON value of `text`; text that is not JSON is exit 2, naming `where` (a file, or a file and its line). */
function parseJson(where, text) {
	try {
		return JSON.parse(text);
	} catch (error) {
		if (error instanceof SyntaxError) {
			throw new UsageError(`${where}: not JSON (${error.message})`);
		}
		throw error;
	}
}

/** An API call: its first line's time and its usage, once per message id; its tool calls are remembered by id. */
function takeCall(run, value, state) {
	const message = value.message;
	const tokens = tokensOf(message?.usage);
	const at = Date.parse(value.timestamp);
	if (typeof message?.id !== "string" || tokens === undefined || !Number.isFinite(at)) {
		run.unknown += 1;
		return;
	}
	// One message id spans several lines, one per content block, so every line can hold a tool call of the message.
	for (const block of contentOf(message).filter((item) => item?.type === "tool_use")) {
		state.uses.set(block.id, { name: block.name, path: block.input?.file_path, command: block.input?.command });
	}
	if (!state.seen.has(message.id)) {
		state.seen.add(message.id);
		run.calls.push({ id: message.id, at, tokens, own: true });
	}
}

/**
 * The tool results of a `user` line, each with its tokens (bytes / 4), its group and the calls made before it; a
 * result Claude Code saved to a file leaves its path with its group, for the Read that reads it back.
 */
function takeResults(run, value, state) {
	if (!isObject(value.message)) {
		run.unknown += 1;
		return;
	}
	for (const block of contentOf(value.message).filter((item) => item?.type === "tool_result")) {
		const group = groupOf(state.uses.get(block.tool_use_id), state.saved);
		run.results.push({ tokens: textBytes(block.content) / 4, group, after: run.calls.length });
		const path = SAVED.exec(resultText(block.content))?.[1];
		if (path !== undefined) {
			state.saved.set(path, group);
		}
	}
}

/**
 * One transcript as a run: its API calls in order, its tool results and its count of lines of unknown shape. A
 * sidechain line of a main transcript is not the main session's, so it counts for no one.
 */
function readRun(file) {
	const run = { ...file, calls: [], results: [], unknown: 0 };
	const state = { seen: new Set(), uses: new Map(), saved: new Map() };
	for (const [index, line] of readFileSync(file.path, "utf8").split("\n").entries()) {
		const value = line.trim() === "" ? undefined : parseJson(`${file.path}:${index + 1}`, line);
		if (value === undefined || (file.main && value?.isSidechain === true)) {
			continue;
		}
		if (!isObject(value) || typeof value.type !== "string") {
			run.unknown += 1;
		} else if (value.type === "assistant") {
			takeCall(run, value, state);
		} else if (value.type === "user") {
			takeResults(run, value, state);
		}
	}
	return run;
}

/** The role of a subagent run from the `meta.json` beside it: `unknown` without one, effort `-` when it has none. */
function roleOf(path) {
	const meta = path.replace(/\.jsonl$/, ".meta.json");
	if (!existsSync(meta)) {
		return { role: "unknown", effort: "-" };
	}
	const value = parseJson(meta, readFileSync(meta, "utf8"));
	return {
		role: typeof value?.agentType === "string" ? value.agentType : "unknown",
		effort: value?.effort === undefined || value?.effort === null ? "-" : String(value.effort),
	};
}

/** The transcripts of `dir`: each `<session>.jsonl` a main session, each `.jsonl` in `<session>/subagents/` a subagent. */
function transcripts(dir) {
	if (!existsSync(dir) || !statSync(dir).isDirectory()) {
		throw new UsageError(`no transcript folder ${dir}; name one with --dir <folder>`);
	}
	const files = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const agents = join(dir, entry.name, "subagents");
		if (entry.isFile() && entry.name.endsWith(".jsonl")) {
			files.push({ path: join(dir, entry.name), main: true, role: "main", effort: "-" });
		} else if (entry.isDirectory() && existsSync(agents)) {
			for (const name of readdirSync(agents).filter((item) => item.endsWith(".jsonl"))) {
				files.push({ path: join(agents, name), main: false, ...roleOf(join(agents, name)) });
			}
		}
	}
	return files;
}

/**
 * Gives each message id to one run only: the runs in the order of their first call, then of their last, so a
 * transcript that copies another's calls (a resumed session) counts only the calls it adds.
 */
function claim(runs) {
	const claimed = new Set();
	const ordered = runs
		.filter((run) => run.calls.length > 0)
		.sort(
			(a, b) => a.calls[0].at - b.calls[0].at || a.calls.at(-1).at - b.calls.at(-1).at || a.path.localeCompare(b.path),
		);
	for (const run of ordered) {
		for (const call of run.calls) {
			call.own = !claimed.has(call.id);
			claimed.add(call.id);
		}
	}
}

/** Whether the run's first own API call is at or after `since` and before `until`. */
function inWindow(run, since, until) {
	const first = run.calls.find((call) => call.own);
	return first !== undefined && (since === undefined || first.at >= since) && (until === undefined || first.at < until);
}

/** A run's cost by class, its calls, its peak context and its mean write weight, from its own calls. */
function summarize(run) {
	const own = run.calls.filter((call) => call.own);
	const classes = { cacheRead: 0, cacheWrite: 0, input: 0, output: 0 };
	let written = 0;
	for (const call of own) {
		for (const [name, cost] of Object.entries(classesOf(call.tokens))) {
			classes[name] += cost;
		}
		written += call.tokens.write5m + call.tokens.write1h;
	}
	const peak = own.reduce(
		(most, { tokens }) => Math.max(most, tokens.input + tokens.read + tokens.write5m + tokens.write1h),
		0,
	);
	return {
		...run,
		classes,
		cost: Object.values(classes).reduce((sum, cost) => sum + cost, 0),
		peak,
		// A run that wrote nothing to the cache has no mean; its content is taken as written at the 5-minute weight.
		writeWeight: written > 0 ? classes.cacheWrite / written : WEIGHT.write5m,
	};
}

function median(values) {
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** One row per role and effort, the costliest first. */
function roleRows(runs, total) {
	const rows = new Map();
	for (const run of runs) {
		const key = `${run.role}\t${run.effort}`;
		const row = rows.get(key) ?? { role: run.role, effort: run.effort, cost: 0, runs: 0, calls: 0, peaks: [] };
		row.cost += run.cost;
		row.runs += 1;
		row.calls += run.calls.filter((call) => call.own).length;
		row.peaks.push(run.peak);
		rows.set(key, row);
	}
	return [...rows.values()]
		.map(({ calls, peaks, ...row }) => ({
			...row,
			share: total > 0 ? row.cost / total : 0,
			meanCost: row.cost / row.runs,
			meanCalls: calls / row.runs,
			medianPeak: median(peaks),
		}))
		.sort((a, b) => b.cost - a.cost || `${a.role}\t${a.effort}`.localeCompare(`${b.role}\t${b.effort}`));
}

/**
 * Adds a run's tool results to `groups`: a result is written once, at the run's mean write weight, by the first call
 * after it, and read at 0.05 by each call after that one; a result no call follows reached no call and costs 0.
 */
function carry(run, groups) {
	const later = new Array(run.calls.length + 1).fill(0);
	for (let index = run.calls.length - 1; index >= 0; index -= 1) {
		later[index] = later[index + 1] + (run.calls[index].own ? 1 : 0);
	}
	for (const { tokens, group, after } of run.results) {
		const calls = later[after];
		const entry = groups.get(group) ?? { name: group, cost: 0, tokens: 0, results: 0 };
		entry.cost += calls === 0 ? 0 : tokens * (run.writeWeight + WEIGHT.read * (calls - 1));
		entry.tokens += tokens;
		entry.results += 1;
		groups.set(group, entry);
	}
}

/** The implementer's cost by class and its content groups, or undefined when no implementer run is in the window. */
function implementerPart(runs) {
	const own = runs.filter((run) => run.role === IMPLEMENTER);
	if (own.length === 0) {
		return undefined;
	}
	const classes = { cacheRead: 0, cacheWrite: 0, input: 0, output: 0 };
	const groups = new Map();
	for (const run of own) {
		for (const name of Object.keys(classes)) {
			classes[name] += run.classes[name];
		}
		carry(run, groups);
	}
	const sum = [...groups.values()].reduce((total, { cost }) => total + cost, 0);
	return {
		classes,
		groups: [...groups.values()]
			.map((group) => ({ ...group, share: sum > 0 ? group.cost / sum : 0 }))
			.sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
	};
}

/**
 * The cost of the runs in `dir` whose first own API call is at or after `since` and before `until` (milliseconds since
 * the epoch, either unset): the run counts, the total, a row per role and the implementer's part.
 */
export function measure(dir, { since, until } = {}) {
	const runs = transcripts(dir).map(readRun);
	claim(runs);
	const counted = runs.filter((run) => inWindow(run, since, until)).map(summarize);
	const total = counted.reduce((sum, run) => sum + run.cost, 0);
	return {
		since,
		until,
		transcripts: runs.length,
		unknownLines: runs.reduce((sum, run) => sum + run.unknown, 0),
		mainSessions: counted.filter((run) => run.main).length,
		subagentRuns: counted.filter((run) => !run.main).length,
		total,
		roles: roleRows(counted, total),
		implementer: implementerPart(counted),
	};
}

const percent = (share) => `${(share * 100).toFixed(1)} %`;
const millions = (value, digits) => (value / 1e6).toFixed(digits);
const whole = (value) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const ROLE_HEAD = ["Role", "Effort", "Share", "Runs", "M a run", "Calls a run", "Median peak context"];
const GROUP_HEAD = ["Group", "Share", "Tokens", "Results", "Tokens a result"];

/** Rows padded to their column's width: the first `names` columns aligned left, the numbers after them right. */
function table(head, rows, names) {
	const all = [head, ...rows];
	const widths = head.map((_, column) => Math.max(...all.map((row) => row[column].length)));
	return all.map((row) =>
		row
			.map((cell, column) => (column < names ? cell.padEnd(widths[column]) : cell.padStart(widths[column])))
			.join("  ")
			.trimEnd(),
	);
}

function windowLine({ since, until }) {
	const bounds = [
		since === undefined ? undefined : `at or after ${new Date(since).toISOString()}`,
		until === undefined ? undefined : `before ${new Date(until).toISOString()}`,
	].filter((bound) => bound !== undefined);
	return bounds.length === 0 ? "Window: every run" : `Window: runs whose first API call is ${bounds.join(" and ")}`;
}

const groupRow = ({ name, share, tokens, results }) => [
	name,
	percent(share),
	whole(tokens),
	String(results),
	whole(tokens / results),
];

/** The implementer's cost by class and its top content groups, with the other groups summed in one row. */
function implementerLines(part) {
	if (part === undefined) {
		return [`${IMPLEMENTER}: no run in the window`];
	}
	const { classes, groups } = part;
	const cost = Object.values(classes).reduce((sum, value) => sum + value, 0);
	const of = (value) => percent(cost > 0 ? value / cost : 0);
	const shown = groups.slice(0, TOP);
	const rest = groups.slice(TOP);
	const rows = shown.map(groupRow);
	if (rest.length > 0) {
		const sum = (field) => rest.reduce((total, group) => total + group[field], 0);
		rows.push(
			groupRow({
				name: `Other ${rest.length} groups`,
				share: sum("share"),
				tokens: sum("tokens"),
				results: sum("results"),
			}),
		);
	}
	return [
		`${IMPLEMENTER} cost by class: cache reads ${of(classes.cacheRead)}, cache writes ${of(classes.cacheWrite)}, ` +
			`input ${of(classes.input)}, output ${of(classes.output)}`,
		"",
		`${IMPLEMENTER} content: each tool result's bytes / 4 as tokens, written by the next call at its run's mean write`,
		`weight and read at ${WEIGHT.read} by each call after it; top ${shown.length} of ${groups.length} groups:`,
		...table(GROUP_HEAD, rows, 1),
	];
}

/** The report of `measure` as text. */
export function render(report) {
	const roles = report.roles.map((row) => [
		row.role,
		row.effort,
		percent(row.share),
		String(row.runs),
		millions(row.meanCost, 2),
		row.meanCalls.toFixed(1),
		`${Math.round(row.medianPeak / 1000)}k`,
	]);
	const lines = [
		windowLine(report),
		`Runs: main sessions ${report.mainSessions}, subagent runs ${report.subagentRuns} (${report.transcripts} ` +
			`transcripts read, ${report.unknownLines} lines of unknown shape skipped)`,
		`Weights: input ${WEIGHT.input}, output ${WEIGHT.output}, cache read ${WEIGHT.read}, cache write ` +
			`${WEIGHT.write5m} (5-minute TTL) or ${WEIGHT.write1h} (1-hour TTL)`,
		`Total: ${millions(report.total, 1)} M token-equivalents (${whole(report.total)})`,
		"",
		...table(ROLE_HEAD, roles, 2),
		"",
		...implementerLines(report.implementer),
	];
	return `${lines.join("\n")}\n`;
}

/** `--since` or `--until` as milliseconds since the epoch, or undefined when not given. */
function instant(flag, value) {
	if (value === undefined) {
		return undefined;
	}
	const time = ISO.test(value) ? Date.parse(value) : Number.NaN;
	if (!Number.isFinite(time)) {
		throw new UsageError(
			`${flag} ${value} is not a date (2026-12-04) or an ISO time with its zone (2026-12-04T20:31:00Z)`,
		);
	}
	return time;
}

/** The flags; `--dir` defaults to Claude Code's folder for this repository, its path with each `/` as `-`. */
function options(args) {
	let values;
	try {
		({ values } = parseArgs({
			args,
			strict: true,
			allowPositionals: false,
			options: {
				dir: { type: "string" },
				since: { type: "string" },
				until: { type: "string" },
				out: { type: "string" },
			},
		}));
	} catch (error) {
		if (typeof error?.code === "string" && error.code.startsWith("ERR_PARSE_ARGS_")) {
			throw new UsageError(`${error.message.split("\n")[0]}; ${USAGE}`);
		}
		throw error;
	}
	const since = instant("--since", values.since);
	const until = instant("--until", values.until);
	if (since !== undefined && until !== undefined && since >= until) {
		throw new UsageError(`--since ${values.since} is not before --until ${values.until}`);
	}
	const dir = values.dir ?? join(homedir(), ".claude", "projects", REPO.replaceAll("/", "-"));
	return { dir, since, until, out: values.out };
}

/** Prints the report, and writes it atomically to `--out` when given (D-018); returns the exit code. */
function main(args) {
	try {
		const { dir, since, until, out } = options(args);
		const report = render(measure(dir, { since, until }));
		process.stdout.write(report);
		if (out !== undefined) {
			writeAtomic(out, report);
			console.log(`rebuild-cost: wrote ${out}`);
		}
		return 0;
	} catch (error) {
		if (error instanceof UsageError) {
			console.error(`rebuild-cost: ${error.message}`);
			return 2;
		}
		// A file-system failure of a read or of the write: the environment, not the input.
		if (typeof error?.syscall === "string") {
			console.error(`rebuild-cost: ${error.message}`);
			return 4;
		}
		throw error;
	}
}

if (import.meta.main) {
	process.exitCode = main(process.argv.slice(2));
}
