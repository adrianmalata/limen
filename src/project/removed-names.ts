// The removed command names and flags that `limen migrate` finds in a project's own text (T-18, R-085 Change 2). The
// table of old names left the parser at the end of the rebuild, so a removed name is an unknown command or flag with no
// pointer to what replaced it; the migration names each line of the project's tracked text that still names one, with
// what to use now, and changes no such file. The list is this module's own, so no parser reads it.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { unlessMissing } from "../system-error.ts";
import { isGitRepository, trackedFiles } from "./git.ts";

/**
 * A removed command, by its words after `limen`, or a removed flag of a command, with what to use now: `use` and the
 * command of now, or `no command:` or `no flag:` and why none is needed.
 */
type RemovedName = { readonly command: string; readonly flag?: string; readonly instead: string };

/** Why no command took the place of a wake's subscriptions (R-132): every job wakes the registered coordinator. */
const WAKES = "no command: every job of the project wakes its registered coordinator";
/** Why no flag took the place of the route flags (R-152): a job's route comes from the owner's routes file. */
const ROUTE = "no flag: a job takes its route from .agents/limen/routes.json";
/** The route flags, each removed on every command that took it, and `--timeout` on spawn and continue (R-152). */
const ROUTE_FLAGS = ["--engine", "--provider", "--model", "--thinking"];

/**
 * Every command and flag a cut removed, as the table of old names held them up to R-085, each with what to use now; a
 * flag of several commands has an entry for each.
 */
export const REMOVED_NAMES: readonly RemovedName[] = [
	{ command: "webhook", instead: "no command: the coordinator gets a wake when a job ends" },
	{ command: "linear", instead: "no command: spec/features/ is the only record of ticket state" },
	{ command: "planning", instead: "no command: planning files are committed to Git" },
	{ command: "highlight", instead: "no command: Herdr shows Limen's tabs without a mark" },
	{ command: "ticket-author", instead: "use git log --diff-filter=A --follow -- <ticket path>" },
	{ command: "wait", instead: "no command: the coordinator gets a wake when a job ends" },
	{ command: "ticket series", instead: "no command: each project numbers its own tickets" },
	{ command: "picture tick", instead: "use limen picture build" },
	{ command: "picture watch", instead: "use limen status; limen migrate replaces a leftover watch hook" },
	{ command: "jobs", instead: "use limen status --all, or limen show <job> for one job" },
	{ command: "queue", instead: "use limen seat queue" },
	{ command: "sweep", instead: "use limen seat sweep" },
	{ command: "prune", instead: "use limen seat sweep" },
	{ command: "close", instead: "use limen seat sweep" },
	{ command: "rule", instead: "no command: limen decide records a time-bound instruction in the owner's words" },
	{ command: "watch", instead: WAKES },
	{ command: "unwatch", instead: WAKES },
	{ command: "group publish", instead: "use limen group share" },
	{ command: "group wait", instead: "no command: a member's turn stays open while its workers run" },
	{ command: "keeper", instead: "use limen spec fix" },
	...["spawn", "continue", "group start"].map((command) => ({
		command,
		flag: "--tab",
		instead: "no flag: every job runs detached with a Herdr log tab",
	})),
	...["spawn", "continue"].map((command) => ({
		command,
		flag: "--label",
		instead: "no flag: Limen builds a job's label from its record",
	})),
	{ command: "spawn", flag: "--role", instead: "use limen spawn <role> FNNN, the role as spawn's first word" },
	{ command: "spawn", flag: "--review", instead: "use limen spawn reviewer FNNN" },
	{ command: "continue", flag: "--review", instead: "use limen spawn reviewer FNNN" },
	{ command: "group status", flag: "--json", instead: "use limen group status" },
	{ command: "picture build", flag: "--out", instead: "no flag: limen picture build --json <file> writes the model" },
	{ command: "steer", flag: "--running", instead: 'use limen steer <job> "text" for each job' },
	{ command: "ticket new", flag: "--lane", instead: "use limen ticket new, then limen ticket start FNNN" },
	{ command: "land", flag: "--yes", instead: "use the same limen land without --yes" },
	{ command: "board", flag: "--write", instead: "use limen spec fix" },
	{ command: "group start", flag: "--team", instead: "no flag: a group's teams come from .agents/limen/routes.json" },
	{ command: "picture serve", flag: "--dir", instead: "no flag: limen picture serve serves the project it runs in" },
	...["spawn", "continue", "github review", "github work"].flatMap((command) =>
		ROUTE_FLAGS.map((flag) => ({ command, flag, instead: ROUTE })),
	),
	...["spawn", "continue"].map((command) => ({ command, flag: "--timeout", instead: ROUTE })),
];

