/* PL: Hook Claude Code dla pytań o decyzję (D-083, D-163, D-187, D-250) na dwa zdarzenia. PreToolUse: push z `Q-NN`
   albo Write lub Edit pliku `adrian-rebuild/.night/questions.md` przechodzi (exit 0) tylko wtedy, gdy sesja od
   poprzedniego pytania przeszukała cztery źródła (gate-2-decisions.md, taste.md, zasady-budowy-harnessu.md, plan.md),
   nowy wpis pliku pytań ma formę D-163 i D-187 po angielsku, a push z `Q-NN` ma niezależne sprawdzenie; push
   o decyzji bez numeru Q jest odrzucany z opisem procedury sprawdzenia. Stop: każde pytanie ostatniej wiadomości ma
   nagłówek `Q-NNN …?`, formę po polsku (`rekomend` z `po zważeniu zalet i wad`, `Zalety:`, `Wady:`,
   `Zależy od Ciebie:`) i własną linię `Pełna odpowiedź:`, a za ostatnią taką linią nie ma treści decyzji. Niezależne
   sprawdzenie (D-250 (4) (b)) to wywołanie Agent po poprzednim pytaniu, na pierwszym planie i nie fork, z
   `D-250 question check`, zadanym numerem jako osobnym słowem i ścieżką arkusza `.night/sheets/Q-<n>.md`, który ma
   nagłówek tego numeru. Wywołanie uruchomione asynchronicznie (Claude Code 2.1.341 tak uruchamia każde Agent, pole
   `toolUseResult`) liczy się dopiero, gdy sesja dostanie jego koniec: raport subagenta od tego agenta albo
   powiadomienie `completed` o tym wywołaniu (w bezczynności lub w turze), a blokada mówi, że sprawdzenie jeszcze trwa.
   Brak blokuje koniec tury raz, a blokada każdego pytania bez potwierdzonego sprawdzenia (także pytania bez numeru
   i blokada za samą formę) podaje procedurę sprawdzenia, żeby jedna poprawka w turze mogła je objąć; potem tura
   kończy się z ostrzeżeniem dla Adriana. Hook dowodzi szukania, formy i tego, że sprawdzenie się odbyło, nie że użyto
   jego wyników. Stan: działa; test w tools/test-decision-guard.mjs. */
// Usage: a hook of `.claude/settings.local.json` (D-016) for two events, the hook input as JSON on stdin:
//   node adrian-rebuild/tools/decision-guard.mjs
// PreToolUse (`PushNotification|Write|Edit`): exit 0 runs the tool call; exit 2 blocks it and gives stderr to the
// session. Claude Code runs the call on any other exit code, so every failure of the guard on a decision question is
// exit 2 too: the guard fails closed. A new entry of `questions.md` also needs the form of D-163 and D-187 in English.
// A push that names a decision but no `Q-NN` is refused with the procedure of the check below; a push naming `Q-NN`
// also needs that independent check.
// Stop: each question of the last assistant message starts at its heading (`Q-NNN …?`), needs the form of D-163 and
// D-187 in Polish and ends at its own line `Pełna odpowiedź:`, and no decision content (a question heading, or a
// recommendation beside two option lines) follows the last such line (D-250 (4) (a)). Exit 2 blocks the end of the turn
// and gives stderr to the session; while `stop_hook_active` is true the hook exits 0 with a `systemMessage` that Adrian
// sees instead, so a turn ends after one correction and never loops on the hook. What the session cannot fix (no
// `last_assistant_message`, a transcript that does not read, an error of the guard while it checks the message) also
// exits 0 with a `systemMessage`; an input that is not JSON exits 2.
// The independent check (D-250 (4) (b)): each id asked by a message or a push needs, since the previous decision
// question, a completed `Agent` call in the foreground, not a fork (one launched asynchronously completes when its
// report or its `completed` task notification reaches the session), whose prompt holds `D-250 question check`, that id
// as a word of its own (not only inside a sheet's path) and the path of a sheet
// `adrian-rebuild/.night/sheets/Q-<n>.md`, and a sheet so named holds a heading for that id. A Stop block gives the
// procedure of that check whenever a question of the message has no verified check, a question without an id
// included, also when the block is for the form alone, so the one correction a turn allows can include the check.
// The hook proves that the check ran, not that its findings were used, as it proves D-083's search, not its use.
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
const QUESTION_IDS = /\bQ-\d+\b/g;
// A push about a decision names its question ids (D-250 (2)); these words name a decision in a push.
const DECISION_WORD = /decyz|rekomend|pyta[nń]/i;
const PUSH_WITHOUT_ID =
	'a push about a decision names its question ids (Q-NNN, D-250 (2)); name each question it is about, as in "Q-NNN: …".';
