/* PL: Hook Claude Code dla pytań o decyzję (D-083, D-163, D-187) na dwa zdarzenia. PreToolUse: push z `Q-NN` albo
   Write lub Edit pliku `adrian-rebuild/.night/questions.md` przechodzi (exit 0) tylko wtedy, gdy sesja główna od
   poprzedniego pytania przeczytała albo przeszukała (Read, Grep, Bash grep, sed -n, cat) każde z czterech źródeł:
   gate-2-decisions.md, taste.md, zasady-budowy-harnessu.md i plan.md, a każdy nowy wpis pliku pytań ma formę D-163
   po angielsku (linia z `recommend` i `after weighing the pros and cons`, para `Pros:` i `Cons:` dla każdej z co
   najmniej dwóch opcji) i niepustą linię `Only Adrian:` z D-187. Stop: gdy ostatnia wiadomość tury ma linię
   `Pełna odpowiedź:`, każde pytanie przed nią potrzebuje tej formy po polsku (`rekomend`, `po zważeniu zalet i wad`,
   `Zalety:`, `Wady:`, `Zależy od Ciebie:`); brak części blokuje koniec tury raz (exit 2), a po jednej poprawce tura
   kończy się z ostrzeżeniem dla Adriana, tak jak przy braku `last_assistant_message` i przy błędzie wewnętrznym tej
   gałęzi. Hook dowodzi szukania i formy, nie prawdziwości treści. Stan: działa; test w tools/test-decision-guard.mjs;
   wpis Stop w `.claude/settings.local.json` dodał Adrian. */
// Usage: a hook of `.claude/settings.local.json` (D-016) for two events, the hook input as JSON on stdin:
//   node adrian-rebuild/tools/decision-guard.mjs
// PreToolUse (`PushNotification|Write|Edit`): exit 0 runs the tool call; exit 2 blocks it and gives stderr to the
// session. Claude Code runs the call on any other exit code, so every failure of the guard on a decision question is
// exit 2 too: the guard fails closed. A new entry of `questions.md` also needs the form of D-163 and D-187 in English.
// Stop: when the last assistant message holds a decision question (a line that starts `Pełna odpowiedź:`), each
// question needs the form of D-163 and D-187 in Polish. Exit 2 blocks the end of the turn and gives stderr to the session; while
// `stop_hook_active` is true the hook exits 0 with a `systemMessage` that Adrian sees instead, so a turn ends after one
// correction and never loops on the hook. What the session cannot fix (no `last_assistant_message`, an error of the
// guard while it checks the message) also exits 0 with a `systemMessage`; an input that is not JSON exits 2.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The repository root, from this file's place in `adrian-rebuild/tools/`, so that no hook input or variable moves it.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCES = [
	"adrian-rebuild/input/gate-2-decisions.md",
	"adrian-rebuild/taste.md",
	"adrian-rebuild/input/zasady-budowy-harnessu.md",
	"adrian-rebuild/plan.md",
];
const QUESTIONS = "adrian-rebuild/.night/questions.md";
const QUESTION_ID = /\bQ-\d+\b/;
// A night entry starts at its heading `## Q-<n>` (the rebuild prompt, night mode) and runs to the next `## ` line.
const ENTRY = /^## (Q-\d+)\b/;
// D-163's form in the two languages: English in `questions.md`, Polish in a message to Adrian (T-13). `example` and
// `reason` spell the weighing line and a reasoned `none` out in a block message, so the session can fix the form.
// `only` is D-187's label: what of Adrian's knowledge or values the answer turns on and why no source settles it
// (D-186's test); `onlyExample` spells its line out.
const FORMS = {
	english: {
		pros: "Pros:",
		cons: "Cons:",
		recommend: "recommend",
		weighing: "after weighing the pros and cons",
		example: "Recommended (1), chosen after weighing the pros and cons of both options: …",
		reason: "none, because …",
		only: "Only Adrian:",
		onlyExample: "Only Adrian: how he weighs … against …; no source settles it, because …",
	},
	polish: {
		pros: "Zalety:",
		cons: "Wady:",
		recommend: "rekomend",
		weighing: "po zważeniu zalet i wad",
		example: "**Rekomendacja (1), wybrana po zważeniu zalet i wad obu opcji: …**",
		reason: "brak, bo …",
		only: "Zależy od Ciebie:",
		onlyExample: "**Zależy od Ciebie:** jak ważysz … wobec …; źródła tego nie rozstrzygają, bo …",
	},
};
// What a missing or empty D-187 line must give, and why a bare `none` there is no question at all.
const ONLY_WHAT = "name what of Adrian's knowledge or values the answer turns on and why no source settles it (D-186)";
const ONLY_NONE =
	"a question that turns on nothing only Adrian knows or values is settled by the session, not asked (D-186)";
