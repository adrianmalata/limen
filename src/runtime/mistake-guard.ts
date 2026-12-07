// The mistake guards of Limen's sessions. In the coordinator's (T-34 (1)): Limen wakes the coordinator when a job
// ends (A-033), so a Bash `sleep` of 30 s or more there only holds the conversation. It finds a `sleep` where M-05
// counts one (`adrian-rebuild/tools/same-task.mjs`), with a copy of that definition; a length it cannot read counts as
// 30 s or more, since a guard fails closed. A call that is one limen command is judged as that command, its quoted
// arguments as data, since no limen command runs its arguments as shell (A-105): a spawn whose quoted task names a
// wait passes, and M-05 still counts its quoted `sleep`, as it counted that call when the guard refused it (R-174).
// Since a loop of short sleeps passes that refusal, the guard also bounds the length of every Bash call that is not one
// limen command (D-153), and Pi's bash tool ends the call at that bound. In every session, the coordinator's and a
// job's (T-42, R-060): a Bash call that makes a timer, a crontab entry or an `at` job is refused, since the work it
// schedules would run later outside every check (A-025, z. 16); the seat sweep reports what a session made anyway
// (src/runtime/foreign-work.ts). Each guards against a mistake and is no boundary: it reads a command's text, not what
// the command runs, so `bash -c "sleep 60"` and `bash -c "crontab -l"` pass (z. 14, A-029). All are pure functions of
// the call's text. Whether the call is one limen command, which also sets its timeout, and the timer refusal come from
// the one reader of a shell call (src/job/session-commands.ts, T-25 (1)); the sleep refusal of any other call comes
// from its copy of M-05's definition. They start no process, read no file and write nothing, so a refusal leaves no
// trace (T-38).
import { runsLimen, simpleCommands } from "../job/session-commands.ts";
import { limitValue } from "../limit-registry.ts";

/** T-34's sentence, which ends every refusal here; the coordinator manual holds the same words (templates/manual.md). */
export const WAKE_SENTENCE = "Limen wakes you when a job ends; end your turn instead of waiting.";
/** The length, in seconds, from which the coordinator's session refuses a sleep (T-34 (1)). */
const REFUSED_SECONDS = limitValue("sleep-seconds");
/**
 * The longest a Bash call of the coordinator runs, in seconds, unless it is one limen command (D-153): Limen wakes the
 * coordinator when a job ends, and a check it runs in its own hands takes about a minute (templates/manual.md).
 */
const CALL_SECONDS = limitValue("bash-call-seconds");
/**
 * A command or process substitution anywhere in a call's text: `$(`, a backtick, `<(` or `>(`. It is read as plain text,
 * quotes and heredoc bodies included, so `$((` and Markdown backticks count too, since a guard fails closed.
 */