/** A character that goes on a word of a command line: a letter, a digit, `_` or `-`. */
const WORD = String.raw`[\w-]`;

/**
 * The pattern of `name` in a line: `limen` and the words of its command, each whole and in that order; for a flag, the
 * flag after them among the same command's words, before a quote, a backtick, `;`, `|` or `&` would end them. A word
 * that is no command, as "the jobs" or "Limen jobs", never matches.
 */
function patternOf(name: RemovedName): RegExp {
	const command = `(?<!${WORD})limen +${name.command.split(" ").join(" +")}(?!${WORD})`;
	return new RegExp(name.flag === undefined ? command : `${command}[^\`'";|&]*?(?<!${WORD})${name.flag}(?!${WORD})`);
}

/** Each removed name with its pattern, made once. */
const PATTERNS = REMOVED_NAMES.map((name) => ({ name, pattern: patternOf(name) }));

/** The removed names `line` names, in the order they stand in it, each as `limen <name> (<instead>)`. */
function removedNamesIn(line: string): string[] {
	return PATTERNS.flatMap(({ name, pattern }) => {
		const at = pattern.exec(line)?.index;
		return at === undefined ? [] : [{ at, name }];
	})
		.sort((one, other) => one.at - other.at)
		.map(({ name }) => `limen ${name.command}${name.flag === undefined ? "" : ` ${name.flag}`} (${name.instead})`);
}

/** The project's own text, below its root: its context files, its files below `.agents/limen/`, `docs/` and `spec/`. */
const OWN_TEXT = ["CLAUDE.md", "AGENTS.md", ".agents/limen", "docs", "spec"];
/** The tickets' history, which records what was true when each ticket closed, so the report names nothing there. */
const HISTORY = ["spec/features/done/", "spec/features/dropped/"];

/**
 * The report's line of each line of the project at `root` that names a removed command or flag (R-085 Change 2):
 * `removed name: <path>:<line>: <names>`, in each file of its own text that its index tracks, the tickets' history
 * aside, as the checkout holds it; none in a folder that is no Git repository, which tracks no file. A tracked file the
 * checkout no longer holds, and one that is no regular file or holds a NUL, has no line. It writes nothing.
 */
export function removedNameLines(root: string): string[] {
	if (!isGitRepository(root)) {
		return [];
	}
	return trackedFiles(root, OWN_TEXT)
		.filter((path) => !HISTORY.some((folder) => path.startsWith(folder)))
		.flatMap((path) => fileLines(root, path));
}

/** The report's lines of the file at `path` of the project at `root` (`removedNameLines`). */
function fileLines(root: string, path: string): string[] {
	const file = join(root, path);
	const text = unlessMissing(() => (statSync(file).isFile() ? readFileSync(file, "utf8") : undefined));
	if (text === undefined || text.includes("\0")) {
		return [];
	}
	return text.split("\n").flatMap((line, index) => {
		const names = removedNamesIn(line);
		return names.length === 0 ? [] : [`removed name: ${path}:${index + 1}: ${names.join(", ")}`];
	});
}
