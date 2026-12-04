// The simple commands of one shell call, by which `limen stats` finds the coordinator's lands in its recorded bash
// calls (src/job/statistics.ts), the communication hook finds the limen calls of a Bash call for its vision reminder
// and reads their words (hook/communication.ts), and the coordinator's mistake guard finds a call that is one limen
// command and keeps its timeout (src/runtime/mistake-guard.ts). Limen reads the call's text; it never runs or replays
// it.

// A heredoc body is data, not commands: `<<'EOF'` up to the line that ends it, or to the end of an unfinished one.
// The rest of the opening line stays. A here-string (`<<<word`) is no heredoc: the pattern takes no `<<` that a `<`
// stands right before, so its word ends on its line and the next line holds commands, as bash runs them (R-139).
const HEREDOC = /(?<!<)<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n[\s\S]*?(?:\n[ \t]*\2[ \t]*(?=\n|$)|$)/g;
// Leading assignments, `!` and wrappers that run the rest: `CI=1 timeout 60 npm test` runs `npm test`.
const PREFIX = /^(?:[A-Za-z_]\w*=(?:'[^']*'|"[^"]*"|[^\s'"])*\s+|!\s+|(?:time|nohup|env|command)\s+|timeout\s+\S+\s+)+/;
// A simple command that runs Limen: its first word is `limen` or a path ending in `/limen`.
const RUNS_LIMEN = /^(?:\S*\/)?limen(?: |$)/;

/**
 * The simple commands of one shell call, each without its leading assignments and wrappers, in order: `cd x && CI=1
 * limen land y` holds `cd x` and `limen land y`. `limen stats` finds the coordinator's lands in its bash calls with it
 * (src/job/statistics.ts), and the communication hook the `limen ticket new` calls that bring the vision
 * (hook/communication.ts).
 */
export function simpleCommands(command: string): string[] {
	return pieces(command)
		.map((words) => words.replace(PREFIX, ""))
		.filter(Boolean);
}

/**
 * Whether the simple command `command`, one that `simpleCommands` gives, is a limen call: its first word is `limen` or a
 * path ending in `/limen`, so `limen-x`, `xlimen` and a folder named limen in an argument are none. The one test of a
 * limen call (T-25 (1)), for the communication hook and the coordinator's mistake guard.
 */
export function runsLimen(command: string): boolean {
	return RUNS_LIMEN.test(command);
}

/**
 * The words of the simple command `command`, one that `simpleCommands` gives, as a shell passes them to the program:
 * split at unquoted spaces, each quote and backslash removed as a shell removes it, so the communication hook reads a
 * limen call's words through the registry's parser (R-115 OP 1, R-065 Change 9). A variable or a command substitution
 * stays as its text, since Limen never runs the call.
 */
export function callWords(command: string): string[] {
	const words: string[] = [];
	let word: string | undefined;
	let quote = "";
	for (let index = 0; index < command.length; index += 1) {
		const char = command.charAt(index);
		if (quote === "" && /\s/.test(char)) {
			if (word !== undefined) {
				words.push(word);
			}
			word = undefined;
		} else if (char === quote) {
			quote = "";
		} else if (quote === "" && (char === "'" || char === '"')) {
			quote = char;
			word ??= "";
		} else if (char === "\\" && quote !== "'" && index + 1 < command.length) {
			index += 1;
			word = `${word ?? ""}${command.charAt(index)}`;
		} else {
			word = `${word ?? ""}${char}`;
		}
	}
	return word === undefined ? words : [...words, word];
}

/** Splits a shell call at its unquoted separators into the words between them. Comments are dropped. */
function pieces(command: string): string[] {
	// A line end right after `&&` or a pipe continues the chain.
	const text = command
		.replace(HEREDOC, "$3")
		.replaceAll("\\\n", " ")
		.replace(/(&&|\|)[ \t]*\n/g, "$1 ")
		.trim();
	const found: string[] = [];
	let current = "";
	let quote = "";
	let escaped = false;
	for (let index = 0; index < text.length; index += 1) {
		// An unquoted `#` that starts a word begins a comment, which runs to the line end.
		if (!(quote || escaped) && text.charAt(index) === "#" && /^$|[\s;&|()]/.test(text.charAt(index - 1))) {
			const end = text.indexOf("\n", index);
			index = (end === -1 ? text.length : end) - 1;
			continue;
		}
		const next = quote || escaped ? "" : separator(text, index);
		if (next) {
			found.push(squash(current));
			current = "";
			index += next.length - 1;
			continue;
		}
		const char = text.charAt(index);
		current += char;
		if (escaped) {
			escaped = false;
		} else if (char === "\\" && quote !== "'") {
			escaped = true;
		} else if (char === quote) {
			quote = "";
		} else if (!quote && (char === "'" || char === '"')) {
			quote = char;
		}
	}
	found.push(squash(current));
	return found;
}

/** The separator at `index`: `&&`, `||`, `|&`, `;`, `&`, `|`, `(`, `)`, a backtick or a line end. `2>&1` redirects. */
function separator(text: string, index: number): string {
	const pair = text.slice(index, index + 2);
	if (pair === "&&" || pair === "||" || pair === "|&") {
		return pair;
	}
	const char = text.charAt(index);
	const redirect = /[<>]/.test(text.charAt(index - 1)) || (char === "&" && text.charAt(index + 1) === ">");
	return !redirect && ";&|()`\n".includes(char) ? char : "";
}

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();