// The independent check of D-250 (4) (b): the words its prompt holds and the sheets it names (`.night/` is not tracked).
const CHECK_WORDS = "D-250 question check";
const SHEET = /adrian-rebuild\/\.night\/sheets\/Q-\d+\.md/g;
// A task notification's header, which Claude Code writes before any text of the agent: the call it ends and its
// status. Only the header is read, so a summary or a result that quotes a status decides nothing
// (`evidence/decision-async/ticket.md` → Problem).
const NOTIFICATION_HEAD =
	/^<task-notification>\n<task-id>[^<\n]*<\/task-id>\n<tool-use-id>([^<\s]+)<\/tool-use-id>\n(?:<output-file>[^<\n]*<\/output-file>\n)?<status>([a-z_]+)<\/status>\n/;
// The first words of the frame around a subagent's final report, delivered as a peer message.
const HAND_BACK = "[Subagent hand-back]";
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
// A question heading starts with its id after what `LEAD` allows and, before that, one Markdown heading marker, which
// the labels do not allow (`evidence/decision-check/ticket.md` → Decisions 2).
const HEADING_MARKER = /^#{1,6}[ \t]+/;
const QUESTION_START = /^Q-\d+\b/;
// An option line's text starts with `(`, one letter or digit and `)`.
const OPTION = /^\([A-Za-z0-9]\)/;
// What a block asks for besides the form: a heading that gives each question its id, and a marker of its own.
const HEADING_WHAT =
	'a question starts with a line that begins with its id and holds its question, such as "**Q-NNN: …?**" (D-250 (2))';
const QUESTION_REQUEST = `Each question starts with its heading, a line such as "**Q-NNN: …?**", and ends at its own line "${MARKER} …" (D-250 (2), (4) (a)).`;
// The procedure of D-250 (4) (b) that a Stop block for a question without a verified check, a push without its check
// and a push without an id spell out.
const CHECK_PROCEDURE = `Before you ask (D-250 (4) (b)): write the question(s) to adrian-rebuild/.night/sheets/<first Q-NNN>.md in the form of D-163 and D-187, each with its heading; start a fresh subagent with the Agent tool, in the foreground (no run_in_background) and not a fork, whose prompt holds "${CHECK_WORDS}", every Q-NNN it checks, the sheet's path and the paths of the four sources (${SOURCES.join(", ")}), and asks it to list, with evidence, every claim of the sheet it cannot verify or finds false, every pro or con that holds for every option, every option the sources suggest that the sheet lacks, and whether the recommendation follows from the pros and cons; fix the sheet or say why not; then ask.`;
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

/** Whether a push names a decision but no question id, so it asks outside the guard (D-250 (2), (4) (a)). */
const pushWithoutId = (name, input) =>
	name === "PushNotification" &&
	typeof input?.message === "string" &&
	DECISION_WORD.test(input.message) &&
	!QUESTION_ID.test(input.message);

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
		} else if (value !== undefined && value.isSidechain !== true) {
			const id = deliveredCall(calls, value);
			if (id !== undefined) {
				calls.get(id).pending = false;
			}
		}
	}
	return [...calls.values()].filter((call) => call.ok);
}

/**
 * Adds an entry's new `tool_use` blocks to the calls and marks the calls its `tool_result` blocks complete. A call
 * whose result is an asynchronous launch is pending, with the launched agent's id: Claude Code 2.1.341 runs an `Agent`
 * call so whatever its input, and its result comes at launch (`evidence/decision-async/ticket.md` → Problem). The
 * structured `toolUseResult` decides, not the result's text (z. 2).
 */
function addBlocks(calls, value) {
	for (const block of value.message.content) {
		if (value.type === "assistant" && block?.type === "tool_use" && !calls.has(block.id)) {
			calls.set(block.id, { name: block.name, input: block.input, ok: false });
		} else if (value.type === "user" && block?.type === "tool_result" && calls.has(block.tool_use_id)) {
			const call = calls.get(block.tool_use_id);
			call.ok = block.is_error !== true;
			call.pending = value.toolUseResult?.isAsync === true || value.toolUseResult?.status === "async_launched";
			call.agent = value.toolUseResult?.agentId;
		}
	}
}