// Every decision message ends each question with what counts as a full answer (the rebuild prompt), so a line that
// starts with it ends a question; quoted in a code fence or after a backtick, it asks nothing.
const MARKER = "Pełna odpowiedź:";
// What may stand before a label: leading spaces, one list marker and emphasis.
const LEAD = /^([ \t]*)(?:(?:[-*+]|\d+\.)[ \t]+)?(?:\*\*|__)?/;
const LIST_ITEM = /^([ \t]*)(?:[-*+]|\d+\.)[ \t]+(\S.*)$/;
const FENCE_OPEN = /^[ \t]*(`{3,}|~{3,})/;
const FENCE_CLOSE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;
const EMPHASIS = /\*\*|__/g;
// A label whose whole content is one of these words, punctuation aside, lacks the reason D-163 asks for.
const BARE = /^(none|brak)$/i;
// Outside quotes these characters start a new simple command (lists, pipes, subshells, lines), so a search after
// one of them is read with its own program name.
const SEPARATORS = new Set([";", "|", "&", "(", ")", "\n"]);
// The short options of grep (git grep too) and sed whose argument may be the next word, so that word is no file.
const ARGUMENT_OPTIONS = { grep: "efmABCdD", sed: "efl" };
// The options that give the pattern or script themselves; with one of them no positional word is a pattern.
const PATTERN_OPTIONS = "ef";
const LONG_PATTERN = /^--(?:regexp|file|expression)(=|$)/;

const names = (path, source) =>
	typeof path === "string" && path !== "" && resolve(ROOT, path) === resolve(ROOT, source);

/** Whether a tool call asks a decision question: a push naming a question id, or a write of `questions.md`. */
function isQuestion(name, input) {
	if (name === "PushNotification") {
		return typeof input?.message === "string" && QUESTION_ID.test(input.message);
	}
	return (name === "Write" || name === "Edit") && names(input?.file_path, QUESTIONS);
}

/**
 * A shell command as its simple commands, each a list of words with quotes removed and output redirection targets
 * left out, so that a quoted `;` or `|` in a pattern does not split a command. It reads the shell of the commands a
 * session runs (D-016); it is no full parser.
 */
function simpleCommands(command) {
	const state = { commands: [[]], word: undefined, quote: "", target: false, heredoc: false };
	for (let index = 0; index < command.length; index += 1) {
		index = state.quote === "" ? plain(state, command, index) : quoted(state, command, index);
	}
	endWord(state);
	return state.commands.filter((words) => words.length > 0);
}

/** Ends the current word; the word right after `>` or `>>` is a target the command writes, so it is dropped. */
function endWord(state) {
	if (state.word === undefined) {
		return;
	}
	if (!state.target) {
		state.commands.at(-1).push(state.word);
	}
	state.word = undefined;
	state.target = false;
}

/** Reads one character outside quotes; returns the index of the last character it used. */
function plain(state, command, index) {
	const char = command[index];
	if (char === "'" || char === '"') {
		state.quote = char;
		state.word ??= "";
	} else if (char === "\\") {
		state.word = (state.word ?? "") + (command[index + 1] === "\n" ? "" : (command[index + 1] ?? ""));
		return index + 1;
	} else if (char === ">") {
		endWord(state);
		state.target = true;
	} else if (char === "\n" && state.heredoc) {
		// The lines after a `<<` are a command's input, not commands; the lexer stops, so it can only miss a search.
		return command.length;
	} else if (SEPARATORS.has(char)) {
		endWord(state);
		state.target = false;
		state.commands.push([]);
	} else if (char === "<") {
		state.heredoc ||= command[index + 1] === "<";
		endWord(state);
	} else if (/\s/.test(char)) {
		endWord(state);
	} else {
		state.word = (state.word ?? "") + char;
	}
	return index;
}

/** Reads one character inside quotes; in double quotes `\"` and `\\` are escapes. */
function quoted(state, command, index) {
	const char = command[index];
	const next = command[index + 1];
	if (char === state.quote) {
		state.quote = "";
		return index;
	}
	if (char === "\\" && state.quote === '"' && (next === '"' || next === "\\")) {
		state.word += next;
		return index + 1;
	}
	state.word += char;
	return index;
}

/** Whether sed only prints: a flag group with `n`, none with `i` and no `--in-place`, since those write the files. */
function sedPrints(words) {
	const flags = words.filter((word) => /^-[a-zA-Z]/.test(word));
	return (
		flags.some((flag) => flag.includes("n")) &&
		!flags.some((flag) => flag.includes("i")) &&
		!words.some((word) => word.startsWith("--in-place"))
	);
}

/** Whether a simple command searches files: grep or git grep, sed -n, cat. */
function isSearch(words) {
	const [program, first] = words;
	return (
		program === "grep" ||
		program === "cat" ||
		(program === "git" && first === "grep") ||
		(program === "sed" && sedPrints(words))
	);
}

/** What an option word does: whether the next word is its argument, and whether it gives the pattern or script. */
function option(word, letters) {
	const long = LONG_PATTERN.exec(word);
	if (long !== null) {
		return { next: long[1] === "", pattern: true };
	}
	if (word.startsWith("--")) {
		// Any long option without `=` may take the next word (`--include '*.mjs'`); reading it so can only miss a
		// search, never count one that did not happen.
		return { next: !word.includes("="), pattern: false };
	}
	for (let index = 1; index < word.length; index += 1) {
		if (letters.includes(word[index])) {
			// The rest of the group is the argument (`-C3`); only an option that ends the group takes the next word.
			return { next: index === word.length - 1, pattern: PATTERN_OPTIONS.includes(word[index]) };
		}
	}
	return { next: false, pattern: false };
}

/**
 * The words a search command reads as files: every word of `cat`; for grep and sed the words left after options,
 * their arguments and the pattern or script, which is the first positional word unless an option gave it.
 */
function fileWords(words) {
	const git = words[0] === "git";
	const args = words.slice(git ? 2 : 1);
	if (words[0] === "cat") {
		return args;
	}
	const letters = ARGUMENT_OPTIONS[git ? "grep" : words[0]];
	const files = [];
	let pattern = false;
	let options = true;
	for (let index = 0; index < args.length; index += 1) {
		const word = args[index];
		if (options && word === "--") {
			options = false;
		} else if (options && word.length > 1 && word.startsWith("-")) {
			const found = option(word, letters);
			pattern ||= found.pattern;
			index += found.next ? 1 : 0;
		} else if (pattern) {
			files.push(word);
		} else {
			pattern = true;
		}
	}
	return files;
}

/** Whether a shell command has a grep, sed -n or cat command that reads the source. */
function shellSearches(command, source) {
	return simpleCommands(command).some(
		(words) => isSearch(words) && fileWords(words).some((word) => names(word, source)),
	);
}

/** Whether a tool call read or searched the source. */
function searches({ name, input }, source) {
	if (name === "Read") {
		return names(input?.file_path, source);
	}
	if (name === "Grep") {
		return names(input?.path, source);
	}
	return name === "Bash" && typeof input?.command === "string" && shellSearches(input.command, source);
}

/** The JSON object on a transcript line, or undefined when the line is not a JSON object (an array is not). */
function entry(line) {
	try {
		const value = JSON.parse(line);
		return value !== null && typeof value === "object" && !Array.isArray(value) ? value : undefined;
	} catch (error) {
		if (error instanceof SyntaxError) {
			return undefined;
		}
		throw error;
	}
}

/**
 * The main session's completed tool calls in transcript order: the `tool_use` blocks of `assistant` entries outside
 * a sidechain whose `tool_result` is in and is not an error. Other entries (`api-request-blob` among them) repeat
 * blocks and are not the conversation. The last line, after the final newline, may still be being written and is
 * left out; any other line that is not blank and not a JSON object might have held a question, so it is a boundary
 * like one.
 */
function completedCalls(text) {
	const calls = new Map();
	const lines = text.split("\n").slice(0, -1);
	for (const [number, line] of lines.entries()) {
		const value = entry(line);
		if (value === undefined && line.trim() !== "") {
			calls.set(`line ${number}`, { boundary: true, ok: true });
		} else if (value !== undefined && value.isSidechain !== true && Array.isArray(value.message?.content)) {
			addBlocks(calls, value);
		}
	}
	return [...calls.values()].filter((call) => call.ok);
}

/** Adds an entry's new `tool_use` blocks to the calls and marks the calls its `tool_result` blocks complete. */
function addBlocks(calls, value) {
	for (const block of value.message.content) {
		if (value.type === "assistant" && block?.type === "tool_use" && !calls.has(block.id)) {
			calls.set(block.id, { name: block.name, input: block.input, ok: false });
		} else if (value.type === "user" && block?.type === "tool_result" && calls.has(block.tool_use_id)) {
			calls.get(block.tool_use_id).ok = block.is_error !== true;
		}
	}
}

/** The sources no completed call searched after the session's previous completed decision question. */
function missingSources(text) {
	const calls = completedCalls(text);
	const previous = calls.findLastIndex((call) => call.boundary === true || isQuestion(call.name, call.input));
	const since = calls.slice(previous + 1);
	return SOURCES.filter((source) => !since.some((call) => searches(call, source)));
}

/**
 * A text's lines as the form rule reads them: a fence line or a line inside a fenced code block is quoting and has no
 * `text`; any other line has its `indent` and its `text` after leading spaces, one list marker and emphasis.
 */
function readLines(text) {
	let fence;
	return text.split(/\r?\n/).map((raw) => {
		if (fence !== undefined) {
			const close = FENCE_CLOSE.exec(raw)?.[1];
			fence = close?.[0] === fence[0] && close.length >= fence.length ? undefined : fence;
			return { raw };
		}
		fence = FENCE_OPEN.exec(raw)?.[1];
		if (fence !== undefined) {
			return { raw };
		}
		const lead = LEAD.exec(raw);
		return { raw, indent: lead[1].length, text: raw.slice(lead[0].length) };
	});
}

/**
 * A label's content: the rest of its line with emphasis removed or, when that is empty, a list item on the next
 * non-blank line indented deeper than the label's line; "" when there is neither.
 */
function labelContent(lines, index, label) {
	const rest = lines[index].text.slice(label.length).replace(EMPHASIS, "").trim();
	if (rest !== "") {
		return rest;
	}
	const next = lines.slice(index + 1).find((line) => line.raw.trim() !== "");
	const item = next?.text === undefined ? null : LIST_ITEM.exec(next.raw);
	return item !== null && item[1].length > lines[index].indent ? item[2].replace(EMPHASIS, "").trim() : "";
}

/** What the order of the labels lacks: pros and cons alternate, pros first, in at least two pairs (two options). */
function orderMissing(kinds, form) {
	const missing = [];
	const count = { pros: 0, cons: 0 };
	let open = false;
	let pairs = 0;
	for (const kind of kinds) {
		count[kind] += 1;
		if (kind === "pros") {
			if (open) {
				missing.push(`\`${form.pros}\` no. ${count.pros - 1} has no \`${form.cons}\` after it`);
			}
			open = true;
		} else if (open) {
			pairs += 1;
			open = false;
		} else {
			missing.push(`\`${form.cons}\` no. ${count.cons} has no \`${form.pros}\` before it`);
		}
	}
	if (open) {
		missing.push(`\`${form.pros}\` no. ${count.pros} has no \`${form.cons}\` after it`);
	}
	if (pairs < 2) {
		missing.push(
			`${pairs} pair${pairs === 1 ? "" : "s"} of \`${form.pros}\` and \`${form.cons}\` lines; a decision has at least two options, each with both`,
		);
	}
	return missing;
}

/**
 * The parts of D-163's and D-187's form that a question's text lacks, in the given language: each option's pros and
 * cons label with content, a bare `none` or `brak` with its reason, one line with the recommendation and the
 * weighing, and at least one D-187 line, each with content other than a bare `none` or `brak`. The rule checks the
 * form only, never whether the pros and cons or the D-187 line are true (D-163, D-187).
 */
function formMissing(text, form) {
	const lines = readLines(text);
	const labels = [];
	for (const [index, line] of lines.entries()) {
		const kind = ["pros", "cons", "only"].find((name) => line.text?.startsWith(form[name]));
		if (kind !== undefined) {
			labels.push({ kind, index, number: labels.filter((label) => label.kind === kind).length + 1 });
		}
	}
	const missing = orderMissing(
		labels.filter((label) => label.kind !== "only").map((label) => label.kind),
		form,
	);
	if (!labels.some((label) => label.kind === "only")) {
		missing.push(`no \`${form.only}\` line; ${ONLY_WHAT}`);
	}
	for (const { kind, index, number } of labels) {
		const content = labelContent(lines, index, form[kind]);
		const name = `\`${form[kind]}\` no. ${number}`;
		const bare = BARE.test(content.replace(/[\p{P}\s]/gu, ""));
		if (content === "") {
			const what = kind === "only" ? ONLY_WHAT : "give its text on the line or in a list item indented below it";
			missing.push(`${name} is empty; ${what}`);
		} else if (bare) {
			const why = kind === "only" ? ONLY_NONE : `give its reason: "${form.reason}"`;
			missing.push(`${name} says only \`${content}\`; ${why}`);
		}
	}
	const weighed = lines.some((line) => {
		const lower = line.text === undefined ? "" : line.raw.toLowerCase();
		return lower.includes(form.recommend) && lower.includes(form.weighing);
	});
	if (!weighed) {
		missing.push(`no line holds both \`${form.recommend}\` and \`${form.weighing}\``);
	}
	return missing;
}

/** What a block message asks for: D-163's and D-187's form with its labels and lines spelled out. */
const formRequest = (form, what) =>
	`${what}, in this form: a line such as "${form.example}"; a line such as "${form.onlyExample}"; for each option a \`${form.pros}\` line, then a \`${form.cons}\` line, each with its text on that line or in list items indented below it; a label with nothing to list gives the reason: "${form.reason}".`;

/** The night entries of a text, each from its line `## Q-<n>` to the next line that starts with `## `. */
function entries(text) {
	const found = [];
	let current;
	for (const line of text.split(/\r?\n/)) {
		if (line.startsWith("## ")) {
			const id = ENTRY.exec(line)?.[1];
			current = id === undefined ? undefined : { id, lines: [] };
			if (current !== undefined) {
				found.push(current);
			}
		}
		current?.lines.push(line);
	}
	return found.map(({ id, lines }) => ({ id, text: lines.join("\n") }));
}

/**
 * Why a Write or Edit of `questions.md` fails D-163's form, or "" when it does not: each entry of the written text
 * whose id no entry on disk has is new and needs the English form. A file on disk that cannot be read for another
 * reason than its absence fails, as an unreadable transcript does.
 */
function entryReason(name, toolInput) {
	const field = name === "Write" ? "content" : "new_string";
	const text = toolInput[field];
	// Without the written text every entry would look absent, so a changed input format would turn the check off.
	if (typeof text !== "string") {
		return `cannot read the written text: the ${name} has no string ${field}`;
	}
	let disk;
	try {
		disk = readFileSync(resolve(ROOT, QUESTIONS), "utf8");
	} catch (error) {
		if (error.code !== "ENOENT") {
			return `cannot read ${QUESTIONS}: ${error.code ?? error.name}`;
		}
		disk = "";
	}
	const asked = new Set(entries(disk).map((entry) => entry.id));
	const missing = entries(text)
		.filter((entry) => !asked.has(entry.id))
		.flatMap((entry) => formMissing(entry.text, FORMS.english).map((part) => `- ${entry.id}: ${part}`));
	if (missing.length === 0) {
		return "";
	}
	const request = formRequest(FORMS.english, "Write each entry named here");
	return `a new entry of ${QUESTIONS} lacks parts of the form of D-163:\n${missing.join("\n")}\n${request}`;
}

/** The decision questions of a message: each runs from after the previous marker line to its own marker line. */
function messageQuestions(message) {
	const found = [];
	let start = 0;
	for (const [index, line] of readLines(message).entries()) {
		if (line.text?.startsWith(MARKER)) {
			found.push({ start, end: index + 1 });
			start = index + 1;
		}
	}
	const lines = message.split(/\r?\n/);
	return found.map(({ start: from, end }) => lines.slice(from, end).join("\n"));
}

/**
 * The exit code for a Stop input. It reads only `last_assistant_message`, never the transcript: a question to Adrian
 * ends a turn, and after a block the corrected question is the new last message
 * (`evidence/decision-form/ticket.md` → Decisions 1).
 */
function decideStop(input) {
	if (typeof input.last_assistant_message !== "string") {
		// The session cannot fix a missing field, so a block would only spend turns
		// (`evidence/decision-form/ticket.md` → Decisions 6).
		return warn("the form of a decision question was not checked: the Stop input has no last_assistant_message");
	}
	const missing = messageQuestions(input.last_assistant_message).flatMap((text, index) =>
		formMissing(text, FORMS.polish).map((part) => `- question ${index + 1}: ${part}`),
	);
	if (missing.length === 0) {
		return 0;
	}
	// One block a turn: Claude Code sets `stop_hook_active` while the turn goes on after a Stop hook blocked, so the
	// second malformed message is the hard limit and reaches Adrian as a warning
	// (z. 1; `evidence/decision-form/ticket.md` → Decisions 2).
	if (input.stop_hook_active === true) {
		return warn(
			`a decision question still lacks parts of the form of D-163 after one correction, so the turn ends:\n${missing.join("\n")}`,
		);
	}
	const request = formRequest(FORMS.polish, "Write each question named here again, whole, in one message");
	return block(
		`a decision question in your last message lacks parts of the form of D-163:\n${missing.join("\n")}\n${request}`,
	);
}

/** The exit code for a PreToolUse input: a decision question needs the searches and, for a new entry, the form. */
function decideTool(input) {
	if (!isQuestion(input.tool_name, input.tool_input)) {
		return 0;
	}
	let text;
	try {
		text = readFileSync(input.transcript_path, "utf8");
	} catch (error) {
		// The code only: the message holds the path, a home path the session could copy into a tracked file.
		return block(`cannot read the transcript (transcript_path): ${error.code ?? error.name}`);
	}
	const reasons = [];
	const missing = missingSources(text);
	if (missing.length > 0) {
		reasons.push(
			`a decision question needs a search of each source since the previous question (D-083); not searched: ${missing.join(", ")}. A search is a Read of the file, a Grep with the file as its path, or a Bash grep, sed -n or cat with the file as an argument.`,
		);
	}
	const form = input.tool_name === "PushNotification" ? "" : entryReason(input.tool_name, input.tool_input);
	if (form !== "") {
		reasons.push(form);
	}
	return reasons.length === 0 ? 0 : block(reasons.join("\n"));
}

/** The exit code for one hook input; a reason to block goes to stderr, a warning to Adrian to stdout. */
function decide(raw) {
	let input;
	try {
		input = JSON.parse(raw);
	} catch (error) {
		if (error instanceof SyntaxError) {
			return block("cannot read the hook input: it is not JSON");
		}
		throw error;
	}
	if (input?.hook_event_name === "Stop") {
		try {
			return decideStop(input);
		} catch (error) {
			// The session cannot fix the guard's own error, so a block would only spend turns up to Claude Code's cap;
			// Adrian sees the error instead (`evidence/decision-form/ticket.md` → Decisions 6 and 7).
			return warn(`the form of a decision question was not checked: internal error: ${errorText(error)}`);
		}
	}
	// Without these fields every call would look like no question, so a changed input format would turn the guard off.
	if (typeof input?.tool_name !== "string" || typeof input.tool_input !== "object" || input.tool_input === null) {
		return block("cannot read the hook input: no tool_name and tool_input; the hook input format changed");
	}
	return decideTool(input);
}

function block(reason) {
	process.stderr.write(`decision-guard: ${reason}\n`);
	return 2;
}

/** Passes and shows Adrian the message: Claude Code reads a hook's JSON stdout on exit 0 only. */
function warn(message) {
	process.stdout.write(`${JSON.stringify({ systemMessage: `decision-guard: ${message}` })}\n`);
	return 0;
}

const errorText = (error) => (error instanceof Error ? error.message : String(error));

try {
	process.exitCode = decide(readFileSync(0, "utf8"));
} catch (error) {
	process.exitCode = block(`internal error: ${errorText(error)}`);
}