const SUBSTITUTION = /\$\(|`|[<>]\(/;
/**
 * The start of a shell command, as M-05 counts one: after a separator, then any reserved words that open a body or a
 * group (`do`, `then`, `else`, `{`, `!`, `(`), assignments, and the wrappers that run the rest. A word inside quotes
 * follows no separator, so `git commit -m "fix sleep 60"` holds no sleep call.
 */
const COMMAND_START =
	/(?:^|[\n;&|(`]|\$\()\s*(?:(?:do|then|else|\{|!)\s+|\(\s*|(?:[A-Za-z_]\w*=\S*|nohup|time|command|env|timeout\s+\S+)\s+)*/
		.source;
/** A `sleep` call at a command's start, with its arguments up to the separator that ends that command. */
const SLEEP_CALL = new RegExp(`${COMMAND_START}(sleep\\b[^\\n;&|)\`]*)`, "g");
/** One argument of GNU sleep: a decimal number with an optional unit. */
const ARGUMENT = /^(\d+(?:\.\d*)?|\.\d+)([smhd]?)$/;
/** The seconds of each unit of GNU sleep; a number with no unit is seconds. */
const UNIT_SECONDS: Readonly<Record<string, number>> = { "": 1, s: 1, m: 60, h: 3_600, d: 86_400 };

/**
 * Whether the Bash call `command` is one limen command and nothing else: its simple commands are exactly one, that call
 * runs limen, and its text holds no SUBSTITUTION. The text check is apart because a substitution in double quotes or in
 * a heredoc body leaves one simple command, yet it runs a command of its own (R-121 Decision 4); a quoted heredoc whose
 * body holds Markdown backticks then counts as no such call, since a guard fails closed. Both guards of the
 * coordinator's Bash call, the sleep refusal and the timeout, ask it here, so they agree on what one limen command is
 * (T-25 (1)).
 */
function oneLimenCall(command: string): boolean {
	const calls = simpleCommands(command);
	return calls.length === 1 && calls.every(runsLimen) && !SUBSTITUTION.test(command);
}

/**
 * The reason the coordinator's session refuses the Bash command `command`: its first `sleep` call at a command's start
 * whose arguments add up to 30 s or more, or whose length it cannot read; undefined when it holds no such call, or when
 * it is one limen command (`oneLimenCall`), whose quoted arguments and heredoc body are data (A-105). The reason names
 * the call as written and the rule, then gives WAKE_SENTENCE, so the model reads what to do instead (z. 12).
 */
export function sleepRefusal(command: string): string | undefined {
	if (oneLimenCall(command)) {
		return undefined;
	}
	for (const [, call = ""] of command.matchAll(SLEEP_CALL)) {
		const [, ...words] = call.trim().split(/\s+/);
		const total = words.map(argumentSeconds).reduce((sum, seconds) => sum + seconds, 0);
		// A length it cannot read is NaN, which is not below the bound either.
		if (!(total < REFUSED_SECONDS)) {
			return `Refused \`${call.trim()}\`: the coordinator's session runs no sleep of ${REFUSED_SECONDS} s or more, or of a length Limen cannot read. ${WAKE_SENTENCE}`;
		}
	}
	return undefined;
}

/**
 * The programs that put work into cron's table and into at's queue (T-42), each refused whatever its arguments: crontab,
 * at, and batch, which queues an at job that runs when the load allows (R-139). atq and atrm list and remove at's jobs
 * and schedule nothing, so they pass.
 */
const SCHEDULERS: ReadonlySet<string> = new Set(["crontab", "at", "batch"]);
/**
 * systemd's runner of transient units, refused with any of its timer options (`TIMER_OPTION`): T-42 names
 * `--on-calendar`, and every other one is about the same lasting timer (R-139); with none it runs its unit now and
 * passes. The one place of its name in src/ and hook/ outside the platform adapter, which the A-083 scan exempts
 * (test/structure.test.ts).
 */
const TIMER_RUNNER = "systemd-run";
/**
 * A timer option of the runner, alone or with its value after `=` or as the next word, tested on a word without its
 * quotes: any option that starts `--on-`, since each gives its unit a timer, those a newer systemd adds included, and
 * `--timer-property`, which sets a property of that timer. A prefix rather than a list of names, since a guard fails
 * closed (R-139 Decisions 1 and 2).
 */
const TIMER_OPTION = /^--(?:on-|timer-property(?:=|$))/;
/**
 * The words before a call's program that open a body, a group or a test, or that run the rest, in any order:
 * `simpleCommands` takes the assignments and wrappers off a call's start, and a reserved word such as `do` or `then`
 * can stand before them (`while true; do nohup at now; done`).
 */
const OPENERS =
	/^(?:(?:if|then|elif|else|do|while|until|\{|!|exec|nohup|time|command|env)\s+|[A-Za-z_]\w*=\S*\s+|timeout\s+\S+\s+)+/;

/**
 * The reason every session refuses the Bash command `command` (T-42): its first simple command whose program is
 * crontab, at or batch, or systemd's runner with a timer option, by the command word at the call's start only, so
 * `echo at noon`, `git log --at` and `mvn --batch-mode` pass; undefined when it holds none. The reason names the call as
 * the reader gives it and why no session schedules work, then what to do instead (z. 12).
 */
export function timerRefusal(command: string): string | undefined {
	const call = simpleCommands(command)
		.map((each) => each.replace(OPENERS, ""))
		.find(makesTimer);
	return call === undefined
		? undefined
		: `Refused \`${call}\`: a session of Limen makes no timer, crontab entry or at job, since the work it schedules would run later, outside every check of Limen. Do the work now, or name what should run later in your reply.`;
}

/**
 * Whether the simple command `call` runs crontab, at or batch, or the runner with a timer option among its words, the
 * program by any path and each word in quotes or not: bash takes the quotes off a word before the program reads it, so
 * `"--on-active=30"` is the same option (R-139 Decision 6).
 */
function makesTimer(call: string): boolean {
	const [program = "", ...words] = call.split(" ").map(unquoted);
	const name = program.split("/").at(-1) ?? "";
	return SCHEDULERS.has(name) || (name === TIMER_RUNNER && words.some((word) => TIMER_OPTION.test(word)));
}

/** The word `word` without a quote at its start or its end. */
const unquoted = (word: string): string => word.replace(/^["']|["']$/g, "");

/**
 * The timeout, in seconds, that the coordinator's Bash call `command` runs with, given its own `timeout` (D-153). A call
 * that is one limen command (`oneLimenCall`) keeps its own, none included, so `limen land` is never cut half-way; a
 * quoted heredoc whose body holds Markdown backticks runs bounded, which such a call ends well inside. Any other call
 * keeps its own only when it is a number above 0 and at most CALL_SECONDS, and runs CALL_SECONDS otherwise: a value Pi
 * would refuse (0, below 0, not finite) included, since a guard fails closed and the call then runs bounded instead of
 * failing on its argument (R-121 Decision 2).
 */
export function callTimeout<T>(command: string, timeout: T): T | number {
	if (oneLimenCall(command)) {
		return timeout;
	}
	return typeof timeout === "number" && timeout > 0 && timeout <= CALL_SECONDS ? timeout : CALL_SECONDS;
}

/**
 * The seconds one argument of GNU sleep waits, which sums its arguments: Infinity for `infinity`, NaN for a word it
 * cannot read, such as `"$T"` or `$((N*60))`.
 */
function argumentSeconds(word: string): number {
	if (word === "infinity") {
		return Number.POSITIVE_INFINITY;
	}
	const [, amount, unit = ""] = ARGUMENT.exec(word) ?? [];
	return amount === undefined ? Number.NaN : Number(amount) * (UNIT_SECONDS[unit] ?? Number.NaN);
}