/**
 * The id of the pending call whose end an entry delivers to the session, in the three shapes Claude Code records
 * (`evidence/decision-async/ticket.md` → Problem): the subagent's final report as a peer message from the launched
 * agent, which is when the session reads it; a task notification of status `completed` delivered while the session
 * is idle, as a `user` entry, unless the agent still waits on background work of its own; and the same notification
 * delivered during a turn, as an `attachment`. Undefined for any other entry.
 */
function deliveredCall(calls, value) {
	if (value.type === "attachment" && value.attachment?.type === "queued_command") {
		return notifiedCall(calls, value.attachment.prompt);
	}
	if (value.type !== "user") {
		return undefined;
	}
	if (value.origin?.kind === "task-notification" && value.resultEndsInWaitingNote !== true) {
		return notifiedCall(calls, value.message?.content);
	}
	const sender = value.origin?.senderTaskId;
	if (value.origin?.kind === "peer" && typeof sender === "string" && value.origin.body?.startsWith?.(HAND_BACK)) {
		return [...calls.entries()].find(([, call]) => call.pending === true && call.agent === sender)?.[0];
	}
	return undefined;
}

/** The call that a task notification's header names when its status is `completed`, if the calls hold it. */
function notifiedCall(calls, text) {
	const head = typeof text === "string" ? NOTIFICATION_HEAD.exec(text) : null;
	return head !== null && head[2] === "completed" && calls.has(head[1]) ? head[1] : undefined;
}

/** The sources no completed call searched after the session's previous completed decision question. */
function missingSources(text) {
	const calls = completedCalls(text);
	const previous = calls.findLastIndex((call) => call.boundary === true || isQuestion(call.name, call.input));
	const since = calls.slice(previous + 1);
	return SOURCES.filter((source) => !since.some((call) => searches(call, source)));
}

/**
 * The sheets an independent check names and the question ids its prompt names beside them, or undefined when the call
 * is no check: a fork inherits the session's context, so it is not independent, and a call run in the background has
 * its result at launch, before the check has run (`evidence/decision-check/ticket.md` → Decisions 3). An id inside a
 * sheet's path is part of the path, so the prompt names each id it checks as a word of its own (Decisions 5). It also
 * says whether the check is pending, launched asynchronously with no end yet in the session, which `uncheckedIds`
 * counts for no id (`evidence/decision-async/ticket.md` → Change 1).
 */
function checkOf({ name, input, pending }) {
	const background = input?.run_in_background === true || input?.run_in_background === "true";
	const independent = name === "Agent" && input?.subagent_type !== "fork" && !background;
	if (!independent || typeof input?.prompt !== "string" || !input.prompt.includes(CHECK_WORDS)) {
		return undefined;
	}
	const named = input.prompt.replace(SHEET, " ").match(QUESTION_IDS) ?? [];
	return { sheets: input.prompt.match(SHEET) ?? [], named, pending: pending === true };
}

/**
 * Whether a completed question asked only ids that are asked now: the push that announces a message, or a reminder
 * push, is the same question, so it opens no new window for the check (`evidence/decision-check/ticket.md` →
 * Decisions 1).
 */
const sameQuestion = (call, asked) =>
	call.name === "PushNotification" && call.input.message.match(QUESTION_IDS).every((id) => asked.includes(id));

/** A sheet's text, or the reason it does not read; a sheet that does not read adds no question heading. */
function sheetText(path) {
	try {
		return { text: readFileSync(resolve(ROOT, path), "utf8") };
	} catch (error) {
		return { unread: `cannot read ${path}: ${error.code ?? error.name}` };
	}
}

/** The ids of a sheet's question headings, read once a run; a sheet that does not read adds none and keeps why. */
function sheetHeadings(read, path) {
	if (!read.has(path)) {
		const sheet = sheetText(path);
		read.set(path, { ids: headingIds(readLines(sheet.text ?? "")), unread: sheet.unread });
	}
	return read.get(path).ids;
}

/**
 * The asked ids that no independent check covers since the previous decision question that asked other ids, and the
 * named sheets that did not read. A check covers each id its prompt names whose question heading one of its sheets
 * holds; each sheet is read now, so a question added to a sheet checked before needs a check that names it
 * (`evidence/decision-check/ticket.md` → Decisions 5).
 */
function uncheckedIds(text, asked) {
	const calls = completedCalls(text);
	const previous = calls.findLastIndex(
		(call) => call.boundary === true || (isQuestion(call.name, call.input) && !sameQuestion(call, asked)),
	);
	const read = new Map();
	const covered = new Set();
	const pendingIds = new Set();
	const checks = calls
		.slice(previous + 1)
		.map(checkOf)
		.filter((found) => found !== undefined);
	for (const { sheets, named, pending } of checks) {
		const headings = new Set(sheets.flatMap((path) => sheetHeadings(read, path)));
		for (const id of named.filter((one) => headings.has(one))) {
			(pending ? pendingIds : covered).add(id);
		}
	}
	const unread = [...read.values()].flatMap((sheet) => sheet.unread ?? []);
	const missing = asked.filter((id) => !covered.has(id));
	return { missing, pending: missing.filter((id) => pendingIds.has(id)), unread };
}

/**
 * The block lines for asked ids without their check: one per id, which for an id whose check was launched
 * asynchronously and has not completed says so, then the sheets that did not read.
 */
function uncheckedLines({ missing, pending, unread }) {
	if (missing.length === 0) {
		return [];
	}
	return [...missing.map((id) => uncheckedLine(id, pending.includes(id))), ...unread.map((reason) => `- ${reason}`)];
}

/** The block line for an asked id without its check. */
function uncheckedLine(id, pending) {
	if (pending) {
		return `- ${id}: its check runs asynchronously and has not completed (D-250 (4) (b)); wait for its task notification, read the report, then ask`;
	}
	return `- ${id}: no independent check since the previous decision question (D-250 (4) (b)); a check counts for ${id} only when its prompt names ${id} beside the path of a sheet that holds its heading`;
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
 * The id of a question heading (D-250 (4) (a)): a line outside a code fence that starts with `Q-<digits>` after one
 * Markdown heading marker and what `LEAD` allows, and holds a `?`; undefined for any other line.
 */
function headingId(line) {
	if (line.text === undefined || !line.raw.includes("?")) {
		return undefined;
	}
	const rest = line.raw.replace(HEADING_MARKER, "");
	return QUESTION_START.exec(rest.slice(LEAD.exec(rest)[0].length))?.[0];
}

/** The ids of the question headings among the lines, in order. */
function headingIds(lines) {
	return lines.map(headingId).filter((id) => id !== undefined);
}

/** Whether a line is an option line: a list item whose text starts with `(`, one letter or digit, and `)`. */
const isOption = (line) => line.text !== undefined && LIST_ITEM.test(line.raw) && OPTION.test(line.text);

/** Whether a line outside a code fence holds the recommendation word, in any case. */
const recommends = (line) => line.text !== undefined && line.raw.toLowerCase().includes(FORMS.polish.recommend);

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

/**
 * A message's lines cut at its marker lines: each question runs from after the previous marker line to its own, and
 * `rest` holds the lines after the last marker line (the whole message when it has none).
 */
function messageParts(message) {
	const lines = readLines(message);
	const questions = [];
	let start = 0;
	for (const [index, line] of lines.entries()) {
		if (line.text?.startsWith(MARKER)) {
			questions.push(lines.slice(start, index + 1));
			start = index + 1;
		}
	}
	return { questions, rest: lines.slice(start) };
}

/**
 * What a message lacks of the guard's form (D-250 (4) (a)), and how many of its questions have no id: each question
 * holds exactly one question heading, so every question has its id (`evidence/decision-check/ticket.md` → Decisions
 * 4), and no decision content follows the last marker line: no question heading, and no recommendation beside two
 * option lines. A question without an id cannot have its check (Decisions 7).
 */
function markerMissing({ questions, rest }) {
	const missing = [];
	let withoutId = 0;
	for (const [index, lines] of questions.entries()) {
		const found = headingIds(lines);
		if (found.length === 0) {
			withoutId += 1;
			missing.push(`- question ${index + 1}: no question heading; ${HEADING_WHAT}`);
		}
		for (const id of found.slice(0, -1)) {
			missing.push(`- ${id}: no \`${MARKER}\` line of its own; question ${index + 1} holds ${found.join(", ")}`);
		}
	}
	const after = headingIds(rest);
	for (const id of after) {
		missing.push(`- ${id}: no \`${MARKER}\` line after it`);
	}
	const options = rest.filter(isOption).length;
	if (after.length === 0 && options >= 2 && rest.some(recommends)) {
		withoutId += 1;
		const where = questions.length === 0 ? "the message" : `the text after the last \`${MARKER}\` line`;
		missing.push(`- ${where} holds a recommendation and ${options} option lines but no \`${MARKER}\` line`);
	}
	return { missing, withoutId };
}

/**
 * The block lines of the check of D-250 (4) (b) for the ids a message asks, and a note when the check cannot be
 * verified: with no transcript the session cannot fix anything, so the hook warns as for a missing
 * `last_assistant_message` (`evidence/decision-check/ticket.md` → Change 2). It reads the transcript only when the
 * message asks an id.
 */
function stopCheck(path, asked) {
	if (asked.length === 0) {
		return { missing: [], note: "" };
	}
	const unverified = (why) => ({ missing: [], note: `the check of ${asked.join(", ")} was not verified: ${why}` });
	if (typeof path !== "string") {
		return unverified("the Stop input has no transcript_path");
	}
	let text;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		// The code only: the message holds the path, a home path the session could copy into a tracked file.
		return unverified(`cannot read the transcript (transcript_path): ${error.code ?? error.name}`);
	}
	return { missing: uncheckedLines(uncheckedIds(text, asked)), note: "" };
}

/**
 * The exit code for a Stop input. It checks `last_assistant_message`, since a question to Adrian ends a turn and after
 * a block the corrected question is the new last message (`evidence/decision-form/ticket.md` → Decisions 1), and reads
 * the transcript only for the check of the ids that message asks.
 */
function decideStop(input) {
	if (typeof input.last_assistant_message !== "string") {
		// The session cannot fix a missing field, so a block would only spend turns
		// (`evidence/decision-form/ticket.md` → Decisions 6).
		return warn("the form of a decision question was not checked: the Stop input has no last_assistant_message");
	}
	const parts = messageParts(input.last_assistant_message);
	const form = parts.questions.flatMap((lines, index) =>
		formMissing(lines.map((line) => line.raw).join("\n"), FORMS.polish).map(
			(part) => `- question ${index + 1}: ${part}`,
		),
	);
	const outside = markerMissing(parts);
	const asked = [...new Set(headingIds([...parts.questions.flat(), ...parts.rest]))];
	const check = stopCheck(input.transcript_path, asked);
	const missing = [...form, ...outside.missing, ...check.missing];
	if (missing.length === 0) {
		return check.note === "" ? 0 : warn(check.note);
	}
	const lines = [...missing, ...(check.note === "" ? [] : [`- ${check.note}`])].join("\n");
	// One block a turn: Claude Code sets `stop_hook_active` while the turn goes on after a Stop hook blocked, so the
	// second message that is not ready is the hard limit and reaches Adrian as a warning
	// (z. 1; `evidence/decision-form/ticket.md` → Decisions 2).
	if (input.stop_hook_active === true) {
		return warn(`a decision question is still not ready to ask after one correction, so the turn ends:\n${lines}`);
	}
	const requests = [];
	if (form.length + outside.missing.length > 0) {
		const request = formRequest(FORMS.polish, "Write each question named here again, whole, in one message");
		requests.push(`${request} ${QUESTION_REQUEST}`);
	}
	// Any question without a verified check gets the procedure, also in a block for the form alone, so the one
	// correction a turn allows can include the check (`evidence/decision-check/ticket.md` → Decisions 7).
	if (outside.withoutId > 0 || check.missing.length > 0 || check.note !== "") {
		requests.push(CHECK_PROCEDURE);
	}
	return block(`a decision question in your last message is not ready to ask:\n${lines}\n${requests.join("\n")}`);
}

/** Why a push of a question lacks its check of D-250 (4) (b), or "" when it does not. */
function pushCheckReason(text, message) {
	const unchecked = uncheckedIds(text, [...new Set(message.match(QUESTION_IDS))]);
	if (unchecked.missing.length === 0) {
		return "";
	}
	const pending = unchecked.pending.map((id) => `\n${uncheckedLine(id, true)}`).join("");
	const unread = unchecked.unread.map((reason) => `\n- ${reason}`).join("");
	return `a decision question needs an independent check since the previous decision question (D-250 (4) (b)); not checked: ${unchecked.missing.join(", ")}.${pending}${unread}\n${CHECK_PROCEDURE}`;
}

/**
 * The exit code for a PreToolUse input: a push about a decision names its ids; a decision question needs the searches,
 * and a push of one its check, a new entry its form.
 */
function decideTool(input) {
	if (pushWithoutId(input.tool_name, input.tool_input)) {
		// The procedure too, so the push with its ids is not refused next for its missing check
		// (`evidence/decision-check/ticket.md` → Decisions 6).
		return block(`${PUSH_WITHOUT_ID}\n${CHECK_PROCEDURE}`);
	}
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
	// A push needs its check, a write of `questions.md` the form of its new entries.
	const push = input.tool_name === "PushNotification";
	const own = push ? pushCheckReason(text, input.tool_input.message) : entryReason(input.tool_name, input.tool_input);
	if (own !== "") {
		reasons.push(own);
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
